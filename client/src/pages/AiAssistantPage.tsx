// PHARMA SEVEN - Complete Enterprise ChatGPT-Style AI Assistant & Support Workspace
// Features: Conversation History/Search/Rename/Delete, SSE Streaming, Stop Generating, Regenerate,
// File/Screenshot/PDF/Excel/CSV Analysis, Voice Input & TTS, RAG Citations, Tool Execution, Feedback, Support Tickets & Offline Queue.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  FileText,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Ticket,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import { MarkdownRenderer } from '../components/ai/MarkdownRenderer';

interface ConversationItem {
  id: string;
  title: string;
  isPinned: boolean;
  lastMessageAt: string;
  _count?: { messages: number };
}

interface AttachmentDraft {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  previewUrl?: string;
}

interface ToolCallBadge {
  toolName: string;
  status: 'SUCCESS' | 'DENIED' | 'ERROR';
  summary: string;
  durationMs?: number;
}

interface RagCitationBadge {
  documentId: string;
  title: string;
  moduleTag: string;
  score: number;
}

interface MessageItem {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'TOOL';
  content: string;
  language?: string;
  provider?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  attachmentsJson?: any[];
  toolCallsJson?: ToolCallBadge[];
  ragCitationsJson?: RagCitationBadge[];
  feedbacks?: Array<{ rating: 'THUMBS_UP' | 'THUMBS_DOWN'; comment?: string }>;
  isPartial?: boolean;
  createdAt: string;
}

interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  priority: string;
  status: string;
  issueDescription: string;
  assignedAdminEmail?: string;
  resolutionHistory?: Array<{ actor: string; action: string; note: string; timestamp: string }>;
  createdAt: string;
}

interface AiAssistantPageProps {
  onNavigate?: (tab: string) => void;
}

const OFFLINE_DRAFT_KEY = 'pharmaseven_enterprise_ai_offline_draft_v1';

const SUGGESTED_QUESTIONS = [
  {
    title: 'Hardware & Barcode',
    prompt: 'Check my barcode scanner and printer status and tell me how to fix connection issues.'
  },
  {
    title: 'License & Renewal',
    prompt: 'Check my store license status and subscription details right now.'
  },
  {
    title: 'Sync & Offline Bills',
    prompt: 'Check my cloud sync status and see if there are pending offline bills in the queue.'
  },
  {
    title: 'Desktop (.exe) Shortcuts',
    prompt: 'List the fastest mouse-free POS shortcuts for Windows .exe and barcode sticker printing.'
  },
  {
    title: 'GST & GSTR-1 Setup',
    prompt: 'How do I fix a GST rate or HSN mismatch before exporting GSTR-1?'
  },
  {
    title: 'Inventory & Batch Expiry',
    prompt: 'Check my store expired and low-stock batch summary and explain FEFO rules.'
  }
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({ onNavigate }) => {
  const { user, activeRole, tenantId, storeProfile } = useAuth();
  const { isOnline, isDesktopElectron, pendingRecords } = useSync();

  // Status from /api/ai/status
  const [aiStatus, setAiStatus] = useState<{
    aiEnabled: boolean;
    llmConfigured: boolean;
    configuredProviders: string[];
    activeProvider: string;
    activeModel: string;
    voiceEnabled: boolean;
    attachmentsEnabled: boolean;
  }>({
    aiEnabled: true,
    llmConfigured: false,
    configuredProviders: [],
    activeProvider: 'openai',
    activeModel: 'gpt-4o-mini',
    voiceEnabled: true,
    attachmentsEnabled: true
  });

  // Left sidebar state (auto-collapsed on mobile phones so chat pane uses full width)
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [leftTab, setLeftTab] = useState<'chats' | 'tickets'>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(false);

  // Thread state
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingTools, setStreamingTools] = useState<ToolCallBadge[]>([]);
  const [streamingCitations, setStreamingCitations] = useState<RagCitationBadge[]>([]);
  const [expandedToolsMsgId, setExpandedToolsMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Composer & Attachments & Offline Draft
  const [promptInput, setPromptInput] = useState('');
  const [language, setLanguage] = useState<string>('auto');
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);
  const [attachmentErr, setAttachmentErr] = useState<string | null>(null);
  const [offlineQueuedPrompt, setOfflineQueuedPrompt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(OFFLINE_DRAFT_KEY);
    } catch {
      return null;
    }
  });

  // Voice AI State (STT & TTS)
  const [isListening, setIsListening] = useState(false);
  const [voiceAutoRead, setVoiceAutoRead] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  // Feedback Modal / Popover
  const [feedbackTargetMsgId, setFeedbackTargetMsgId] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  // Support Tickets & Escalation Modal
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketPriority, setTicketPriority] = useState<'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketSuccessBanner, setTicketSuccessBanner] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollBottomRef = useRef<HTMLDivElement>(null);

  const authHeaders = useMemo(
    () => ({
      'x-active-role': activeRole || 'Owner'
    }),
    [activeRole]
  );

  const loadStatus = useCallback(async () => {
    if (!isOnline) return;
    try {
      const res = await fetch('/api/ai/status', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setAiStatus({
          aiEnabled: data.aiEnabled !== false,
          llmConfigured: Boolean(data.llmConfigured),
          configuredProviders: Array.isArray(data.configuredProviders) ? data.configuredProviders : [],
          activeProvider: data.activeProvider || 'openai',
          activeModel: data.activeModel || 'gpt-4o-mini',
          voiceEnabled: data.voiceEnabled !== false,
          attachmentsEnabled: data.attachmentsEnabled !== false
        });
      }
    } catch {
      // Offline / unreachable handled cleanly by offline banner
    }
  }, [isOnline, authHeaders]);

  const loadConversations = useCallback(
    async (q = searchQuery) => {
      if (!isOnline) return;
      setLoadingConvs(true);
      try {
        const res = await fetch(`/api/ai/conversations?q=${encodeURIComponent(q)}&limit=50`, {
          headers: authHeaders
        });
        if (res.ok) {
          const data = await res.json();
          const list: ConversationItem[] = Array.isArray(data.conversations) ? data.conversations : [];
          setConversations(list);
          if (!activeConversationId && list.length > 0) {
            setActiveConversationId(list[0].id);
          }
        }
      } finally {
        setLoadingConvs(false);
      }
    },
    [isOnline, searchQuery, authHeaders, activeConversationId]
  );

  const loadTickets = useCallback(async () => {
    if (!isOnline) return;
    try {
      const res = await fetch('/api/ai/tickets', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tickets)) setTickets(data.tickets);
      }
    } catch {
      // Ignore offline
    }
  }, [isOnline, authHeaders]);

  const loadMessages = useCallback(
    async (convId: string) => {
      if (!convId || !isOnline) return;
      setLoadingMsgs(true);
      try {
        const res = await fetch(`/api/ai/conversations/${convId}/messages?limit=100`, {
          headers: authHeaders
        });
        if (res.ok) {
          const data = await res.json();
          setMessages(Array.isArray(data.messages) ? data.messages : []);
        }
      } finally {
        setLoadingMsgs(false);
      }
    },
    [isOnline, authHeaders]
  );

  useEffect(() => {
    loadStatus();
    loadConversations();
    loadTickets();
  }, [loadStatus, loadConversations, loadTickets]);

  useEffect(() => {
    if (activeConversationId) {
      loadMessages(activeConversationId);
    } else {
      setMessages([]);
    }
  }, [activeConversationId, loadMessages]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, streamingTools]);

  // Voice Text-to-Speech helper with clean interrupt support
  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
    setSpeakingMsgId(null);
  }, []);

  const speakText = useCallback(
    (msgId: string, text: string, langCode?: string) => {
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        setVoiceNotice('Text-to-Speech is not supported by this browser.');
        return;
      }
      stopSpeaking();
      const cleanSpeech = text
        .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
        .replace(/[*`#>|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1200);
      if (!cleanSpeech) return;

      const utter = new SpeechSynthesisUtterance(cleanSpeech);
      const effectiveLang = langCode || language;
      const bcpMap: Record<string, string> = {
        mr: 'mr-IN',
        hi: 'hi-IN',
        gu: 'gu-IN',
        ta: 'ta-IN',
        te: 'te-IN',
        kn: 'kn-IN',
        bn: 'bn-IN',
        ml: 'ml-IN',
        pa: 'pa-IN'
      };
      utter.lang = bcpMap[effectiveLang] || 'en-IN';
      utter.rate = 1.0;
      utter.onend = () => setSpeakingMsgId(null);
      utter.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utter);
    },
    [language, stopSpeaking]
  );

  // Voice Speech-to-Text helper (Marathi / Hindi / English)
  const toggleListening = useCallback(() => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    stopSpeaking(); // Interrupt TTS cleanly when user starts speaking
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice('Voice microphone input is not available in this browser/webview. You can type or attach files instead.');
      return;
    }

    const rec = new SpeechRec();
    const sttMap: Record<string, string> = {
      mr: 'mr-IN',
      hi: 'hi-IN',
      gu: 'gu-IN',
      ta: 'ta-IN',
      te: 'te-IN',
      kn: 'kn-IN',
      bn: 'bn-IN',
      ml: 'ml-IN',
      pa: 'pa-IN'
    };
    rec.lang = sttMap[language] || 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;

    rec.onstart = () => {
      setVoiceNotice(null);
      setIsListening(true);
    };
    rec.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript || '';
      }
      if (transcript.trim()) {
        setPromptInput((prev) => `${prev ? prev.trimEnd() + ' ' : ''}${transcript.trim()}`);
      }
    };
    rec.onerror = (ev: any) => {
      setIsListening(false);
      setVoiceNotice(`Microphone notice: ${ev?.error || 'Permission blocked or unavailable.'}`);
    };
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  }, [isListening, language, stopSpeaking]);

  // Create new conversation
  const handleNewChat = useCallback(async (): Promise<string | null> => {
    if (!isOnline) return null;
    try {
      const res = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ title: 'New AI Support Chat' })
      });
      if (res.ok) {
        const data = await res.json();
        const created = data.conversation;
        if (created?.id) {
          setConversations((prev) => [created, ...prev]);
          setActiveConversationId(created.id);
          setMessages([]);
          setLeftTab('chats');
          return created.id;
        }
      }
    } catch {
      // Ignore
    }
    return null;
  }, [isOnline, authHeaders]);

  const handleRenameConversation = async (id: string) => {
    if (!editingTitle.trim()) {
      setEditingConvId(null);
      return;
    }
    const res = await fetch(`/api/ai/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ title: editingTitle.trim() })
    });
    if (res.ok) {
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: editingTitle.trim() } : c)));
    }
    setEditingConvId(null);
  };

  const handleDeleteConversation = async (id: string) => {
    const res = await fetch(`/api/ai/conversations/${id}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    if (res.ok) {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeConversationId === id) {
          setActiveConversationId(next[0]?.id || null);
        }
        return next;
      });
    }
  };

  const handleTogglePin = async (conv: ConversationItem) => {
    const res = await fetch(`/api/ai/conversations/${conv.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ isPinned: !conv.isPinned })
    });
    if (res.ok) {
      loadConversations();
    }
  };

  // File upload + drag/drop + screenshot paste
  const processFiles = useCallback((fileList: FileList | File[]) => {
    setAttachmentErr(null);
    const arr = Array.from(fileList).slice(0, 4);
    for (const file of arr) {
      if (file.size > 8 * 1024 * 1024) {
        setAttachmentErr(`"${file.name}" exceeds the 8 MB limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const entry: AttachmentDraft = {
          id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || (file.name.endsWith('.csv') ? 'text/csv' : 'application/octet-stream'),
          sizeBytes: file.size,
          dataBase64: result,
          previewUrl: file.type.startsWith('image/') ? result : undefined
        };
        setAttachments((prev) => [...prev.slice(0, 3), entry]);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        processFiles(files);
      }
    },
    [processFiles]
  );

  // Consume SSE Stream cleanly
  const consumeSseStream = async (res: Response) => {
    if (!res.ok || !res.body) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.message || `AI request failed (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let assembledText = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const l of lines) {
            if (l.startsWith('event:')) eventName = l.slice(6).trim();
            if (l.startsWith('data:')) dataLine += l.slice(5).trim();
          }
          if (!dataLine) continue;
          let payload: any = null;
          try {
            payload = JSON.parse(dataLine);
          } catch {
            continue;
          }

          if (eventName === 'language' && payload?.language && payload.language !== 'en') {
            setLanguage(payload.language);
          } else if (eventName === 'user_saved' && payload?.userMessage) {
            setMessages((prev) => [...prev, payload.userMessage]);
          } else if (eventName === 'citations' && Array.isArray(payload?.citations)) {
            setStreamingCitations(payload.citations);
          } else if (eventName === 'tool_start' && payload?.toolName) {
            setStreamingTools((prev) => [
              ...prev,
              { toolName: payload.toolName, status: 'SUCCESS', summary: 'Running live diagnostic...' }
            ]);
          } else if (eventName === 'tool_result' && payload?.toolName) {
            setStreamingTools((prev) => {
              const idx = prev.findIndex((t) => t.toolName === payload.toolName && t.summary === 'Running live diagnostic...');
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = payload;
                return copy;
              }
              return [...prev, payload];
            });
          } else if (eventName === 'delta' && typeof payload?.delta === 'string') {
            assembledText += payload.delta;
            setStreamingText(assembledText);
          } else if (eventName === 'done' && payload?.assistantMessage) {
            setMessages((prev) => [...prev, payload.assistantMessage]);
            setStreamingText('');
            setStreamingTools([]);
            setStreamingCitations([]);
            if (voiceAutoRead && payload.assistantMessage.content) {
              speakText(payload.assistantMessage.id, payload.assistantMessage.content, payload.assistantMessage.language);
            }
          } else if (eventName === 'error') {
            setMessages((prev) => [
              ...prev,
              {
                id: `err-${Date.now()}`,
                role: 'ASSISTANT',
                content: `⚠️ **Notice:** ${payload?.message || 'Unable to complete response.'}`,
                createdAt: new Date().toISOString()
              }
            ]);
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  };

  const handleSend = useCallback(
    async (overridePrompt?: string) => {
      if (isStreaming) return;
      const text = (overridePrompt ?? promptInput).trim();
      if (!text && attachments.length === 0) return;

      // Offline protection: preserve prompt safely without faking AI responses
      if (!isOnline) {
        try {
          localStorage.setItem(OFFLINE_DRAFT_KEY, text);
        } catch {}
        setOfflineQueuedPrompt(text);
        setPromptInput('');
        return;
      }

      stopSpeaking();
      setIsStreaming(true);
      setStreamingText('');
      setStreamingTools([]);
      setStreamingCitations([]);
      if (!overridePrompt) setPromptInput('');
      if (offlineQueuedPrompt) {
        try {
          localStorage.removeItem(OFFLINE_DRAFT_KEY);
        } catch {}
        setOfflineQueuedPrompt(null);
      }

      const filesToSend = [...attachments];
      setAttachments([]);

      try {
        let targetConvId = activeConversationId;
        if (!targetConvId) {
          targetConvId = await handleNewChat();
        }
        if (!targetConvId) {
          throw new Error('Could not initialize conversation session.');
        }

        const controller = new AbortController();
        abortRef.current = controller;

        const res = await fetch(`/api/ai/conversations/${targetConvId}/stream`, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            message: text,
            language,
            attachments: filesToSend.map((f) => ({
              name: f.name,
              mimeType: f.mimeType,
              sizeBytes: f.sizeBytes,
              dataBase64: f.dataBase64
            })),
            clientContext: {
              currentTab: 'ai_assistant',
              isDesktopElectron,
              isOnline,
              pendingSyncCount: pendingRecords?.length || 0
            }
          })
        });

        await consumeSseStream(res);
        loadConversations();
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setMessages((prev) => [
            ...prev,
            {
              id: `net-err-${Date.now()}`,
              role: 'ASSISTANT',
              content: `⚠️ **Connection / Request Notice:** ${err?.message || 'Unable to reach AI service.'}`,
              createdAt: new Date().toISOString()
            }
          ]);
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
        setStreamingText('');
      }
    },
    [
      isStreaming,
      promptInput,
      attachments,
      isOnline,
      offlineQueuedPrompt,
      stopSpeaking,
      activeConversationId,
      handleNewChat,
      authHeaders,
      language,
      isDesktopElectron,
      pendingRecords?.length,
      loadConversations
    ]
  );

  const handleStopGenerating = () => {
    try {
      abortRef.current?.abort();
    } catch {}
    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isStreaming || !isOnline) return;
    stopSpeaking();
    setIsStreaming(true);
    setStreamingText('');
    setStreamingTools([]);

    try {
      // Remove last assistant bubble optimistically
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        return last?.role === 'ASSISTANT' ? prev.slice(0, -1) : prev;
      });
      const controller = new AbortController();
      abortRef.current = controller;
      const res = await fetch(`/api/ai/conversations/${activeConversationId}/regenerate`, {
        method: 'POST',
        signal: controller.signal,
        headers: authHeaders
      });
      await consumeSseStream(res);
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
      setStreamingText('');
    }
  };

  const handleFeedback = async (msgId: string, rating: 'THUMBS_UP' | 'THUMBS_DOWN', comment?: string) => {
    const res = await fetch(`/api/ai/messages/${msgId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ rating, comment })
    });
    if (res.ok) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedbacks: [{ rating, comment }] } : m))
      );
      setFeedbackTargetMsgId(null);
      setFeedbackComment('');
    }
  };

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketDescription.trim()) return;
    setSubmittingTicket(true);
    try {
      const res = await fetch('/api/ai/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          subject: ticketSubject.trim() || 'Technical Support Escalation',
          issueDescription: ticketDescription.trim(),
          priority: ticketPriority,
          contactName: user?.name,
          contactEmail: user?.email,
          contactPhone: storeProfile?.phone || user?.phone
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Failed to submit ticket.');
      setTicketSuccessBanner(
        `Ticket ${data.ticket.ticketNumber} created & routed to CODESSEVEN Support Desk (${data.supportChannels?.phone}).`
      );
      setIsTicketModalOpen(false);
      setTicketSubject('');
      setTicketDescription('');
      loadTickets();
    } catch (err: any) {
      alert(err?.message || 'Could not create ticket.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <div className="h-[calc(100dvh-10.5rem)] lg:h-[calc(100dvh-118px)] min-h-[420px] bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm flex overflow-hidden relative">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/40 z-20 md:hidden"
          aria-hidden="true"
        />
      )}

      {/* LEFT CONVERSATION & TICKETS SIDEBAR */}
      <aside
        className={`${
          sidebarOpen
            ? 'fixed inset-y-0 left-0 md:static w-72 max-w-[85vw] translate-x-0 z-30 md:z-20'
            : 'w-0 -translate-x-full hidden'
        } bg-[#F8FBFB] border-r border-slate-200 flex flex-col shrink-0 transition-all duration-200`}
      >
        <div className="p-3.5 border-b border-slate-200 space-y-2.5">
          <button
            type="button"
            onClick={handleNewChat}
            disabled={!isOnline}
            className="w-full py-2.5 px-3 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New AI Chat</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLeftTab('chats')}
              className={`py-1 rounded-lg cursor-pointer transition-colors ${
                leftTab === 'chats' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-600'
              }`}
            >
              Chats ({conversations.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTab('tickets');
                loadTickets();
              }}
              className={`py-1 rounded-lg cursor-pointer transition-colors ${
                leftTab === 'tickets' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-600'
              }`}
            >
              Tickets ({tickets.length})
            </button>
          </div>

          {leftTab === 'chats' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  loadConversations(e.target.value);
                }}
                placeholder="Search conversations..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-[#008F91]"
              />
            </div>
          )}
        </div>

        {/* Conversations List OR Support Tickets List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {leftTab === 'chats' ? (
            loadingConvs && conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />
                Loading chats...
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                No conversations yet. Click <strong>New AI Chat</strong> or ask a question!
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    onClick={() => setActiveConversationId(conv.id)}
                    className={`group rounded-xl p-2.5 cursor-pointer transition-all border ${
                      isActive
                        ? 'bg-teal-50/90 border-teal-200 text-[#003F46]'
                        : 'bg-transparent border-transparent hover:bg-white hover:border-slate-200 text-slate-700'
                    }`}
                  >
                    {editingConvId === conv.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameConversation(conv.id);
                            if (e.key === 'Escape') setEditingConvId(null);
                          }}
                          className="flex-1 px-2 py-1 text-xs rounded border border-[#008F91] bg-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameConversation(conv.id)}
                          className="p-1 text-emerald-600 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate flex items-center gap-1">
                            {conv.isPinned && <Pin className="w-3 h-3 text-[#FF8A00] shrink-0" />}
                            <span className="truncate">{conv.title}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {conv._count?.messages ?? 0} msgs • {new Date(conv.lastMessageAt).toLocaleDateString('en-IN')}
                          </div>
                        </div>
                        <div
                          className="hidden group-hover:flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleTogglePin(conv)}
                            title={conv.isPinned ? 'Unpin' : 'Pin'}
                            className="p-1 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          >
                            <Pin className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingConvId(conv.id);
                              setEditingTitle(conv.title);
                            }}
                            title="Rename"
                            className="p-1 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConversation(conv.id)}
                            title="Delete"
                            className="p-1 rounded hover:bg-rose-100 text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : tickets.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500 space-y-2">
              <Ticket className="w-7 h-7 text-slate-300 mx-auto" />
              <p>No escalated tickets for your store.</p>
            </div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-extrabold text-[#003F46] text-[11px]">{t.ticketNumber}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                      t.status === 'RESOLVED' || t.status === 'CLOSED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <div className="font-bold text-slate-800 truncate">{t.subject}</div>
                {t.assignedAdminEmail && (
                  <div className="text-[10px] text-slate-500">Assigned: {t.assignedAdminEmail}</div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="p-3 border-t border-slate-200 text-[10.5px] text-slate-500 flex items-center justify-between">
          <span className="truncate font-semibold">{storeProfile?.storeName || tenantId}</span>
          <span className="px-1.5 py-0.5 rounded bg-teal-100 text-[#003F46] font-bold">{activeRole}</span>
        </div>
      </aside>

      {/* MAIN CHATGPT-STYLE WORKSPACE */}
      <div
        className="flex-1 flex flex-col min-w-0 bg-white"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer?.files?.length) processFiles(e.dataTransfer.files);
        }}
      >
        {/* Top Workspace Bar */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="Toggle Conversations Sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 rounded-xl bg-[#003F46] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4.5 h-4.5 text-teal-200" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-black text-[#003F46] truncate">PHARMA SEVEN AI</h1>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    !isOnline
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {!isOnline ? 'Offline' : 'Online'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 outline-none cursor-pointer"
              title="Conversation Language"
            >
              <option value="auto">Auto (English First)</option>
              <option value="en">English</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="gu">ગુજરાતી (Gujarati)</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="bn">বাংলা (Bengali)</option>
              <option value="ml">മലയാളം (Malayalam)</option>
              <option value="pa">ਪੰਜਾਬੀ (Punjabi)</option>
            </select>

            <button
              type="button"
              onClick={() => {
                if (speakingMsgId) stopSpeaking();
                setVoiceAutoRead((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                voiceAutoRead
                  ? 'bg-teal-50 border-teal-300 text-[#003F46]'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              title="Toggle Auto-Read AI Voice Responses"
            >
              {voiceAutoRead ? <Volume2 className="w-3.5 h-3.5 text-[#008F91]" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{voiceAutoRead ? 'Voice On' : 'Voice Off'}</span>
            </button>

            <button
              type="button"
              disabled={!isOnline || isStreaming}
              onClick={() => handleSend('Run a full system diagnostic check on health, license, sync queue, and scanner hardware.')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-[#003F46] border border-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Activity className="w-3.5 h-3.5 text-[#008F91]" />
              <span className="hidden sm:inline">Health Check</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTicketModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FF8A00] hover:bg-[#e67c00] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Escalate Ticket</span>
            </button>
          </div>
        </div>

        {/* Offline Honest Notice + Restorable Queued Prompt */}
        {!isOnline && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-bold">
              <WifiOff className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                AI Assistant Offline: Cloud AI requires internet connectivity. Local POS billing &amp; SQLite emergency sync continue unaffected.
              </span>
            </div>
            {offlineQueuedPrompt && (
              <span className="px-2 py-0.5 rounded bg-amber-200/80 text-[11px] font-bold">
                Draft Saved for Reconnect
              </span>
            )}
          </div>
        )}

        {isOnline && offlineQueuedPrompt && (
          <div className="px-4 py-2 bg-teal-50 border-b border-teal-200 flex items-center justify-between gap-2 text-xs text-[#003F46]">
            <span className="truncate font-semibold">
              Restored offline message: <strong>"{offlineQueuedPrompt}"</strong>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleSend(offlineQueuedPrompt)}
                className="px-3 py-1 rounded-lg bg-[#008F91] text-white font-bold cursor-pointer"
              >
                Send Now
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(OFFLINE_DRAFT_KEY);
                  setOfflineQueuedPrompt(null);
                }}
                className="p-1 text-slate-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {ticketSuccessBanner && (
          <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
            <span className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {ticketSuccessBanner}
            </span>
            <button type="button" onClick={() => setTicketSuccessBanner(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Messages Canvas */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-5 bg-[#FAFBFB]">
          {loadingMsgs ? (
            <div className="py-16 text-center text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#008F91] mx-auto mb-2" />
              Loading conversation history...
            </div>
          ) : messages.length === 0 && !isStreaming ? (
            <div className="max-w-3xl mx-auto py-6 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-[#003F46] to-[#008F91] text-white flex items-center justify-center mx-auto shadow-md">
                  <Sparkles className="w-7 h-7 text-amber-300" />
                </div>
                <h2 className="text-xl font-black text-[#003F46]">How can I help with PHARMA SEVEN today?</h2>
                <p className="text-xs text-slate-500 max-w-xl mx-auto">
                  Ask technical support questions in English, Marathi, or Hindi, run live license/sync/hardware checks, paste error screenshots, upload PDFs/Excel/CSV reports, or use Voice Input.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {SUGGESTED_QUESTIONS.map((sq, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isOnline}
                    onClick={() => handleSend(sq.prompt)}
                    className="p-3.5 text-left rounded-2xl bg-white border border-slate-200 hover:border-[#008F91] hover:shadow-sm transition-all space-y-1 cursor-pointer disabled:opacity-50"
                  >
                    <div className="text-xs font-extrabold text-[#003F46]">{sq.title}</div>
                    <div className="text-[11px] text-slate-600 line-clamp-2">{sq.prompt}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-5">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'USER';
                const isLastAssistant = !isUser && idx === messages.length - 1;
                const existingFb = msg.feedbacks?.[0]?.rating;
                const tools = Array.isArray(msg.toolCallsJson) ? msg.toolCallsJson : [];
                const citations = Array.isArray(msg.ragCitationsJson) ? msg.ragCitationsJson : [];
                const atts = Array.isArray(msg.attachmentsJson) ? msg.attachmentsJson : [];

                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-[#003F46] text-white rounded-br-sm shadow-xs'
                          : 'bg-white border border-slate-200/90 rounded-bl-sm shadow-2xs w-full'
                      }`}
                    >
                      {isUser ? (
                        <div className="space-y-2">
                          <p className="text-[13.5px] whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                          {atts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {atts.map((a: any, ai: number) => (
                                <span
                                  key={ai}
                                  className="px-2 py-0.5 rounded-lg bg-white/15 text-[10.5px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {a.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {msg.isPartial && (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Stopped Early
                            </span>
                          )}

                          {/* Tool Calls Summary */}
                          {tools.length > 0 && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedToolsMsgId((cur) => (cur === msg.id ? null : msg.id))
                                }
                                className="w-full flex items-center justify-between text-[11px] font-bold text-[#003F46] cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <Wrench className="w-3.5 h-3.5 text-[#008F91]" />
                                  Executed {tools.length} Verified Software Tool Check(s)
                                </span>
                                {expandedToolsMsgId === msg.id ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {expandedToolsMsgId === msg.id && (
                                <div className="mt-2 space-y-1 border-t border-slate-200 pt-1.5">
                                  {tools.map((t, ti) => (
                                    <div key={ti} className="text-[11px] flex items-start justify-between gap-2">
                                      <span className="font-mono font-bold text-slate-700">{t.toolName}</span>
                                      <span className="text-slate-600 flex-1">{t.summary}</span>
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                          t.status === 'SUCCESS'
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-rose-100 text-rose-700'
                                        }`}
                                      >
                                        {t.status}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          <MarkdownRenderer content={msg.content} />

                          {/* Action Toolbar */}
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(msg.content);
                                  setCopiedMsgId(msg.id);
                                  setTimeout(() => setCopiedMsgId(null), 1600);
                                }}
                                className="px-2 py-1 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  speakingMsgId === msg.id
                                    ? stopSpeaking()
                                    : speakText(msg.id, msg.content, msg.language)
                                }
                                className="px-2 py-1 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {speakingMsgId === msg.id ? (
                                  <Square className="w-3 h-3 text-rose-600" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                                <span>{speakingMsgId === msg.id ? 'Stop Audio' : 'Speak'}</span>
                              </button>

                              {isLastAssistant && !isStreaming && (
                                <button
                                  type="button"
                                  onClick={handleRegenerate}
                                  className="px-2 py-1 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>Regenerate</span>
                                </button>
                              )}

                              {onNavigate && (
                                <button
                                  type="button"
                                  onClick={() => onNavigate('settings')}
                                  className="px-2 py-1 rounded-lg hover:bg-slate-100 text-[#008F91] font-semibold cursor-pointer hidden sm:inline-flex"
                                >
                                  Open Settings
                                </button>
                              )}
                            </div>

                            {/* Feedback Buttons */}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg.id, 'THUMBS_UP')}
                                className={`p-1.5 rounded-lg hover:bg-emerald-50 cursor-pointer ${
                                  existingFb === 'THUMBS_UP' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400'
                                }`}
                                title="Helpful"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedbackTargetMsgId(msg.id)}
                                className={`p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer ${
                                  existingFb === 'THUMBS_DOWN' ? 'text-rose-600 bg-rose-50' : 'text-slate-400'
                                }`}
                                title="Report Unhelpful / Issue"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {feedbackTargetMsgId === msg.id && (
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2">
                              <input
                                type="text"
                                value={feedbackComment}
                                onChange={(e) => setFeedbackComment(e.target.value)}
                                placeholder="What was missing or inaccurate? (Optional)"
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg.id, 'THUMBS_DOWN', feedbackComment)}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Submit
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedbackTargetMsgId(null)}
                                className="p-1 text-slate-400 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Live Streaming Assistant Bubble */}
              {isStreaming && (
                <div className="flex justify-start">
                  <div className="max-w-[92%] sm:max-w-[85%] w-full bg-white border border-teal-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-[#008F91]">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        PHARMA SEVEN AI is working...
                      </span>
                    </div>
                    {streamingTools.length > 0 && (
                      <div className="space-y-1 bg-slate-50 rounded-xl p-2 border border-slate-200">
                        {streamingTools.map((st, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-2 text-slate-700">
                            <Wrench className="w-3 h-3 text-[#008F91]" />
                            <span className="font-mono font-bold">{st.toolName}:</span>
                            <span>{st.summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {streamingCitations.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {streamingCitations.map((c, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-full bg-teal-50 text-[#003F46] text-[10px] font-semibold">
                            {c.title}
                          </span>
                        ))}
                      </div>
                    )}
                    {streamingText && <MarkdownRenderer content={streamingText} />}
                  </div>
                </div>
              )}

              <div ref={scrollBottomRef} />
            </div>
          )}
        </div>

        {/* Composer Area */}
        <div className="p-3 sm:p-4 bg-white border-t border-slate-200 space-y-2 shrink-0">
          {voiceNotice && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl flex items-center justify-between">
              <span>{voiceNotice}</span>
              <button type="button" onClick={() => setVoiceNotice(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {attachmentErr && (
            <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl flex items-center justify-between">
              <span>{attachmentErr}</span>
              <button type="button" onClick={() => setAttachmentErr(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs"
                >
                  {att.previewUrl ? (
                    <img src={att.previewUrl} alt={att.name} className="w-7 h-7 rounded object-cover" />
                  ) : att.name.match(/\.xlsx?|\.csv$/i) ? (
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <FileText className="w-4 h-4 text-[#008F91]" />
                  )}
                  <div className="max-w-[160px] truncate font-semibold text-slate-800">{att.name}</div>
                  <span className="text-[10px] text-slate-400">{formatFileSize(att.sizeBytes)}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 bg-slate-50 border border-slate-200 focus-within:border-[#008F91] focus-within:bg-white rounded-2xl p-2 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.pdf,.xlsx,.xls,.csv,.txt"
              onChange={(e) => {
                if (e.target.files?.length) processFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={!aiStatus.attachmentsEnabled || isStreaming}
              onClick={() => fileInputRef.current?.click()}
              title="Attach Screenshot, PDF, Excel, or CSV (Max 8MB)"
              className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-600 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!aiStatus.voiceEnabled || isStreaming}
              onClick={toggleListening}
              title={isListening ? 'Stop Listening' : 'Voice Input (English / Marathi / Hindi)'}
              className={`p-2 rounded-xl cursor-pointer shrink-0 transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'hover:bg-slate-200/70 text-slate-600 disabled:opacity-40'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <textarea
              rows={1}
              value={promptInput}
              onPaste={handlePaste}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                isOnline
                  ? 'Ask anything, paste an error screenshot (Ctrl+V), or attach PDF/Excel/CSV...'
                  : 'Offline — type a draft here to save cleanly until connection returns...'
              }
              className="flex-1 bg-transparent resize-none outline-none text-[13.5px] text-slate-900 py-1.5 max-h-36"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopGenerating}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!promptInput.trim() && attachments.length === 0}
                onClick={() => handleSend()}
                className="px-4 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isOnline ? 'Send' : 'Save Draft'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between text-[10.5px] text-slate-400 px-1">
            <span>
              <ShieldCheck className="w-3 h-3 inline mr-1 text-[#008F91]" />
              Enterprise Isolated • Read-only verified tools • Never mutates invoices or stock without authorization.
            </span>
            <span className="hidden sm:inline">
              <ImageIcon className="w-3 h-3 inline mr-1" />
              Drag &amp; drop or Ctrl+V screenshots supported
            </span>
          </div>
        </div>
      </div>

      {/* SUPPORT TICKET ESCALATION MODAL */}
      {isTicketModalOpen && (
        <div className="fixed inset-0 z-[105] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSupportTicket}
            className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-[#003F46]">Escalate to CODESSEVEN Human Support</h3>
                <p className="text-[11px] text-slate-500">
                  Creates an AISupportTicket with conversation summary &amp; store context.
                </p>
              </div>
              <button type="button" onClick={() => setIsTicketModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g. Barcode scanner disconnect / GSTR-1 discrepancy"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#008F91]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold outline-none"
                >
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH (Counter Impacted)</option>
                  <option value="CRITICAL">CRITICAL (Billing Halted)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Issue Details *</label>
                <textarea
                  required
                  rows={4}
                  value={ticketDescription}
                  onChange={(e) => setTicketDescription(e.target.value)}
                  placeholder="Describe what happened and any troubleshooting steps already tried..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#008F91] resize-none"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Our support engineers receive your exact ticket &amp; can reply directly in your Tickets tab.</span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsTicketModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingTicket}
                className="px-5 py-2 rounded-xl bg-[#003F46] hover:bg-[#005861] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submittingTicket ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ticket className="w-3.5 h-3.5" />}
                <span>{submittingTicket ? 'Submitting...' : 'Submit Support Ticket'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AiAssistantPage;
