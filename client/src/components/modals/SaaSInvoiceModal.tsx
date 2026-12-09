// PHARMA SEVEN - Official SaaS Subscription & Provisioning Tax Invoice Modal
// Product of CODESSEVEN | Statutory GST HSN/SAC 998314 Compliant
// Displays official billing receipt for any registered client (Trial or Paid) with Onboarding Agent Attribution

import React from 'react';
import { Printer, X, Download, ShieldCheck, CheckCircle2, Copy, Sparkles, Building2, User, FileText, Share2 } from 'lucide-react';
import type { Tenant } from '../../types';

interface SaaSInvoiceModalProps {
  tenant: Tenant | null;
  isOpen: boolean;
  onClose: () => void;
}

export const SaaSInvoiceModal: React.FC<SaaSInvoiceModalProps> = ({
  tenant,
  isOpen,
  onClose
}) => {
  const [copyFeedback, setCopyFeedback] = React.useState<string | null>(null);

  if (!isOpen || !tenant) return null;

  const inv = tenant.saasInvoice || {
    invoiceNumber: `PH7-INV-2026-${tenant.tenantCode.replace('TNT-', '')}`,
    invoiceDate: tenant.createdAt,
    planName: tenant.currentPlan?.planName || 'Retail Chemist Enterprise',
    planCode: tenant.currentPlan?.planCode || 'RETAIL_ENTERPRISE',
    amount: (tenant.daysLeft || 0) <= 14 ? 0 : 9999,
    baseAmount: (tenant.daysLeft || 0) <= 14 ? 0 : 9999,
    taxAmount: (tenant.daysLeft || 0) <= 14 ? 0 : 1800,
    totalAmount: (tenant.daysLeft || 0) <= 14 ? 0 : 11799,
    paymentMode: (tenant.daysLeft || 0) <= 14 ? 'FREE_TRIAL_PROVISION' : 'SaaS_COMMERCIAL_BILLING',
    paymentStatus: 'SUCCESS',
    sacCode: '998314',
    currency: 'INR',
    licenseKey: tenant.license?.licenseKey || 'PH7-LIC-ACTIVE',
    durationDays: tenant.currentPlan?.durationDays || 365,
    registeredBy: tenant.registeredBy?.name || 'CODESSEVEN Master Authority (Root Admin)',
    registeredByRole: tenant.registeredBy?.role || 'ROOT_SUPER_ADMIN',
    registeredByEmail: tenant.registeredBy?.email || 'admin@codesseven.com',
    issuedAt: tenant.createdAt
  };

  const isTrial = inv.paymentMode === 'FREE_TRIAL_PROVISION' || inv.totalAmount === 0 || (tenant.daysLeft || 0) <= 14;
  const invDate = new Date(inv.invoiceDate || tenant.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleCopyWhatsApp = () => {
    const originHost = typeof window !== 'undefined' && !window.location.origin.includes('127.0.0.1') && !window.location.origin.includes('localhost')
      ? `${window.location.origin}/#/login`
      : 'https://pharmaseven-erp.onrender.com/#/login';
    const text = `*PHARMA SEVEN - SaaS SUBSCRIPTION INVOICE*\n` +
      `Invoice No: ${inv.invoiceNumber}\n` +
      `Store: ${tenant.businessName} (${tenant.tenantCode})\n` +
      `Sector: ${tenant.businessType || 'Pharmacy ERP'}\n` +
      `Plan: ${inv.planName} (${inv.durationDays || 7} Days)\n` +
      `License Key: ${inv.licenseKey || tenant.license?.licenseKey}\n` +
      `Amount: ₹${Number(inv.totalAmount).toLocaleString('en-IN')}${isTrial ? ' (100% Free Trial Provision)' : ''}\n` +
      `Status: PAID / CLEARED\n` +
      `Onboarded By: ${inv.registeredBy}\n` +
      `Login URL: ${originHost}\n` +
      `Support: billing@codesseven.com | +91 98220 77889`;

    navigator.clipboard.writeText(text);
    setCopyFeedback('Invoice receipt copied for WhatsApp!');
    setTimeout(() => setCopyFeedback(null), 3000);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[70] animate-fadeIn font-sans overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-y-auto my-6 max-h-[92dvh] modal-responsive-panel">
        
        {/* ACTION TOOLBAR (Hidden during print) */}
        <div className="print:hidden px-6 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-bold tracking-wider uppercase text-teal-300">
              CODESSEVEN Enterprise SaaS Billing &amp; Tax Invoice
            </span>
          </div>

          <div className="flex items-center gap-2">
            {copyFeedback && (
              <span className="text-[11px] font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-lg border border-emerald-500/40 animate-fadeIn">
                ✓ {copyFeedback}
              </span>
            )}
            <button
              onClick={handleCopyWhatsApp}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Copy WhatsApp bill summary"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp Receipt</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE INVOICE CONTENT */}
        <div className="p-6 sm:p-8 space-y-6 text-slate-800 bg-white" id="saas-invoice-content">
          
          {/* HEADER: COMPANY AUTHORITY & TAX INVOICE BADGE */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b-2 border-teal-800/20">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#003F46] text-white flex items-center justify-center font-black text-lg shadow-sm">
                  P7
                </div>
                <div>
                  <h1 className="text-xl font-black text-[#003F46] tracking-tight">PHARMA SEVEN</h1>
                  <p className="text-[11px] font-bold text-[#FF8A00] tracking-wider uppercase">
                    Smart Pharmacy. Smarter Business.
                  </p>
                </div>
              </div>
              <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
                <p className="font-semibold text-slate-700">CODESSEVEN TECHNOLOGIES PRIVATE LIMITED</p>
                <p>Level 5, Cybergate Towers, Senapati Bapat Road, Pune, Maharashtra 411016</p>
                <p>Corporate CIN: <span className="font-mono text-slate-700">U72200PN2024PTC123456</span> | GSTIN: <span className="font-mono font-bold text-slate-800">27AAACC4455K1Z1</span></p>
                <p>SAC Code: <strong className="text-teal-800 font-mono">998314</strong> (Information Technology Software &amp; SaaS Cloud Services)</p>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                isTrial
                  ? 'bg-teal-100 text-teal-900 border border-teal-300'
                  : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
              }`}>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{isTrial ? '7-Day Free Trial Provision' : 'Paid SaaS Commercial Invoice'}</span>
              </span>
              <p className="text-xs text-slate-500 pt-1 font-mono">
                Invoice No: <strong className="text-slate-900 font-bold">{inv.invoiceNumber}</strong>
              </p>
              <p className="text-xs text-slate-500 font-mono">
                Date of Issue: <strong className="text-slate-800">{invDate}</strong>
              </p>
              <p className="text-[11px] text-slate-500">
                Payment Status: <strong className="text-emerald-700 font-bold uppercase">PAID / ZERO DUE</strong>
              </p>
            </div>
          </div>

          {/* TWO COLUMN DETAILS: BILLED TO & ONBOARDING DESK */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* CLIENT / BILLED TO */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-teal-700" />
                  <span>Billed To Client Enterprise</span>
                </span>
                <span className="font-mono text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                  {tenant.tenantCode}
                </span>
              </div>
              <p className="font-black text-sm text-slate-900">{tenant.businessName}</p>
              <p className="text-slate-600 font-medium">Proprietor / Pharmacist: <strong className="text-slate-800">{tenant.ownerName}</strong></p>
              <p className="text-slate-600">Address: {tenant.address || 'Commercial Center'}, {tenant.city || 'Pune'}, {tenant.state || 'Maharashtra'} - {tenant.pincode || '411001'}</p>
              <p className="text-slate-600">Phone: {tenant.primaryPhone} | Email: {tenant.primaryEmail}</p>
              <div className="pt-1 flex flex-wrap gap-2 text-[11px]">
                <span className="text-slate-600 font-mono">GSTIN: <strong>{tenant.gstin || '27AABCA1234D1Z5'}</strong></span>
                <span className="text-slate-600 font-mono">DL 20B/21B: <strong>{tenant.pharmacyDetails?.drugLicence20B || tenant.distributorDetails?.drugLicence20B || 'MH-MZ4-20B-ACTIVE'}</strong></span>
              </div>
            </div>

            {/* ONBOARDING AUTHORITY / REGISTERED BY */}
            <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-2 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-teal-200/60">
                <span className="text-[10px] font-bold text-teal-900 uppercase tracking-wider flex items-center gap-1">
                  <User className="w-3 h-3 text-[#FF8A00]" />
                  <span>Onboarding &amp; Registration Desk</span>
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-teal-700 text-white">
                  VERIFIED DESK
                </span>
              </div>

              <div>
                <p className="text-[10px] text-teal-800 font-bold uppercase tracking-wide">Registered &amp; Provisioned By:</p>
                <p className="text-sm font-black text-[#003F46] flex items-center gap-1.5">
                  <span>{inv.registeredBy}</span>
                </p>
                <p className="text-[11px] text-teal-700 font-medium mt-0.5">
                  Authority Role: <strong className="font-semibold text-slate-800">{inv.registeredByRole || 'ROOT_SUPER_ADMIN'}</strong>
                </p>
                <p className="text-[11px] text-teal-700 font-mono">
                  Official Email: <span className="text-slate-700">{inv.registeredByEmail || 'admin@codesseven.com'}</span>
                </p>
              </div>

              <div className="p-2 bg-white/80 rounded-xl border border-teal-200/80 text-[11px] text-slate-700 space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Business Segment:</span>
                  <strong className="text-teal-900 font-bold uppercase">{tenant.businessType || 'RETAIL PHARMACY'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">License Validity:</span>
                  <strong className="text-emerald-700">{inv.durationDays || 365} Days ({isTrial ? 'Trial Allocation' : 'Commercial'})</strong>
                </div>
              </div>
            </div>
          </div>

          {/* SUBSCRIPTION LINE ITEMS TABLE */}
          <div className="rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#003F46] text-white font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Service / Subscription Description</th>
                  <th className="px-4 py-3">SAC Code</th>
                  <th className="px-4 py-3 text-center">Duration</th>
                  <th className="px-4 py-3 text-right">Base Fee</th>
                  <th className="px-4 py-3 text-right">Discount / Waiver</th>
                  <th className="px-4 py-3 text-right">Taxable Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="px-4 py-3.5 font-bold text-slate-400">01</td>
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{inv.planName}</p>
                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                      License Key: <strong className="text-teal-800">{inv.licenseKey || tenant.license?.licenseKey || 'PH7-LIC-ACTIVE'}</strong>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Includes Multi-User Cloud ERP, 24h Encrypted Emergency POS &amp; CDSCO Regulatory Registers
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">998314</td>
                  <td className="px-4 py-3.5 text-center font-bold text-slate-800">
                    {inv.durationDays || 365} Days
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-800">
                    ₹{isTrial ? '9,999.00' : Number(inv.baseAmount || 9999).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-600">
                    {isTrial ? '-₹9,999.00 (100% Trial)' : '₹0.00'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                    ₹{isTrial ? '0.00' : Number(inv.baseAmount || 9999).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* BILL TOTALS CALCULATION */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs">
              <div className="text-[11px] text-slate-500 space-y-1">
                <p>Payment Mode: <strong className="font-mono text-slate-800 font-bold uppercase">{inv.paymentMode}</strong></p>
                <p>Statutory Tax: GST @ 18% (CGST 9% + SGST 9%) under SAC 998314</p>
                <p className="font-mono">Transaction Ref: <strong>{inv.invoiceNumber}</strong></p>
              </div>

              <div className="w-full sm:w-64 space-y-1.5 text-right">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-mono">₹{isTrial ? '0.00' : Number(inv.baseAmount || 9999).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>CGST (9%):</span>
                  <span className="font-mono">₹{isTrial ? '0.00' : (Number(inv.taxAmount || 1800) / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST (9%):</span>
                  <span className="font-mono">₹{isTrial ? '0.00' : (Number(inv.taxAmount || 1800) / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-black text-sm pt-2 border-t border-slate-300 text-[#003F46]">
                  <span>Total Amount Paid:</span>
                  <span className="font-mono text-base text-emerald-700">
                    ₹{isTrial ? '0.00' : Number(inv.totalAmount || 11799).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                {isTrial && (
                  <p className="text-[10px] text-teal-800 font-bold">
                    ✓ 100% Free Promotional Trial Provision
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* FOOTER: STATUTORY DECLARATION & DIGITAL SIGNATURE */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-[11px] font-semibold text-slate-700">
                This is a computer-generated tax invoice &amp; SaaS license allocation receipt.
              </p>
              <p className="text-[10px] text-slate-400">
                Issued under the authority of CODESSEVEN Technologies Pvt Ltd • CDSCO &amp; GST Rule Compliant.
              </p>
            </div>

            <div className="text-center sm:text-right space-y-1">
              <div className="inline-block border-b-2 border-slate-400 pb-1 px-4">
                <span className="text-xs font-mono font-bold text-teal-900 tracking-wider">
                  CODESSEVEN DIGITAL DESK
                </span>
              </div>
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                Authorized Signatory &amp; License Authority
              </p>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
