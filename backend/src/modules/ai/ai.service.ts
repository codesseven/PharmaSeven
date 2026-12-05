// PHARMA SEVEN - Complete Enterprise AI Assistant Orchestrator Service
// Multi-Tenant Strict Isolation, OpenAI + Multi-Provider Streaming, RAG + Tool Calling, Usage & Cost Tracking.

import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { loadEffectiveAiBrainConfig, getMaskedAiBrainConfig, saveAiBrainConfig } from '../support/ai-brain-config';
import {
  INDIAN_LANGUAGE_NAMES,
  IndianLanguageCode,
  OFFICIAL_SUPPORT_CHANNELS,
  resolveStickyLanguage,
  solveSupportLocally
} from '../support/support-knowledge';
import { AiAttachmentsService, IncomingAttachmentDto, ParsedAttachmentResult } from './ai-attachments.service';
import { AiRagService, RetrievedChunk } from './ai-rag.service';
import { AiToolActorContext, AiToolCallRecord, AiToolsService } from './ai-tools.service';

export interface AiRequestActor {
  tenantDbId: string;
  tenantCode: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  userRole: string;
  businessType?: string | null;
}

export interface StreamTurnPayload {
  message: string;
  language?: IndianLanguageCode | 'auto';
  attachments?: IncomingAttachmentDto[];
  clientContext?: {
    currentTab?: string;
    isDesktopElectron?: boolean;
    isOnline?: boolean;
    scannerConnected?: boolean;
    scannerCount?: number;
    pendingSyncCount?: number;
    recentError?: string;
  };
}

export type StreamEventEmitter = (event: string, data: any) => void;

const MODEL_PRICING_PER_1K: Record<string, { inUsd: number; outUsd: number }> = {
  'gpt-4o-mini': { inUsd: 0.00015, outUsd: 0.0006 },
  'gpt-4o': { inUsd: 0.0025, outUsd: 0.01 },
  'gpt-4.1-mini': { inUsd: 0.0004, outUsd: 0.0016 },
  'claude-3-5-sonnet-latest': { inUsd: 0.003, outUsd: 0.015 },
  'claude-sonnet-4-20250514': { inUsd: 0.003, outUsd: 0.015 },
  'claude-3-5-haiku-latest': { inUsd: 0.0008, outUsd: 0.004 },
  'gemini-2.5-flash': { inUsd: 0.00015, outUsd: 0.0006 },
  'gemini-2.0-flash': { inUsd: 0.0001, outUsd: 0.0004 },
  'gemini-2.5-pro': { inUsd: 0.00125, outUsd: 0.005 }
};

function estimateCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  const rate = MODEL_PRICING_PER_1K[model] || { inUsd: 0.0005, outUsd: 0.0015 };
  return Number((((promptTokens / 1000) * rate.inUsd) + ((completionTokens / 1000) * rate.outUsd)).toFixed(6));
}

function approximateTokens(text: string): number {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

@Injectable()
export class AiService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiRagService) private readonly ragService: AiRagService,
    @Inject(AiToolsService) private readonly toolsService: AiToolsService,
    @Inject(AiAttachmentsService) private readonly attachmentsService: AiAttachmentsService
  ) {}

  async getOrInitGlobalConfig() {
    let cfg = await this.prisma.aIAgentConfiguration.findUnique({ where: { scopeKey: 'GLOBAL' } });
    if (!cfg) {
      cfg = await this.prisma.aIAgentConfiguration.create({
        data: {
          scopeKey: 'GLOBAL',
          aiEnabled: true,
          activeProvider: 'openai',
          activeModel: 'gpt-4o-mini',
          fallbackProvidersJson: ['claude', 'gemini', 'gateway'],
          defaultLanguage: 'en',
          voiceEnabled: true,
          streamingEnabled: true,
          attachmentsEnabled: true,
          rateLimitPerMinute: 25,
          dailyTokenCapPerTenant: 250000,
          rolePermissionsJson: {
            Owner: ['ALL'],
            'Branch Manager': ['ALL'],
            Pharmacist: ['DIAGNOSTICS', 'INVENTORY', 'COMPLIANCE', 'TICKETS'],
            'Billing Staff': ['POS', 'PRINTER', 'SCANNER', 'TICKETS'],
            Accountant: ['GST', 'ACCOUNTS', 'SUBSCRIPTION', 'TICKETS'],
            'Inventory Manager': ['INVENTORY', 'BATCHES', 'PURCHASE', 'TICKETS']
          }
        }
      });
    }
    return cfg;
  }

  async getPublicStatus(actor: AiRequestActor) {
    const dbCfg = await this.getOrInitGlobalConfig();
    const brain = getMaskedAiBrainConfig();
    const openAiActive = brain.openai.configured && brain.openai.enabled;
    const claudeActive = brain.claude.configured && brain.claude.enabled;
    const geminiActive = brain.gemini.configured && brain.gemini.enabled;
    const gatewayActive = brain.gateway.configured && brain.gateway.enabled;

    const configuredProviders: string[] = [];
    if (openAiActive) configuredProviders.push('openai');
    if (claudeActive) configuredProviders.push('claude');
    if (geminiActive) configuredProviders.push('gemini');
    if (gatewayActive) configuredProviders.push('gateway');

    const authorizedTools = this.toolsService
      .getAuthorizedToolDefinitions(actor.userRole, Boolean(actor.tenantDbId))
      .map((t) => ({ name: t.name, description: t.description }));

    return {
      success: true,
      aiEnabled: dbCfg.aiEnabled,
      activeProvider: dbCfg.activeProvider,
      activeModel: dbCfg.activeModel,
      llmConfigured: configuredProviders.length > 0,
      configuredProviders,
      defaultLanguage: dbCfg.defaultLanguage || 'en',
      voiceEnabled: dbCfg.voiceEnabled,
      streamingEnabled: dbCfg.streamingEnabled,
      attachmentsEnabled: dbCfg.attachmentsEnabled,
      authorizedToolsCount: authorizedTools.length,
      authorizedTools,
      supportChannels: OFFICIAL_SUPPORT_CHANNELS
    };
  }

  private async verifyConversationAccess(conversationId: string, actor: AiRequestActor) {
    const conv = await this.prisma.aIConversation.findUnique({ where: { id: conversationId } });
    if (!conv) {
      throw new NotFoundException('AI conversation not found.');
    }
    const isSuper = actor.userRole === 'Super Admin' || actor.userRole === 'SUPER_ADMIN';
    if (!isSuper && conv.tenantId !== actor.tenantDbId) {
      throw new ForbiddenException('CROSS_TENANT_DENIED: Cannot access conversations from another store.');
    }
    const isLeader = isSuper || actor.userRole === 'Owner';
    if (!isLeader && actor.userId && conv.userId && conv.userId !== actor.userId) {
      throw new ForbiddenException('CONVERSATION_ACCESS_DENIED: You can only access your own AI conversations.');
    }
    return conv;
  }

  async listConversations(actor: AiRequestActor, query?: string, limit = 40, offset = 0) {
    const isLeader = actor.userRole === 'Super Admin' || actor.userRole === 'SUPER_ADMIN' || actor.userRole === 'Owner';
    const where: any = {
      tenantId: actor.tenantDbId,
      isArchived: false
    };
    if (!isLeader && actor.userId) {
      where.userId = actor.userId;
    }
    if (query && query.trim()) {
      where.title = { contains: query.trim(), mode: 'insensitive' };
    }

    const [items, total] = await Promise.all([
      this.prisma.aIConversation.findMany({
        where,
        include: { _count: { select: { messages: true } } },
        orderBy: [{ isPinned: 'desc' }, { lastMessageAt: 'desc' }],
        take: Math.min(100, Math.max(1, Number(limit) || 40)),
        skip: Math.max(0, Number(offset) || 0)
      }),
      this.prisma.aIConversation.count({ where })
    ]);

    return { success: true, conversations: items, total };
  }

  async createConversation(actor: AiRequestActor, title?: string) {
    const conv = await this.prisma.aIConversation.create({
      data: {
        tenantId: actor.tenantDbId,
        userId: actor.userId || null,
        ownerEmail: actor.userEmail || null,
        title: (title || 'New AI Support Chat').trim().slice(0, 190),
        businessType: actor.businessType || null
      }
    });
    return { success: true, conversation: conv };
  }

  async updateConversation(
    conversationId: string,
    actor: AiRequestActor,
    patch: { title?: string; isPinned?: boolean; isArchived?: boolean }
  ) {
    await this.verifyConversationAccess(conversationId, actor);
    const updated = await this.prisma.aIConversation.update({
      where: { id: conversationId },
      data: {
        ...(typeof patch.title === 'string' && patch.title.trim() ? { title: patch.title.trim().slice(0, 190) } : {}),
        ...(typeof patch.isPinned === 'boolean' ? { isPinned: patch.isPinned } : {}),
        ...(typeof patch.isArchived === 'boolean' ? { isArchived: patch.isArchived } : {})
      }
    });
    return { success: true, conversation: updated };
  }

  async deleteConversation(conversationId: string, actor: AiRequestActor) {
    await this.verifyConversationAccess(conversationId, actor);
    await this.prisma.aIConversation.delete({ where: { id: conversationId } });
    return { success: true, deletedId: conversationId };
  }

  async getMessages(conversationId: string, actor: AiRequestActor, limit = 60, offset = 0) {
    const conv = await this.verifyConversationAccess(conversationId, actor);
    const messages = await this.prisma.aIMessage.findMany({
      where: { conversationId },
      include: { feedbacks: { orderBy: { createdAt: 'desc' }, take: 1 } },
      orderBy: { createdAt: 'asc' },
      take: Math.min(200, Math.max(1, Number(limit) || 60)),
      skip: Math.max(0, Number(offset) || 0)
    });
    return { success: true, conversation: conv, messages };
  }

  private async enforceUsageRateLimit(actor: AiRequestActor, rateLimitPerMin: number, dailyCap: number) {
    const oneMinAgo = new Date(Date.now() - 60 * 1000);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [recentCount, todayAgg] = await Promise.all([
      this.prisma.aIUsageLog.count({
        where: {
          tenantId: actor.tenantDbId,
          createdAt: { gte: oneMinAgo },
          ...(actor.userId ? { userId: actor.userId } : {})
        }
      }),
      this.prisma.aIUsageLog.aggregate({
        where: { tenantId: actor.tenantDbId, createdAt: { gte: startOfDay } },
        _sum: { totalTokens: true }
      })
    ]);

    if (recentCount >= rateLimitPerMin) {
      await this.prisma.aIUsageLog.create({
        data: {
          tenantId: actor.tenantDbId,
          userId: actor.userId || null,
          provider: 'RATE_LIMITER',
          model: 'GUARD',
          status: 'RATE_LIMITED',
          errorMessage: `Exceeded ${rateLimitPerMin} AI requests per minute.`
        }
      });
      throw new HttpException(
        `AI rate limit reached (${rateLimitPerMin} requests/minute). Please wait a few seconds before sending again.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const usedToday = todayAgg?._sum?.totalTokens || 0;
    if (dailyCap > 0 && usedToday >= dailyCap) {
      throw new HttpException(
        `Daily tenant AI token cap (${dailyCap.toLocaleString()}) reached. Contact your Super Admin to raise the quota.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }

  private buildEnterpriseSystemPrompt(
    actor: AiRequestActor,
    payload: StreamTurnPayload,
    resolvedLang: IndianLanguageCode,
    ragChunks: RetrievedChunk[],
    authorizedToolsCount: number,
    customSystemPrompt?: string | null
  ): string {
    const ctx = payload.clientContext || {};
    const targetLangName = INDIAN_LANGUAGE_NAMES[resolvedLang] || 'English';
    const langInstruction = `Reply strictly in natural **${targetLangName}**. Supports all Indian languages seamlessly (English, Marathi, Hindi, Gujarati, Tamil, Telugu, Kannada, Bengali, Malayalam, Punjabi). Keep any switched language sticky across upcoming messages.`;

    const ragContextBlock =
      ragChunks.length > 0
        ? ragChunks
            .map(
              (c, i) =>
                `[Verified Doc #${i + 1}: ${c.title} | Module: ${c.moduleTag}]\n${c.content}`
            )
            .join('\n\n')
        : 'No extra module documents matched; stick strictly to verified PHARMA SEVEN capabilities or run a backend diagnostic tool.';

    return `${customSystemPrompt ? `${customSystemPrompt}\n\n` : ''}You are the PHARMA SEVEN Enterprise AI Assistant & Technical Support Specialist powered by CODESSEVEN.
${langInstruction}

PROGRESSIVE HUMAN CONVERSATION RULES:
1. **ANSWER ONLY WHAT WAS ASKED (SHORT FIRST):** Start brief, warm, and natural (2–4 sentences covering ONLY the asked question/module). NEVER dump extra modules or long checklists on turn 1.
2. **DEEP ONLY ON FOLLOW-UP:** If the user follows up asking "tell me more", "detail", "deep", "step by step", "how does it work", give a clear step-by-step deep walkthrough ONLY for that active topic.
3. **NATURAL GREETINGS:** Match greetings cleanly ("Good morning" -> "Good morning! How can I help you today?").
4. **HONESTY & SAFETY:** Never falsely claim to be human, never invent features, never leak source code/DB schemas/secrets/cross-tenant data, never suggest destructive actions without confirmation. Run authorized backend tools BEFORE guessing store state.
5. You have ${authorizedToolsCount} authorized tools available.

CURRENT SESSION CONTEXT:
- Business Type: ${actor.businessType || 'RETAIL_PHARMACY'} | Role: ${actor.userRole} | Screen: ${ctx.currentTab || 'Unknown'}
- Runtime: ${ctx.isDesktopElectron ? 'Windows Desktop (.exe)' : 'Web'} | Network: ${ctx.isOnline === false ? 'Offline' : 'Online'} | Scanner: ${ctx.scannerConnected === true ? 'Connected' : ctx.scannerConnected === false ? 'Disconnected' : 'Unknown'}

VERIFIED KNOWLEDGE:
${ragContextBlock}`;
  }

  private async executeOpenAiWithTools(
    apiKey: string,
    baseUrl: string,
    model: string,
    systemPrompt: string,
    historyMsgs: Array<{ role: string; content: string; imageUrls?: string[] }>,
    actor: AiToolActorContext,
    emit: StreamEventEmitter,
    abortSignal?: AbortSignal
  ): Promise<{
    text: string;
    promptTokens: number;
    completionTokens: number;
    toolRecords: AiToolCallRecord[];
    aborted: boolean;
  }> {
    const tools = this.toolsService.getAuthorizedToolDefinitions(actor.userRole, Boolean(actor.tenantDbId));
    const openAiTools = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }
    }));

    const apiMessages: any[] = [{ role: 'system', content: systemPrompt }];
    for (const h of historyMsgs) {
      if (h.role === 'user' && Array.isArray(h.imageUrls) && h.imageUrls.length > 0) {
        apiMessages.push({
          role: 'user',
          content: [
            { type: 'text', text: h.content },
            ...h.imageUrls.map((url) => ({ type: 'image_url', image_url: { url } }))
          ]
        });
      } else {
        apiMessages.push({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          content: h.content
        });
      }
    }

    const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
    let totalPrompt = 0;
    let totalCompletion = 0;
    const toolRecords: AiToolCallRecord[] = [];

    // Up to 3 autonomous tool rounds before streaming final user response
    for (let round = 0; round < 3; round++) {
      if (abortSignal?.aborted) {
        return { text: '', promptTokens: totalPrompt, completionTokens: totalCompletion, toolRecords, aborted: true };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        signal: abortSignal,
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 1400,
          tools: openAiTools.length > 0 ? openAiTools : undefined,
          messages: apiMessages
        })
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => res.statusText);
        throw new Error(`Provider HTTP ${res.status}: ${errBody.slice(0, 220)}`);
      }

      const data: any = await res.json();
      totalPrompt += data?.usage?.prompt_tokens || 0;
      totalCompletion += data?.usage?.completion_tokens || 0;

      const choice = data?.choices?.[0]?.message;
      if (!choice) throw new Error('Empty response returned by OpenAI provider.');

      if (Array.isArray(choice.tool_calls) && choice.tool_calls.length > 0) {
        apiMessages.push({
          role: 'assistant',
          content: choice.content || null,
          tool_calls: choice.tool_calls
        });

        for (const tc of choice.tool_calls) {
          const fnName = tc?.function?.name || '';
          let parsedArgs = {};
          try {
            parsedArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }

          emit('tool_start', { toolName: fnName, args: parsedArgs });
          const rec = await this.toolsService.executeTool(fnName, parsedArgs, actor);
          toolRecords.push(rec);
          emit('tool_result', rec);

          apiMessages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify({ status: rec.status, summary: rec.summary, data: rec.data || null })
          });
        }
        continue;
      }

      // Now stream final answer cleanly (or stream chunk-by-chunk if already completed)
      const directText = String(choice.content || '');
      if (directText && round > 0) {
        // Already synthesized after tool calls — stream cleanly without redundant 2nd billing
        const words = directText.match(/\S+\s*/g) || [directText];
        for (const w of words) {
          if (abortSignal?.aborted) {
            return { text: directText, promptTokens: totalPrompt, completionTokens: totalCompletion, toolRecords, aborted: true };
          }
          emit('delta', { delta: w });
          await new Promise((r) => setTimeout(r, 8));
        }
        return { text: directText, promptTokens: totalPrompt, completionTokens: totalCompletion, toolRecords, aborted: false };
      }

      // If round === 0 had no tool calls, perform native SSE streaming when single-shot or return text cleanly
      if (directText) {
        const words = directText.match(/\S+\s*/g) || [directText];
        for (const w of words) {
          if (abortSignal?.aborted) {
            return { text: directText, promptTokens: totalPrompt, completionTokens: totalCompletion, toolRecords, aborted: true };
          }
          emit('delta', { delta: w });
          await new Promise((r) => setTimeout(r, 8));
        }
        return { text: directText, promptTokens: totalPrompt, completionTokens: totalCompletion, toolRecords, aborted: false };
      }
    }

    // Fallback final synthesis call without tools after max tool rounds
    const streamRes = await fetch(endpoint, {
      method: 'POST',
      signal: abortSignal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 1400,
        stream: true,
        messages: apiMessages
      })
    });

    if (!streamRes.ok || !streamRes.body) {
      throw new Error(`Streaming synthesis failed with HTTP ${streamRes.status}`);
    }

    const reader = streamRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let assembled = '';
    try {
      while (true) {
        if (abortSignal?.aborted) {
          return { text: assembled, promptTokens: totalPrompt, completionTokens: approximateTokens(assembled), toolRecords, aborted: true };
        }
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith('data:')) continue;
          const payloadStr = t.slice(5).trim();
          if (payloadStr === '[DONE]') continue;
          try {
            const j = JSON.parse(payloadStr);
            const delta = j?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta) {
              assembled += delta;
              emit('delta', { delta });
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return {
      text: assembled,
      promptTokens: totalPrompt || approximateTokens(systemPrompt),
      completionTokens: totalCompletion || approximateTokens(assembled),
      toolRecords,
      aborted: Boolean(abortSignal?.aborted)
    };
  }

  private async executeDeterministicDiagnosticReply(
    query: string,
    language: IndianLanguageCode,
    historyTurns: Array<{ role: 'user' | 'assistant'; text: string; language?: string }>,
    attachments: ParsedAttachmentResult[],
    ragChunks: RetrievedChunk[],
    actor: AiToolActorContext,
    clientCtx: StreamTurnPayload['clientContext'],
    emit: StreamEventEmitter,
    abortSignal?: AbortSignal
  ): Promise<{ text: string; toolRecords: AiToolCallRecord[]; aborted: boolean }> {
    const qLower = query.toLowerCase();
    const toolRecords: AiToolCallRecord[] = [];
    const wantsLiveCheck =
      /\b(check\s+(my\s+)?(license|subscription|sync|pending|health|scanner|printer|stock|status)|run\s+(a\s+)?(health|diagnostic|check)|my\s+(license|subscription|sync|scanner|printer|pending)\s+status|how\s+many\s+(pending|expired|low\s*stock))/i.test(
        qLower
      );

    if (wantsLiveCheck) {
      const autoToolsToRun: string[] = [];
      if (/license|expiry|plan|subscription|renew/i.test(qLower)) {
        autoToolsToRun.push('check_license_status', 'check_subscription_status');
      }
      if (/sync|offline|pending|backup|cloud|queue/i.test(qLower)) {
        autoToolsToRun.push('check_sync_status', 'check_pending_sync_records');
      }
      if (/scan|barcode|printer|thermal|gun|bluetooth|usb|receipt/i.test(qLower)) {
        autoToolsToRun.push('check_printer_and_scanner_status');
      }
      if (/stock|batch|expired|low.?stock|inventory/i.test(qLower)) {
        autoToolsToRun.push('check_inventory_alerts_summary');
      }
      if (/health|diagnos|full.*check|version/i.test(qLower) || autoToolsToRun.length === 0) {
        autoToolsToRun.push('check_application_health');
      }

      for (const tName of Array.from(new Set(autoToolsToRun)).slice(0, 3)) {
        if (abortSignal?.aborted) break;
        const def = this.toolsService
          .getAuthorizedToolDefinitions(actor.userRole, Boolean(actor.tenantDbId))
          .find((t) => t.name === tName);
        if (!def) continue;
        emit('tool_start', { toolName: tName, args: {} });
        const res = await this.toolsService.executeTool(tName, {}, actor);
        toolRecords.push(res);
        emit('tool_result', res);
      }
    }

    const replyParts: string[] = [];

    // 1. If attachments were uploaded, focus directly on the attachment
    if (attachments.length > 0) {
      for (const att of attachments) {
        if (att.kind === 'IMAGE') {
          replyParts.push(
            `I received your screenshot (\`${att.name}\`), but automated image reading needs an active OpenAI Vision, Claude, or Gemini key in **Super Admin → Enterprise AI Management**. What short error text do you see in it?`
          );
        } else if (att.extractedText) {
          replyParts.push(
            `Here is what I extracted from **${att.name}** (${att.kind}):\n\`\`\`text\n${att.extractedText.slice(0, 1200)}\n\`\`\``
          );
        }
        if (att.warnings.length > 0) replyParts.push(att.warnings.join(' '));
      }
    }

    // 2. Live tool output summary if user requested checks
    if (toolRecords.length > 0) {
      for (const r of toolRecords) {
        replyParts.push(`- **${r.summary}**`);
      }
    }

    // 3. Direct, concise human-style answer to ONLY what user asked (in sticky resolved Indian language)
    const localMatch = solveSupportLocally(query, historyTurns, {
      currentTab: clientCtx?.currentTab,
      isDesktopElectron: clientCtx?.isDesktopElectron,
      isOnline: clientCtx?.isOnline,
      scannerConnected: clientCtx?.scannerConnected,
      scannerCount: clientCtx?.scannerCount,
      businessType: actor.businessType || undefined,
      activeRole: actor.userRole,
      pendingSyncCount: clientCtx?.pendingSyncCount,
      preferredLang: language
    });

    if (localMatch.topic !== 'CLARIFY' || (toolRecords.length === 0 && attachments.length === 0)) {
      if (localMatch.topic === 'CLARIFY' && ragChunks.length > 0 && ragChunks[0].score >= 6) {
        const focusedSentences = ragChunks[0].content
          .split(/\r?\n/)
          .filter((l) => l.trim())
          .slice(0, 3)
          .join('\n');
        replyParts.push(focusedSentences);
      } else if (!(toolRecords.length > 0 && localMatch.topic === 'CLARIFY')) {
        replyParts.push(localMatch.reply);
      }
    }

    const fullText = replyParts.join('\n\n').trim() || 'How can I help you with PHARMA SEVEN today?';
    const chunks = fullText.match(/\S+\s*|\n/g) || [fullText];
    let assembled = '';
    for (const ch of chunks) {
      if (abortSignal?.aborted) {
        return { text: assembled || fullText, toolRecords, aborted: true };
      }
      assembled += ch;
      emit('delta', { delta: ch });
      await new Promise((r) => setTimeout(r, 8));
    }

    return { text: fullText, toolRecords, aborted: false };
  }

  async streamConversationTurn(
    conversationId: string,
    actor: AiRequestActor,
    payload: StreamTurnPayload,
    emit: StreamEventEmitter,
    abortSignal?: AbortSignal
  ) {
    const startMs = Date.now();
    const conv = await this.verifyConversationAccess(conversationId, actor);
    const dbCfg = await this.getOrInitGlobalConfig();

    if (!dbCfg.aiEnabled) {
      throw new ForbiddenException('AI Assistant is currently disabled by your Platform Super Admin.');
    }

    const messageText = String(payload?.message || '').trim();
    const incomingFiles = Array.isArray(payload?.attachments) ? payload.attachments : [];
    if (!messageText && incomingFiles.length === 0) {
      throw new BadRequestException('Please type a message or attach a file/screenshot.');
    }

    if (incomingFiles.length > 0 && !dbCfg.attachmentsEnabled) {
      throw new ForbiddenException('File and screenshot uploads are disabled by AI policy.');
    }

    await this.enforceUsageRateLimit(actor, dbCfg.rateLimitPerMinute, dbCfg.dailyTokenCapPerTenant);

    const parsedAttachments =
      incomingFiles.length > 0 ? this.attachmentsService.parseAndValidateAttachments(incomingFiles) : [];

    // Build augmented user query for storage & RAG without leaking raw base64 bloat into prompt text
    const attachmentSummaryLines = parsedAttachments.map((a) =>
      a.kind === 'IMAGE'
        ? `[Attachment: ${a.name} (${a.mimeType}, ${Math.round(a.sizeBytes / 1024)} KB)]`
        : `[Attachment: ${a.name} (${a.kind})]\n${a.extractedText.slice(0, 3500)}`
    );
    const effectiveUserPrompt = [messageText, ...attachmentSummaryLines].filter(Boolean).join('\n\n');

    // Auto-title conversation on first user message
    const existingMsgCount = await this.prisma.aIMessage.count({ where: { conversationId } });
    if (existingMsgCount === 0 && (conv.title === 'New AI Support Chat' || !conv.title)) {
      const autoTitle = (messageText || parsedAttachments[0]?.name || 'Support Inquiry').slice(0, 80);
      await this.prisma.aIConversation.update({
        where: { id: conversationId },
        data: { title: autoTitle, lastMessageAt: new Date() }
      });
    } else {
      await this.prisma.aIConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() }
      });
    }

    // Load last 10 turns BEFORE resolving sticky language ("marathi madhe sang" -> auto next Marathi)
    const priorMessagesRaw = await this.prisma.aIMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });
    const priorMessages = priorMessagesRaw.reverse();
    const priorHistoryTurns = priorMessages.map((m) => ({
      role: (m.role === 'ASSISTANT' ? 'assistant' : 'user') as 'user' | 'assistant',
      text: m.content,
      language: m.language
    }));
    const { language: resolvedLang } = resolveStickyLanguage(
      messageText,
      priorHistoryTurns,
      payload.language || 'auto'
    );
    emit('language', { language: resolvedLang });

    // Save User message cleanly with resolved sticky language
    const userMessage = await this.prisma.aIMessage.create({
      data: {
        conversationId,
        userId: actor.userId || null,
        role: 'USER',
        content: messageText || `Uploaded ${parsedAttachments.map((a) => a.name).join(', ')}`,
        language: resolvedLang,
        attachmentsJson: parsedAttachments.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          kind: a.kind,
          sizeBytes: a.sizeBytes,
          warnings: a.warnings
        }))
      }
    });

    emit('user_saved', { userMessage });

    // Retrieve verified RAG chunks scoped cleanly to tenant & RBAC
    const ragChunks = await this.ragService.retrieveRelevantChunks(
      messageText || parsedAttachments.map((a) => a.extractedText).join(' '),
      {
        tenantId: actor.tenantDbId,
        isSuperAdmin: actor.userRole === 'Super Admin' || actor.userRole === 'SUPER_ADMIN',
        topK: 5
      }
    );

    const citations = ragChunks.map((c) => ({
      documentId: c.documentId,
      title: c.title,
      moduleTag: c.moduleTag,
      score: c.score
    }));
    emit('citations', { citations });

    const historyForLlm = priorMessages.slice(-10).map((m) => ({
      role: m.role === 'ASSISTANT' ? 'assistant' : 'user',
      content: m.content
    }));

    historyForLlm.push({
      role: 'user',
      content: effectiveUserPrompt,
      ...(parsedAttachments.some((a) => a.imageDataUrl)
        ? {
            imageUrls: parsedAttachments
              .filter((a) => a.imageDataUrl)
              .map((a) => a.imageDataUrl!)
          }
        : {})
    } as any);

    const toolActor: AiToolActorContext = {
      tenantDbId: actor.tenantDbId,
      tenantCode: actor.tenantCode,
      userId: actor.userId,
      userRole: actor.userRole,
      userName: actor.userName,
      userEmail: actor.userEmail,
      businessType: actor.businessType,
      conversationId
    };

    const authorizedTools = this.toolsService.getAuthorizedToolDefinitions(actor.userRole, Boolean(actor.tenantDbId));
    const systemPrompt = this.buildEnterpriseSystemPrompt(
      actor,
      payload,
      resolvedLang,
      ragChunks,
      authorizedTools.length,
      dbCfg.systemPrompt
    );

    const brainCfg = loadEffectiveAiBrainConfig();
    let finalText = '';
    let usedProvider = 'VERIFIED_DIAGNOSTICS';
    let usedModel = 'PHARMASEVEN_RAG_TOOLS';
    let promptTokens = approximateTokens(systemPrompt + effectiveUserPrompt);
    let completionTokens = 0;
    let toolRecords: AiToolCallRecord[] = [];
    let isPartial = false;
    let lastProviderError = '';

    // Primary OpenAI + Multi-Provider Attempt (per Section 13: OpenAI primary + failover)
    const providerOrder = [
      dbCfg.activeProvider,
      ...(Array.isArray(brainCfg.providerOrder) ? brainCfg.providerOrder : ['openai', 'claude', 'gemini', 'gateway'])
    ];
    const uniqueProviders = Array.from(new Set(providerOrder));

    let solvedByLlm = false;
    for (const prov of uniqueProviders) {
      if (abortSignal?.aborted) break;
      try {
        if (prov === 'openai' && brainCfg.openai.enabled && brainCfg.openai.apiKey) {
          const model =
            dbCfg.activeProvider === 'openai' && dbCfg.activeModel
              ? dbCfg.activeModel
              : brainCfg.openai.model || 'gpt-4o-mini';
          const out = await this.executeOpenAiWithTools(
            brainCfg.openai.apiKey,
            'https://api.openai.com/v1',
            model,
            systemPrompt,
            historyForLlm,
            toolActor,
            emit,
            abortSignal
          );
          finalText = out.text;
          promptTokens = out.promptTokens || promptTokens;
          completionTokens = out.completionTokens || approximateTokens(finalText);
          toolRecords = out.toolRecords;
          isPartial = out.aborted;
          usedProvider = 'openai';
          usedModel = model;
          solvedByLlm = true;
          break;
        }

        if (prov === 'gateway' && brainCfg.gateway.enabled && brainCfg.gateway.baseUrl) {
          const { assertSafeExternalUrl } = await import('../../common/config/security.config');
          const safeBaseUrl = assertSafeExternalUrl(brainCfg.gateway.baseUrl).toString().replace(/\/+$/, '');
          const model = brainCfg.gateway.model || 'gpt-4o-mini';
          const out = await this.executeOpenAiWithTools(
            brainCfg.gateway.apiKey,
            safeBaseUrl,
            model,
            systemPrompt,
            historyForLlm,
            toolActor,
            emit,
            abortSignal
          );
          finalText = out.text;
          promptTokens = out.promptTokens || promptTokens;
          completionTokens = out.completionTokens || approximateTokens(finalText);
          toolRecords = out.toolRecords;
          isPartial = out.aborted;
          usedProvider = 'gateway';
          usedModel = model;
          solvedByLlm = true;
          break;
        }

        if (prov === 'claude' && brainCfg.claude.enabled && brainCfg.claude.apiKey) {
          const model = brainCfg.claude.model || 'claude-3-5-sonnet-latest';
          const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            signal: abortSignal,
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': brainCfg.claude.apiKey,
              'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
              model,
              max_tokens: 1400,
              temperature: 0.3,
              system: systemPrompt,
              messages: historyForLlm.map((h) => ({ role: h.role, content: h.content }))
            })
          });
          if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
          const data: any = await res.json();
          const text = String(data?.content?.[0]?.text || '');
          if (text) {
            for (const w of text.match(/\S+\s*/g) || [text]) {
              if (abortSignal?.aborted) {
                isPartial = true;
                break;
              }
              emit('delta', { delta: w });
              await new Promise((r) => setTimeout(r, 8));
            }
            finalText = text;
            promptTokens = data?.usage?.input_tokens || promptTokens;
            completionTokens = data?.usage?.output_tokens || approximateTokens(text);
            usedProvider = 'claude';
            usedModel = model;
            solvedByLlm = true;
            break;
          }
        }

        if (prov === 'gemini' && brainCfg.gemini.enabled && brainCfg.gemini.apiKey) {
          const model = brainCfg.gemini.model || 'gemini-2.5-flash';
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(brainCfg.gemini.apiKey)}`;
          const res = await fetch(url, {
            method: 'POST',
            signal: abortSignal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: historyForLlm.map((h) => ({
                role: h.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: h.content }]
              })),
              generationConfig: { temperature: 0.3, maxOutputTokens: 1400 }
            })
          });
          if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
          const data: any = await res.json();
          const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '');
          if (text) {
            for (const w of text.match(/\S+\s*/g) || [text]) {
              if (abortSignal?.aborted) {
                isPartial = true;
                break;
              }
              emit('delta', { delta: w });
              await new Promise((r) => setTimeout(r, 8));
            }
            finalText = text;
            promptTokens = data?.usageMetadata?.promptTokenCount || promptTokens;
            completionTokens = data?.usageMetadata?.candidatesTokenCount || approximateTokens(text);
            usedProvider = 'gemini';
            usedModel = model;
            solvedByLlm = true;
            break;
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || abortSignal?.aborted) {
          isPartial = true;
          break;
        }
        lastProviderError = err?.message || `Provider ${prov} error`;
        await this.prisma.aIUsageLog
          .create({
            data: {
              tenantId: actor.tenantDbId,
              userId: actor.userId || null,
              conversationId,
              provider: prov,
              model: dbCfg.activeModel,
              status: 'ERROR',
              latencyMs: Date.now() - startMs,
              errorMessage: lastProviderError.slice(0, 1000)
            }
          })
          .catch(() => {});
      }
    }

    if (!solvedByLlm) {
      const fallback = await this.executeDeterministicDiagnosticReply(
        messageText || parsedAttachments.map((a) => a.name).join(' '),
        resolvedLang,
        priorHistoryTurns,
        parsedAttachments,
        ragChunks,
        toolActor,
        payload.clientContext,
        emit,
        abortSignal
      );
      finalText = fallback.text;
      toolRecords = [...toolRecords, ...fallback.toolRecords];
      isPartial = fallback.aborted;
      completionTokens = approximateTokens(finalText);
      if (lastProviderError) {
        finalText += `\n\n*(Note: Cloud AI provider returned: ${lastProviderError})*`;
      }
    }

    const totalTokens = promptTokens + completionTokens;
    const costUsd = solvedByLlm ? estimateCostUsd(usedModel, promptTokens, completionTokens) : 0;

    const assistantMessage = await this.prisma.aIMessage.create({
      data: {
        conversationId,
        userId: actor.userId || null,
        role: 'ASSISTANT',
        content: finalText || '(Response stopped before output)',
        language: resolvedLang,
        provider: usedProvider,
        model: usedModel,
        promptTokens,
        completionTokens,
        costUsd,
        toolCallsJson: toolRecords as any,
        ragCitationsJson: citations as any,
        isPartial
      }
    });

    await this.prisma.aIUsageLog
      .create({
        data: {
          tenantId: actor.tenantDbId,
          userId: actor.userId || null,
          conversationId,
          provider: usedProvider,
          model: usedModel,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCostUsd: costUsd,
          latencyMs: Date.now() - startMs,
          status: 'SUCCESS'
        }
      })
      .catch(() => {});

    emit('done', {
      assistantMessage,
      usage: { promptTokens, completionTokens, totalTokens, costUsd, latencyMs: Date.now() - startMs }
    });

    return assistantMessage;
  }

  async regenerateLastResponse(
    conversationId: string,
    actor: AiRequestActor,
    emit: StreamEventEmitter,
    abortSignal?: AbortSignal
  ) {
    await this.verifyConversationAccess(conversationId, actor);
    const lastUserMsg = await this.prisma.aIMessage.findFirst({
      where: { conversationId, role: 'USER' },
      orderBy: { createdAt: 'desc' }
    });
    if (!lastUserMsg) {
      throw new NotFoundException('No previous prompt found in this conversation to regenerate.');
    }

    // Delete any trailing assistant messages generated after lastUserMsg
    await this.prisma.aIMessage.deleteMany({
      where: {
        conversationId,
        role: 'ASSISTANT',
        createdAt: { gte: lastUserMsg.createdAt }
      }
    });

    return this.streamConversationTurn(
      conversationId,
      actor,
      {
        message: lastUserMsg.content,
        language: (lastUserMsg.language as any) || 'en'
      },
      emit,
      abortSignal
    );
  }

  async submitFeedback(
    messageId: string,
    actor: AiRequestActor,
    body: { rating: 'THUMBS_UP' | 'THUMBS_DOWN'; comment?: string; topic?: string }
  ) {
    const msg = await this.prisma.aIMessage.findUnique({
      where: { id: messageId },
      include: { conversation: true }
    });
    if (!msg) throw new NotFoundException('Message not found.');
    if (msg.conversation.tenantId !== actor.tenantDbId && actor.userRole !== 'Super Admin') {
      throw new ForbiddenException('CROSS_TENANT_DENIED');
    }
    const rating = body.rating === 'THUMBS_DOWN' ? 'THUMBS_DOWN' : 'THUMBS_UP';
    const fb = await this.prisma.aIFeedback.create({
      data: {
        tenantId: actor.tenantDbId,
        userId: actor.userId || null,
        conversationId: msg.conversationId,
        messageId,
        rating,
        comment: body.comment ? String(body.comment).slice(0, 1000) : null,
        topic: body.topic ? String(body.topic).slice(0, 75) : null
      }
    });
    return { success: true, feedback: fb };
  }

  async createEscalatedTicket(
    actor: AiRequestActor,
    body: {
      conversationId?: string;
      subject: string;
      issueDescription: string;
      errorDetails?: string;
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      contactName?: string;
      contactPhone?: string;
      contactEmail?: string;
      attachments?: IncomingAttachmentDto[];
      diagnostics?: Record<string, any>;
    }
  ) {
    if (!body?.issueDescription?.trim()) {
      throw new BadRequestException('Issue description is required.');
    }

    let conversationSummary: string | null = null;
    if (body.conversationId) {
      const conv = await this.verifyConversationAccess(body.conversationId, actor);
      const msgs = await this.prisma.aIMessage.findMany({
        where: { conversationId: conv.id },
        orderBy: { createdAt: 'desc' },
        take: 10
      });
      conversationSummary = msgs
        .reverse()
        .map((m) => `[${m.role}]: ${m.content.slice(0, 350)}`)
        .join('\n');
    }

    const validatedAttachments =
      Array.isArray(body.attachments) && body.attachments.length > 0
        ? this.attachmentsService.parseAndValidateAttachments(body.attachments).map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            kind: a.kind,
            sizeBytes: a.sizeBytes,
            extractedPreview: a.extractedText.slice(0, 600)
          }))
        : [];

    const priority = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(body.priority || '').toUpperCase())
      ? String(body.priority).toUpperCase()
      : 'HIGH';
    const ticketNumber = `AITKT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    const ticket = await this.prisma.aISupportTicket.create({
      data: {
        ticketNumber,
        tenantId: actor.tenantDbId,
        userId: actor.userId || null,
        conversationId: body.conversationId || null,
        businessType: actor.businessType || 'RETAIL_PHARMACY',
        contactName: body.contactName || actor.userName || 'Store User',
        contactPhone: body.contactPhone || null,
        contactEmail: body.contactEmail || actor.userEmail || null,
        subject: body.subject.trim().slice(0, 250),
        issueDescription: body.issueDescription.trim(),
        conversationSummary,
        errorDetails: body.errorDetails ? String(body.errorDetails).slice(0, 2500) : null,
        attachmentsJson: validatedAttachments,
        diagnosticsJson: body.diagnostics || {},
        priority,
        status: 'OPEN',
        resolutionHistory: [
          {
            actor: actor.userName || 'Client',
            action: 'SUBMITTED',
            note: 'Escalated from PHARMA SEVEN AI Technical Support.',
            timestamp: new Date().toISOString()
          }
        ]
      }
    });

    // Also mirror to legacy SupportTicket table so SubAdmin / SuperAdmin existing Support Desk displays it
    await this.prisma.supportTicket
      .create({
        data: {
          ticketNumber,
          tenantId: actor.tenantDbId,
          businessType: (actor.businessType as any) || 'RETAIL_PHARMACY',
          contactPerson: [ticket.contactName, ticket.contactPhone, ticket.contactEmail].filter(Boolean).join(' | ').slice(0, 145),
          subject: ticket.subject,
          priority,
          status: 'OPEN',
          messages: [
            {
              sender: ticket.contactName || 'Client',
              text: `${ticket.issueDescription}${conversationSummary ? `\n\n--- AI Summary ---\n${conversationSummary}` : ''}`,
              timestamp: new Date().toISOString()
            }
          ]
        }
      })
      .catch(() => {});

    return {
      success: true,
      ticket,
      supportChannels: OFFICIAL_SUPPORT_CHANNELS
    };
  }

  async listTenantTickets(actor: AiRequestActor) {
    const tickets = await this.prisma.aISupportTicket.findMany({
      where: { tenantId: actor.tenantDbId },
      orderBy: { createdAt: 'desc' },
      take: 40
    });
    return { success: true, tickets };
  }

  // ==================== SUPER ADMIN AI MANAGEMENT ====================
  async getSuperAdminAiConfig() {
    const [dbCfg, brainCfg] = await Promise.all([this.getOrInitGlobalConfig(), Promise.resolve(getMaskedAiBrainConfig())]);
    return { success: true, config: dbCfg, providers: brainCfg };
  }

  async updateSuperAdminAiConfig(body: any, adminEmail?: string) {
    await this.getOrInitGlobalConfig();
    const updatedDb = await this.prisma.aIAgentConfiguration.update({
      where: { scopeKey: 'GLOBAL' },
      data: {
        ...(typeof body.aiEnabled === 'boolean' ? { aiEnabled: body.aiEnabled } : {}),
        ...(typeof body.activeProvider === 'string' ? { activeProvider: body.activeProvider } : {}),
        ...(typeof body.activeModel === 'string' ? { activeModel: body.activeModel } : {}),
        ...(Array.isArray(body.fallbackProvidersJson) ? { fallbackProvidersJson: body.fallbackProvidersJson } : {}),
        ...(typeof body.systemPrompt === 'string' ? { systemPrompt: body.systemPrompt } : {}),
        ...(typeof body.defaultLanguage === 'string' ? { defaultLanguage: body.defaultLanguage } : {}),
        ...(typeof body.voiceEnabled === 'boolean' ? { voiceEnabled: body.voiceEnabled } : {}),
        ...(typeof body.streamingEnabled === 'boolean' ? { streamingEnabled: body.streamingEnabled } : {}),
        ...(typeof body.attachmentsEnabled === 'boolean' ? { attachmentsEnabled: body.attachmentsEnabled } : {}),
        ...(typeof body.rateLimitPerMinute === 'number' ? { rateLimitPerMinute: Math.max(1, body.rateLimitPerMinute) } : {}),
        ...(typeof body.dailyTokenCapPerTenant === 'number'
          ? { dailyTokenCapPerTenant: Math.max(1000, body.dailyTokenCapPerTenant) }
          : {}),
        ...(body.rolePermissionsJson && typeof body.rolePermissionsJson === 'object'
          ? { rolePermissionsJson: body.rolePermissionsJson }
          : {}),
        updatedBy: adminEmail || 'Super Admin'
      }
    });

    if (body.providers && typeof body.providers === 'object') {
      saveAiBrainConfig(body.providers);
    }

    return { success: true, config: updatedDb, providers: getMaskedAiBrainConfig() };
  }

  async getSuperAdminAnalytics() {
    const [usageAgg, errorCount, convCount, msgCount, ticketCounts, fbCounts, usageByTenantRaw, recentLogs, toolLogs, feedbacks, errorLogs] =
      await Promise.all([
        this.prisma.aIUsageLog.aggregate({
          _sum: { promptTokens: true, completionTokens: true, totalTokens: true, estimatedCostUsd: true },
          _count: { id: true }
        }),
        this.prisma.aIUsageLog.count({ where: { status: { in: ['ERROR', 'RATE_LIMITED'] } } }),
        this.prisma.aIConversation.count(),
        this.prisma.aIMessage.count(),
        this.prisma.aISupportTicket.groupBy({ by: ['status'], _count: { id: true } }),
        this.prisma.aIFeedback.groupBy({ by: ['rating'], _count: { id: true } }),
        this.prisma.aIUsageLog.groupBy({
          by: ['tenantId'],
          _sum: { totalTokens: true, estimatedCostUsd: true },
          _count: { id: true }
        }),
        this.prisma.aIUsageLog.findMany({
          include: { tenant: { select: { businessName: true, tenantCode: true } } },
          orderBy: { createdAt: 'desc' },
          take: 40
        }),
        this.prisma.aIToolExecution.findMany({
          include: { tenant: { select: { businessName: true, tenantCode: true } } },
          orderBy: { createdAt: 'desc' },
          take: 50
        }),
        this.prisma.aIFeedback.findMany({
          include: {
            tenant: { select: { businessName: true, tenantCode: true } },
            message: { select: { content: true, model: true } }
          },
          orderBy: { createdAt: 'desc' },
          take: 40
        }),
        this.prisma.aIUsageLog.findMany({
          where: { status: { in: ['ERROR', 'RATE_LIMITED'] } },
          include: { tenant: { select: { businessName: true, tenantCode: true } } },
          orderBy: { createdAt: 'desc' },
          take: 30
        })
      ]);

    const tenantIds = usageByTenantRaw.map((u) => u.tenantId).filter(Boolean) as string[];
    const tenants = tenantIds.length
      ? await this.prisma.tenant.findMany({
          where: { id: { in: tenantIds } },
          select: { id: true, businessName: true, tenantCode: true, businessType: true }
        })
      : [];
    const tenantMap = new Map(tenants.map((t) => [t.id, t]));

    const tenantBreakdown = usageByTenantRaw.map((u) => {
      const t = u.tenantId ? tenantMap.get(u.tenantId) : null;
      return {
        tenantId: u.tenantId,
        businessName: t?.businessName || 'Platform / Guest',
        tenantCode: t?.tenantCode || 'GLOBAL',
        businessType: t?.businessType || '-',
        requests: u._count.id,
        totalTokens: u._sum.totalTokens || 0,
        estimatedCostUsd: Number(u._sum.estimatedCostUsd || 0)
      };
    });

    return {
      success: true,
      summary: {
        totalRequests: usageAgg._count.id || 0,
        errorCount,
        totalConversations: convCount,
        totalMessages: msgCount,
        promptTokens: usageAgg._sum.promptTokens || 0,
        completionTokens: usageAgg._sum.completionTokens || 0,
        totalTokens: usageAgg._sum.totalTokens || 0,
        estimatedCostUsd: Number(usageAgg._sum.estimatedCostUsd || 0),
        ticketsByStatus: ticketCounts,
        feedbackByRating: fbCounts
      },
      tenantBreakdown,
      recentLogs,
      errorLogs,
      toolLogs,
      feedbacks
    };
  }

  async listSuperAdminConversations() {
    const items = await this.prisma.aIConversation.findMany({
      include: {
        tenant: { select: { businessName: true, tenantCode: true, businessType: true } },
        _count: { select: { messages: true, toolExecutions: true } }
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 60
    });
    return { success: true, conversations: items };
  }

  async listSuperAdminTickets() {
    const tickets = await this.prisma.aISupportTicket.findMany({
      include: { tenant: { select: { businessName: true, tenantCode: true, businessType: true } } },
      orderBy: { createdAt: 'desc' },
      take: 80
    });
    return { success: true, tickets };
  }

  async updateSuperAdminTicket(
    id: string,
    body: { status?: string; priority?: string; assignedAdminEmail?: string; resolutionNote?: string },
    adminEmail?: string
  ) {
    const existing = await this.prisma.aISupportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('AISupportTicket not found');

    const hist: any[] = Array.isArray(existing.resolutionHistory) ? [...(existing.resolutionHistory as any[])] : [];
    if (body.resolutionNote || body.status || body.assignedAdminEmail) {
      hist.push({
        actor: adminEmail || 'Super Admin',
        action: body.status ? `STATUS_${body.status}` : 'UPDATED',
        note: body.resolutionNote || `Assigned to ${body.assignedAdminEmail || 'Support Desk'}`,
        timestamp: new Date().toISOString()
      });
    }

    const updated = await this.prisma.aISupportTicket.update({
      where: { id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.priority ? { priority: body.priority } : {}),
        ...(body.assignedAdminEmail !== undefined ? { assignedAdminEmail: body.assignedAdminEmail } : {}),
        ...(body.status === 'RESOLVED' || body.status === 'CLOSED' ? { resolvedAt: new Date() } : {}),
        resolutionHistory: hist
      }
    });
    return { success: true, ticket: updated };
  }
}
