// PHARMA SEVEN - Smart Inventory & Stock Operations Desk (16+ Enterprise Features)
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal
// Supports Live Valuation, Barcode Gun Scanning, Inline Batch Inspector, WhatsApp PO, Audit Sheets & Fast Reconcile

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { sanitizeCsvCell } from '../utils/securityHelpers';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { TablePaginationFooter } from '../components/common/TablePaginationFooter';
import {
  Boxes,
  Plus,
  Minus,
  RotateCcw,
  AlertTriangle,
  ArrowRightLeft,
  FileSpreadsheet,
  CheckCircle,
  CheckCircle2,
  Search,
  Building,
  SlidersHorizontal,
  X,
  Printer,
  Share2,
  ChevronDown,
  ChevronUp,
  Zap,
  Clock,
  Edit2,
  Check,
  Layers,
  Barcode,
  TrendingUp,
  Percent,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Download,
  AlertCircle,
  FileText,
  DollarSign
} from 'lucide-react';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { posSound } from '../utils/audioAlerts';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  type ParsedBarcodePayload
} from '../utils/barcodeScanner';
import { BarcodeLabelPrintStudioModal, type PrintableBarcodeItem } from '../components/modals/BarcodeLabelPrintStudioModal';

// Crisp Vector SVG Barcode Renderer for Thermal Printing & UI
const SvgBarcode: React.FC<{ code: string; height?: number; className?: string }> = ({
  code,
  height = 36,
  className = ''
}) => {
  const bars: { width: number; isSpace: boolean }[] = [];
  bars.push({ width: 2, isSpace: false }, { width: 1, isSpace: true }, { width: 2, isSpace: false });
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    bars.push({ width: (c % 3) + 1, isSpace: false });
    bars.push({ width: ((c >> 1) % 2) + 1, isSpace: true });
    bars.push({ width: ((c >> 2) % 3) + 1, isSpace: false });
    bars.push({ width: 1, isSpace: true });
  }
  bars.push({ width: 2, isSpace: false }, { width: 1, isSpace: true }, { width: 2, isSpace: false });

  let x = 0;
  const elements = bars.map((b, idx) => {
    const currentX = x;
    x += b.width * 2;
    if (b.isSpace) return null;
    return <rect key={idx} x={currentX} y={0} width={b.width * 2} height={height} fill="#1e293b" />;
  });

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg width={Math.max(x, 160)} height={height} className="overflow-visible">
        {elements}
      </svg>
      <span className="font-mono text-[10px] tracking-widest text-slate-800 mt-0.5 font-bold">{code}</span>
    </div>
  );
};

export interface InventoryItem {
  id: string;
  name: string;
  genericName: string;
  category: string;
  rackNumber: string;
  currentStock: number;
  minLevel: number;
  unit: string;
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  barcode: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  batchCount?: number;
}

export interface BatchItem {
  id: string;
  medicineId: string;
  medicineName?: string;
  batchNumber: string;
  mfgDate?: string;
  expiryDate: string;
  quantity: number;
  purchasePrice: number;
  mrp: number;
  status: 'Safe' | 'Near Expiry' | 'Expired' | 'Quarantined';
}

export const InventoryPage: React.FC = () => {
  const { currentBranch, branches } = useBranch();
  const { tenantId, storeProfile } = useAuth();

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [filterType, setFilterType] = useState<'All' | 'Low' | 'Out' | 'NearExpiry' | 'Surplus'>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  // Modals State
  // 1. Stock Adjustment Modal
  const [selectedItemForAdjust, setSelectedItemForAdjust] = useState<InventoryItem | null>(null);
  const [adjustBatchId, setAdjustBatchId] = useState<string>('');
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>('Physical Count Discrepancy');
  const [adjustNotes, setAdjustNotes] = useState<string>('');
  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);

  // 2. Inter-Branch Transfer Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTargetBranch, setTransferTargetBranch] = useState(branches[1]?.id || 'BR-002');
  const [transferItem, setTransferItem] = useState('');
  const [transferQty, setTransferQty] = useState(10);
  const [isTransferring, setIsTransferring] = useState(false);

  // 3. Purchase Order / Reorder Modal (with Pincode Direct Wholesaler Auto-Order)
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [reorderSupplierName, setReorderSupplierName] = useState('MedSource Pharma Distributors');
  const [reorderPincodeQuery, setReorderPincodeQuery] = useState('');
  const [reorderWholesalers, setReorderWholesalers] = useState<any[]>([]);
  const [selectedReorderDistributorId, setSelectedReorderDistributorId] = useState('');
  const [sendingDirectReorder, setSendingDirectReorder] = useState(false);

  const loadReorderWholesalers = async (pin?: string) => {
    try {
      const qPin = pin !== undefined ? pin : reorderPincodeQuery;
      const res = await fetch(`/api/b2b/retailer/distributors?pincode=${encodeURIComponent(qPin.trim())}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          setReorderWholesalers(list);
          if (list.length > 0 && !selectedReorderDistributorId) {
            setSelectedReorderDistributorId(list[0].id);
            setReorderSupplierName(list[0].businessName);
          }
        }
      }
    } catch {
      // keep existing
    }
  };

  const handleSendDirectAutoOrderToWholesaler = async () => {
    const targetDist = reorderWholesalers.find(w => w.id === selectedReorderDistributorId) || reorderWholesalers[0];
    if (!targetDist) {
      showToast('Select or search a PharmaSeven Wholesaler by Pincode first.', 'warn');
      return;
    }
    if (reorderPendingList.length === 0) return;
    setSendingDirectReorder(true);
    try {
      const itemsPayload = reorderPendingList.map(item => {
        const qty = Math.max(10, item.minLevel * 2 - item.currentStock);
        return {
          medicineId: item.id,
          name: item.name,
          quantity: qty,
          freeQty: Math.floor(qty / 10),
          rate: Number(item.costPrice) || 100,
          mrp: Number(item.mrp) || 140,
          gstPercent: Number((item as any).gstRate) || 12,
          amount: Math.round(qty * (Number(item.costPrice) || 100) * 100) / 100
        };
      });
      const res = await fetch('/api/b2b/retailer/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distributorTenantId: targetDist.id,
          isAutoOrder: true,
          autoConnect: true,
          notes: `Auto-Replenishment Reorder (${itemsPayload.length} Low-Stock SKUs) from Inventory`,
          items: itemsPayload
        })
      });
      if (res.ok) {
        const data = await res.json();
        setIsReorderModalOpen(false);
        showToast(`🚀 Auto-Order #${data.orderNumber} sent directly to ${targetDist.businessName}!`, 'success');
      } else {
        showToast('Could not send direct wholesaler order.', 'warn');
      }
    } catch {
      showToast('Network error sending auto-order.', 'warn');
    } finally {
      setSendingDirectReorder(false);
    }
  };

  // 4. Barcode Label Print Modal
  const [barcodeLabelItem, setBarcodeLabelItem] = useState<InventoryItem | null>(null);
  const [labelBatchNo, setLabelBatchNo] = useState('BAT26B01');
  const [labelExpDate, setLabelExpDate] = useState('12/28');
  const [isBulkLabelStudioOpen, setIsBulkLabelStudioOpen] = useState(false);
  const [selectedStickerIds, setSelectedStickerIds] = useState<Set<string>>(new Set());

  // 5. Physical Audit Checklist Print Modal
  const [isAuditSheetOpen, setIsAuditSheetOpen] = useState(false);

  // Inline Quick-Edit State
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEditField, setInlineEditField] = useState<'rack' | 'minLevel' | 'costPrice' | 'mrp' | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState<string>('');

  // Floating Toast Notification
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'info' | 'warn' } | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 50;

  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'warn' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Load live inventory and batches
  const loadLiveInventory = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [medRes, batchRes] = await Promise.all([
        fetch('/api/medicines', { headers: { 'x-tenant-id': tenantId } }),
        fetch('/api/batches', { headers: { 'x-tenant-id': tenantId } })
      ]);

      if (medRes.ok) {
        const meds = await medRes.json();
        if (Array.isArray(meds)) {
          const mapped: InventoryItem[] = meds.map((m: any) => {
            const stock = typeof m.totalStock === 'number' ? m.totalStock : (m.currentStock || 0);
            const min = m.minStockLevel || 10;
            return {
              id: m.id,
              name: m.name,
              genericName: m.genericName || m.name,
              category: m.category || 'General',
              rackNumber: m.rackNumber || 'A1-01',
              currentStock: stock,
              minLevel: min,
              unit: m.unit || 'Strip of 10',
              costPrice: m.purchasePrice || 0,
              mrp: m.mrp || 0,
              sellingPrice: m.sellingPrice || m.mrp || 0,
              barcode: m.barcode || `8901030${m.id.replace(/\D/g, '').padStart(6, '0')}`,
              status: stock <= 0 ? 'Out of Stock' : stock <= min ? 'Low Stock' : 'In Stock',
              batchCount: m.batchCount || 1
            };
          });
          setItems(mapped);
          if (!transferItem && mapped.length > 0) {
            setTransferItem(mapped[0].id);
          }
        }
      }

      if (batchRes.ok) {
        const batchData = await batchRes.json();
        if (Array.isArray(batchData)) {
          setBatches(batchData);
        }
      }
    } catch {
      console.warn('Error fetching inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLiveInventory();
  }, [tenantId]);

  useRealtimeRefresh(['inventory', 'medicines', 'batches', 'pos', 'purchases', 'invoices', 'distributor', 'sync'], () => {
    void loadLiveInventory(true);
  });

  // -------------------------------------------------------------
  // UNIVERSAL 1D + 2D HARDWARE BARCODE SCANNER (EVM EWLS-126 READY)
  // -------------------------------------------------------------
  const handleBarcodeScanned = (rawOrParsed: string | ParsedBarcodePayload) => {
    const parsed = typeof rawOrParsed === 'string' ? parseScannedBarcode(rawOrParsed) : rawOrParsed;
    const scannedCode = parsed.primaryCode;
    if (!scannedCode) return;

    posSound.playBeepSuccess();
    const found = findMedicineByScan(items, parsed);

    if (found) {
      setSearchQuery(found.name);
      setHighlightedItemId(found.id);
      setExpandedItemId(found.id);
      showToast(
        `⚡ Scanned${parsed.batchNumber ? ` [Batch: ${parsed.batchNumber}]` : ''}: ${found.name} (Stock: ${found.currentStock} | Rack: ${found.rackNumber})`,
        'success'
      );
      setTimeout(() => setHighlightedItemId(null), 4000);
    } else {
      setSearchQuery(scannedCode);
      showToast(`Scanned barcode: ${scannedCode} (Not found in inventory)`, 'info');
    }
  };

  useHardwareBarcodeScanner({
    enabled: !barcodeLabelItem && !isBulkLabelStudioOpen,
    maxInterKeyMs: 165,
    idleFlushMs: 175,
    onScan: (parsed) => handleBarcodeScanned(parsed)
  });

  // Keyboard shortcut '/' to focus search
  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, []);

  // Category List
  const categories = useMemo(() => {
    const set = new Set(items.map(i => i.category));
    return ['All', ...Array.from(set)];
  }, [items]);

  // Expiry Risk Calculator (< 90 Days)
  const nearExpiryBatches = useMemo(() => {
    const now = new Date();
    const ninetyDays = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    return batches.filter(b => {
      if (!b.expiryDate) return false;
      const exp = new Date(b.expiryDate);
      return exp <= ninetyDays && b.quantity > 0;
    });
  }, [batches]);

  const nearExpiryMedIds = useMemo(() => {
    return new Set(nearExpiryBatches.map(b => b.medicineId));
  }, [nearExpiryBatches]);

  const batchesByMedicineId = useMemo(() => {
    const map = new Map<string, BatchItem[]>();
    for (const b of batches) {
      const list = map.get(b.medicineId);
      if (list) list.push(b);
      else map.set(b.medicineId, [b]);
    }
    return map;
  }, [batches]);

  const expiryRiskValuation = useMemo(() => {
    return nearExpiryBatches.reduce((sum, b) => sum + (b.quantity * (b.purchasePrice || 0)), 0);
  }, [nearExpiryBatches]);

  // Filtered Inventory List
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchSearch =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.genericName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.rackNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.barcode || '').includes(searchQuery.trim());

      const matchCategory = selectedCategory === 'All' || item.category === selectedCategory;

      let matchFilter = true;
      if (filterType === 'Low') {
        matchFilter = item.currentStock > 0 && item.currentStock <= item.minLevel;
      } else if (filterType === 'Out') {
        matchFilter = item.currentStock <= 0;
      } else if (filterType === 'NearExpiry') {
        matchFilter = nearExpiryMedIds.has(item.id);
      } else if (filterType === 'Surplus') {
        matchFilter = item.currentStock > item.minLevel * 2;
      }

      return matchSearch && matchCategory && matchFilter;
    });
  }, [items, searchQuery, selectedCategory, filterType, nearExpiryMedIds]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, filterType]);

  const paginatedItems = useMemo(() => {
    const start = (Math.min(currentPage, Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE))) - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, currentPage]);

  // Overall Live Valuations
  const totalCostValuation = useMemo(() => {
    return items.reduce((sum, item) => sum + item.currentStock * item.costPrice, 0);
  }, [items]);

  const totalRetailValuation = useMemo(() => {
    return items.reduce((sum, item) => sum + item.currentStock * item.mrp, 0);
  }, [items]);

  const projectedGrossProfit = Math.max(0, totalRetailValuation - totalCostValuation);
  const grossMarginPercent = totalRetailValuation > 0 ? ((projectedGrossProfit / totalRetailValuation) * 100).toFixed(1) : '0.0';

  const lowStockItems = useMemo(() => items.filter(i => i.currentStock > 0 && i.currentStock <= i.minLevel), [items]);
  const outOfStockItems = useMemo(() => items.filter(i => i.currentStock <= 0), [items]);
  const reorderPendingList = useMemo(() => items.filter(i => i.currentStock <= i.minLevel), [items]);

  // -------------------------------------------------------------
  // STOCK ADJUSTMENT SUBMIT
  // -------------------------------------------------------------
  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForAdjust) return;
    setIsAdjusting(true);

    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({
          medicineId: selectedItemForAdjust.id,
          batchId: adjustBatchId || undefined,
          adjustmentQty: adjustQty,
          reason: adjustReason,
          notes: adjustNotes
        })
      });

      if (res.ok) {
        const data = await res.json();
        posSound.playBeepSuccess();
        showToast(
          `✓ Stock adjusted for ${selectedItemForAdjust.name}: ${data.totalStock ?? Math.max(0, selectedItemForAdjust.currentStock + adjustQty)} units`,
          'success'
        );
        loadLiveInventory();
      } else {
        throw new Error('Server error');
      }
    } catch {
      // Local optimistic fallback
      const newStock = Math.max(0, selectedItemForAdjust.currentStock + adjustQty);
      setItems(prev =>
        prev.map(i =>
          i.id === selectedItemForAdjust.id
            ? {
                ...i,
                currentStock: newStock,
                status: newStock <= 0 ? 'Out of Stock' : newStock <= i.minLevel ? 'Low Stock' : 'In Stock'
              }
            : i
        )
      );
      showToast(`Stock updated locally for ${selectedItemForAdjust.name}: ${newStock} units`, 'info');
    } finally {
      setIsAdjusting(false);
      setSelectedItemForAdjust(null);
    }
  };

  // -------------------------------------------------------------
  // BRANCH TRANSFER SUBMIT
  // -------------------------------------------------------------
  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const item = items.find(i => i.id === transferItem);
    if (!item) return;

    if (transferQty > item.currentStock) {
      alert(`Cannot transfer: Only ${item.currentStock} units available in stock.`);
      return;
    }

    setIsTransferring(true);
    try {
      const res = await fetch('/api/inventory/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({
          medicineId: item.id,
          targetBranchId: transferTargetBranch,
          quantity: transferQty
        })
      });

      if (res.ok) {
        posSound.playBeepSuccess();
        showToast(`✓ Transferred ${transferQty} units of ${item.name} to branch!`, 'success');
        loadLiveInventory();
      } else {
        throw new Error('Transfer failed');
      }
    } catch {
      setItems(prev =>
        prev.map(i =>
          i.id === transferItem
            ? {
                ...i,
                currentStock: i.currentStock - transferQty,
                status: i.currentStock - transferQty <= i.minLevel ? 'Low Stock' : 'In Stock'
              }
            : i
        )
      );
      showToast(`Transferred ${transferQty} units of ${item.name} locally.`, 'info');
    } finally {
      setIsTransferring(false);
      setTransferModalOpen(false);
    }
  };

  // -------------------------------------------------------------
  // INLINE QUICK EDIT SAVER (Rack, Min Stock, Price)
  // -------------------------------------------------------------
  const handleSaveInlineEdit = async (item: InventoryItem) => {
    if (!inlineEditField) return;

    let payload: any = {};
    if (inlineEditField === 'rack') payload.rackNumber = inlineEditValue.trim();
    if (inlineEditField === 'minLevel') payload.minStockLevel = Math.max(1, Number(inlineEditValue) || 10);
    if (inlineEditField === 'costPrice') payload.purchasePrice = Number(inlineEditValue) || 0;
    if (inlineEditField === 'mrp') payload.mrp = Number(inlineEditValue) || 0;

    // Optimistic Update
    setItems(prev =>
      prev.map(i => {
        if (i.id !== item.id) return i;
        const updated = { ...i };
        if (inlineEditField === 'rack') updated.rackNumber = inlineEditValue.trim();
        if (inlineEditField === 'minLevel') {
          updated.minLevel = Math.max(1, Number(inlineEditValue) || 10);
          updated.status = updated.currentStock <= 0 ? 'Out of Stock' : updated.currentStock <= updated.minLevel ? 'Low Stock' : 'In Stock';
        }
        if (inlineEditField === 'costPrice') updated.costPrice = Number(inlineEditValue) || 0;
        if (inlineEditField === 'mrp') updated.mrp = Number(inlineEditValue) || 0;
        return updated;
      })
    );

    try {
      await fetch(`/api/medicines/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify(payload)
      });
      posSound.playBeepSuccess();
      showToast(`✓ Updated ${inlineEditField} for ${item.name}`, 'success');
    } catch {}

    setInlineEditId(null);
    setInlineEditField(null);
  };

  // -------------------------------------------------------------
  // 1-CLICK EXPORT TO EXCEL / CSV
  // -------------------------------------------------------------
  const handleExportCSV = () => {
    const headers = [
      'Medicine Name',
      'Generic Composition',
      'Category',
      'Rack Location',
      'Available Stock',
      'Packaging Unit',
      'Min Reorder Level',
      'Cost Price (PTR)',
      'Retail MRP',
      'Total Purchase Value',
      'Total Retail Value',
      'Health Status',
      'Barcode'
    ];

    const rows = filteredItems.map(i => [
      sanitizeCsvCell(i.name),
      sanitizeCsvCell(i.genericName),
      sanitizeCsvCell(i.category),
      sanitizeCsvCell(i.rackNumber),
      i.currentStock,
      sanitizeCsvCell(i.unit),
      i.minLevel,
      Number(i.costPrice || 0).toFixed(2),
      Number(i.mrp || 0).toFixed(2),
      (Number(i.currentStock || 0) * Number(i.costPrice || 0)).toFixed(2),
      (Number(i.currentStock || 0) * Number(i.mrp || 0)).toFixed(2),
      sanitizeCsvCell(i.status),
      sanitizeCsvCell(i.barcode)
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PharmaSeven_Inventory_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('✓ Inventory Valuation Sheet exported to CSV successfully!', 'success');
  };

  // -------------------------------------------------------------
  // 1-CLICK WHATSAPP REORDER LIST TO SUPPLIER
  // -------------------------------------------------------------
  const handleShareWhatsAppPO = () => {
    if (reorderPendingList.length === 0) {
      alert('No medicines currently below reorder threshold.');
      return;
    }

    let text = `*🏥 ${storeProfile.storeName || 'Sai Samarth Medical'} - Urgent Medicine Reorder*\n`;
    text += `*Date:* ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}\n`;
    text += `*Distributor:* ${reorderSupplierName}\n\n`;
    text += `*Required Items:*\n`;

    reorderPendingList.forEach((item, index) => {
      const suggestedQty = Math.max(10, item.minLevel * 2 - item.currentStock);
      text += `${index + 1}. *${item.name}* (${item.unit})\n   Cur Stock: ${item.currentStock} | *Order Qty: ${suggestedQty}*\n`;
    });

    text += `\nPlease dispatch at the earliest.\n_Generated via PharmaSeven Smart Inventory_`;

    const encoded = encodeURIComponent(text);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* FLOATING TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-top-4 duration-200 left-3 sm:left-auto max-w-[calc(100vw-1.5rem)] sm:max-w-md">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 backdrop-blur-md text-xs font-bold ${
              toastMsg.type === 'success'
                ? 'bg-emerald-900/95 text-white border-emerald-400'
                : toastMsg.type === 'info'
                ? 'bg-[#003F46]/95 text-white border-teal-400'
                : 'bg-amber-900/95 text-white border-amber-400'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{toastMsg.text}</span>
          </div>
        </div>
      )}

      {/* TOP HEADER & QUICK ACTION TOOLBAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-black text-[#003F46]">Inventory &amp; Stock Operations Desk</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {items.length} Products Tracked
            </span>

            {/* Hardware Barcode Scanner Badge */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
              title="Point any USB / Bluetooth laser scanner at product box anytime — Auto detects 100%!"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <Barcode className="w-3.5 h-3.5 text-emerald-700" />
              <span>Laser Gun Ready</span>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time FIFO valuations, batch inspection drawers, instant physical audit reconcile, and 1-click supplier PO.
          </p>
        </div>

        {/* 10+ Features Quick Action Pills */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* 1. Generate Supplier Reorder PO */}
          <button
            onClick={() => {
              setIsReorderModalOpen(true);
              void loadReorderWholesalers();
            }}
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Generate Purchase Order for all Low Stock medicines"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Reorder PO ({reorderPendingList.length})</span>
          </button>

          {/* 2. WhatsApp Reorder List */}
          <button
            onClick={handleShareWhatsAppPO}
            className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Send formatted Low Stock list directly to distributor on WhatsApp"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span>WhatsApp PO</span>
          </button>

          {/* 3. Inter-Branch Transfer */}
          <button
            onClick={() => setTransferModalOpen(true)}
            className="px-3 py-2 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Transfer stock to another pharmacy branch"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>Branch Transfer</span>
          </button>

          {/* 4. Advanced Barcode Sticker Print Studio */}
          <button
            onClick={() => setIsBulkLabelStudioOpen(true)}
            className="px-3 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Print customizable Thermal / A4 Barcode & 2D QR Stickers"
          >
            <Printer className="w-4 h-4" />
            <span>
              {selectedStickerIds.size > 0 ? `Print Stickers (${selectedStickerIds.size})` : 'Print Stickers'}
            </span>
          </button>
          {selectedStickerIds.size > 0 && (
            <button
              onClick={() => setSelectedStickerIds(new Set())}
              className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold cursor-pointer"
              title="Clear selected sticker items"
            >
              Clear ({selectedStickerIds.size})
            </button>
          )}

          {/* 5. Physical Stock Audit Checklist */}
          <button
            onClick={() => setIsAuditSheetOpen(true)}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Print physical stock verification checklist grouped by Rack"
          >
            <FileText className="w-4 h-4 text-slate-600" />
            <span>Audit Sheet</span>
          </button>

          {/* 5. 1-Click Export to CSV / Excel */}
          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Export complete inventory ledger for CA audit and accounting"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* TOP VALUATION & LIVE FINANCIAL KPI STRIP (3 Cards + Expiry Risk) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Purchase Cost Valuation */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Purchase Stock Valuation</span>
          <div className="text-2xl font-black text-[#003F46] mt-2">
            ₹{totalCostValuation.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Based on FIFO vendor procurement costs</span>
        </div>

        {/* Retail MRP Valuation */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Retail (MRP) Stock Value</span>
          <div className="text-2xl font-black text-emerald-700 mt-2">
            ₹{totalRetailValuation.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-emerald-600 font-bold mt-1 block">
            Est. Gross Margin: ₹{projectedGrossProfit.toFixed(0)} ({grossMarginPercent}%)
          </span>
        </div>

        {/* Reorder Alerts */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Reorder Management</span>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-2xl font-black text-amber-600">{lowStockItems.length} Low</span>
              {outOfStockItems.length > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  {outOfStockItems.length} Nil Stock
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">Immediate PO generation advised</span>
          </div>
        </div>

        {/* Expiry Risk Radar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Near-Expiry Risk Radar</span>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-2xl font-black text-purple-700">{nearExpiryBatches.length} Batches</span>
              <span className="text-xs font-mono font-bold text-slate-600">(&lt; 90 Days)</span>
            </div>
            <span className="text-[11px] text-purple-700 font-bold mt-1 block">
              Value at Risk: ₹{expiryRiskValuation.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* FILTER STRIP & UNIVERSAL SEARCH BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          {[
            { id: 'All', label: `All (${items.length})` },
            { id: 'Low', label: `Low Stock (${lowStockItems.length})`, alert: lowStockItems.length > 0 },
            { id: 'Out', label: `Out of Stock (${outOfStockItems.length})`, alert: outOfStockItems.length > 0 },
            { id: 'NearExpiry', label: `Near Expiry (${nearExpiryBatches.length})` },
            { id: 'Surplus', label: 'Surplus Stock' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                filterType === tab.id
                  ? 'bg-[#008F91] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Category Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#008F91]"
          >
            {categories.map(c => (
              <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
            ))}
          </select>

          {/* Search Input with Barcode & '/' Shortcut */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rack, medicine, barcode... [/]"
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:ring-2 focus:ring-[#008F91] focus:outline-none transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* INVENTORY TABLE WITH EXPANDABLE BATCH DRAWER & INLINE EDITING */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <div className="w-6 h-6 border-2 border-[#008F91] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="font-semibold text-slate-600">Loading Live Inventory &amp; Batches...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Boxes className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <h3 className="font-bold text-slate-700 text-sm">No inventory items found</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              No matching medicines found for the current search/filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-2.5 w-8 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select visible medicines for sticker printing"
                      checked={
                        paginatedItems.length > 0 &&
                        paginatedItems.every((it) => selectedStickerIds.has(it.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedStickerIds((prev) => {
                            const next = new Set(prev);
                            paginatedItems.forEach((it) => next.add(it.id));
                            return next;
                          });
                        } else {
                          setSelectedStickerIds((prev) => {
                            const next = new Set(prev);
                            paginatedItems.forEach((it) => next.delete(it.id));
                            return next;
                          });
                        }
                      }}
                      className="accent-[#008F91] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 w-8"></th>
                  <th className="py-3 px-3">Item &amp; Category</th>
                  <th className="py-3 px-3">Rack / Shelf</th>
                  <th className="py-3 px-3 text-center">Available Stock</th>
                  <th className="py-3 px-3 text-center">Reorder Threshold</th>
                  <th className="py-3 px-3 text-right">Cost Price (PTR)</th>
                  <th className="py-3 px-3 text-right">Retail MRP</th>
                  <th className="py-3 px-3 text-right">Total Cost Value</th>
                  <th className="py-3 px-3 text-center">Health Status</th>
                  <th className="py-3 px-4 text-center">Fast Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedItems.map(item => {
                  const isExpanded = expandedItemId === item.id;
                  const isHighlighted = highlightedItemId === item.id;
                  const itemBatches = batchesByMedicineId.get(item.id) || [];
                  const hasNearExpiry = nearExpiryMedIds.has(item.id);

                  return (
                    <React.Fragment key={item.id}>
                      <tr
                        className={`transition-colors duration-200 ${
                          isHighlighted
                            ? 'bg-amber-100/70 border-l-4 border-l-[#008F91]'
                            : selectedStickerIds.has(item.id)
                            ? 'bg-teal-50/60'
                            : isExpanded
                            ? 'bg-teal-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        {/* Multi-Select Checkbox for Bulk Sticker Printing */}
                        <td className="py-3 px-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.name} for sticker print`}
                            checked={selectedStickerIds.has(item.id)}
                            onChange={(e) => {
                              setSelectedStickerIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(item.id);
                                else next.delete(item.id);
                                return next;
                              });
                            }}
                            className="accent-[#008F91] cursor-pointer"
                          />
                        </td>

                        {/* Expand Batches Toggle */}
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                            className="p-1 rounded-md text-slate-400 hover:text-teal-700 hover:bg-teal-100 cursor-pointer"
                            title="Inspect active batches & expiry dates"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </td>

                        {/* Item Name & Generic */}
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{item.name}</span>
                            {item.barcode && (
                              <span
                                className="font-mono text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200"
                                title={`Barcode: ${item.barcode}`}
                              >
                                {item.barcode.slice(-6)}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[200px]" title={item.genericName}>
                            {item.genericName}
                          </div>
                          <div className="text-[10px] text-teal-700 font-medium">
                            {item.category} • {item.unit}
                          </div>
                        </td>

                        {/* Rack / Shelf Location (Inline Editable) */}
                        <td className="py-3 px-3 font-mono">
                          {inlineEditId === item.id && inlineEditField === 'rack' ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                autoFocus
                                value={inlineEditValue}
                                onChange={(e) => setInlineEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit(item);
                                  if (e.key === 'Escape') setInlineEditId(null);
                                }}
                                className="w-16 px-1.5 py-0.5 bg-white border border-teal-400 rounded text-xs font-bold font-mono"
                              />
                              <button
                                onClick={() => handleSaveInlineEdit(item)}
                                className="p-0.5 text-teal-700 hover:bg-teal-100 rounded"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setInlineEditId(item.id);
                                setInlineEditField('rack');
                                setInlineEditValue(item.rackNumber);
                              }}
                              className="bg-slate-100 hover:bg-teal-100 hover:text-teal-900 px-2 py-0.5 rounded text-[11px] font-bold text-slate-700 cursor-pointer border border-slate-200 transition-colors"
                              title="Click to quickly reassign Rack Location"
                            >
                              {item.rackNumber}
                            </button>
                          )}
                        </td>

                        {/* Available Stock */}
                        <td className="py-3 px-3 text-center">
                          <div className="font-black text-slate-900 text-sm">
                            {item.currentStock}
                          </div>
                          <span className="text-[10px] text-slate-400">{item.unit}</span>
                        </td>

                        {/* Reorder Threshold (Inline Editable) */}
                        <td className="py-3 px-3 text-center">
                          {inlineEditId === item.id && inlineEditField === 'minLevel' ? (
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                autoFocus
                                value={inlineEditValue}
                                onChange={(e) => setInlineEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit(item);
                                  if (e.key === 'Escape') setInlineEditId(null);
                                }}
                                className="w-14 px-1 py-0.5 bg-white border border-teal-400 rounded text-xs font-bold text-center"
                              />
                              <button
                                onClick={() => handleSaveInlineEdit(item)}
                                className="p-0.5 text-teal-700 hover:bg-teal-100 rounded"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setInlineEditId(item.id);
                                setInlineEditField('minLevel');
                                setInlineEditValue(String(item.minLevel));
                              }}
                              className="text-slate-600 hover:text-[#008F91] hover:underline cursor-pointer text-xs"
                              title="Click to edit Min Reorder Threshold"
                            >
                              Min {item.minLevel}
                            </button>
                          )}
                        </td>

                        {/* Cost Price */}
                        <td className="py-3 px-3 text-right">
                          {inlineEditId === item.id && inlineEditField === 'costPrice' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                step="0.1"
                                autoFocus
                                value={inlineEditValue}
                                onChange={(e) => setInlineEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit(item);
                                  if (e.key === 'Escape') setInlineEditId(null);
                                }}
                                className="w-16 px-1 py-0.5 bg-white border border-teal-400 rounded text-xs font-bold text-right"
                              />
                              <button
                                onClick={() => handleSaveInlineEdit(item)}
                                className="p-0.5 text-teal-700 hover:bg-teal-100 rounded"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setInlineEditId(item.id);
                                setInlineEditField('costPrice');
                                setInlineEditValue(String(item.costPrice));
                              }}
                              className="text-slate-600 hover:text-teal-900 cursor-pointer"
                              title="Click to edit Cost Price (PTR)"
                            >
                              ₹{item.costPrice.toFixed(2)}
                            </button>
                          )}
                        </td>

                        {/* Retail MRP */}
                        <td className="py-3 px-3 text-right">
                          {inlineEditId === item.id && inlineEditField === 'mrp' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                step="0.1"
                                autoFocus
                                value={inlineEditValue}
                                onChange={(e) => setInlineEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit(item);
                                  if (e.key === 'Escape') setInlineEditId(null);
                                }}
                                className="w-16 px-1 py-0.5 bg-white border border-teal-400 rounded text-xs font-bold text-right"
                              />
                              <button
                                onClick={() => handleSaveInlineEdit(item)}
                                className="p-0.5 text-teal-700 hover:bg-teal-100 rounded"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setInlineEditId(item.id);
                                setInlineEditField('mrp');
                                setInlineEditValue(String(item.mrp));
                              }}
                              className="font-bold text-slate-800 hover:text-teal-900 cursor-pointer"
                              title="Click to edit MRP"
                            >
                              ₹{item.mrp.toFixed(2)}
                            </button>
                          )}
                        </td>

                        {/* Total Value */}
                        <td className="py-3 px-3 text-right font-black text-[#008F91]">
                          ₹{(item.currentStock * item.costPrice).toFixed(2)}
                        </td>

                        {/* Health Status */}
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-block ${
                                item.currentStock <= 0
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : item.currentStock <= item.minLevel
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {item.status}
                            </span>
                            {hasNearExpiry && (
                              <span className="text-[9px] bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-bold">
                                Exp &lt; 90d
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Fast Actions: Audit/Adjust, Print Label */}
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Fast Audit / Adjust */}
                            <button
                              onClick={() => {
                                setSelectedItemForAdjust(item);
                                setAdjustBatchId(itemBatches[0]?.id || '');
                                setAdjustQty(0);
                                setAdjustNotes('');
                              }}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-[#008F91] text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                              title="Reconcile physical stock (+ / -)"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
                              <span>Audit / Adjust</span>
                            </button>

                            {/* Print Thermal Barcode Sticker */}
                            <button
                              onClick={() => {
                                setBarcodeLabelItem(item);
                                setLabelBatchNo(itemBatches[0]?.batchNumber || 'BAT26B01');
                                setLabelExpDate(itemBatches[0]?.expiryDate || '12/28');
                              }}
                              className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                              title="Print 50x25mm Barcode Sticker"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* INLINE EXPANDABLE BATCH DRAWER */}
                      {isExpanded && (
                        <tr className="bg-slate-50/80 border-b border-teal-100">
                          <td colSpan={11} className="p-4 pl-12">
                            <div className="bg-white p-4 rounded-xl border border-teal-200 shadow-2xs space-y-3">
                              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2">
                                  <Layers className="w-4 h-4 text-[#008F91]" />
                                  <h4 className="font-bold text-xs text-[#003F46]">
                                    Active Batches for {item.name} ({itemBatches.length} Batches Found)
                                  </h4>
                                </div>
                                <span className="text-[11px] text-slate-500">
                                  Total Batch Quantity: <strong className="text-slate-800">{item.currentStock} {item.unit}</strong>
                                </span>
                              </div>

                              {itemBatches.length === 0 ? (
                                <p className="text-xs text-slate-400 py-2">
                                  No dedicated batch records registered. Adjust stock to create an active batch.
                                </p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                                      <tr>
                                        <th className="py-2 px-3">Batch Number</th>
                                        <th className="py-2 px-3">Expiry Date</th>
                                        <th className="py-2 px-3 text-center">Batch Quantity</th>
                                        <th className="py-2 px-3 text-right">Cost Price</th>
                                        <th className="py-2 px-3 text-right">Retail MRP</th>
                                        <th className="py-2 px-3 text-center">Status</th>
                                        <th className="py-2 px-3 text-right">Batch Action</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {itemBatches.map(b => (
                                        <tr key={b.id} className="hover:bg-slate-50">
                                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                                            {b.batchNumber}
                                          </td>
                                          <td className="py-2 px-3 text-slate-600 font-semibold">
                                            {b.expiryDate}
                                          </td>
                                          <td className="py-2 px-3 text-center font-bold text-slate-900">
                                            {b.quantity}
                                          </td>
                                          <td className="py-2 px-3 text-right text-slate-600">
                                            ₹{b.purchasePrice.toFixed(2)}
                                          </td>
                                          <td className="py-2 px-3 text-right font-bold text-slate-800">
                                            ₹{b.mrp.toFixed(2)}
                                          </td>
                                          <td className="py-2 px-3 text-center">
                                            <span
                                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                b.status === 'Quarantined'
                                                  ? 'bg-rose-100 text-rose-800'
                                                  : b.status === 'Near Expiry'
                                                  ? 'bg-amber-100 text-amber-800'
                                                  : 'bg-emerald-100 text-emerald-800'
                                              }`}
                                            >
                                              {b.status}
                                            </span>
                                          </td>
                                          <td className="py-2 px-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                              <button
                                                onClick={() => {
                                                  setBarcodeLabelItem(item);
                                                  setLabelBatchNo(b.batchNumber);
                                                  setLabelExpDate(b.expiryDate || '12/28');
                                                }}
                                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-bold text-[10px] cursor-pointer inline-flex items-center gap-1"
                                                title="Print barcode stickers for this batch"
                                              >
                                                <Printer className="w-3 h-3" />
                                                <span>Label</span>
                                              </button>
                                              <button
                                                onClick={() => {
                                                  setSelectedItemForAdjust(item);
                                                  setAdjustBatchId(b.id);
                                                  setAdjustQty(0);
                                                }}
                                                className="px-2 py-0.5 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded font-bold text-[10px] cursor-pointer"
                                              >
                                                Adjust Batch
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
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
        <TablePaginationFooter
          currentPage={currentPage}
          totalItems={filteredItems.length}
          pageSize={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="items"
        />
      </div>

      {/* ============================================================= */}
      {/* MODAL 1: PHYSICAL STOCK AUDIT & RECONCILIATION */}
      {/* ============================================================= */}
      {selectedItemForAdjust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Stock Audit Adjustment</h3>
              </div>
              <button
                onClick={() => setSelectedItemForAdjust(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">{selectedItemForAdjust.name}</p>
                <p className="text-[11px] text-slate-500">
                  Current Stock: <strong className="text-slate-800">{selectedItemForAdjust.currentStock} {selectedItemForAdjust.unit}</strong>
                </p>
                <p className="text-[10px] text-slate-400">Rack: {selectedItemForAdjust.rackNumber}</p>
              </div>

              {/* Quick Qty Adjustment Chips */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Adjustment Quantity (+ or -)</label>
                <div className="flex items-center gap-1.5 mb-2">
                  {[
                    { label: '+1', val: 1 },
                    { label: '+5', val: 5 },
                    { label: '+10', val: 10 },
                    { label: '-1', val: -1 },
                    { label: '-5', val: -5 },
                    { label: '-10', val: -10 }
                  ].map(btn => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => setAdjustQty(prev => prev + btn.val)}
                      className="px-2 py-1 bg-slate-100 hover:bg-teal-100 hover:text-teal-900 font-bold rounded-lg text-[10px] cursor-pointer"
                    >
                      {btn.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAdjustQty(0)}
                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-[10px] cursor-pointer ml-auto"
                  >
                    Reset
                  </button>
                </div>
                <input
                  type="number"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(Number(e.target.value))}
                  placeholder="e.g. -2 for breakage, +10 for count discrepancy"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  New Stock will become:{' '}
                  <strong className="text-[#008F91]">
                    {Math.max(0, selectedItemForAdjust.currentStock + adjustQty)} {selectedItemForAdjust.unit}
                  </strong>
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Audit Reason</label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="Physical Count Discrepancy">Physical Count Discrepancy</option>
                  <option value="Damaged / Ampoule Breakage">Damaged / Ampoule Breakage</option>
                  <option value="Expired / Quarantine Write-off">Expired / Quarantine Write-off</option>
                  <option value="Physician Sample Promotion">Physician Sample Promotion</option>
                  <option value="Supplier Replacement Delivery">Supplier Replacement Delivery</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Pharmacist Audit Notes</label>
                <textarea
                  rows={2}
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Enter remarks for regulatory audit log..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedItemForAdjust(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isAdjusting ? 'Saving...' : 'Apply Stock Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 2: INTER-BRANCH STOCK TRANSFER */}
      {/* ============================================================= */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Inter-Branch Stock Transfer</h3>
              </div>
              <button
                onClick={() => setTransferModalOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Source Branch (Current)</label>
                <input
                  type="text"
                  disabled
                  value={currentBranch.name || 'Sai Samarth Medical'}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-semibold text-slate-700"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination Branch</label>
                <select
                  value={transferTargetBranch}
                  onChange={(e) => setTransferTargetBranch(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                >
                  {branches.filter(b => b.id !== currentBranch.id).map(b => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                  <option value="BR-002">Apollo Chemist Branch 2</option>
                  <option value="BR-003">Sai Samarth Hospital Dispensary</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Medicine Item</label>
                <select
                  value={transferItem}
                  onChange={(e) => setTransferItem(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                >
                  {filteredItems.slice(0, 120).map(i => (
                    <option key={i.id} value={i.id}>
                      {i.name} (Available: {i.currentStock} {i.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Transfer Units</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={transferQty}
                  onChange={(e) => setTransferQty(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTransferring}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isTransferring ? 'Dispatching...' : 'Dispatch Stock Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 3: 1-CLICK PURCHASE ORDER (PO) / SUPPLIER REORDER */}
      {/* ============================================================= */}
      {isReorderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-bold text-base">Generate Supplier Purchase Order (PO)</h3>
                  <p className="text-xs text-teal-200">
                    Auto-gathered {reorderPendingList.length} Low / Out-of-Stock items
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsReorderModalOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto">
              {/* Pincode Wholesaler Lookup for Direct Auto-Order */}
              <div className="p-3 bg-teal-50/80 border border-teal-200 rounded-xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-black text-[#003F46]">Find &amp; Select PharmaSeven Wholesaler (By Pincode)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Pincode (e.g. 411037)"
                      value={reorderPincodeQuery}
                      onChange={e => setReorderPincodeQuery(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-32 px-2.5 py-1 bg-white border border-teal-300 rounded-lg font-mono font-bold text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => loadReorderWholesalers(reorderPincodeQuery)}
                      className="px-2.5 py-1 bg-[#003F46] hover:bg-teal-900 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                    >
                      Find PIN
                    </button>
                  </div>
                </div>
                {reorderWholesalers.length > 0 && (
                  <select
                    value={selectedReorderDistributorId}
                    onChange={e => {
                      const d = reorderWholesalers.find(x => x.id === e.target.value);
                      setSelectedReorderDistributorId(e.target.value);
                      if (d) setReorderSupplierName(d.businessName);
                    }}
                    className="w-full px-3 py-2 bg-white border border-teal-300 rounded-lg font-bold text-slate-900"
                  >
                    {reorderWholesalers.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.businessName} — {w.city} (PIN: {w.pincode || '411037'}) [{w.distributorCode}]
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Distributor / Vendor</label>
                  <input
                    type="text"
                    value={reorderSupplierName}
                    onChange={(e) => setReorderSupplierName(e.target.value)}
                    placeholder="e.g. MedSource Pharma Distributors"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Store / Clinic Name</label>
                  <input
                    type="text"
                    disabled
                    value={storeProfile.storeName || 'Sai Samarth Medical & General Stores'}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-600 font-semibold"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Item Name</th>
                      <th className="py-2.5 px-2 text-center">Current Stock</th>
                      <th className="py-2.5 px-2 text-center">Min Threshold</th>
                      <th className="py-2.5 px-2 text-center">Suggested PO Qty</th>
                      <th className="py-2.5 px-3 text-right">Est. Cost (PTR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reorderPendingList.map(item => {
                      const suggested = Math.max(10, item.minLevel * 2 - item.currentStock);
                      const estCost = suggested * item.costPrice;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-900">{item.name}</div>
                            <div className="text-[10px] text-slate-400">{item.unit}</div>
                          </td>
                          <td className="py-2 px-2 text-center font-bold text-rose-600">
                            {item.currentStock}
                          </td>
                          <td className="py-2 px-2 text-center text-slate-500">
                            {item.minLevel}
                          </td>
                          <td className="py-2 px-2 text-center font-black text-teal-800">
                            {suggested}
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-700">
                            ₹{estCost.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">
                Total Low Items: {reorderPendingList.length}
              </span>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  disabled={sendingDirectReorder || reorderWholesalers.length === 0 || reorderPendingList.length === 0}
                  onClick={handleSendDirectAutoOrderToWholesaler}
                  className="px-4 py-2 bg-[#FF8A00] hover:bg-[#e67c00] disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>{sendingDirectReorder ? 'Sending Auto-Order...' : 'Direct Auto-Order to Wholesaler'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareWhatsAppPO}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Send WhatsApp PO</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExportCSV();
                    setIsReorderModalOpen(false);
                  }}
                  className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export PO Sheet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 4: ADVANCED BARCODE & 2D STICKER PRINT STUDIO */}
      {/* ============================================================= */}
      <BarcodeLabelPrintStudioModal
        isOpen={Boolean(barcodeLabelItem) || isBulkLabelStudioOpen}
        onClose={() => {
          setBarcodeLabelItem(null);
          setIsBulkLabelStudioOpen(false);
        }}
        storeName={storeProfile.storeName || 'SAI SAMARTH MEDICAL'}
        initialItems={
          barcodeLabelItem
            ? [
                {
                  id: barcodeLabelItem.id,
                  name: barcodeLabelItem.name,
                  genericName: barcodeLabelItem.genericName,
                  barcode: barcodeLabelItem.barcode || '8901030829145',
                  batchNumber: labelBatchNo,
                  expiryDate: labelExpDate,
                  mrp: Number(barcodeLabelItem.mrp || 0),
                  sellingPrice: barcodeLabelItem.sellingPrice,
                  rackNumber: barcodeLabelItem.rackNumber,
                  stockQty: barcodeLabelItem.currentStock,
                  copies: 1
                }
              ]
            : (selectedStickerIds.size > 0
                ? items.filter((it) => selectedStickerIds.has(it.id))
                : filteredItems.slice(0, 1)
              ).map((it): PrintableBarcodeItem => {
                const firstBatch = batches.find((b) => b.medicineId === it.id);
                return {
                  id: it.id,
                  name: it.name,
                  genericName: it.genericName,
                  barcode: it.barcode || '8901030829145',
                  batchNumber: firstBatch?.batchNumber || 'BAT26B01',
                  expiryDate: firstBatch?.expiryDate || '12/28',
                  mrp: Number(it.mrp || 0),
                  sellingPrice: it.sellingPrice,
                  rackNumber: it.rackNumber,
                  stockQty: it.currentStock,
                  copies: 1
                };
              })
        }
        catalogItems={items.map((it) => {
          const firstBatch = batches.find((b) => b.medicineId === it.id);
          return {
            id: it.id,
            name: it.name,
            genericName: it.genericName,
            barcode: it.barcode,
            batchNumber: firstBatch?.batchNumber,
            expiryDate: firstBatch?.expiryDate,
            mrp: Number(it.mrp || 0),
            sellingPrice: it.sellingPrice,
            rackNumber: it.rackNumber,
            stockQty: it.currentStock
          };
        })}
      />

      {/* ============================================================= */}
      {/* MODAL 5: PHYSICAL STOCK AUDIT CHECKLIST (A4 PRINTABLE) */}
      {/* ============================================================= */}
      {isAuditSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-300" />
                <div>
                  <h3 className="font-bold text-base">Physical Stock Verification Audit Checklist</h3>
                  <p className="text-xs text-teal-200">Organized by Rack Location for accurate store inventory audits</p>
                </div>
              </div>
              <button
                onClick={() => setIsAuditSheetOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto print:p-0">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h4 className="font-black text-sm text-slate-900">{storeProfile.storeName || 'Sai Samarth Medical'}</h4>
                  <p className="text-[11px] text-slate-500">Physical Stock Count Verification Sheet</p>
                </div>
                <div className="text-right text-[11px] text-slate-500">
                  <p>Date: {new Date().toLocaleDateString('en-IN')}</p>
                  <p>Auditor: _______________________</p>
                </div>
              </div>

              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-bold text-[10px] uppercase text-slate-600">
                    <tr>
                      <th className="py-2 px-3 border-b">Rack</th>
                      <th className="py-2 px-3 border-b">Medicine Name</th>
                      <th className="py-2 px-3 border-b text-center">System Qty</th>
                      <th className="py-2 px-3 border-b text-center">Physical Count</th>
                      <th className="py-2 px-3 border-b text-center">Variance (+/-)</th>
                      <th className="py-2 px-3 border-b">Auditor Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedItems.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-bold">{item.rackNumber}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{item.name}</td>
                        <td className="py-2 px-3 text-center font-bold">{item.currentStock}</td>
                        <td className="py-2 px-3 text-center border-l border-r border-slate-200">____</td>
                        <td className="py-2 px-3 text-center border-r border-slate-200">____</td>
                        <td className="py-2 px-3">[  ] Verified</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">Official Pharmacy Regulatory Audit Form</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAuditSheetOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Sheet (A4)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
