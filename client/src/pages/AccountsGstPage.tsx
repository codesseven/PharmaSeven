// PHARMA SEVEN - Complete Advanced Accounts & GST Module (All 13 Integrated Sections)
// A Product by CODESSEVEN | Theme: #003F46 Dark Teal, #008F91 Primary Teal

import React, { useEffect, useMemo, useState } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Landmark, FileSpreadsheet, BookOpen, ReceiptText, ArrowLeftRight,
  Wallet, ShieldCheck, AlertTriangle, CheckCircle2, Printer, Download,
  Plus, RefreshCw, Search, Lock, Unlock, RotateCcw, Building2,
  BarChart3, History, Settings, Layers, FileJson, Sparkles, TrendingUp,
  ArrowUpRight, ArrowDownRight, Scale
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { appConfirm } from '../components/common/GlobalDialogHost';
import {
  formatInr,
  exportTableToCsv,
  NewLedgerAccountModal,
  NewVoucherModal,
  NewBankAccountModal,
  GstConfigModal
} from '../components/accounts/AccountsGstModals';
import { AccountsPrintModal } from '../components/accounts/AccountsPrintModal';

export type AccountsSectionId =
  | 'dashboard'
  | 'accounting'
  | 'coa'
  | 'vouchers'
  | 'ledgers'
  | 'banking'
  | 'expenses'
  | 'gst-management'
  | 'gst-reconciliation'
  | 'gst-returns'
  | 'financial-reports'
  | 'audit-trail'
  | 'settings';

export const ACCOUNTS_SECTIONS: { id: AccountsSectionId; label: string; short: string; icon: any }[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Dashboard', icon: BarChart3 },
  { id: 'accounting', label: 'Accounting', short: 'Auto-Entry', icon: ArrowLeftRight },
  { id: 'coa', label: 'Chart of Accounts', short: 'Chart of A/c', icon: Layers },
  { id: 'vouchers', label: 'Vouchers', short: 'Vouchers', icon: ReceiptText },
  { id: 'ledgers', label: 'Ledgers', short: 'Ledgers & Books', icon: BookOpen },
  { id: 'banking', label: 'Banking', short: 'Bank & Recon', icon: Landmark },
  { id: 'expenses', label: 'Expenses', short: 'Expenses', icon: Wallet },
  { id: 'gst-management', label: 'GST Management', short: 'GST Registers', icon: FileSpreadsheet },
  { id: 'gst-reconciliation', label: 'GST Reconciliation', short: 'GSTR-2B Match', icon: AlertTriangle },
  { id: 'gst-returns', label: 'GST Returns', short: 'GSTR-1/3B/9', icon: ShieldCheck },
  { id: 'financial-reports', label: 'Financial Reports', short: 'Reports (TB/BS)', icon: Scale },
  { id: 'audit-trail', label: 'Audit Trail', short: 'Audit Log', icon: History },
  { id: 'settings', label: 'Settings', short: 'FY & Budgets', icon: Settings }
];

export const AccountsGstPage: React.FC<{ initialSection?: AccountsSectionId }> = ({
  initialSection = 'dashboard'
}) => {
  const { activeRole, storeProfile, tenantId } = useAuth();

  // Granular Role Capabilities
  const isAccountantOrOwner = ['Owner', 'Branch Manager', 'Accountant'].includes(activeRole);
  const canReverseOrCloseFy = ['Owner', 'Accountant'].includes(activeRole);
  const isBillingRestricted = activeRole === 'Billing Staff';

  const [section, setSection] = useState<AccountsSectionId>(initialSection);
  const [fyFilter, setFyFilter] = useState('FY 2026-27');
  const [branchFilter, setBranchFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync with Sidebar sub-navigation events
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<AccountsSectionId>;
      if (custom.detail) setSection(custom.detail);
    };
    window.addEventListener('accounts-section-change', handler);
    return () => window.removeEventListener('accounts-section-change', handler);
  }, []);

  // Notify Sidebar of active subsection
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('accounts-active-section-sync', { detail: section }));
  }, [section]);

  // Domain Data States
  const [dashboard, setDashboard] = useState<any>(null);
  const [coa, setCoa] = useState<{ groups: any[]; accounts: any[] }>({ groups: [], accounts: [] });
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [voucherTypeFilter, setVoucherTypeFilter] = useState('ALL');
  const [voucherSearch, setVoucherSearch] = useState('');
  const [expandedVoucherId, setExpandedVoucherId] = useState<string | null>(null);

  const [ledgerMode, setLedgerMode] = useState<'general' | 'cash' | 'bank' | 'daybook' | 'customer' | 'supplier' | 'distributor'>('general');
  const [ledgerAccountId, setLedgerAccountId] = useState('');
  const [ledgerPartyName, setLedgerPartyName] = useState('');
  const [ledgerData, setLedgerData] = useState<any>(null);

  const [banking, setBanking] = useState<any>(null);
  const [bankRefDrafts, setBankRefDrafts] = useState<Record<string, string>>({});

  const [gstData, setGstData] = useState<any>(null);
  const [gstTabView, setGstTabView] = useState<'rates' | 'hsn' | 'sales' | 'purchases'>('rates');
  const [reportsData, setReportsData] = useState<any>(null);
  const [reportTab, setReportTab] = useState<'trial-balance' | 'pnl' | 'balance-sheet' | 'cash-flow' | 'aging'>('trial-balance');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [governance, setGovernance] = useState<any>(null);

  // Expense Quick Form
  const [expCategory, setExpCategory] = useState('Rent / Premises');
  const [expAmount, setExpAmount] = useState('');
  const [expMode, setExpMode] = useState<'CASH' | 'BANK'>('CASH');
  const [expRemarks, setExpRemarks] = useState('');
  const [expSaving, setExpSaving] = useState(false);

  // Cost Centre / Budget Form
  const [ccName, setCcName] = useState('');
  const [ccCode, setCcCode] = useState('');
  const [ccType, setCcType] = useState<'COST_CENTRE' | 'BUDGET'>('COST_CENTRE');
  const [ccAmount, setCcAmount] = useState('');

  // Modals
  const [showCoaModal, setShowCoaModal] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [showGstModal, setShowGstModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (fyFilter) p.set('fy', fyFilter);
    if (branchFilter) p.set('branchId', branchFilter);
    if (fromDate) p.set('from', fromDate);
    if (toDate) p.set('to', toDate);
    return p.toString();
  }, [fyFilter, branchFilter, fromDate, toDate]);

  const loadSectionData = async (silent?: boolean | React.SyntheticEvent) => {
    const isSilent = silent === true;
    if (!isSilent) setLoading(true);
    try {
      const fetchJson = async (url: string) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      };

      if (section === 'dashboard' || section === 'accounting') {
        const [d, v] = await Promise.all([
          fetchJson(`/api/accounts/dashboard?${qs}`),
          fetchJson(`/api/accounts/vouchers?${qs}`)
        ]);
        setDashboard(d);
        setVouchers(v);
      }
      if (section === 'coa' || section === 'vouchers' || section === 'ledgers') {
        const c = await fetchJson('/api/accounts/coa');
        setCoa(c);
      }
      if (section === 'vouchers') {
        const p = new URLSearchParams(qs);
        if (voucherTypeFilter !== 'ALL') p.set('voucherType', voucherTypeFilter);
        if (voucherSearch.trim()) p.set('search', voucherSearch.trim());
        const v = await fetchJson(`/api/accounts/vouchers?${p.toString()}`);
        setVouchers(v);
      }
      if (section === 'ledgers') {
        const p = new URLSearchParams(qs);
        p.set('mode', ledgerMode);
        if (ledgerAccountId) p.set('accountId', ledgerAccountId);
        if (ledgerPartyName) p.set('partyName', ledgerPartyName);
        const l = await fetchJson(`/api/accounts/ledgers?${p.toString()}`);
        setLedgerData(l);
      }
      if (section === 'banking') {
        const b = await fetchJson('/api/accounts/banking');
        setBanking(b);
      }
      if (section === 'expenses') {
        const [v, d] = await Promise.all([
          fetchJson(`/api/accounts/vouchers?voucherType=EXPENSE&${qs}`),
          fetchJson(`/api/accounts/dashboard?${qs}`)
        ]);
        setVouchers(v);
        setDashboard(d);
      }
      if (section === 'gst-management' || section === 'gst-reconciliation' || section === 'gst-returns') {
        const g = await fetchJson(`/api/accounts/gst-dashboard?${qs}`);
        setGstData(g);
      }
      if (section === 'financial-reports') {
        const r = await fetchJson(`/api/accounts/financial-reports?${qs}`);
        setReportsData(r);
      }
      if (section === 'audit-trail') {
        const a = await fetchJson('/api/accounts/audit-trail');
        setAuditLogs(a);
      }
      if (section === 'settings') {
        const [gov, d] = await Promise.all([
          fetchJson('/api/accounts/governance'),
          fetchJson(`/api/accounts/dashboard?${qs}`)
        ]);
        setGovernance(gov);
        setDashboard(d);
      }
    } catch (err) {
      console.error('Failed loading Accounts & GST data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadAccountsMetadata = () => {
    fetch('/api/accounts/dashboard').then((r) => (r.ok ? r.json() : null)).then((d) => d && setDashboard(d)).catch(() => {});
    fetch('/api/accounts/coa').then((r) => (r.ok ? r.json() : null)).then((c) => c && setCoa(c)).catch(() => {});
    fetch('/api/accounts/governance').then((r) => (r.ok ? r.json() : null)).then((g) => g && setGovernance(g)).catch(() => {});
  };

  // Preload governance/coa/dashboard metadata once
  useEffect(() => {
    loadAccountsMetadata();
  }, [tenantId]);

  useEffect(() => {
    loadSectionData();
  }, [section, qs, voucherTypeFilter, ledgerMode, ledgerAccountId, ledgerPartyName, tenantId]);

  useRealtimeRefresh(['accounts', 'invoices', 'purchases', 'pos', 'customers', 'suppliers', 'distributor', 'sync'], () => {
    loadAccountsMetadata();
    void loadSectionData(true);
  });

  // Handlers
  const handleReverseVoucher = async (voucher: any) => {
    if (!canReverseOrCloseFy) {
      alert('ACCESS DENIED: Only Owner or Accountant roles can reverse posted accounting vouchers.');
      return;
    }
    const ok = await appConfirm(
      `Posted voucher ${voucher.voucherNumber} cannot be deleted or silently edited.\n\nThis will post an equal and opposite Contra/Reversal Voucher (${formatInr(voucher.totalDebit)}) to maintain immutable audit compliance. Proceed?`,
      { title: 'Reverse Posted Voucher', confirmLabel: 'Post Reversal Entry', tone: 'warning' }
    );
    if (!ok) return;
    const res = await fetch(`/api/accounts/vouchers/${voucher.id}/reverse`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data?.message || 'Unable to reverse voucher.');
      return;
    }
    alert(`Reversal voucher ${data?.reversal?.voucherNumber || ''} posted successfully.`);
    loadSectionData();
  };

  const handleToggleReconcile = async (tx: any) => {
    if (!isAccountantOrOwner) {
      alert('Only Owner, Branch Manager, or Accountant can reconcile bank statements.');
      return;
    }
    const res = await fetch(`/api/accounts/bank-reconcile/${tx.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isReconciled: !tx.isReconciled,
        bankRefNumber: bankRefDrafts[tx.id] ?? tx.bankRefNumber ?? '',
        reconciledDate: new Date().toISOString().slice(0, 10)
      })
    });
    if (res.ok) loadSectionData();
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expAmount || Number(expAmount) <= 0) return;
    setExpSaving(true);
    try {
      const res = await fetch('/api/accounts/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: expCategory,
          amount: Number(expAmount),
          paymentMode: expMode,
          remarks: expRemarks,
          branchId: branchFilter || undefined
        })
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(d?.message || 'Unable to record expense.');
        return;
      }
      setExpAmount('');
      setExpRemarks('');
      alert(`Expense voucher (${d?.voucherNumber || d?.id || 'POSTED'}) recorded with double-entry ledger impact.`);
      loadSectionData();
    } finally {
      setExpSaving(false);
    }
  };

  const handleGenerateEInvoiceOrEway = async (type: 'E_INVOICE' | 'E_WAY', inv: any) => {
    if (!isAccountantOrOwner) {
      alert('Only Accountant or Owner can generate statutory E-Invoice / E-Way references.');
      return;
    }
    const res = await fetch('/api/accounts/gst-filings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        returnType: type,
        period: inv.invoiceNumber,
        financialYear: fyFilter,
        gstin: gstData?.gstConfigs?.[0]?.gstin || storeProfile?.gstin || 'UNCONFIGURED',
        taxableTotal: inv.taxableAmount,
        taxTotal: (inv.cgst || 0) + (inv.sgst || 0) + (inv.igst || 0),
        itcClaimed: 0,
        netPaid: inv.invoiceTotal,
        payloadJson: inv
      })
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`${type === 'E_INVOICE' ? 'E-Invoice IRN' : 'E-Way Bill'} draft reference generated & saved: ${d?.filing?.arnOrIrn || 'SAVED'}`);
      loadSectionData();
    }
  };

  const handleMarkGstReturnFiled = async (returnType: 'GSTR1' | 'GSTR3B' | 'GSTR9') => {
    if (!canReverseOrCloseFy) {
      alert('Only Owner or Accountant can file statutory GST Returns.');
      return;
    }
    const g1 = gstData?.gstr1Summary || {};
    const g3 = gstData?.gstr3bSummary || {};
    const payload =
      returnType === 'GSTR1'
        ? {
            taxableTotal: g1.totalOutwardTaxable || 0,
            taxTotal: g1.totalOutwardTax || 0,
            itcClaimed: 0,
            netPaid: g1.totalOutwardTax || 0
          }
        : {
            taxableTotal: g3.outwardTaxable || 0,
            taxTotal: g3.outwardTotalTax || 0,
            itcClaimed: g3.totalEligibleItc || 0,
            netPaid: g3.netTaxPayable || 0
          };

    const res = await fetch('/api/accounts/gst-filings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        returnType,
        period: new Date().toISOString().slice(0, 7),
        financialYear: fyFilter,
        gstin: gstData?.gstConfigs?.[0]?.gstin || storeProfile?.gstin || 'UNCONFIGURED',
        ...payload,
        payloadJson: { g1, g3 }
      })
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`${returnType} return archived in immutable Filing History (ARN: ${d?.filing?.arnOrIrn}).`);
      loadSectionData();
    }
  };

  const handleDownloadGstJson = (kind: 'GSTR1' | 'GSTR3B') => {
    const doc = {
      gstin: gstData?.gstConfigs?.[0]?.gstin || storeProfile?.gstin || 'UNCONFIGURED',
      fp: new Date().toISOString().slice(0, 7),
      financialYear: fyFilter,
      generatedAt: new Date().toISOString(),
      ...(kind === 'GSTR1'
        ? {
            summary: gstData?.gstr1Summary,
            b2b: (gstData?.salesRegister || []).filter((s: any) => s.classification === 'B2B'),
            b2cs: (gstData?.salesRegister || []).filter((s: any) => s.classification !== 'B2B'),
            hsn: gstData?.hsnSummary || [],
            cdnr: gstData?.creditNotes || []
          }
        : {
            sup_details: gstData?.gstr3bSummary,
            itc_elg: { eligible: gstData?.gstr3bSummary?.totalEligibleItc || 0, ineligible: gstData?.gstr3bSummary?.totalIneligibleItc || 0 }
          })
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind}_${fyFilter.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleToggleFy = async (fy: any) => {
    if (!canReverseOrCloseFy) {
      alert('Only Owner or Accountant can close or reopen Financial Years.');
      return;
    }
    const next = fy.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    const ok = await appConfirm(
      next === 'CLOSED'
        ? `Close Financial Year ${fy.fyCode}? Once closed, backdated vouchers cannot be posted into this period.`
        : `Reopen Financial Year ${fy.fyCode} for audit adjustments?`,
      { title: `${next === 'CLOSED' ? 'Lock' : 'Unlock'} Financial Year`, tone: 'warning' }
    );
    if (!ok) return;
    const res = await fetch(`/api/accounts/financial-years/${fy.id}/toggle-close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next })
    });
    if (res.ok) loadSectionData();
  };

  const handleCreateCostCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ccName.trim()) return;
    const res = await fetch('/api/accounts/cost-centres', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: ccName.trim(),
        code: ccCode.trim() || undefined,
        recordType: ccType,
        allocatedAmt: Number(ccAmount) || 0,
        financialYear: fyFilter,
        branchId: branchFilter || undefined
      })
    });
    if (res.ok) {
      setCcName('');
      setCcCode('');
      setCcAmount('');
      loadSectionData();
    }
  };

  const coaGrouped = useMemo(() => {
    const groups = new Map<string, { group: any; items: any[]; subtotal: number }>();
    for (const g of coa.groups) {
      groups.set(g.id, { group: g, items: [], subtotal: 0 });
    }
    for (const acc of coa.accounts) {
      const bucket = groups.get(acc.groupId);
      if (bucket) {
        bucket.items.push(acc);
        bucket.subtotal += Number(acc.currentBalance || 0);
      }
    }
    return Array.from(groups.values()).filter((g) => g.items.length > 0 || !g.group.isSystem);
  }, [coa]);

  return (
    <div className="space-y-4 pb-10 print:p-0">
      {/* TOP HEADER BANNER */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 print:border-none print:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#003F46] text-white tracking-wide">
                ACCOUNTS &amp; GST ERP
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-[#008F91] border border-teal-200">
                {dashboard?.businessType || (storeProfile as any)?.businessType || localStorage.getItem('tenant_business_type') || 'All Modules'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                Double-Entry Active • Role: {activeRole}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#003F46] mt-1.5 tracking-tight">
              Advanced Accounts, Double-Entry Ledger &amp; Indian GST Compliance
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time general ledger synced with POS Billing, B2B Wholesale, Purchases, Returns &amp; Bank Reconciliation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isAccountantOrOwner && (
              <button
                onClick={() => setShowVoucherModal(true)}
                className="px-3.5 py-2 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Voucher</span>
              </button>
            )}
            <button
              onClick={() => setShowPrintModal(true)}
              className="px-3 py-2 bg-[#003F46] hover:bg-[#00555e] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              onClick={loadSectionData}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* GLOBAL FILTER BAR */}
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 text-xs print:hidden">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Financial Year</label>
            <select
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-700"
            >
              {(governance?.financialYears?.length ? governance.financialYears : [{ fyCode: 'FY 2026-27' }, { fyCode: 'FY 2025-26' }]).map((fy: any) => (
                <option key={fy.fyCode} value={fy.fyCode}>
                  {fy.fyCode} {fy.status === 'CLOSED' ? '(Locked)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Branch / Store Unit</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-700"
            >
              <option value="">All Branches Consolidated</option>
              {(dashboard?.branches || []).map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-1 flex items-end">
            <button
              onClick={() => {
                setFromDate('');
                setToDate('');
                setBranchFilter('');
              }}
              className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 font-semibold cursor-pointer"
            >
              Reset Date Range
            </button>
          </div>
        </div>

        {/* 13-SECTION NAVIGATION PILLS */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden">
          {ACCOUNTS_SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#003F46] text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-teal-50 text-slate-600 hover:text-[#008F91] border border-slate-200/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isBillingRestricted && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-800 flex items-center gap-2 font-medium">
          <Lock className="w-4 h-4 shrink-0 text-amber-600" />
          <span>Billing Operator Mode: You have view access to Cash/Day books &amp; Expense Counter entries. Journal posting, Voucher reversal, GST filing, and FY locking require Accountant or Owner role.</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. DASHBOARD */}
      {/* ================================================================= */}
      {section === 'dashboard' && dashboard && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Sales (Retail + B2B)', val: dashboard.kpis.totalSales, sub: `Retail: ${formatInr(dashboard.kpis.retailSales)} | B2B: ${formatInr(dashboard.kpis.b2bSales)}`, tone: 'text-[#003F46]' },
              { label: 'Total Purchases (GRN)', val: dashboard.kpis.totalPurchases, sub: `Closing Stock: ${formatInr(dashboard.kpis.closingStock)}`, tone: 'text-slate-800' },
              { label: 'Gross Profit', val: dashboard.kpis.grossProfit, sub: 'Sales - Net Purchase Cost', tone: 'text-emerald-700' },
              { label: 'Net Profit / (Loss)', val: dashboard.kpis.netProfit, sub: `Operating Exp: ${formatInr(dashboard.kpis.totalExpenses)}`, tone: dashboard.kpis.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600' },
              { label: 'Cash in Hand', val: dashboard.kpis.cashInHand, sub: 'Ledger A/c 1001', tone: 'text-teal-700' },
              { label: 'Bank Balance', val: dashboard.kpis.bankBalance, sub: 'All Linked Bank Accounts', tone: 'text-teal-700' },
              { label: 'Accounts Receivable', val: dashboard.kpis.receivables, sub: 'Customers + B2B Chemists', tone: 'text-indigo-700' },
              { label: 'Accounts Payable', val: dashboard.kpis.payables, sub: 'Distributor & Supplier Dues', tone: 'text-amber-700' },
              { label: 'GST Output Liability', val: dashboard.kpis.gstOutput, sub: 'CGST + SGST + IGST Collected', tone: 'text-rose-700' },
              { label: 'GST Input Credit (ITC)', val: dashboard.kpis.gstInput, sub: 'Eligible Inward Tax Credit', tone: 'text-emerald-700' },
              { label: 'Net GST Payable', val: dashboard.kpis.netGstLiability, sub: 'Output - Eligible ITC', tone: 'text-[#003F46]' },
              { label: 'Operating Expenses', val: dashboard.kpis.totalExpenses, sub: 'Rent, Payroll & Utilities', tone: 'text-slate-700' }
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
                <p className={`text-xl font-extrabold mt-1 ${card.tone}`}>{formatInr(card.val)}</p>
                <p className="text-[11px] text-slate-500 mt-1 truncate">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-bold text-sm text-[#003F46]">Monthly Revenue vs Purchases vs Expenses</h3>
                  <p className="text-xs text-slate-500">Live aggregated accounting stream ({fyFilter})</p>
                </div>
              </div>
              <div className="h-64 w-full">
                {dashboard.monthlyTrend?.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.monthlyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: any) => formatInr(v)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="sales" name="Sales" fill="#008F91" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="purchases" name="Purchases" fill="#003F46" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No monthly accounting movements in the selected period yet.
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm text-[#003F46]">Outstanding Receivables &amp; Payables</h3>
                <button
                  onClick={() => setSection('financial-reports')}
                  className="text-[11px] font-bold text-[#008F91] hover:underline cursor-pointer"
                >
                  Full Aging →
                </button>
              </div>
              <div className="space-y-2 overflow-y-auto max-h-60 pr-1">
                {dashboard.outstandingParties?.length > 0 ? (
                  dashboard.outstandingParties.map((p: any) => (
                    <div key={`${p.partyType}-${p.id}`} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="truncate pr-2">
                        <p className="font-bold text-slate-800 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {p.partyType === 'SUPPLIER' ? 'Payable to Supplier' : `Receivable (${p.partyType})`}
                        </p>
                      </div>
                      <span className={`font-extrabold shrink-0 ${p.partyType === 'SUPPLIER' ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {formatInr(p.balance)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 py-8 text-center">Zero pending customer/supplier balances.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. ACCOUNTING (AUTO INTEGRATION STATUS + RECENT LEDGER STREAM) */}
      {/* ================================================================= */}
      {section === 'accounting' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { title: 'POS & Sales Invoices', rule: 'Dr Cash/Bank/Receivable → Cr Sales + Output CGST/SGST/IGST', status: 'Live Auto-Posting' },
              { title: 'Purchases & GRN', rule: 'Dr Inventory/Purchase + Input ITC → Cr Supplier/Bank', status: 'Live Auto-Posting' },
              { title: 'B2B Wholesale Orders', rule: 'Dr Retailer Receivable → Cr B2B Sales + Output GST', status: 'Live Auto-Posting' },
              { title: 'Returns & Settlements', rule: 'Dr Sales Return + GST Adj → Cr Cash/Customer Ledger', status: 'Live Auto-Posting' }
            ].map((item) => (
              <div key={item.title} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#003F46]">{item.title}</span>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-full border border-emerald-200">
                    {item.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-2 leading-relaxed font-medium">{item.rule}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#003F46]">Recent Integrated ERP Double-Entry Postings</h3>
              <button
                onClick={() => setSection('vouchers')}
                className="text-xs font-bold text-[#008F91] hover:underline cursor-pointer"
              >
                Inspect All Vouchers ({vouchers.length}) →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Voucher #</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Narration &amp; ERP Source</th>
                    <th className="px-4 py-2.5 text-right">Debit Total</th>
                    <th className="px-4 py-2.5 text-right">Credit Total</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vouchers.slice(0, 20).map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{v.voucherNumber}</td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 text-[#008F91] font-bold text-[10px]">{v.voucherType}</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 max-w-md truncate">{v.narration}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{formatInr(v.totalDebit)}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{formatInr(v.totalCredit)}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${v.status === 'REVERSED' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {v.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. CHART OF ACCOUNTS */}
      {/* ================================================================= */}
      {section === 'coa' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">Enterprise Chart of Accounts (Groups &amp; Ledger Heads)</h3>
              <p className="text-xs text-slate-500">Live balances aggregated from posted ledger lines &amp; opening balances.</p>
            </div>
            {isAccountantOrOwner && (
              <button
                onClick={() => setShowCoaModal(true)}
                className="px-3.5 py-2 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Ledger Head</span>
              </button>
            )}
          </div>

          <div className="p-4 space-y-4">
            {coaGrouped.map(({ group, items, subtotal }) => (
              <div key={group.id} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 flex items-center justify-between border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">{group.code}</span>
                    <span className="font-extrabold text-xs text-[#003F46]">{group.name}</span>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white border border-slate-200 text-slate-600">
                      {group.nature}
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-[#008F91]">Group Total: {formatInr(subtotal)}</span>
                </div>
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {items.map((acc) => (
                        <tr key={acc.id} className="hover:bg-teal-50/30">
                          <td className="px-4 py-2 font-mono text-slate-500 w-24">{acc.code}</td>
                          <td className="px-4 py-2 font-bold text-slate-800">{acc.name}</td>
                          <td className="px-4 py-2 text-slate-500 w-32">{acc.subCategory || 'GENERAL'}</td>
                          <td className="px-4 py-2 text-right font-mono text-slate-500 w-32">Dr: {formatInr(acc.totalDebit)}</td>
                          <td className="px-4 py-2 text-right font-mono text-slate-500 w-32">Cr: {formatInr(acc.totalCredit)}</td>
                          <td className="px-4 py-2 text-right font-extrabold text-[#003F46] w-36">
                            {formatInr(acc.currentBalance)} <span className="text-[10px] text-slate-400">{acc.balanceType}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4. VOUCHERS (JOURNAL / PAYMENT / RECEIPT / CONTRA / DN / CN + REVERSAL) */}
      {/* ================================================================= */}
      {section === 'vouchers' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={voucherTypeFilter}
                onChange={(e) => setVoucherTypeFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Voucher Types</option>
                <option value="SALES">Sales Vouchers</option>
                <option value="PURCHASE">Purchase Vouchers</option>
                <option value="RECEIPT">Receipt Vouchers</option>
                <option value="PAYMENT">Payment Vouchers</option>
                <option value="CONTRA">Contra Vouchers</option>
                <option value="JOURNAL">Journal Vouchers</option>
                <option value="CREDIT_NOTE">Credit Notes</option>
                <option value="DEBIT_NOTE">Debit Notes</option>
                <option value="EXPENSE">Expense Vouchers</option>
                <option value="SALES_RETURN">Sales Returns</option>
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={voucherSearch}
                  onChange={(e) => setVoucherSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadSectionData()}
                  placeholder="Search voucher # or narration..."
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs w-56"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  exportTableToCsv(
                    `Vouchers_${fyFilter}.csv`,
                    ['Date', 'Voucher #', 'Type', 'Narration', 'Debit', 'Credit', 'Status'],
                    vouchers.map((v) => [new Date(v.voucherDate).toISOString().slice(0, 10), v.voucherNumber, v.voucherType, v.narration, v.totalDebit, v.totalCredit, v.status])
                  )
                }
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              {isAccountantOrOwner && (
                <button
                  onClick={() => setShowVoucherModal(true)}
                  className="px-3.5 py-1.5 bg-[#008F91] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post Voucher</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Voucher #</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Narration</th>
                  <th className="px-4 py-2.5 text-right">Debit</th>
                  <th className="px-4 py-2.5 text-right">Credit</th>
                  <th className="px-4 py-2.5 text-center">Status</th>
                  <th className="px-4 py-2.5 text-right">Audit Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vouchers.map((v) => (
                  <React.Fragment key={v.id}>
                    <tr
                      onClick={() => setExpandedVoucherId(expandedVoucherId === v.id ? null : v.id)}
                      className="hover:bg-teal-50/40 cursor-pointer"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{v.voucherNumber}</td>
                      <td className="px-4 py-2.5 font-bold text-[#008F91]">{v.voucherType}</td>
                      <td className="px-4 py-2.5 text-slate-700 max-w-sm truncate">{v.narration}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{formatInr(v.totalDebit)}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{formatInr(v.totalCredit)}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${v.status === 'REVERSED' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {v.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        {v.status === 'POSTED' && canReverseOrCloseFy ? (
                          <button
                            onClick={() => handleReverseVoucher(v)}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reverse</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Immutable</span>
                        )}
                      </td>
                    </tr>
                    {expandedVoucherId === v.id && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={8} className="px-6 py-3">
                          <div className="bg-white rounded-xl border border-slate-200 p-3 overflow-x-auto">
                            <p className="text-[11px] font-bold text-slate-500 uppercase mb-2">
                              Double-Entry Ledger Breakdown {v.costCentre ? `• Cost Centre: ${v.costCentre}` : ''} {v.tdsAmount > 0 ? `• TDS ${v.tdsSection || ''}: ${formatInr(v.tdsAmount)}` : ''}
                            </p>
                            <div className="min-w-[540px]">
                            <div className="grid grid-cols-12 text-[11px] font-bold text-slate-400 pb-1 border-b border-slate-100">
                              <div className="col-span-2">Code</div>
                              <div className="col-span-4">Ledger Head</div>
                              <div className="col-span-2">Party</div>
                              <div className="col-span-2 text-right">Debit (₹)</div>
                              <div className="col-span-2 text-right">Credit (₹)</div>
                            </div>
                            {v.entries?.map((e: any) => (
                              <div key={e.id} className="grid grid-cols-12 text-xs py-1.5 border-b border-slate-50 last:border-0">
                                <div className="col-span-2 font-mono text-slate-500">{e.accountCode}</div>
                                <div className="col-span-4 font-bold text-slate-700">{e.accountName}</div>
                                <div className="col-span-2 text-slate-500 truncate">{e.partyName || '—'}</div>
                                <div className="col-span-2 text-right font-mono font-bold text-emerald-700">
                                  {e.debitAmount > 0 ? formatInr(e.debitAmount) : '—'}
                                </div>
                                <div className="col-span-2 text-right font-mono font-bold text-rose-700">
                                  {e.creditAmount > 0 ? formatInr(e.creditAmount) : '—'}
                                </div>
                              </div>
                            ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 5. LEDGERS (GENERAL / CASH / BANK / DAY BOOK / CUSTOMER / SUPPLIER / DISTRIBUTOR) */}
      {/* ================================================================= */}
      {section === 'ledgers' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'general', label: 'General Ledger' },
                  { id: 'cash', label: 'Cash Book' },
                  { id: 'bank', label: 'Bank Book' },
                  { id: 'daybook', label: 'Day Book' },
                  { id: 'customer', label: 'Customer Ledger' },
                  { id: 'supplier', label: 'Supplier Ledger' },
                  { id: 'distributor', label: 'Distributor / B2B Ledger' }
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setLedgerMode(m.id as any);
                      setLedgerPartyName('');
                      setLedgerAccountId('');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      ledgerMode === m.id ? 'bg-[#008F91] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  exportTableToCsv(
                    `Ledger_${ledgerMode}_${fyFilter}.csv`,
                    ['Date', 'Voucher #', 'Account', 'Party', 'Narration', 'Debit', 'Credit', 'Balance'],
                    (ledgerData?.entries || []).map((e: any) => [
                      new Date(e.date).toISOString().slice(0, 10),
                      e.voucherNumber,
                      e.accountName,
                      e.partyName,
                      e.narration,
                      e.debit,
                      e.credit,
                      `${e.runningBalance} ${e.balanceType}`
                    ])
                  )
                }
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Ledger CSV</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {ledgerMode === 'general' && (
                <select
                  value={ledgerAccountId}
                  onChange={(e) => setLedgerAccountId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                >
                  <option value="">All Ledger Heads</option>
                  {coa.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </select>
              )}
              {(ledgerMode === 'customer' || ledgerMode === 'supplier' || ledgerMode === 'distributor') && (
                <select
                  value={ledgerPartyName}
                  onChange={(e) => setLedgerPartyName(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                >
                  <option value="">All Parties</option>
                  {(ledgerMode === 'customer'
                    ? ledgerData?.parties?.customers
                    : ledgerMode === 'supplier'
                    ? ledgerData?.parties?.suppliers
                    : ledgerData?.parties?.distributors || []
                  )?.map((p: any) => (
                    <option key={p.id} value={p.name}>
                      {p.name} (Bal: {formatInr(p.balance)})
                    </option>
                  ))}
                </select>
              )}
              <div className="ml-auto flex items-center gap-4 font-bold">
                <span className="text-emerald-700">Total Dr: {formatInr(ledgerData?.totalDebit)}</span>
                <span className="text-rose-700">Total Cr: {formatInr(ledgerData?.totalCredit)}</span>
                <span className="text-[#003F46] bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
                  Closing: {formatInr(ledgerData?.closingBalance)} {ledgerData?.closingType || 'DR'}
                </span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Voucher #</th>
                  <th className="px-4 py-2.5">Account Head</th>
                  <th className="px-4 py-2.5">Party / Reference</th>
                  <th className="px-4 py-2.5">Narration</th>
                  <th className="px-4 py-2.5 text-right">Debit (₹)</th>
                  <th className="px-4 py-2.5 text-right">Credit (₹)</th>
                  <th className="px-4 py-2.5 text-right">Running Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ledgerData?.entries || []).map((e: any) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{new Date(e.date).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{e.voucherNumber}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">{e.accountName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{e.partyName}</td>
                    <td className="px-4 py-2.5 text-slate-500 max-w-xs truncate">{e.narration}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">{e.debit > 0 ? formatInr(e.debit) : '—'}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700">{e.credit > 0 ? formatInr(e.credit) : '—'}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-extrabold text-[#003F46]">
                      {formatInr(e.runningBalance)} <span className="text-[10px] text-slate-400">{e.balanceType}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 6. BANKING & RECONCILIATION */}
      {/* ================================================================= */}
      {section === 'banking' && banking && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Cash in Hand (Counter)</p>
              <p className="text-xl font-extrabold text-[#003F46] mt-1">{formatInr(banking.cashInHand)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Book Bank Balance</p>
              <p className="text-xl font-extrabold text-[#008F91] mt-1">{formatInr(banking.totalBankBalance)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Reconciled Bank Balance</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">{formatInr(banking.reconciledBalance)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Unreconciled Entries</p>
              <p className="text-xl font-extrabold text-amber-600 mt-1">{banking.unreconciledCount}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-[#003F46]">Linked Business Bank Accounts</h3>
              {isAccountantOrOwner && (
                <button
                  onClick={() => setShowBankModal(true)}
                  className="px-3.5 py-1.5 bg-[#008F91] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Bank Account</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {banking.bankAccounts?.map((b: any) => (
                <div key={b.id} className="p-4 rounded-xl bg-gradient-to-br from-[#003F46] to-[#005963] text-white shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-200">{b.bankName} • {b.accountType}</span>
                    {b.isPrimary && <span className="px-2 py-0.5 text-[10px] bg-white/15 rounded-full font-bold">PRIMARY</span>}
                  </div>
                  <p className="text-sm font-extrabold mt-1">{b.accountName}</p>
                  <p className="font-mono text-xs text-teal-100 mt-1">A/c: {b.accountNumber} • IFSC: {b.ifscCode}</p>
                  <p className="text-lg font-extrabold text-white mt-3">{formatInr(b.currentBalance)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h3 className="font-bold text-sm text-[#003F46]">Bank Statement Reconciliation Register</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Voucher #</th>
                    <th className="px-4 py-2.5">Party / Details</th>
                    <th className="px-4 py-2.5 text-right">Deposit (Dr)</th>
                    <th className="px-4 py-2.5 text-right">Withdrawal (Cr)</th>
                    <th className="px-4 py-2.5">Bank Ref / UTR</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {banking.transactions?.map((t: any) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 whitespace-nowrap">{new Date(t.date).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{t.voucherNumber}</td>
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-slate-700">{t.partyName}</p>
                        <p className="text-[11px] text-slate-400 truncate max-w-xs">{t.narration}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">{t.debit > 0 ? formatInr(t.debit) : '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700">{t.credit > 0 ? formatInr(t.credit) : '—'}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={bankRefDrafts[t.id] ?? t.bankRefNumber ?? ''}
                          onChange={(e) => setBankRefDrafts({ ...bankRefDrafts, [t.id]: e.target.value })}
                          placeholder="UTR / Cheque #"
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] w-32"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <button
                          onClick={() => handleToggleReconcile(t)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            t.isReconciled
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {t.isReconciled ? 'Reconciled ✓' : 'Mark Reconciled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 7. EXPENSES */}
      {/* ================================================================= */}
      {section === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={handleRecordExpense} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs h-fit">
            <h3 className="font-bold text-sm text-[#003F46]">Record Operating Expense Voucher</h3>
            <p className="text-[11px] text-slate-500">Automatically creates balanced Expense (Dr) &amp; Cash/Bank (Cr) voucher.</p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Expense Ledger Head *</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
              >
                <option value="Rent / Premises">Rent &amp; Premises Lease</option>
                <option value="Staff Payroll & Salaries">Staff Payroll &amp; Salaries</option>
                <option value="Electricity & Utility">Electricity &amp; Cold-Chain Power</option>
                <option value="Logistics / Courier">Courier &amp; Delivery Expenses</option>
                <option value="Software & Licensing">Software &amp; License Renewal</option>
                <option value="Other Operating Expense">General Counter / Misc Expense</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Paid From</label>
                <select
                  value={expMode}
                  onChange={(e) => setExpMode(e.target.value as 'CASH' | 'BANK')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="CASH">Cash Drawer (1001)</option>
                  <option value="BANK">Bank Account (1002)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Narration / Bill Reference</label>
              <input
                type="text"
                value={expRemarks}
                onChange={(e) => setExpRemarks(e.target.value)}
                placeholder="e.g. Monthly shop electricity bill"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={expSaving}
              className="w-full py-2.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl font-bold cursor-pointer"
            >
              {expSaving ? 'Posting Voucher...' : 'Record Expense & Post Ledger'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#003F46]">Expense Ledger Register</h3>
              <span className="text-xs font-extrabold text-amber-700">
                Total Expenses: {formatInr(dashboard?.kpis?.totalExpenses)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Voucher #</th>
                    <th className="px-4 py-2.5">Expense Narration</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 whitespace-nowrap">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{v.voucherNumber}</td>
                      <td className="px-4 py-2.5 text-slate-700">{v.narration}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-rose-700">{formatInr(v.totalDebit)}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold">{v.status}</span>
                      </td>
                    </tr>
                  ))}
                  {vouchers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No operating expenses posted in this filter window.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 8. GST MANAGEMENT (MULTI-GSTIN, SLAB RATES, HSN, B2B/B2C SALES & ITC PURCHASE) */}
      {/* ================================================================= */}
      {section === 'gst-management' && gstData && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">Configured Business GSTIN Registrations</h3>
              <div className="flex flex-wrap gap-2 mt-2">
                {gstData.gstConfigs?.map((c: any) => (
                  <div key={c.id} className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-xs">
                    <span className="font-mono font-extrabold text-[#003F46]">{c.gstin}</span>
                    <span className="text-slate-600 ml-2">({c.registrationType} • {c.stateName})</span>
                    {c.eInvoiceEnabled && <span className="ml-2 px-1.5 py-0.5 bg-[#008F91] text-white rounded text-[10px] font-bold">E-Invoice</span>}
                  </div>
                ))}
                {(!gstData.gstConfigs || gstData.gstConfigs.length === 0) && (
                  <span className="text-xs text-slate-500">Store GSTIN from profile: {storeProfile?.gstin || 'Not Configured'}</span>
                )}
              </div>
            </div>
            {isAccountantOrOwner && (
              <button
                onClick={() => setShowGstModal(true)}
                className="px-3.5 py-2 bg-[#008F91] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add / Configure GSTIN</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
              {[
                { id: 'rates', label: 'Variable GST Rate Slabs (0%/5%/12%/18%/28%)' },
                { id: 'hsn', label: `HSN/SAC Summary (${gstData.hsnSummary?.length || 0})` },
                { id: 'sales', label: `Sales Register B2B/B2C (${gstData.salesRegister?.length || 0})` },
                { id: 'purchases', label: `Purchase ITC Register (${gstData.purchaseRegister?.length || 0})` }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setGstTabView(t.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    gstTabView === t.id ? 'bg-[#003F46] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {gstTabView === 'rates' && (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">GST Slab %</th>
                      <th className="px-4 py-2.5 text-right">Taxable Value</th>
                      <th className="px-4 py-2.5 text-right">CGST</th>
                      <th className="px-4 py-2.5 text-right">SGST</th>
                      <th className="px-4 py-2.5 text-right">IGST</th>
                      <th className="px-4 py-2.5 text-right">Total Output Tax</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstData.rateWiseBreakdown?.map((s: any) => (
                      <tr key={s.rate} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-extrabold text-[#003F46]">{s.rate}% GST Slab</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(s.taxable)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(s.cgst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(s.sgst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(s.igst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-[#008F91]">{formatInr(s.totalTax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {gstTabView === 'hsn' && (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">HSN Code</th>
                      <th className="px-4 py-2.5">Medicament Description</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                      <th className="px-4 py-2.5 text-right">Taxable Value</th>
                      <th className="px-4 py-2.5 text-right">CGST</th>
                      <th className="px-4 py-2.5 text-right">SGST</th>
                      <th className="px-4 py-2.5 text-right">IGST</th>
                      <th className="px-4 py-2.5 text-right">Total Tax</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstData.hsnSummary?.map((h: any) => (
                      <tr key={h.hsn} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{h.hsn}</td>
                        <td className="px-4 py-2.5 text-slate-700">{h.description}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{h.gstRate}%</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(h.taxableVal)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(h.cgst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(h.sgst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(h.igst)}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-[#008F91]">{formatInr(h.totalTax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {gstTabView === 'sales' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Invoice #</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Party &amp; GSTIN</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5 text-right">Taxable</th>
                      <th className="px-4 py-2.5 text-right">GST</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5 text-right">IRN / E-Way</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstData.salesRegister?.map((s: any) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{s.invoiceNumber}</td>
                        <td className="px-4 py-2.5">{s.date}</td>
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-slate-800">{s.partyName}</p>
                          <p className="font-mono text-[10px] text-slate-400">{s.partyGstin} • {s.placeOfSupply}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.classification === 'B2B' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                            {s.classification}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(s.taxableAmount)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr((s.cgst || 0) + (s.sgst || 0) + (s.igst || 0))}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{formatInr(s.invoiceTotal)}</td>
                        <td className="px-4 py-2.5 text-right space-x-1">
                          {s.classification === 'B2B' && (
                            <button
                              onClick={() => handleGenerateEInvoiceOrEway('E_INVOICE', s)}
                              className="px-2 py-1 bg-teal-50 text-[#008F91] rounded text-[10px] font-bold cursor-pointer"
                            >
                              IRN Draft
                            </button>
                          )}
                          {s.invoiceTotal >= 50000 && (
                            <button
                              onClick={() => handleGenerateEInvoiceOrEway('E_WAY', s)}
                              className="px-2 py-1 bg-amber-50 text-amber-700 rounded text-[10px] font-bold cursor-pointer"
                            >
                              E-Way
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {gstTabView === 'purchases' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">GRN / Supplier Inv #</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Supplier &amp; GSTIN</th>
                      <th className="px-4 py-2.5">ITC Eligibility</th>
                      <th className="px-4 py-2.5 text-right">Taxable</th>
                      <th className="px-4 py-2.5 text-right">Input Tax</th>
                      <th className="px-4 py-2.5 text-right">Bill Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstData.purchaseRegister?.map((p: any) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{p.grnNumber} / {p.invoiceNumber}</td>
                        <td className="px-4 py-2.5">{p.date}</td>
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-slate-800">{p.supplierName}</p>
                          <p className="font-mono text-[10px] text-slate-400">{p.supplierGstin}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.itcStatus === 'ELIGIBLE_2B_MATCHED' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {p.itcStatus}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatInr(p.taxableAmount)}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">{formatInr((p.cgst || 0) + (p.sgst || 0) + (p.igst || 0))}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{formatInr(p.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 9. GST RECONCILIATION (GSTR-2B MATCH, DUPLICATES, MISMATCHES, CDNR) */}
      {/* ================================================================= */}
      {section === 'gst-reconciliation' && gstData && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">2B Eligible Matched Invoices</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">{gstData.reconciliation?.matchedCount || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Eligible ITC: {formatInr(gstData.gstr3bSummary?.totalEligibleItc)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Ineligible / Unregistered Review</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">{gstData.reconciliation?.reviewCount || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Blocked ITC: {formatInr(gstData.gstr3bSummary?.totalIneligibleItc)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase text-slate-400">Anomalies &amp; Duplicate Alerts</p>
              <p className="text-2xl font-extrabold text-rose-600 mt-1">{gstData.reconciliation?.anomalies?.length || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Real-time duplicate &amp; GSTIN scanner</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-sm text-[#003F46] mb-3">Detected GST Mismatches &amp; Duplicate Invoice Alerts</h3>
            {gstData.reconciliation?.anomalies?.length > 0 ? (
              <div className="space-y-2">
                {gstData.reconciliation.anomalies.map((a: any, i: number) => (
                  <div key={i} className={`p-3 rounded-xl border text-xs flex items-start gap-3 ${a.severity === 'HIGH' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">{a.type} — Ref: {a.reference}</p>
                      <p className="mt-0.5">{a.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 font-bold">
                <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-600" />
                Zero GST duplicates or tax mismatches detected in selected financial period!
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-[#003F46]">Credit Notes / Sales Returns (CDNR) Impact</h3>
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Credit Note #</th>
                    <th className="px-4 py-2.5">Original Invoice</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Mode</th>
                    <th className="px-4 py-2.5 text-right">Refund &amp; Tax Adj</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gstData.creditNotes?.map((c: any) => (
                    <tr key={c.returnNumber} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{c.returnNumber}</td>
                      <td className="px-4 py-2.5 font-mono">{c.originalInvoice}</td>
                      <td className="px-4 py-2.5">{c.date}</td>
                      <td className="px-4 py-2.5 font-semibold">{c.customerName}</td>
                      <td className="px-4 py-2.5">{c.refundMode}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700">{formatInr(c.refundAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 10. GST RETURNS (GSTR-1 / GSTR-3B / GSTR-9 + JSON / EXCEL EXPORT + FILING HISTORY) */}
      {/* ================================================================= */}
      {section === 'gst-returns' && gstData && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-[#003F46]">GSTR-1 Outward Supplies Summary</h3>
                  <p className="text-xs text-slate-500">B2B ({gstData.gstr1Summary?.b2bCount} inv) &amp; B2CS ({gstData.gstr1Summary?.b2csCount} inv)</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleDownloadGstJson('GSTR1')}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  {canReverseOrCloseFy && (
                    <button
                      onClick={() => handleMarkGstReturnFiled('GSTR1')}
                      className="px-3 py-1.5 bg-[#008F91] text-white rounded-xl text-[11px] font-bold cursor-pointer"
                    >
                      Mark Filed
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>4A B2B Taxable Supplies</span><span className="font-bold">{formatInr(gstData.gstr1Summary?.b2bTaxable)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>7 B2CS Retail Taxable Supplies</span><span className="font-bold">{formatInr(gstData.gstr1Summary?.b2csTaxable)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>9B Credit/Debit Notes ({gstData.gstr1Summary?.cdnrCount})</span><span className="font-bold text-rose-700">-{formatInr(gstData.gstr1Summary?.cdnrTotal)}</span></div>
                <div className="flex justify-between p-3 bg-teal-50 border border-teal-200 rounded-xl font-extrabold text-[#003F46]">
                  <span>Total Outward Output Tax</span><span>{formatInr(gstData.gstr1Summary?.totalOutwardTax)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-[#003F46]">GSTR-3B Net Liability &amp; ITC Offset</h3>
                  <p className="text-xs text-slate-500">Monthly Summary + GSTR-9 Annual Audit Ready</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleDownloadGstJson('GSTR3B')}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  {canReverseOrCloseFy && (
                    <button
                      onClick={() => handleMarkGstReturnFiled('GSTR3B')}
                      className="px-3 py-1.5 bg-[#008F91] text-white rounded-xl text-[11px] font-bold cursor-pointer"
                    >
                      File 3B
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>3.1 Outward Tax Liability (CGST+SGST+IGST)</span><span className="font-bold">{formatInr(gstData.gstr3bSummary?.outwardTotalTax)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>4A Eligible Input Tax Credit (ITC)</span><span className="font-bold text-emerald-700">-{formatInr(gstData.gstr3bSummary?.totalEligibleItc)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>4D Ineligible / Review ITC</span><span className="font-bold text-amber-700">{formatInr(gstData.gstr3bSummary?.totalIneligibleItc)}</span></div>
                <div className="flex justify-between p-3 bg-[#003F46] text-white rounded-xl font-extrabold">
                  <span>6.1 Net GST Payable in Cash/Challan</span><span>{formatInr(gstData.gstr3bSummary?.netTaxPayable)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#003F46]">Statutory GST Filing &amp; IRN / E-Way History</h3>
              {canReverseOrCloseFy && (
                <button
                  onClick={() => handleMarkGstReturnFiled('GSTR9')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Generate GSTR-9 Annual Snapshot
                </button>
              )}
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-4 py-2.5">Filed At</th>
                    <th className="px-4 py-2.5">Return / Type</th>
                    <th className="px-4 py-2.5">Period</th>
                    <th className="px-4 py-2.5">GSTIN</th>
                    <th className="px-4 py-2.5">Acknowledgement / ARN</th>
                    <th className="px-4 py-2.5 text-right">Net Amount</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gstData.filings?.map((f: any) => (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">{new Date(f.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-2.5 font-extrabold text-[#003F46]">{f.returnType}</td>
                      <td className="px-4 py-2.5">{f.period} ({f.financialYear})</td>
                      <td className="px-4 py-2.5 font-mono">{f.gstin}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#008F91]">{f.arnOrIrn}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold">{formatInr(f.netPaid)}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold">{f.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 11. FINANCIAL REPORTS (TRIAL BALANCE, P&L, BALANCE SHEET, CASH FLOW, AGING) */}
      {/* ================================================================= */}
      {section === 'financial-reports' && reportsData && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'trial-balance', label: 'Trial Balance' },
                { id: 'pnl', label: 'Profit & Loss A/c' },
                { id: 'balance-sheet', label: 'Balance Sheet' },
                { id: 'cash-flow', label: 'Cash Flow Statement' },
                { id: 'aging', label: 'Receivables & Payables Aging' }
              ].map((r) => (
                <button
                  key={r.id}
                  onClick={() => setReportTab(r.id as any)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    reportTab === r.id ? 'bg-[#003F46] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              onClick={() =>
                exportTableToCsv(
                  `FinancialReport_${reportTab}_${fyFilter}.csv`,
                  ['Head / Account', 'Group / Nature', 'Debit', 'Credit', 'Amount'],
                  (reportsData.trialBalance?.rows || []).map((r: any) => [r.accountName || r.name, r.nature, r.debit, r.credit, r.debit - r.credit])
                )
              }
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel CSV</span>
            </button>
          </div>

          {reportTab === 'trial-balance' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#003F46]">Trial Balance ({reportsData.financialYear})</h3>
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${reportsData.trialBalance?.isBalanced ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                  {reportsData.trialBalance?.isBalanced ? '✓ BALANCED (Total Debit = Total Credit)' : '⚠ IMBALANCE DETECTED'}
                </span>
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Ledger Account</th>
                      <th className="px-4 py-2.5">Group</th>
                      <th className="px-4 py-2.5 text-right">Debit Balance (₹)</th>
                      <th className="px-4 py-2.5 text-right">Credit Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportsData.trialBalance?.rows?.map((r: any) => (
                      <tr key={r.code || r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono text-slate-500">{r.code}</td>
                        <td className="px-4 py-2 font-bold text-slate-800">{r.accountName || r.name}</td>
                        <td className="px-4 py-2 text-slate-500">{r.groupName || r.group}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-emerald-700">{r.debit > 0 ? formatInr(r.debit) : '—'}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-rose-700">{r.credit > 0 ? formatInr(r.credit) : '—'}</td>
                      </tr>
                    ))}
                    <tr className="bg-[#003F46] text-white font-extrabold">
                      <td colSpan={3} className="px-4 py-3 text-right">GRAND TOTAL</td>
                      <td className="px-4 py-3 text-right font-mono">{formatInr(reportsData.trialBalance?.totalDebit)}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatInr(reportsData.trialBalance?.totalCredit)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {reportTab === 'pnl' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm max-w-3xl space-y-3 text-xs">
              <h3 className="font-bold text-base text-[#003F46]">Statement of Trading &amp; Profit &amp; Loss ({reportsData.financialYear})</h3>
              <div className="space-y-2">
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>Retail POS Sales Revenue</span><span className="font-bold">{formatInr(reportsData.profitAndLoss?.retailSales)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>Wholesale / B2B Revenue</span><span className="font-bold">{formatInr(reportsData.profitAndLoss?.b2bSales)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>Less: Sales Returns &amp; Credit Notes</span><span className="font-bold text-rose-700">-{formatInr(reportsData.profitAndLoss?.salesReturns)}</span></div>
                <div className="flex justify-between p-2.5 bg-teal-50 rounded-xl font-extrabold text-[#003F46]"><span>Net Operating Revenue</span><span>{formatInr(reportsData.profitAndLoss?.netRevenue)}</span></div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl"><span>Less: Cost of Goods Sold (Purchases {formatInr(reportsData.profitAndLoss?.purchasesTotal)} - Closing Stock {formatInr(reportsData.profitAndLoss?.closingStock)})</span><span className="font-bold text-amber-700">-{formatInr(reportsData.profitAndLoss?.cogs)}</span></div>
                <div className="flex justify-between p-2.5 bg-emerald-50 rounded-xl font-extrabold text-emerald-800"><span>Gross Profit</span><span>{formatInr(reportsData.profitAndLoss?.grossProfit)}</span></div>
                <div className="pt-2 border-t border-slate-100">
                  <p className="font-bold text-slate-500 uppercase text-[10px] mb-1">Indirect / Operating Expenses</p>
                  {reportsData.profitAndLoss?.expenseLines?.map((e: any) => (
                    <div key={e.name} className="flex justify-between py-1.5 border-b border-slate-50">
                      <span>{e.name}</span><span className="font-mono font-bold text-rose-700">{formatInr(e.amount)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between p-3.5 bg-[#003F46] text-white rounded-xl font-extrabold text-sm">
                  <span>NET PROFIT / (LOSS)</span><span>{formatInr(reportsData.profitAndLoss?.netProfit)}</span>
                </div>
              </div>
            </div>
          )}

          {reportTab === 'balance-sheet' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="font-bold text-sm text-[#003F46] mb-3">Liabilities &amp; Owner&apos;s Equity</h3>
                <div className="space-y-2">
                  {reportsData.balanceSheet?.liabilitiesAndEquity?.map((l: any) => (
                    <div key={l.name} className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                      <span className="font-semibold text-slate-700">{l.name}</span>
                      <span className="font-mono font-bold">{formatInr(l.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between p-3 bg-[#003F46] text-white rounded-xl font-extrabold">
                    <span>Total Liabilities &amp; Equity</span>
                    <span>{formatInr(reportsData.balanceSheet?.totalLiabilitiesAndEquity)}</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="font-bold text-sm text-[#003F46] mb-3">Assets &amp; Closing Inventory</h3>
                <div className="space-y-2">
                  {reportsData.balanceSheet?.assets?.map((a: any) => (
                    <div key={a.name} className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                      <span className="font-semibold text-slate-700">{a.name}</span>
                      <span className="font-mono font-bold">{formatInr(a.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between p-3 bg-[#008F91] text-white rounded-xl font-extrabold">
                    <span>Total Assets</span>
                    <span>{formatInr(reportsData.balanceSheet?.totalAssets)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {reportTab === 'cash-flow' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm max-w-xl space-y-3 text-xs">
              <h3 className="font-bold text-sm text-[#003F46]">Cash Flow Statement (Direct Cash &amp; Bank Movements)</h3>
              <div className="flex justify-between p-3 bg-emerald-50 rounded-xl font-bold text-emerald-800">
                <span>Operating Cash &amp; Bank Inflows</span><span>+{formatInr(reportsData.cashFlow?.operatingInflows)}</span>
              </div>
              <div className="flex justify-between p-3 bg-rose-50 rounded-xl font-bold text-rose-800">
                <span>Operating Cash &amp; Bank Outflows</span><span>-{formatInr(reportsData.cashFlow?.operatingOutflows)}</span>
              </div>
              <div className="flex justify-between p-3.5 bg-[#003F46] text-white rounded-xl font-extrabold text-sm">
                <span>Net Cash Flow Generated</span><span>{formatInr(reportsData.cashFlow?.netOperatingCashFlow)}</span>
              </div>
            </div>
          )}

          {reportTab === 'aging' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="font-bold text-sm text-[#003F46] mb-3">Accounts Receivable &amp; Credit Limit Watch</h3>
                {reportsData.outstanding?.receivables?.map((r: any) => (
                  <div key={r.id} className="flex justify-between items-center p-2.5 mb-2 bg-slate-50 rounded-xl">
                    <div>
                      <p className="font-bold text-slate-800">{r.name}</p>
                      <p className="text-[10px] text-slate-500">{r.type} • Limit: {formatInr(r.creditLimit)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-emerald-700">{formatInr(r.amount)}</p>
                      {r.overLimit && <span className="text-[10px] font-bold text-rose-600">OVER LIMIT</span>}
                    </div>
                  </div>
                ))}
                {!reportsData.outstanding?.receivables?.length && <p className="text-slate-400">No pending receivables.</p>}
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="font-bold text-sm text-[#003F46] mb-3">Accounts Payable (Suppliers)</h3>
                {reportsData.outstanding?.payables?.map((p: any) => (
                  <div key={p.id} className="flex justify-between items-center p-2.5 mb-2 bg-slate-50 rounded-xl">
                    <div>
                      <p className="font-bold text-slate-800">{p.name}</p>
                      <p className="text-[10px] font-mono text-slate-500">GSTIN: {p.gstin}</p>
                    </div>
                    <p className="font-extrabold text-amber-700">{formatInr(p.amount)}</p>
                  </div>
                ))}
                {!reportsData.outstanding?.payables?.length && <p className="text-slate-400">Zero supplier payables.</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* 12. AUDIT TRAIL */}
      {/* ================================================================= */}
      {section === 'audit-trail' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#003F46]">Immutable Accounting &amp; GST Audit Trail</h3>
            <button
              onClick={() =>
                exportTableToCsv(
                  'Accounting_Audit_Trail.csv',
                  ['Time', 'Actor', 'Role', 'Action', 'Module', 'Details'],
                  auditLogs.map((a) => [a.time, a.actor, a.actorType, a.action, a.module, a.details])
                )
              }
              className="px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Log</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">User / Actor</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Module</th>
                  <th className="px-4 py-2.5">Modification Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{new Date(log.time).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-700">{log.actor} <span className="text-[10px] text-slate-400">({log.actorType})</span></td>
                    <td className="px-4 py-2.5 font-bold text-[#008F91]">{log.action}</td>
                    <td className="px-4 py-2.5">{log.module}</td>
                    <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 13. SETTINGS (FINANCIAL YEARS, COST CENTRES, BUDGETS & RBAC) */}
      {/* ================================================================= */}
      {section === 'settings' && governance && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-sm text-[#003F46] mb-3">Financial Year Lock &amp; Closing Controls</h3>
              <div className="space-y-2.5">
                {governance.financialYears?.map((fy: any) => (
                  <div key={fy.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div>
                      <p className="font-extrabold text-[#003F46]">{fy.fyCode}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(fy.startDate).toLocaleDateString('en-IN')} to {new Date(fy.endDate).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${fy.status === 'OPEN' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {fy.status}
                      </span>
                      {canReverseOrCloseFy && (
                        <button
                          onClick={() => handleToggleFy(fy)}
                          className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {fy.status === 'OPEN' ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          <span>{fy.status === 'OPEN' ? 'Close Period' : 'Reopen'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-sm text-[#003F46] mb-3">Cost Centres &amp; Department Budgets</h3>
              {isAccountantOrOwner && (
                <form onSubmit={handleCreateCostCentre} className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-3">
                  <input
                    type="text"
                    required
                    value={ccName}
                    onChange={(e) => setCcName(e.target.value)}
                    placeholder="Department / Cost Centre"
                    className="sm:col-span-5 px-2.5 py-2 sm:py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <select
                    value={ccType}
                    onChange={(e) => setCcType(e.target.value as any)}
                    className="sm:col-span-3 px-2 py-2 sm:py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  >
                    <option value="COST_CENTRE">Cost Centre</option>
                    <option value="BUDGET">Budget</option>
                  </select>
                  <input
                    type="number"
                    value={ccAmount}
                    onChange={(e) => setCcAmount(e.target.value)}
                    placeholder="Budget ₹"
                    className="sm:col-span-2 px-2 py-2 sm:py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <button type="submit" className="sm:col-span-2 py-2 sm:py-1.5 bg-[#008F91] text-white rounded-lg font-bold cursor-pointer">
                    Add
                  </button>
                </form>
              )}
              <div className="space-y-2">
                {governance.costCentres?.map((c: any) => (
                  <div key={c.id} className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl">
                    <div>
                      <p className="font-bold text-slate-800">{c.name} <span className="font-mono text-[10px] text-slate-400">({c.code})</span></p>
                      <p className="text-[10px] text-slate-500">{c.recordType} • {c.financialYear}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#003F46]">Alloc: {formatInr(c.allocatedAmt)}</p>
                      <p className="text-[10px] text-slate-500">Spent: {formatInr(c.utilizedAmt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <NewLedgerAccountModal
        isOpen={showCoaModal}
        groups={coa.groups}
        onClose={() => setShowCoaModal(false)}
        onCreated={loadSectionData}
      />
      <NewVoucherModal
        isOpen={showVoucherModal}
        accounts={coa.accounts}
        branches={dashboard?.branches || []}
        costCentres={governance?.costCentres || []}
        onClose={() => setShowVoucherModal(false)}
        onCreated={loadSectionData}
      />
      <NewBankAccountModal
        isOpen={showBankModal}
        onClose={() => setShowBankModal(false)}
        onCreated={loadSectionData}
      />
      <GstConfigModal
        isOpen={showGstModal}
        onClose={() => setShowGstModal(false)}
        onSaved={loadSectionData}
      />
      <AccountsPrintModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        storeProfile={storeProfile}
        fyFilter={fyFilter}
        branchName={
          branchFilter
            ? dashboard?.branches?.find((b: any) => b.id === branchFilter)?.name || 'Branch'
            : 'All Branches Consolidated'
        }
        fromDate={fromDate}
        toDate={toDate}
        section={section}
        reportTab={reportTab}
        gstTabView={gstTabView}
        ledgerMode={ledgerMode}
        dashboard={dashboard}
        coa={coa}
        vouchers={vouchers}
        ledgerData={ledgerData}
        banking={banking}
        gstData={gstData}
        reportsData={reportsData}
        auditLogs={auditLogs}
        governance={governance}
      />
    </div>
  );
};
export default AccountsGstPage;
