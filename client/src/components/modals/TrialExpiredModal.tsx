import React from 'react';
import { ShieldAlert, CheckCircle2, ArrowRight, Sparkles, X, Lock, CreditCard } from 'lucide-react';

interface TrialExpiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBuySubscription: () => void;
  onViewPlans?: () => void;
  daysRemaining?: number;
}

export const TrialExpiredModal: React.FC<TrialExpiredModalProps> = ({
  isOpen,
  onClose,
  onBuySubscription,
  onViewPlans,
  daysRemaining = 0
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-rose-100 overflow-hidden flex flex-col max-h-[92dvh] overflow-y-auto modal-responsive-panel">
        {/* Top Decorative Gradient Banner */}
        <div className="relative bg-gradient-to-r from-[#003F46] via-[#008F91] to-[#FF8A00] p-6 text-white overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-start justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shadow-lg text-rose-300">
                <Lock className="w-6 h-6 text-amber-300 animate-bounce" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest bg-rose-500/90 text-white px-2.5 py-0.5 rounded-full shadow-xs">
                  Read-Only Mode Active
                </span>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
                  Your Free Trial Has Expired!
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Close and continue viewing data"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-3 text-xs sm:text-sm text-teal-50 font-medium leading-relaxed max-w-lg">
            Your data is <strong>100% safe and available for viewing</strong>. To resume POS billing, inward purchase entries, and inventory updates, please choose a subscription plan.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 bg-white">
          {/* Safeguarded Notice */}
          <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200/80 flex items-center gap-3 text-emerald-900 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="leading-snug">
              <span className="font-bold">Zero Data Loss Guarantee:</span> All previous customer bills, inventory stocks, medicine registers, and GST logs remain preserved and exportable.
            </div>
          </div>

          {/* Included in Active Subscription */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Unlock All Enterprise Cloud Features:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                <span>Unlimited POS Bills & Thermal Receipts</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                <span>Zero-Internet Offline POS Billing Sync</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                <span>Schedule H1 & Narcotics Drug Register</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                <Sparkles className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                <span>GSTR-1, GSTR-3B Auto Tax Filing</span>
              </div>
            </div>
          </div>

          {/* Plan Pricing Callout */}
          <div className="p-4 bg-gradient-to-r from-teal-50 to-orange-50/50 rounded-2xl border border-teal-200/60 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">
                Retail Chemist Enterprise
              </span>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                ₹9,999 <span className="text-xs font-normal text-slate-500">/ year (or ₹999/mo)</span>
              </div>
              <div className="text-[11px] text-teal-700 font-medium">
                Includes Official CODESSEVEN Tax Invoice &amp; SAC 998314
              </div>
            </div>
            <div className="text-right">
              <span className="px-2.5 py-1 rounded-full bg-[#FF8A00] text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                Save 25% Annual
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={onBuySubscription}
                className="w-full py-3.5 px-4 bg-[#008F91] hover:bg-[#007476] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer group"
              >
                <CreditCard className="w-4 h-4 text-white" />
                <span>BUY SUBSCRIPTION</span>
                <ArrowRight className="w-4 h-4 text-teal-200 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => {
                  if (onViewPlans) onViewPlans();
                  else onBuySubscription();
                }}
                className="w-full py-3.5 px-4 bg-[#FF8A00] hover:bg-[#e07a00] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-100" />
                <span>UPGRADE PLAN</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => {
                  window.location.hash = '#/plans';
                  onClose();
                }}
                className="text-xs text-slate-600 hover:text-[#008F91] font-semibold underline underline-offset-2 cursor-pointer"
              >
                VIEW ALL PLANS &amp; FEATURES
              </button>

              <button
                onClick={onClose}
                className="text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
              >
                Continue in Read-Only Mode
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
