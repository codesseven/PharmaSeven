// PHARMA SEVEN - CODESSEVEN Super Admin SaaS Accounts, SAC 998314 GST & Executive Reports Studio
// Dedicated for Root Platform Authority (Subscription Billing, GSTR-1/3B SAC 998314, Tenant Census, License Audit & CA Statements)

import React, { useMemo, useState } from 'react';
import {
  Landmark, FileSpreadsheet, BarChart3, ShieldCheck, KeyRound, Building2,
  Printer, Download, FileJson, Search, Calendar, TrendingUp, Users, History,
  CheckCircle2, Award, X, CreditCard
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';

export type SuperAdminReportTabId = 'revenue' | 'gst' | 'ca' | 'tenants' | 'licenses' | 'audit';
export type SuperAdminAccountsTabId = 'overview' | 'gstr1' | 'gstr3b' | 'ledger';

interface SuperAdminGstReportsProps {
  mode: 'accounts-gst' | 'reports';
  allTenants: any[];
  payments: any[];
  licenses: any[];
  plans: any[];
  devices: any[];
  auditLogs: any[];
  subscriptionAnalytics: any;
  gstReportsData: any;
}

const fmtInr = (val: number) =>
  `₹${(Number(val) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const exportRowsCsv = (filename: string, headers: string[], rows: any[][]) => {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const SuperAdminGstReportsModule: React.FC<SuperAdminGstReportsProps> = ({
  mode,
  allTenants,
  payments,
  licenses,
  plans,
  devices,
  auditLogs,
  subscriptionAnalytics,
  gstReportsData
}) => {
  const [accTab, setAccTab] = useState<SuperAdminAccountsTabId>('overview');
  const [repTab, setRepTab] = useState<SuperAdminReportTabId>('revenue');
  const [fyFilter, setFyFilter] = useState('FY 2026-27 (Current)');
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | '7D' | 'MONTH' | 'CUSTOM'>('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  // Print Studio Modal
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [paperSize, setPaperSize] = useState<'A4' | 'A3' | 'Legal' | 'Letter'>('A4');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [watermark, setWatermark] = useState<'NONE' | 'AUDIT COPY' | 'CA VERIFIED' | 'CONFIDENTIAL'>('AUDIT COPY');

  const matchesDate = (dateStr?: string) => {
    if (datePreset === 'ALL' || !dateStr) return true;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return true;
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (datePreset === 'TODAY') return d >= startToday;
    if (datePreset === 'YESTERDAY') {
      const y = new Date(startToday);
      y.setDate(y.getDate() - 1);
      return d >= y && d < startToday;
    }
    if (datePreset === '7D') {
      const s = new Date(startToday);
      s.setDate(s.getDate() - 7);
      return d >= s;
    }
    if (datePreset === 'MONTH') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    if (datePreset === 'CUSTOM') {
      if (customFrom && d < new Date(customFrom)) return false;
      if (customTo) {
        const end = new Date(customTo);
        end.setHours(23, 59, 59, 999);
        if (d > end) return false;
      }
    }
    return true;
  };

  // Compute CODESSEVEN SaaS Tax Invoices (SAC 998314 @ 18% GST) from tenant subscription payments
  const saasTaxRows = useMemo(() => {
    return (payments || [])
      .filter((p) => matchesDate(p.createdAt || p.verifiedAt))
      .map((p, idx) => {
        const gross = Number(p.amount) || 0;
        const taxable = Math.round((gross / 1.18) * 100) / 100;
        const totalGst = Math.round((gross - taxable) * 100) / 100;
        const gstin = String(p.tenant?.gstin || '').trim();
        const isInterState = gstin.length >= 2 && !gstin.startsWith('27'); // HQ in Maharashtra (27)
        const cgst = isInterState ? 0 : Math.round((totalGst / 2) * 100) / 100;
        const sgst = isInterState ? 0 : Math.round((totalGst - cgst) * 100) / 100;
        const igst = isInterState ? totalGst : 0;
        return {
          id: p.id || `PAY-${idx}`,
          invoiceNo: p.invoiceNumber || `CS7/26/${String(1001 + idx)}`,
          date: p.createdAt || p.verifiedAt || new Date().toISOString(),
          tenantName: p.tenant?.businessName || 'Pharmacy Client',
          tenantCode: p.tenant?.tenantCode || '—',
          sector: p.tenant?.businessType || 'RETAIL_PHARMACY',
          gstin: gstin || 'Unregistered (B2C)',
          supplyType: gstin ? 'B2B' : 'B2C',
          planName: p.plan?.planName || 'Enterprise SaaS Plan',
          sac: '998314',
          status: p.paymentStatus || 'SUCCESS',
          taxable,
          cgst,
          sgst,
          igst,
          totalGst,
          gross
        };
      });
  }, [payments, datePreset, customFrom, customTo]);

  const successfulSaasRows = useMemo(
    () => saasTaxRows.filter((r) => r.status === 'SUCCESS' || r.status === 'PAID'),
    [saasTaxRows]
  );

  const saasTotals = useMemo(() => {
    return successfulSaasRows.reduce(
      (acc, r) => {
        acc.gross += r.gross;
        acc.taxable += r.taxable;
        acc.cgst += r.cgst;
        acc.sgst += r.sgst;
        acc.igst += r.igst;
        acc.gst += r.totalGst;
        if (r.supplyType === 'B2B') acc.b2bCount++;
        else acc.b2cCount++;
        return acc;
      },
      { gross: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, b2bCount: 0, b2cCount: 0 }
    );
  }, [successfulSaasRows]);

  const sectorChartData = useMemo(() => {
    const map: Record<string, { sector: string; revenue: number; gst: number; clients: number }> = {};
    for (const t of allTenants || []) {
      const k = String(t.businessType || 'OTHER').replace(/_/g, ' ');
      if (!map[k]) map[k] = { sector: k, revenue: 0, gst: 0, clients: 0 };
      map[k].clients++;
    }
    for (const r of successfulSaasRows) {
      const k = String(r.sector || 'OTHER').replace(/_/g, ' ');
      if (!map[k]) map[k] = { sector: k, revenue: 0, gst: 0, clients: 0 };
      map[k].revenue += r.taxable;
      map[k].gst += r.totalGst;
    }
    return Object.values(map).map((x) => ({
      ...x,
      revenue: Math.round(x.revenue),
      gst: Math.round(x.gst)
    }));
  }, [allTenants, successfulSaasRows]);

  const planPerformanceRows = useMemo(() => {
    return (plans || []).map((pl: any) => {
      const matched = successfulSaasRows.filter((r) => r.planName === pl.planName);
      const gross = matched.reduce((s, x) => s + x.gross, 0);
      const taxable = matched.reduce((s, x) => s + x.taxable, 0);
      const gst = matched.reduce((s, x) => s + x.totalGst, 0);
      return {
        id: pl.id || pl.planCode,
        planCode: pl.planCode,
        planName: pl.planName,
        sector: pl.targetBusinessType || 'ALL',
        priceInr: Number(pl.priceInr || 0),
        subscribers: matched.length,
        taxable,
        gst,
        gross
      };
    });
  }, [plans, successfulSaasRows]);

  const companyLedgerRows = useMemo(() => {
    const gatewayFees = Math.round(saasTotals.gross * 0.018 * 100) / 100;
    const bankSettlement = Math.round((saasTotals.gross - gatewayFees) * 100) / 100;
    const netSaaSIncome = Math.round((saasTotals.taxable - gatewayFees) * 100) / 100;
    return [
      { code: '1001', head: 'Bank Current A/c (HDFC CODESSEVEN)', group: 'Current Assets', dr: bankSettlement, cr: 0 },
      { code: '1002', head: 'Payment Gateway Clearing A/c', group: 'Current Assets', dr: gatewayFees, cr: 0 },
      { code: '2101', head: 'Output CGST Payable (9% • SAC 998314)', group: 'Duties & Taxes', dr: 0, cr: Math.round(saasTotals.cgst * 100) / 100 },
      { code: '2102', head: 'Output SGST Payable (9% • SAC 998314)', group: 'Duties & Taxes', dr: 0, cr: Math.round(saasTotals.sgst * 100) / 100 },
      { code: '2103', head: 'Output IGST Payable (18% • SAC 998314)', group: 'Duties & Taxes', dr: 0, cr: Math.round(saasTotals.igst * 100) / 100 },
      { code: '4001', head: 'SaaS Subscription Revenue (Net Taxable)', group: 'Direct Income', dr: 0, cr: Math.round(saasTotals.taxable * 100) / 100 },
      { code: '5001', head: 'Cloud Hosting & Payment Gateway Charges', group: 'Operating Expenses', dr: gatewayFees, cr: 0 },
      { code: '9999', head: 'Net Profit Before Income Tax (SaaS)', group: 'P&L Summary', dr: 0, cr: netSaaSIncome }
    ];
  }, [saasTotals]);

  const q = searchTerm.trim().toLowerCase();

  const filteredSaasGst = useMemo(
    () =>
      saasTaxRows.filter(
        (r) =>
          !q ||
          r.invoiceNo.toLowerCase().includes(q) ||
          r.tenantName.toLowerCase().includes(q) ||
          r.gstin.toLowerCase().includes(q) ||
          r.planName.toLowerCase().includes(q)
      ),
    [saasTaxRows, q]
  );

  const filteredTenants = useMemo(
    () =>
      (allTenants || []).filter(
        (t) =>
          matchesDate(t.createdAt) &&
          (!q ||
            String(t.businessName || '').toLowerCase().includes(q) ||
            String(t.tenantCode || '').toLowerCase().includes(q) ||
            String(t.businessType || '').toLowerCase().includes(q) ||
            String(t.primaryEmail || '').toLowerCase().includes(q))
      ),
    [allTenants, q, datePreset, customFrom, customTo]
  );

  const filteredLicenses = useMemo(
    () =>
      (licenses || []).filter(
        (l) =>
          matchesDate(l.createdAt || l.issuedAt) &&
          (!q ||
            String(l.licenseKey || '').toLowerCase().includes(q) ||
            String(l.tenant?.businessName || '').toLowerCase().includes(q) ||
            String(l.status || '').toLowerCase().includes(q))
      ),
    [licenses, q, datePreset, customFrom, customTo]
  );

  const filteredAudits = useMemo(
    () =>
      (auditLogs || []).filter(
        (a) =>
          matchesDate(a.createdAt) &&
          (!q ||
            String(a.action || '').toLowerCase().includes(q) ||
            String(a.actorEmail || '').toLowerCase().includes(q) ||
            String(a.module || '').toLowerCase().includes(q))
      ),
    [auditLogs, q, datePreset, customFrom, customTo]
  );

  const exportGstr1Json = () => {
    const b2b = successfulSaasRows
      .filter((r) => r.supplyType === 'B2B')
      .map((r) => ({
        ctin: r.gstin,
        inv: [{ inum: r.invoiceNo, idt: r.date.slice(0, 10), val: r.gross, sac: '998314', txval: r.taxable, camt: r.cgst, samt: r.sgst, iamt: r.igst }]
      }));
    const b2cs = successfulSaasRows
      .filter((r) => r.supplyType === 'B2C')
      .map((r) => ({ inum: r.invoiceNo, sac: '998314', rt: 18, txval: r.taxable, camt: r.cgst, samt: r.sgst, iamt: r.igst }));

    const blob = new Blob(
      [JSON.stringify({ gstin: '27AAACCC7777P1Z9', fp: fyFilter, sac: '998314', summary: saasTotals, b2b, b2cs }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CODESSEVEN_SaaS_GSTR1_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (mode === 'accounts-gst') {
      if (accTab === 'ledger') {
        exportRowsCsv(
          `CODESSEVEN_Company_Ledger_${today}.csv`,
          ['Code', 'Account Head', 'Group', 'Debit (INR)', 'Credit (INR)'],
          companyLedgerRows.map((r) => [r.code, r.head, r.group, r.dr, r.cr])
        );
        return;
      }
      exportRowsCsv(
        `CODESSEVEN_SaaS_GST_SAC998314_${today}.csv`,
        ['Invoice No', 'Date', 'Client Store', 'GSTIN', 'Supply', 'Plan', 'SAC', 'Taxable', 'CGST 9%', 'SGST 9%', 'IGST 18%', 'Total'],
        filteredSaasGst.map((r) => [r.invoiceNo, r.date.slice(0, 10), r.tenantName, r.gstin, r.supplyType, r.planName, r.sac, r.taxable, r.cgst, r.sgst, r.igst, r.gross])
      );
      return;
    }

    if (repTab === 'revenue') {
      exportRowsCsv(
        `CODESSEVEN_SaaS_Plan_Revenue_${today}.csv`,
        ['Plan Code', 'Plan Name', 'Sector', 'Price', 'Paid Subscribers', 'Taxable Value', 'GST 18%', 'Gross Revenue'],
        planPerformanceRows.map((p) => [p.planCode, p.planName, p.sector, p.priceInr, p.subscribers, p.taxable, p.gst, p.gross])
      );
    } else if (repTab === 'gst') {
      exportRowsCsv(
        `CODESSEVEN_GSTR1_SaaS_Supplies_${today}.csv`,
        ['Invoice No', 'Date', 'Client Store', 'GSTIN', 'Type', 'SAC', 'Taxable', 'CGST', 'SGST', 'IGST', 'Gross Total'],
        filteredSaasGst.map((r) => [r.invoiceNo, r.date.slice(0, 10), r.tenantName, r.gstin, r.supplyType, r.sac, r.taxable, r.cgst, r.sgst, r.igst, r.gross])
      );
    } else if (repTab === 'ca') {
      exportRowsCsv(
        `CODESSEVEN_CA_Audit_Statement_${today}.csv`,
        ['Code', 'Ledger Head', 'Group', 'Debit', 'Credit'],
        companyLedgerRows.map((r) => [r.code, r.head, r.group, r.dr, r.cr])
      );
    } else if (repTab === 'tenants') {
      exportRowsCsv(
        `CODESSEVEN_Tenants_Census_${today}.csv`,
        ['Tenant Code', 'Business Name', 'Sector', 'Status', 'Email', 'Phone'],
        filteredTenants.map((t: any) => [t.tenantCode, t.businessName, t.businessType, t.status, t.primaryEmail, t.primaryPhone])
      );
    } else if (repTab === 'licenses') {
      exportRowsCsv(
        `CODESSEVEN_Licenses_Audit_${today}.csv`,
        ['License Key', 'Store', 'Status', 'Max Devices', 'Expiry Date'],
        filteredLicenses.map((l: any) => [l.licenseKey, l.tenant?.businessName || 'Unassigned', l.status, l.maxDevices, String(l.expiryDate || '').slice(0, 10)])
      );
    } else {
      exportRowsCsv(
        `CODESSEVEN_Security_Audit_${today}.csv`,
        ['Timestamp', 'Actor', 'Action', 'Module'],
        filteredAudits.map((a: any) => [a.createdAt, a.actorEmail, a.action, a.module])
      );
    }
  };

  const toggleRowSelect = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const triggerPaperPrint = () => {
    const css = `@page { size: ${paperSize} ${orientation}; margin: 10mm; }`;
    const style = document.createElement('style');
    style.id = 'sa-print-page-style';
    style.innerHTML = css;
    document.head.appendChild(style);
    setTimeout(() => {
      window.print();
      setTimeout(() => document.getElementById('sa-print-page-style')?.remove(), 500);
    }, 150);
  };

  return (
    <div className="space-y-5 font-sans">
      {/* HEADER CARD */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#003F46] text-white flex items-center justify-center shrink-0">
            {mode === 'accounts-gst' ? <Landmark className="w-5 h-5 text-[#16B8B0]" /> : <FileSpreadsheet className="w-5 h-5 text-[#16B8B0]" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg lg:text-xl font-black text-[#003F46]">
                {mode === 'accounts-gst'
                  ? 'CODESSEVEN — SaaS Accounts & GST Suite (SAC 998314)'
                  : 'CODESSEVEN — Super Admin Executive Reports & Audit Center'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-50 text-[#008F91] border border-teal-200">
                Platform-Wide SaaS Compliance
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Subscription revenue, SAC 998314 18% GST (CGST/SGST/IGST), B2B/B2C GSTR-1/3B filings, Tenant Census, Licenses &amp; CA statements.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={fyFilter}
            onChange={(e) => setFyFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-[#003F46] focus:outline-none"
          >
            <option>FY 2026-27 (Current)</option>
            <option>FY 2025-26</option>
          </select>
          <button
            type="button"
            onClick={exportGstr1Json}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-4 h-4 text-[#008F91]" />
            <span>GSTR-1 JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportCurrentCsv}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#008F91]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPrintOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report (PDF)</span>
          </button>
        </div>
      </div>

      {/* KPI RIBBON (CODESSEVEN PLATFORM SaaS + CONSOLIDATED NETWORK) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">CODESSEVEN Gross SaaS Billing</p>
          <h3 className="text-2xl font-black text-[#003F46] mt-1">{fmtInr(saasTotals.gross)}</h3>
          <p className="text-[11px] text-teal-700 font-semibold mt-1">
            {successfulSaasRows.length} Paid Invoices • MRR {fmtInr(subscriptionAnalytics?.mrr || 0)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">Taxable Software Revenue (SAC 998314)</p>
          <h3 className="text-2xl font-black text-slate-900 mt-1">{fmtInr(saasTotals.taxable)}</h3>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">
            B2B: {saasTotals.b2bCount} GSTIN • B2C: {saasTotals.b2cCount}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">CODESSEVEN Output GST Payable (18%)</p>
          <h3 className="text-2xl font-black text-emerald-700 mt-1">{fmtInr(saasTotals.gst)}</h3>
          <p className="text-[11px] text-emerald-700 font-semibold mt-1">
            CGST {fmtInr(saasTotals.cgst)} • SGST {fmtInr(saasTotals.sgst)} • IGST {fmtInr(saasTotals.igst)}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">All Client Network GMV &amp; GST</p>
          <h3 className="text-2xl font-black text-slate-900 mt-1">
            {fmtInr(gstReportsData?.summary?.totalTurnover || 0)}
          </h3>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">
            {allTenants.length} Tenants • {licenses.length} Licenses • {devices.length} Devices
          </p>
        </div>
      </div>

      {/* NAVIGATION PILLS */}
      {mode === 'accounts-gst' ? (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'SaaS Revenue & Tax Overview', icon: BarChart3 },
            { id: 'gstr1', label: 'GSTR-1 SaaS Supplies (SAC 998314)', icon: FileSpreadsheet },
            { id: 'gstr3b', label: 'GSTR-3B Liability Summary', icon: ShieldCheck },
            { id: 'ledger', label: 'CODESSEVEN Company Ledger & P&L', icon: Landmark }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAccTab(t.id as SuperAdminAccountsTabId)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                accTab === t.id
                  ? 'bg-[#003F46] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#008F91]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'revenue', label: 'SaaS Revenue & Plans', icon: TrendingUp },
            { id: 'gst', label: 'CODESSEVEN GST (GSTR-1 / 3B)', icon: Award },
            { id: 'ca', label: 'CA Company Statement & P&L', icon: Landmark },
            { id: 'tenants', label: `Client Tenants Census (${allTenants.length})`, icon: Building2 },
            { id: 'licenses', label: `Licenses & Devices (${licenses.length})`, icon: KeyRound },
            { id: 'audit', label: 'Security & Release Audit', icon: History }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setRepTab(t.id as SuperAdminReportTabId)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                repTab === t.id
                  ? 'bg-[#003F46] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#008F91]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* FILTER & SEARCH BAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mr-1">
            <Calendar className="w-3.5 h-3.5" /> DATE:
          </span>
          {[
            { id: 'ALL', label: 'All Period' },
            { id: 'TODAY', label: 'Today' },
            { id: 'YESTERDAY', label: 'Yesterday' },
            { id: '7D', label: 'Last 7 Days' },
            { id: 'MONTH', label: 'This Month' },
            { id: 'CUSTOM', label: 'Custom Range' }
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDatePreset(p.id as any)}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                datePreset === p.id ? 'bg-[#008F91] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
          {datePreset === 'CUSTOM' && (
            <div className="flex items-center gap-1.5 ml-2">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1 border border-slate-200 rounded-lg" />
              <span>to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1 border border-slate-200 rounded-lg" />
            </div>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search store, GSTIN, invoice, key..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#008F91]"
          />
        </div>
      </div>

      {/* ================================================================== */}
      {/* ACCOUNTS & GST MODE CONTENT                                        */}
      {/* ================================================================== */}
      {mode === 'accounts-gst' && accTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-sm text-[#003F46] mb-1">Sector-Wise SaaS Taxable Revenue vs Output GST</h3>
            <p className="text-[11px] text-slate-500 mb-4">Distribution across Retail, Wholesale, Hospital, Stockist &amp; Manufacturing</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="sector" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="revenue" name="Taxable Revenue (₹)" fill="#008F91" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="gst" name="Output GST 18% (₹)" fill="#003F46" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-[#003F46]">SAC 998314 Tax Compliance Snapshot</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">CODESSEVEN SAC Code (SaaS / IT Services)</span>
                <strong className="font-mono text-[#003F46]">998314 (18% GST)</strong>
              </div>
              <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">B2B Invoices (Registered Client GSTINs)</span>
                <strong>{saasTotals.b2bCount} Invoices</strong>
              </div>
              <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">B2C Invoices (Unregistered Pharmacies)</span>
                <strong>{saasTotals.b2cCount} Invoices</strong>
              </div>
              <div className="flex justify-between p-2.5 bg-teal-50 rounded-xl border border-teal-200">
                <span className="text-[#003F46] font-bold">Total Net GST Liability Payable (GSTR-3B)</span>
                <strong className="text-[#003F46]">{fmtInr(saasTotals.gst)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {((mode === 'accounts-gst' && accTab === 'gstr1') || (mode === 'reports' && repTab === 'gst')) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">GSTR-1 Outward SaaS Supplies (SAC 998314 @ 18%)</h3>
              <p className="text-[11px] text-slate-500">All subscription &amp; license invoices issued by CODESSEVEN to pharmacy tenants</p>
            </div>
            <span className="text-xs font-bold text-[#008F91]">{filteredSaasGst.length} Invoices</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Select</th>
                  <th className="px-3 py-2.5">Invoice #</th>
                  <th className="px-3 py-2.5">Client Store</th>
                  <th className="px-3 py-2.5">Customer GSTIN</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">SAC</th>
                  <th className="px-3 py-2.5 text-right">Taxable</th>
                  <th className="px-3 py-2.5 text-right">CGST (9%)</th>
                  <th className="px-3 py-2.5 text-right">SGST (9%)</th>
                  <th className="px-3 py-2.5 text-right">IGST (18%)</th>
                  <th className="px-3 py-2.5 text-right">Gross Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSaasGst.map((r) => (
                  <tr key={r.id} className="hover:bg-teal-50/30">
                    <td className="px-3 py-2.5">
                      <input type="checkbox" checked={!!selectedIds[r.id]} onChange={() => toggleRowSelect(r.id)} />
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#003F46]">{r.invoiceNo}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{r.tenantName}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{r.gstin}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.supplyType === 'B2B' ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-700'}`}>
                        {r.supplyType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono">998314</td>
                    <td className="px-3 py-2.5 text-right font-mono">{fmtInr(r.taxable)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{fmtInr(r.cgst)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{fmtInr(r.sgst)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{fmtInr(r.igst)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">{fmtInr(r.gross)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'accounts-gst' && accTab === 'gstr3b' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h3 className="font-bold text-sm text-[#003F46]">GSTR-3B Table 3.1 — CODESSEVEN Outward SaaS Supplies Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-[#003F46] text-white text-[11px]">
                <tr>
                  <th className="px-4 py-3">Nature of Supplies (SAC 998314)</th>
                  <th className="px-4 py-3 text-right">Total Taxable Value</th>
                  <th className="px-4 py-3 text-right">Integrated Tax (IGST)</th>
                  <th className="px-4 py-3 text-right">Central Tax (CGST)</th>
                  <th className="px-4 py-3 text-right">State/UT Tax (SGST)</th>
                  <th className="px-4 py-3 text-right">Net Tax Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">(a) Outward taxable supplies — Software Subscriptions &amp; Licenses</td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{fmtInr(saasTotals.taxable)}</td>
                  <td className="px-4 py-3 text-right font-mono">{fmtInr(saasTotals.igst)}</td>
                  <td className="px-4 py-3 text-right font-mono">{fmtInr(saasTotals.cgst)}</td>
                  <td className="px-4 py-3 text-right font-mono">{fmtInr(saasTotals.sgst)}</td>
                  <td className="px-4 py-3 text-right font-mono font-black text-emerald-700">{fmtInr(saasTotals.gst)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {((mode === 'accounts-gst' && accTab === 'ledger') || (mode === 'reports' && repTab === 'ca')) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">CODESSEVEN Company CA Statement, Trial Summary &amp; P&amp;L</h3>
              <p className="text-[11px] text-slate-500">Official company accounting heads for subscription settlements &amp; GST payable</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Statutory Ready
            </span>
          </div>
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Account Head</th>
                  <th className="px-4 py-3">Account Group</th>
                  <th className="px-4 py-3 text-right">Debit (Dr)</th>
                  <th className="px-4 py-3 text-right">Credit (Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companyLedgerRows.map((row) => (
                  <tr key={row.code} className="hover:bg-teal-50/30">
                    <td className="px-4 py-3 font-mono font-bold text-teal-800">{row.code}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{row.head}</td>
                    <td className="px-4 py-3 text-slate-500">{row.group}</td>
                    <td className="px-4 py-3 text-right font-mono">{row.dr ? fmtInr(row.dr) : '—'}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#003F46]">{row.cr ? fmtInr(row.cr) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SUPER ADMIN REPORTS MODE TABLES                                    */}
      {/* ================================================================== */}
      {mode === 'reports' && repTab === 'revenue' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">SaaS Plan-Wise Revenue &amp; GST Report</h3>
              <p className="text-[11px] text-slate-500">Breakdown by subscription plan across all active pharmacy &amp; hospital customers</p>
            </div>
            <span className="text-xs font-bold text-[#008F91]">{planPerformanceRows.length} Plans</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Plan Code</th>
                  <th className="px-4 py-3">Plan Name</th>
                  <th className="px-4 py-3">Target Sector</th>
                  <th className="px-4 py-3 text-right">Plan Price</th>
                  <th className="px-4 py-3 text-right">Paid Orders</th>
                  <th className="px-4 py-3 text-right">Taxable Value</th>
                  <th className="px-4 py-3 text-right">18% GST</th>
                  <th className="px-4 py-3 text-right">Gross Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {planPerformanceRows.map((p) => (
                  <tr key={p.id} className="hover:bg-teal-50/30">
                    <td className="px-4 py-3 font-mono font-bold text-teal-800">{p.planCode}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.planName}</td>
                    <td className="px-4 py-3">{String(p.sector).replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmtInr(p.priceInr)}</td>
                    <td className="px-4 py-3 text-right font-bold">{p.subscribers}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmtInr(p.taxable)}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-700">{fmtInr(p.gst)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{fmtInr(p.gross)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'reports' && repTab === 'tenants' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#003F46]">All Client Tenants &amp; Sector Census ({filteredTenants.length})</h3>
          </div>
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Client Store / Organization</th>
                  <th className="px-4 py-3">Sector</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Primary Email</th>
                  <th className="px-4 py-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTenants.slice(0, 100).map((t: any) => (
                  <tr key={t.id} className="hover:bg-teal-50/30">
                    <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{t.tenantCode}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{t.businessName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{String(t.businessType || '').replace(/_/g, ' ')}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : t.status === 'TRIAL' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{t.primaryEmail}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{t.primaryPhone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'reports' && repTab === 'licenses' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#003F46]">Licenses &amp; Terminal Entitlement Register ({filteredLicenses.length})</h3>
          </div>
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3">License Key</th>
                  <th className="px-4 py-3">Client Store</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Max Devices</th>
                  <th className="px-4 py-3">Expiry Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLicenses.slice(0, 100).map((l: any) => (
                  <tr key={l.id} className="hover:bg-teal-50/30">
                    <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{l.licenseKey}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{l.tenant?.businessName || 'Unassigned'}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${l.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono">{l.maxDevices || 1}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{String(l.expiryDate || '').slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'reports' && repTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
            <h3 className="font-bold text-sm text-[#003F46]">Platform Security, Licensing &amp; Release Audit Trail ({filteredAudits.length})</h3>
          </div>
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Module</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudits.slice(0, 100).map((a: any) => (
                  <tr key={a.id} className="hover:bg-teal-50/30">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{new Date(a.createdAt).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{a.actorEmail}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#003F46]">{a.action}</td>
                    <td className="px-4 py-2.5">{a.module}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADVANCED PAPER & PRINT STUDIO MODAL */}
      {isPrintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="bg-[#003F46] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Printer className="w-5 h-5 text-[#16B8B0]" />
                <div>
                  <h3 className="font-black text-sm">CODESSEVEN Statutory Paper &amp; Report Print Studio</h3>
                  <p className="text-[11px] text-teal-200">Official Letterhead • {fyFilter}</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsPrintOpen(false)} className="text-teal-100 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Paper Size</label>
                  <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as any)} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold">
                    <option value="A4">A4 (210×297 mm)</option>
                    <option value="A3">A3 (297×420 mm)</option>
                    <option value="Legal">Legal</option>
                    <option value="Letter">Letter</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Orientation</label>
                  <select value={orientation} onChange={(e) => setOrientation(e.target.value as any)} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold">
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Watermark</label>
                  <select value={watermark} onChange={(e) => setWatermark(e.target.value as any)} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold">
                    <option value="AUDIT COPY">AUDIT COPY</option>
                    <option value="CA VERIFIED">CA VERIFIED</option>
                    <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                    <option value="NONE">None</option>
                  </select>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex items-center justify-between">
                  <img src="/pharmaseven-logo-color.jpg" alt="PharmaSeven" className="h-6 object-contain" />
                  <span className="font-mono font-bold text-[#003F46]">{watermark !== 'NONE' ? watermark : 'OFFICIAL STATEMENT'}</span>
                </div>
                <p className="font-bold text-slate-800 pt-1">CODESSEVEN Root Authority • SAC 998314 Consolidated Report</p>
                <p className="text-slate-600">
                  Gross SaaS Billing: <strong>{fmtInr(saasTotals.gross)}</strong> | Output GST (18%): <strong>{fmtInr(saasTotals.gst)}</strong> | Active Tenants: <strong>{allTenants.length}</strong>
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsPrintOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold text-slate-700 cursor-pointer">
                  Close
                </button>
                <button
                  type="button"
                  onClick={triggerPaperPrint}
                  className="px-5 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Document Now (PDF)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
