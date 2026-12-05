import { Injectable, Inject, Optional, BadRequestException } from '@nestjs/common';
import { BusinessType } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from '../sync/sync.service';
import { resolveDesktopDataRoot } from '../../prisma/sqlite-bootstrap';
import {
  buildClientSafeSystemPrompt,
  detectUserLanguage,
  OFFICIAL_SUPPORT_CHANNELS,
  solveSupportLocally,
  SupportBotReply,
  SupportChatTurn,
  SupportClientContext,
  SupportSuggestedAction
} from './support-knowledge';
import {
  AiProviderId,
  getMaskedAiBrainConfig,
  loadEffectiveAiBrainConfig,
  saveAiBrainConfig
} from './ai-brain-config';
import { assertSafeExternalUrl, getJwtSecret } from '../../common/config/security.config';

export interface EscalateIssueDto {
  subject?: string;
  summary: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  tenantCode?: string;
  businessType?: string;
  currentTab?: string;
  diagnostics?: Record<string, any>;
  transcript?: SupportChatTurn[];
}

@Injectable()
export class SupportService {
  private readonly escalationFallbackPath: string;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(SyncService) private readonly syncService?: SyncService
  ) {
    const root = resolveDesktopDataRoot();
    this.escalationFallbackPath = path.join(root, 'support-escalations.json');
  }

  private decodeOptionalJwt(authHeader?: string): any {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    try {
      return jwt.verify(authHeader.slice(7), getJwtSecret());
    } catch {
      return null;
    }
  }

  private async resolveTenantRecord(tenantHint?: string, emailOrPhone?: string) {
    try {
      const hint = String(tenantHint || '').trim();
      if (hint) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(hint);
        const found = await this.prisma.tenant.findFirst({
          where: isUuid ? { OR: [{ id: hint }, { tenantCode: hint }] } : { tenantCode: hint }
        });
        if (found) return found;
      }

      const contact = String(emailOrPhone || '').trim();
      if (contact) {
        const foundByContact = await this.prisma.tenant.findFirst({
          where: {
            OR: [
              { primaryEmail: contact.toLowerCase() },
              { primaryPhone: contact }
            ]
          }
        });
        if (foundByContact) return foundByContact;
      }
    } catch {
      // Ignore DB lookup issues and allow fallback
    }
    return null;
  }

  private parseStructuredAiReply(
    rawText: string,
    localFallback: SupportBotReply,
    engineTag: SupportBotReply['engine'],
    providerLabel: string
  ): SupportBotReply {
    const cleanText = String(rawText || '').trim();
    const jsonMatch =
      cleanText.match(/^```(?:json)?\s*([\s\S]*?)```$/i)?.[1] ||
      cleanText.match(/(\{[\s\S]*\})/)?.[1];

    const validActionTypes = new Set<SupportSuggestedAction['type']>([
      'NAVIGATE',
      'OPEN_SHORTCUTS',
      'RUN_DIAGNOSTICS',
      'ESCALATE',
      'RETRY_SYNC',
      'RETRY_SCANNER'
    ]);
    const validTargets = new Set([
      'dashboard',
      'pos',
      'sales',
      'purchase',
      'inventory',
      'medicines',
      'batches',
      'customers',
      'suppliers',
      'accounts',
      'reports',
      'compliance',
      'sync',
      'settings',
      'subscription'
    ]);

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch.trim());
        if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
          const actions: SupportSuggestedAction[] = Array.isArray(parsed.suggestedActions)
            ? parsed.suggestedActions
                .filter((a: any) => a && validActionTypes.has(a.type) && typeof a.label === 'string')
                .map((a: any, idx: number) => ({
                  id: String(a.id || `llm-act-${idx}`),
                  label: String(a.label).slice(0, 48),
                  type: a.type,
                  target: a.target && validTargets.has(a.target) ? a.target : undefined
                }))
                .slice(0, 4)
            : localFallback.suggestedActions;

          const chips: string[] = Array.isArray(parsed.followUpChips)
            ? parsed.followUpChips.filter((c: any) => typeof c === 'string' && c.trim()).slice(0, 4)
            : localFallback.followUpChips;

          const shouldEsc = Boolean(parsed.shouldEscalate) || localFallback.shouldEscalate;
          return {
            reply: parsed.reply.trim(),
            language: parsed.language === 'mr' ? 'mr' : localFallback.language,
            confidence: ['HIGH', 'MEDIUM', 'LOW'].includes(parsed.confidence)
              ? parsed.confidence
              : 'HIGH',
            topic: typeof parsed.topic === 'string' && parsed.topic.trim() ? parsed.topic.trim() : localFallback.topic,
            shouldEscalate: shouldEsc,
            escalationReason:
              typeof parsed.escalationReason === 'string' && parsed.escalationReason.trim()
                ? parsed.escalationReason.trim()
                : localFallback.escalationReason,
            suggestedActions: actions.length > 0 ? actions : localFallback.suggestedActions,
            followUpChips: chips,
            engine: engineTag,
            providerLabel
          };
        }
      } catch {
        // Fall through to clean text wrap below
      }
    }

    const asksHuman =
      localFallback.shouldEscalate ||
      /CODESSEVEN.*Engineer|\+91 98220 77889|Priority Support Ticket/i.test(cleanText);
    return {
      ...localFallback,
      reply: cleanText,
      shouldEscalate: asksHuman,
      engine: engineTag,
      providerLabel
    };
  }

  private async callProviderOnce(
    provider: AiProviderId,
    systemPrompt: string,
    message: string,
    history: SupportChatTurn[]
  ): Promise<{ rawText: string; engineTag: SupportBotReply['engine']; providerLabel: string } | null> {
    const cfg = loadEffectiveAiBrainConfig();
    const entry = cfg[provider];
    if (!entry.enabled) return null;
    if (provider !== 'gateway' && !entry.apiKey) return null;
    if (provider === 'gateway' && !entry.baseUrl) return null;

    const trimmedHistory = history.slice(-10);

    if (provider === 'claude') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': entry.apiKey,
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model: entry.model || 'claude-3-5-sonnet-latest',
            max_tokens: 900,
            temperature: 0.35,
            system: systemPrompt,
            messages: [
              ...trimmedHistory.map((h) => ({
                role: h.role === 'assistant' ? 'assistant' : 'user',
                content: h.text
              })),
              { role: 'user', content: message }
            ]
          })
        });
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.content?.[0]?.text;
          if (typeof text === 'string' && text.trim()) {
            return { rawText: text, engineTag: 'CLAUDE_SONNET', providerLabel: `Claude (${entry.model})` };
          }
        }
      } finally {
        clearTimeout(timer);
      }
      return null;
    }

    if (provider === 'openai' || provider === 'gateway') {
      const base =
        provider === 'gateway'
          ? assertSafeExternalUrl(String(entry.baseUrl || '')).toString().replace(/\/+$/, '')
          : 'https://api.openai.com/v1';
      const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (entry.apiKey) headers.Authorization = `Bearer ${entry.apiKey}`;
        const payload: any = {
          model: entry.model || 'gpt-4o-mini',
          temperature: 0.35,
          max_tokens: 900,
          messages: [
            { role: 'system', content: systemPrompt },
            ...trimmedHistory.map((h) => ({ role: h.role, content: h.text })),
            { role: 'user', content: message }
          ]
        };
        if (provider === 'openai') {
          payload.response_format = { type: 'json_object' };
        }
        const res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers,
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (typeof text === 'string' && text.trim()) {
            return {
              rawText: text,
              engineTag: provider === 'openai' ? 'CHATGPT_OPENAI' : 'AI_GATEWAY',
              providerLabel:
                provider === 'openai' ? `ChatGPT (${entry.model})` : `Antigravity/Gateway (${entry.model})`
            };
          }
        }
      } finally {
        clearTimeout(timer);
      }
      return null;
    }

    if (provider === 'gemini') {
      const model = entry.model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(entry.apiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              ...trimmedHistory.map((h) => ({
                role: h.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: h.text }]
              })),
              { role: 'user', parts: [{ text: message }] }
            ],
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 900,
              responseMimeType: 'application/json'
            }
          })
        });
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof text === 'string' && text.trim()) {
            return { rawText: text, engineTag: 'GEMINI_FLASH', providerLabel: `Gemini (${model})` };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    }

    return null;
  }

  private async tryExternalLlm(
    message: string,
    history: SupportChatTurn[],
    ctx: SupportClientContext,
    localFallback: SupportBotReply
  ): Promise<SupportBotReply | null> {
    const cfg = loadEffectiveAiBrainConfig();
    const systemPrompt = buildClientSafeSystemPrompt({ ...ctx, preferredLang: localFallback.language }, history);

    for (const provider of cfg.providerOrder) {
      try {
        const hit = await this.callProviderOnce(provider, systemPrompt, message, history);
        if (hit && hit.rawText) {
          return this.parseStructuredAiReply(hit.rawText, localFallback, hit.engineTag, hit.providerLabel);
        }
      } catch {
        // Auto-failover cleanly to next AI brain provider
      }
    }

    return null;
  }

  getPublicBrainStatus() {
    const masked = getMaskedAiBrainConfig();
    return {
      success: true,
      defaultLanguage: masked.defaultLanguage || 'en',
      activeProviders: masked.activeProviders,
      frontierBrainActive: masked.activeProviders.length > 0,
      primaryBrain:
        masked.activeProviders[0] === 'claude'
          ? `Claude (${masked.claude.model})`
          : masked.activeProviders[0] === 'openai'
            ? `ChatGPT (${masked.openai.model})`
            : masked.activeProviders[0] === 'gemini'
              ? `Gemini (${masked.gemini.model})`
              : masked.activeProviders[0] === 'gateway'
                ? `AI Gateway (${masked.gateway.model})`
                : 'Built-in Diagnostic Brain'
    };
  }

  getAdminBrainConfig() {
    return { success: true, config: getMaskedAiBrainConfig() };
  }

  updateAdminBrainConfig(body: any) {
    const updated = saveAiBrainConfig(body || {});
    return { success: true, config: updated };
  }

  async testAiBrainProvider(provider: AiProviderId) {
    try {
      const ctx: SupportClientContext = {
        currentTab: 'pos',
        isDesktopElectron: true,
        isOnline: true,
        preferredLang: 'en'
      };
      const hit = await this.callProviderOnce(
        provider,
        buildClientSafeSystemPrompt(ctx),
        'Say hi briefly in 1 friendly sentence and confirm you are online for PHARMA SEVEN support.',
        []
      );
      if (!hit) {
        return {
          success: false,
          provider,
          message: 'Provider not configured, disabled, or did not respond. Please verify API key & model.'
        };
      }
      const parsed = this.parseStructuredAiReply(
        hit.rawText,
        solveSupportLocally('hi', [], ctx),
        hit.engineTag,
        hit.providerLabel
      );
      return {
        success: true,
        provider,
        providerLabel: hit.providerLabel,
        sampleReply: parsed.reply
      };
    } catch (err: any) {
      return {
        success: false,
        provider,
        message: err?.message || 'Connection test failed.'
      };
    }
  }

  async chat(
    body: { message?: string; history?: SupportChatTurn[]; context?: SupportClientContext },
    authHeader?: string,
    tenantHeader?: string
  ): Promise<SupportBotReply> {
    const message = String(body?.message || '').trim();
    if (!message) {
      throw new BadRequestException('Please type a question or describe the issue you are facing.');
    }

    const history = Array.isArray(body?.history) ? body.history.slice(-12) : [];
    const ctx: SupportClientContext = { ...(body?.context || {}) };

    const decoded = this.decodeOptionalJwt(authHeader);
    const tenant = await this.resolveTenantRecord(tenantHeader || decoded?.tenantId || ctx.tenantCode);
    if (tenant) {
      ctx.storeName = ctx.storeName || tenant.businessName;
      ctx.tenantCode = ctx.tenantCode || tenant.tenantCode;
      ctx.businessType = ctx.businessType || tenant.businessType;
    }

    // Enrich with real live hardware & queue stats if available
    try {
      if (this.syncService) {
        if (typeof ctx.scannerConnected !== 'boolean') {
          const hw = await this.syncService.getScannerHardwareStatus();
          if (hw?.supported) {
            ctx.scannerConnected = Boolean(hw.connected);
            ctx.scannerCount = hw.count || 0;
            ctx.scannerDevices = Array.isArray(hw.devices) ? hw.devices : [];
          }
        }
        if (typeof ctx.pendingSyncCount !== 'number') {
          const queue = await this.syncService.listPersistentQueue().catch(() => []);
          ctx.pendingSyncCount = Array.isArray(queue)
            ? queue.filter((q: any) => q.status !== 'SYNCED').length
            : 0;
        }
      }
    } catch {
      // Non-blocking diagnostic enrichment
    }

    const localReply = solveSupportLocally(message, history, ctx);
    const llmReply = await this.tryExternalLlm(message, history, ctx, localReply);
    return llmReply || localReply;
  }

  async getDiagnostics(tenantHeader?: string, authHeader?: string) {
    const decoded = this.decodeOptionalJwt(authHeader);
    const tenant = await this.resolveTenantRecord(tenantHeader || decoded?.tenantId);

    let dbHealthy = false;
    let activeStores = 0;
    try {
      activeStores = await this.prisma.tenant.count();
      dbHealthy = true;
    } catch {
      dbHealthy = false;
    }

    let scanner = { supported: false, connected: false, count: 0, devices: [] as any[] };
    let pendingSync = 0;
    try {
      if (this.syncService) {
        const hw = await this.syncService.getScannerHardwareStatus();
        scanner = {
          supported: Boolean(hw?.supported),
          connected: Boolean(hw?.connected),
          count: hw?.count || 0,
          devices: Array.isArray(hw?.devices) ? hw.devices : []
        };
        const queue = await this.syncService.listPersistentQueue().catch(() => []);
        pendingSync = Array.isArray(queue) ? queue.filter((q: any) => q.status !== 'SYNCED').length : 0;
      }
    } catch {
      // Safe fallback
    }

    let licenseStatus = 'UNKNOWN';
    let daysRemaining: number | null = null;
    if (tenant) {
      try {
        const lic = await this.prisma.license.findFirst({
          where: { tenantId: tenant.id },
          orderBy: { createdAt: 'desc' }
        });
        if (lic) {
          licenseStatus = lic.status;
          daysRemaining = Math.ceil((new Date(lic.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24));
        }
      } catch {
        // Ignore
      }
    }

    return {
      success: true,
      timestamp: new Date().toISOString(),
      serverReachable: true,
      databaseConnected: dbHealthy,
      storeVerified: Boolean(tenant),
      storeName: tenant?.businessName || null,
      tenantCode: tenant?.tenantCode || null,
      licenseStatus,
      daysRemaining,
      scanner,
      pendingSyncCount: pendingSync,
      supportChannels: OFFICIAL_SUPPORT_CHANNELS
    };
  }

  private saveLocalEscalationRecord(record: any) {
    try {
      const dir = path.dirname(this.escalationFallbackPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      let list: any[] = [];
      if (fs.existsSync(this.escalationFallbackPath)) {
        try {
          list = JSON.parse(fs.readFileSync(this.escalationFallbackPath, 'utf8'));
          if (!Array.isArray(list)) list = [];
        } catch {
          list = [];
        }
      }
      list.unshift(record);
      fs.writeFileSync(this.escalationFallbackPath, JSON.stringify(list.slice(0, 200), null, 2), 'utf8');
    } catch {
      // Non-fatal
    }
  }

  private async dispatchEscalationWebhook(payload: any) {
    const webhookUrl = process.env.SUPPORT_WEBHOOK_URL;
    if (!webhookUrl) return false;
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async escalateIssue(dto: EscalateIssueDto, authHeader?: string, tenantHeader?: string) {
    const summary = String(dto?.summary || '').trim();
    if (!summary) {
      throw new BadRequestException('Please describe the issue briefly so our engineering team can help faster.');
    }

    const decoded = this.decodeOptionalJwt(authHeader);
    let tenant = await this.resolveTenantRecord(
      tenantHeader || decoded?.tenantId || dto.tenantCode,
      dto.contactEmail || dto.contactPhone
    );
    let isPreLoginGuest = false;

    if (!tenant) {
      isPreLoginGuest = true;
      try {
        tenant =
          (await this.prisma.tenant.findFirst({ where: { tenantCode: 'TNT-RETAIL-001' } })) ||
          (await this.prisma.tenant.findFirst({ orderBy: { createdAt: 'asc' } }));
      } catch {
        tenant = null;
      }
    }

    const ticketNumber = `SUP-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const priority = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(dto.priority || '').toUpperCase())
      ? String(dto.priority).toUpperCase()
      : 'HIGH';

    const cleanSubject = (dto.subject || summary.slice(0, 90)).trim();
    const subjectLine = isPreLoginGuest ? `[PRE-LOGIN] ${cleanSubject}`.slice(0, 250) : cleanSubject.slice(0, 250);
    const contactLabel = [
      dto.contactName || decoded?.fullName || (isPreLoginGuest ? 'Client / Pre-Login User' : 'Store User'),
      dto.contactPhone ? `Ph: ${dto.contactPhone}` : '',
      dto.contactEmail ? `Email: ${dto.contactEmail}` : ''
    ]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 145);

    const transcriptLines = Array.isArray(dto.transcript)
      ? dto.transcript
          .slice(-8)
          .map((t) => `[${t.role.toUpperCase()}]: ${t.text.slice(0, 280)}`)
          .join('\n')
      : '';

    const diagnosticSummary = dto.diagnostics ? JSON.stringify(dto.diagnostics) : '{}';
    const messages = [
      {
        sender: contactLabel || 'Client',
        text: `${summary}\n\n--- AI Engineer Handoff Diagnostics ---\nScreen: ${dto.currentTab || 'Unknown'}\nDiagnostics: ${diagnosticSummary}${transcriptLines ? `\n\nRecent AI Chat:\n${transcriptLines}` : ''}`,
        timestamp: new Date().toISOString()
      }
    ];

    let createdTicket: any = null;
    if (tenant) {
      try {
        const bType =
          (tenant.businessType as BusinessType) ||
          (Object.values(BusinessType).includes(dto.businessType as BusinessType)
            ? (dto.businessType as BusinessType)
            : BusinessType.RETAIL_PHARMACY);

        createdTicket = await this.prisma.supportTicket.create({
          data: {
            ticketNumber,
            tenantId: tenant.id,
            businessType: bType,
            contactPerson: contactLabel,
            subject: subjectLine,
            priority,
            status: 'OPEN',
            messages
          }
        });
      } catch {
        createdTicket = null;
      }
    }

    const fallbackRecord = {
      id: createdTicket?.id || ticketNumber,
      ticketNumber,
      tenantCode: isPreLoginGuest ? 'GUEST_PRE_LOGIN' : tenant?.tenantCode || 'UNKNOWN',
      storeName: isPreLoginGuest ? 'Pre-Login / Unverified Store' : tenant?.businessName || 'Store',
      contactPerson: contactLabel,
      subject: subjectLine,
      priority,
      status: 'OPEN',
      messages,
      createdAt: new Date().toISOString()
    };
    this.saveLocalEscalationRecord(fallbackRecord);

    const webhookSent = await this.dispatchEscalationWebhook({
      event: 'PHARMASEVEN_AI_ESCALATION',
      ticketNumber,
      priority,
      store: fallbackRecord.storeName,
      contact: contactLabel,
      subject: subjectLine,
      summary,
      diagnostics: dto.diagnostics || {}
    });

    const waText = encodeURIComponent(
      `PHARMA SEVEN Support Escalation\nTicket: ${ticketNumber}\nStore: ${fallbackRecord.storeName}\nContact: ${contactLabel}\nIssue: ${cleanSubject}\nDetails: ${summary.slice(0, 300)}`
    );
    const mailSubject = encodeURIComponent(`[${ticketNumber}] PHARMA SEVEN Support Escalation: ${cleanSubject}`);
    const mailBody = encodeURIComponent(
      `Ticket Number: ${ticketNumber}\nPriority: ${priority}\nStore: ${fallbackRecord.storeName}\nContact: ${contactLabel}\nScreen: ${dto.currentTab || 'N/A'}\n\nIssue Description:\n${summary}\n\nDiagnostics:\n${diagnosticSummary}`
    );

    return {
      success: true,
      ticketId: createdTicket?.id || fallbackRecord.id,
      ticketNumber,
      status: 'OPEN',
      priority,
      persistedToSupportDesk: Boolean(createdTicket),
      webhookNotified: webhookSent,
      slaResponseTime: OFFICIAL_SUPPORT_CHANNELS.slaPriority,
      supportChannels: {
        ...OFFICIAL_SUPPORT_CHANNELS,
        whatsappUrl: `https://wa.me/${OFFICIAL_SUPPORT_CHANNELS.whatsappNumber}?text=${waText}`,
        telUrl: `tel:+919822077889`,
        mailtoUrl: `mailto:${OFFICIAL_SUPPORT_CHANNELS.email}?subject=${mailSubject}&body=${mailBody}`
      },
      message:
        detectUserLanguage(summary) === 'mr'
          ? `तुमचे Priority Support Ticket (${ticketNumber}) तयार झाले आहे आणि आमच्या CODESSEVEN Technical Support Desk कडे पाठवले गेले आहे.`
          : `Priority Support Ticket ${ticketNumber} has been logged directly to the CODESSEVEN Technical Support Desk.`
    };
  }

  async listTickets(tenantHeader?: string, authHeader?: string, ticketNumber?: string) {
    const decoded = this.decodeOptionalJwt(authHeader);
    const tenant = await this.resolveTenantRecord(tenantHeader || decoded?.tenantId);

    const results: any[] = [];
    try {
      if (ticketNumber && ticketNumber.trim()) {
        if (!tenant) return [];
        const one = await this.prisma.supportTicket.findFirst({
          where: { ticketNumber: ticketNumber.trim(), tenantId: tenant.id },
          include: { tenant: { select: { businessName: true, tenantCode: true } } }
        });
        if (one) results.push(one);
      } else if (tenant) {
        const list = await this.prisma.supportTicket.findMany({
          where: {
            tenantId: tenant.id,
            NOT: { subject: { startsWith: '[PRE-LOGIN]' } }
          },
          orderBy: { createdAt: 'desc' },
          take: 25
        });
        results.push(...list);
      }
    } catch {
      // Fall back to local log if DB unreachable
    }

    if (results.length === 0 && fs.existsSync(this.escalationFallbackPath)) {
      try {
        const local = JSON.parse(fs.readFileSync(this.escalationFallbackPath, 'utf8'));
        if (Array.isArray(local)) {
          const filtered = ticketNumber
            ? local.filter((r: any) => r.ticketNumber === ticketNumber.trim())
            : tenant
              ? local.filter((r: any) => r.tenantCode === tenant.tenantCode)
              : [];
          results.push(...filtered.slice(0, 15));
        }
      } catch {
        // Ignore
      }
    }

    return {
      success: true,
      tickets: results
    };
  }
}
