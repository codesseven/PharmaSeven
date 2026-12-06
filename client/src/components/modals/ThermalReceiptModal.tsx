// PHARMA SEVEN - High-Speed POS Thermal Receipt Modal (80mm & 58mm Auto-Fit)
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Dynamically branded per client Medical Store Profile (Custom Logo, Store Name, DL, UPI QR, Terms)

import React, { useState, useEffect, useMemo } from 'react';
import { Printer, X, CheckCircle, FileText, Settings2, Sparkles } from 'lucide-react';
import type { Invoice } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { generateUpiQrDataUrl } from '../../utils/upiQr';
import { isExeDesktopApp, matchesShortcut, useDesktopShortcutMap } from '../../utils/desktopShortcuts';
import { getTrustedDate, formatTrustedDate, formatTrustedTime } from '../../utils/trustedClock';

interface ThermalReceiptModalProps {
  invoice: Invoice | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  invoice,
  isOpen,
  onClose
}) => {
  const { storeProfile, tenantId } = useAuth();
  const isExe = isExeDesktopApp();
  const shortcutMap = useDesktopShortcutMap();

  // Paper Width Selection: 80mm (Standard POS) vs 58mm (Compact Mobile Thermal)
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>(() => {
    try {
      const ws = localStorage.getItem(`workstation_settings_${tenantId}`);
      if (ws) {
        const parsed = JSON.parse(ws);
        if (parsed.thermalPaperSize === '58mm') return '58mm';
      }
    } catch {}
    return '80mm';
  });

  // Terms Mode: 'compact' (recommended for small rolls), 'full' (all custom terms), or 'none' (fast receipt)
  const [termsMode, setTermsMode] = useState<'compact' | 'full' | 'none'>('compact');

  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      try {
        const ws = localStorage.getItem(`workstation_settings_${tenantId}`);
        if (ws) {
          const parsed = JSON.parse(ws);
          if (parsed.thermalPaperSize === '58mm' || parsed.thermalPaperSize === '80mm') {
            setPaperWidth(parsed.thermalPaperSize);
          }
        }
      } catch {}
    }
  }, [isOpen, tenantId]);

  useEffect(() => {
    if (!isOpen || !invoice) {
      setUpiQrDataUrl('');
      return;
    }
    let active = true;
    if (storeProfile.upiId && storeProfile.printUpiQrOnThermal !== false) {
      const isDynamic = storeProfile.upiDynamicAmount !== false;
      generateUpiQrDataUrl(
        {
          upiId: storeProfile.upiId,
          payeeName: storeProfile.upiPayeeName || storeProfile.storeName,
          amount: isDynamic ? Number(invoice.grandTotal || 0) : undefined,
          transactionNote: `Bill ${invoice.invoiceNumber || ''}`
        },
        {
          width: paperWidth === '58mm' ? 100 : 130,
          margin: 1,
          darkColor: '#000000',
          lightColor: '#ffffff'
        }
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
  }, [
    isOpen,
    storeProfile.upiId,
    storeProfile.upiPayeeName,
    storeProfile.storeName,
    storeProfile.upiDynamicAmount,
    storeProfile.printUpiQrOnThermal,
    invoice?.grandTotal,
    invoice?.invoiceNumber,
    paperWidth
  ]);

  // Clean, duplicate-free terms list based on selected termsMode
  const termsList = useMemo(() => {
    if (termsMode === 'none') return [];

    let rawLines: string[] = [];
    if (storeProfile.receiptCustomTerms && storeProfile.receiptCustomTerms.trim()) {
      rawLines = storeProfile.receiptCustomTerms
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
    } else if (storeProfile.returnPolicyTerms) {
      rawLines = [storeProfile.returnPolicyTerms];
    } else {
      rawLines = ['Medicines once sold cannot be returned without original cash memo.'];
    }

    // Clean duplicate numbering and suppress duplicate lines
    const cleaned = rawLines.map((line) => line.replace(/^\d+[\.\)\-]\s*/, '').trim());
    const unique = Array.from(new Set(cleaned));

    if (termsMode === 'compact') {
      // In compact mode, show top 2 most essential lines to save paper
      return unique.slice(0, 2);
    }

    return unique;
  }, [storeProfile.receiptCustomTerms, storeProfile.returnPolicyTerms, termsMode]);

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
  const invoiceTime = formatTrustedTime(safeDate, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  const invoiceDate = formatTrustedDate(safeDate, {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-2 sm:p-4 overflow-hidden">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] border border-slate-200 overflow-hidden flex flex-col my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Top Control Bar (Fixed Header: Never cut off) */}
        <div className="px-4 py-3 bg-[#003F46] text-white flex items-center justify-between shrink-0 no-print">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/30 flex items-center justify-center">
              <Printer className="w-4 h-4 text-[#16B8B0]" />
            </div>
            <div>
              <h3 className="font-bold text-sm leading-tight">Thermal Receipt Preview</h3>
              <p className="text-[10px] text-teal-200 truncate max-w-[200px] sm:max-w-xs">
                {storeProfile.storeName} • Bill #{invoice.invoiceNumber}
                {isExe && ` • [Enter/${shortcutMap.receipt_print || 'P'}] Print • [Esc] Next`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Paper Size Switcher */}
            <div className="flex items-center bg-white/10 p-0.5 rounded-lg border border-white/15 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPaperWidth('80mm')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  paperWidth === '80mm' ? 'bg-white text-[#003F46]' : 'text-teal-100 hover:text-white'
                }`}
              >
                80mm
              </button>
              <button
                type="button"
                onClick={() => setPaperWidth('58mm')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  paperWidth === '58mm' ? 'bg-white text-[#003F46]' : 'text-teal-100 hover:text-white'
                }`}
              >
                58mm
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-teal-100 hover:text-white cursor-pointer transition-colors"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Secondary Sub-Bar: Terms Mode Selector */}
        <div className="px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-[11px] font-medium text-slate-600 shrink-0 no-print">
          <span className="flex items-center gap-1 font-semibold text-slate-700">
            <FileText className="w-3.5 h-3.5 text-teal-700" />
            <span>Receipt Terms:</span>
          </span>
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-md border border-slate-200 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setTermsMode('compact')}
              className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                termsMode === 'compact' ? 'bg-[#008F91] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Compact (Auto-Fit)
            </button>
            <button
              type="button"
              onClick={() => setTermsMode('full')}
              className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                termsMode === 'full' ? 'bg-[#008F91] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Terms
            </button>
            <button
              type="button"
              onClick={() => setTermsMode('none')}
              className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                termsMode === 'none' ? 'bg-[#008F91] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              No Terms
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Body (Auto-fits inside viewport, perfectly scrollable) */}
        <div className="p-3 sm:p-5 bg-slate-100/70 flex-1 min-h-0 overflow-y-auto flex justify-center items-start">
          <div
            className={`printable-area ${
              paperWidth === '58mm' ? 'w-[220px] thermal-58mm text-[9.5px]' : 'w-[285px] thermal-80mm text-[11px]'
            } bg-white p-3 shadow-sm border border-slate-300 rounded-sm font-mono text-slate-900 leading-tight transition-all duration-150`}
          >
            {/* Header */}
            <div className="text-center pb-2 border-b border-dashed border-slate-400">
              {/* Store Logo if configured */}
              {storeProfile.logoUrl && storeProfile.printCustomLogo ? (
                <div className="flex justify-center mb-1">
                  <img
                    src={storeProfile.logoUrl}
                    alt={storeProfile.storeName}
                    className="h-8 max-w-[160px] object-contain filter grayscale contrast-200"
                  />
                </div>
              ) : (
                <p className="font-black text-xs uppercase tracking-tight text-slate-900">
                  {storeProfile.storeName}
                </p>
              )}

              {storeProfile.tagline && (
                <p className="text-[9px] text-slate-600 font-bold uppercase tracking-tight">
                  {storeProfile.tagline}
                </p>
              )}

              <p className="text-[9px] text-slate-600 mt-0.5">
                {storeProfile.address}, {storeProfile.city}
              </p>
              <p className="text-[9px] text-slate-600">Ph: {storeProfile.phone}</p>

              <div className="mt-1 text-[8.5px] text-slate-700">
                <p>GSTIN: {storeProfile.gstin}</p>
                <p>DL: {storeProfile.drugLicence20B}</p>
              </div>

              {storeProfile.thermalHeader && (
                <p className="text-[8px] text-slate-600 mt-1 italic font-sans font-medium">
                  {storeProfile.thermalHeader}
                </p>
              )}
            </div>

            {/* Bill Info */}
            <div className="py-1.5 border-b border-dashed border-slate-400 text-[9.5px] space-y-0.5">
              <div className="flex justify-between">
                <span>Bill No: <span className="font-bold">{invoice.invoiceNumber}</span></span>
                <span>{invoiceDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Time: {invoiceTime}</span>
                <span>Mode: <span className="font-bold">{invoice.paymentMethod}</span></span>
              </div>
              <div className="flex justify-between items-start">
                <div className="truncate max-w-[150px]">
                  <span>Cust: {invoice.customerName}</span>
                  {invoice.collectedBy && invoice.collectedBy !== 'Self' && (
                    <div className="text-[8px] font-bold text-teal-800">
                      Taken By: {invoice.collectedBy}
                    </div>
                  )}
                </div>
                <span>{invoice.customerPhone || ''}</span>
              </div>
              {invoice.doctorName && (
                <div className="pt-0.5 border-t border-dotted border-slate-300 text-slate-700">
                  <p>Dr: {invoice.doctorName} {invoice.doctorRegNo ? `(${invoice.doctorRegNo})` : ''}</p>
                </div>
              )}
            </div>

            {/* Items Table */}
            <div className="py-1.5 border-b border-dashed border-slate-400">
              <div className="grid grid-cols-12 font-bold text-[8.5px] pb-1 border-b border-slate-300 uppercase">
                <span className="col-span-6">Item / Batch</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-2 text-right">Rate</span>
                <span className="col-span-2 text-right">Amt</span>
              </div>

              <div className="divide-y divide-dotted divide-slate-200 mt-0.5">
                {(invoice.items || []).map((item, i) => (
                  <div key={i} className="py-1 text-[8.5px]">
                    <div className="font-semibold truncate">{item.name}</div>
                    <div className="flex justify-between text-slate-500 text-[8px]">
                      <span>B: {item.batchNumber || '—'}</span>
                      <span>Exp: {(item.expiryDate || '').slice(0, 7) || '—'}</span>
                      <span>GST: {Number(item.gstPercent || 0)}%</span>
                    </div>
                    <div className="grid grid-cols-12 text-[8.5px] pt-0.5">
                      <span className="col-span-6 text-slate-400">MRP: ₹{Number(item.mrp || 0).toFixed(2)}</span>
                      <span className="col-span-2 text-center font-bold">{item.quantity}</span>
                      <span className="col-span-2 text-right">₹{Number(item.rate || 0).toFixed(2)}</span>
                      <span className="col-span-2 text-right font-bold text-slate-900">₹{Number(item.amount || 0).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Calculations & GST Breakup */}
            <div className="py-1.5 border-b border-dashed border-slate-400 space-y-0.5 text-[9.5px]">
              <div className="flex justify-between text-slate-700">
                <span>Subtotal:</span>
                <span>₹{Number(invoice.subTotal || 0).toFixed(2)}</span>
              </div>

              {Number(invoice.discountTotal || 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount:</span>
                  <span>-₹{Number(invoice.discountTotal || 0).toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-600 text-[8.5px]">
                <span>Taxable Amount:</span>
                <span>₹{Number(invoice.taxableAmount || 0).toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-slate-600 text-[8.5px]">
                <span>CGST:</span>
                <span>₹{Number(invoice.cgst || 0).toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-slate-600 text-[8.5px]">
                <span>SGST:</span>
                <span>₹{Number(invoice.sgst || 0).toFixed(2)}</span>
              </div>

              {Number(invoice.roundOff || 0) !== 0 && (
                <div className="flex justify-between text-slate-500 text-[8px]">
                  <span>Round Off:</span>
                  <span>
                    {Number(invoice.roundOff || 0) > 0
                      ? `+₹${Number(invoice.roundOff || 0).toFixed(2)}`
                      : `-₹${Math.abs(Number(invoice.roundOff || 0)).toFixed(2)}`}
                  </span>
                </div>
              )}

              <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-900 text-slate-900">
                <span>NET TOTAL:</span>
                <span>₹{Number(invoice.grandTotal || 0).toFixed(2)}</span>
              </div>
            </div>

            {/* Dynamic UPI Payment QR Code */}
            {storeProfile.printUpiQrOnThermal !== false && storeProfile.upiId && upiQrDataUrl && (
              <div className="py-2 border-b border-dashed border-slate-400 flex flex-col items-center text-center">
                <p className="text-[8px] font-bold text-slate-700 uppercase mb-0.5">
                  Scan QR to Pay via UPI
                </p>
                <img
                  src={upiQrDataUrl}
                  alt="UPI QR"
                  className={paperWidth === '58mm' ? 'w-16 h-16 bg-white p-0.5 border border-slate-400 rounded' : 'w-20 h-20 bg-white p-0.5 border border-slate-400 rounded'}
                />
                <p className="text-[8px] text-slate-800 mt-1 font-mono font-bold truncate max-w-[200px]">
                  {storeProfile.upiId}
                </p>
                <p className="text-[7px] text-slate-500 font-medium">GPay • PhonePe • Paytm • BHIM</p>
                {storeProfile.upiDynamicAmount !== false && (
                  <p className="text-[8.5px] font-bold text-slate-900 mt-0.5">
                    Amount: ₹{invoice.grandTotal.toFixed(2)}
                  </p>
                )}
              </div>
            )}

            {/* Custom Terms & Conditions (Clean, without repetition) */}
            <div className="pt-2 text-center text-[7.5px] text-slate-600 space-y-1">
              {termsList.length > 0 && (
                <div className="space-y-0.5 text-left border-b border-dotted border-slate-300 pb-1.5">
                  <p className="font-bold text-[8px] text-slate-800 uppercase text-center mb-0.5">
                    Terms &amp; Conditions
                  </p>
                  {termsList.map((term, i) => (
                    <p key={i} className="leading-tight">
                      • {term}
                    </p>
                  ))}
                  {storeProfile.receiptJurisdiction && (
                    <p className="text-[7px] text-slate-500 italic text-center pt-0.5">
                      {storeProfile.receiptJurisdiction}
                    </p>
                  )}
                </div>
              )}

              {/* Thank you greeting note */}
              {storeProfile.thermalFooter && (
                <p className="font-semibold text-slate-800">{storeProfile.thermalFooter}</p>
              )}

              {storeProfile.showPharmacistOnReceipt !== false && storeProfile.pharmacistInCharge && (
                <p className="text-[7.5px] text-slate-700 font-mono">
                  Pharmacist: {storeProfile.pharmacistInCharge} {storeProfile.pharmacistCouncilReg ? `(${storeProfile.pharmacistCouncilReg})` : ''}
                </p>
              )}

              <div className="pt-1 flex flex-col items-center justify-center">
                <span className="text-[7.5px] text-slate-500 font-bold tracking-wider">
                  *** THANK YOU FOR VISITING ***
                </span>
                <span className="text-[7px] text-teal-800 font-semibold mt-0.5">
                  PHARMA SEVEN • SMART PHARMACY
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Action Controls (Fixed Bottom: Always 100% visible, never cut off) */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 no-print">
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium text-[11px]">Ready ({paperWidth})</span>
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-1.5 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Thermal ({paperWidth})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
