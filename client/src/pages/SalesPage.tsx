// PHARMA SEVEN - Sales Management & Returns Register (Universal Omni-Search & Deep Item Inspection)
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { appConfirm, appPrompt } from '../components/common/GlobalDialogHost';
import { sanitizeCsvCell } from '../utils/securityHelpers';
import {
  ShoppingBag,
  RotateCcw,
  Search,
  Calendar,
  Printer,
  Eye,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Share2,
  Download,
  Filter,
  Sparkles,
  X,
  FileText,
  Check,
  CreditCard,
  Zap,
  ArrowRight,
  Copy,
  Receipt
} from 'lucide-react';
import type { Invoice } from '../types';
import { useAuth } from '../context/AuthContext';
import { useTrustedClock, getTrustedDate, formatTrustedDate, formatTrustedTime } from '../utils/trustedClock';

interface SalesPageProps {
  invoices: Invoice[];
  onOpenReceipt: (invoice: Invoice) => void;
  onOpenA4: (invoice: Invoice) => void;
}

export const SalesPage: React.FC<SalesPageProps> = ({
  invoices,
  onOpenReceipt,
  onOpenA4
}) => {
  const { storeProfile } = useAuth();

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'Yesterday' | 'Last7Days' | 'ThisMonth' | 'Custom'>('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [rxFilter, setRxFilter] = useState<'All' | 'Rx' | 'OTC'>('All');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);
  const [returnSuccessMsg, setReturnSuccessMsg] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Live Real-Time Server-Synced Date & Clock
  const { now: liveCurrentTime } = useTrustedClock(1000);

  // Keyboard shortcut: Pressing '/' focuses search bar immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'f')) &&
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Process Sales Return
  const handleProcessReturn = async (invoiceNumber: string) => {
    const confirmed = await appConfirm(
      `Process sales return for Invoice #${invoiceNumber}?\nReturned items will be re-credited to inventory and a credit note will be issued.`,
      {
        title: 'Confirm Sales Return',
        confirmLabel: 'Process Return & Restock',
        tone: 'warning'
      }
    );
    if (confirmed) {
      try {
        const res = await fetch('/api/sales/return', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invoiceNumber,
            reason: 'Customer Sales Return',
            condition: 'Saleable',
            refundMode: 'Cash'
          })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success !== false) {
          setReturnSuccessMsg(`✓ ${data?.message || `Sales return processed successfully for ${invoiceNumber}. Credit note generated & stock re-credited.`}`);
        } else {
          alert(data?.message || `Unable to process return for ${invoiceNumber}`);
        }
      } catch (err) {
        alert('Network error while processing sales return.');
      }
      setTimeout(() => setReturnSuccessMsg(''), 4500);
    }
  };

  // 1-Click WhatsApp Bill Share
  const handleShareWhatsApp = async (inv: Invoice) => {
    let phone = (inv.customerPhone || '').replace(/[^0-9]/g, '');
    if (!phone || phone === '9000000000' || phone === '123456789' || phone.length < 10) {
      const enteredPhone = await appPrompt(
        `Enter customer's 10-digit WhatsApp number for Bill #${inv.invoiceNumber}:`,
        inv.customerPhone && inv.customerPhone !== '+91 90000 00000' ? inv.customerPhone.replace(/[^0-9]/g, '') : '',
        {
          title: 'WhatsApp Invoice Dispatch',
          placeholder: 'e.g. 9820111222',
          confirmLabel: 'Send via WhatsApp'
        }
      );
      if (!enteredPhone) return;
      phone = enteredPhone.replace(/[^0-9]/g, '');
    }

    if (phone.length === 10) phone = '91' + phone;

    const itemsSummary = (inv.items || [])
      .slice(0, 5)
      .map(it => `• ${it.name} (x${it.quantity}) - ₹${it.amount.toFixed(2)}`)
      .join('\n');
    const extraCount = (inv.items?.length || 0) > 5 ? `\n...and ${(inv.items?.length || 0) - 5} more item(s)` : '';

    const storeName = storeProfile?.storeName || 'Pharma Seven Pharmacy';
    const billDate = formatTrustedDate(inv.date, { day: 'numeric', month: 'short', year: 'numeric' });

    const msg = `🙏 *Tax Invoice from ${storeName}*\n\n` +
      `*Invoice #:* ${inv.invoiceNumber}\n` +
      `*Date:* ${billDate}\n` +
      `*Customer:* ${inv.customerName}\n` +
      (inv.collectedBy && inv.collectedBy !== 'Self' ? `*Collected By:* ${inv.collectedBy}\n` : '') +
      (inv.doctorName ? `*Doctor / Rx:* ${inv.doctorName}\n` : '') +
      `\n*Items Dispensed:*\n${itemsSummary}${extraCount}\n\n` +
      `*Grand Total:* ₹${inv.grandTotal.toFixed(2)} (${inv.paymentMethod})\n` +
      (inv.upiRef ? `*UPI Reference / UTR:* ${inv.upiRef}\n` : '') +
      `\nThank you for choosing ${storeName}! Wishing you a speedy recovery.`;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  // Export Filtered Invoices to Excel / CSV
  const handleExportCSV = () => {
    if (filteredInvoices.length === 0) {
      alert('No invoices found to export with current filters.');
      return;
    }

    const headers = [
      'Invoice Number',
      'Date',
      'Time',
      'Customer Name',
      'Customer Phone',
      'Doctor Name',
      'Doctor Reg No',
      'Items Count',
      'Items Summary',
      'Taxable Amount',
      'CGST',
      'SGST',
      'Grand Total',
      'Payment Mode',
      'Payment Status',
      'UPI Ref / UTR'
    ];

    const rows = filteredInvoices.map(inv => {
      const d = new Date(inv.date);
      const dateStr = d.toLocaleDateString('en-IN');
      const timeStr = d.toLocaleTimeString('en-IN');
      const itemsStr = (inv.items || [])
        .map(i => `${i.name} (Batch: ${i.batchNumber}, Qty: ${i.quantity}, Rate: ${i.rate})`)
        .join('; ');

      return [
        sanitizeCsvCell(inv.invoiceNumber),
        sanitizeCsvCell(dateStr),
        sanitizeCsvCell(timeStr),
        sanitizeCsvCell(inv.customerName || ''),
        sanitizeCsvCell(inv.customerPhone || ''),
        sanitizeCsvCell(inv.doctorName || ''),
        sanitizeCsvCell(inv.doctorRegNo || ''),
        inv.items ? inv.items.length : 0,
        sanitizeCsvCell(itemsStr),
        Number(inv.taxableAmount || 0).toFixed(2),
        Number(inv.cgst || 0).toFixed(2),
        Number(inv.sgst || 0).toFixed(2),
        Number(inv.grandTotal || 0).toFixed(2),
        sanitizeCsvCell(inv.paymentMethod),
        sanitizeCsvCell(inv.paymentStatus || 'Paid'),
        sanitizeCsvCell(inv.upiRef || '')
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PharmaSeven_Sales_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy UTR / Ref
  const handleCopyUtr = (utr: string) => {
    navigator.clipboard.writeText(utr);
    setCopiedUtr(utr);
    setTimeout(() => setCopiedUtr(null), 2000);
  };

  // UNIVERSAL DEEP OMNI-SEARCH ENGINE (0ms Instant Speed Across ALL Attributes)
  const filteredInvoices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    const now = getTrustedDate();
    const istYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    const todayStart = new Date(`${istYmd}T00:00:00+05:30`);

    return invoices.filter(inv => {
      // 1. Payment Mode Filter
      if (filterMode !== 'All' && inv.paymentMethod !== filterMode) {
        return false;
      }

      // 2. Rx / Prescription Category Filter
      const isRx = inv.prescriptionRequired || Boolean(inv.doctorName && inv.doctorName.trim());
      if (rxFilter === 'Rx' && !isRx) return false;
      if (rxFilter === 'OTC' && isRx) return false;

      // 3. Date Range Filter
      if (dateFilter !== 'All') {
        const invDate = new Date(inv.date);

        if (dateFilter === 'Today') {
          if (invDate < todayStart) return false;
        } else if (dateFilter === 'Yesterday') {
          const yesterdayStart = new Date(todayStart);
          yesterdayStart.setDate(yesterdayStart.getDate() - 1);
          if (invDate < yesterdayStart || invDate >= todayStart) return false;
        } else if (dateFilter === 'Last7Days') {
          const sevenDaysAgo = new Date(todayStart);
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
          if (invDate < sevenDaysAgo) return false;
        } else if (dateFilter === 'ThisMonth') {
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          if (invDate < monthStart) return false;
        } else if (dateFilter === 'Custom') {
          if (customStartDate) {
            const cStart = new Date(customStartDate);
            if (invDate < cStart) return false;
          }
          if (customEndDate) {
            const cEnd = new Date(customEndDate);
            cEnd.setHours(23, 59, 59, 999);
            if (invDate > cEnd) return false;
          }
        }
      }

      // 4. Omni-Search Matching against tokens
      if (tokens.length === 0) return true;

      // Searchable corpus for this invoice
      const invNum = (inv.invoiceNumber || '').toLowerCase();
      const invNumClean = invNum.replace(/[^a-z0-9]/gi, '');
      const custName = (inv.customerName || '').toLowerCase();
      const custPhone = (inv.customerPhone || '').toLowerCase();
      const custPhoneDigits = custPhone.replace(/[^0-9]/g, '');
      const docName = (inv.doctorName || '').toLowerCase();
      const docReg = (inv.doctorRegNo || '').toLowerCase();
      const payMode = (inv.paymentMethod || '').toLowerCase();
      const upiRef = (inv.upiRef || '').toLowerCase();
      const cashier = (inv.cashierName || '').toLowerCase();
      const pharmacist = (inv.pharmacistName || '').toLowerCase();
      const totalStr = String(inv.grandTotal || 0);
      const taxableStr = String(inv.taxableAmount || 0);

      // Date strings
      const invDateObj = new Date(inv.date);
      const dateFormatted = formatTrustedDate(invDateObj, { day: '2-digit', month: 'short', year: 'numeric' }).toLowerCase();
      const timeFormatted = formatTrustedTime(invDateObj, { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
      const dayName = formatTrustedDate(invDateObj, { weekday: 'long' }).toLowerCase();
      const invYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(invDateObj);
      const isToday = invYmd === istYmd;
      const yesterdayStart = new Date(todayStart.getTime() - 86400000);
      const yesterdayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(yesterdayStart);
      const isYesterday = invYmd === yesterdayYmd;

      // Deep Items / Medicines / Batches inside this bill
      const itemsCorpus = (inv.items || [])
        .map(it => `${it.name} ${it.batchNumber} ${it.mrp} ${it.rate}`)
        .join(' ')
        .toLowerCase();

      // For this invoice to match, EVERY token must match somewhere
      return tokens.every(token => {
        const cleanToken = token.replace(/[^a-z0-9]/gi, '');
        const digitsToken = token.replace(/[^0-9]/g, '');

        if (invNum.includes(token) || (cleanToken && invNumClean.includes(cleanToken))) return true;
        if (custName.includes(token)) return true;
        if (custPhone.includes(token)) return true;
        if (digitsToken.length >= 2 && custPhoneDigits.includes(digitsToken)) return true;
        if (docName.includes(token) || docReg.includes(token)) return true;
        if (token === 'otc' && (!inv.doctorName || !inv.doctorName.trim())) return true;
        if ((token === 'walkin' || token === 'walk-in') && (custName.includes('walk-in') || !inv.doctorName)) return true;
        if (itemsCorpus.includes(token)) return true;
        if (totalStr.includes(token) || taxableStr.includes(token)) return true;
        if (token.startsWith('₹') && totalStr.includes(token.slice(1))) return true;
        if (payMode.includes(token)) return true;
        if (upiRef.includes(token)) return true;
        if (cashier.includes(token) || pharmacist.includes(token)) return true;
        if (dateFormatted.includes(token) || timeFormatted.includes(token) || dayName.includes(token)) return true;
        if (token === 'today' && isToday) return true;
        if (token === 'yesterday' && isYesterday) return true;

        return false;
      });
    });
  }, [invoices, searchTerm, filterMode, dateFilter, customStartDate, customEndDate, rxFilter]);

  // Overall & Filtered Financial Totals
  const totalGrossSales = invoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalTax = invoices.reduce((sum, inv) => sum + inv.cgst + inv.sgst, 0);

  const filteredGrossSales = filteredInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const filteredTax = filteredInvoices.reduce((sum, inv) => sum + inv.cgst + inv.sgst, 0);
  const filteredCash = filteredInvoices.filter(i => i.paymentMethod === 'Cash').reduce((sum, inv) => sum + inv.grandTotal, 0);
  const filteredUpi = filteredInvoices.filter(i => i.paymentMethod === 'UPI').reduce((sum, inv) => sum + inv.grandTotal, 0);
  const filteredCredit = filteredInvoices.filter(i => i.paymentMethod === 'Credit').reduce((sum, inv) => sum + inv.grandTotal, 0);

  // Helper to detect if a specific medicine inside the bill matched the search query
  const getMatchedMedicine = (inv: Invoice, query: string): { name: string; batch: string; qty: number } | null => {
    if (!query.trim()) return null;
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const item of inv.items || []) {
      const itemName = item.name.toLowerCase();
      const itemBatch = item.batchNumber.toLowerCase();
      if (tokens.some(t => itemName.includes(t) || itemBatch.includes(t))) {
        return { name: item.name, batch: item.batchNumber, qty: item.quantity };
      }
    }
    return null;
  };

  // Helper to render highlighted text
  const renderHighlightedText = (text: string, query: string) => {
    if (!query || !text) return text;
    const tokens = query.trim().split(/\s+/).filter(t => t.length > 0);
    if (tokens.length === 0) return text;

    const escaped = tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));

    return (
      <span>
        {parts.map((part, i) =>
          tokens.some(t => t.toLowerCase() === part.toLowerCase()) ? (
            <mark key={i} className="bg-amber-200 text-amber-950 font-bold px-0.5 rounded">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterMode('All');
    setDateFilter('All');
    setRxFilter('All');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  return (
    <div className="space-y-4">
      {/* 1. TOP HEADER & METRICS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Sales Register &amp; Invoices</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {invoices.length} Bills Recorded
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Complete GST sales history, credit memos, sales returns and customer ledger transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Live Sales Date & Clock Badge */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <Clock className="w-3.5 h-3.5 text-emerald-700" />
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <span className="font-bold text-slate-800">
                {liveCurrentTime.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
              <span className="text-slate-300 font-bold">•</span>
              <span className="font-black text-[#003F46]">
                {liveCurrentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-black tracking-wider uppercase">
              LIVE
            </span>
          </div>

          <div className="px-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-right">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Gross Revenue</span>
            <span className="text-base font-black text-slate-900">₹{totalGrossSales.toFixed(2)}</span>
          </div>

          <div className="px-3.5 py-1.5 bg-teal-50 border border-teal-200 rounded-xl text-right">
            <span className="text-[10px] text-teal-600 uppercase font-bold block">Tax Collected</span>
            <span className="text-base font-black text-[#008F91]">₹{totalTax.toFixed(2)}</span>
          </div>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-gradient-to-r from-[#008F91] to-[#003F46] hover:from-[#007a7c] hover:to-[#002b30] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="Download full sales register as Excel / CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Excel/CSV</span>
          </button>
        </div>
      </div>

      {returnSuccessMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{returnSuccessMsg}</span>
        </div>
      )}

      {/* 2. UNIVERSAL SEARCH & MULTI-FILTER BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        {/* Row 1: Universal Search Input with Shortcut and Clear Button */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-teal-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search anything: Invoice # (1103, PS..), Customer name, Phone, Medicine (omi..), Batch, Doctor, Date, ₹Total..."
            className="w-full pl-10 pr-24 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:ring-2 focus:ring-[#008F91] transition-all"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-200/60 border border-slate-300 rounded">
              /
            </kbd>
          </div>
        </div>

        {/* Row 2: Payment Mode Switcher & Date Range Switcher & Rx Category */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
          {/* Payment Mode Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0">
              Payment:
            </span>
            {(['All', 'Cash', 'UPI', 'Card', 'Credit'] as const).map(mode => {
              const count = mode === 'All' ? invoices.length : invoices.filter(i => i.paymentMethod === mode).length;
              return (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    filterMode === mode
                      ? 'bg-[#008F91] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {mode} {count > 0 && <span className="text-[10px] opacity-80">({count})</span>}
                </button>
              );
            })}
          </div>

          {/* Rx Prescription Switcher */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0">
              Type:
            </span>
            {[
              { id: 'All', label: 'All Bills' },
              { id: 'Rx', label: '🩺 Rx Only' },
              { id: 'OTC', label: 'OTC / Walk-in' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setRxFilter(tab.id as any)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  rxFilter === tab.id
                    ? 'bg-[#003F46] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Date Range Switcher */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0">
              Date:
            </span>
            {[
              { id: 'All', label: 'All Time' },
              { id: 'Today', label: 'Today' },
              { id: 'Yesterday', label: 'Yesterday' },
              { id: 'Last7Days', label: '7 Days' },
              { id: 'ThisMonth', label: 'This Month' },
              { id: 'Custom', label: 'Custom' }
            ].map(df => (
              <button
                key={df.id}
                onClick={() => setDateFilter(df.id as any)}
                className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  dateFilter === df.id
                    ? 'bg-amber-500 text-white font-bold shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Custom Date Pickers */}
        {dateFilter === 'Custom' && (
          <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-amber-900 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-700" /> Custom Range:
            </span>
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-600 font-medium">From:</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-600 font-medium">To:</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
              />
            </div>
            {(customStartDate || customEndDate) && (
              <button
                onClick={() => { setCustomStartDate(''); setCustomEndDate(''); }}
                className="text-[11px] text-amber-800 hover:underline font-bold"
              >
                Clear Dates
              </button>
            )}
          </div>
        )}

        {/* Row 3: Live Filtered Feedback & Revenue Summary Bar */}
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#008F91]" />
              Showing <strong>{filteredInvoices.length}</strong> of {invoices.length} bills
            </span>

            <span className="text-slate-300">|</span>

            <span className="text-slate-600">
              Filtered Gross: <strong className="text-slate-900 font-black">₹{filteredGrossSales.toFixed(2)}</strong>
            </span>

            <span className="text-slate-300">|</span>

            <span className="text-slate-600">
              GST: <strong className="text-teal-800 font-bold">₹{filteredTax.toFixed(2)}</strong>
            </span>

            <span className="text-slate-300 hidden sm:inline">|</span>

            <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 font-medium">
              <span>Cash: ₹{filteredCash.toFixed(2)}</span>
              <span>•</span>
              <span>UPI: ₹{filteredUpi.toFixed(2)}</span>
              {filteredCredit > 0 && (
                <>
                  <span>•</span>
                  <span className="text-amber-700 font-bold">Credit: ₹{filteredCredit.toFixed(2)}</span>
                </>
              )}
            </div>
          </div>

          {(searchTerm || filterMode !== 'All' || dateFilter !== 'All' || rxFilter !== 'All') && (
            <button
              onClick={handleResetFilters}
              className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. INVOICES TABLE & EXPANDABLE DRAWER */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-slate-700 text-sm">
              {searchTerm || filterMode !== 'All' || dateFilter !== 'All' || rxFilter !== 'All'
                ? 'No bills match your search criteria'
                : 'No sales invoices recorded'}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              {searchTerm
                ? `No sales records found matching "${searchTerm}". Try searching by invoice digits (e.g. 1103), customer name, 10-digit mobile, or medicine name (e.g. omi, augmentin).`
                : 'No customer billing transactions found for this pharmacy. Press F2 or launch the POS Counter to bill your first customer.'}
            </p>
            {(searchTerm || filterMode !== 'All' || dateFilter !== 'All' || rxFilter !== 'All') && (
              <button
                onClick={handleResetFilters}
                className="mt-4 px-4 py-1.5 bg-[#008F91] hover:bg-[#007a7c] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Clear Filters &amp; Show All Bills
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-8 text-center">#</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Doctor / Rx</th>
                  <th className="py-3 px-4 text-center">Items Dispensed</th>
                  <th className="py-3 px-4 text-right">Taxable</th>
                  <th className="py-3 px-4 text-right">GST (CGST+SGST)</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4 text-center">Payment Mode</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map(inv => {
                  const isExpanded = expandedInvoiceId === inv.id;
                  const matchedMed = getMatchedMedicine(inv, searchTerm);

                  return (
                    <React.Fragment key={inv.id}>
                      <tr
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isExpanded ? 'bg-teal-50/40' : ''
                        }`}
                      >
                        {/* Expand Accordion Toggle */}
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title={isExpanded ? 'Collapse items' : 'Expand to view items inside bill'}
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#008F91]" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>

                        {/* Invoice Number */}
                        <td className="py-3 px-4 font-mono font-bold text-[#003F46]">
                          <div className="flex items-center gap-1.5">
                            <span>{renderHighlightedText(inv.invoiceNumber, searchTerm)}</span>
                            {inv.prescriptionRequired && (
                              <span className="text-[9px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-bold" title="Contains Schedule H drug">
                                Sch H
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Date & Time */}
                        <td className="py-3 px-4 text-slate-600">
                          <div>
                            {renderHighlightedText(
                              new Date(inv.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                              searchTerm
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {new Date(inv.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>

                        {/* Customer */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {renderHighlightedText(inv.customerName, searchTerm)}
                          </div>
                          {inv.collectedBy && inv.collectedBy !== 'Self' && (
                            <div className="mt-0.5">
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                👤 Taken by: {inv.collectedBy}
                              </span>
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500 font-mono">
                            {renderHighlightedText(inv.customerPhone || 'Walk-in', searchTerm)}
                          </div>
                        </td>

                        {/* Doctor / Rx */}
                        <td className="py-3 px-4">
                          {inv.doctorName ? (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold border border-blue-200 block truncate max-w-[150px]">
                              {renderHighlightedText(inv.doctorName, searchTerm)}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">OTC / Walk-in</span>
                          )}
                          {inv.doctorRegNo && (
                            <span className="text-[9px] text-slate-400 block font-mono">
                              {renderHighlightedText(inv.doctorRegNo, searchTerm)}
                            </span>
                          )}
                        </td>

                        {/* Items Dispensed & Matched Medicine Pill */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                            className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                          >
                            <span>{inv.items ? inv.items.length : 0} item(s)</span>
                            <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </button>

                          {/* Instant Matched Medicine Tag */}
                          {matchedMed && (
                            <div className="mt-1">
                              <span className="text-[9px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300 inline-block truncate max-w-[150px]">
                                🔍 {renderHighlightedText(matchedMed.name, searchTerm)}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Taxable */}
                        <td className="py-3 px-4 text-right text-slate-600 font-mono">
                          ₹{inv.taxableAmount.toFixed(2)}
                        </td>

                        {/* GST */}
                        <td className="py-3 px-4 text-right text-slate-600 font-mono">
                          ₹{(inv.cgst + inv.sgst).toFixed(2)}
                        </td>

                        {/* Grand Total */}
                        <td className="py-3 px-4 text-right font-black text-slate-900 text-sm font-mono">
                          {renderHighlightedText(`₹${inv.grandTotal.toFixed(2)}`, searchTerm)}
                        </td>

                        {/* Payment Mode */}
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            inv.paymentMethod === 'UPI'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : inv.paymentMethod === 'Cash'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : inv.paymentMethod === 'Credit'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-teal-50 text-teal-800 border-teal-200'
                          }`}>
                            {inv.paymentMethod}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Print 80mm Thermal Receipt */}
                            <button
                              onClick={() => onOpenReceipt(inv)}
                              className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#008F91] transition-colors cursor-pointer"
                              title="Print 80mm Thermal Receipt"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>

                            {/* View Standard A4 Invoice */}
                            <button
                              onClick={() => onOpenA4(inv)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                              title="View Standard A4 Tax Invoice"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* Share on WhatsApp */}
                            <button
                              onClick={() => handleShareWhatsApp(inv)}
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 transition-colors cursor-pointer"
                              title="Share Tax Invoice on WhatsApp"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Process Sales Return */}
                            <button
                              onClick={() => handleProcessReturn(inv.invoiceNumber)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                              title="Process Sales Return & Restock"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* 4. EXPANDABLE INLINE BILL BREAKDOWN DRAWER */}
                      {isExpanded && (
                        <tr className="bg-gradient-to-r from-teal-50/50 via-slate-50 to-teal-50/30">
                          <td colSpan={11} className="p-4 border-y border-teal-200">
                            <div className="bg-white rounded-xl border border-teal-200 p-3.5 space-y-3 shadow-xs">
                              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2">
                                  <Receipt className="w-4 h-4 text-[#008F91]" />
                                  <h4 className="font-bold text-slate-800 text-xs">
                                    Bill Items Breakdown for <span className="text-[#003F46] font-mono">#{inv.invoiceNumber}</span>
                                  </h4>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                  <span>Cashier: <strong>{inv.cashierName || 'Chief Pharmacist'}</strong></span>
                                  <span>•</span>
                                  <span>Pharmacist: <strong>{inv.pharmacistName || 'Registered Pharmacist'}</strong></span>
                                </div>
                              </div>

                              {/* Medicines Items Mini Table */}
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-500 font-bold text-[10px] uppercase">
                                    <tr>
                                      <th className="py-2 px-3">Item / Medicine Name</th>
                                      <th className="py-2 px-3">Batch #</th>
                                      <th className="py-2 px-3">Expiry</th>
                                      <th className="py-2 px-3 text-center">Qty</th>
                                      <th className="py-2 px-3 text-right">MRP</th>
                                      <th className="py-2 px-3 text-right">Rate</th>
                                      <th className="py-2 px-3 text-right">Disc %</th>
                                      <th className="py-2 px-3 text-right">GST %</th>
                                      <th className="py-2 px-3 text-right">Total (₹)</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {(inv.items || []).map((it, itIdx) => (
                                      <tr key={itIdx} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3 font-semibold text-slate-900">
                                          {renderHighlightedText(it.name, searchTerm)}
                                        </td>
                                        <td className="py-2 px-3 font-mono text-slate-600">
                                          {renderHighlightedText(it.batchNumber, searchTerm)}
                                        </td>
                                        <td className="py-2 px-3 text-slate-500">
                                          {it.expiryDate?.slice(0, 7) || 'N/A'}
                                        </td>
                                        <td className="py-2 px-3 text-center font-bold text-slate-800">
                                          {it.quantity}
                                        </td>
                                        <td className="py-2 px-3 text-right text-slate-400 line-through">
                                          ₹{Number(it.mrp).toFixed(2)}
                                        </td>
                                        <td className="py-2 px-3 text-right text-slate-700 font-medium">
                                          ₹{Number(it.rate).toFixed(2)}
                                        </td>
                                        <td className="py-2 px-3 text-right text-slate-600">
                                          {it.discountPercent || 0}%
                                        </td>
                                        <td className="py-2 px-3 text-right text-slate-600">
                                          {it.gstPercent || 12}%
                                        </td>
                                        <td className="py-2 px-3 text-right font-black text-slate-900">
                                          ₹{Number(it.amount).toFixed(2)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              {/* Drawer Footer & Payment Meta */}
                              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-[11px]">
                                <div className="flex items-center gap-3">
                                  {inv.upiRef ? (
                                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-800 rounded-lg border border-purple-200">
                                      <span className="font-bold">UPI Ref / UTR:</span>
                                      <span className="font-mono font-bold">{renderHighlightedText(inv.upiRef, searchTerm)}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyUtr(inv.upiRef!)}
                                        className="p-0.5 hover:text-purple-950 cursor-pointer"
                                        title="Copy UPI UTR"
                                      >
                                        {copiedUtr === inv.upiRef ? (
                                          <Check className="w-3 h-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-3 h-3 text-purple-600" />
                                        )}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500">Mode: <strong>{inv.paymentMethod}</strong></span>
                                  )}
                                  <span className="text-slate-400">•</span>
                                  <span className="text-slate-500">Subtotal: <strong>₹{inv.subTotal.toFixed(2)}</strong></span>
                                  <span className="text-slate-400">•</span>
                                  <span className="text-slate-500">Round Off: <strong>₹{inv.roundOff.toFixed(2)}</strong></span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => onOpenReceipt(inv)}
                                    className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Printer className="w-3 h-3" />
                                    <span>Thermal Receipt</span>
                                  </button>
                                  <button
                                    onClick={() => onOpenA4(inv)}
                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>A4 Invoice</span>
                                  </button>
                                  <button
                                    onClick={() => handleShareWhatsApp(inv)}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Share2 className="w-3 h-3" />
                                    <span>WhatsApp</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
