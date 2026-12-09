import React, { useState, useEffect } from 'react';
import { CheckCircle2, ArrowRight, Sparkles, X, Lock, CreditCard, KeyRound, Eye } from 'lucide-react';
import { useLicense } from '../../context/LicenseContext';

interface TrialExpiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBuySubscription: () => void;
  onViewPlans?: () => void;
  daysRemaining?: number;
  licenseStatus?: 'ACTIVE' | 'OFFLINE_GRACE' | 'EXPIRED' | 'UNLICENSED' | 'REVOKED' | 'SUSPENDED';
  expiryDate?: string;
}

export const TrialExpiredModal: React.FC<TrialExpiredModalProps> = ({
  isOpen,
  onClose,
  onBuySubscription,
  onViewPlans,
  licenseStatus = 'EXPIRED',
  expiryDate
}) => {
  const { activateLicenseKey } = useLicense();
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const normalized = String(licenseStatus || 'EXPIRED').toUpperCase();
  const headline =
    normalized === 'SUSPENDED'
      ? 'Subscription Suspended'
      : normalized === 'REVOKED'
      ? 'License Key Revoked'
      : normalized === 'UNLICENSED'
      ? 'Subscription Activation Required'
      : 'Subscription Expired — Renew Now';

  const handleActivateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = licenseKeyInput.trim().replace(/\s+/g, '').toUpperCase();
    if (!cleaned) {
      setFeedback({ type: 'error', text: 'Please enter a valid PH7-... license key.' });
      return;
    }
    setActivating(true);
    setFeedback(null);
    const res = await activateLicenseKey(cleaned);
    setActivating(false);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message || 'Subscription unlocked! Full editing & POS billing restored.' });
      setLicenseKeyInput('');
      setTimeout(() => {
        onClose();
      }, 900);
    } else {
      setFeedback({ type: 'error', text: res.message || 'License key invalid or expired.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-rose-200 overflow-hidden flex flex-col max-h-[92dvh] overflow-y-auto modal-responsive-panel">
        {/* Top Decorative Gradient Banner */}
        <div className="relative bg-gradient-to-r from-[#003F46] via-[#008F91] to-[#FF8A00] p-6 text-white overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-start justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shadow-lg text-rose-300">
                <Lock className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest bg-rose-600 text-white px-2.5 py-0.5 rounded-full shadow-xs">
                  View-Only Mode Active • Edits Blocked
                </span>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
                  {headline}
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Close and view data in Read-Only mode"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-3 text-xs sm:text-sm text-teal-50 font-medium leading-relaxed max-w-lg">
            New POS billing, stock edits, purchases, and settings changes are paused until renewed
            {expiryDate ? ` (expired ${new Date(expiryDate).toLocaleDateString('en-IN')})` : ''}. All your existing bills, inventory, and GST reports stay <strong>100% viewable &amp; printable</strong>.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 bg-white">
          <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200/80 flex items-center gap-3 text-emerald-900 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="leading-snug">
              <span className="font-bold">Zero Data Loss • View-Only Access:</span> Browse old bills, inventory batches, GST filing exports, and thermal/A4 receipts anytime while locked.
            </div>
          </div>

          {/* Quick Inline License Key Activation */}
          <form onSubmit={handleActivateKey} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#008F91]" />
              <span>Already have a Renewal License Key? Activate Instantly:</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={licenseKeyInput}
                onChange={(e) => setLicenseKeyInput(e.target.value.toUpperCase())}
                placeholder="PH7-XXXX-XXXX-XXXX-XXXX"
                className="flex-1 px-3 py-2 text-xs font-mono font-bold uppercase bg-white border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={activating}
                className="px-4 py-2 bg-[#003F46] hover:bg-black text-white text-xs font-extrabold rounded-xl transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {activating ? 'Verifying...' : 'Activate Key'}
              </button>
            </div>
            {feedback && (
              <div
                className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </form>

          {/* Included Features */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
              <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
              <span>Instant POS &amp; Multi-PC Unlock</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
              <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
              <span>Inventory &amp; Purchase Entry Unlocked</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onBuySubscription}
                className="w-full py-3.5 px-4 bg-[#008F91] hover:bg-[#007476] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer group"
              >
                <CreditCard className="w-4 h-4 text-white" />
                <span>RENEW SUBSCRIPTION</span>
                <ArrowRight className="w-4 h-4 text-teal-200 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onViewPlans) onViewPlans();
                  else onBuySubscription();
                }}
                className="w-full py-3.5 px-4 bg-[#FF8A00] hover:bg-[#e07a00] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-100" />
                <span>VIEW PLANS &amp; RENEW</span>
              </button>
            </div>

            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold cursor-pointer px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Continue Viewing Software (Read-Only Mode)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
