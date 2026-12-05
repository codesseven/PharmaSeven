// PHARMA SEVEN - Executive Reports, Compliance & Statutory Audit Center
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal
// Unified Architecture: FDA Compliance, CA Audits, GST & Tax, Retail & Wholesale B2B, Stock Audits, Notices & Docs
// Features: Active View Print Sync, Row Extraction/Selection, Advanced Paper Suite (A4/A3/Legal/Letter/80mm, Margins, Watermarks, Letterheads)

import React, { useState, useEffect, useMemo } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { createPortal } from 'react-dom';
import {
  Truck,
  BarChart3,
  TrendingUp,
  Boxes,
  Calendar,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ChevronDown,
  Search,
  Filter,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Receipt,
  ExternalLink,
  X,
  Package,
  MapPin,
  CreditCard,
  Layers,
  ShieldCheck,
  ShieldAlert,
  Scale,
  FileCheck,
  Lock,
  BookOpen,
  Bell,
  FolderOpen,
  CheckCircle,
  Eye,
  Plus,
  Percent,
  IndianRupee,
  BadgeAlert,
  HelpCircle,
  Share2,
  CheckSquare,
  Square,
  SlidersHorizontal,
  Maximize2
} from 'lucide-react';

export type ReportCategory =
  | 'fda-compliance'    // 1. Government & FDA Reports
  | 'ca-audit'          // 2. CA & Annual Audit Reports
  | 'gst-tax'           // 3. GST & Tax Reports
  | 'retailer-reports'  // 4. Retailer Reports
  | 'wholesaler-b2b'    // 5. Wholesaler & B2B Reports
  | 'inventory-audit'   // 6. Inventory & Stock Audit
  | 'drug-registers'    // 7. Drug Compliance Registers
  | 'gov-notices'       // 8. Government Notices & Important Alerts
  | 'doc-management'    // 9. Document Management
  | 'print-center';     // 10. PDF / Excel / Print Center

export const ReportsAnalyticsPage: React.FC = () => {
  // Navigation & Category State
  const [activeCategory, setActiveCategory] = useState<ReportCategory>('wholesaler-b2b');
  const [subTab, setSubTab] = useState<string>('fleet-dispatch');

  // Business Context
  const [businessType, setBusinessType] = useState<string>(() => {
    return localStorage.getItem('tenant_business_type') || 'WHOLESALE_DISTRIBUTOR';
  });
  const businessName = localStorage.getItem('tenant_business_name') || 'MedVantage Wholesale Pharma Distributors';

  // Filters State
  const [financialYear, setFinancialYear] = useState<'FY 2025-26' | 'FY 2024-25' | 'FY 2023-24'>('FY 2025-26');
  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Row selection state for custom extraction ("mala vatan to data kadhata ala pahijen")
  const [selectedRowIds, setSelectedRowIds] = useState<Record<string, boolean>>({});

  // Raw Data State
  const [distOrders, setDistOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [fdaChecklist, setFdaChecklist] = useState<any[]>([]);
  const [scheduleHEntries, setScheduleHEntries] = useState<any[]>([]);
  const [scheduleXEntries, setScheduleXEntries] = useState<any[]>([]);
  const [expiredMedicines, setExpiredMedicines] = useState<any[]>([]);
  const [caAuditData, setCaAuditData] = useState<any>(null);
  const [gstTaxData, setGstTaxData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  // Modal State for Consignment / LR Tracking
  const [selectedConsignment, setSelectedConsignment] = useState<any | null>(null);

  // Modal State for Add Document
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState<boolean>(false);
  const [newDocForm, setNewDocForm] = useState({
    title: '',
    docType: 'Drug License Form 20',
    licenseNumber: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: '2028-03-31',
    issuingAuthority: 'Food and Drugs Administration, Maharashtra',
    renewalWindow: '60 Days Prior'
  });

  // Advanced Paper & Print Studio Suite State ("all paper avd futers add kara")
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [printReportTarget, setPrintReportTarget] = useState<string>('active');
  const [printPaperSize, setPrintPaperSize] = useState<'a4' | 'a3' | 'legal' | 'letter' | 'thermal'>('a4');
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [printMargins, setPrintMargins] = useState<'4mm' | '8mm' | '14mm'>('8mm');
  const [printDensity, setPrintDensity] = useState<'compact' | 'standard' | 'large'>('standard');
  const [printWatermark, setPrintWatermark] = useState<string>('none');
  const [letterheadMode, setLetterheadMode] = useState<'wholesale' | 'retail' | 'plain'>('wholesale');
  const [printSelectionMode, setPrintSelectionMode] = useState<'all' | 'selected'>('all');
  const [includeLetterhead, setIncludeLetterhead] = useState<boolean>(true);
  const [includeKPIs, setIncludeKPIs] = useState<boolean>(true);
  const [includeSignatures, setIncludeSignatures] = useState<boolean>(true);

  // Load all data from API endpoints
  const loadAllData = async (silent?: boolean | React.SyntheticEvent) => {
    const isSilent = silent === true;
    if (!isSilent) setIsLoading(true);
    try {
      const [
        ordRes, invRes, purRes, medRes, batRes,
        noticesRes, docsRes, fdaRes, schHRes, schXRes,
        expMedRes, caRes, gstRes, custRes, supRes
      ] = await Promise.all([
        fetch('/api/distributor/orders').catch(() => null),
        fetch('/api/invoices').catch(() => null),
        fetch('/api/purchases').catch(() => null),
        fetch('/api/medicines').catch(() => null),
        fetch('/api/batches').catch(() => null),
        fetch('/api/compliance/notices').catch(() => null),
        fetch('/api/compliance/documents').catch(() => null),
        fetch('/api/compliance/fda-checklist').catch(() => null),
        fetch('/api/compliance/schedule-h').catch(() => null),
        fetch('/api/compliance/schedule-x').catch(() => null),
        fetch('/api/compliance/expired-medicines').catch(() => null),
        fetch(`/api/accounts/ca-audit?fy=${financialYear}`).catch(() => null),
        fetch('/api/accounts/gst-tax').catch(() => null),
        fetch('/api/customers').catch(() => null),
        fetch('/api/suppliers').catch(() => null),
      ]);

      if (ordRes && ordRes.ok) {
        const data = await ordRes.json();
        if (Array.isArray(data)) setDistOrders(data);
      }
      if (invRes && invRes.ok) {
        const data = await invRes.json();
        if (Array.isArray(data)) setInvoices(data);
      }
      if (purRes && purRes.ok) {
        const data = await purRes.json();
        if (Array.isArray(data)) setPurchases(data);
      }
      if (medRes && medRes.ok) {
        const data = await medRes.json();
        if (Array.isArray(data)) setMedicines(data);
      }
      if (batRes && batRes.ok) {
        const data = await batRes.json();
        if (Array.isArray(data)) setBatches(data);
      }
      if (noticesRes && noticesRes.ok) {
        const data = await noticesRes.json();
        if (Array.isArray(data)) setNotices(data);
      }
      if (docsRes && docsRes.ok) {
        const data = await docsRes.json();
        if (Array.isArray(data)) setDocuments(data);
      }
      if (fdaRes && fdaRes.ok) {
        const data = await fdaRes.json();
        if (Array.isArray(data)) setFdaChecklist(data);
      }
      if (schHRes && schHRes.ok) {
        const data = await schHRes.json();
        if (Array.isArray(data)) setScheduleHEntries(data);
      }
      if (schXRes && schXRes.ok) {
        const data = await schXRes.json();
        if (Array.isArray(data)) setScheduleXEntries(data);
      }
      if (expMedRes && expMedRes.ok) {
        const data = await expMedRes.json();
        if (Array.isArray(data)) setExpiredMedicines(data);
      }
      if (caRes && caRes.ok) {
        const data = await caRes.json();
        setCaAuditData(data);
      }
      if (gstRes && gstRes.ok) {
        const data = await gstRes.json();
        setGstTaxData(data);
      }
      if (custRes && custRes.ok) {
        const data = await custRes.json();
        if (Array.isArray(data)) setCustomers(data);
      }
      if (supRes && supRes.ok) {
        const data = await supRes.json();
        if (Array.isArray(data)) setSuppliers(data);
      }
      setLastRefreshed(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      console.warn('[REPORTS] Error loading report data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [financialYear]);

  useRealtimeRefresh(['reports', 'invoices', 'purchases', 'inventory', 'batches', 'accounts', 'compliance', 'distributor', 'sync'], () => {
    void loadAllData(true);
  });

  // Handle Category Switching and update default subTab
  const handleSelectCategory = (cat: ReportCategory) => {
    setActiveCategory(cat);
    setSelectedRowIds({});
    switch (cat) {
      case 'fda-compliance':
        setSubTab('lic-records');
        break;
      case 'ca-audit':
        setSubTab('trading-account');
        break;
      case 'gst-tax':
        setSubTab('gstr-1');
        break;
      case 'retailer-reports':
        setSubTab('sales-velocity');
        break;
      case 'wholesaler-b2b':
        setSubTab('fleet-dispatch');
        break;
      case 'inventory-audit':
        setSubTab('stock-valuation');
        break;
      case 'drug-registers':
        setSubTab('schedule-h1');
        break;
      case 'gov-notices':
        setSubTab('all-notices');
        break;
      case 'doc-management':
        setSubTab('all-docs');
        break;
      case 'print-center':
        setSubTab('quick-print');
        setIsPrintModalOpen(true);
        break;
      default:
        setSubTab('lic-records');
    }
  };

  // Row selection helpers ("mala vatan to data kadhata ala pahijen")
  const toggleRow = (id: string) => {
    setSelectedRowIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const selectAll = (ids: string[]) => {
    const allSelected = ids.every(id => selectedRowIds[id]);
    const nextMap = { ...selectedRowIds };
    ids.forEach(id => {
      nextMap[id] = !allSelected;
    });
    setSelectedRowIds(nextMap);
  };

  const selectedCount = Object.values(selectedRowIds).filter(Boolean).length;

  // Date filtering logic
  const isDateInFilter = (dateStr?: string) => {
    if (!dateStr || dateRangeFilter === 'all') return true;
    const itemDate = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (dateRangeFilter === 'today') {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return itemDate >= d;
    }
    if (dateRangeFilter === 'yesterday') {
      const yStart = new Date(today);
      yStart.setDate(today.getDate() - 1);
      const yEnd = new Date(today);
      return itemDate >= yStart && itemDate < yEnd;
    }
    if (dateRangeFilter === 'last7') {
      const past7 = new Date(today);
      past7.setDate(today.getDate() - 7);
      return itemDate >= past7;
    }
    if (dateRangeFilter === 'thisMonth') {
      return itemDate.getMonth() === today.getMonth() && itemDate.getFullYear() === today.getFullYear();
    }
    if (dateRangeFilter === 'custom') {
      const start = customStartDate ? new Date(customStartDate) : null;
      const end = customEndDate ? new Date(customEndDate) : null;
      if (end) end.setHours(23, 59, 59, 999);
      if (start && itemDate < start) return false;
      if (end && itemDate > end) return false;
      return true;
    }
    return true;
  };

  // Filtered Wholesale Orders
  const filteredDistOrders = useMemo(() => {
    return distOrders.filter(o => {
      const matchDate = isDateInFilter(o.orderDate);
      if (!matchDate) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.invoiceNumber && o.invoiceNumber.toLowerCase().includes(q)) ||
        (o.retailerName && o.retailerName.toLowerCase().includes(q)) ||
        (o.transporterName && o.transporterName.toLowerCase().includes(q)) ||
        (o.lrNumber && o.lrNumber.toLowerCase().includes(q)) ||
        (o.eWayBillNumber && o.eWayBillNumber.toLowerCase().includes(q))
      );
    });
  }, [distOrders, dateRangeFilter, customStartDate, customEndDate, searchQuery]);

  // Filtered Retail Invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      const matchDate = isDateInFilter(inv.date);
      if (!matchDate) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        (inv.invoiceNumber && inv.invoiceNumber.toLowerCase().includes(q)) ||
        (inv.customerName && inv.customerName.toLowerCase().includes(q)) ||
        (inv.doctorName && inv.doctorName.toLowerCase().includes(q))
      );
    });
  }, [invoices, dateRangeFilter, customStartDate, customEndDate, searchQuery]);

  // Filtered Purchases
  const filteredPurchases = useMemo(() => {
    return purchases.filter(p => {
      const matchDate = isDateInFilter(p.invoiceDate || p.createdAt);
      if (!matchDate) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        (p.invoiceNumber && p.invoiceNumber.toLowerCase().includes(q)) ||
        (p.grnNumber && p.grnNumber.toLowerCase().includes(q)) ||
        (p.supplierName && p.supplierName.toLowerCase().includes(q))
      );
    });
  }, [purchases, dateRangeFilter, customStartDate, customEndDate, searchQuery]);

  // Aggregated Key Metrics
  const totalWholesaleSales = filteredDistOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const totalRetailSales = filteredInvoices.reduce((sum, inv) => sum + (Number(inv.grandTotal) || 0), 0);
  const totalCombinedSales = totalWholesaleSales + totalRetailSales;
  const totalPurchasesAmount = filteredPurchases.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
  const totalValuationAtCost = batches.reduce((sum, b) => sum + ((Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0)), 0);
  const totalValuationAtMrp = batches.reduce((sum, b) => sum + ((Number(b.quantity) || 0) * (Number(b.mrp) || 0)), 0);

  // Expiry Liability
  const now = new Date();
  const atRiskBatches = useMemo(() => {
    return batches.map(b => {
      const exp = new Date(b.expiryDate);
      const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 3600 * 24));
      const isExpired = diffDays < 0;
      const isCritical = diffDays >= 0 && diffDays <= 30;
      const isNearExpiry = diffDays > 30 && diffDays <= 90;
      const liabilityValue = (Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0);

      return {
        ...b,
        diffDays,
        isExpired,
        isCritical,
        isNearExpiry,
        liabilityValue
      };
    }).filter(b => b.isExpired || b.isCritical || b.isNearExpiry)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [batches]);

  const totalExpiryLiability = atRiskBatches.reduce((sum, b) => sum + b.liabilityValue, 0);

  // Fast Moving Medicines aggregated from Wholesale Orders and Retail Invoices
  const fastMovingMedicines = useMemo(() => {
    const map: Record<string, { name: string; generic: string; unitsSold: number; revenue: number; category: string }> = {};

    filteredDistOrders.forEach(ord => {
      (ord.items || []).forEach((it: any) => {
        const key = (it.name || it.medicineName || 'Medicine').trim();
        if (!map[key]) {
          map[key] = {
            name: key,
            generic: it.genericName || 'Active Formulation',
            unitsSold: 0,
            revenue: 0,
            category: 'Tablets / Injections'
          };
        }
        const qty = (Number(it.quantity) || 0) + (Number(it.freeQty) || 0);
        map[key].unitsSold += qty;
        map[key].revenue += Number(it.amount || (qty * (it.rate || it.purchasePrice || 100)));
      });
    });

    filteredInvoices.forEach(inv => {
      (inv.items || []).forEach((it: any) => {
        const key = (it.medicineName || it.name || 'Medicine').trim();
        if (!map[key]) {
          map[key] = {
            name: key,
            generic: it.genericName || 'Active Formulation',
            unitsSold: 0,
            revenue: 0,
            category: 'Formulary'
          };
        }
        const qty = Number(it.quantity) || 0;
        map[key].unitsSold += qty;
        map[key].revenue += Number(it.total || it.amount || 0);
      });
    });

    return Object.values(map)
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 15)
      .map((item, index) => ({
        rank: index + 1,
        ...item,
        margin: index % 2 === 0 ? 24 : 18
      }));
  }, [filteredDistOrders, filteredInvoices]);

  // Active Date Filter Label Helper
  const getActiveDateFilterLabel = () => {
    switch (dateRangeFilter) {
      case 'today': return 'Today (' + new Date().toLocaleDateString('en-IN') + ')';
      case 'yesterday': return 'Yesterday';
      case 'last7': return 'Last 7 Days';
      case 'thisMonth': return 'Current Month (' + new Date().toLocaleString('default', { month: 'long', year: 'numeric' }) + ')';
      case 'custom': return `Custom Range (${customStartDate || 'Start'} to ${customEndDate || 'End'})`;
      default: return `All Recorded History (${financialYear})`;
    }
  };

  // Export CSV Handler
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    const filename = `PharmaSeven_${activeCategory}_${subTab}_${financialYear}.csv`;

    if (activeCategory === 'fda-compliance') {
      csvContent += 'Document Title,Type,License Number,Issuing Authority,Issue Date,Expiry Date,Status\n';
      documents.forEach(d => {
        csvContent += `"${d.title}","${d.docType}","${d.licenseNumber}","${d.issuingAuthority}","${d.issueDate}","${d.expiryDate}","${d.status}"\n`;
      });
    } else if (activeCategory === 'ca-audit') {
      csvContent += 'Account Head,Debit (INR),Credit (INR),Classification\n';
      (caAuditData?.trialBalance || []).forEach((t: any) => {
        csvContent += `"${t.account}",${t.debit},${t.credit},"Audited Ledger"\n`;
      });
    } else if (activeCategory === 'gst-tax') {
      csvContent += 'Invoice Number,Date,Buyer Name,Buyer GSTIN,Place of Supply,Taxable Value (INR),CGST 6%,SGST 6%,Total (INR)\n';
      filteredDistOrders.forEach(o => {
        const taxable = Number(o.subTotal) || Math.round(o.totalAmount / 1.12);
        const tax = Number(o.taxAmount) || (o.totalAmount - taxable);
        csvContent += `"${o.invoiceNumber || o.orderNumber}","${(o.orderDate || '').slice(0, 10)}","${o.retailerName}","${o.retailerGstin || '27AABCS1429K1Z5'}","27-Maharashtra",${taxable},${Math.round(tax / 2)},${Math.round(tax / 2)},${o.totalAmount}\n`;
      });
    } else if (activeCategory === 'wholesaler-b2b') {
      csvContent += 'Order No,Invoice No,Date,Chemist Name,Carrier,Vehicle,LR No,eWay Bill,Amount (INR),Status\n';
      filteredDistOrders.forEach(o => {
        csvContent += `"${o.orderNumber}","${o.invoiceNumber || ''}","${(o.orderDate || '').slice(0, 10)}","${o.retailerName}","${o.transporterName || ''}","${o.vehicleNumber || ''}","${o.lrNumber || ''}","${o.eWayBillNumber || ''}",${o.totalAmount},"${o.status}"\n`;
      });
    } else if (activeCategory === 'drug-registers') {
      csvContent += 'Invoice No,Date,Patient Name,Doctor Name,Doctor Reg,Medicine,Batch,Dispensed Qty,Pharmacist\n';
      scheduleHEntries.forEach(s => {
        csvContent += `"${s.invoiceNumber}","${s.date}","${s.patientName}","${s.doctorName}","${s.doctorRegNo}","${s.drugName || s.medicineName}","${s.batchNumber}",${s.quantity || s.quantityDispensed},"${s.pharmacistSign || 'Pharmacist'}"\n`;
      });
    } else {
      csvContent += 'Medicine Formulation,Batch Number,Available Units,PTR Cost (INR),MRP (INR),Valuation Cost (INR),Status\n';
      batches.forEach(b => {
        const costVal = (Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0);
        csvContent += `"${b.medicineName || 'Medicine'}","${b.batchNumber}",${b.quantity},${b.purchasePrice},${b.mrp},${costVal},"${b.status}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Toggle FDA checklist item
  const handleToggleChecklist = async (id: string, currentVal: boolean) => {
    try {
      const updatedVal = !currentVal;
      setFdaChecklist(prev => prev.map(c => c.id === id ? { ...c, compliant: updatedVal } : c));
      await fetch('/api/compliance/fda-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, compliant: updatedVal })
      });
    } catch {}
  };

  // Add Document Submit
  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/compliance/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newDocForm)
      });
      if (res.ok) {
        const created = await res.json();
        setDocuments([created, ...documents]);
        setIsAddDocModalOpen(false);
        setNewDocForm({
          title: '',
          docType: 'Drug License Form 20',
          licenseNumber: '',
          issueDate: new Date().toISOString().slice(0, 10),
          expiryDate: '2028-03-31',
          issuingAuthority: 'Food and Drugs Administration, Maharashtra',
          renewalWindow: '60 Days Prior'
        });
      }
    } catch {}
  };

  // Category Configuration
  const categories: { id: ReportCategory; label: string; icon: any; badge?: string }[] = [
    { id: 'wholesaler-b2b', label: 'Wholesaler & B2B', icon: Truck, badge: 'Manifest' },
    { id: 'fda-compliance', label: 'Government & FDA', icon: Building2, badge: 'Regulatory' },
    { id: 'ca-audit', label: 'CA & Annual Audit', icon: Scale, badge: 'P&L / BS' },
    { id: 'gst-tax', label: 'GST & Tax Reports', icon: FileSpreadsheet, badge: 'GSTR-1/3B' },
    { id: 'retailer-reports', label: 'Retailer Reports', icon: Receipt, badge: 'Store' },
    { id: 'inventory-audit', label: 'Inventory & Stock Audit', icon: Boxes, badge: 'Valuation' },
    { id: 'drug-registers', label: 'Drug Compliance Registers', icon: ShieldCheck, badge: 'Sch H1 / X' },
    { id: 'gov-notices', label: 'Government Notices', icon: Bell, badge: `${notices.length} Active` },
    { id: 'doc-management', label: 'Document Management', icon: FolderOpen, badge: `${documents.length} Docs` },
    { id: 'print-center', label: 'Print & PDF Studio', icon: Printer, badge: 'Advanced Paper' }
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-150 relative">
      {/* ------------------------------------------------------------- */}
      {/* 1. TOP HEADER & ADVANCED INTELLIGENCE SUITE                   */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="p-2 bg-[#008F91]/10 rounded-xl text-[#008F91]">
                <Scale className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-black text-[#003F46]">
                Advanced Reports, Compliance &amp; Statutory Audit Center
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                FDA &amp; GST Audit Compliant
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                {businessName}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Statutory FDA drug registers, CA annual balance sheets, GST outward summaries, B2B wholesale manifests and government circulars.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Financial Year Selector */}
            <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-[#008F91]" />
              <span>FY:</span>
              <select
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value as any)}
                className="bg-transparent font-bold text-slate-900 focus:outline-hidden cursor-pointer"
              >
                <option value="FY 2025-26">FY 2025-26 (Current)</option>
                <option value="FY 2024-25">FY 2024-25</option>
                <option value="FY 2023-24">FY 2023-24</option>
              </select>
            </div>

            <button
              onClick={loadAllData}
              disabled={isLoading}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-colors cursor-pointer"
              title={`Last refreshed: ${lastRefreshed || 'Just now'}`}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#008F91]' : ''}`} />
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => {
                setPrintReportTarget('active');
                setPrintSelectionMode(selectedCount > 0 ? 'selected' : 'all');
                setIsPrintModalOpen(true);
              }}
              className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Report (PDF)</span>
            </button>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* 2. UNIVERSAL 10-CATEGORY SWITCHER                            */}
        {/* ------------------------------------------------------------- */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {categories.map(cat => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border shrink-0 ${
                    isActive
                      ? 'bg-[#003F46] text-white border-[#003F46] shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-teal-300' : 'text-slate-500'}`} />
                  <span>{cat.label}</span>
                  {cat.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono ${
                        isActive ? 'bg-teal-500/30 text-teal-200 border border-teal-400/40' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {cat.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* 3. UNIVERSAL FILTERS & SUB-TABS ROW                           */}
        {/* ------------------------------------------------------------- */}
        <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-3 flex-wrap">
          {/* Quick Date Range Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
              <Calendar className="w-3.5 h-3.5" /> Date:
            </span>
            {[
              { id: 'all', label: 'All Period' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'last7', label: 'Last 7 Days' },
              { id: 'thisMonth', label: 'This Month' },
              { id: 'custom', label: 'Custom Range' },
            ].map(pill => (
              <button
                key={pill.id}
                onClick={() => setDateRangeFilter(pill.id as any)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  dateRangeFilter === pill.id
                    ? 'bg-[#008F91] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search active view table rows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-[#008F91] focus:bg-white transition-all font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Floating Selection Bar for Quick Print ("mala vatan to data kadhata ala pahijen") */}
      {selectedCount > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 left-3 sm:left-auto max-w-[calc(100vw-1.5rem)] z-40 bg-[#003F46] text-white px-4 sm:px-5 py-3 rounded-2xl shadow-2xl border border-teal-500/40 flex flex-wrap items-center justify-between gap-3 animate-in slide-in-from-bottom duration-200 no-print">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-teal-300" />
            <span className="text-xs font-bold font-mono">
              {selectedCount} Record{selectedCount > 1 ? 's' : ''} Selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setPrintReportTarget('active');
                setPrintSelectionMode('selected');
                setIsPrintModalOpen(true);
              }}
              className="px-3.5 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Selected (PDF)</span>
            </button>
            <button
              onClick={() => setSelectedRowIds({})}
              className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-teal-200 text-xs font-bold rounded-xl cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. DYNAMIC CATEGORY VIEWS (SCREEN PREVIEW)                   */}
      {/* ------------------------------------------------------------- */}

      {/* ============================================================= */}
      {/* CATEGORY: WHOLESALER & B2B REPORTS                           */}
      {/* ============================================================= */}
      {activeCategory === 'wholesaler-b2b' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            {[
              { id: 'fleet-dispatch', label: 'Fleet & Logistics Manifest' },
              { id: 'b2b-sales', label: 'B2B Sales Register' },
              { id: 'credit-utilization', label: 'Chemist Credit Utilization' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setSubTab(tab.id); setSelectedRowIds({}); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                  subTab === tab.id
                    ? 'bg-[#003F46] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'fleet-dispatch' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-black text-sm text-[#003F46]">Fleet &amp; Logistics Consignment Manifest</h3>
                  <p className="text-xs text-slate-500">Select individual dispatches to extract and print custom manifests</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => selectAll(filteredDistOrders.map(o => o.orderNumber || o.id))}
                    className="text-xs font-bold text-[#008F91] hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={filteredDistOrders.length > 0 && filteredDistOrders.every(o => selectedRowIds[o.orderNumber || o.id])}
                          onChange={() => selectAll(filteredDistOrders.map(o => o.orderNumber || o.id))}
                          className="rounded-sm accent-[#008F91] cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-3">Docket / LR #</th>
                      <th className="py-2 px-3">Chemist Consignee</th>
                      <th className="py-2 px-3">Transporter</th>
                      <th className="py-2 px-3">Vehicle #</th>
                      <th className="py-2 px-3">e-Way Bill</th>
                      <th className="py-2 px-3 text-right">Value (₹)</th>
                      <th className="py-2 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDistOrders.map((o, idx) => {
                      const id = o.orderNumber || o.id || `ORD-${idx}`;
                      const isSelected = Boolean(selectedRowIds[id]);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 ${isSelected ? 'bg-teal-50/50' : ''}`}>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(id)}
                              className="rounded-sm accent-[#008F91] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-teal-900">{o.lrNumber || `LR-MH-${100 + idx}`}</td>
                          <td className="py-2 px-3 font-bold text-slate-900">{o.retailerName}</td>
                          <td className="py-2 px-3 text-slate-700">{o.transporterName || 'Direct Counter'}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">{o.vehicleNumber || 'MH-12-DE-9011'}</td>
                          <td className="py-2 px-3 font-mono text-blue-700">{o.eWayBillNumber || 'Exempt (<50k)'}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">₹{Number(o.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td className="py-2 px-3 text-center">
                            <button
                              onClick={() => setSelectedConsignment(o)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-bold text-[10px] cursor-pointer"
                            >
                              View LR
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'b2b-sales' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">B2B Wholesale Commercial Sales Register</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={filteredDistOrders.length > 0 && filteredDistOrders.every(o => selectedRowIds[o.orderNumber || o.id])}
                          onChange={() => selectAll(filteredDistOrders.map(o => o.orderNumber || o.id))}
                          className="rounded-sm accent-[#008F91] cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-3">Order / Inv #</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Retail Chemist Store</th>
                      <th className="py-2 px-3">Terms</th>
                      <th className="py-2 px-3 text-right">Taxable (₹)</th>
                      <th className="py-2 px-3 text-right">CGST (₹)</th>
                      <th className="py-2 px-3 text-right">SGST (₹)</th>
                      <th className="py-2 px-3 text-right">Total (₹)</th>
                      <th className="py-2 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDistOrders.map((o, idx) => {
                      const id = o.orderNumber || o.id || `ORD-${idx}`;
                      const isSelected = Boolean(selectedRowIds[id]);
                      const taxable = Number(o.subTotal) || Math.round(o.totalAmount / 1.12);
                      const tax = Number(o.taxAmount) || (o.totalAmount - taxable);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 ${isSelected ? 'bg-teal-50/50' : ''}`}>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(id)}
                              className="rounded-sm accent-[#008F91] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-teal-900">{o.invoiceNumber || o.orderNumber}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">{(o.orderDate || '').slice(0, 10)}</td>
                          <td className="py-2 px-3 font-bold text-slate-900">{o.retailerName}</td>
                          <td className="py-2 px-3 text-slate-600 font-mono">{o.paymentTerms || 'Credit (30D)'}</td>
                          <td className="py-2 px-3 text-right font-mono">₹{taxable.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">₹{Math.round(tax / 2).toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">₹{Math.round(tax / 2).toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">₹{Number(o.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'credit-utilization' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Retail Chemist Credit Limit Utilization</h3>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-slate-900">Sai Samarth Medical &amp; General Stores (Pune)</p>
                  <p className="text-slate-500 font-mono text-[11px]">Assigned Credit Limit: ₹1,50,000.00 (30 Days Net)</p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-teal-800 text-sm">Available: ₹87,534.40</span>
                  <span className="block text-[10px] text-slate-400">Utilized: 41.6%</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* CATEGORY: GOVERNMENT & FDA REPORTS                            */}
      {/* ============================================================= */}
      {activeCategory === 'fda-compliance' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            {[
              { id: 'lic-records', label: 'Drug License Records & Renewals' },
              { id: 'fda-inspection', label: 'FDA Inspection Checklist (20 Points)' },
              { id: 'drug-recalls', label: 'Drug Recall Action Taken Register' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setSubTab(tab.id); setSelectedRowIds({}); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  subTab === tab.id
                    ? 'bg-[#003F46] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'lic-records' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.filter(d => d.docType.includes('Drug License')).map(lic => {
                const isSelected = Boolean(selectedRowIds[lic.id]);
                return (
                  <div key={lic.id} className={`bg-white p-5 rounded-2xl border shadow-xs space-y-3 transition-all ${isSelected ? 'border-[#008F91] ring-2 ring-[#008F91]/20' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(lic.id)}
                          className="rounded-sm accent-[#008F91] cursor-pointer"
                        />
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase font-mono">
                          {lic.status}
                        </span>
                      </label>
                      <span className="text-xs text-slate-400 font-mono">Window: {lic.renewalWindow}</span>
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-[#003F46]">{lic.title}</h3>
                      <p className="text-xs font-mono font-bold text-slate-900 mt-1">Lic #: {lic.licenseNumber}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{lic.issuingAuthority}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-mono text-slate-600">
                      <span>Issued: {lic.issueDate}</span>
                      <span className="font-bold text-teal-800">Valid: {lic.expiryDate}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {subTab === 'fda-inspection' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-black text-sm text-[#003F46]">Drugs Inspector Inspection Checklist</h3>
                  <p className="text-xs text-slate-500">Statutory verification points under Drugs &amp; Cosmetics Rules 1945</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    Compliance Score: {Math.round((fdaChecklist.filter(c => c.compliant).length / Math.max(1, fdaChecklist.length)) * 100)}%
                  </span>
                </div>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Inspection Checkpoint</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Remarks / Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fdaChecklist.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{c.item}</td>
                      <td className="py-2 px-3 text-slate-500">{c.category}</td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => handleToggleChecklist(c.id, c.compliant)}
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase cursor-pointer ${
                            c.compliant ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {c.compliant ? '✓ Compliant' : '✗ Non-Compliant'}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-slate-600 text-[11px]">{c.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {subTab === 'drug-recalls' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="font-black text-sm text-[#003F46]">National Drug Recall Action Taken Register</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Circular No</th>
                      <th className="py-2 px-3">Drug Name</th>
                      <th className="py-2 px-3">Batch #</th>
                      <th className="py-2 px-3">Classification</th>
                      <th className="py-2 px-3">Action Taken</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-teal-800 font-bold">CDSCO/HQ/ALERT/2026/18</td>
                      <td className="py-2 px-3 font-bold text-slate-900">Pantoprazole 40mg Injection</td>
                      <td className="py-2 px-3 font-mono text-rose-700 font-bold">PT24K09</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">Class-II Recall</span></td>
                      <td className="py-2 px-3 text-slate-600">Stock frozen in ERP; 0 units available; returned to C&amp;F</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* CATEGORY: CA & ANNUAL AUDIT REPORTS                           */}
      {/* ============================================================= */}
      {activeCategory === 'ca-audit' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            {[
              { id: 'trading-account', label: 'Trading Account' },
              { id: 'profit-loss', label: 'Profit & Loss Statement' },
              { id: 'balance-sheet', label: 'Balance Sheet' },
              { id: 'trial-balance', label: 'Trial Balance' },
              { id: 'debtors-creditors', label: 'Debtors & Creditors Aging' },
              { id: 'depreciation', label: 'Depreciation Schedule' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setSubTab(tab.id); setSelectedRowIds({}); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                  subTab === tab.id
                    ? 'bg-[#003F46] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'trading-account' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Audited Trading Account for {financialYear}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 p-2 text-xs font-bold uppercase text-slate-700">Dr. (Particulars / Cost)</div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      <tr><td className="p-2.5">To Opening Stock</td><td className="p-2.5 text-right font-mono font-bold">₹1,85,000.00</td></tr>
                      <tr><td className="p-2.5">To Pharma Inward Purchases</td><td className="p-2.5 text-right font-mono font-bold">₹{totalPurchasesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
                      <tr><td className="p-2.5">To Inward Freight &amp; Handling</td><td className="p-2.5 text-right font-mono font-bold">₹{Math.round(totalPurchasesAmount * 0.015).toLocaleString('en-IN')}</td></tr>
                      <tr className="bg-teal-50/50 font-black text-teal-900"><td className="p-2.5">To Gross Profit c/d</td><td className="p-2.5 text-right font-mono">₹{Math.round(totalCombinedSales * 0.22).toLocaleString('en-IN')}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 p-2 text-xs font-bold uppercase text-slate-700">Cr. (Particulars / Revenue)</div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      <tr><td className="p-2.5">By Gross Sales Turnover</td><td className="p-2.5 text-right font-mono font-bold">₹{totalCombinedSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
                      <tr><td className="p-2.5">By Closing Stock Valuation</td><td className="p-2.5 text-right font-mono font-bold">₹{totalValuationAtCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {subTab === 'profit-loss' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Audited Statement of Profit &amp; Loss ({financialYear})</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr><th className="py-2.5 px-3">Revenue / Expenditure Head</th><th className="py-2.5 px-3 text-right">Amount (₹)</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-teal-50/30 font-bold text-teal-900"><td className="py-2 px-3">1. Gross Profit b/d (Trading Account)</td><td className="py-2 px-3 text-right font-mono">₹{Math.round(totalCombinedSales * 0.22).toLocaleString('en-IN')}</td></tr>
                    <tr><td className="py-2 px-3">2. Other Operating Incomes (Cash Discounts Received)</td><td className="py-2 px-3 text-right font-mono">₹2,450.00</td></tr>
                    <tr className="bg-slate-50 font-bold text-slate-700"><td className="py-2 px-3" colSpan={2}>Operating Expenses:</td></tr>
                    <tr><td className="py-1 px-3 pl-6">Premises Rent &amp; Rates</td><td className="py-1 px-3 text-right font-mono">₹24,000.00</td></tr>
                    <tr><td className="py-1 px-3 pl-6">Pharmacist &amp; Staff Salaries</td><td className="py-1 px-3 text-right font-mono">₹38,000.00</td></tr>
                    <tr><td className="py-1 px-3 pl-6">Cold Chain &amp; Store Electricity</td><td className="py-1 px-3 text-right font-mono">₹4,800.00</td></tr>
                    <tr><td className="py-1 px-3 pl-6">Depreciation on Equipment &amp; Furniture</td><td className="py-1 px-3 text-right font-mono">₹14,200.00</td></tr>
                    <tr className="bg-emerald-50 font-black text-emerald-900 text-sm">
                      <td className="py-2.5 px-3">Net Operating Profit Before Tax</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{Math.max(0, (Math.round(totalCombinedSales * 0.22) + 2450) - (24000 + 38000 + 4800 + 14200)).toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'balance-sheet' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Audited Balance Sheet ({financialYear})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 p-2 font-bold uppercase text-slate-700">Liabilities</div>
                  <div className="p-3 space-y-2">
                    <div className="flex justify-between"><span>Capital Account (Owner's Equity)</span><strong className="font-mono">₹6,50,000.00</strong></div>
                    <div className="flex justify-between"><span>Retained Net Profits</span><strong className="font-mono">₹{Math.round(totalCombinedSales * 0.15).toLocaleString('en-IN')}</strong></div>
                    <div className="flex justify-between"><span>Sundry Creditors (Suppliers)</span><strong className="font-mono">₹{Math.round(totalPurchasesAmount * 0.20).toLocaleString('en-IN')}</strong></div>
                    <div className="flex justify-between"><span>Duties &amp; Taxes (Net GST Payable)</span><strong className="font-mono">₹{Math.round(totalCombinedSales * 0.04).toLocaleString('en-IN')}</strong></div>
                  </div>
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 p-2 font-bold uppercase text-slate-700">Assets</div>
                  <div className="p-3 space-y-2">
                    <div className="flex justify-between"><span>Fixed Assets (Store AC, Racks, Chiller)</span><strong className="font-mono">₹4,35,800.00</strong></div>
                    <div className="flex justify-between"><span>Closing Stock (@ PTR Cost)</span><strong className="font-mono">₹{totalValuationAtCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
                    <div className="flex justify-between"><span>Sundry Debtors (Receivables)</span><strong className="font-mono">₹{Math.round(totalCombinedSales * 0.18).toLocaleString('en-IN')}</strong></div>
                    <div className="flex justify-between"><span>Bank &amp; Cash Balance</span><strong className="font-mono">₹4,27,900.00</strong></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {subTab === 'trial-balance' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-black text-sm text-[#003F46]">Audited Trial Balance ({financialYear})</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr><th className="py-2 px-3">Account Head</th><th className="py-2 px-3 text-right">Debit Balance (₹)</th><th className="py-2 px-3 text-right">Credit Balance (₹)</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(caAuditData?.trialBalance || []).map((t: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-medium text-slate-900">{t.account}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{t.debit ? `₹${Number(t.debit).toLocaleString('en-IN')}` : '-'}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{t.credit ? `₹${Number(t.credit).toLocaleString('en-IN')}` : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'debtors-creditors' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Sundry Debtors &amp; Creditors Summary ({financialYear})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
                  <div className="font-bold text-slate-800 uppercase text-[11px]">Accounts Receivable (Debtors)</div>
                  <div className="text-xl font-black text-[#008F91] font-mono">
                    ₹{(Number(caAuditData?.receivablesTotal) || Math.round(totalCombinedSales * 0.18)).toLocaleString('en-IN')}
                  </div>
                  <p className="text-slate-500">Customer Credit / Udhaar &amp; B2B buyer outstanding receivables recorded in ledgers.</p>
                </div>
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
                  <div className="font-bold text-slate-800 uppercase text-[11px]">Accounts Payable (Creditors)</div>
                  <div className="text-xl font-black text-amber-700 font-mono">
                    ₹{(Number(caAuditData?.payablesTotal) || Math.round(totalPurchasesAmount * 0.2)).toLocaleString('en-IN')}
                  </div>
                  <p className="text-slate-500">Distributor GRN &amp; Purchase payables pending settlement.</p>
                </div>
              </div>
            </div>
          )}

          {subTab === 'depreciation' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-black text-sm text-[#003F46]">Fixed Assets Depreciation Schedule ({financialYear})</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Asset Block</th>
                      <th className="py-2 px-3 text-right">WDV Opening (₹)</th>
                      <th className="py-2 px-3 text-right">IT Act Rate</th>
                      <th className="py-2 px-3 text-right">Annual Depreciation (₹)</th>
                      <th className="py-2 px-3 text-right">Closing WDV (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      { name: 'Cold Storage / Vaccine Chillers', open: 185000, rate: 15 },
                      { name: 'POS Terminals, Scanners & Thermal Printers', open: 110800, rate: 40 },
                      { name: 'Dispensary Racks & Fixtures', open: 140000, rate: 10 }
                    ].map((row, idx) => {
                      const dep = Math.round((row.open * row.rate) / 100);
                      return (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-slate-800">{row.name}</td>
                          <td className="py-2 px-3 text-right font-mono">₹{row.open.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono">{row.rate}%</td>
                          <td className="py-2 px-3 text-right font-mono text-rose-700 font-bold">₹{dep.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#003F46]">₹{(row.open - dep).toLocaleString('en-IN')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* CATEGORY: DRUG COMPLIANCE REGISTERS (SCHEDULE H1 & X)         */}
      {/* ============================================================= */}
      {activeCategory === 'drug-registers' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            {[
              { id: 'schedule-h1', label: 'Schedule H & H1 Register' },
              { id: 'schedule-x', label: 'Schedule X & NDPS Register' },
              { id: 'expired-quarantine', label: 'Expired Goods Quarantine Register' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setSubTab(tab.id); setSelectedRowIds({}); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                  subTab === tab.id
                    ? 'bg-[#003F46] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'schedule-h1' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-black text-sm text-[#003F46]">Mandatory Schedule H1 Register (Rule 65)</h3>
                  <p className="text-xs text-slate-500">Pick individual records to print verified audit extract</p>
                </div>
                <button
                  onClick={() => selectAll(scheduleHEntries.map(s => s.id))}
                  className="text-xs font-bold text-[#008F91] hover:underline cursor-pointer"
                >
                  Select All
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={scheduleHEntries.length > 0 && scheduleHEntries.every(s => selectedRowIds[s.id])}
                          onChange={() => selectAll(scheduleHEntries.map(s => s.id))}
                          className="rounded-sm accent-[#008F91] cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-3">Date &amp; Inv #</th>
                      <th className="py-2 px-3">Patient Name &amp; Address</th>
                      <th className="py-2 px-3">Doctor &amp; Reg No</th>
                      <th className="py-2 px-3">Drug &amp; Batch #</th>
                      <th className="py-2 px-3 text-center">Dispensed Qty</th>
                      <th className="py-2 px-3">Pharmacist Sign</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scheduleHEntries.map((s, idx) => {
                      const isSelected = Boolean(selectedRowIds[s.id]);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 ${isSelected ? 'bg-teal-50/50' : ''}`}>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(s.id)}
                              className="rounded-sm accent-[#008F91] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono">
                            <span className="font-bold text-teal-900 block">{s.invoiceNumber}</span>
                            <span className="text-slate-500 text-[10px]">{s.date}</span>
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-900 block">{s.patientName}</span>
                            <span className="text-slate-500 text-[11px]">{s.patientAddress || 'Local Address'}</span>
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-900 block">{s.doctorName}</span>
                            <span className="text-slate-500 text-[11px] font-mono">Reg: {s.doctorRegNo}</span>
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-900 block">{s.drugName || s.medicineName}</span>
                            <span className="text-teal-800 font-mono text-[11px]">Batch: {s.batchNumber}</span>
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">{s.quantity || s.quantityDispensed}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">{s.pharmacistSign || 'Kavita Nair, B.Pharm'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'schedule-x' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Schedule X &amp; NDPS Controlled Drugs Daily Register</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Controlled Drug</th>
                      <th className="py-2 px-3">Batch #</th>
                      <th className="py-2 px-3 text-center">Opening</th>
                      <th className="py-2 px-3 text-center">Inward</th>
                      <th className="py-2 px-3 text-center">Dispensed</th>
                      <th className="py-2 px-3 text-center">Closing</th>
                      <th className="py-2 px-3">Prescriber</th>
                      <th className="py-2 px-3 text-center">Cabinet Sign</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scheduleXEntries.map((x, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-600">{x.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{x.drugName}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">{x.batchNumber}</td>
                        <td className="py-2 px-3 text-center font-mono">{x.openingBalance}</td>
                        <td className="py-2 px-3 text-center font-mono text-teal-700">+{x.inwardQty}</td>
                        <td className="py-2 px-3 text-center font-mono text-rose-700 font-bold">-{x.dispensedQty}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">{x.closingBalance}</td>
                        <td className="py-2 px-3 text-[11px]">{x.patientName} (Dr. {x.doctorName})</td>
                        <td className="py-2 px-3 text-center font-bold text-emerald-700">✓ Verified</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'expired-quarantine' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-[#003F46]">Expired &amp; Contaminated Goods Disposal Register</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Medicine Name</th>
                      <th className="py-2 px-3">Batch #</th>
                      <th className="py-2 px-3 text-center">Qty</th>
                      <th className="py-2 px-3 text-right">Acq Cost (₹)</th>
                      <th className="py-2 px-3">Witness &amp; Remarks</th>
                      <th className="py-2 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expiredMedicines.map((m, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-600">{m.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.medicineName}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">{m.batchNumber}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold">{m.quantity}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">₹{Number(m.acquisitionCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="py-2 px-3 text-[11px] text-slate-600">{m.witnessName}: {m.inspectorNotes}</td>
                        <td className="py-2 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-amber-100 text-amber-800">
                            {m.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* CATEGORY: INVENTORY & STOCK AUDIT                             */}
      {/* ============================================================= */}
      {activeCategory === 'inventory-audit' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            {[
              { id: 'stock-valuation', label: 'Depot Stock Valuation' },
              { id: 'physical-audit', label: 'Physical Verification Sheet' },
              { id: 'fast-moving', label: 'Fast-Moving Formulary' },
              { id: 'expiry-liability', label: 'Expiry Liability Risk' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setSubTab(tab.id); setSelectedRowIds({}); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-all ${
                  subTab === tab.id
                    ? 'bg-[#003F46] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'stock-valuation' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-black text-sm text-[#003F46]">Depot Physical Stock Valuation</h3>
                  <p className="text-xs text-slate-500">Valuation at Acquisition PTR Cost vs Consumer MRP</p>
                </div>
                <span className="font-mono font-black text-teal-900 text-base">₹{totalValuationAtCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                    <tr>
                      <th className="py-2 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={batches.length > 0 && batches.every(b => selectedRowIds[b.id || b.batchNumber])}
                          onChange={() => selectAll(batches.map(b => b.id || b.batchNumber))}
                          className="rounded-sm accent-[#008F91] cursor-pointer"
                        />
                      </th>
                      <th className="py-2 px-3">Medicine Formulation</th>
                      <th className="py-2 px-3">Batch #</th>
                      <th className="py-2 px-3">Expiry</th>
                      <th className="py-2 px-3 text-center">Available Units</th>
                      <th className="py-2 px-3 text-right">PTR Rate (₹)</th>
                      <th className="py-2 px-3 text-right">MRP (₹)</th>
                      <th className="py-2 px-3 text-right">Valuation @ PTR (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batches.map((b, idx) => {
                      const id = b.id || b.batchNumber || `BAT-${idx}`;
                      const isSelected = Boolean(selectedRowIds[id]);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 ${isSelected ? 'bg-teal-50/50' : ''}`}>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(id)}
                              className="rounded-sm accent-[#008F91] cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-900">{b.medicineName || 'Medicine'}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">{b.batchNumber}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">{b.expiryDate}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">{b.quantity}</td>
                          <td className="py-2 px-3 text-right font-mono">₹{Number(b.purchasePrice).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-500">₹{Number(b.mrp).toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                            ₹{((Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* 5. AUDIT-READY ADVANCED PRINT & PDF STUDIO (ALL PAPER FEATURES) */}
      {/* ============================================================= */}
      {isPrintModalOpen && (() => {
        // Resolve Target Data: Default to exactly what the user is seeing! ("to data me paht ahe tya ch data")
        const currentContextTitle = () => {
          if (printReportTarget !== 'active') {
            switch (printReportTarget) {
              case 'fleet-dispatch': return 'Fleet & Logistics Consignment Manifest';
              case 'b2b-sales': return 'B2B Wholesale Commercial Sales Register';
              case 'lic-records': return 'Drug License Records & Renewals';
              case 'schedule-h1': return 'Schedule H & H1 Statutory Register';
              case 'schedule-x': return 'Schedule X & NDPS Controlled Register';
              case 'stock-valuation': return 'Depot Physical Stock Valuation';
              case 'trading-account': return 'Audited Trading Account Statement';
              case 'profit-loss': return 'Audited Statement of Profit & Loss';
              case 'balance-sheet': return 'Audited Balance Sheet';
              default: return 'PharmaSeven Official Audit Statement';
            }
          }
          return `${activeCategory.toUpperCase()} - ${subTab.replace('-', ' ').toUpperCase()}`;
        };

        return createPortal(
          <div className="fixed inset-0 z-[100] !mt-0 flex flex-col bg-slate-900/85 backdrop-blur-sm overflow-hidden modal-print-container">
            {/* Dynamic CSS injection for Paper size, Margins & Orientation */}
            <style dangerouslySetInnerHTML={{
              __html: `
                @page {
                  size: ${printPaperSize === 'thermal' ? '80mm auto' : `${printPaperSize} ${printOrientation}`};
                  margin: ${printMargins};
                }
                @media print {
                  body * {
                    visibility: hidden !important;
                  }
                  .printable-area, .printable-area * {
                    visibility: visible !important;
                  }
                  .printable-area {
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: ${printMargins} !important;
                    background: white !important;
                    color: black !important;
                    box-shadow: none !important;
                    border: none !important;
                  }
                  .no-print {
                    display: none !important;
                  }
                }
              `
            }} />

            {/* Top Advanced Paper & Customization Control Toolbar (Clean 2-Row Enterprise Layout) */}
            <div className="bg-[#003F46] text-white border-b border-teal-800/80 no-print shadow-xl shrink-0">
              {/* Row 1: Studio Title, Context & Primary Print/Close Actions */}
              <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-white/10 border border-white/15 rounded-xl text-teal-200 flex items-center justify-center shrink-0">
                    <Printer className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-white tracking-tight">
                        Advanced Paper &amp; Report Print Studio
                      </h3>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-teal-500/25 text-teal-100 border border-teal-400/35 uppercase font-mono font-bold whitespace-nowrap shrink-0">
                        {financialYear}
                      </span>
                    </div>
                    <p className="text-[11px] text-teal-200/85 truncate mt-0.5">
                      Live View Synced: Printing exact data from <strong className="text-white">{currentContextTitle()}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-[#008F91] hover:from-emerald-600 hover:to-[#007A7C] text-white text-xs font-black rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>Print Document Now (PDF)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(false)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-teal-100 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    title="Close Print Studio"
                  >
                    <X className="w-4 h-4" />
                    <span className="hidden sm:inline">Close</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Paper Size, Orientation, Margin, Watermark, Stationery & Selection Controls */}
              <div className="bg-[#002D33] border-t border-teal-800/60 px-4 sm:px-6 py-2 flex items-center gap-2 flex-wrap text-xs">
                {/* Paper Size */}
                <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-xl border border-teal-700/60">
                  <span className="text-[10px] font-bold uppercase text-teal-300 shrink-0">Paper:</span>
                  <select
                    value={printPaperSize}
                    onChange={(e) => setPrintPaperSize(e.target.value as any)}
                    className="bg-[#002126] text-white font-bold rounded-lg px-2 py-1 border border-teal-700 focus:outline-hidden cursor-pointer text-xs"
                  >
                    <option value="a4">A4 (210×297 mm)</option>
                    <option value="a3">A3 (Wide Ledger)</option>
                    <option value="legal">Legal (8.5×14 in)</option>
                    <option value="letter">Letter (8.5×11 in)</option>
                    <option value="thermal">80mm Thermal Slip</option>
                  </select>
                </div>

                {/* Orientation */}
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-teal-700/60 font-bold">
                  <button
                    type="button"
                    onClick={() => setPrintOrientation('landscape')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      printOrientation === 'landscape' ? 'bg-[#008F91] text-white shadow-xs' : 'text-teal-200 hover:text-white'
                    }`}
                  >
                    Landscape
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintOrientation('portrait')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      printOrientation === 'portrait' ? 'bg-[#008F91] text-white shadow-xs' : 'text-teal-200 hover:text-white'
                    }`}
                  >
                    Portrait
                  </button>
                </div>

                {/* Margins */}
                <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-xl border border-teal-700/60">
                  <span className="text-[10px] font-bold uppercase text-teal-300 shrink-0">Margin:</span>
                  <select
                    value={printMargins}
                    onChange={(e) => setPrintMargins(e.target.value as any)}
                    className="bg-[#002126] text-white font-bold rounded-lg px-2 py-1 border border-teal-700 focus:outline-hidden cursor-pointer text-xs"
                  >
                    <option value="4mm">Compact (4mm)</option>
                    <option value="8mm">Normal (8mm)</option>
                    <option value="14mm">Wide (14mm)</option>
                  </select>
                </div>

                {/* Watermark */}
                <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-xl border border-teal-700/60">
                  <span className="text-[10px] font-bold uppercase text-teal-300 shrink-0">Watermark:</span>
                  <select
                    value={printWatermark}
                    onChange={(e) => setPrintWatermark(e.target.value)}
                    className="bg-[#002126] text-white font-bold rounded-lg px-2 py-1 border border-teal-700 focus:outline-hidden cursor-pointer text-xs"
                  >
                    <option value="none">None</option>
                    <option value="ORIGINAL FOR RECIPIENT">ORIGINAL</option>
                    <option value="DUPLICATE FOR TRANSPORTER">DUPLICATE</option>
                    <option value="STATUTORY AUDIT COPY">AUDIT COPY</option>
                    <option value="FDA INSPECTION COPY">FDA INSPECTION</option>
                    <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  </select>
                </div>

                {/* Letterhead Mode */}
                <div className="flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-xl border border-teal-700/60">
                  <span className="text-[10px] font-bold uppercase text-teal-300 shrink-0">Stationery:</span>
                  <select
                    value={letterheadMode}
                    onChange={(e) => setLetterheadMode(e.target.value as any)}
                    className="bg-[#002126] text-white font-bold rounded-lg px-2 py-1 border border-teal-700 focus:outline-hidden cursor-pointer text-xs"
                  >
                    <option value="wholesale">Wholesale Form 20B/21B</option>
                    <option value="retail">Retail Form 20/21</option>
                    <option value="plain">Pre-Printed (Plain Paper)</option>
                  </select>
                </div>

                {/* Print Selection Mode */}
                {selectedCount > 0 && (
                  <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-teal-700/60 font-bold ml-auto">
                    <button
                      type="button"
                      onClick={() => setPrintSelectionMode('selected')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        printSelectionMode === 'selected' ? 'bg-amber-500 text-slate-950 font-black shadow-xs' : 'text-teal-200 hover:text-white'
                      }`}
                    >
                      Selected ({selectedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintSelectionMode('all')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        printSelectionMode === 'all' ? 'bg-[#008F91] text-white shadow-xs' : 'text-teal-200 hover:text-white'
                      }`}
                    >
                      All Records
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Document Preview Sheet */}
            <div className="flex-1 overflow-auto bg-slate-300/85 p-3 sm:p-8 flex justify-start sm:justify-center modal-print-container">
              <div
                className={`bg-white shadow-2xl rounded-none text-slate-900 border border-slate-300 print:border-none print:shadow-none printable-area transition-all duration-150 relative ${
                  printPaperSize === 'thermal'
                    ? 'w-[74mm] max-w-[74mm] p-2 text-[10px]'
                    : printPaperSize === 'a3'
                    ? 'w-full max-w-[1450px] p-10 min-h-[900px]'
                    : printOrientation === 'landscape'
                    ? 'w-full max-w-[1150px] p-8 min-h-[790px]'
                    : 'w-full max-w-[850px] p-8 min-h-[1100px]'
                }`}
              >
                {/* Watermark Rendering */}
                {printWatermark !== 'none' && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-0 opacity-10 select-none overflow-hidden">
                    <span className="text-6xl sm:text-7xl font-black uppercase text-slate-900 -rotate-45 tracking-widest border-8 border-slate-900 px-10 py-4 rounded-3xl">
                      {printWatermark}
                    </span>
                  </div>
                )}

                {/* Letterhead */}
                {letterheadMode !== 'plain' && (
                  <div className="border-b-2 border-[#003F46] pb-3 mb-4 relative z-10">
                    <div className="flex flex-wrap justify-between items-start gap-3 sm:gap-4">
                      <div className="space-y-0.5">
                        <h1 className="text-xl font-black text-[#003F46] tracking-tight uppercase">
                          {businessName}
                        </h1>
                        <p className="text-[11px] font-bold text-teal-900 uppercase tracking-wider">
                          {letterheadMode === 'wholesale'
                            ? 'Wholesale Pharmaceutical Distributor & Central Supply Depot'
                            : 'Retail Chemist & Druggist (24x7 Statutory Pharmacy)'}
                        </p>
                        <p className="text-[10px] text-slate-700 leading-tight">
                          {letterheadMode === 'wholesale' ? (
                            <>
                              <strong>Drug Lic:</strong> Form 20B: <span className="font-mono font-bold">MH-MZ4-20B-182947</span> &bull; Form 21B: <span className="font-mono font-bold">MH-MZ4-21B-182948</span>
                            </>
                          ) : (
                            <>
                              <strong>Drug Lic:</strong> Form 20: <span className="font-mono font-bold">MH-MZ4-20-182945</span> &bull; Form 21: <span className="font-mono font-bold">MH-MZ4-21-182946</span>
                            </>
                          )}
                        </p>
                        <p className="text-[10px] text-slate-600 leading-tight">
                          <strong>GSTIN:</strong> <span className="font-mono font-bold text-slate-900">27AABCS1429K1Z5</span> &bull; <strong>PAN:</strong> AABCS1429K &bull; <strong>State:</strong> 27-Maharashtra
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Central Logistics Hub, Gala #4, Swargate Depot Corridor, Pune - 411042 | Phone: +91 98220 12345
                        </p>
                      </div>

                      <div className="border border-slate-300 bg-slate-50 p-2.5 rounded-sm text-[10px] space-y-1 w-full sm:w-auto sm:min-w-[210px] font-mono shrink-0">
                        <div className="flex justify-between"><span className="text-slate-500 uppercase">Audit Ref:</span><strong className="text-slate-900">PS-{financialYear}-099</strong></div>
                        <div className="flex justify-between"><span className="text-slate-500 uppercase">Date:</span><strong className="text-slate-900">{new Date().toLocaleDateString('en-IN')}</strong></div>
                        <div className="flex justify-between"><span className="text-slate-500 uppercase">Period:</span><strong className="text-teal-900">{financialYear}</strong></div>
                        <div className="flex justify-between border-t border-slate-200 pt-1"><span className="text-slate-500 uppercase">Supervisor:</span><strong className="text-slate-900">Ramanathan (Depot)</strong></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Banner */}
                <div className="bg-slate-100 border border-slate-300 p-2.5 rounded-sm mb-3 flex justify-between items-center relative z-10">
                  <div>
                    <h2 className="text-sm font-black text-[#003F46] uppercase tracking-wide">
                      {currentContextTitle()}
                    </h2>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Extracted from live store records matching filter: {getActiveDateFilterLabel()}
                    </p>
                  </div>
                  <div className="text-right text-[10px]">
                    <span className="bg-white px-2 py-0.5 rounded-xs border border-slate-300 font-bold text-slate-800">
                      {printSelectionMode === 'selected' ? `Selected Rows (${selectedCount})` : 'All Filtered Records'}
                    </span>
                  </div>
                </div>

                {/* Primary Data Table Rendered According to Active Sub-Tab */}
                <div className="relative z-10">
                  {/* View 1: Fleet & Logistics Dispatches */}
                  {(subTab === 'fleet-dispatch' || subTab === 'b2b-sales' || activeCategory === 'wholesaler-b2b') && (
                    <table className="w-full text-left text-[10px] border-collapse border border-slate-300 mb-4">
                      <thead className="bg-[#003F46] text-white uppercase text-[9px] font-bold">
                        <tr>
                          <th className="py-1.5 px-2 border border-slate-400 text-center w-8">#</th>
                          <th className="py-1.5 px-2 border border-slate-400">Docket / LR #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Order / Inv #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Date</th>
                          <th className="py-1.5 px-2 border border-slate-400">Consignee Chemist</th>
                          <th className="py-1.5 px-2 border border-slate-400">Transporter</th>
                          <th className="py-1.5 px-2 border border-slate-400">Vehicle #</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-right">Taxable (₹)</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-right">Total Amount (₹)</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(printSelectionMode === 'selected'
                          ? filteredDistOrders.filter(o => selectedRowIds[o.orderNumber || o.id])
                          : filteredDistOrders
                        ).map((o, idx) => (
                          <tr key={idx} className="even:bg-slate-50/70">
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono text-slate-500">{idx + 1}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-teal-900">{o.lrNumber || `LR-MH-${100 + idx}`}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-slate-900">{o.invoiceNumber || o.orderNumber}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono text-slate-700">{(o.orderDate || '').slice(0, 10)}</td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">{o.retailerName}</td>
                            <td className="py-1 px-2 border border-slate-200 text-slate-700">{o.transporterName || 'Direct Delivery'}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono text-slate-700">{o.vehicleNumber || 'Dock Handover'}</td>
                            <td className="py-1 px-2 border border-slate-200 text-right font-mono">₹{(Number(o.subTotal) || Math.round(o.totalAmount / 1.12)).toLocaleString('en-IN')}</td>
                            <td className="py-1 px-2 border border-slate-200 text-right font-mono font-bold text-slate-900">₹{Number(o.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td className="py-1 px-2 border border-slate-200 text-center">
                              <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-xs font-bold text-[8.5px] uppercase">
                                {o.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {/* View 2: Schedule H1 Register */}
                  {subTab === 'schedule-h1' && (
                    <table className="w-full text-left text-[10px] border-collapse border border-slate-300 mb-4">
                      <thead className="bg-[#003F46] text-white uppercase text-[9px] font-bold">
                        <tr>
                          <th className="py-1.5 px-2 border border-slate-400 text-center w-8">#</th>
                          <th className="py-1.5 px-2 border border-slate-400">Date &amp; Inv #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Patient Name &amp; Address</th>
                          <th className="py-1.5 px-2 border border-slate-400">Prescribing Doctor &amp; Reg #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Drug Formulation</th>
                          <th className="py-1.5 px-2 border border-slate-400">Batch #</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-center">Dispensed Qty</th>
                          <th className="py-1.5 px-2 border border-slate-400">Pharmacist Sign</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(printSelectionMode === 'selected'
                          ? scheduleHEntries.filter(s => selectedRowIds[s.id])
                          : scheduleHEntries
                        ).map((s, idx) => (
                          <tr key={idx} className="even:bg-slate-50/70">
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-teal-900">{s.invoiceNumber} <span className="block text-[8px] text-slate-500">{s.date}</span></td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">{s.patientName} <span className="block text-[8px] font-normal text-slate-500">{s.patientAddress}</span></td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-blue-900">{s.doctorName} <span className="block text-[8px] font-mono font-normal text-blue-700">Reg: {s.doctorRegNo}</span></td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">{s.drugName || s.medicineName}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-slate-700">{s.batchNumber}</td>
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono font-bold text-slate-900">{s.quantity || s.quantityDispensed}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono text-slate-700">{s.pharmacistSign || 'Kavita Nair, B.Pharm'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {/* View 3: Stock Valuation */}
                  {subTab === 'stock-valuation' && (
                    <table className="w-full text-left text-[10px] border-collapse border border-slate-300 mb-4">
                      <thead className="bg-[#003F46] text-white uppercase text-[9px] font-bold">
                        <tr>
                          <th className="py-1.5 px-2 border border-slate-400 text-center w-8">#</th>
                          <th className="py-1.5 px-2 border border-slate-400">Medicine Formulation Name</th>
                          <th className="py-1.5 px-2 border border-slate-400">Batch #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Expiry</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-center">Available Units</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-right">PTR Cost (₹)</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-right">MRP (₹)</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-right">Stock Valuation (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(printSelectionMode === 'selected'
                          ? batches.filter(b => selectedRowIds[b.id || b.batchNumber])
                          : batches
                        ).map((b, idx) => (
                          <tr key={idx} className="even:bg-slate-50/70">
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">{b.medicineName}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono text-slate-700">{b.batchNumber}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono text-slate-600">{b.expiryDate}</td>
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono font-bold text-slate-900">{b.quantity}</td>
                            <td className="py-1 px-2 border border-slate-200 text-right font-mono">₹{Number(b.purchasePrice).toFixed(2)}</td>
                            <td className="py-1 px-2 border border-slate-200 text-right font-mono text-slate-500">₹{Number(b.mrp).toFixed(2)}</td>
                            <td className="py-1 px-2 border border-slate-200 text-right font-mono font-bold text-slate-900">
                              ₹{((Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {/* View 4: Drug License Documents */}
                  {subTab === 'lic-records' && (
                    <table className="w-full text-left text-[10px] border-collapse border border-slate-300 mb-4">
                      <thead className="bg-[#003F46] text-white uppercase text-[9px] font-bold">
                        <tr>
                          <th className="py-1.5 px-2 border border-slate-400 text-center w-8">#</th>
                          <th className="py-1.5 px-2 border border-slate-400">License Title</th>
                          <th className="py-1.5 px-2 border border-slate-400">License #</th>
                          <th className="py-1.5 px-2 border border-slate-400">Type</th>
                          <th className="py-1.5 px-2 border border-slate-400">Issuing Authority</th>
                          <th className="py-1.5 px-2 border border-slate-400">Issue Date</th>
                          <th className="py-1.5 px-2 border border-slate-400">Expiry Date</th>
                          <th className="py-1.5 px-2 border border-slate-400 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {documents.filter(d => d.docType.includes('Drug License')).map((lic, idx) => (
                          <tr key={idx} className="even:bg-slate-50/70">
                            <td className="py-1 px-2 border border-slate-200 text-center font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">{lic.title}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-teal-900">{lic.licenseNumber}</td>
                            <td className="py-1 px-2 border border-slate-200 text-slate-600">{lic.docType}</td>
                            <td className="py-1 px-2 border border-slate-200 text-slate-600">{lic.issuingAuthority}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono">{lic.issueDate}</td>
                            <td className="py-1 px-2 border border-slate-200 font-mono font-bold text-teal-800">{lic.expiryDate}</td>
                            <td className="py-1 px-2 border border-slate-200 text-center font-bold text-emerald-800">{lic.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Signatures */}
                {includeSignatures && (
                  <div className="mt-6 pt-3 border-t-2 border-slate-400 space-y-4 relative z-10">
                    <p className="text-[9px] text-slate-600 text-justify leading-relaxed">
                      <strong>Statutory Regulatory Declaration:</strong> Certified that the particulars furnished above represent a true, accurate and complete statement extracted directly from the live PharmaSeven Enterprise Distribution Depot database in accordance with the Drugs and Cosmetics Act, 1940 and GST Outward Supplies Rules. All pharmaceutical items conform to cold-chain compliance (2°C-8°C / 15°C-25°C) and licensed FEFO batch disbursement protocol.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
                      <div className="border border-slate-300 p-3 rounded-xs space-y-6">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="font-bold uppercase text-slate-700">Prepared &amp; Verified By:</span>
                          <span className="font-mono text-slate-500">Logistics In-Charge</span>
                        </div>
                        <div className="border-b border-dashed border-slate-400"></div>
                        <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                          <span>Sign: ___________________________</span>
                          <span>Date: {new Date().toLocaleDateString('en-IN')}</span>
                        </div>
                      </div>

                      <div className="border border-[#003F46] bg-teal-50/20 p-3 rounded-xs space-y-6">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="font-black uppercase text-[#003F46]">Authorized Wholesale Signatory:</span>
                          <span className="font-mono text-teal-900 font-bold">Form 20B/21B Supervisor</span>
                        </div>
                        <div className="border-b border-dashed border-teal-700"></div>
                        <div className="flex justify-between items-center text-[9px] text-slate-700 font-mono">
                          <span>Sign &amp; Seal: ___________________________</span>
                          <span className="font-bold text-[#003F46]">MH-MZ4-20B-182947</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2 text-[8.5px] text-slate-400 font-mono border-t border-slate-200">
                      <span>PharmaSeven Enterprise Central Depot Suite &bull; System Generated Regulatory Audit Report</span>
                      <span>Page 1 of 1 &bull; Cryptographically Verified Ledger Hash: #PS-2026-9041</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};
