import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Store,
  Truck,
  Building2,
  Boxes,
  Factory,
  ShieldCheck,
  Check,
  ArrowRight,
  AlertCircle,
  Clock,
  Layers,
  CheckCircle2,
  CreditCard,
  QrCode
} from 'lucide-react';

export interface EligibleAddition {
  type: string;
  workspace: string;
  name: string;
  description: string;
  badge: string;
  monthlyPrice: number;
  quarterlyPrice: number;
  annualPrice: number;
  features: string[];
  isOwned: boolean;
  discountPct: number;
  discountedAnnual: number;
  discountedMonthly: number;
  discountedQuarterly: number;
}

interface AddBusinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  eligibleAdditions: EligibleAddition[];
  onSuccess: (newTenantId: string, businessType: string) => void;
}

export const AddBusinessModal: React.FC<AddBusinessModalProps> = ({
  isOpen,
  onClose,
  eligibleAdditions,
  onSuccess
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Select Edition & Cycle, 2: Business Info & Payment, 3: Success
  const [selectedType, setSelectedType] = useState<string>('HOSPITAL_PHARMACY');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'QUARTERLY' | 'ANNUAL'>('ANNUAL');
  const [isTrial, setIsTrial] = useState<boolean>(true);
  const [paymentMode, setPaymentMode] = useState<'FREE_TRIAL' | 'UPI' | 'CARD' | 'NEFT'>('FREE_TRIAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<any>(null);

  // Form Details
  const [formData, setFormData] = useState({
    businessName: '',
    drugLicence20B: '',
    gstin: '27AABCJ4455K1Z1',
    phone: '+91 98220 11222',
    address: 'Commercial Avenue, Sector 12',
    city: 'Pune',
    pincode: '411001'
  });

  if (!isOpen) return null;

  // Find selected edition metadata
  const selectedEdition = eligibleAdditions.find(e => e.type === selectedType) || eligibleAdditions.find(e => !e.isOwned) || eligibleAdditions[0];

  const getPrice = () => {
    if (!selectedEdition) return { base: 0, discounted: 0 };
    if (billingCycle === 'MONTHLY') {
      return { base: selectedEdition.monthlyPrice, discounted: selectedEdition.discountedMonthly };
    }
    if (billingCycle === 'QUARTERLY') {
      return { base: selectedEdition.quarterlyPrice, discounted: selectedEdition.discountedQuarterly };
    }
    return { base: selectedEdition.annualPrice, discounted: selectedEdition.discountedAnnual };
  };

  const pricing = getPrice();
  const gstAmount = Math.round(pricing.discounted * 0.18);
  const finalPayable = isTrial ? 0 : pricing.discounted + gstAmount;

  const getEditionIcon = (type: string) => {
    switch (type) {
      case 'RETAIL_PHARMACY': return <Store className="w-5 h-5 text-teal-600" />;
      case 'WHOLESALE_DISTRIBUTOR': return <Truck className="w-5 h-5 text-amber-600" />;
      case 'COMBINED': return <Sparkles className="w-5 h-5 text-purple-600" />;
      case 'HOSPITAL_PHARMACY': return <Building2 className="w-5 h-5 text-blue-600" />;
      case 'SUPER_STOCKIST': return <Boxes className="w-5 h-5 text-indigo-600" />;
      case 'MANUFACTURING': return <Factory className="w-5 h-5 text-rose-600" />;
      case 'SURGICAL_STORE': return <ShieldCheck className="w-5 h-5 text-emerald-600" />;
      default: return <Store className="w-5 h-5 text-teal-600" />;
    }
  };

  const handleNextToDetails = (type: string) => {
    setSelectedType(type);
    const ed = eligibleAdditions.find(e => e.type === type);
    if (ed) {
      setFormData(prev => ({
        ...prev,
        businessName: prev.businessName || `Apex ${ed.name.split(' ')[0]} Enterprise`,
        drugLicence20B: prev.drugLicence20B || `MH-MZ4-20B-${Math.floor(10000 + Math.random() * 90000)}`
      }));
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/tenant/add-secondary-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessType: selectedType,
          businessName: formData.businessName || `Apex ${selectedEdition?.name || 'Store'}`,
          billingCycle,
          isTrial,
          paymentMode,
          drugLicence20B: formData.drugLicence20B,
          gstin: formData.gstin,
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          pincode: formData.pincode
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to provision additional business workspace.');
      }

      setCreatedResult(data);
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'An error occurred during provisioning.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateAndSwitch = () => {
    if (!createdResult) return;
    if (createdResult.token) {
      localStorage.setItem('auth_token', createdResult.token);
      sessionStorage.setItem('auth_token', createdResult.token);
    }
    if (createdResult.tenantId) {
      localStorage.setItem('tenant_id', createdResult.tenantId);
      sessionStorage.setItem('tenant_id', createdResult.tenantId);
    }
    if (createdResult.tenant?.businessType) {
      localStorage.setItem('tenant_business_type', createdResult.tenant.businessType);
      sessionStorage.setItem('tenant_business_type', createdResult.tenant.businessType);
    }

    window.dispatchEvent(new CustomEvent('tenant_business_type_changed', {
      detail: {
        businessType: createdResult.tenant?.businessType,
        tenantId: createdResult.tenantId
      }
    }));

    onSuccess(createdResult.tenantId, createdResult.tenant?.businessType);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#003F46] via-[#005A64] to-[#008F91] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base">Add Another Business Workspace</h3>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Universal Multi-Business
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">
                Operate multiple pharmaceutical businesses from one account with instant workspace switching
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-business Privilege Banner */}
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-950 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
            <span className="font-bold">Multi-Business Privilege:</span>
            <span>Enjoy an instant <strong className="text-amber-800">20% lifetime discount</strong> on all secondary business editions!</span>
          </div>
          <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded">
            CODE: MULTIBIZ20
          </span>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Select Edition */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">Select Target Business Edition</h4>
                  <p className="text-xs text-slate-500">Choose the pharmaceutical business type you wish to add to your account</p>
                </div>
                {/* Billing Cycle Toggle */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('MONTHLY')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${billingCycle === 'MONTHLY' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('QUARTERLY')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${billingCycle === 'QUARTERLY' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    Quarterly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('ANNUAL')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${billingCycle === 'ANNUAL' ? 'bg-[#008F91] text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    <span>Annual</span>
                    <span className="text-[9px] bg-amber-400 text-slate-950 px-1 rounded font-black">SAVE 20%</span>
                  </button>
                </div>
              </div>

              {/* Grid of Editions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {eligibleAdditions.map(ed => {
                  const isSelected = selectedType === ed.type;
                  const price = billingCycle === 'MONTHLY' ? ed.discountedMonthly : billingCycle === 'QUARTERLY' ? ed.discountedQuarterly : ed.discountedAnnual;
                  const originalPrice = billingCycle === 'MONTHLY' ? ed.monthlyPrice : billingCycle === 'QUARTERLY' ? ed.quarterlyPrice : ed.annualPrice;

                  return (
                    <div
                      key={ed.type}
                      className={`relative rounded-xl border p-4 transition-all flex flex-col justify-between ${
                        ed.isOwned
                          ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                          : isSelected
                            ? 'bg-teal-50/60 border-[#008F91] ring-2 ring-[#008F91]/20 shadow-sm'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
                              {getEditionIcon(ed.type)}
                            </div>
                            <div>
                              <h5 className="font-bold text-xs text-slate-900">{ed.name}</h5>
                              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{ed.badge}</span>
                            </div>
                          </div>
                          {ed.isOwned ? (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                              <Check className="w-3 h-3" /> Active
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">
                              -20% Off
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-600 mb-3 leading-relaxed">{ed.description}</p>

                        <div className="space-y-1 mb-4">
                          {ed.features.slice(0, 3).map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-700">
                              <CheckCircle2 className="w-3 h-3 text-[#008F91] shrink-0" />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-auto">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-base font-black text-slate-900">₹{price.toLocaleString('en-IN')}</span>
                            <span className="text-xs text-slate-400 line-through">₹{originalPrice.toLocaleString('en-IN')}</span>
                            <span className="text-[10px] text-slate-500">/{billingCycle.toLowerCase().slice(0, 2)}</span>
                          </div>
                          <span className="text-[10px] text-emerald-600 font-semibold">+ 7-Day Free Trial</span>
                        </div>

                        {ed.isOwned ? (
                          <button
                            disabled
                            className="px-3 py-1.5 bg-slate-200 text-slate-500 text-xs font-bold rounded-lg cursor-not-allowed"
                          >
                            Already Owned
                          </button>
                        ) : (
                          <button
                            onClick={() => handleNextToDetails(ed.type)}
                            className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007577] text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>Configure</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Business Information & Activation */}
          {step === 2 && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-teal-50 border border-teal-200">
                    {getEditionIcon(selectedType)}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{selectedEdition?.name}</h4>
                    <p className="text-xs text-slate-500">Configuring new independent business profile & statutory license</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-teal-700 hover:underline font-bold cursor-pointer"
                >
                  ← Change Edition
                </button>
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    New Business / Facility Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.businessName}
                    onChange={e => setFormData({ ...formData, businessName: e.target.value })}
                    placeholder="e.g. Apex Multi-Speciality Pharmacy"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Drug License / Registration No. <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.drugLicence20B}
                    onChange={e => setFormData({ ...formData, drugLicence20B: e.target.value })}
                    placeholder="e.g. 20B-MH-PUN-99201"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    GSTIN Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={e => setFormData({ ...formData, gstin: e.target.value })}
                    placeholder="e.g. 27AABCJ4455K1Z1"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contact Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98220 11222"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Premises / Warehouse / Dispensary Address
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    placeholder="e.g. Wing B, Health City Complex, MG Road"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                  />
                </div>
              </div>

              {/* Payment / Trial Choice */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <h5 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#008F91]" />
                  <span>Activation Mode & Payment Options</span>
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    onClick={() => { setIsTrial(true); setPaymentMode('FREE_TRIAL'); }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      isTrial
                        ? 'bg-teal-50/80 border-[#008F91] ring-2 ring-[#008F91]/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="activationChoice"
                      checked={isTrial}
                      onChange={() => { setIsTrial(true); setPaymentMode('FREE_TRIAL'); }}
                      className="mt-0.5 text-[#008F91] focus:ring-[#008F91]"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-slate-900">7-Day Free Trial</span>
                        <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">Recommended</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">Activate workspace instantly with zero payment required today.</p>
                    </div>
                  </label>

                  <label
                    onClick={() => { setIsTrial(false); setPaymentMode('UPI'); }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                      !isTrial
                        ? 'bg-amber-50/80 border-amber-500 ring-2 ring-amber-500/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="activationChoice"
                      checked={!isTrial}
                      onChange={() => { setIsTrial(false); setPaymentMode('UPI'); }}
                      className="mt-0.5 text-amber-600 focus:ring-amber-500"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-slate-900">Direct Activation (Paid)</span>
                        <span className="text-[9px] bg-amber-200 text-amber-900 font-bold px-1.5 py-0.2 rounded">UPI / Cards / NEFT</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">Full 365-day access with official GST invoice receipt.</p>
                    </div>
                  </label>
                </div>

                {/* Price Breakdown */}
                <div className="pt-3 border-t border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Base Subscription ({billingCycle})</span>
                    <span>₹{pricing.base.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Multi-Business Privilege (-20%)</span>
                    <span>-₹{(pricing.base - pricing.discounted).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST (18% Statutory Tax)</span>
                    <span>₹{gstAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-black text-slate-900 pt-1 border-t border-slate-200 text-sm">
                    <span>Total Payable Today</span>
                    <span className="text-[#008F91]">{isTrial ? '₹0 (7-Day Trial)' : `₹${finalPayable.toLocaleString('en-IN')}`}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-[#008F91] to-[#006F71] hover:from-[#007C7E] hover:to-[#005A5C] text-white rounded-xl text-xs font-black shadow-md flex items-center gap-2 cursor-pointer transition-all"
                >
                  {submitting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Provisioning Workspace...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>{isTrial ? 'Activate 7-Day Free Trial Workspace' : 'Complete Purchase & Activate'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Success Celebration & Instant Switch */}
          {step === 3 && createdResult && (
            <div className="text-center py-6 px-4 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600 shadow-md">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Workspace Provisioned Successfully
                </span>
                <h4 className="text-lg font-black text-slate-900 mt-2">{createdResult.tenant?.businessName}</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your new business workspace is ready with independent inventory, billing registers, and financial reporting.
                </p>
              </div>

              {/* ID Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto text-left">
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl">
                  <p className="text-[10px] font-bold text-teal-700 uppercase">Allocated Business ID</p>
                  <p className="font-mono font-black text-sm text-[#003F46] mt-0.5">{createdResult.businessId}</p>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                  <p className="text-[10px] font-bold text-amber-700 uppercase">Tenant System Code</p>
                  <p className="font-mono font-black text-sm text-amber-950 mt-0.5">{createdResult.tenantId}</p>
                </div>
              </div>

              <div className="p-3 bg-slate-100 rounded-xl max-w-md mx-auto text-left">
                <p className="text-[10px] font-mono text-slate-500">Cryptographic License Key:</p>
                <p className="font-mono text-xs font-bold text-slate-800 break-all">{createdResult.licenseKey}</p>
              </div>

              {/* Switch Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                <button
                  onClick={onClose}
                  className="w-full sm:w-auto px-4 py-2 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Stay in Current Workspace
                </button>
                <button
                  onClick={handleActivateAndSwitch}
                  className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-[#008F91] to-[#003F46] hover:from-[#007D80] hover:to-[#002D32] text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <ArrowRight className="w-4 h-4 text-amber-300" />
                  <span>Switch to {createdResult.tenant?.businessName} Now</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
