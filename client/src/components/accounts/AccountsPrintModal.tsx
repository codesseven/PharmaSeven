// PHARMA SEVEN - Accounts & GST Enterprise A4 Print & PDF Studio (Portal)
// Renders full multi-page A4 print layout directly into document.body via createPortal

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, FileText } from 'lucide-react';
import { formatInr } from './AccountsGstModals';

interface AccountsPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeProfile: any;
  fyFilter: string;
  branchName: string;
  fromDate: string;
  toDate: string;
  section: string;
  reportTab: string;
  gstTabView: string;
  ledgerMode: string;
  dashboard: any;
  coa: { groups: any[]; accounts: any[] };
  vouchers: any[];
  ledgerData: any;
  banking: any;
  gstData: any;
  reportsData: any;
  auditLogs: any[];
  governance: any;
}

const SECTION_TITLES: Record<string, string> = {
  dashboard: 'Accounts & GST Executive Financial Summary',
  accounting: 'Integrated ERP Double-Entry Accounting Stream',
  coa: 'Enterprise Chart of Accounts (Groups & Balances)',
  vouchers: 'Accounting Voucher Register',
  ledgers: 'Ledger & Statutory Book Statement',
  banking: 'Banking & Statement Reconciliation Register',
  expenses: 'Operating Expense Voucher Register',
  'gst-management': 'GST Compliance Register & Tax Slabs',
  'gst-reconciliation': 'GSTR-2B Reconciliation & Anomaly Report',
  'gst-returns': 'GSTR-1 / GSTR-3B / GSTR-9 Statutory Return Summary',
  'financial-reports': 'Statutory Financial Statements',
  'audit-trail': 'Immutable Accounting & GST Audit Trail',
  settings: 'Financial Years, Cost Centres & Budgets'
};

export const AccountsPrintModal: React.FC<AccountsPrintModalProps> = ({
  isOpen,
  onClose,
  storeProfile,
  fyFilter,
  branchName,
  fromDate,
  toDate,
  section,
  reportTab,
  gstTabView,
  ledgerMode,
  dashboard,
  coa,
  vouchers,
  ledgerData,
  banking,
  gstData,
  reportsData,
  auditLogs,
  governance
}) => {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  if (!isOpen) return null;

  const storeName = dashboard?.businessName || storeProfile?.storeName || 'PHARMA SEVEN Enterprise';
  const gstin = gstData?.gstConfigs?.[0]?.gstin || storeProfile?.gstin || 'Not Configured';
  const address = storeProfile?.address || '';
  const dl = [storeProfile?.dlNumber20B, storeProfile?.dlNumber21B].filter(Boolean).join(' / ');
  const dateRangeLabel = fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Today'}` : 'Full Financial Period';

  let subTitle = SECTION_TITLES[section] || 'Accounts & GST Report';
  if (section === 'financial-reports') {
    const map: Record<string, string> = {
      'trial-balance': 'Trial Balance (Debit vs Credit Verification)',
      pnl: 'Statement of Trading & Profit & Loss',
      'balance-sheet': 'Balance Sheet (Assets vs Liabilities & Equity)',
      'cash-flow': 'Cash Flow Statement',
      aging: 'Accounts Receivable & Payable Aging'
    };
    subTitle = map[reportTab] || subTitle;
  } else if (section === 'ledgers') {
    subTitle = `Statutory Ledger — ${ledgerMode.toUpperCase()} BOOK`;
  } else if (section === 'gst-management') {
    subTitle = `GST Register — ${gstTabView.toUpperCase()}`;
  }

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-sm flex flex-col overflow-hidden modal-print-container">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page {
              size: A4 ${orientation};
              margin: 10mm;
            }
            @media print {
              html, body {
                height: auto !important;
                min-height: 0 !important;
                overflow: visible !important;
                background: #FFFFFF !important;
                color: #000000 !important;
              }
              #root {
                display: none !important;
              }
              .modal-print-container {
                position: static !important;
                display: block !important;
                background: #FFFFFF !important;
                overflow: visible !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              .accounts-print-root, .accounts-print-root * {
                visibility: visible !important;
              }
              .accounts-print-root {
                position: static !important;
                width: 100% !important;
                max-width: none !important;
                margin: 0 !important;
                padding: 0 !important;
                box-shadow: none !important;
                border: none !important;
                overflow: visible !important;
              }
              .accounts-print-root thead {
                display: table-header-group !important;
              }
              .accounts-print-root tr {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              .no-print {
                display: none !important;
              }
            }
          `
        }}
      />

      {/* TOP TOOLBAR (HIDDEN IN PRINT) */}
      <div className="bg-[#003F46] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-teal-800 no-print shrink-0 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
            <FileText className="w-5 h-5 text-teal-200" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold">Accounts &amp; GST Print Preview Studio</h3>
            <p className="text-[11px] text-teal-200">{subTitle} • {fyFilter}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#002D32] rounded-xl p-1 text-xs font-bold">
            <button
              onClick={() => setOrientation('portrait')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${orientation === 'portrait' ? 'bg-[#008F91] text-white' : 'text-teal-200'}`}
            >
              A4 Portrait
            </button>
            <button
              onClick={() => setOrientation('landscape')}
              className={`px-3 py-1 rounded-lg cursor-pointer ${orientation === 'landscape' ? 'bg-[#008F91] text-white' : 'text-teal-200'}`}
            >
              A4 Landscape
            </button>
          </div>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-[#16B8B0] hover:bg-[#129b94] text-[#00262A] rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF Now</span>
          </button>

          <button
            onClick={onClose}
            className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* SCROLLABLE PAPER SHEET PREVIEW */}
      <div className="flex-1 overflow-auto p-3 sm:p-8 flex justify-start sm:justify-center bg-slate-800/40 print:p-0 print:bg-white print:block print:overflow-visible">
        <div
          className={`accounts-print-root bg-white text-slate-900 shadow-2xl border border-slate-300 p-6 sm:p-8 w-full ${
            orientation === 'landscape' ? 'max-w-[297mm]' : 'max-w-[210mm]'
          } h-fit text-xs`}
        >
          {/* LETTERHEAD */}
          <div className="border-b-2 border-[#003F46] pb-3 mb-4 flex flex-wrap justify-between items-start gap-4">
            <div>
              <h1 className="text-lg font-black text-[#003F46] uppercase tracking-tight">{storeName}</h1>
              {address && <p className="text-[11px] text-slate-600">{address}</p>}
              <p className="text-[11px] text-slate-700 font-semibold mt-0.5">
                GSTIN: <span className="font-mono">{gstin}</span>
                {dl ? ` • Drug Lic: ${dl}` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold uppercase text-[#008F91]">{subTitle}</p>
              <p className="text-[11px] text-slate-600 font-semibold">
                FY: {fyFilter} • {branchName || 'All Branches Consolidated'}
              </p>
              <p className="text-[10px] text-slate-500">
                Period: {dateRangeLabel} • Printed: {new Date().toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* 1. DASHBOARD */}
          {section === 'dashboard' && dashboard && (
            <div className="space-y-4">
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-3 py-2 text-left">Financial Indicator</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Amount (INR)</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Total Sales Revenue (Retail + B2B)', dashboard.kpis.totalSales, `Retail ${formatInr(dashboard.kpis.retailSales)} + B2B ${formatInr(dashboard.kpis.b2bSales)}`],
                    ['Total Purchases (GRN)', dashboard.kpis.totalPurchases, `Closing Stock: ${formatInr(dashboard.kpis.closingStock)}`],
                    ['Gross Profit', dashboard.kpis.grossProfit, 'Sales minus Purchase Cost'],
                    ['Total Operating Expenses', dashboard.kpis.totalExpenses, 'Posted Operating Vouchers'],
                    ['Net Profit / (Loss)', dashboard.kpis.netProfit, 'Net Bottom-line'],
                    ['Cash in Hand (Counter 1001)', dashboard.kpis.cashInHand, 'Ledger Cash Balance'],
                    ['Bank Balance (All Linked Banks)', dashboard.kpis.bankBalance, 'Bank Ledger Balance'],
                    ['Accounts Receivable', dashboard.kpis.receivables, 'Customers & B2B Retailers'],
                    ['Accounts Payable', dashboard.kpis.payables, 'Suppliers & Distributors'],
                    ['Output GST Collected', dashboard.kpis.gstOutput, 'CGST + SGST + IGST'],
                    ['Input GST Credit (ITC)', dashboard.kpis.gstInput, 'Eligible Purchase ITC'],
                    ['Net GST Liability', dashboard.kpis.netGstLiability, 'Output minus Eligible ITC']
                  ].map(([k, v, note]) => (
                    <tr key={String(k)}>
                      <td className="border border-slate-300 px-3 py-1.5 font-bold">{k}</td>
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-mono font-bold">{formatInr(Number(v))}</td>
                      <td className="border border-slate-300 px-3 py-1.5 text-slate-600">{note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 2 & 4 & 7. VOUCHERS / ACCOUNTING / EXPENSES */}
          {(section === 'accounting' || section === 'vouchers' || section === 'expenses') && (
            <table className="w-full border-collapse border border-slate-300 text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Voucher #</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Type</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Narration</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Debit (₹)</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Credit (₹)</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">{new Date(v.voucherDate).toLocaleDateString('en-IN')}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">{v.voucherNumber}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">{v.voucherType}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{v.narration}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(v.totalDebit)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(v.totalCredit)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{v.status}</td>
                  </tr>
                ))}
                {vouchers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="border border-slate-300 px-3 py-6 text-center text-slate-500">
                      No vouchers match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {/* 3. CHART OF ACCOUNTS */}
          {section === 'coa' && (
            <table className="w-full border-collapse border border-slate-300 text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Code</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Ledger Account Head</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Nature</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Total Debit</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Total Credit</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">Closing Balance</th>
                </tr>
              </thead>
              <tbody>
                {coa.accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="border border-slate-300 px-2 py-1.5 font-mono">{acc.code}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">{acc.name}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{acc.nature}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(acc.totalDebit)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(acc.totalCredit)}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                      {formatInr(acc.currentBalance)} {acc.balanceType}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* 5. LEDGERS */}
          {section === 'ledgers' && (
            <div className="space-y-3">
              <div className="flex justify-between p-2.5 bg-slate-100 border border-slate-300 font-bold">
                <span>Total Debit: {formatInr(ledgerData?.totalDebit)}</span>
                <span>Total Credit: {formatInr(ledgerData?.totalCredit)}</span>
                <span>Closing Balance: {formatInr(ledgerData?.closingBalance)} {ledgerData?.closingType || 'DR'}</span>
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Voucher #</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Account</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Party</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Narration</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Debit</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Credit</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {(ledgerData?.entries || []).map((e: any) => (
                    <tr key={e.id}>
                      <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{new Date(e.date).toLocaleDateString('en-IN')}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{e.voucherNumber}</td>
                      <td className="border border-slate-300 px-2 py-1 font-bold">{e.accountName}</td>
                      <td className="border border-slate-300 px-2 py-1">{e.partyName}</td>
                      <td className="border border-slate-300 px-2 py-1">{e.narration}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono">{e.debit > 0 ? formatInr(e.debit) : '—'}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono">{e.credit > 0 ? formatInr(e.credit) : '—'}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">
                        {formatInr(e.runningBalance)} {e.balanceType}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. BANKING */}
          {section === 'banking' && banking && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Cash in Hand</p><p className="font-bold">{formatInr(banking.cashInHand)}</p></div>
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Bank Balance</p><p className="font-bold">{formatInr(banking.totalBankBalance)}</p></div>
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Reconciled</p><p className="font-bold">{formatInr(banking.reconciledBalance)}</p></div>
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Unreconciled Count</p><p className="font-bold">{banking.unreconciledCount}</p></div>
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Voucher #</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Party / Narration</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Deposit (Dr)</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Withdrawal (Cr)</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Bank Ref</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Reconciled</th>
                  </tr>
                </thead>
                <tbody>
                  {banking.transactions?.map((t: any) => (
                    <tr key={t.id}>
                      <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{new Date(t.date).toLocaleDateString('en-IN')}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{t.voucherNumber}</td>
                      <td className="border border-slate-300 px-2 py-1">{t.partyName} — {t.narration}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono">{t.debit > 0 ? formatInr(t.debit) : '—'}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono">{t.credit > 0 ? formatInr(t.credit) : '—'}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{t.bankRefNumber || '—'}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{t.isReconciled ? 'Yes' : 'Pending'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 8. GST MANAGEMENT */}
          {section === 'gst-management' && gstData && (
            <div className="space-y-3">
              {gstTabView === 'rates' && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">GST Slab</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Taxable</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">CGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">SGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">IGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Total Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gstData.rateWiseBreakdown?.map((s: any) => (
                      <tr key={s.rate}>
                        <td className="border border-slate-300 px-2 py-1.5 font-bold">{s.rate}% Slab</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(s.taxable)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(s.cgst)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(s.sgst)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(s.igst)}</td>
                        <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">{formatInr(s.totalTax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {gstTabView === 'hsn' && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">HSN</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Description</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Rate</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Taxable</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">CGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">SGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">IGST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Total Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gstData.hsnSummary?.map((h: any) => (
                      <tr key={h.hsn}>
                        <td className="border border-slate-300 px-2 py-1 font-mono font-bold">{h.hsn}</td>
                        <td className="border border-slate-300 px-2 py-1">{h.description}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right">{h.gstRate}%</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(h.taxableVal)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(h.cgst)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(h.sgst)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(h.igst)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{formatInr(h.totalTax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {gstTabView === 'sales' && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Invoice #</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Party / GSTIN</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Type</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Taxable</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">GST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Invoice Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gstData.salesRegister?.map((s: any) => (
                      <tr key={s.id}>
                        <td className="border border-slate-300 px-2 py-1 font-mono font-bold">{s.invoiceNumber}</td>
                        <td className="border border-slate-300 px-2 py-1">{s.date}</td>
                        <td className="border border-slate-300 px-2 py-1">{s.partyName} ({s.partyGstin})</td>
                        <td className="border border-slate-300 px-2 py-1">{s.classification}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(s.taxableAmount)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr((s.cgst || 0) + (s.sgst || 0) + (s.igst || 0))}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{formatInr(s.invoiceTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {gstTabView === 'purchases' && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">GRN / Invoice #</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Supplier / GSTIN</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">ITC Status</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Taxable</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Input GST</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gstData.purchaseRegister?.map((p: any) => (
                      <tr key={p.id}>
                        <td className="border border-slate-300 px-2 py-1 font-mono font-bold">{p.grnNumber} / {p.invoiceNumber}</td>
                        <td className="border border-slate-300 px-2 py-1">{p.date}</td>
                        <td className="border border-slate-300 px-2 py-1">{p.supplierName} ({p.supplierGstin})</td>
                        <td className="border border-slate-300 px-2 py-1">{p.itcStatus}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(p.taxableAmount)}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr((p.cgst || 0) + (p.sgst || 0) + (p.igst || 0))}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{formatInr(p.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* 9. GST RECONCILIATION */}
          {section === 'gst-reconciliation' && gstData && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Eligible 2B Matched</p><p className="font-bold">{gstData.reconciliation?.matchedCount || 0} ({formatInr(gstData.gstr3bSummary?.totalEligibleItc)})</p></div>
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Ineligible / Review</p><p className="font-bold">{gstData.reconciliation?.reviewCount || 0} ({formatInr(gstData.gstr3bSummary?.totalIneligibleItc)})</p></div>
                <div className="border border-slate-300 p-2"><p className="text-[10px]">Anomalies Detected</p><p className="font-bold">{gstData.reconciliation?.anomalies?.length || 0}</p></div>
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Alert Type</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Reference</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {(gstData.reconciliation?.anomalies || []).map((a: any, i: number) => (
                    <tr key={i}>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold">{a.type}</td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">{a.reference}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{a.detail}</td>
                    </tr>
                  ))}
                  {!gstData.reconciliation?.anomalies?.length && (
                    <tr><td colSpan={3} className="border border-slate-300 px-3 py-4 text-center">Zero mismatches or duplicate invoices detected.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 10. GST RETURNS */}
          {section === 'gst-returns' && gstData && (
            <div className="space-y-4">
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-3 py-1.5 text-left">GSTR-1 / GSTR-3B Section</th>
                    <th className="border border-slate-300 px-3 py-1.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="border border-slate-300 px-3 py-1.5">4A B2B Taxable Supplies ({gstData.gstr1Summary?.b2bCount} inv)</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(gstData.gstr1Summary?.b2bTaxable)}</td></tr>
                  <tr><td className="border border-slate-300 px-3 py-1.5">7 B2CS Retail Taxable Supplies ({gstData.gstr1Summary?.b2csCount} inv)</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(gstData.gstr1Summary?.b2csTaxable)}</td></tr>
                  <tr><td className="border border-slate-300 px-3 py-1.5">3.1 Outward Tax Liability (CGST + SGST + IGST)</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono font-bold">{formatInr(gstData.gstr3bSummary?.outwardTotalTax)}</td></tr>
                  <tr><td className="border border-slate-300 px-3 py-1.5">4A Eligible Input Tax Credit (ITC)</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(gstData.gstr3bSummary?.totalEligibleItc)}</td></tr>
                  <tr className="bg-slate-100 font-extrabold"><td className="border border-slate-300 px-3 py-2">6.1 Net GST Payable in Cash / Challan</td><td className="border border-slate-300 px-3 py-2 text-right font-mono">{formatInr(gstData.gstr3bSummary?.netTaxPayable)}</td></tr>
                </tbody>
              </table>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Return</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Period</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">ARN / IRN</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Net Amount</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {gstData.filings?.map((f: any) => (
                    <tr key={f.id}>
                      <td className="border border-slate-300 px-2 py-1 font-bold">{f.returnType}</td>
                      <td className="border border-slate-300 px-2 py-1">{f.period} ({f.financialYear})</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono">{f.arnOrIrn}</td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(f.netPaid)}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{f.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 11. FINANCIAL REPORTS */}
          {section === 'financial-reports' && reportsData && (
            <div className="space-y-4">
              {reportTab === 'trial-balance' && (
                <table className="w-full border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Code</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Ledger Account</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-left">Group</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Debit (₹)</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Credit (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportsData.trialBalance?.rows?.map((r: any) => (
                      <tr key={r.code || r.id}>
                        <td className="border border-slate-300 px-2 py-1 font-mono">{r.code}</td>
                        <td className="border border-slate-300 px-2 py-1 font-bold">{r.accountName || r.name}</td>
                        <td className="border border-slate-300 px-2 py-1">{r.groupName || r.group}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{r.debit > 0 ? formatInr(r.debit) : '—'}</td>
                        <td className="border border-slate-300 px-2 py-1 text-right font-mono">{r.credit > 0 ? formatInr(r.credit) : '—'}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-extrabold">
                      <td colSpan={3} className="border border-slate-300 px-2 py-2 text-right">GRAND TOTAL ({reportsData.trialBalance?.isBalanced ? 'BALANCED' : 'UNBALANCED'})</td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono">{formatInr(reportsData.trialBalance?.totalDebit)}</td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono">{formatInr(reportsData.trialBalance?.totalCredit)}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {reportTab === 'pnl' && (
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-3 py-1.5 text-left">Particulars</th>
                      <th className="border border-slate-300 px-3 py-1.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="border border-slate-300 px-3 py-1.5">Retail POS Sales</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(reportsData.profitAndLoss?.retailSales)}</td></tr>
                    <tr><td className="border border-slate-300 px-3 py-1.5">Wholesale / B2B Sales</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(reportsData.profitAndLoss?.b2bSales)}</td></tr>
                    <tr><td className="border border-slate-300 px-3 py-1.5">Less: Sales Returns &amp; Credit Notes</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">-{formatInr(reportsData.profitAndLoss?.salesReturns)}</td></tr>
                    <tr className="bg-slate-50 font-bold"><td className="border border-slate-300 px-3 py-1.5">Net Operating Revenue</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(reportsData.profitAndLoss?.netRevenue)}</td></tr>
                    <tr><td className="border border-slate-300 px-3 py-1.5">Less: Cost of Goods Sold (Purchases - Closing Stock)</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">-{formatInr(reportsData.profitAndLoss?.cogs)}</td></tr>
                    <tr className="bg-slate-50 font-bold"><td className="border border-slate-300 px-3 py-1.5">Gross Profit</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatInr(reportsData.profitAndLoss?.grossProfit)}</td></tr>
                    {reportsData.profitAndLoss?.expenseLines?.map((e: any) => (
                      <tr key={e.name}><td className="border border-slate-300 px-3 py-1.5 pl-6">Expense: {e.name}</td><td className="border border-slate-300 px-3 py-1.5 text-right font-mono">-{formatInr(e.amount)}</td></tr>
                    ))}
                    <tr className="bg-slate-100 font-extrabold text-sm"><td className="border border-slate-300 px-3 py-2">NET PROFIT / (LOSS)</td><td className="border border-slate-300 px-3 py-2 text-right font-mono">{formatInr(reportsData.profitAndLoss?.netProfit)}</td></tr>
                  </tbody>
                </table>
              )}

              {reportTab === 'balance-sheet' && (
                <div className="grid grid-cols-2 gap-4">
                  <table className="w-full border-collapse border border-slate-300 text-[11px] h-fit">
                    <thead><tr className="bg-slate-100"><th className="border border-slate-300 px-2 py-1.5 text-left">Liabilities &amp; Equity</th><th className="border border-slate-300 px-2 py-1.5 text-right">Amount</th></tr></thead>
                    <tbody>
                      {reportsData.balanceSheet?.liabilitiesAndEquity?.map((l: any) => (
                        <tr key={l.name}><td className="border border-slate-300 px-2 py-1">{l.name}</td><td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(l.amount)}</td></tr>
                      ))}
                      <tr className="bg-slate-100 font-bold"><td className="border border-slate-300 px-2 py-1.5">Total Liabilities &amp; Equity</td><td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(reportsData.balanceSheet?.totalLiabilitiesAndEquity)}</td></tr>
                    </tbody>
                  </table>
                  <table className="w-full border-collapse border border-slate-300 text-[11px] h-fit">
                    <thead><tr className="bg-slate-100"><th className="border border-slate-300 px-2 py-1.5 text-left">Assets &amp; Inventory</th><th className="border border-slate-300 px-2 py-1.5 text-right">Amount</th></tr></thead>
                    <tbody>
                      {reportsData.balanceSheet?.assets?.map((a: any) => (
                        <tr key={a.name}><td className="border border-slate-300 px-2 py-1">{a.name}</td><td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatInr(a.amount)}</td></tr>
                      ))}
                      <tr className="bg-slate-100 font-bold"><td className="border border-slate-300 px-2 py-1.5">Total Assets</td><td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(reportsData.balanceSheet?.totalAssets)}</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              {reportTab === 'cash-flow' && (
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <tbody>
                    <tr><td className="border border-slate-300 px-3 py-2">Operating Cash &amp; Bank Inflows</td><td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold">+{formatInr(reportsData.cashFlow?.operatingInflows)}</td></tr>
                    <tr><td className="border border-slate-300 px-3 py-2">Operating Cash &amp; Bank Outflows</td><td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold">-{formatInr(reportsData.cashFlow?.operatingOutflows)}</td></tr>
                    <tr className="bg-slate-100 font-extrabold"><td className="border border-slate-300 px-3 py-2">Net Cash Flow Generated</td><td className="border border-slate-300 px-3 py-2 text-right font-mono">{formatInr(reportsData.cashFlow?.netOperatingCashFlow)}</td></tr>
                  </tbody>
                </table>
              )}

              {reportTab === 'aging' && (
                <div className="grid grid-cols-2 gap-4">
                  <table className="w-full border-collapse border border-slate-300 text-[11px] h-fit">
                    <thead><tr className="bg-slate-100"><th className="border border-slate-300 px-2 py-1.5 text-left">Receivable Party</th><th className="border border-slate-300 px-2 py-1.5 text-right">Due Amount</th></tr></thead>
                    <tbody>
                      {reportsData.outstanding?.receivables?.map((r: any) => (
                        <tr key={r.id}><td className="border border-slate-300 px-2 py-1">{r.name} ({r.type})</td><td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{formatInr(r.amount)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <table className="w-full border-collapse border border-slate-300 text-[11px] h-fit">
                    <thead><tr className="bg-slate-100"><th className="border border-slate-300 px-2 py-1.5 text-left">Payable Supplier</th><th className="border border-slate-300 px-2 py-1.5 text-right">Due Amount</th></tr></thead>
                    <tbody>
                      {reportsData.outstanding?.payables?.map((p: any) => (
                        <tr key={p.id}><td className="border border-slate-300 px-2 py-1">{p.name} ({p.gstin})</td><td className="border border-slate-300 px-2 py-1 text-right font-mono font-bold">{formatInr(p.amount)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 12. AUDIT TRAIL */}
          {section === 'audit-trail' && (
            <table className="w-full border-collapse border border-slate-300 text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Timestamp</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Actor / Role</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Action</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Module</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{new Date(l.time).toLocaleString('en-IN')}</td>
                    <td className="border border-slate-300 px-2 py-1">{l.actor} ({l.actorType})</td>
                    <td className="border border-slate-300 px-2 py-1 font-bold">{l.action}</td>
                    <td className="border border-slate-300 px-2 py-1">{l.module}</td>
                    <td className="border border-slate-300 px-2 py-1">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* 13. SETTINGS */}
          {section === 'settings' && governance && (
            <div className="space-y-4">
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Financial Year</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Period Range</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Lock Status</th>
                  </tr>
                </thead>
                <tbody>
                  {governance.financialYears?.map((fy: any) => (
                    <tr key={fy.id}>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold">{fy.fyCode}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{new Date(fy.startDate).toLocaleDateString('en-IN')} to {new Date(fy.endDate).toLocaleDateString('en-IN')}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{fy.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Cost Centre / Budget</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Type</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Allocated</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">Utilized</th>
                  </tr>
                </thead>
                <tbody>
                  {governance.costCentres?.map((c: any) => (
                    <tr key={c.id}>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold">{c.name} ({c.code})</td>
                      <td className="border border-slate-300 px-2 py-1.5">{c.recordType}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(c.allocatedAmt)}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatInr(c.utilizedAmt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* SIGNATORY FOOTER */}
          <div className="mt-8 pt-4 border-t border-slate-300 flex justify-between text-[10px] text-slate-500">
            <span>Generated by PHARMA SEVEN Smart ERP (CODESSEVEN)</span>
            <span>Authorised Signatory / Chartered Accountant Verification</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
