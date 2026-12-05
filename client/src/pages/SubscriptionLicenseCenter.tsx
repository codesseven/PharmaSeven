import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  KeyRound,
  ShieldCheck,
  CreditCard,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Printer,
  Download,
  Building2,
  ExternalLink,
  Layers,
  ArrowRight,
  QrCode,
  ShieldAlert,
  Calendar,
  Lock,
  BadgeCheck,
  RefreshCw,
  Check,
  Copy
} from 'lucide-react';
import { useLicense } from '../context/LicenseContext';
import { useAuth } from '../context/AuthContext';
import { UpiQrCode } from '../components/common/UpiQrCode';

export const SubscriptionLicenseCenter: React.FC = () => {
  const { license, licenseStatus, daysRemaining, graceDaysRemaining, isGracePeriod, refreshLicense } = useLicense();
  const { tenantId, user, storeProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<'plans' | 'certificate' | 'invoices'>('plans');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL'>('ANNUAL');

  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [certificateData, setCertificateData] = useState<any | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  // Payment Checkout Modal State
  const [selectedPlanForPurchase, setSelectedPlanForPurchase] = useState<any | null>(null);
  const [paymentMode, setPaymentMode] = useState<string>('UPI_QR');
  const [customerGstin, setCustomerGstin] = useState<string>('');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentSuccessData, setPaymentSuccessData] = useState<any | null>(null);

  // Invoice Modal State
  const [activeInvoiceModal, setActiveInvoiceModal] = useState<any | null>(null);

  const defaultInitialInvoices = [
    {
      id: 'INV-2026-0001',
      invoiceNumber: 'INV-2026-0001',
      tenantId: tenantId || 'TNT-RETAIL-001',
      invoiceDate: '2026-01-15T10:02:00Z',
      seller: {
        companyName: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
        officeAddress: 'HQ Baner High Street, Pune, Maharashtra 411045',
        gstin: '27AACCC8819Q1ZT',
        cin: 'U72900PN2024PTC202688',
        supportEmail: 'billing@codesseven.com'
      },
      storeName: storeProfile?.storeName || 'Sai Samarth Medical & General Stores',
      customerGstin: storeProfile?.gstin || '27AABCA1234D1Z5',
      paymentReference: 'PAY-RAZOR-99120',
      planName: 'Retail Pharmacy Enterprise',
      sacCode: '998314',
      baseAmount: 11016,
      cgst: 991.5,
      sgst: 991.5,
      totalAmount: 12999,
      billingCycle: 'ANNUAL',
      paymentMode: 'UPI',
      status: 'PAID'
    }
  ];

  const displayedInvoices = invoices.length > 0 ? invoices : defaultInitialInvoices;

  const effectiveCertificate = certificateData || {
    licenseKey: license?.licenseKey || 'PH7-7F89-4A2D-91E3-8B02',
    keySignature: (license as any)?.keySignature || (license as any)?.signature || '1ee673cdcf213289ea9b1dc9cb17fa66a7d28d3b7d7e1939fbc459a43bd084c7',
    certificateNumber: license?.id || 'LIC-RETAIL-01',
    storeName: storeProfile?.storeName || 'Sai Samarth Medical & General Stores',
    ownerName: storeProfile?.pharmacistInCharge || 'Dr. Suresh V. Deshmukh, M.Pharm',
    drugLicence20B: storeProfile?.drugLicence20B || 'MH-MZ4-20B-29841',
    drugLicence21B: storeProfile?.drugLicence21B || 'MH-MZ4-21B-29842',
    drugLicenceValidUpto: storeProfile?.drugLicenceValidUpto || '2028-12-31',
    gstin: storeProfile?.gstin || '27AABCA1234D1Z5',
    planName: 'Retail Pharmacy Enterprise',
    activationDate: license?.activationDate || '2026-01-15T10:00:00Z',
    expiryDate: license?.expiryDate || '2027-01-15T10:00:00Z',
    status: licenseStatus || 'ACTIVE',
    issuer: {
      authority: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
      signatory: 'Dr. Kunal Joshi (Head of Regulatory Compliance)',
      registeredOffice: 'CODESSEVEN Infotech Park, Hinjawadi Phase 1, Pune, Maharashtra 411057'
    }
  };

  const handleCopyKey = (key: string) => {
    if (!key) return;
    navigator.clipboard.writeText(key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const loadSubscriptionData = () => {
    // Load Plans
    fetch('/api/tenant/plans')
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) setPlans(d);
      })
      .catch(() => {});

    // Load Invoices
    const tid = tenantId || localStorage.getItem('tenant_id') || 'TNT-RETAIL-001';
    fetch(`/api/tenant/invoices?tenantId=${tid}`)
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) setInvoices(d);
      })
      .catch(() => {});

    // Load Certificate
    fetch(`/api/tenant/license/certificate?tenantId=${tid}`)
      .then(r => r.json())
      .then(d => {
        if (d && d.licenseKey) setCertificateData(d);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSubscriptionData();
  }, [tenantId]);

  useRealtimeRefresh(['subscription', 'superadmin', 'settings'], loadSubscriptionData);

  const getPlanAnnualPrice = (p: any): number => {
    if (!p) return 9999;
    return Number(p.priceInr || p.price || 9999);
  };

  const calculatePlanPrice = (planOrPrice: any): number => {
    const baseAnnualPrice = typeof planOrPrice === 'number' ? planOrPrice : getPlanAnnualPrice(planOrPrice);
    if (billingCycle === 'MONTHLY') return Math.round(baseAnnualPrice / 10);
    if (billingCycle === 'QUARTERLY') return Math.round(baseAnnualPrice * 0.28);
    if (billingCycle === 'HALF_YEARLY') return Math.round(baseAnnualPrice * 0.54);
    return baseAnnualPrice;
  };

  const handleExecutePurchase = async () => {
    if (!selectedPlanForPurchase) return;
    setIsProcessingPayment(true);
    const tid = tenantId || localStorage.getItem('tenant_id') || 'TNT-RETAIL-001';

    try {
      const res = await fetch('/api/tenant/purchase-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tid,
          planId: selectedPlanForPurchase.id || selectedPlanForPurchase.planCode,
          paymentMode,
          billingCycle,
          customerGstin: customerGstin || undefined
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Payment processing failed');
      }

      setPaymentSuccessData(data);
      await refreshLicense();

      // Refresh invoices and certificate
      const invRes = await fetch(`/api/tenant/invoices?tenantId=${tid}`);
      const invData = await invRes.json();
      if (Array.isArray(invData)) setInvoices(invData);

      const certRes = await fetch(`/api/tenant/license/certificate?tenantId=${tid}`);
      const certData = await certRes.json();
      if (certData?.licenseKey) setCertificateData(certData);
    } catch (e: any) {
      alert(e.message || 'Payment failure');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const isExpired = licenseStatus === 'EXPIRED';

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#003F46] to-[#008F91] text-white flex items-center justify-center shadow-md">
            <KeyRound className="w-7 h-7 text-teal-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200/60">
                CODESSEVEN Platform Authority
              </span>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                isExpired ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                isGracePeriod ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                'bg-emerald-100 text-emerald-800 border border-emerald-300'
              }`}>
                {isExpired ? 'Read-Only Mode (Trial Expired)' : isGracePeriod ? `Grace Period (${graceDaysRemaining}d)` : `Active (${daysRemaining} Days Left)`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              Subscription, Billing &amp; Cryptographic License
            </h1>
            <p className="text-xs text-slate-500">
              Manage enterprise cloud plan renewals, download official SAC 998314 SaaS invoices, and view verifiable license certificates.
            </p>
          </div>
        </div>

        {/* Action Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl self-start md:self-center shrink-0">
          <button
            onClick={() => setActiveTab('plans')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'plans' ? 'bg-white text-teal-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pricing &amp; Upgrade
          </button>
          <button
            onClick={() => setActiveTab('certificate')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'certificate' ? 'bg-white text-teal-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Official Certificate
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'invoices' ? 'bg-white text-teal-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tax Invoices ({displayedInvoices.length})
          </button>
        </div>
      </div>

      {/* Critical Expiry Alert Banner */}
      {isExpired && (
        <div className="bg-gradient-to-r from-rose-600 to-rose-700 text-white p-4 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-rose-200" />
            </div>
            <div>
              <div className="font-extrabold text-sm sm:text-base">
                Your Free Trial Has Expired — Operating in Read-Only Mode
              </div>
              <div className="text-xs text-rose-100">
                Your data is safe and viewable. POS billing, inventory modifications, and new inward purchases are blocked until a subscription is activated.
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab('plans');
              const defaultPlan = plans[0] || { planCode: 'RETAIL_YEARLY', planName: 'Retail Chemist Enterprise', price: 9999 };
              setSelectedPlanForPurchase(defaultPlan);
            }}
            className="px-4 py-2 bg-white text-rose-800 rounded-xl font-bold text-xs hover:bg-rose-50 transition-colors shadow-sm cursor-pointer shrink-0"
          >
            BUY SUBSCRIPTION NOW
          </button>
        </div>
      )}

      {/* =========================================================================
          TAB 1: PRICING STUDIO & PLAN UPGRADES
          ========================================================================= */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          {/* Active Subscription Status Banner */}
          <div className="bg-gradient-to-br from-[#003F46] via-[#005259] to-[#008F91] rounded-3xl p-6 text-white shadow-lg border border-teal-600/40 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-teal-300/10 to-transparent pointer-events-none" />
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    Currently Active Subscription
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-white/10 text-teal-100 px-2.5 py-1 rounded-full">
                    Tenant: {tenantId || 'TNT-RETAIL-001'}
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                    {plans.find(p => p.planCode === license?.planCode)?.planName || 'Retail Pharmacy Enterprise'}
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                      ● Active
                    </span>
                  </h2>
                  <p className="text-xs text-teal-100/90 mt-1 max-w-2xl leading-relaxed">
                    Full Cloud ERP access with POS counter billing, Schedule H/H1 registers, GSTR-1 &amp; GSTR-3B tax engine, and 24h encrypted offline POS sync.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
                    <span className="text-[10px] font-bold uppercase text-teal-200 block">Days Remaining</span>
                    <div className="text-xl font-black text-white mt-0.5 flex items-baseline gap-1">
                      <span>{daysRemaining}</span>
                      <span className="text-xs font-normal text-teal-200">days</span>
                    </div>
                  </div>
                  <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
                    <span className="text-[10px] font-bold uppercase text-teal-200 block">Valid Until</span>
                    <div className="text-sm font-bold text-emerald-300 mt-1">
                      {license?.expiryDate ? new Date(license.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '16 Jan 2027'}
                    </div>
                  </div>
                  <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
                    <span className="text-[10px] font-bold uppercase text-teal-200 block">POS Terminals</span>
                    <div className="text-sm font-bold text-white mt-1">
                      {license?.maxDevices || 5} Authorized PCs
                    </div>
                  </div>
                  <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
                    <span className="text-[10px] font-bold uppercase text-teal-200 block">Staff User Logins</span>
                    <div className="text-sm font-bold text-white mt-1">
                      {license?.maxUsers || 10} Active Staff
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col gap-2.5">
                <button
                  onClick={() => {
                    const currentPlanObj = plans.find(p => p.planCode === license?.planCode) || plans[0];
                    if (currentPlanObj) setSelectedPlanForPurchase(currentPlanObj);
                  }}
                  className="px-5 py-3 rounded-2xl bg-[#FF8A00] hover:bg-[#e67c00] text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>1-Click Renew Current Plan</span>
                </button>
                <button
                  onClick={() => setActiveTab('certificate')}
                  className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs backdrop-blur-sm border border-white/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-300" />
                  <span>View Official Certificate</span>
                </button>
              </div>
            </div>
          </div>

          {/* Cycle Selector Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800">Choose Subscription Cycle</span>
              <h3 className="text-sm font-bold text-slate-800">Flexible SaaS Billing Periods</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-600 w-full sm:w-auto">
              {(['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL'] as const).map(cycle => (
                <button
                  key={cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    billingCycle === cycle
                      ? 'bg-[#008F91] text-white shadow-xs'
                      : 'hover:text-slate-900'
                  }`}
                >
                  {cycle === 'MONTHLY' && '1 Month'}
                  {cycle === 'QUARTERLY' && '3 Months'}
                  {cycle === 'HALF_YEARLY' && '6 Months'}
                  {cycle === 'ANNUAL' && '12 Mo (Best Value)'}
                </button>
              ))}
            </div>
          </div>

          {/* Plan Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {plans.map(p => {
              const displayPrice = calculatePlanPrice(p);
              const isCurrent = license?.planCode === p.planCode;
              const annualBase = getPlanAnnualPrice(p);
              const mrpPrice = p.mrpInr || p.mrp || Math.round(annualBase * 1.35);

              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-3xl p-6 border transition-all relative flex flex-col justify-between ${
                    isCurrent
                      ? 'border-[#008F91] shadow-lg ring-2 ring-teal-200'
                      : p.planCode === 'DISTRIBUTOR_YEARLY' || p.planCode === 'DUAL_COMBINED'
                      ? 'border-[#FF8A00] shadow-md ring-2 ring-orange-100'
                      : 'border-slate-200 shadow-xs hover:border-teal-300 hover:shadow-md'
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-[#008F91] text-white font-bold text-[10px] uppercase tracking-wider shadow-sm flex items-center gap-1">
                      <Check className="w-3 h-3" /> Current Active Plan
                    </span>
                  )}
                  {(p.planCode === 'DISTRIBUTOR_YEARLY' || p.planCode === 'DUAL_COMBINED') && !isCurrent && (
                    <span className="absolute -top-3 right-6 px-3 py-0.5 rounded-full bg-[#FF8A00] text-white font-bold text-[10px] uppercase tracking-wider shadow-sm flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Most Popular Upgrade
                    </span>
                  )}

                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100">
                        {p.targetBusinessType || 'ENTERPRISE SAAS'}
                      </span>
                      <h4 className="text-lg font-black text-slate-900 mt-2">{p.name || p.planName}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed mt-1">
                        {p.targetBusinessType === 'WHOLESALE_DISTRIBUTOR'
                          ? 'B2B Wholesale Invoicing, e-Way bills, route manifests, salesman ordering.'
                          : p.targetBusinessType === 'HOSPITAL_PHARMACY'
                          ? 'Multi-ward IPD/OPD requisitioning, crash cart tracking, bed-side dispensing.'
                          : p.targetBusinessType === 'SUPER_STOCKIST'
                          ? 'Depot inward logistics, break-bulk distribution, area stockist quotas.'
                          : p.targetBusinessType === 'MANUFACTURING'
                          ? 'Formulation batch manufacturing, QA/QC tests, bulk chemical procurement.'
                          : 'Full cloud ERP access with automated GST filing and offline desktop sync.'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900">₹{displayPrice.toLocaleString('en-IN')}</span>
                        {billingCycle === 'ANNUAL' && mrpPrice > annualBase && (
                          <span className="text-xs text-slate-400 line-through">₹{mrpPrice.toLocaleString('en-IN')}</span>
                        )}
                        <span className="text-xs text-slate-500 font-medium">
                          / {billingCycle === 'MONTHLY' ? 'mo' : billingCycle === 'QUARTERLY' ? 'quarter' : billingCycle === 'HALF_YEARLY' ? '6 mos' : 'year'}
                        </span>
                      </div>
                      <div className="text-[10px] text-teal-700 font-semibold mt-0.5">
                        + 18% GST (SAC 998314 Software Services)
                      </div>
                    </div>

                    {/* Features list (Dynamic from Plan Features or defaults) */}
                    <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-700">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Up to <strong>{p.maxDevices || 2}</strong> Authorized Hardware POS Terminals</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Up to <strong>{p.maxUsers || 5}</strong> Pharmacist &amp; Staff User Logins</span>
                      </div>
                      {p.features && Array.isArray(p.features) && p.features.length > 0 ? (
                        p.features.map((feat: string, idx: number) => (
                          <div key={idx} className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>{feat}</span>
                          </div>
                        ))
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Schedule H1 &amp; Narcotics Digital Registers</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>GSTR-1, GSTR-3B Statutory Tax Engine</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>24/7 Priority Support Desk</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="pt-6">
                    <button
                      onClick={() => setSelectedPlanForPurchase(p)}
                      className={`w-full py-3 rounded-2xl font-extrabold text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer ${
                        isCurrent
                          ? 'bg-[#008F91] hover:bg-[#007476] text-white'
                          : 'bg-slate-900 hover:bg-[#008F91] text-white shadow-md'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{isCurrent ? `Renew Current Plan (₹${displayPrice.toLocaleString('en-IN')})` : `Upgrade to ${p.planName || p.name}`}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: VERIFIABLE OFFICIAL LICENSE CERTIFICATE
          ========================================================================= */}
      {activeTab === 'certificate' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Verifiable Cloud Pharmacy ERP License</h3>
              <p className="text-xs text-slate-500 font-medium">
                Official RSA-SHA256 authenticated license issued under the authority of CODESSEVEN &amp; Drugs &amp; Cosmetics Rules.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleCopyKey(effectiveCertificate.licenseKey)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey ? 'Key Copied!' : 'Copy Key'}</span>
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-[#008F91] text-white font-bold text-xs rounded-xl flex items-center gap-2 hover:bg-[#007476] shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official Certificate</span>
              </button>
            </div>
          </div>

          {/* Certificate Container with A4 Frame */}
          <div className="bg-white rounded-3xl p-8 sm:p-12 border-4 border-[#003F46] shadow-xl relative overflow-hidden max-w-4xl mx-auto font-serif">
            {/* Corner Decorative Elements */}
            <div className="absolute top-0 left-0 w-24 h-24 border-t-8 border-l-8 border-[#008F91]" />
            <div className="absolute top-0 right-0 w-24 h-24 border-t-8 border-r-8 border-[#008F91]" />
            <div className="absolute bottom-0 left-0 w-24 h-24 border-b-8 border-l-8 border-[#008F91]" />
            <div className="absolute bottom-0 right-0 w-24 h-24 border-b-8 border-r-8 border-[#008F91]" />

            {/* Inner Watermark */}
            <div className="text-center space-y-6 relative z-10">
              {/* Header */}
              <div className="space-y-2">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#003F46] text-white flex items-center justify-center shadow-lg border-2 border-teal-400">
                  <ShieldCheck className="w-9 h-9 text-teal-300" />
                </div>
                <div className="text-xs font-sans font-bold uppercase tracking-widest text-[#008F91]">
                  CODESSEVEN PLATFORM AUTHORITY • PUNE, MAHARASHTRA
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#003F46] uppercase tracking-wide">
                  Official Software License Certificate
                </h2>
                <p className="text-xs font-sans text-slate-500 italic">
                  Issued under the National Cloud Pharmacy Regulatory Engine Specifications &amp; Drugs &amp; Cosmetics Rules
                </p>
              </div>

              <div className="w-32 h-1 bg-gradient-to-r from-transparent via-[#FF8A00] to-transparent mx-auto" />

              {/* Certificate Statement */}
              <div className="space-y-3 font-sans text-xs sm:text-sm text-slate-700 max-w-2xl mx-auto leading-relaxed">
                <p>This is to certify that the pharmaceutical establishment designated as:</p>
                <div className="p-4 bg-teal-50/70 rounded-2xl border border-teal-200 text-[#003F46]">
                  <div className="text-xl sm:text-2xl font-black tracking-tight">{effectiveCertificate.storeName}</div>
                  <div className="text-xs text-teal-900 font-semibold mt-1">
                    Proprietor / Pharmacist-in-Charge: {effectiveCertificate.ownerName}
                  </div>
                  <div className="text-[11px] text-teal-800 font-medium mt-0.5">
                    Drug License (Form 20B/21B): <strong>{effectiveCertificate.drugLicence20B || 'MH-MZ4-20B-29841'}</strong> / <strong>{effectiveCertificate.drugLicence21B || 'MH-MZ4-21B-29842'}</strong> • GSTIN: <strong>{effectiveCertificate.gstin}</strong>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {storeProfile?.address || 'FC Road, Shivaji Nagar, Pune, Maharashtra 411005'}
                  </div>
                </div>

                <p>
                  has been granted a fully authorized, cryptographically deterministic license to operate 
                  <strong> PHARMA SEVEN Enterprise Cloud ERP &amp; 24h Encrypted Offline Sync Engine</strong>.
                </p>
              </div>

              {/* License Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3 font-sans text-xs text-left p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">License ID</span>
                  <strong className="text-slate-800">{effectiveCertificate.certificateNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Edition</span>
                  <strong className="text-slate-800">{effectiveCertificate.planName}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Valid From</span>
                  <strong className="text-slate-800">{new Date(effectiveCertificate.activationDate).toLocaleDateString()}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Valid Until</span>
                  <strong className="text-emerald-700">{new Date(effectiveCertificate.expiryDate).toLocaleDateString()}</strong>
                </div>
              </div>

              {/* Cryptographic Key & QR */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-[#003F46] rounded-2xl text-white font-sans text-left">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-teal-300">
                      Cryptographic RSA / HMAC-SHA256 Signature
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyKey(effectiveCertificate.licenseKey)}
                      className="px-2 py-0.5 bg-teal-800/80 hover:bg-teal-700 text-teal-200 rounded-md text-[9px] font-bold cursor-pointer transition-colors"
                    >
                      {copiedKey ? '✓ Copied' : 'Copy Key'}
                    </button>
                  </div>
                  <div className="text-base sm:text-lg font-mono font-black text-amber-300 tracking-wider select-all">
                    {effectiveCertificate.licenseKey}
                  </div>
                  <div className="text-[10px] text-teal-200 font-mono truncate max-w-md">
                    SIG: {effectiveCertificate.keySignature}
                  </div>
                </div>

                <div className="shrink-0 text-center bg-white p-2.5 rounded-xl text-slate-900 shadow-md">
                  <QrCode className="w-16 h-16 text-[#003F46] mx-auto" />
                  <span className="text-[8px] font-bold block uppercase text-slate-500 mt-1">Scan to Verify</span>
                </div>
              </div>

              {/* Security Seal & Signatures */}
              <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-4 pt-6 font-sans border-t border-slate-200 text-xs">
                <div className="text-left space-y-1">
                  <div className="font-bold text-slate-800">{effectiveCertificate.storeName}</div>
                  <div className="text-[11px] text-slate-600 font-semibold">{effectiveCertificate.ownerName}</div>
                  <div className="text-[10px] text-slate-400">Pharmacist-in-Charge / Proprietor</div>
                </div>

                {/* Golden Digital Security Seal */}
                <div className="mx-auto flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 via-amber-300 to-amber-500 border-2 border-amber-600 flex items-center justify-center shadow-md p-1">
                    <div className="w-full h-full rounded-full border border-dashed border-amber-700/60 flex flex-col items-center justify-center text-[#003F46]">
                      <BadgeCheck className="w-6 h-6 text-teal-900" />
                      <span className="text-[7px] font-black uppercase tracking-tighter leading-tight mt-0.5">CODESSEVEN SEAL</span>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold text-amber-800 mt-1 uppercase tracking-wider">Official Digital Seal</span>
                </div>

                <div className="text-right space-y-1">
                  <div className="font-bold text-slate-800">{effectiveCertificate.issuer?.authority || 'CODESSEVEN SOFTWARE TECHNOLOGIES'}</div>
                  <div className="text-[11px] text-slate-600 font-semibold">{effectiveCertificate.issuer?.signatory || 'Dr. Kunal Joshi (Head of Regulatory Compliance)'}</div>
                  <div className="text-[10px] text-emerald-600 font-bold">✓ Cryptographically Signed &amp; Sealed</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: CORPORATE SAAS TAX INVOICES (SAC 998314)
          ========================================================================= */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Corporate SaaS Tax Invoices</h3>
              <p className="text-xs text-slate-500">
                Official GST bills with SAC 998314 (Information Technology and Cloud Software Services).
              </p>
            </div>
            <span className="text-xs text-teal-800 font-bold bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
              {displayedInvoices.length} Registered Invoices
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="p-3.5 pl-5">Invoice Number</th>
                  <th className="p-3.5">Invoice Date</th>
                  <th className="p-3.5">Plan / Description</th>
                  <th className="p-3.5">SAC Code</th>
                  <th className="p-3.5">Taxable Value</th>
                  <th className="p-3.5">CGST (9%)</th>
                  <th className="p-3.5">SGST (9%)</th>
                  <th className="p-3.5">Total Amount</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {displayedInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5 pl-5 font-bold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-teal-600" />
                      <span>{inv.invoiceNumber}</span>
                    </td>
                    <td className="p-3.5">{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                    <td className="p-3.5 font-semibold text-teal-900">{inv.planName}</td>
                    <td className="p-3.5 font-mono text-[11px] text-slate-500">{inv.sacCode}</td>
                    <td className="p-3.5 font-mono">₹{Number(inv.baseAmount).toLocaleString('en-IN')}</td>
                    <td className="p-3.5 font-mono">₹{Number(inv.cgst).toLocaleString('en-IN')}</td>
                    <td className="p-3.5 font-mono">₹{Number(inv.sgst).toLocaleString('en-IN')}</td>
                    <td className="p-3.5 font-mono font-bold text-slate-900">₹{Number(inv.totalAmount).toLocaleString('en-IN')}</td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {inv.status || inv.paymentStatus || 'PAID'}
                      </span>
                    </td>
                    <td className="p-3.5 pr-5 text-right flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setActiveInvoiceModal(inv)}
                        className="px-3 py-1 bg-teal-50 hover:bg-[#008F91] text-[#008F91] hover:text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                      >
                        View Invoice
                      </button>
                      <button
                        onClick={() => {
                          setActiveInvoiceModal(inv);
                          setTimeout(() => window.print(), 300);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                        title="Print Invoice"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: PAYMENT GATEWAY SIMULATION (UPI, CARDS, NETBANKING)
          ========================================================================= */}
      {selectedPlanForPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-teal-100 overflow-hidden flex flex-col max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="p-5 bg-gradient-to-r from-[#003F46] to-[#008F91] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-teal-200">
                  Secure SaaS Payment Gateway
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {selectedPlanForPurchase.name || selectedPlanForPurchase.planName}
                </h3>
              </div>
              <button
                onClick={() => {
                  setSelectedPlanForPurchase(null);
                  setPaymentSuccessData(null);
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {!paymentSuccessData ? (
                <>
                  {(() => {
                    const baseAmount = calculatePlanPrice(selectedPlanForPurchase);
                    const cgst = Math.round(baseAmount * 0.09);
                    const sgst = Math.round(baseAmount * 0.09);
                    const totalAmount = baseAmount + cgst + sgst;

                    return (
                      <>
                        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">Selected Billing Cycle:</span>
                            <strong className="text-slate-900 bg-teal-50 text-teal-800 px-2 py-0.5 rounded-md font-mono text-[11px]">{billingCycle}</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">Base SaaS Fee:</span>
                            <strong className="text-slate-900">₹{baseAmount.toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">CGST (9% - SAC 998314):</span>
                            <strong className="text-slate-900">₹{cgst.toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600">SGST (9% - SAC 998314):</span>
                            <strong className="text-slate-900">₹{sgst.toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-sm font-black text-slate-900">
                            <span>Total Payable Amount:</span>
                            <span className="text-emerald-700 text-base">₹{totalAmount.toLocaleString('en-IN')}</span>
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Business GSTIN (Optional - for Input Tax Credit)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 27AABCS9988P1Z5"
                            value={customerGstin}
                            onChange={e => setCustomerGstin(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden uppercase font-mono"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Select Payment Method</label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {(['UPI_QR', 'CARD', 'NETBANKING'] as const).map(mode => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setPaymentMode(mode)}
                                className={`p-2 rounded-xl border text-center font-bold cursor-pointer transition-all ${
                                  paymentMode === mode
                                    ? 'bg-teal-50 border-[#008F91] text-[#008F91]'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                {mode === 'UPI_QR' && 'UPI / QR Code'}
                                {mode === 'CARD' && 'Debit / Credit'}
                                {mode === 'NETBANKING' && 'NetBanking'}
                              </button>
                            ))}
                          </div>
                        </div>

                        {paymentMode === 'UPI_QR' && (
                          <div className="p-3 bg-teal-50/70 rounded-2xl border border-teal-200/80 flex flex-col items-center text-center space-y-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-900">Scan to Pay via UPI</span>
                            <div className="bg-white p-2 rounded-xl shadow-xs border border-teal-100">
                              <UpiQrCode
                                upiId="codesseven@icici"
                                payeeName="CODESSEVEN SOFTWARE TECHNOLOGIES"
                                amount={totalAmount}
                                transactionNote={`PH7-${selectedPlanForPurchase.planCode || 'PLAN'}`}
                                size={130}
                                showCopy={true}
                                showText={true}
                              />
                            </div>
                            <span className="text-[10px] text-teal-800 font-medium">
                              Instant activation upon UPI payment confirmation
                            </span>
                          </div>
                        )}

                        <div className="pt-1">
                          <button
                            onClick={handleExecutePurchase}
                            disabled={isProcessingPayment}
                            className="w-full py-3.5 bg-[#008F91] hover:bg-[#007476] text-white font-extrabold rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm"
                          >
                            <CreditCard className="w-4 h-4" />
                            <span>
                              {isProcessingPayment
                                ? 'Verifying Gateway Transaction...'
                                : `Confirm & Activate Plan (₹${totalAmount.toLocaleString('en-IN')})`}
                            </span>
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </>
              ) : (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <h4 className="text-base font-black text-emerald-950">Subscription &amp; License Activated!</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Invoice <strong>{paymentSuccessData.invoice?.invoiceNumber}</strong> generated under SAC 998314. Your license key <strong>{paymentSuccessData.license?.licenseKey}</strong> is active for {paymentSuccessData.license?.durationDays} days.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedPlanForPurchase(null);
                      setPaymentSuccessData(null);
                      setActiveTab('invoices');
                    }}
                    className="px-6 py-2 bg-[#008F91] text-white font-bold rounded-xl text-xs"
                  >
                    View Invoices
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: A4 SAAS TAX INVOICE (SAC 998314)
          ========================================================================= */}
      {activeInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-400" />
                <span className="font-bold text-sm">Official Corporate Tax Invoice ({activeInvoiceModal.invoiceNumber})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-[#008F91] hover:bg-[#007476] text-white font-bold text-xs rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setActiveInvoiceModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-6 text-xs text-slate-700 font-sans">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#003F46]">
                    {activeInvoiceModal.seller?.companyName || 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.'}
                  </h2>
                  <div className="text-slate-500 mt-1 space-y-0.5">
                    <div>{activeInvoiceModal.seller?.officeAddress}</div>
                    <div>GSTIN: <strong>{activeInvoiceModal.seller?.gstin || '27AACCC8819Q1ZT'}</strong> • CIN: <strong>{activeInvoiceModal.seller?.cin || 'U72900PN2024PTC202688'}</strong></div>
                    <div>Email: {activeInvoiceModal.seller?.supportEmail}</div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                    TAX INVOICE
                  </span>
                  <div className="text-base font-black text-slate-900 mt-2">{activeInvoiceModal.invoiceNumber}</div>
                  <div className="text-slate-500">Date: {new Date(activeInvoiceModal.invoiceDate).toLocaleDateString()}</div>
                </div>
              </div>

              {/* Billed To */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">BILLED TO (CLIENT STORE):</span>
                <div className="font-extrabold text-sm text-slate-900">{activeInvoiceModal.storeName}</div>
                <div className="text-slate-600">Client GSTIN: <strong>{activeInvoiceModal.customerGstin}</strong></div>
                <div className="text-slate-600">Payment Reference: {activeInvoiceModal.paymentReference}</div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="p-3">Description of Software Services</th>
                      <th className="p-3">SAC</th>
                      <th className="p-3 text-right">Taxable Value</th>
                      <th className="p-3 text-right">CGST (9%)</th>
                      <th className="p-3 text-right">SGST (9%)</th>
                      <th className="p-3 text-right">Total (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">
                        {activeInvoiceModal.planName}
                        <div className="text-[10px] font-normal text-slate-500">
                          PHARMA SEVEN Cloud Pharmacy ERP &amp; Encrypted Offline Sync Engine
                        </div>
                      </td>
                      <td className="p-3 font-mono">{activeInvoiceModal.sacCode}</td>
                      <td className="p-3 text-right font-mono">₹{activeInvoiceModal.baseAmount.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono">₹{activeInvoiceModal.cgst.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono">₹{activeInvoiceModal.sgst.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">₹{activeInvoiceModal.totalAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Total & QR */}
              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <div className="flex items-center gap-3">
                  <QrCode className="w-14 h-14 text-slate-800" />
                  <div className="text-[10px] text-slate-500">
                    Digitally signed by CODESSEVEN Tax Gateway.<br />
                    SAC 998314 Information Technology Services.
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="text-slate-500 text-xs">Total Amount Paid:</div>
                  <div className="text-2xl font-black text-emerald-700">
                    ₹{activeInvoiceModal.totalAmount.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">Payment Status: PAID ({activeInvoiceModal.paymentMode})</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
