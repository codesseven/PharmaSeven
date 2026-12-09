// PHARMA SEVEN - Standard A4 Tax Invoice Modal
// A Product by CODESSEVEN | Statutory GST & Drug Rule Compliant
// Dynamically branded per client Medical Store Profile (Custom Logo, Store Name, DL, UPI QR)

import React, { useState, useEffect, useMemo } from 'react';
import { Printer, X, ShieldCheck, QrCode } from 'lucide-react';
import type { Invoice } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { generateUpiQrDataUrl } from '../../utils/upiQr';
import { isExeDesktopApp, matchesShortcut, useDesktopShortcutMap } from '../../utils/desktopShortcuts';
import { getTrustedDate, formatTrustedDate, formatTrustedTime } from '../../utils/trustedClock';

interface StandardInvoiceModalProps {
  invoice: Invoice | null;
  isOpen: boolean;
  onClose: () => void;
}

export const StandardInvoiceModal: React.FC<StandardInvoiceModalProps> = ({
  invoice,
  isOpen,
  onClose
}) => {
  const { storeProfile } = useAuth();
  const isExe = isExeDesktopApp();
  const shortcutMap = useDesktopShortcutMap();
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [logoLoadError, setLogoLoadError] = useState(false);

  useEffect(() => {
    setLogoLoadError(false);
  }, [isOpen, storeProfile.logoUrl]);

  useEffect(() => {
    if (!isOpen || !invoice) {
      setUpiQrDataUrl('');
      return;
    }
    let active = true;
    if (storeProfile.upiId && storeProfile.printUpiQrOnA4 !== false) {
      const isDynamic = storeProfile.upiDynamicAmount !== false;
      generateUpiQrDataUrl(
        {
          upiId: storeProfile.upiId,
          payeeName: storeProfile.upiPayeeName || storeProfile.storeName,
          amount: isDynamic ? Number(invoice.grandTotal || 0) : undefined,
          transactionNote: `Inv ${invoice.invoiceNumber || ''}`
        },
        { width: 140 }
      ).then((url) => {
        if (active) setUpiQrDataUrl(url);
      }).catch(() => {
        if (active) setUpiQrDataUrl('');
      });
    } else {
      setUpiQrDataUrl('');
    }
    return () => {
      active = false;
    };
  }, [isOpen, storeProfile.upiId, storeProfile.upiPayeeName, storeProfile.storeName, storeProfile.upiDynamicAmount, storeProfile.printUpiQrOnA4, invoice?.grandTotal, invoice?.invoiceNumber]);

  const termsList = useMemo(() => {
    if (storeProfile.receiptCustomTerms && storeProfile.receiptCustomTerms.trim()) {
      return storeProfile.receiptCustomTerms
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
    }
    const list: string[] = [];
    if (storeProfile.returnPolicyTerms) {
      list.push(storeProfile.returnPolicyTerms);
    } else {
      list.push('1. Goods once sold will only be accepted within 7 days with intact strip/packaging.');
    }
    list.push('2. Prescription is mandatory for Schedule H & H1 medications.');
    list.push('3. Keep medicines away from direct sunlight & moisture.');
    if (storeProfile.thermalFooter) {
      list.push(storeProfile.thermalFooter);
    }
    return list;
  }, [storeProfile.receiptCustomTerms, storeProfile.returnPolicyTerms, storeProfile.thermalFooter]);

  useEffect(() => {
    if (!isOpen || !invoice || !isExe) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || matchesShortcut(e, shortcutMap.receipt_print)) {
        e.preventDefault();
        e.stopPropagation();
        window.print();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        setTimeout(() => window.dispatchEvent(new CustomEvent('pos-focus-barcode')), 30);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, invoice, isExe, shortcutMap, onClose]);

  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const parsedDate = invoice.date ? new Date(invoice.date) : getTrustedDate();
  const safeDate = isNaN(parsedDate.getTime()) ? getTrustedDate() : parsedDate;
  const invoiceDate = formatTrustedDate(safeDate, {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const invoiceTime = formatTrustedTime(safeDate, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-2 sm:p-4 overflow-hidden print:static print:inset-auto print:block print:p-0 print:bg-transparent print:overflow-visible">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[94vh] border border-slate-200 overflow-hidden flex flex-col my-auto animate-in fade-in zoom-in-95 duration-150 print:max-w-none print:max-h-none print:rounded-none print:border-none print:shadow-none print:overflow-visible">
        {/* Top Control Bar */}
        <div className="px-5 py-3 bg-[#003F46] text-white flex items-center justify-between shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#16B8B0] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">Standard GST Tax Invoice (A4)</h3>
              <p className="text-[11px] text-teal-200 truncate">
                {storeProfile.storeName} • Invoice #{invoice.invoiceNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close invoice modal"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* A4 Invoice Preview Body (block scroll wrapper preserves top & bottom padding cleanly) */}
        <div className="p-4 sm:p-6 bg-slate-100/80 overflow-y-auto flex-1 min-h-0 modal-print-container">
          <div className="printable-area a4-invoice mx-auto bg-white p-5 sm:p-6 w-full max-w-3xl border border-slate-300 shadow-sm text-slate-800 font-sans text-xs leading-normal">
            {/* Header with Client Medical Store Logo & PharmaSeven Co-Branding */}
            <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#008F91]">
              <div className="flex flex-col gap-0.5 max-w-sm">
                {/* Custom Store Logo if uploaded & loaded cleanly */}
                {storeProfile.logoUrl && storeProfile.printCustomLogo && !logoLoadError ? (
                  <>
                    <div className="flex items-center gap-2.5 mb-1">
                      <img
                        src={storeProfile.logoUrl}
                        alt={storeProfile.storeName}
                        onError={() => setLogoLoadError(true)}
                        className="h-11 w-auto max-w-[140px] object-contain object-left rounded-md"
                      />
                      <div className="border-l border-slate-300 pl-2.5">
                        <p className="text-[9px] font-bold text-teal-800 uppercase tracking-tight">
                          PHARMA SEVEN
                        </p>
                        <p className="text-[8px] text-slate-400">Powered by Codesseven</p>
                      </div>
                    </div>
                    <h2 className="text-sm font-black text-[#003F46] tracking-tight">
                      {storeProfile.storeName}
                    </h2>
                  </>
                ) : (
                  <div className="flex flex-col gap-0.5 mb-0.5">
                    <h2 className="text-base font-black text-[#003F46] tracking-tight">
                      {storeProfile.storeName}
                    </h2>
                    {storeProfile.tagline && (
                      <p className="text-[10px] text-[#008F91] font-semibold">{storeProfile.tagline}</p>
                    )}
                    <p className="text-[9px] text-slate-400">Powered by PHARMA SEVEN (CODESSEVEN)</p>
                  </div>
                )}
                <p className="text-[10px] text-slate-600">
                  {storeProfile.address}, {storeProfile.city} - {storeProfile.pincode}
                </p>
                <p className="text-[10px] text-slate-600">
                  Phone: <span className="font-semibold">{storeProfile.phone}</span>
                  {storeProfile.whatsappNumber && ` | WhatsApp: ${storeProfile.whatsappNumber}`}
                </p>
              </div>

              <div className="text-right text-[11px] text-slate-600 space-y-0.5 shrink-0">
                <span className="inline-block px-2.5 py-0.5 bg-teal-50 border border-teal-200 text-teal-800 font-black rounded text-[11px] mb-1">
                  GST TAX INVOICE
                </span>
                <p className="font-bold text-slate-900">GSTIN: {storeProfile.gstin}</p>
                <p className="font-semibold text-slate-800">
                  D.L. No (20-B): {storeProfile.drugLicence20B}
                </p>
                <p className="font-semibold text-slate-800">
                  D.L. No (21-B): {storeProfile.drugLicence21B}
                </p>
                {storeProfile.fssaiNumber && (
                  <p className="text-[10px] text-slate-500">FSSAI: {storeProfile.fssaiNumber}</p>
                )}
                {storeProfile.pharmacistInCharge && (
                  <p className="text-[10px] text-slate-500">
                    Pharmacist: {storeProfile.pharmacistInCharge}
                    {storeProfile.pharmacistCouncilReg ? ` (Reg: ${storeProfile.pharmacistCouncilReg})` : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Bill Details & Customer/Doctor Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2.5 border-b border-slate-200 text-xs items-start">
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold uppercase text-slate-400">Bill To / Patient</p>
                <p className="font-bold text-sm text-slate-900">{invoice.customerName}</p>
                {invoice.customerPhone && <p className="text-slate-600">Contact: {invoice.customerPhone}</p>}
                {invoice.doctorName && (
                  <div className="mt-1 pt-1 border-t border-slate-100 text-slate-700">
                    <p><span className="font-semibold">Prescribing Doctor:</span> {invoice.doctorName}</p>
                    {invoice.doctorRegNo && <p><span className="font-semibold">Doctor Reg No:</span> {invoice.doctorRegNo}</p>}
                  </div>
                )}
              </div>

              <div className="space-y-0.5 sm:text-right">
                <p className="text-[10px] font-bold uppercase text-slate-400">Invoice Information</p>
                <p><span className="font-semibold text-slate-600">Invoice Number:</span> <span className="font-bold text-slate-900">{invoice.invoiceNumber}</span></p>
                <p><span className="font-semibold text-slate-600">Invoice Date &amp; Time:</span> <span className="font-bold text-slate-800">{invoiceDate} • {invoiceTime}</span></p>
                <p><span className="font-semibold text-slate-600">Payment Mode:</span> <span className="font-bold text-teal-700">{invoice.paymentMethod}</span></p>
                <p>
                  <span className="font-semibold text-slate-600">Payment Status:</span>{' '}
                  <span
                    className={`font-bold ${
                      String(invoice.paymentStatus || 'Paid').toLowerCase() === 'paid'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {invoice.paymentStatus || 'Paid'}
                  </span>
                </p>
              </div>
            </div>

            {/* Items Table */}
            <div className="py-2.5 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-[10px] uppercase font-bold text-slate-600 bg-slate-50">
                    <th className="py-1.5 px-2">#</th>
                    <th className="py-1.5 px-2">Description / Salt</th>
                    <th className="py-1.5 px-2">Batch</th>
                    <th className="py-1.5 px-2">Exp</th>
                    <th className="py-1.5 px-2 text-right">MRP</th>
                    <th className="py-1.5 px-2 text-center">Qty</th>
                    <th className="py-1.5 px-2 text-right">Rate</th>
                    <th className="py-1.5 px-2 text-center">GST</th>
                    <th className="py-1.5 px-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(invoice.items || []).map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-1.5 px-2 text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 px-2 font-semibold text-slate-900">{item.name}</td>
                      <td className="py-1.5 px-2 font-mono text-slate-600">{item.batchNumber || '—'}</td>
                      <td className="py-1.5 px-2 text-slate-600">{(item.expiryDate || '').slice(0, 7) || '—'}</td>
                      <td className="py-1.5 px-2 text-right text-slate-500">₹{Number(item.mrp || 0).toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-center font-bold">{item.quantity}</td>
                      <td className="py-1.5 px-2 text-right">₹{Number(item.rate || 0).toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-center text-slate-600">{Number(item.gstPercent || 0)}%</td>
                      <td className="py-1.5 px-2 text-right font-bold text-slate-900">₹{Number(item.amount || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tax & Total Summary with Dynamic UPI Payment QR */}
            <div className="pt-3 border-t-2 border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              {/* Dynamic UPI Payment QR Code */}
              {storeProfile.printUpiQrOnA4 !== false && storeProfile.upiId ? (
                <div className="flex items-center gap-3 p-2.5 bg-teal-50/50 rounded-xl border border-teal-200">
                  {upiQrDataUrl ? (
                    <img
                      src={upiQrDataUrl}
                      alt="UPI QR Code"
                      className="w-20 h-20 bg-white p-1 rounded-lg border border-slate-200 shrink-0 shadow-2xs"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-white rounded-lg flex items-center justify-center border border-slate-200 shrink-0">
                      <QrCode className="w-8 h-8 text-teal-700" />
                    </div>
                  )}
                  <div className="text-[10px] space-y-0.5 text-slate-700">
                    <p className="font-bold text-teal-900">Scan &amp; Pay via UPI</p>
                    <p className="font-mono text-teal-700 font-semibold">{storeProfile.upiId}</p>
                    <p className="text-[9px] text-slate-500">{storeProfile.upiPayeeName || storeProfile.storeName}</p>
                    <p className="text-[9px] text-slate-400">GPay • PhonePe • Paytm • BHIM</p>
                    {storeProfile.upiDynamicAmount !== false && (
                      <p className="font-bold text-slate-900 text-[11px] pt-0.5">Amount: ₹{Number(invoice.grandTotal || 0).toFixed(2)}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <p className="font-bold text-slate-700">Payment Summary</p>
                  <p className="text-slate-600">Mode: <span className="font-semibold text-slate-900">{invoice.paymentMethod}</span></p>
                  <p className="text-slate-600">Status: <span className="font-semibold text-emerald-700">{invoice.paymentStatus}</span></p>
                  {invoice.upiRef && (
                    <p className="text-[10px] font-mono text-teal-800">UTR / Ref: {invoice.upiRef}</p>
                  )}
                </div>
              )}

              {/* Invoice Calculations */}
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>₹{Number(invoice.subTotal || 0).toFixed(2)}</span>
                </div>
                {Number(invoice.discountTotal || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount:</span>
                    <span>-₹{Number(invoice.discountTotal || 0).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Amount:</span>
                  <span>₹{Number(invoice.taxableAmount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>CGST:</span>
                  <span>₹{Number(invoice.cgst || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST:</span>
                  <span>₹{Number(invoice.sgst || 0).toFixed(2)}</span>
                </div>
                {Number(invoice.roundOff || 0) !== 0 && (
                  <div className="flex justify-between text-slate-500 text-[10px]">
                    <span>Round Off:</span>
                    <span>{Number(invoice.roundOff || 0) > 0 ? `+₹${Number(invoice.roundOff || 0).toFixed(2)}` : `-₹${Math.abs(Number(invoice.roundOff || 0)).toFixed(2)}`}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-[#003F46] pt-2 border-t-2 border-slate-800">
                  <span>GRAND TOTAL:</span>
                  <span>₹{Number(invoice.grandTotal || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Signature & Statutory Verification */}
            <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-6 items-end">
              <div className="text-[9px] text-slate-600 space-y-0.5">
                <p className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">Terms &amp; Conditions:</p>
                {termsList.map((term, idx) => (
                  <p key={idx} className="leading-snug">{term}</p>
                ))}
                {storeProfile.receiptJurisdiction && (
                  <p className="text-slate-500 font-medium italic pt-0.5">{storeProfile.receiptJurisdiction}</p>
                )}
              </div>

              <div className="text-center justify-self-end">
                <div className="h-8 border-b border-slate-400 w-44 mx-auto mb-1"></div>
                <p className="text-[10px] font-bold text-slate-800">Authorized Signatory / Pharmacist</p>
                <p className="text-[9px] text-slate-500">For {storeProfile.storeName}</p>
                {storeProfile.showPharmacistOnReceipt !== false && storeProfile.pharmacistInCharge && (
                  <p className="text-[8px] text-slate-400 font-mono mt-0.5">
                    {storeProfile.pharmacistInCharge} {storeProfile.pharmacistCouncilReg ? `(${storeProfile.pharmacistCouncilReg})` : ''}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 no-print">
          <span className="text-xs text-slate-500">
            Compliant with CBIC GST E-Invoicing &amp; Drugs &amp; Cosmetics Rules 1945
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handlePrint}
              className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Invoice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
