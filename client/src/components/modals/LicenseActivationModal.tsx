// PHARMA SEVEN - License Key Activation & Subscription Purchase Modal
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  ShieldCheck,
  CreditCard,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  ChevronRight,
  Zap,
  Smartphone,
  Lock,
  Calendar,
  Building
} from 'lucide-react';
import { useLicense } from '../../context/LicenseContext';
import type { SubscriptionPlan } from '../../types';

interface LicenseActivationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LicenseActivationModal: React.FC<LicenseActivationModalProps> = ({ isOpen, onClose }) => {
  const {
    license,
    licenseStatus,
    daysRemaining,
    isGracePeriod,
    activateLicenseKey,
    activateTrial,
    purchasePlan
  } = useLicense();

  const [activeTab, setActiveTab] = useState<'key' | 'purchase' | 'trial'>('key');
  const [licenseKeyInput, setLicenseKeyInput] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('PLAN-YEARLY-365D');
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'CARD' | 'NET_BANKING'>('UPI');

  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage(null);
    if (plans.length === 0) {
      fetch('/api/tenant/plans')
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data)) setPlans(data);
        })
        .catch(() => {});
    }
  }, [isOpen, plans.length]);

  if (!isOpen) return null;

  const handleKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await activateLicenseKey(licenseKeyInput.trim());
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setTimeout(() => onClose(), 2000);
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTrialActivate = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await activateTrial();
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setTimeout(() => onClose(), 2000);
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await purchasePlan(selectedPlanId, paymentMode);
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        setTimeout(() => onClose(), 2200);
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
      <div className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border border-slate-200 space-y-5 relative overflow-y-auto max-h-[92dvh] modal-responsive-panel">
        {/* Top Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 p-1 flex items-center justify-center border border-teal-200">
              <img src="/pharmaseven-logo-color.jpg" alt="PharmaSeven" className="w-full h-full object-contain" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#003F46]">
                PHARMA <span className="text-[#008F91]">SEVEN</span> Licensing &amp; Subscription
              </h2>
              <p className="text-[11px] text-slate-500">Official Software Entitlements • A Product by CODESSEVEN</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Current Entitlement Banner */}
        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800">Current Status:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  licenseStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : isGracePeriod
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {licenseStatus}
              </span>
              {license && (
                <span className="font-mono text-[11px] text-teal-700 font-semibold bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  {license.licenseKey}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {daysRemaining > 0
                ? `${daysRemaining} days remaining on your subscription entitlement.`
                : isGracePeriod
                ? 'Subscription expired. Operating under 7-day offline grace period.'
                : 'Subscription expired. Please enter a license key or purchase a plan.'}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 font-semibold uppercase">Authorized Devices</span>
            <p className="text-sm font-black text-[#003F46]">
              {license ? `${license.maxDevices} Terminals Allowed` : '2 Allowed'}
            </p>
          </div>
        </div>

        {/* Status Alert */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Modal Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('key')}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'key'
                ? 'border-[#008F91] text-[#008F91] font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Enter License Key</span>
          </button>
          <button
            onClick={() => setActiveTab('purchase')}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'purchase'
                ? 'border-[#008F91] text-[#008F91] font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Upgrade / Renew Online</span>
          </button>
          <button
            onClick={() => setActiveTab('trial')}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'trial'
                ? 'border-[#008F91] text-[#008F91] font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>7-Day Free Trial</span>
          </button>
        </div>

        {/* TAB 1: ENTER KEY */}
        {activeTab === 'key' && (
          <form onSubmit={handleKeySubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Enter 16-Character Official License Key
              </label>
              <input
                type="text"
                placeholder="PH7-XXXX-XXXX-XXXX-XXXX"
                value={licenseKeyInput}
                onChange={e => setLicenseKeyInput(e.target.value.toUpperCase())}
                required
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-sm tracking-wider text-slate-900 focus:outline-hidden focus:border-[#008F91]"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                License keys are issued by CODESSEVEN Super Administration and include cryptographically signed entitlements.
              </p>
            </div>

            <div className="p-3 bg-teal-50 rounded-xl border border-teal-200 text-teal-800 text-[11px] space-y-1">
              <p className="font-bold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#008F91]" />
                <span>Zero-Internet Offline Resilience</span>
              </p>
              <p className="text-teal-700 leading-relaxed">
                Once validated, this license is securely signed and stored locally so your POS billing never freezes even during internet disconnects.
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl flex items-center gap-1.5 shadow-md shadow-teal-900/20"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loading ? 'Validating...' : 'Activate License'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: PURCHASE / RENEW ONLINE */}
        {activeTab === 'purchase' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-56 overflow-y-auto p-1">
              {plans
                .filter(p => p.priceInr > 0)
                .map(p => {
                  const isSelected = selectedPlanId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPlanId(p.id)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#008F91] bg-teal-50/50 shadow-xs ring-2 ring-[#008F91]/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-slate-900">{p.planName}</p>
                          <p className="text-[10px] text-slate-500">{p.durationDays} Days • {p.maxDevices} Devices</p>
                        </div>
                        <p className="text-sm font-black text-[#003F46]">₹{p.priceInr.toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Payment Gateway Method</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'UPI', label: 'UPI / QR', icon: Smartphone },
                  { id: 'CARD', label: 'Credit/Debit Card', icon: CreditCard },
                  { id: 'NET_BANKING', label: 'Net Banking', icon: Building }
                ].map(method => {
                  const Icon = method.icon;
                  const isSel = paymentMode === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMode(method.id as any)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                        isSel
                          ? 'border-[#008F91] bg-teal-50 text-[#008F91]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{method.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePurchase}
                disabled={loading}
                className="px-5 py-2.5 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl flex items-center gap-1.5 shadow-md shadow-teal-900/20"
              >
                <Zap className="w-4 h-4" />
                <span>{loading ? 'Processing Gateway Webhook...' : 'Proceed to Pay & Activate'}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: 7-DAY TRIAL */}
        {activeTab === 'trial' && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Experience Full Enterprise ERP for 7 Days</h4>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Start your instant free trial with all features enabled including POS billing, inventory management, batch &amp; expiry alerts, thermal receipts, and GST reports.
              </p>
              <ul className="space-y-1 text-slate-600 text-[11px] pt-1">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>No credit card or payment required</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>2 POS Terminals authorized</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Zero-loss offline billing enabled</span>
                </li>
              </ul>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleTrialActivate}
                disabled={loading}
                className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold rounded-xl flex items-center gap-1.5 shadow-md"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{loading ? 'Activating Trial...' : 'Start Free 7-Day Trial'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
