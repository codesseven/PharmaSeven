// PHARMA SEVEN - Super Admin Multi-Provider AI Brain Studio
// Configure ChatGPT (OpenAI), Claude (Anthropic), Gemini (Google AI) & Antigravity Gateway APIs securely server-side.

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle
} from 'lucide-react';

interface AiBrainConfigCardProps {
  token: string;
}

type ProviderKey = 'claude' | 'openai' | 'gemini' | 'gateway';

export const AiBrainConfigCard: React.FC<AiBrainConfigCardProps> = ({ token }) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingProvider, setTestingProvider] = useState<ProviderKey | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ provider: string; ok: boolean; text: string } | null>(null);

  const [primaryProvider, setPrimaryProvider] = useState<ProviderKey>('claude');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'auto' | 'mr'>('en');

  const [claudeKey, setClaudeKey] = useState('');
  const [claudeMasked, setClaudeMasked] = useState('');
  const [claudeModel, setClaudeModel] = useState('claude-3-5-sonnet-latest');
  const [claudeEnabled, setClaudeEnabled] = useState(true);
  const [claudeConfigured, setClaudeConfigured] = useState(false);

  const [openaiKey, setOpenaiKey] = useState('');
  const [openaiMasked, setOpenaiMasked] = useState('');
  const [openaiModel, setOpenaiModel] = useState('gpt-4o-mini');
  const [openaiEnabled, setOpenaiEnabled] = useState(true);
  const [openaiConfigured, setOpenaiConfigured] = useState(false);

  const [geminiKey, setGeminiKey] = useState('');
  const [geminiMasked, setGeminiMasked] = useState('');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [geminiEnabled, setGeminiEnabled] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  const [gatewayUrl, setGatewayUrl] = useState('');
  const [gatewayKey, setGatewayKey] = useState('');
  const [gatewayMasked, setGatewayMasked] = useState('');
  const [gatewayModel, setGatewayModel] = useState('gpt-4o-mini');
  const [gatewayEnabled, setGatewayEnabled] = useState(false);
  const [gatewayConfigured, setGatewayConfigured] = useState(false);

  const applyServerConfig = (cfg: any) => {
    if (!cfg) return;
    if (Array.isArray(cfg.providerOrder) && cfg.providerOrder.length > 0) {
      setPrimaryProvider(cfg.providerOrder[0]);
    }
    if (cfg.defaultLanguage) setDefaultLanguage(cfg.defaultLanguage);

    if (cfg.claude) {
      setClaudeConfigured(Boolean(cfg.claude.configured));
      setClaudeMasked(cfg.claude.maskedKey || '');
      setClaudeModel(cfg.claude.model || 'claude-3-5-sonnet-latest');
      setClaudeEnabled(cfg.claude.enabled !== false);
      setClaudeKey('');
    }
    if (cfg.openai) {
      setOpenaiConfigured(Boolean(cfg.openai.configured));
      setOpenaiMasked(cfg.openai.maskedKey || '');
      setOpenaiModel(cfg.openai.model || 'gpt-4o-mini');
      setOpenaiEnabled(cfg.openai.enabled !== false);
      setOpenaiKey('');
    }
    if (cfg.gemini) {
      setGeminiConfigured(Boolean(cfg.gemini.configured));
      setGeminiMasked(cfg.gemini.maskedKey || '');
      setGeminiModel(cfg.gemini.model || 'gemini-2.5-flash');
      setGeminiEnabled(cfg.gemini.enabled !== false);
      setGeminiKey('');
    }
    if (cfg.gateway) {
      setGatewayConfigured(Boolean(cfg.gateway.configured));
      setGatewayUrl(cfg.gateway.baseUrl || '');
      setGatewayMasked(cfg.gateway.maskedKey || '');
      setGatewayModel(cfg.gateway.model || 'gpt-4o-mini');
      setGatewayEnabled(Boolean(cfg.gateway.enabled));
      setGatewayKey('');
    }
  };

  const fetchConfig = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/support/admin/brain-config', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        applyServerConfig(data?.config);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      const allProviders: ProviderKey[] = ['claude', 'openai', 'gemini', 'gateway'];
      const order: ProviderKey[] = [primaryProvider, ...allProviders.filter((p) => p !== primaryProvider)];

      const payload: any = {
        providerOrder: order,
        defaultLanguage,
        claude: {
          model: claudeModel,
          enabled: claudeEnabled,
          ...(claudeKey.trim() ? { apiKey: claudeKey.trim() } : {})
        },
        openai: {
          model: openaiModel,
          enabled: openaiEnabled,
          ...(openaiKey.trim() ? { apiKey: openaiKey.trim() } : {})
        },
        gemini: {
          model: geminiModel,
          enabled: geminiEnabled,
          ...(geminiKey.trim() ? { apiKey: geminiKey.trim() } : {})
        },
        gateway: {
          baseUrl: gatewayUrl.trim(),
          model: gatewayModel,
          enabled: gatewayEnabled,
          ...(gatewayKey.trim() ? { apiKey: gatewayKey.trim() } : {})
        }
      };

      const res = await fetch('/api/support/admin/brain-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Failed to save AI Brain config');
      applyServerConfig(data?.config);
      setStatusBanner({
        type: 'ok',
        text: 'AI Brain providers updated securely on server. All client Aria chats will use your active brain immediately.'
      });
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err?.message || 'Could not save AI Brain configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (provider: ProviderKey) => {
    setTestingProvider(provider);
    setTestResult(null);
    try {
      const res = await fetch('/api/support/admin/brain-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ provider })
      });
      const data = await res.json();
      if (data?.success) {
        setTestResult({
          provider: data.providerLabel || provider.toUpperCase(),
          ok: true,
          text: data.sampleReply || 'Connected & responding cleanly!'
        });
      } else {
        setTestResult({
          provider: provider.toUpperCase(),
          ok: false,
          text: data?.message || 'Connection failed — check API key and model name.'
        });
      }
    } catch (err: any) {
      setTestResult({
        provider: provider.toUpperCase(),
        ok: false,
        text: err?.message || 'Test request failed.'
      });
    } finally {
      setTestingProvider(null);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-white rounded-2xl border border-teal-200/80 shadow-xs overflow-hidden">
      <div className="px-5 py-4 bg-linear-to-r from-[#003F46] to-[#007476] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-sm">Aria AI Technical Support Brain Studio</h3>
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                Claude • ChatGPT • Gemini
              </span>
            </div>
            <p className="text-[11px] text-teal-100 mt-0.5">
              Connect frontier AI models with automatic multi-provider failover &amp; strict client-safe boundaries.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchConfig}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="p-5 space-y-5">
        {statusBanner && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              statusBanner.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {statusBanner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
            <span>{statusBanner.text}</span>
          </div>
        )}

        {testResult && (
          <div
            className={`p-3.5 rounded-xl text-xs space-y-1 border ${
              testResult.ok
                ? 'bg-teal-50 border-teal-200 text-[#003F46]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="font-extrabold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live Test ({testResult.provider}): {testResult.ok ? 'PASSED' : 'FAILED'}</span>
            </div>
            <p className="text-[11.5px] leading-relaxed">{testResult.text}</p>
          </div>
        )}

        {/* Routing & Default Language */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Primary AI Brain Priority (Auto-Failover Enabled)
            </label>
            <select
              value={primaryProvider}
              onChange={(e) => setPrimaryProvider(e.target.value as ProviderKey)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
            >
              <option value="claude">1st Priority: Anthropic Claude (Most Human Tone)</option>
              <option value="openai">1st Priority: OpenAI ChatGPT</option>
              <option value="gemini">1st Priority: Google Gemini (Antigravity Engine)</option>
              <option value="gateway">1st Priority: Custom AI / Antigravity Gateway</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Initial Default Chat Language
            </label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value as 'en' | 'auto' | 'mr')}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
            >
              <option value="en">English Default (Recommended)</option>
              <option value="auto">Auto-Detect (English First / Marathi)</option>
              <option value="mr">Marathi Default</option>
            </select>
          </div>
        </div>

        {/* Provider Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Anthropic Claude */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#008F91]" />
                <span className="font-extrabold text-xs text-slate-900">Anthropic Claude</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                    claudeConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {claudeConfigured ? 'Configured' : 'Not Set'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTest('claude')}
                disabled={testingProvider === 'claude' || !claudeConfigured}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#008F91] text-[10.5px] font-bold text-[#003F46] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                {testingProvider === 'claude' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                <span>Test</span>
              </button>
            </div>
            <input
              type="password"
              value={claudeKey}
              onChange={(e) => setClaudeKey(e.target.value)}
              placeholder={claudeMasked ? `Saved: ${claudeMasked} (paste new to update)` : 'Paste sk-ant-... API Key'}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={claudeModel}
                onChange={(e) => setClaudeModel(e.target.value)}
                placeholder="claude-3-5-sonnet-latest"
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono"
              />
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={claudeEnabled} onChange={(e) => setClaudeEnabled(e.target.checked)} />
                <span>Active</span>
              </label>
            </div>
          </div>

          {/* OpenAI ChatGPT */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span className="font-extrabold text-xs text-slate-900">OpenAI ChatGPT</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                    openaiConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {openaiConfigured ? 'Configured' : 'Not Set'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTest('openai')}
                disabled={testingProvider === 'openai' || !openaiConfigured}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#008F91] text-[10.5px] font-bold text-[#003F46] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                {testingProvider === 'openai' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                <span>Test</span>
              </button>
            </div>
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder={openaiMasked ? `Saved: ${openaiMasked} (paste new to update)` : 'Paste sk-... OpenAI API Key'}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={openaiModel}
                onChange={(e) => setOpenaiModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono"
              />
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={openaiEnabled} onChange={(e) => setOpenaiEnabled(e.target.checked)} />
                <span>Active</span>
              </label>
            </div>
          </div>

          {/* Google Gemini */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-blue-600" />
                <span className="font-extrabold text-xs text-slate-900">Google Gemini (Antigravity)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                    geminiConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {geminiConfigured ? 'Configured' : 'Not Set'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTest('gemini')}
                disabled={testingProvider === 'gemini' || !geminiConfigured}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#008F91] text-[10.5px] font-bold text-[#003F46] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                {testingProvider === 'gemini' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                <span>Test</span>
              </button>
            </div>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={geminiMasked ? `Saved: ${geminiMasked} (paste new to update)` : 'Paste AIza... Gemini API Key'}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                placeholder="gemini-2.5-flash"
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono"
              />
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={geminiEnabled} onChange={(e) => setGeminiEnabled(e.target.checked)} />
                <span>Active</span>
              </label>
            </div>
          </div>

          {/* Custom / Antigravity OpenAI-Compatible Gateway */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" />
                <span className="font-extrabold text-xs text-slate-900">Custom / Antigravity Gateway</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                    gatewayConfigured ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {gatewayConfigured ? 'Configured' : 'Optional'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTest('gateway')}
                disabled={testingProvider === 'gateway' || !gatewayConfigured}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#008F91] text-[10.5px] font-bold text-[#003F46] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                {testingProvider === 'gateway' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                <span>Test</span>
              </button>
            </div>
            <input
              type="url"
              value={gatewayUrl}
              onChange={(e) => setGatewayUrl(e.target.value)}
              placeholder="Base URL e.g. https://openrouter.ai/api/v1"
              className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono"
            />
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={gatewayKey}
                onChange={(e) => setGatewayKey(e.target.value)}
                placeholder={gatewayMasked ? `Saved: ${gatewayMasked}` : 'Gateway Key'}
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono"
              />
              <input
                type="text"
                value={gatewayModel}
                onChange={(e) => setGatewayModel(e.target.value)}
                placeholder="Model ID"
                className="w-28 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-mono"
              />
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={gatewayEnabled} onChange={(e) => setGatewayEnabled(e.target.checked)} />
                <span>On</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#008F91]" />
            <span>API keys are stored encrypted/server-side only and never exposed to client stores.</span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving AI Brain...' : 'Save AI Brain Config'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
