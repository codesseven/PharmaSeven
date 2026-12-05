// PHARMA SEVEN - Super Admin Enterprise AI Management Console
// Covers: Global AI Toggle, Provider/Model/Prompt Config, Rate Limits, RAG Knowledge Base,
// Token/Cost Analytics, Tenant Usage, Support Tickets, Feedback, Error Logs & Tool Audit Logs.

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  DollarSign,
  FileUp,
  History,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Ticket,
  Trash2,
  Wrench
} from 'lucide-react';
import { AiBrainConfigCard } from './AiBrainConfigCard';

interface SuperAdminAiManagementProps {
  token: string;
}

export const SuperAdminAiManagement: React.FC<SuperAdminAiManagementProps> = ({ token }) => {
  const [subTab, setSubTab] = useState<
    'overview' | 'config' | 'knowledge' | 'tickets' | 'feedback' | 'logs'
  >('overview');
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Config States
  const [aiEnabled, setAiEnabled] = useState(true);
  const [activeProvider, setActiveProvider] = useState('openai');
  const [activeModel, setActiveModel] = useState('gpt-4o-mini');
  const [defaultLanguage, setDefaultLanguage] = useState('en');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [streamingEnabled, setStreamingEnabled] = useState(true);
  const [attachmentsEnabled, setAttachmentsEnabled] = useState(true);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(25);
  const [dailyTokenCapPerTenant, setDailyTokenCapPerTenant] = useState(250000);

  // Analytics & Collections
  const [analytics, setAnalytics] = useState<any>(null);
  const [conversations, setConversations] = useState<any[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);

  // Knowledge Doc Form
  const [docTitle, setDocTitle] = useState('');
  const [docModule, setDocModule] = useState('POS_BILLING');
  const [docCategory, setDocCategory] = useState('MANUAL');
  const [docVisibility, setDocVisibility] = useState<'TENANT_SAFE' | 'SUPER_ADMIN_ONLY'>('TENANT_SAFE');
  const [docContent, setDocContent] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  // Ticket Resolution Modal
  const [editingTicket, setEditingTicket] = useState<any | null>(null);
  const [ticketStatus, setTicketStatus] = useState('IN_PROGRESS');
  const [ticketAssignee, setTicketAssignee] = useState('');
  const [ticketNote, setTicketNote] = useState('');

  const headers = { Authorization: `Bearer ${token}` };

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [cfgRes, anaRes, convRes, kbRes, tktRes] = await Promise.all([
        fetch('/api/super-admin/ai/config', { headers }),
        fetch('/api/super-admin/ai/analytics', { headers }),
        fetch('/api/super-admin/ai/conversations', { headers }),
        fetch('/api/super-admin/ai/knowledge', { headers }),
        fetch('/api/super-admin/ai/tickets', { headers })
      ]);

      if (cfgRes.ok) {
        const d = await cfgRes.json();
        const c = d.config;
        if (c) {
          setAiEnabled(c.aiEnabled !== false);
          setActiveProvider(c.activeProvider || 'openai');
          setActiveModel(c.activeModel || 'gpt-4o-mini');
          setDefaultLanguage(c.defaultLanguage || 'en');
          setSystemPrompt(c.systemPrompt || '');
          setVoiceEnabled(c.voiceEnabled !== false);
          setStreamingEnabled(c.streamingEnabled !== false);
          setAttachmentsEnabled(c.attachmentsEnabled !== false);
          setRateLimitPerMinute(c.rateLimitPerMinute || 25);
          setDailyTokenCapPerTenant(c.dailyTokenCapPerTenant || 250000);
        }
      }
      if (anaRes.ok) setAnalytics(await anaRes.json());
      if (convRes.ok) {
        const cd = await convRes.json();
        setConversations(cd.conversations || []);
      }
      if (kbRes.ok) {
        const kd = await kbRes.json();
        setKnowledgeDocs(kd.documents || []);
      }
      if (tktRes.ok) {
        const td = await tktRes.json();
        setTickets(td.tickets || []);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveGlobalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setBanner(null);
    try {
      const res = await fetch('/api/super-admin/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          aiEnabled,
          activeProvider,
          activeModel,
          defaultLanguage,
          systemPrompt,
          voiceEnabled,
          streamingEnabled,
          attachmentsEnabled,
          rateLimitPerMinute: Number(rateLimitPerMinute),
          dailyTokenCapPerTenant: Number(dailyTokenCapPerTenant)
        })
      });
      if (!res.ok) throw new Error('Failed to update AI settings.');
      setBanner({ type: 'ok', text: 'Enterprise AI governance, system prompt, and rate limits saved.' });
      loadAll();
    } catch (err: any) {
      setBanner({ type: 'err', text: err?.message || 'Save failed.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUploadKnowledgeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (!docTitle) setDocTitle(file.name.replace(/\.[^.]+$/, ''));
      setDocContent(String(reader.result || '').slice(0, 60000));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateKnowledgeDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    setSavingDoc(true);
    try {
      const res = await fetch('/api/super-admin/ai/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: docTitle.trim(),
          moduleTag: docModule,
          category: docCategory,
          visibility: docVisibility,
          content: docContent.trim(),
          isApproved: true
        })
      });
      if (res.ok) {
        setDocTitle('');
        setDocContent('');
        setBanner({ type: 'ok', text: 'Knowledge document chunked, indexed, and published to RAG store.' });
        loadAll();
      }
    } finally {
      setSavingDoc(false);
    }
  };

  const handleToggleDocApproval = async (doc: any) => {
    await fetch(`/api/super-admin/ai/knowledge/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ isApproved: !doc.isApproved, isActive: !doc.isApproved })
    });
    loadAll();
  };

  const handleDeleteDoc = async (id: string) => {
    await fetch(`/api/super-admin/ai/knowledge/${id}`, {
      method: 'DELETE',
      headers
    });
    loadAll();
  };

  const handleUpdateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    const res = await fetch(`/api/super-admin/ai/tickets/${editingTicket.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        status: ticketStatus,
        assignedAdminEmail: ticketAssignee,
        resolutionNote: ticketNote
      })
    });
    if (res.ok) {
      setEditingTicket(null);
      setTicketNote('');
      loadAll();
    }
  };

  const summary = analytics?.summary || {};
  const tenantBreakdown: any[] = analytics?.tenantBreakdown || [];
  const toolLogs: any[] = analytics?.toolLogs || [];
  const errorLogs: any[] = analytics?.errorLogs || [];
  const feedbacks: any[] = analytics?.feedbacks || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">Enterprise AI Management</h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                aiEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {aiEnabled ? 'AI ACTIVE' : 'AI DISABLED'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Provider keys, RAG Knowledge Base, RBAC rate limits, token &amp; USD cost analytics, support tickets, and tool audit logs.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#008F91] text-xs font-bold text-[#003F46] inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{banner.text}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200">
        {[
          { id: 'overview', label: 'Analytics & Usage', icon: Activity },
          { id: 'config', label: 'Providers & Governance', icon: Cpu },
          { id: 'knowledge', label: `Knowledge Base (${knowledgeDocs.length})`, icon: BookOpen },
          { id: 'tickets', label: `AI Support Tickets (${tickets.length})`, icon: Ticket },
          { id: 'feedback', label: `Feedback (${feedbacks.length})`, icon: ThumbsUp },
          { id: 'logs', label: `Tools & Error Logs`, icon: History }
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                active ? 'bg-[#003F46] text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. ANALYTICS & TENANT USAGE */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Total Tokens Used</span>
                <Bot className="w-4 h-4 text-[#008F91]" />
              </div>
              <div className="text-2xl font-black text-[#003F46] mt-1">
                {Number(summary.totalTokens || 0).toLocaleString()}
              </div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">
                {summary.promptTokens || 0} in / {summary.completionTokens || 0} out
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Estimated API Cost</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1">
                ${Number(summary.estimatedCostUsd || 0).toFixed(4)}
              </div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">
                {summary.totalRequests || 0} logged completions
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Conversations</span>
                <MessageSquare className="w-4 h-4 text-[#008F91]" />
              </div>
              <div className="text-2xl font-black text-[#003F46] mt-1">
                {summary.totalConversations || 0}
              </div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">{summary.totalMessages || 0} messages stored</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>AI Errors / Limits</span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1">{summary.errorCount || 0}</div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">Rate limits + provider faults</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 font-bold text-xs text-slate-800">
              Tenant-Wise AI Consumption &amp; Cost Breakdown
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Store / Tenant</th>
                    <th className="px-4 py-2.5">Sector</th>
                    <th className="px-4 py-2.5">Requests</th>
                    <th className="px-4 py-2.5">Total Tokens</th>
                    <th className="px-4 py-2.5 text-right">Est. Cost (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenantBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                        No tenant AI usage logged yet.
                      </td>
                    </tr>
                  ) : (
                    tenantBreakdown.map((row, idx) => (
                      <tr key={idx} className="hover:bg-teal-50/30">
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          {row.businessName}{' '}
                          <span className="text-[10px] font-mono text-slate-400">({row.tenantCode})</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{row.businessType}</td>
                        <td className="px-4 py-2.5">{row.requests}</td>
                        <td className="px-4 py-2.5 font-mono">{Number(row.totalTokens).toLocaleString()}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">
                          ${Number(row.estimatedCostUsd || 0).toFixed(5)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 font-bold text-xs text-slate-800">
              Recent Tenant AI Conversations
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Title</th>
                    <th className="px-4 py-2.5">Store</th>
                    <th className="px-4 py-2.5">Messages</th>
                    <th className="px-4 py-2.5">Tool Calls</th>
                    <th className="px-4 py-2.5">Last Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {conversations.slice(0, 15).map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-bold text-slate-900 max-w-xs truncate">{c.title}</td>
                      <td className="px-4 py-2.5 text-slate-600">{c.tenant?.businessName || c.ownerEmail || 'Guest'}</td>
                      <td className="px-4 py-2.5">{c._count?.messages ?? 0}</td>
                      <td className="px-4 py-2.5">{c._count?.toolExecutions ?? 0}</td>
                      <td className="px-4 py-2.5 text-slate-500">
                        {new Date(c.lastMessageAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. PROVIDERS, GOVERNANCE & SYSTEM PROMPT */}
      {subTab === 'config' && (
        <div className="space-y-6">
          <AiBrainConfigCard token={token} />

          <form onSubmit={handleSaveGlobalConfig} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-sm text-[#003F46]">Global AI Governance, Quotas &amp; System Prompt</h3>
                <p className="text-[11px] text-slate-500">
                  Enforce rate limits, daily token caps, voice/attachment policies, and custom instructions.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                <input type="checkbox" checked={aiEnabled} onChange={(e) => setAiEnabled(e.target.checked)} />
                <span>Master AI Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Active Primary Provider</label>
                <select
                  value={activeProvider}
                  onChange={(e) => setActiveProvider(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                >
                  <option value="openai">OpenAI (ChatGPT)</option>
                  <option value="claude">Anthropic (Claude)</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="gateway">Custom / Antigravity Gateway</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Active Model ID</label>
                <input
                  type="text"
                  value={activeModel}
                  onChange={(e) => setActiveModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Rate Limit / Min (Per User)</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={rateLimitPerMinute}
                  onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Daily Token Cap (Per Tenant)</label>
                <input
                  type="number"
                  min={1000}
                  value={dailyTokenCapPerTenant}
                  onChange={(e) => setDailyTokenCapPerTenant(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-xs font-bold text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={streamingEnabled} onChange={(e) => setStreamingEnabled(e.target.checked)} />
                <span>SSE Streaming Enabled</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />
                <span>Voice AI (STT/TTS) Enabled</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachmentsEnabled}
                  onChange={(e) => setAttachmentsEnabled(e.target.checked)}
                />
                <span>Screenshots &amp; File Uploads Enabled</span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Additional Platform System Prompt Instructions (Optional)
              </label>
              <textarea
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Extra company guidance or release notes appended to the AI support agent..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#008F91]" />
                RBAC strictly limits sensitive financial, license &amp; admin tools by user role.
              </span>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Governance Policy</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. RAG KNOWLEDGE BASE MANAGEMENT */}
      {subTab === 'knowledge' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleCreateKnowledgeDoc} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-[#003F46]">Add Verified Knowledge Doc</h3>
              <label className="px-2.5 py-1 rounded-lg bg-teal-50 text-[#003F46] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                <span>Load File</span>
                <input type="file" accept=".txt,.md,.csv,.json" onChange={handleUploadKnowledgeFile} className="hidden" />
              </label>
            </div>

            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document Title (e.g. GSTR-1 Export Guide)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={docModule}
                onChange={(e) => setDocModule(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                <option value="POS_BILLING">POS_BILLING</option>
                <option value="BARCODE_SCANNER">BARCODE_SCANNER</option>
                <option value="THERMAL_PRINTER">THERMAL_PRINTER</option>
                <option value="GST_ACCOUNTS">GST_ACCOUNTS</option>
                <option value="INVENTORY_PURCHASE">INVENTORY_PURCHASE</option>
                <option value="SYNC_LICENSE_AUTH">SYNC_LICENSE_AUTH</option>
                <option value="MULTI_SECTOR">MULTI_SECTOR</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <select
                value={docVisibility}
                onChange={(e) => setDocVisibility(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                <option value="TENANT_SAFE">Tenant Safe</option>
                <option value="SUPER_ADMIN_ONLY">Super Admin Only</option>
              </select>
            </div>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              <option value="MODULE_GUIDE">MODULE_GUIDE</option>
              <option value="TROUBLESHOOTING">TROUBLESHOOTING</option>
              <option value="FAQ">FAQ</option>
              <option value="RELEASE_NOTES">RELEASE_NOTES</option>
            </select>
            <textarea
              required
              rows={7}
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              placeholder="Paste verified instructions, SOP, or troubleshooting steps..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              disabled={savingDoc}
              className="w-full py-2.5 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingDoc ? 'Indexing Chunks...' : 'Index & Publish to RAG'}</span>
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-800">
              Indexed RAG Knowledge Documents ({knowledgeDocs.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {knowledgeDocs.map((doc) => (
                <div key={doc.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-xs text-slate-900">{doc.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono">{doc.moduleTag}</span>
                      <span className="px-1.5 py-0.5 rounded bg-teal-50 text-[#003F46] text-[10px] font-bold">
                        {doc._count?.chunks ?? 0} chunks
                      </span>
                      {doc.visibility === 'SUPER_ADMIN_ONLY' && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                          SUPER_ADMIN_ONLY
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{doc.content}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleDocApproval(doc)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                        doc.isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {doc.isApproved ? 'Approved' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. AI SUPPORT TICKETS */}
      {subTab === 'tickets' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Ticket #</th>
                  <th className="px-4 py-3">Store / Contact</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-teal-50/20">
                    <td className="px-4 py-3 font-mono font-bold text-[#003F46]">{t.ticketNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{t.tenant?.businessName || 'Store'}</div>
                      <div className="text-[10.5px] text-slate-500">{t.contactName} • {t.contactPhone || t.contactEmail}</div>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate font-semibold">{t.subject}</td>
                    <td className="px-4 py-3 font-bold">{t.priority}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          t.status === 'RESOLVED' || t.status === 'CLOSED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{t.assignedAdminEmail || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTicket(t);
                          setTicketStatus(t.status);
                          setTicketAssignee(t.assignedAdminEmail || 'support@codesseven.com');
                        }}
                        className="px-3 py-1 rounded-lg bg-[#008F91] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingTicket && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
              <form onSubmit={handleUpdateTicket} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-2xl max-h-[92dvh] overflow-y-auto modal-responsive-panel">
                <h4 className="font-black text-sm text-[#003F46]">
                  Resolve {editingTicket.ticketNumber}: {editingTicket.subject}
                </h4>
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl">{editingTicket.issueDescription}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={ticketStatus}
                    onChange={(e) => setTicketStatus(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                  <input
                    type="email"
                    value={ticketAssignee}
                    onChange={(e) => setTicketAssignee(e.target.value)}
                    placeholder="support@codesseven.com"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <textarea
                  rows={3}
                  value={ticketNote}
                  onChange={(e) => setTicketNote(e.target.value)}
                  placeholder="Resolution note visible in history..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTicket(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#008F91] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Save Update
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 5. USER FEEDBACK */}
      {subTab === 'feedback' && (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {feedbacks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No user ratings recorded yet.</div>
          ) : (
            feedbacks.map((fb) => (
              <div key={fb.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {fb.rating === 'THUMBS_UP' ? (
                      <ThumbsUp className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ThumbsDown className="w-4 h-4 text-rose-600" />
                    )}
                    <span className="font-bold text-slate-900">{fb.tenant?.businessName || 'Tenant'}</span>
                    <span className="text-[10.5px] text-slate-400">{new Date(fb.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  {fb.comment && <p className="text-slate-700 font-semibold">Comment: {fb.comment}</p>}
                  <p className="text-[11px] text-slate-500 line-clamp-2">{fb.message?.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 6. TOOL EXECUTIONS & AI ERROR LOGS */}
      {subTab === 'logs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-800 flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[#008F91]" />
              <span>Autonomous Tool Executions ({toolLogs.length})</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {toolLogs.map((l) => (
                <div key={l.id} className="p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#003F46]">{l.toolName}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                        l.status === 'SUCCESS'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {l.status} ({l.durationMs}ms)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">{l.outputSummary}</div>
                  <div className="text-[10px] text-slate-400">
                    {l.tenant?.businessName || 'Tenant'} • Role: {l.userRole}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-800 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>AI Errors &amp; Rate-Limit Events ({errorLogs.length})</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {errorLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">Zero AI errors logged.</div>
              ) : (
                errorLogs.map((e) => (
                  <div key={e.id} className="p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-rose-700">{e.status} ({e.provider})</span>
                      <span className="text-[10px] text-slate-400">{new Date(e.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="text-[11px] text-slate-700">{e.errorMessage}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminAiManagement;
