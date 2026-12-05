// PHARMA SEVEN - Clean Top-Right AI Chat Box (Triggered from Header inside ERP)
// Pure, distraction-free chat interface with sticky All-India language support & safe escalation.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronRight,
  ExternalLink,
  Headphones,
  Keyboard,
  Loader2,
  Mail,
  Maximize2,
  Mic,
  MicOff,
  Phone,
  RotateCcw,
  Send,
  Wrench,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSync } from '../../context/SyncContext';
import { useLicense } from '../../context/LicenseContext';
import {
  resolveStickyLang,
  solveSupportOfflineFallback,
  SUPPORT_CHANNELS
} from '../../utils/supportKnowledgeBase';
import type {
  IndianLanguageCode,
  SupportBotReply,
  SupportChatTurn,
  SupportClientContext,
  SupportSuggestedAction
} from '../../utils/supportKnowledgeBase';

interface AiSupportWidgetProps {
  currentTab?: string;
  routePath?: string;
  onNavigateTab?: (tab: string) => void;
  onOpenShortcuts?: () => void;
  externalOpenSignal?: number;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language?: IndianLanguageCode;
  timestamp: string;
  escalationReason?: string;
  actions?: SupportSuggestedAction[];
  ticketResult?: {
    ticketNumber: string;
    whatsappUrl: string;
    telUrl: string;
    mailtoUrl: string;
  };
}

function renderInline(line: string, keyPrefix: string) {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-teal-50 text-[#003F46] font-mono text-[11px] font-semibold"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{tok}</React.Fragment>;
  });
}

function CleanReplyText({ text }: { text: string }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-800">
      {lines.map((line, i) => {
        const t = line.trim();
        if (!t) return <div key={`sp-${i}`} className="h-0.5" />;
        return <p key={`ln-${i}`}>{renderInline(line, `ln-${i}`)}</p>;
      })}
    </div>
  );
}

const INITIAL_MESSAGE: ChatMessageItem = {
  id: 'welcome-aria',
  role: 'assistant',
  language: 'en',
  timestamp: new Date().toISOString(),
  text: `Hi! How can I help you with PHARMA SEVEN today?`
};

export const AiSupportWidget: React.FC<AiSupportWidgetProps> = ({
  currentTab,
  routePath,
  onNavigateTab,
  onOpenShortcuts,
  externalOpenSignal
}) => {
  const { isAuthenticated, user, activeRole, tenantId, storeProfile } = useAuth();
  const activeBusinessType =
    (typeof window !== 'undefined' && localStorage.getItem('tenant_business_type')) || undefined;
  const { isOnline, isDesktopElectron, pendingRecords, triggerManualSync } = useSync();
  const { licenseStatus, daysRemaining } = useLicense();

  const [isOpen, setIsOpen] = useState(false);
  const [preferredLang, setPreferredLang] = useState<IndianLanguageCode | 'auto'>('auto');
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [scannerConnected, setScannerConnected] = useState<boolean | undefined>(undefined);
  const [recentError, setRecentError] = useState('');

  // Compact inline human escalation form (shown ONLY when user clicks Create Support Ticket)
  const [showEscalateForm, setShowEscalateForm] = useState(false);
  const [escSubject, setEscSubject] = useState('');
  const [escSummary, setEscSummary] = useState('');
  const [escPhone, setEscPhone] = useState('');
  const [submittingEsc, setSubmittingEsc] = useState(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>([INITIAL_MESSAGE]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<any>(null);

  useEffect(() => {
    if (externalOpenSignal && externalOpenSignal > 0) {
      setIsOpen(true);
      setShowEscalateForm(false);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [externalOpenSignal]);

  useEffect(() => {
    if ((storeProfile?.phone || user?.phone) && !escPhone) {
      setEscPhone(storeProfile?.phone || user?.phone || '');
    }
  }, [user, storeProfile, escPhone]);

  useEffect(() => {
    const onErr = (ev: ErrorEvent) => {
      if (ev?.message) setRecentError(String(ev.message).slice(0, 150));
    };
    window.addEventListener('error', onErr);
    return () => window.removeEventListener('error', onErr);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/desktop/scanner-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.supported) setScannerConnected(Boolean(d.connected));
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, showEscalateForm]);

  const liveContext: SupportClientContext = useMemo(
    () => ({
      currentTab: currentTab || (isAuthenticated ? 'dashboard' : 'login'),
      routePath,
      isDesktopElectron,
      isOnline,
      scannerConnected,
      businessType: activeBusinessType,
      activeRole,
      storeName: storeProfile?.storeName,
      tenantCode: tenantId,
      licenseStatus,
      daysRemaining,
      pendingSyncCount: pendingRecords?.length || 0,
      recentError: recentError || undefined,
      preferredLang
    }),
    [
      currentTab,
      isAuthenticated,
      routePath,
      isDesktopElectron,
      isOnline,
      scannerConnected,
      activeBusinessType,
      activeRole,
      storeProfile?.storeName,
      tenantId,
      licenseStatus,
      daysRemaining,
      pendingRecords?.length,
      recentError,
      preferredLang
    ]
  );

  const toggleMic = () => {
    if (isListening) {
      try {
        recRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang =
      preferredLang === 'mr'
        ? 'mr-IN'
        : preferredLang === 'hi'
          ? 'hi-IN'
          : preferredLang === 'gu'
            ? 'gu-IN'
            : preferredLang === 'ta'
              ? 'ta-IN'
              : 'en-IN';
    rec.onstart = () => setIsListening(true);
    rec.onresult = (ev: any) => {
      const tr = ev?.results?.[0]?.[0]?.transcript;
      if (tr) setInputText((p) => `${p ? p + ' ' : ''}${tr}`.trim());
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleResetChat = () => {
    setPreferredLang('auto');
    setShowEscalateForm(false);
    setMessages([{ ...INITIAL_MESSAGE, timestamp: new Date().toISOString() }]);
  };

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const text = (textOverride ?? inputText).trim();
      if (!text || isThinking) return;

      if (!textOverride) setInputText('');
      setShowEscalateForm(false);

      const historyPayload: SupportChatTurn[] = messages.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
        language: m.language
      }));

      // Resolve sticky language locally too so UI selector reflects switched language immediately
      const { language: nextLang, switched } = resolveStickyLang(text, historyPayload, preferredLang);
      if (switched) {
        setPreferredLang(nextLang);
      }

      const userMsg: ChatMessageItem = {
        id: `usr-${Date.now()}`,
        role: 'user',
        text,
        language: nextLang,
        timestamp: new Date().toISOString()
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      let botReply: SupportBotReply | null = null;
      try {
        const res = await fetch('/api/support/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            context: { ...liveContext, preferredLang: switched ? nextLang : preferredLang }
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.reply) botReply = data;
        }
      } catch {
        // Offline / fallback cleanly below
      }

      if (!botReply) {
        botReply = solveSupportOfflineFallback(text, historyPayload, {
          ...liveContext,
          preferredLang: switched ? nextLang : preferredLang
        });
      }

      if (botReply.language && botReply.language !== preferredLang && botReply.language !== 'en') {
        setPreferredLang(botReply.language);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: botReply!.reply,
          language: botReply!.language,
          timestamp: new Date().toISOString(),
          escalationReason: botReply!.escalationReason,
          actions: botReply!.suggestedActions
        }
      ]);
      setIsThinking(false);
    },
    [inputText, isThinking, messages, liveContext, preferredLang]
  );

  const handleActionClick = (act: SupportSuggestedAction, reason?: string) => {
    if (act.type === 'NAVIGATE' && act.target && onNavigateTab && isAuthenticated) {
      onNavigateTab(act.target);
    } else if (act.type === 'OPEN_SHORTCUTS' && onOpenShortcuts) {
      onOpenShortcuts();
    } else if (act.type === 'RETRY_SYNC') {
      triggerManualSync(false);
    } else if (act.type === 'ESCALATE') {
      setEscSubject(reason || messages.filter((m) => m.role === 'user').slice(-1)[0]?.text || 'Support Needed');
      setEscSummary(reason || '');
      setShowEscalateForm(true);
    } else if (act.type === 'RUN_DIAGNOSTICS') {
      sendMessage('Check my live system, scanner, and sync status');
    }
  };

  const handleSubmitEscalation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escSummary.trim()) return;
    setSubmittingEsc(true);
    try {
      const res = await fetch('/api/support/escalate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: escSubject.trim() || 'Technical Support Escalation',
          summary: escSummary.trim(),
          contactName: user?.name || 'Client',
          contactPhone: escPhone.trim(),
          contactEmail: user?.email || storeProfile?.email,
          tenantCode: tenantId,
          currentTab: liveContext.currentTab
        })
      });
      const data = res.ok ? await res.json() : null;
      const ticketNo = data?.ticketNumber || `SUP-${Math.floor(10000 + Math.random() * 90000)}`;
      const waText = encodeURIComponent(`PHARMA SEVEN Support\nTicket: ${ticketNo}\nIssue: ${escSummary.slice(0, 200)}`);

      setMessages((prev) => [
        ...prev,
        {
          id: `tkt-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          text: `Support ticket **${ticketNo}** created. Our team will reach out shortly, or you can connect immediately below:`,
          ticketResult: {
            ticketNumber: ticketNo,
            whatsappUrl: data?.supportChannels?.whatsappUrl || `https://wa.me/${SUPPORT_CHANNELS.whatsappNumber}?text=${waText}`,
            telUrl: 'tel:+919822077889',
            mailtoUrl: data?.supportChannels?.mailtoUrl || `mailto:${SUPPORT_CHANNELS.email}`
          }
        }
      ]);
      setShowEscalateForm(false);
      setEscSummary('');
    } finally {
      setSubmittingEsc(false);
    }
  };

  // NOTE: Never show a bottom-right floating button inside the app!
  // Inside ERP, the top Header "AI Support" button opens this box.
  // Outside ERP (e.g. Login / Plans page where Header isn't mounted), show a subtle top-right button only.
  return (
    <>
      {!isOpen && !isAuthenticated && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed top-4 right-4 z-[85] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#003F46] hover:bg-[#005861] text-white text-xs font-bold shadow-md border border-teal-400/30 cursor-pointer transition-all"
          title="AI Help"
        >
          <Bot className="w-3.5 h-3.5 text-teal-200" />
          <span>AI Help</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed top-16 right-3 sm:right-5 z-[95] w-[calc(100vw-24px)] sm:w-[390px] h-[min(560px,calc(100vh-88px))] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-top-3 duration-150">
          {/* Minimal Clean Header */}
          <div className="bg-[#003F46] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-teal-200" />
              </div>
              <span className="font-bold text-sm truncate">PHARMA SEVEN AI</span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <select
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value as IndianLanguageCode | 'auto')}
                title="Language"
                className="bg-white/15 text-white text-[10.5px] font-semibold rounded-lg px-1.5 py-1 border border-white/15 outline-none cursor-pointer"
              >
                <option value="auto" className="text-slate-900">Auto (EN)</option>
                <option value="en" className="text-slate-900">English</option>
                <option value="mr" className="text-slate-900">मराठी</option>
                <option value="hi" className="text-slate-900">हिंदी</option>
                <option value="gu" className="text-slate-900">ગુજરાતી</option>
                <option value="ta" className="text-slate-900">தமிழ்</option>
                <option value="te" className="text-slate-900">తెలుగు</option>
                <option value="kn" className="text-slate-900">ಕನ್ನಡ</option>
                <option value="bn" className="text-slate-900">বাংলা</option>
                <option value="ml" className="text-slate-900">മലയാളം</option>
                <option value="pa" className="text-slate-900">ਪੰਜਾਬੀ</option>
              </select>

              <button
                type="button"
                onClick={handleResetChat}
                title="New Chat"
                className="p-1.5 rounded-lg hover:bg-white/15 text-teal-100 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {isAuthenticated && onNavigateTab && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onNavigateTab('ai_assistant');
                  }}
                  title="Open Full ChatGPT Workspace"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-teal-100 hover:text-white cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close"
                className="p-1.5 rounded-lg hover:bg-white/15 text-teal-100 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Pure Chat Thread */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8FAFA]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                      isUser
                        ? 'bg-[#003F46] text-white rounded-br-sm text-[13px]'
                        : 'bg-white border border-slate-200/80 rounded-bl-sm shadow-2xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    ) : (
                      <div className="space-y-2">
                        <CleanReplyText text={msg.text} />

                        {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {msg.actions.map((act) => {
                              if (act.type === 'NAVIGATE' && !isAuthenticated) return null;
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={() => handleActionClick(act, msg.escalationReason)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#003F46] border border-teal-200 text-[11px] font-bold cursor-pointer"
                                >
                                  {act.type === 'ESCALATE' ? (
                                    <Headphones className="w-3 h-3" />
                                  ) : act.type === 'OPEN_SHORTCUTS' ? (
                                    <Keyboard className="w-3 h-3" />
                                  ) : act.type === 'RUN_DIAGNOSTICS' ? (
                                    <Wrench className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                  <span>{act.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {msg.ticketResult && (
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <a
                              href={msg.ticketResult.whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-1.5 px-2 rounded-lg bg-[#25D366] text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={msg.ticketResult.telUrl}
                              className="py-1.5 px-2 rounded-lg bg-[#003F46] text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Call</span>
                            </a>
                            <a
                              href={msg.ticketResult.mailtoUrl}
                              className="py-1.5 px-2 rounded-lg bg-slate-800 text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                            >
                              <Mail className="w-3 h-3" />
                              <span>Email</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isThinking && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2 flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#008F91]" />
                  <span>Typing...</span>
                </div>
              </div>
            )}

            {showEscalateForm && (
              <form
                onSubmit={handleSubmitEscalation}
                className="bg-white border border-teal-200 rounded-2xl p-3 space-y-2 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#003F46]">Contact Support Team</span>
                  <button type="button" onClick={() => setShowEscalateForm(false)} className="text-slate-400 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={escSubject}
                  onChange={(e) => setEscSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none"
                />
                <input
                  type="tel"
                  required
                  value={escPhone}
                  onChange={(e) => setEscPhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none"
                />
                <textarea
                  rows={2}
                  required
                  value={escSummary}
                  onChange={(e) => setEscSummary(e.target.value)}
                  placeholder="Brief issue description..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none resize-none"
                />
                <button
                  type="submit"
                  disabled={submittingEsc}
                  className="w-full py-2 rounded-lg bg-[#008F91] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingEsc ? 'Sending...' : 'Submit Ticket'}
                </button>
              </form>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Clean Chat Composer ONLY */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={toggleMic}
              title="Voice Input"
              className={`p-2 rounded-xl cursor-pointer shrink-0 ${
                isListening ? 'bg-rose-600 text-white' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask anything..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-100 focus:bg-white border border-slate-200 focus:border-[#008F91] outline-none text-xs text-slate-900"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isThinking}
              className="p-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white disabled:opacity-45 cursor-pointer shrink-0"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
