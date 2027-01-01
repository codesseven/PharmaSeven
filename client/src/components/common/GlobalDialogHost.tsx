// PHARMA SEVEN - Enterprise Branded Dialog Host (Replaces Native Browser Alert, Confirm & Prompt)
// A Product by CODESSEVEN | Theme: #003F46 Dark Teal, #008F91 Primary Teal

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
  X,
  Phone
} from 'lucide-react';

type DialogKind = 'alert' | 'confirm' | 'prompt';
type DialogTone = 'compliance' | 'error' | 'warning' | 'success' | 'info';

interface DialogRequest {
  id: number;
  kind: DialogKind;
  title?: string;
  badge?: string;
  tone?: DialogTone;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  defaultValue?: string;
  placeholder?: string;
  resolve?: (value: any) => void;
}

type EnqueueFn = (req: Omit<DialogRequest, 'id'>) => void;

let activeEnqueue: EnqueueFn | null = null;

export const appConfirm = (
  message: string,
  options?: { title?: string; confirmLabel?: string; cancelLabel?: string; tone?: DialogTone }
): Promise<boolean> => {
  return new Promise<boolean>((resolve) => {
    if (activeEnqueue) {
      activeEnqueue({
        kind: 'confirm',
        message,
        title: options?.title || 'Confirm Action',
        confirmLabel: options?.confirmLabel || 'Confirm & Proceed',
        cancelLabel: options?.cancelLabel || 'Cancel',
        tone: options?.tone || 'warning',
        resolve
      });
    } else {
      resolve(window.confirm(message));
    }
  });
};

export const appPrompt = (
  message: string,
  defaultValue: string = '',
  options?: { title?: string; placeholder?: string; confirmLabel?: string }
): Promise<string | null> => {
  return new Promise<string | null>((resolve) => {
    if (activeEnqueue) {
      activeEnqueue({
        kind: 'prompt',
        message,
        defaultValue,
        title: options?.title || 'Enter Details',
        placeholder: options?.placeholder || 'Type here...',
        confirmLabel: options?.confirmLabel || 'Continue',
        cancelLabel: 'Cancel',
        tone: 'info',
        resolve
      });
    } else {
      resolve(window.prompt(message, defaultValue));
    }
  });
};

function parseAlertMetadata(rawMessage: string): {
  title: string;
  badge?: string;
  tone: DialogTone;
  cleanMessage: string;
} {
  const msg = String(rawMessage ?? '').trim();
  const lower = msg.toLowerCase();

  // Extract structured backend error prefix like CODE_NAME: message
  const prefixMatch = msg.match(/^([A-Z][A-Z0-9_]{3,}):\s*(.+)$/s);
  let extractedCode: string | undefined;
  let body = msg;

  if (prefixMatch) {
    extractedCode = prefixMatch[1].replace(/_/g, ' ');
    body = prefixMatch[2].trim();
  }

  // Extract leading multi-word uppercase heading line if present (e.g., "SCHEDULE H COMPLIANCE MANDATE:\n...")
  const lineHeadingMatch = body.match(/^([A-Z0-9 ()/>-]{6,}):\n+(.+)$/s);
  let lineHeading: string | undefined;
  if (lineHeadingMatch) {
    lineHeading = lineHeadingMatch[1].trim();
    body = lineHeadingMatch[2].trim();
  }

  // Determine severity & title cleanly
  if (
    lower.includes('schedule') ||
    lower.includes('drugs and cosmetics') ||
    lower.includes('expired_batch') ||
    lower.includes('compliance') ||
    lower.includes('narcotic')
  ) {
    return {
      title: lineHeading || 'Statutory Compliance Notice',
      badge: extractedCode || 'Drugs & Cosmetics Act',
      tone: 'compliance',
      cleanMessage: body
    };
  }

  if (
    msg.startsWith('✓') ||
    lower.includes('successfully') ||
    lower.includes('created') ||
    lower.includes('settled in database') ||
    lower.includes('quarantined') ||
    lower.includes('recorded in general ledger') ||
    lower.includes('return successful')
  ) {
    return {
      title: 'Action Completed',
      badge: 'Verified',
      tone: 'success',
      cleanMessage: body.replace(/^✓\s*/, '')
    };
  }

  if (
    lower.includes('insufficient_stock') ||
    lower.includes('branch_limit_reached') ||
    lower.includes('offline limit') ||
    lower.includes('credit limit') ||
    lower.includes('less than total')
  ) {
    return {
      title: lineHeading || 'Transaction Check',
      badge: extractedCode || 'Guardrail',
      tone: 'warning',
      cleanMessage: body
    };
  }

  if (
    lower.includes('failed') ||
    lower.includes('error') ||
    lower.includes('unable') ||
    lower.includes('cannot') ||
    lower.includes('not found') ||
    lower.includes('not_found') ||
    lower.includes('does not exist') ||
    lower.includes('invalid') ||
    lower.includes('failure')
  ) {
    return {
      title: lineHeading || 'Attention Required',
      badge: extractedCode,
      tone: 'error',
      cleanMessage: body
    };
  }

  return {
    title: lineHeading || 'System Notice',
    badge: extractedCode,
    tone: 'info',
    cleanMessage: body
  };
}

export const GlobalDialogHost: React.FC = () => {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const idCounter = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = queue[0] || null;

  useEffect(() => {
    activeEnqueue = (req) => {
      const id = idCounter.current++;
      setQueue((prev) => [...prev, { ...req, id }]);
    };

    const nativeAlert = window.alert.bind(window);
    window.alert = (message?: any) => {
      const text = message === undefined || message === null ? '' : String(message);
      const lowerText = text.toLowerCase();
      if (
        lowerText.includes('invalid_token') ||
        lowerText.includes('invalid token') ||
        lowerText.includes('session expired or invalid signature') ||
        lowerText.includes('super_admin_revoked') ||
        lowerText.includes('sub_admin_suspended')
      ) {
        const hash = window.location.hash.toLowerCase();
        const pathLower = window.location.pathname.toLowerCase();
        if (hash.startsWith('#/super-admin') || pathLower.startsWith('/super-admin')) {
          window.dispatchEvent(new CustomEvent('pharmaseven:superadmin-session-expired'));
        } else if (hash.startsWith('#/sub-admin') || pathLower.startsWith('/sub-admin')) {
          window.dispatchEvent(new CustomEvent('pharmaseven:subadmin-session-expired'));
        } else {
          window.dispatchEvent(new CustomEvent('pharmaseven:session-expired', { detail: { message: text } }));
        }
        return;
      }
      if (activeEnqueue) {
        activeEnqueue({
          kind: 'alert',
          message: text
        });
      } else {
        nativeAlert(text);
      }
    };

    return () => {
      activeEnqueue = null;
      window.alert = nativeAlert;
    };
  }, []);

  useEffect(() => {
    if (current?.kind === 'prompt') {
      setPromptInput(current.defaultValue || '');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [current?.id]);

  const dismissCurrent = (result?: any) => {
    if (!current) return;
    if (current.resolve) {
      current.resolve(result);
    }
    setQueue((prev) => prev.slice(1));
  };

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismissCurrent(current.kind === 'confirm' ? false : current.kind === 'prompt' ? null : undefined);
      } else if (e.key === 'Enter' && current.kind === 'alert') {
        e.preventDefault();
        dismissCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current]);

  if (!current) return null;

  const meta =
    current.kind === 'alert'
      ? parseAlertMetadata(current.message)
      : {
          title: current.title || 'Confirmation Required',
          badge: current.badge,
          tone: current.tone || 'warning',
          cleanMessage: current.message
        };

  const toneStyles: Record<
    DialogTone,
    { headerBg: string; iconBg: string; badgeClass: string; btnClass: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    compliance: {
      headerBg: 'linear-gradient(135deg, #7C2D12 0%, #B45309 100%)',
      iconBg: 'bg-amber-400/20 border-amber-300/40 text-amber-100',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
      Icon: ShieldAlert
    },
    error: {
      headerBg: 'linear-gradient(135deg, #881337 0%, #BE123C 100%)',
      iconBg: 'bg-rose-400/20 border-rose-300/40 text-rose-100',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
      btnClass: 'bg-rose-600 hover:bg-rose-700 text-white',
      Icon: AlertTriangle
    },
    warning: {
      headerBg: 'linear-gradient(135deg, #78350F 0%, #D97706 100%)',
      iconBg: 'bg-amber-400/20 border-amber-300/40 text-amber-100',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
      Icon: AlertTriangle
    },
    success: {
      headerBg: 'linear-gradient(135deg, #064E3B 0%, #059669 100%)',
      iconBg: 'bg-emerald-400/20 border-emerald-300/40 text-emerald-100',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      Icon: CheckCircle2
    },
    info: {
      headerBg: 'linear-gradient(135deg, #003F46 0%, #008F91 100%)',
      iconBg: 'bg-white/20 border-white/30 text-teal-50',
      badgeClass: 'bg-teal-50 text-[#008F91] border-teal-200',
      btnClass: 'bg-[#008F91] hover:bg-[#007476] text-white',
      Icon: current.kind === 'prompt' ? Phone : Info
    }
  };

  const style = toneStyles[meta.tone];
  const ToneIcon = style.Icon;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200/90 overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Branded Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3"
          style={{ background: style.headerBg }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBg}`}>
              <ToneIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/75">
                <Sparkles className="w-3 h-3" />
                <span>PHARMA SEVEN</span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                {meta.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              dismissCurrent(current.kind === 'confirm' ? false : current.kind === 'prompt' ? null : undefined)
            }
            className="p-1.5 rounded-lg hover:bg-white/15 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close popup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3">
          {meta.badge && (
            <div>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${style.badgeClass}`}>
                {meta.badge}
              </span>
            </div>
          )}

          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line font-medium">
            {meta.cleanMessage}
          </p>

          {current.kind === 'prompt' && (
            <div className="pt-1">
              <input
                ref={inputRef}
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    dismissCurrent(promptInput);
                  }
                }}
                placeholder={current.placeholder}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:ring-2 focus:ring-teal-500/20 focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          {(current.kind === 'confirm' || current.kind === 'prompt') && (
            <button
              type="button"
              onClick={() => dismissCurrent(current.kind === 'confirm' ? false : null)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {current.cancelLabel || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            autoFocus={current.kind !== 'prompt'}
            onClick={() =>
              dismissCurrent(
                current.kind === 'confirm'
                  ? true
                  : current.kind === 'prompt'
                  ? promptInput
                  : undefined
              )
            }
            className={`px-5 py-2 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer ${style.btnClass}`}
          >
            {current.confirmLabel || (current.kind === 'alert' ? 'OK, Got It' : 'Continue')}
          </button>
        </div>
      </div>
    </div>
  );
};
