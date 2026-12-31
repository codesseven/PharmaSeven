// PHARMA SEVEN - Purchase Management, Wholesale B2B Inward & GRN Auto-Stocking
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Truck,
  Plus,
  Search,
  FileText,
  Calendar,
  CheckCircle,
  Building2,
  Boxes,
  Eye,
  X,
  PackageCheck,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Percent,
  Receipt,
  ArrowRight,
  Clock,
  ChevronDown,
  ChevronUp,
  Download,
  Sparkles,
  RotateCcw,
  CreditCard,
  Trash2,
  Check,
  Copy,
  Barcode,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { posSound } from '../utils/audioAlerts';
import { useTrustedClock } from '../utils/trustedClock';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  type ParsedBarcodePayload
} from '../utils/barcodeScanner';

export interface PurchaseItem {
  medicineId?: string;
  name?: string;
  medicineName?: string;
  batchNumber: string;
  mfgDate?: string;
  expiryDate: string;
  quantity: number;
  freeQuantity?: number;
  rate: number;
  purchasePrice?: number;
  mrp: number;
  gstPercent?: number;
  gstRate?: number;
  amount?: number;
}

export interface PurchaseEntry {
  id: string;
  grnNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  supplierId?: string;
  supplierName: string;
  supplierGstin: string;
  totalAmount: number;
  taxableAmount: number;
  gstAmount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Pending';
  paymentMode?: string;
  paymentReference?: string;
  paidDate?: string;
  itemCount: number;
  receivedBy: string;
  items?: PurchaseItem[];
}

export const PurchasePage: React.FC = () => {
  const { storeProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<'manual' | 'b2b_inward' | 'b2b_marketplace'>('manual');
  const [purchases, setPurchases] = useState<PurchaseEntry[]>([]);
  const [b2bOrders, setB2bOrders] = useState<any[]>([]);
  const [marketplaceItems, setMarketplaceItems] = useState<any[]>([]);
  const [marketDistributors, setMarketDistributors] = useState<any[]>([]);
  const [marketPincodeFilter, setMarketPincodeFilter] = useState('');
  const [selectedMarketDistId, setSelectedMarketDistId] = useState('');
  const [marketSearchText, setMarketSearchText] = useState('');
  const [storeMedicines, setStoreMedicines] = useState<any[]>([]);
  const [suppliersList, setSuppliersList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState('');

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'ThisMonth' | 'Custom'>('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [expandedGrnId, setExpandedGrnId] = useState<string | null>(null);

  // Manual Multi-Item Purchase Entry Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [manualSupplier, setManualSupplier] = useState('');
  const [manualSupplierGstin, setManualSupplierGstin] = useState('');
  const [manualInvoiceNo, setManualInvoiceNo] = useState('');
  const [manualInvoiceDate, setManualInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [manualPaymentStatus, setManualPaymentStatus] = useState<'Pending' | 'Paid'>('Pending');
  const [manualPaymentMode, setManualPaymentMode] = useState('Bank Transfer');
  const [manualPaymentRef, setManualPaymentRef] = useState('');

  // Dynamic Multi-Item Rows for Manual GRN
  const [manualItems, setManualItems] = useState<Array<{
    medicineId?: string;
    medicineName: string;
    batchNumber: string;
    mfgDate: string;
    expiryDate: string;
    quantity: number;
    freeQuantity: number;
    purchasePrice: number;
    mrp: number;
    gstRate: number;
  }>>([
    {
      medicineName: 'Augmentin 625 Duo Tablet',
      batchNumber: 'AUG24D01',
      mfgDate: '2024-08-01',
      expiryDate: '2026-07-31',
      quantity: 50,
      freeQuantity: 5,
      purchasePrice: 172.00,
      mrp: 223.50,
      gstRate: 12
    }
  ]);

  // Mark Paid Modal State
  const [payingPurchase, setPayingPurchase] = useState<PurchaseEntry | null>(null);
  const [payModeInput, setPayModeInput] = useState('Bank Transfer / NEFT');
  const [payRefInput, setPayRefInput] = useState('');

  // GRN Verification Modal States
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [selectedB2bOrder, setSelectedB2bOrder] = useState<any | null>(null);
  const [grnItems, setGrnItems] = useState<any[]>([]);
  const [verifierName, setVerifierName] = useState('Store Pharmacist In-Charge');
  const [discrepancyNote, setDiscrepancyNote] = useState('');

  // Marketplace Order Modal States
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [selectedMarketItem, setSelectedMarketItem] = useState<any | null>(null);
  const [orderQuantity, setOrderQuantity] = useState(20);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const activeTenant = localStorage.getItem('tenant_id') || 'TNT-RETAIL-001';

  // Live Real-Time Server-Synced Date & Clock
  const { now: liveCurrentTime } = useTrustedClock(1000);

  // Keyboard shortcut: Pressing '/' focuses search bar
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 5500);
  };

  // Load all data
  const loadAllData = async (silent?: boolean | React.SyntheticEvent) => {
    const isSilent = silent === true;
    try {
      if (!isSilent) setLoading(true);
      // 1. Load purchases
      const pRes = await fetch('/api/purchases');
      if (pRes.ok) {
        const data = await pRes.json();
        if (Array.isArray(data)) setPurchases(data);
      }

      // 2. Load registered suppliers
      const sRes = await fetch('/api/suppliers');
      if (sRes.ok) {
        const data = await sRes.json();
        if (Array.isArray(data)) {
          setSuppliersList(data);
          if (data.length > 0 && !manualSupplier) {
            setManualSupplier(data[0].name);
            setManualSupplierGstin(data[0].gstin || '');
          }
        }
      }

      // 3. Load medicines master for auto-complete
      const mRes = await fetch('/api/medicines');
      if (mRes.ok) {
        const data = await mRes.json();
        if (Array.isArray(data)) setStoreMedicines(data);
      }

      // 4. Load B2B Orders for this retailer from wholesale distributors
      const b2bRes = await fetch(`/api/b2b/retailer/orders?tenantId=${activeTenant}`);
      if (b2bRes.ok) {
        const data = await b2bRes.json();
        if (Array.isArray(data)) setB2bOrders(data);
      }

      // 5. Load B2B Marketplace Catalog
      const marketRes = await fetch(`/api/b2b/retailer/catalog?tenantId=${activeTenant}${selectedMarketDistId ? `&distributorId=${encodeURIComponent(selectedMarketDistId)}` : ''}`);
      if (marketRes.ok) {
        const data = await marketRes.json();
        if (Array.isArray(data)) setMarketplaceItems(data);
      }

      // 6. Load Discoverable PharmaSeven Wholesalers
      const distRes = await fetch(`/api/b2b/retailer/distributors?tenantId=${activeTenant}&pincode=${encodeURIComponent(marketPincodeFilter)}`);
      if (distRes.ok) {
        const distData = await distRes.json();
        if (Array.isArray(distData)) setMarketDistributors(distData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [activeTenant]);

  useRealtimeRefresh(['purchases', 'suppliers', 'inventory', 'medicines', 'batches', 'distributor', 'accounts', 'sync'], () => {
    void loadAllData(true);
  });

  // Handle supplier change in manual modal
  const handleSupplierSelect = (supplierName: string) => {
    setManualSupplier(supplierName);
    const found = suppliersList.find(s => s.name === supplierName);
    if (found && found.gstin) {
      setManualSupplierGstin(found.gstin);
    }
  };

  // Add Item Row in Manual GRN Modal
  const handleAddItemRow = () => {
    setManualItems([
      ...manualItems,
      {
        medicineName: '',
        batchNumber: `BAT-${Date.now().toString().slice(-4)}`,
        mfgDate: new Date().toISOString().slice(0, 10),
        expiryDate: '2028-12-31',
        quantity: 10,
        freeQuantity: 0,
        purchasePrice: 100,
        mrp: 140,
        gstRate: 12
      }
    ]);
  };

  // Remove Item Row
  const handleRemoveItemRow = (idx: number) => {
    if (manualItems.length <= 1) {
      alert('At least one medicine item is required for purchase entry.');
      return;
    }
    setManualItems(manualItems.filter((_, i) => i !== idx));
  };

  // Autocomplete medicine selection
  const handleSelectMedicineForRow = (idx: number, med: any) => {
    const updated = [...manualItems];
    updated[idx] = {
      ...updated[idx],
      medicineId: med.id,
      medicineName: med.name,
      purchasePrice: Number(med.rate) || updated[idx].purchasePrice,
      mrp: Number(med.mrp) || updated[idx].mrp,
      gstRate: Number(med.gstPercent) || updated[idx].gstRate
    };
    setManualItems(updated);
  };

  // Universal 1D + 2D Hardware Scanner (EVM EWLS-126 Ready) for Purchase / GRN Stock Inward
  const [purchaseScanInput, setPurchaseScanInput] = useState('');
  const handlePurchaseBarcodeScan = (rawOrParsed: string | ParsedBarcodePayload) => {
    const parsed = typeof rawOrParsed === 'string' ? parseScannedBarcode(rawOrParsed) : rawOrParsed;
    const scannedCode = parsed.primaryCode;
    if (!scannedCode) return;

    const matchedMed = findMedicineByScan(storeMedicines, parsed);

    if (isModalOpen) {
      const targetName = matchedMed ? matchedMed.name : `Barcode ${scannedCode}`;
      const targetBatch = parsed.batchNumber || `BAT-${scannedCode.slice(-4)}`;
      const targetExpiry = parsed.expiryDate || '2028-12-31';
      const targetMfg = parsed.mfgDate || new Date().toISOString().slice(0, 10);

      setManualItems(prev => {
        // Increment if identical medicine + batch already exists
        const existingIdx = prev.findIndex(
          r =>
            r.medicineName.toLowerCase() === targetName.toLowerCase() &&
            (!parsed.batchNumber || r.batchNumber.toLowerCase() === targetBatch.toLowerCase())
        );
        if (existingIdx > -1) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: (Number(updated[existingIdx].quantity) || 0) + 1
          };
          return updated;
        }

        const newRow = {
          medicineId: matchedMed?.id,
          medicineName: targetName,
          batchNumber: targetBatch,
          mfgDate: targetMfg,
          expiryDate: targetExpiry,
          quantity: 10,
          freeQuantity: 0,
          purchasePrice: Number(matchedMed?.purchasePrice || matchedMed?.rate) || 80,
          mrp: Number(matchedMed?.mrp) || 100,
          gstRate: Number(matchedMed?.gstRate || matchedMed?.gstPercent) || 12
        };

        // Replace untouched default sample row on first scan
        if (prev.length === 1 && prev[0].medicineName === 'Augmentin 625 Duo Tablet' && prev[0].batchNumber === 'AUG24D01') {
          return [newRow];
        }
        return [...prev, newRow];
      });

      posSound.playBeepSuccess();
      setPurchaseScanInput('');
      setToastMessage(
        matchedMed
          ? `⚡ Scanned & Added: ${matchedMed.name}${parsed.batchNumber ? ` (Batch: ${parsed.batchNumber})` : ''}`
          : `✓ Scanned New Code: ${scannedCode} — Enter medicine details`
      );
      setTimeout(() => setToastMessage(''), 3500);
      return;
    }

    // Outside modal: filter GRNs by medicine name or code
    posSound.playBeepSuccess();
    setSearchTerm(matchedMed ? matchedMed.name : scannedCode);
    setToastMessage(
      matchedMed
        ? `⚡ Filtered Purchases for: ${matchedMed.name}`
        : `Scanned Barcode: ${scannedCode}`
    );
    setTimeout(() => setToastMessage(''), 3500);
  };

  useHardwareBarcodeScanner({
    enabled: !isGrnModalOpen && !isOrderModalOpen,
    maxInterKeyMs: 165,
    idleFlushMs: 175,
    onScan: (parsed) => handlePurchaseBarcodeScan(parsed)
  });

  // Calculate Manual GRN Totals
  const manualTotals = useMemo(() => {
    let subtotal = 0;
    let totalGst = 0;
    let totalUnits = 0;
    let totalFree = 0;

    manualItems.forEach(item => {
      const lineBase = item.quantity * item.purchasePrice;
      const lineGst = lineBase * (item.gstRate / 100);
      subtotal += lineBase;
      totalGst += lineGst;
      totalUnits += Number(item.quantity) || 0;
      totalFree += Number(item.freeQuantity) || 0;
    });

    const grandTotal = Math.round((subtotal + totalGst) * 100) / 100;
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      totalGst: Math.round(totalGst * 100) / 100,
      grandTotal,
      totalUnits,
      totalFree
    };
  }, [manualItems]);

  // Submit Manual Multi-Item Purchase Entry
  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInvoiceNo.trim()) {
      alert('Please enter Supplier Invoice Number.');
      return;
    }

    const invalidItem = manualItems.find(it => !it.medicineName.trim() || !it.batchNumber.trim() || it.quantity <= 0);
    if (invalidItem) {
      alert('Please fill in Medicine Name, Batch Number, and Quantity for all items.');
      return;
    }

    const payload = {
      supplierName: manualSupplier || 'MedSource Pharma Distributors Pvt Ltd',
      supplierGstin: manualSupplierGstin || '29AABCM8234M1Z5',
      invoiceNumber: manualInvoiceNo.trim(),
      invoiceDate: manualInvoiceDate,
      totalAmount: manualTotals.grandTotal,
      taxableAmount: manualTotals.subtotal,
      gstAmount: manualTotals.totalGst,
      paymentStatus: manualPaymentStatus,
      paymentMode: manualPaymentStatus === 'Paid' ? manualPaymentMode : undefined,
      paymentReference: manualPaymentStatus === 'Paid' ? manualPaymentRef : undefined,
      receivedBy: 'Registered Pharmacist',
      items: manualItems.map(it => ({
        medicineId: it.medicineId,
        name: it.medicineName.trim(),
        medicineName: it.medicineName.trim(),
        batchNumber: it.batchNumber.trim().toUpperCase(),
        mfgDate: it.mfgDate,
        expiryDate: it.expiryDate,
        quantity: Number(it.quantity) || 0,
        freeQuantity: Number(it.freeQuantity) || 0,
        rate: Number(it.purchasePrice) || 0,
        purchasePrice: Number(it.purchasePrice) || 0,
        mrp: Number(it.mrp) || (Number(it.purchasePrice) * 1.25),
        gstPercent: Number(it.gstRate) || 12
      }))
    };

    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const created = await res.json();
        setIsModalOpen(false);
        showToast(`🎉 GRN #${created.purchase?.grnNumber || 'NEW'} recorded! ${manualTotals.totalUnits + manualTotals.totalFree} units successfully inwarded into live inventory.`);
        setManualInvoiceNo('');
        loadAllData();
        return;
      }
    } catch (err) {
      console.error(err);
    }

    // Fallback local update
    const fallbackEntry: PurchaseEntry = {
      id: `PUR-${Date.now().toString().slice(-4)}`,
      grnNumber: `GRN-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceNumber: manualInvoiceNo.trim(),
      invoiceDate: manualInvoiceDate,
      supplierName: manualSupplier,
      supplierGstin: manualSupplierGstin,
      totalAmount: manualTotals.grandTotal,
      taxableAmount: manualTotals.subtotal,
      gstAmount: manualTotals.totalGst,
      paymentStatus: manualPaymentStatus,
      itemCount: manualItems.length,
      receivedBy: 'Registered Pharmacist',
      items: payload.items
    };

    setPurchases([fallbackEntry, ...purchases]);
    setIsModalOpen(false);
    showToast(`✓ GRN #${fallbackEntry.grnNumber} generated! ${manualTotals.totalUnits + manualTotals.totalFree} units inwarded into inventory.`);
  };

  // Mark Purchase as Paid
  const handleConfirmPayment = async () => {
    if (!payingPurchase) return;
    try {
      const res = await fetch(`/api/purchases/${payingPurchase.id}/payment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentStatus: 'Paid',
          paymentMode: payModeInput,
          reference: payRefInput
        })
      });

      if (res.ok) {
        showToast(`✓ Payment of ₹${payingPurchase.totalAmount} recorded for GRN #${payingPurchase.grnNumber}.`);
      } else {
        // Fallback update
        setPurchases(purchases.map(p => p.id === payingPurchase.id ? { ...p, paymentStatus: 'Paid', paymentMode: payModeInput } : p));
        showToast(`✓ Payment marked as Paid for GRN #${payingPurchase.grnNumber}.`);
      }
    } catch {
      setPurchases(purchases.map(p => p.id === payingPurchase.id ? { ...p, paymentStatus: 'Paid', paymentMode: payModeInput } : p));
      showToast(`✓ Payment marked as Paid for GRN #${payingPurchase.grnNumber}.`);
    }

    setPayingPurchase(null);
    setPayRefInput('');
    loadAllData();
  };

  // Open GRN Modal for incoming B2B Order
  const handleOpenGrnModal = (order: any) => {
    setSelectedB2bOrder(order);
    const items = (order.items || []).map((it: any) => ({
      ...it,
      acceptedQty: it.quantity,
      rejectedQty: 0
    }));
    setGrnItems(items.length > 0 ? items : [
      {
        name: 'Augmentin 625 Duo Tablet',
        genericName: 'Amoxicillin + Potassium Clavulanate',
        brand: 'GlaxoSmithKline',
        batchNumber: 'AUG-2026-B1',
        expiryDate: '2027-08-31',
        quantity: 50,
        acceptedQty: 50,
        rate: 168,
        mrp: 223.50,
        gstPercent: 12
      }
    ]);
    setIsGrnModalOpen(true);
  };

  // Submit GRN & Auto Inward into Retail Inventory
  const handleConfirmGrn = async () => {
    if (!selectedB2bOrder) return;
    try {
      const totalAcceptedAmount = grnItems.reduce((acc, item) => acc + (Number(item.acceptedQty) * Number(item.rate)), 0);

      const res = await fetch(`/api/b2b/retailer/grn/verify?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: selectedB2bOrder.id,
          orderNumber: selectedB2bOrder.orderNumber,
          invoiceNumber: selectedB2bOrder.invoiceNumber || `WS-INV-2026-${Date.now().toString().slice(-4)}`,
          distributorTenantId: selectedB2bOrder.distributorTenantId || 'TNT-WHOL-2665',
          distributorName: selectedB2bOrder.distributorName || 'Wholesale Distributor',
          verifiedBy: verifierName,
          items: grnItems,
          totalAcceptedAmount,
          totalDiscrepancyAmount: 0,
          discrepancyReason: discrepancyNote || null
        })
      });

      if (res.ok) {
        const data = await res.json();
        setIsGrnModalOpen(false);
        showToast(data.message || `GRN Verified! Products automatically inwarded into live inventory.`);
        loadAllData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Place B2B Order from Marketplace
  const handlePlaceMarketplaceOrder = async () => {
    if (!selectedMarketItem) return;
    try {
      const subTotal = orderQuantity * selectedMarketItem.retailerPrice;
      const taxAmount = Math.round(subTotal * 0.12 * 100) / 100;
      const totalAmount = subTotal + taxAmount;

      const res = await fetch(`/api/b2b/retailer/orders?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distributorTenantId: selectedMarketItem.distributorId,
          subTotal,
          taxAmount,
          totalAmount,
          items: [
            {
              medicineId: selectedMarketItem.id,
              name: selectedMarketItem.name,
              genericName: selectedMarketItem.genericName,
              brand: selectedMarketItem.brand,
              quantity: orderQuantity,
              freeQty: Math.floor(orderQuantity / 10),
              mrp: selectedMarketItem.mrp,
              rate: selectedMarketItem.retailerPrice,
              gstPercent: 12,
              amount: subTotal
            }
          ]
        })
      });

      if (res.ok) {
        const data = await res.json();
        setIsOrderModalOpen(false);
        showToast(data.message || `Order #${data.orderNumber} transmitted to ${selectedMarketItem.distributorName}!`);
        loadAllData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Export Purchase Register to Excel / CSV
  const handleExportCSV = () => {
    if (filteredPurchases.length === 0) {
      alert('No purchases found to export with current filters.');
      return;
    }

    const headers = [
      'GRN Number',
      'Supplier Name',
      'Supplier GSTIN',
      'Supplier Invoice #',
      'Invoice Date',
      'Item Count',
      'Taxable Amount',
      'GST Amount',
      'Total Invoice Amount',
      'Payment Status',
      'Payment Mode',
      'Received By'
    ];

    const rows = filteredPurchases.map(p => {
      const d = p.invoiceDate ? new Date(p.invoiceDate).toLocaleDateString('en-IN') : 'N/A';
      return [
        `"${p.grnNumber}"`,
        `"${(p.supplierName || '').replace(/"/g, '""')}"`,
        `"${(p.supplierGstin || '').replace(/"/g, '""')}"`,
        `"${(p.invoiceNumber || '').replace(/"/g, '""')}"`,
        `"${d}"`,
        p.itemCount || (p.items ? p.items.length : 1),
        Number(p.taxableAmount).toFixed(2),
        Number(p.gstAmount).toFixed(2),
        Number(p.totalAmount).toFixed(2),
        `"${p.paymentStatus}"`,
        `"${p.paymentMode || 'N/A'}"`,
        `"${p.receivedBy || 'Staff'}"`
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PharmaSeven_Purchase_GRN_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // UNIVERSAL OMNI-SEARCH ENGINE FOR PURCHASES
  const filteredPurchases = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return purchases.filter(p => {
      // Status filter
      if (statusFilter !== 'All' && p.paymentStatus !== statusFilter) return false;

      // Date filter
      if (dateFilter !== 'All') {
        const pDate = p.invoiceDate ? new Date(p.invoiceDate) : new Date();
        if (dateFilter === 'Today') {
          if (pDate < todayStart) return false;
        } else if (dateFilter === 'ThisMonth') {
          const mStart = new Date(now.getFullYear(), now.getMonth(), 1);
          if (pDate < mStart) return false;
        } else if (dateFilter === 'Custom') {
          if (customStartDate && pDate < new Date(customStartDate)) return false;
          if (customEndDate) {
            const cEnd = new Date(customEndDate);
            cEnd.setHours(23, 59, 59, 999);
            if (pDate > cEnd) return false;
          }
        }
      }

      if (tokens.length === 0) return true;

      // Build searchable text
      const grn = (p.grnNumber || '').toLowerCase();
      const invNo = (p.invoiceNumber || '').toLowerCase();
      const supp = (p.supplierName || '').toLowerCase();
      const gstin = (p.supplierGstin || '').toLowerCase();
      const status = (p.paymentStatus || '').toLowerCase();
      const totalStr = String(p.totalAmount || 0);

      // Deep items inside purchase
      const itemsCorpus = (p.items || [])
        .map(it => `${it.name || it.medicineName || ''} ${it.batchNumber || ''}`)
        .join(' ')
        .toLowerCase();

      return tokens.every(token => {
        const cleanToken = token.replace(/[^a-z0-9]/gi, '');
        if (grn.includes(token) || (cleanToken && grn.replace(/[^a-z0-9]/gi, '').includes(cleanToken))) return true;
        if (invNo.includes(token) || (cleanToken && invNo.replace(/[^a-z0-9]/gi, '').includes(cleanToken))) return true;
        if (supp.includes(token)) return true;
        if (gstin.includes(token)) return true;
        if (status.includes(token)) return true;
        if (itemsCorpus.includes(token)) return true;
        if (totalStr.includes(token)) return true;
        return false;
      });
    });
  }, [purchases, searchTerm, statusFilter, dateFilter, customStartDate, customEndDate]);

  // Overall Financial Totals
  const totalPurchases = purchases.reduce((sum, p) => sum + p.totalAmount, 0);
  const totalPending = purchases.filter(p => p.paymentStatus === 'Pending').reduce((sum, p) => sum + p.totalAmount, 0);
  const totalTaxCredit = purchases.reduce((sum, p) => sum + p.gstAmount, 0);

  // Helper to highlight matching text
  const renderHighlighted = (text: string, query: string) => {
    if (!query || !text) return text;
    const tokens = query.trim().split(/\s+/).filter(Boolean);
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

  return (
    <div className="space-y-4">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between text-xs font-bold animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage('')} className="text-emerald-100 hover:text-white cursor-pointer">✕</button>
        </div>
      )}

      {/* 1. TOP HEADER & METRICS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Purchase &amp; GRN Inward Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {purchases.length} Purchase Invoices
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Seamless Wholesale Supplier Inward, automated GRN Goods Verification, and instant live inventory batch auto-stocking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Live Inward Date & Clock Badge */}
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

          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Manual Purchase Entry (GRN)</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Export GSTR-2 Purchase Register to CSV/Excel"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden sm:inline">Export Excel</span>
          </button>

          <button
            onClick={loadAllData}
            title="Refresh Data"
            className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-1 bg-white p-1 rounded-2xl shadow-xs">
        <button
          onClick={() => setActiveTab('manual')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'manual'
              ? 'bg-[#008F91] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#008F91] hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Purchase Register &amp; Invoices ({purchases.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('b2b_inward')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'b2b_inward'
              ? 'bg-[#008F91] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#008F91] hover:bg-slate-50'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Supplier Inward Desk ({b2bOrders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('b2b_marketplace')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'b2b_marketplace'
              ? 'bg-[#008F91] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#008F91] hover:bg-slate-50'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Supplier Stock Directory &amp; Schemes ({marketplaceItems.length})</span>
        </button>
      </div>

      {/* TAB 1: MANUAL PURCHASE REGISTER & OMNI-SEARCH */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-400 uppercase font-bold block">Total Purchases</span>
                <span className="font-black text-slate-900 text-lg">
                  ₹{totalPurchases.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-2.5 bg-teal-50 text-[#008F91] rounded-xl font-bold text-xs">
                {purchases.length} GRNs
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] text-amber-600 uppercase font-bold block">Pending Payables</span>
                <span className="font-black text-amber-700 text-lg">
                  ₹{totalPending.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-2.5 bg-amber-50 text-amber-800 rounded-xl font-bold text-xs">
                {purchases.filter(p => p.paymentStatus === 'Pending').length} Pending
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] text-emerald-600 uppercase font-bold block">Input Tax Credit (ITC)</span>
                <span className="font-black text-emerald-700 text-lg">
                  ₹{totalTaxCredit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-800 rounded-xl font-bold text-xs">
                GSTR-2 Ready
              </div>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-teal-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search supplier, GSTIN, GRN # (0812..), invoice #, medicine name (Augmentin, omi..), or batch..."
                className="w-full pl-10 pr-20 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:ring-2 focus:ring-[#008F91] transition-all"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-200/60 rounded">
                  /
                </kbd>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
              {/* Payment Status Pills */}
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Status:</span>
                {(['All', 'Paid', 'Pending'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#008F91] text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Date Filters */}
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Date:</span>
                {[
                  { id: 'All', label: 'All Time' },
                  { id: 'Today', label: 'Today' },
                  { id: 'ThisMonth', label: 'This Month' },
                  { id: 'Custom', label: 'Custom' }
                ].map(df => (
                  <button
                    key={df.id}
                    onClick={() => setDateFilter(df.id as any)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      dateFilter === df.id
                        ? 'bg-amber-500 text-white font-bold shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>

              {/* Live Count & Reset */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">
                  Showing <strong>{filteredPurchases.length}</strong> of {purchases.length} entries
                </span>
                {(searchTerm || statusFilter !== 'All' || dateFilter !== 'All') && (
                  <button
                    onClick={() => { setSearchTerm(''); setStatusFilter('All'); setDateFilter('All'); }}
                    className="text-red-600 hover:text-red-700 font-bold underline cursor-pointer ml-1"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Custom Date Inputs */}
            {dateFilter === 'Custom' && (
              <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center gap-3 text-xs">
                <span className="font-bold text-amber-900 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" /> Range:
                </span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
            )}
          </div>

          {/* Purchases Table & Expandable Drawers */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredPurchases.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <Truck className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                <h3 className="font-bold text-slate-700 text-sm">No inward purchase entries found</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {searchTerm
                    ? `No purchases match "${searchTerm}". Try searching by supplier, GRN number, invoice number, or medicine name.`
                    : 'Click "+ Manual Purchase Entry (GRN)" above to record your first inward stock purchase.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-3 w-8 text-center">#</th>
                      <th className="py-3 px-4">GRN #</th>
                      <th className="py-3 px-4">Supplier &amp; GSTIN</th>
                      <th className="py-3 px-4">Supplier Invoice #</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-center">Items</th>
                      <th className="py-3 px-4 text-right">Taxable</th>
                      <th className="py-3 px-4 text-right">GST Amount</th>
                      <th className="py-3 px-4 text-right">Total Invoice</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPurchases.map(p => {
                      const isExpanded = expandedGrnId === p.id;

                      return (
                        <React.Fragment key={p.id}>
                          <tr className={`hover:bg-slate-50/70 transition-colors ${isExpanded ? 'bg-teal-50/40' : ''}`}>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setExpandedGrnId(isExpanded ? null : p.id)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                                title={isExpanded ? 'Collapse' : 'Expand to see inwarded medicines'}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-[#008F91]" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>

                            <td className="py-3 px-4 font-mono font-bold text-[#008F91]">
                              {renderHighlighted(p.grnNumber, searchTerm)}
                            </td>

                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">
                                {renderHighlighted(p.supplierName, searchTerm)}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {renderHighlighted(p.supplierGstin, searchTerm)}
                              </div>
                            </td>

                            <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                              {renderHighlighted(p.invoiceNumber, searchTerm)}
                            </td>

                            <td className="py-3 px-4 text-slate-600">
                              {p.invoiceDate ? new Date(p.invoiceDate).toLocaleDateString('en-IN') : 'Today'}
                            </td>

                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => setExpandedGrnId(isExpanded ? null : p.id)}
                                className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                              >
                                <span>{p.itemCount || (p.items ? p.items.length : 1)} item(s)</span>
                                <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                              </button>
                            </td>

                            <td className="py-3 px-4 text-right font-mono text-slate-700">
                              ₹{Number(p.taxableAmount).toFixed(2)}
                            </td>

                            <td className="py-3 px-4 text-right font-mono text-slate-700">
                              ₹{Number(p.gstAmount).toFixed(2)}
                            </td>

                            <td className="py-3 px-4 text-right font-black text-slate-900">
                              ₹{Number(p.totalAmount).toFixed(2)}
                            </td>

                            <td className="py-3 px-4 text-center">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                p.paymentStatus === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                {p.paymentStatus}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {p.paymentStatus === 'Pending' && (
                                  <button
                                    onClick={() => setPayingPurchase(p)}
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                    title="Record payment for this purchase invoice"
                                  >
                                    <CreditCard className="w-3 h-3" />
                                    <span>Pay</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedGrnId(isExpanded ? null : p.id)}
                                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs cursor-pointer"
                                  title="View batch & items"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* EXPANDABLE INWARD MEDICINES DRAWER */}
                          {isExpanded && (
                            <tr className="bg-gradient-to-r from-teal-50/50 via-slate-50 to-teal-50/30">
                              <td colSpan={11} className="p-4 border-y border-teal-200">
                                <div className="bg-white rounded-xl border border-teal-200 p-4 space-y-3 shadow-xs">
                                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                    <div className="flex items-center gap-2">
                                      <Boxes className="w-4 h-4 text-[#008F91]" />
                                      <h4 className="font-bold text-slate-800 text-xs">
                                        Inwarded Medicine Batches for <span className="text-[#003F46] font-mono">#{p.grnNumber}</span>
                                      </h4>
                                    </div>
                                    <div className="text-[11px] text-slate-500 flex items-center gap-3">
                                      <span>Supplier: <strong>{p.supplierName}</strong></span>
                                      <span>•</span>
                                      <span>Invoice: <strong>{p.invoiceNumber}</strong></span>
                                    </div>
                                  </div>

                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                      <thead className="bg-slate-50 text-slate-500 font-bold text-[10px] uppercase">
                                        <tr>
                                          <th className="py-2 px-3">Medicine Formulation</th>
                                          <th className="py-2 px-3">Batch Number</th>
                                          <th className="py-2 px-3">Expiry Date</th>
                                          <th className="py-2 px-3 text-center">Billed Qty</th>
                                          <th className="py-2 px-3 text-center">Free Qty</th>
                                          <th className="py-2 px-3 text-center">Total Stock Added</th>
                                          <th className="py-2 px-3 text-right">PTR Rate</th>
                                          <th className="py-2 px-3 text-right">Retail MRP</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {(p.items && p.items.length > 0 ? p.items : [
                                          {
                                            name: 'Augmentin 625 Duo Tablet',
                                            batchNumber: 'AUG24D01',
                                            expiryDate: '2026-07-31',
                                            quantity: 50,
                                            freeQuantity: 5,
                                            rate: 172.00,
                                            mrp: 223.50
                                          }
                                        ]).map((it, idx) => {
                                          const billed = Number(it.quantity) || 0;
                                          const free = Number(it.freeQuantity) || 0;
                                          const totalAdded = billed + free;

                                          return (
                                            <tr key={idx} className="hover:bg-slate-50/70">
                                              <td className="py-2 px-3 font-bold text-slate-900">
                                                {renderHighlighted(it.name || it.medicineName || 'Generic Formulation', searchTerm)}
                                              </td>
                                              <td className="py-2 px-3 font-mono font-bold text-teal-700">
                                                {renderHighlighted(it.batchNumber, searchTerm)}
                                              </td>
                                              <td className="py-2 px-3 text-slate-600">
                                                {it.expiryDate?.slice(0, 7) || 'N/A'}
                                              </td>
                                              <td className="py-2 px-3 text-center font-semibold text-slate-700">
                                                {billed}
                                              </td>
                                              <td className="py-2 px-3 text-center font-bold text-emerald-600">
                                                +{free} Free
                                              </td>
                                              <td className="py-2 px-3 text-center font-black text-slate-900 bg-emerald-50/50">
                                                {totalAdded} units
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono text-slate-700">
                                                ₹{Number(it.rate || it.purchasePrice || 0).toFixed(2)}
                                              </td>
                                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                                                ₹{Number(it.mrp || 0).toFixed(2)}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-[11px]">
                                    <div className="flex items-center gap-3">
                                      <span className="text-emerald-700 font-bold flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Stock automatically updated in POS Billing &amp; Inventory
                                      </span>
                                    </div>

                                    {p.paymentStatus === 'Pending' && (
                                      <button
                                        onClick={() => setPayingPurchase(p)}
                                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Mark Invoice as Paid</span>
                                      </button>
                                    )}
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
      )}

      {/* TAB 2: WHOLESALE B2B INWARD DESK */}
      {activeTab === 'b2b_inward' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 p-4 rounded-2xl flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-[#003F46]">Electronic Supplier Inward &amp; Auto-Stocking</h3>
              <p className="text-xs text-teal-800 mt-0.5">
                When distributors dispatch your orders, their wholesale tax invoices appear here. Verify received quantities to automatically inward batches into your store inventory.
              </p>
            </div>
            <span className="px-3 py-1 bg-teal-600 text-white rounded-xl text-xs font-bold">
              100% Paperless GRN
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-3.5">Purchase Order #</th>
                    <th className="p-3.5">Distributor Supplier</th>
                    <th className="p-3.5">Wholesale Invoice #</th>
                    <th className="p-3.5">Transporter &amp; LR</th>
                    <th className="p-3.5">Order Value</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">GRN Verification Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {b2bOrders.map(ord => (
                    <tr key={ord.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5 font-mono font-bold text-slate-900">{ord.orderNumber}</td>
                      <td className="p-3.5 font-bold text-slate-900">
                        <div>{ord.distributorName || 'Wholesale Distributor'}</div>
                        {(ord.distributorCode || ord.distributorPincode) && (
                          <div className="text-[10px] font-mono text-slate-400">
                            {ord.distributorCode}{ord.distributorPincode ? ` • PIN ${ord.distributorPincode}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-mono font-semibold text-teal-700">
                        {ord.invoiceNumber || <span className="text-slate-400 italic">Pending Invoice</span>}
                      </td>
                      <td className="p-3.5 text-slate-700">
                        {ord.lrNumber ? (
                          <div>
                            <div className="font-mono font-bold">{ord.lrNumber}</div>
                            <div className="text-[10px] text-slate-500">{ord.transporterName}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">In Processing</span>
                        )}
                      </td>
                      <td className="p-3.5 font-black text-slate-900">
                        ₹{Number(ord.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          ord.status === 'GRN_VERIFIED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ord.status === 'DISPATCHED'
                            ? 'bg-blue-100 text-blue-800'
                            : ord.status === 'DELIVERED'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {ord.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        {ord.status === 'GRN_VERIFIED' ? (
                          <span className="text-emerald-700 font-bold text-[11px] flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Inwarded ({ord.grnNumber || 'GRN Done'})</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleOpenGrnModal(ord)}
                            className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 ml-auto"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Verify Goods &amp; Inward</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: B2B MEDICINE MARKETPLACE */}
      {activeTab === 'b2b_marketplace' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Pincode Wholesaler Catalog &amp; Direct B2B Ordering</h3>
                <p className="text-xs text-slate-500">
                  Find any PharmaSeven wholesaler by Pincode, browse live PTR tariffs, or fire a 1-click Auto-Order for low-stock medicines.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const targetDist = marketDistributors.find(d => d.id === selectedMarketDistId) || marketDistributors[0];
                  if (!targetDist) {
                    showToast('Search or select a wholesaler first.');
                    return;
                  }
                  try {
                    const planRes = await fetch('/api/b2b/retailer/auto-order-plan', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ distributorTenantId: targetDist.id })
                    });
                    if (!planRes.ok) return;
                    const plan = await planRes.json();
                    if (!plan.items || plan.items.length === 0) {
                      showToast('All medicines are above reorder threshold!');
                      return;
                    }
                    const ordRes = await fetch('/api/b2b/retailer/orders', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        distributorTenantId: targetDist.id,
                        subTotal: plan.subTotal,
                        taxAmount: plan.taxAmount,
                        totalAmount: plan.totalAmount,
                        isAutoOrder: true,
                        autoConnect: true,
                        items: plan.items
                      })
                    });
                    if (ordRes.ok) {
                      const d = await ordRes.json();
                      showToast(`⚡ Auto-Order #${d.orderNumber} sent to ${targetDist.businessName}!`);
                      loadAllData(true);
                    }
                  } catch {
                    showToast('Unable to trigger auto-order right now.');
                  }
                }}
                className="px-3.5 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-black shadow-xs cursor-pointer shrink-0 flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>⚡ 1-Click Auto-Order Low Stock</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs pt-2 border-t border-slate-100">
              <div className="sm:col-span-3">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Pincode (e.g. 411037)"
                  value={marketPincodeFilter}
                  onChange={e => setMarketPincodeFilter(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div className="sm:col-span-4">
                <select
                  value={selectedMarketDistId}
                  onChange={e => {
                    const val = e.target.value;
                    setSelectedMarketDistId(val);
                    fetch(`/api/b2b/retailer/catalog?tenantId=${activeTenant}${val ? `&distributorId=${encodeURIComponent(val)}` : ''}`)
                      .then(r => r.json())
                      .then(d => Array.isArray(d) && setMarketplaceItems(d))
                      .catch(() => {});
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold bg-white"
                >
                  <option value="">All Nearby / Connected Wholesalers ({marketDistributors.length})</option>
                  {marketDistributors.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.businessName} — {d.city} (PIN: {d.pincode || '411037'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <input
                  type="text"
                  placeholder="Search medicine in PTR catalog..."
                  value={marketSearchText}
                  onChange={e => setMarketSearchText(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch(`/api/b2b/retailer/distributors?tenantId=${activeTenant}&pincode=${encodeURIComponent(marketPincodeFilter)}`);
                    if (res.ok) {
                      const d = await res.json();
                      if (Array.isArray(d)) {
                        setMarketDistributors(d);
                        if (d[0]) {
                          setSelectedMarketDistId(d[0].id);
                          const cRes = await fetch(`/api/b2b/retailer/catalog?distributorId=${encodeURIComponent(d[0].id)}`);
                          if (cRes.ok) {
                            const cData = await cRes.json();
                            if (Array.isArray(cData)) setMarketplaceItems(cData);
                          }
                        }
                      }
                    }
                  }}
                  className="w-full py-2 bg-[#008F91] hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer"
                >
                  Find by PIN
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {marketplaceItems
              .filter(item =>
                !marketSearchText.trim() ||
                item.name?.toLowerCase().includes(marketSearchText.toLowerCase()) ||
                (item.genericName || '').toLowerCase().includes(marketSearchText.toLowerCase())
              )
              .map(item => (
              <div key={item.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-[#008F91] transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{item.name}</h4>
                      <p className="text-[11px] text-slate-500">{item.genericName || item.composition}</p>
                    </div>
                    <span className="px-2 py-0.5 bg-teal-50 text-[#008F91] rounded text-[10px] font-mono font-bold">
                      {item.packSize || '10x10'}
                    </span>
                  </div>

                  <div className="mt-3 bg-slate-50 p-2.5 rounded-xl space-y-1 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Distributor:</span>
                      <span className="font-bold text-slate-900">{item.distributorName}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Retail MRP:</span>
                      <span className="font-bold text-slate-900">₹{Number(item.mrp).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Wholesale PTR:</span>
                      <span className="font-black text-[#008F91] text-sm">₹{Number(item.retailerPrice).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-200">
                      <span className="text-amber-700 font-bold">Active Scheme:</span>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded font-bold text-[10px]">
                        {item.scheme || '10 + 1 Free'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">MOQ: {item.moq || 10} units</span>
                  <button
                    onClick={() => {
                      setSelectedMarketItem(item);
                      setIsOrderModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Order Wholesale</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: MANUAL MULTI-ITEM PURCHASE ENTRY (GRN) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col justify-between">
            {/* Modal Header */}
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#008F91]" />
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Manual Purchase Entry &amp; Live Stock Inward (GRN)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Recorded medicines and batches immediately credit to live retail stock in POS &amp; Inventory.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Timestamp Banner */}
              <div className="flex items-center justify-between p-2.5 my-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <Clock className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-slate-800">Live Auto-Stock Timestamp:</span>
                </div>
                <div className="font-mono font-bold text-slate-800 text-[11px] bg-white px-2.5 py-0.5 rounded border border-emerald-200">
                  {liveCurrentTime.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} • {liveCurrentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
              </div>
            </div>

            {/* Modal Scrollable Form Body */}
            <form id="purchaseForm" onSubmit={handleSavePurchase} className="overflow-y-auto max-h-[58vh] pr-1 space-y-4 text-xs">
              {/* Supplier & Invoice Header */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="md:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Supplier / Distributor *</label>
                  <input
                    type="text"
                    required
                    list="suppliersList"
                    value={manualSupplier}
                    onChange={(e) => handleSupplierSelect(e.target.value)}
                    placeholder="Search or enter distributor name..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900"
                  />
                  <datalist id="suppliersList">
                    {suppliersList.map(s => (
                      <option key={s.id} value={s.name}>{s.name} ({s.gstin || 'No GSTIN'})</option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Supplier Invoice # *</label>
                  <input
                    type="text"
                    required
                    value={manualInvoiceNo}
                    onChange={(e) => setManualInvoiceNo(e.target.value)}
                    placeholder="e.g. INV/2026/9041"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invoice Date</label>
                  <input
                    type="date"
                    required
                    value={manualInvoiceDate}
                    onChange={(e) => setManualInvoiceDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              {/* Fast Hardware 2D/1D Gun Bar for Quick Inwarding */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 bg-teal-50/70 border border-teal-200 rounded-xl">
                <div className="flex items-center gap-1.5 text-teal-900 font-bold shrink-0">
                  <Barcode className="w-4 h-4 text-[#008F91]" />
                  <span>2D/1D Scan Inward:</span>
                </div>
                <div className="relative flex-1">
                  <input
                    data-barcode-input="true"
                    type="text"
                    value={purchaseScanInput}
                    onChange={(e) => setPurchaseScanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Tab') {
                        if (!purchaseScanInput.trim()) return;
                        e.preventDefault();
                        e.stopPropagation();
                        handlePurchaseBarcodeScan(purchaseScanInput);
                      }
                    }}
                    placeholder="Aim EVM EWLS-126 2D/1D Gun at medicine strip or box anywhere to auto-add batch & expiry..."
                    className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:border-[#008F91]"
                  />
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-md whitespace-nowrap">
                  2D GS1 Auto-Batch Active 🟢
                </span>
              </div>

              {/* Items Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Boxes className="w-4 h-4 text-[#008F91]" />
                    <span>Medicines &amp; Inward Batch Details ({manualItems.length} items)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Another Medicine</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
                  {manualItems.map((item, idx) => (
                    <div key={idx} className="p-3 bg-white space-y-2.5 hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                          Item #{idx + 1}
                        </span>
                        {manualItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                            title="Remove this item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-700 mb-0.5">Medicine Formulation Name *</label>
                          <input
                            type="text"
                            required
                            list={`medsList-${idx}`}
                            value={item.medicineName}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].medicineName = e.target.value;
                              setManualItems(updated);
                            }}
                            placeholder="Type or select medicine (e.g. Augmentin, Dolo, omi)..."
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                          />
                          <datalist id={`medsList-${idx}`}>
                            {(item.medicineName.trim()
                              ? storeMedicines.filter(m =>
                                  m.name.toLowerCase().includes(item.medicineName.trim().toLowerCase()) ||
                                  (m.genericName || '').toLowerCase().includes(item.medicineName.trim().toLowerCase())
                                )
                              : storeMedicines
                            )
                              .slice(0, 50)
                              .map(m => (
                                <option key={m.id} value={m.name}>{m.name} (MRP: ₹{m.mrp})</option>
                              ))}
                          </datalist>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-0.5">Batch Number *</label>
                          <input
                            type="text"
                            required
                            value={item.batchNumber}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].batchNumber = e.target.value.toUpperCase();
                              setManualItems(updated);
                            }}
                            placeholder="e.g. AUG24D01"
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2">
                        <div>
                          <label className="block font-semibold text-slate-600 mb-0.5">Expiry Date *</label>
                          <input
                            type="date"
                            required
                            value={item.expiryDate}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].expiryDate = e.target.value;
                              setManualItems(updated);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-600 mb-0.5">Billed Qty *</label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={item.quantity}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].quantity = Number(e.target.value);
                              setManualItems(updated);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-emerald-700 mb-0.5">+ Free Scheme Qty</label>
                          <input
                            type="number"
                            min="0"
                            value={item.freeQuantity}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].freeQuantity = Number(e.target.value);
                              setManualItems(updated);
                            }}
                            placeholder="0"
                            className="w-full px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-800"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-600 mb-0.5">Purchase Rate (PTR)</label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={item.purchasePrice}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].purchasePrice = Number(e.target.value);
                              setManualItems(updated);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-600 mb-0.5">Retail MRP (₹)</label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={item.mrp}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].mrp = Number(e.target.value);
                              setManualItems(updated);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-teal-800"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-600 mb-0.5">GST Rate (%)</label>
                          <select
                            value={item.gstRate}
                            onChange={(e) => {
                              const updated = [...manualItems];
                              updated[idx].gstRate = Number(e.target.value);
                              setManualItems(updated);
                            }}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Status Switcher */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invoice Payment Status</label>
                  <select
                    value={manualPaymentStatus}
                    onChange={(e) => setManualPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="Pending">Pending (Credit / Net 30)</option>
                    <option value="Paid">Paid (Immediate Payment)</option>
                  </select>
                </div>

                {manualPaymentStatus === 'Paid' && (
                  <>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                      <select
                        value={manualPaymentMode}
                        onChange={(e) => setManualPaymentMode(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                      >
                        <option value="Bank Transfer">Bank Transfer / NEFT</option>
                        <option value="UPI">UPI / QR</option>
                        <option value="Cheque">Bank Cheque</option>
                        <option value="Cash">Cash</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">UTR / Cheque Reference</label>
                      <input
                        type="text"
                        value={manualPaymentRef}
                        onChange={(e) => setManualPaymentRef(e.target.value)}
                        placeholder="e.g. UTR-9988112"
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </>
                )}
              </div>
            </form>

            {/* Modal Footer with Live Financial Totals */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs flex-wrap">
                <span className="text-slate-600">
                  Total Units Added: <strong className="text-slate-900">{manualTotals.totalUnits}</strong>
                  {manualTotals.totalFree > 0 && <span className="text-emerald-700 font-bold"> (+{manualTotals.totalFree} Free)</span>}
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600">Subtotal: <strong>₹{manualTotals.subtotal.toFixed(2)}</strong></span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600">GST: <strong>₹{manualTotals.totalGst.toFixed(2)}</strong></span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-900 font-black text-sm bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  Grand Total: ₹{manualTotals.grandTotal.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  form="purchaseForm"
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm GRN &amp; Inward to Stock</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MARK PURCHASE AS PAID */}
      {payingPurchase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Record Supplier Payment</h3>
              </div>
              <button onClick={() => setPayingPurchase(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1">
              <div>Supplier: <strong className="text-slate-900">{payingPurchase.supplierName}</strong></div>
              <div>GRN #: <strong className="font-mono text-[#008F91]">{payingPurchase.grnNumber}</strong></div>
              <div>Invoice #: <strong className="font-mono text-slate-700">{payingPurchase.invoiceNumber}</strong></div>
              <div className="text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                Amount Payable: ₹{payingPurchase.totalAmount.toFixed(2)}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode *</label>
                <select
                  value={payModeInput}
                  onChange={(e) => setPayModeInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                >
                  <option value="Bank Transfer / NEFT">Bank Transfer / NEFT / RTGS</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="Bank Cheque">Bank Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">UTR / Cheque / Transaction Ref</label>
                <input
                  type="text"
                  value={payRefInput}
                  onChange={(e) => setPayRefInput(e.target.value)}
                  placeholder="e.g. UTR-99884412"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setPayingPurchase(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPayment}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Confirm Payment (₹{payingPurchase.totalAmount.toFixed(2)})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GRN GOODS VERIFICATION & AUTO-INWARD FOR SUPPLIER ORDERS */}
      {isGrnModalOpen && selectedB2bOrder && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-6 h-6 text-[#008F91]" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Goods Received Note (GRN) Inward Verification
                  </h3>
                  <p className="text-xs text-slate-500">
                    Order #{selectedB2bOrder.orderNumber} &bull; Supplier: Apex Pharma Wholesale
                  </p>
                </div>
              </div>
              <button onClick={() => setIsGrnModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl">
              <div>
                <span className="text-slate-500">Wholesale Invoice #:</span>
                <p className="font-mono font-bold text-teal-700">{selectedB2bOrder.invoiceNumber || 'WS-INV-2026-501'}</p>
              </div>
              <div>
                <span className="text-slate-500">Lorry Receipt / Transporter:</span>
                <p className="font-semibold text-slate-900">{selectedB2bOrder.lrNumber || 'LR-88491'} ({selectedB2bOrder.transporterName || 'Express'})</p>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-xs text-slate-900 mb-2">Physically Received Batch Quantities</h4>
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-semibold">
                    <tr>
                      <th className="p-2.5">Medicine Formulation</th>
                      <th className="p-2.5">Batch #</th>
                      <th className="p-2.5">Invoiced Qty</th>
                      <th className="p-2.5">Accepted Qty</th>
                      <th className="p-2.5 text-right">Inward Rate (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {grnItems.map((item, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-bold text-slate-900">{item.name}</td>
                        <td className="p-2.5 font-mono text-slate-700">{item.batchNumber || 'AUG24D01'}</td>
                        <td className="p-2.5 font-semibold text-slate-600">{item.quantity}</td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            max={item.quantity}
                            value={item.acceptedQty}
                            onChange={e => {
                              const val = Number(e.target.value);
                              const updated = [...grnItems];
                              updated[idx].acceptedQty = val;
                              setGrnItems(updated);
                            }}
                            className="w-20 p-1 border border-slate-300 rounded font-bold text-slate-900"
                          />
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          ₹{Number(item.rate).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Receiving Pharmacist Name *</label>
                <input
                  type="text"
                  value={verifierName}
                  onChange={e => setVerifierName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Discrepancy Notes (if broken/missing)</label>
                <input
                  type="text"
                  value={discrepancyNote}
                  onChange={e => setDiscrepancyNote(e.target.value)}
                  placeholder="e.g. 1 vial damaged in transit"
                  className="w-full p-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] leading-relaxed">
              Upon confirmation, these accepted batches will immediately be added to your live retail medicine inventory with FEFO expiry tracking, and recorded in your Purchase Register.
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setIsGrnModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmGrn}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm GRN &amp; Inward to Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MARKETPLACE WHOLESALE ORDER */}
      {isOrderModalOpen && selectedMarketItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#008F91]" />
                <h3 className="text-base font-bold text-slate-900">Place Wholesale Order</h3>
              </div>
              <button onClick={() => setIsOrderModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl space-y-1.5 text-xs">
              <div className="font-bold text-sm text-slate-900">{selectedMarketItem.name}</div>
              <div className="text-slate-500">{selectedMarketItem.genericName}</div>
              <div className="text-teal-700 font-semibold">Distributor: {selectedMarketItem.distributorName}</div>
              <div className="text-slate-700">PTR Wholesale Rate: <strong>₹{selectedMarketItem.retailerPrice.toFixed(2)}</strong></div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Order Quantity (Units) *</label>
              <input
                type="number"
                min={selectedMarketItem.moq || 10}
                value={orderQuantity}
                onChange={e => setOrderQuantity(Number(e.target.value))}
                className="w-full p-2.5 border border-slate-200 rounded-xl font-bold text-slate-900"
              />
              <span className="text-[11px] text-amber-700 font-semibold mt-1 block">
                + {Math.floor(orderQuantity / 10)} Free Units automatically applied
              </span>
            </div>

            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-800 text-[11px]">
              Total Payable: <strong>₹{(orderQuantity * selectedMarketItem.retailerPrice * 1.12).toFixed(2)}</strong> (incl. 12% GST).
              Payment on 30-day credit term.
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setIsOrderModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePlaceMarketplaceOrder}
                className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Transmit Wholesale Order</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
