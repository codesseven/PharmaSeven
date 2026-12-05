// PHARMA SEVEN - Secure Server-Side Multi-Provider AI Brain Configuration
// Supports OpenAI (ChatGPT), Anthropic (Claude), Google Gemini (Antigravity Engine), and Custom OpenAI-compatible Gateways.
// API keys NEVER leave the server or reach client browsers in cleartext.

import * as fs from 'fs';
import * as path from 'path';
import { resolveDesktopDataRoot } from '../../prisma/sqlite-bootstrap';

export type AiProviderId = 'claude' | 'openai' | 'gemini' | 'gateway';

export interface ProviderConfigEntry {
  apiKey: string;
  model: string;
  enabled: boolean;
  baseUrl?: string;
}

export interface AiBrainConfig {
  providerOrder: AiProviderId[];
  defaultLanguage: 'en' | 'auto' | 'mr';
  claude: ProviderConfigEntry;
  openai: ProviderConfigEntry;
  gemini: ProviderConfigEntry;
  gateway: ProviderConfigEntry;
  updatedAt?: string;
}

const DEFAULT_CONFIG: AiBrainConfig = {
  providerOrder: ['claude', 'openai', 'gemini', 'gateway'],
  defaultLanguage: 'en',
  claude: {
    apiKey: '',
    model: 'claude-3-5-sonnet-latest',
    enabled: true
  },
  openai: {
    apiKey: '',
    model: 'gpt-4o-mini',
    enabled: true
  },
  gemini: {
    apiKey: '',
    model: 'gemini-2.5-flash',
    enabled: true
  },
  gateway: {
    apiKey: '',
    model: 'gpt-4o-mini',
    baseUrl: '',
    enabled: false
  }
};

function getConfigPath(): string {
  const root = resolveDesktopDataRoot();
  return path.join(root, 'ai-brain-config.json');
}

function maskKey(key: string): string {
  const clean = String(key || '').trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••••';
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

export function loadEffectiveAiBrainConfig(): AiBrainConfig {
  const filePath = getConfigPath();
  let stored: Partial<AiBrainConfig> = {};

  try {
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        stored = raw;
      }
    }
  } catch {
    stored = {};
  }

  const validOrder: AiProviderId[] = ['claude', 'openai', 'gemini', 'gateway'];
  const requestedOrder = Array.isArray(stored.providerOrder)
    ? stored.providerOrder.filter((p): p is AiProviderId => validOrder.includes(p))
    : [];
  const mergedOrder = [...requestedOrder, ...validOrder.filter((p) => !requestedOrder.includes(p))];

  const envOrderRaw = (process.env.AI_PROVIDER_ORDER || '')
    .split(',')
    .map((s) => s.trim().toLowerCase() as AiProviderId)
    .filter((p) => validOrder.includes(p));
  const finalOrder =
    envOrderRaw.length > 0
      ? [...envOrderRaw, ...mergedOrder.filter((p) => !envOrderRaw.includes(p))]
      : mergedOrder;

  const claudeKey = process.env.ANTHROPIC_API_KEY || stored.claude?.apiKey || '';
  const openAiKey = process.env.OPENAI_API_KEY || stored.openai?.apiKey || '';
  const geminiKey = process.env.GEMINI_API_KEY || stored.gemini?.apiKey || '';
  const gwKey = process.env.AI_GATEWAY_KEY || stored.gateway?.apiKey || '';
  const gwUrl = process.env.AI_GATEWAY_URL || stored.gateway?.baseUrl || '';

  return {
    providerOrder: finalOrder,
    defaultLanguage: stored.defaultLanguage === 'mr' || stored.defaultLanguage === 'auto' ? stored.defaultLanguage : 'en',
    claude: {
      apiKey: claudeKey.trim(),
      model: process.env.ANTHROPIC_SUPPORT_MODEL || stored.claude?.model || DEFAULT_CONFIG.claude.model,
      enabled: stored.claude?.enabled !== false && Boolean(claudeKey.trim())
    },
    openai: {
      apiKey: openAiKey.trim(),
      model: process.env.OPENAI_SUPPORT_MODEL || stored.openai?.model || DEFAULT_CONFIG.openai.model,
      enabled: stored.openai?.enabled !== false && Boolean(openAiKey.trim())
    },
    gemini: {
      apiKey: geminiKey.trim(),
      model: process.env.GEMINI_SUPPORT_MODEL || stored.gemini?.model || DEFAULT_CONFIG.gemini.model,
      enabled: stored.gemini?.enabled !== false && Boolean(geminiKey.trim())
    },
    gateway: {
      apiKey: gwKey.trim(),
      baseUrl: gwUrl.trim(),
      model: process.env.AI_GATEWAY_MODEL || stored.gateway?.model || DEFAULT_CONFIG.gateway.model,
      enabled: Boolean(gwUrl.trim()) && stored.gateway?.enabled !== false
    },
    updatedAt: stored.updatedAt
  };
}

export function saveAiBrainConfig(input: {
  providerOrder?: AiProviderId[];
  defaultLanguage?: 'en' | 'auto' | 'mr';
  claude?: Partial<ProviderConfigEntry>;
  openai?: Partial<ProviderConfigEntry>;
  gemini?: Partial<ProviderConfigEntry>;
  gateway?: Partial<ProviderConfigEntry>;
}) {
  const filePath = getConfigPath();
  let existing: any = {};
  try {
    if (fs.existsSync(filePath)) {
      existing = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    existing = {};
  }

  const mergeProvider = (cur: any, patch: Partial<ProviderConfigEntry> | undefined, fallback: ProviderConfigEntry) => {
    const nextKey =
      patch && typeof patch.apiKey === 'string' && patch.apiKey.trim() && !patch.apiKey.includes('••••')
        ? patch.apiKey.trim()
        : patch?.apiKey === ''
          ? ''
          : cur?.apiKey || '';
    return {
      apiKey: nextKey,
      model: patch?.model?.trim() || cur?.model || fallback.model,
      enabled: typeof patch?.enabled === 'boolean' ? patch.enabled : cur?.enabled ?? true,
      ...(fallback.baseUrl !== undefined || patch?.baseUrl !== undefined
        ? { baseUrl: typeof patch?.baseUrl === 'string' ? patch.baseUrl.trim() : cur?.baseUrl || '' }
        : {})
    };
  };

  const validOrder: AiProviderId[] = ['claude', 'openai', 'gemini', 'gateway'];
  const cleanOrder = Array.isArray(input.providerOrder)
    ? input.providerOrder.filter((p): p is AiProviderId => validOrder.includes(p))
    : existing.providerOrder || DEFAULT_CONFIG.providerOrder;

  const next: AiBrainConfig = {
    providerOrder: [...cleanOrder, ...validOrder.filter((p) => !cleanOrder.includes(p))],
    defaultLanguage: input.defaultLanguage || existing.defaultLanguage || 'en',
    claude: mergeProvider(existing.claude, input.claude, DEFAULT_CONFIG.claude),
    openai: mergeProvider(existing.openai, input.openai, DEFAULT_CONFIG.openai),
    gemini: mergeProvider(existing.gemini, input.gemini, DEFAULT_CONFIG.gemini),
    gateway: mergeProvider(existing.gateway, input.gateway, DEFAULT_CONFIG.gateway),
    updatedAt: new Date().toISOString()
  };

  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
  return getMaskedAiBrainConfig();
}

export function getMaskedAiBrainConfig() {
  const cfg = loadEffectiveAiBrainConfig();
  const activeProviders = cfg.providerOrder.filter((p) => cfg[p].enabled && (p === 'gateway' ? Boolean(cfg.gateway.baseUrl) : Boolean(cfg[p].apiKey)));
  return {
    providerOrder: cfg.providerOrder,
    defaultLanguage: cfg.defaultLanguage,
    activeProviders,
    updatedAt: cfg.updatedAt || null,
    claude: {
      configured: Boolean(cfg.claude.apiKey),
      envManaged: Boolean(process.env.ANTHROPIC_API_KEY),
      maskedKey: maskKey(cfg.claude.apiKey),
      model: cfg.claude.model,
      enabled: cfg.claude.enabled
    },
    openai: {
      configured: Boolean(cfg.openai.apiKey),
      envManaged: Boolean(process.env.OPENAI_API_KEY),
      maskedKey: maskKey(cfg.openai.apiKey),
      model: cfg.openai.model,
      enabled: cfg.openai.enabled
    },
    gemini: {
      configured: Boolean(cfg.gemini.apiKey),
      envManaged: Boolean(process.env.GEMINI_API_KEY),
      maskedKey: maskKey(cfg.gemini.apiKey),
      model: cfg.gemini.model,
      enabled: cfg.gemini.enabled
    },
    gateway: {
      configured: Boolean(cfg.gateway.baseUrl),
      envManaged: Boolean(process.env.AI_GATEWAY_URL),
      baseUrl: cfg.gateway.baseUrl || '',
      maskedKey: maskKey(cfg.gateway.apiKey),
      model: cfg.gateway.model,
      enabled: cfg.gateway.enabled
    }
  };
}
