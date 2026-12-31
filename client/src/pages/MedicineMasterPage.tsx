// PHARMA SEVEN - Enterprise Medicine Master Catalog & Ultra-Fast Auto-Stocking Desk
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal
// Supports Multi-Tenant Store Inventory + Hardware Barcode Scanner + 1-Click Master Autofill + Instant Inline Update

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { appConfirm } from '../components/common/GlobalDialogHost';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { TablePaginationFooter } from '../components/common/TablePaginationFooter';
import {
  Pill,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Barcode,
  Layers,
  ShieldAlert,
  CheckCircle,
  CheckCircle2,
  X,
  FileSpreadsheet,
  Sparkles,
  Database,
  ArrowRight,
  Package,
  Building,
  Camera,
  Printer,
  Zap,
  Sliders,
  Volume2,
  Check,
  RotateCcw,
  AlertCircle,
  Tag,
  Clock,
  Eye,
  TrendingUp,
  Percent,
  Copy
} from 'lucide-react';
import type { Medicine, PrescriptionCategory, MasterMedicine } from '../types';
import { useAuth } from '../context/AuthContext';
import { posSound } from '../utils/audioAlerts';
import { CameraBarcodeScannerModal } from '../components/CameraBarcodeScannerModal';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  useScannerConnectionStatus,
  type ParsedBarcodePayload
} from '../utils/barcodeScanner';
import { ScannerStatusBadge } from '../components/common/ScannerStatusBadge';
import { BarcodeLabelPrintStudioModal } from '../components/modals/BarcodeLabelPrintStudioModal';
import {
  PHARMACY_AND_GENERAL_CATEGORIES,
  PRODUCT_QUICK_PRESETS,
  COMMON_PACKAGING_UNITS,
  type ProductQuickPreset
} from '../utils/productCategories';

// GS1 India Standard EAN-13 Barcode Generator
type ProductSegmentFilter = 'All' | 'Generic' | 'Standard' | 'Tablet' | 'Syrup' | 'Cosmetic' | 'Beverage';

const PRODUCT_SEGMENT_PILLS: Array<{ id: ProductSegmentFilter; label: string }> = [
  { id: 'All', label: 'All Products' },
  { id: 'Standard', label: 'Standard Tablets & Meds' },
  { id: 'Generic', label: 'Generic Tablets & Meds' },
  { id: 'Tablet', label: 'Tablets / Capsules' },
  { id: 'Syrup', label: 'Syrups & Liquids' },
  { id: 'Cosmetic', label: 'Cosmetics & Care' },
  { id: 'Beverage', label: 'Cold Drinks & ORS' }
];

function getProductSegmentBadge(item: { name: string; genericName?: string; brand?: string; category?: string; unit?: string; dosageForm?: string; salt?: string }) {
  const lower = `${item.name} ${item.genericName || ''} ${item.brand || ''} ${item.salt || ''} ${item.dosageForm || ''}`.toLowerCase();
  const cat = String(item.category || '').toLowerCase();
  if (lower.includes('generic')) return { label: 'GENERIC', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  if (cat.includes('cold drinks') || cat.includes('beverage') || lower.includes('cold drink')) return { label: 'COLD DRINK', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
  if (
    cat.includes('cosmetic') ||
    cat.includes('shampoo') ||
    cat.includes('soaps, body wash') ||
    lower.includes('cosmetic') ||
    lower.includes('shampoo') ||
    lower.includes('face wash') ||
    lower.includes('sunscreen') ||
    lower.includes('moisturiz')
  ) {
    return { label: 'COSMETIC', cls: 'bg-pink-50 text-pink-700 border-pink-200' };
  }
  if (lower.includes('syrup') || lower.includes('suspension') || lower.includes('elixir') || lower.includes('drops')) return { label: 'SYRUP / LIQUID', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
  if (cat.includes('surgical') || cat.includes('hygiene') || cat.includes('balm')) return { label: 'MEDICAL FMCG', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return { label: 'STANDARD', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

function matchesProductSegmentFilter(
  m: { name: string; genericName?: string; salt?: string; brand?: string; category?: string; unit?: string; dosageForm?: string },
  filterType: ProductSegmentFilter
): boolean {
  if (filterType === 'All') return true;
  const cat = String(m.category || '');
  const lowerName = `${m.name} ${m.genericName || ''} ${m.salt || ''} ${m.brand || ''}`.toLowerCase();
  const formLower = `${m.name} ${m.unit || ''} ${m.dosageForm || ''} ${cat}`.toLowerCase();

  if (filterType === 'Generic') return lowerName.includes('generic');
  if (filterType === 'Standard') {
    return (
      !lowerName.includes('generic') &&
      !cat.includes('Cold Drinks') &&
      !cat.includes('Cosmetics') &&
      !cat.includes('Shampoo') &&
      !cat.includes('Soaps, Body Wash')
    );
  }
  if (filterType === 'Tablet') {
    return formLower.includes('tablet') || formLower.includes('tab') || formLower.includes('capsule') || formLower.includes('strip');
  }
  if (filterType === 'Syrup') {
    return formLower.includes('syrup') || formLower.includes('suspension') || formLower.includes('drops') || formLower.includes('gel') || formLower.includes('elixir');
  }
  if (filterType === 'Cosmetic') {
    return (
      cat === 'Cosmetics & Beauty' ||
      cat === 'Shampoo & Hair Care' ||
      cat === 'Soaps, Body Wash & Sanitizers' ||
      formLower.includes('shampoo') ||
      formLower.includes('face wash') ||
      formLower.includes('cleanser') ||
      formLower.includes('sunscreen') ||
      formLower.includes('body wash')
    );
  }
  if (filterType === 'Beverage') {
    return cat === 'Cold Drinks & Beverages' || cat === 'Health Drinks & Nutrition';
  }
  return true;
}

function generateEan13Barcode(prefix = '890'): string {
  let code = prefix;
  while (code.length < 12) {
    code += Math.floor(Math.random() * 10).toString();
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(code[i], 10);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return code + checkDigit.toString();
}

// Crisp Vector SVG Barcode Renderer for Thermal Printing & UI
const SvgBarcode: React.FC<{ code: string; height?: number; className?: string }> = ({
  code,
  height = 42,
  className = ''
}) => {
  const bars: { width: number; isSpace: boolean }[] = [];
  bars.push({ width: 2, isSpace: false }, { width: 1, isSpace: true }, { width: 2, isSpace: false }); // Start Guard
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    bars.push({ width: (c % 3) + 1, isSpace: false });
    bars.push({ width: ((c >> 1) % 2) + 1, isSpace: true });
    bars.push({ width: ((c >> 2) % 3) + 1, isSpace: false });
    bars.push({ width: 1, isSpace: true });
  }
  bars.push({ width: 2, isSpace: false }, { width: 1, isSpace: true }, { width: 2, isSpace: false }); // End Guard

  let x = 0;
  const elements = bars.map((b, idx) => {
    const currentX = x;
    x += b.width * 2;
    if (b.isSpace) return null;
    return <rect key={idx} x={currentX} y={0} width={b.width * 2} height={height} fill="#1e293b" />;
  });

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg width={Math.max(x, 170)} height={height} className="overflow-visible">
        {elements}
      </svg>
      <span className="font-mono text-[11px] tracking-widest text-slate-800 mt-1 font-bold">{code}</span>
    </div>
  );
};

export interface MedicineFormData extends Partial<Medicine> {
  openingQty?: number;
  batchNumber?: string;
  expiryDate?: string;
  addOpeningStock?: boolean;
}

export const MedicineMasterPage: React.FC = () => {
  const { tenantId, storeProfile } = useAuth();
  const scannerConn = useScannerConnectionStatus();

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('All');
  const [productTypeFilter, setProductTypeFilter] = useState<ProductSegmentFilter>('All');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 50;

  // Scanner & Notification States
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<'catalog' | 'modal'>('catalog');
  const [scannerNotification, setScannerNotification] = useState<{
    text: string;
    type: 'success' | 'info' | 'warn';
    med?: Medicine;
  } | null>(null);
  const [highlightedMedId, setHighlightedMedId] = useState<string | null>(null);

  // Manual Add/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [nameSuggestions, setNameSuggestions] = useState<MasterMedicine[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  // Quick Inline Edit Drawer / Modal
  const [quickEditMed, setQuickEditMed] = useState<Medicine | null>(null);
  const [quickEditRack, setQuickEditRack] = useState('');
  const [quickEditSellingPrice, setQuickEditSellingPrice] = useState<number>(0);
  const [quickEditMrp, setQuickEditMrp] = useState<number>(0);
  const [quickEditMinStock, setQuickEditMinStock] = useState<number>(20);
  const [quickEditBarcode, setQuickEditBarcode] = useState('');
  const [quickEditLoading, setQuickEditLoading] = useState(false);

  // Thermal Barcode Print Modal
  const [barcodeLabelMed, setBarcodeLabelMed] = useState<Medicine | null>(null);
  const [labelBatchNo, setLabelBatchNo] = useState('BAT26B01');
  const [labelExpDate, setLabelExpDate] = useState('12/28');
  const [labelCopies, setLabelCopies] = useState(1);
  const [isBulkLabelStudioOpen, setIsBulkLabelStudioOpen] = useState(false);
  const [selectedStickerIds, setSelectedStickerIds] = useState<Set<string>>(new Set());

  // Master Medicine Directory Import Modal (Enterprise Pro Catalog Studio)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [masterMedicines, setMasterMedicines] = useState<MasterMedicine[]>([]);
  const [masterSearch, setMasterSearch] = useState('');
  const [masterTypeFilter, setMasterTypeFilter] = useState<ProductSegmentFilter>('All');
  const [masterCategoryFilter, setMasterCategoryFilter] = useState<string>('All');
  const [masterScheduleFilter, setMasterScheduleFilter] = useState<string>('All');
  const [masterOnlyMissing, setMasterOnlyMissing] = useState<boolean>(false);
  const [masterPage, setMasterPage] = useState<number>(1);
  const [selectedMasterBulkIds, setSelectedMasterBulkIds] = useState<Set<string>>(new Set());
  const [bulkOpeningQty, setBulkOpeningQty] = useState<number>(50);
  const [isSyncingDefaults, setIsSyncingDefaults] = useState<boolean>(false);
  const [selectedMaster, setSelectedMaster] = useState<MasterMedicine | null>(null);
  const [importPurchaseRate, setImportPurchaseRate] = useState<number>(0);
  const [importSellingRate, setImportSellingRate] = useState<number>(0);
  const [importRack, setImportRack] = useState<string>('Rack A-1');
  const [importQty, setImportQty] = useState<number>(50);
  const [importBatchNumber, setImportBatchNumber] = useState<string>('');
  const [importExpiryDate, setImportExpiryDate] = useState<string>('2028-12-31');
  const [importLoading, setImportLoading] = useState<boolean>(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [importErrorMsg, setImportErrorMsg] = useState<string | null>(null);

  // Form State for Add / Full Edit
  const [formData, setFormData] = useState<MedicineFormData>({
    name: '',
    genericName: '',
    brand: '',
    manufacturer: '',
    composition: '',
    category: 'Antibiotics',
    salt: '',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 100,
    purchasePrice: 70,
    sellingPrice: 90,
    barcode: '',
    rackNumber: 'A1-01',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 20,
    unit: 'Strip of 10',
    addOpeningStock: true,
    openingQty: 50,
    batchNumber: '',
    expiryDate: '2028-12-31'
  });

  const [activePresetId, setActivePresetId] = useState<string>('medicine');
  const [isCustomCategory, setIsCustomCategory] = useState<boolean>(false);

  const categories = useMemo(() => {
    const merged = new Set<string>(PHARMACY_AND_GENERAL_CATEGORIES);
    medicines.forEach((m) => {
      if (m.category && m.category.trim()) merged.add(m.category.trim());
    });
    return ['All', ...Array.from(merged)];
  }, [medicines]);
  const schedules = ['All', 'OTC', 'Schedule H', 'Schedule H1', 'Schedule X / Narcotic'];

  const searchInputRef = useRef<HTMLInputElement>(null);
  const brandInputRef = useRef<HTMLInputElement>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Load medicines for current tenant
  const loadMedicines = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/medicines', {
        headers: { 'x-tenant-id': tenantId }
      });
      if (res.ok) {
        const data = await res.json();
        setMedicines(data);
      }
    } catch (e) {
      console.warn('Using local fallback for medicines');
    } finally {
      setLoading(false);
    }
  };

  // Load Master Medicines from Global Central Formulary
  const loadMasterMedicines = async () => {
    try {
      const res = await fetch('/api/tenant/master-medicines');
      if (res.ok) {
        const data = await res.json();
        setMasterMedicines(data);
      }
    } catch (e) {
      console.warn('Error loading master medicines');
    }
  };

  useEffect(() => {
    loadMedicines();
    loadMasterMedicines();
  }, [tenantId]);

  useRealtimeRefresh(['medicines', 'inventory', 'batches', 'pos', 'purchases', 'superadmin', 'sync'], () => {
    void loadMedicines(true);
    void loadMasterMedicines();
  });

  // Show Toast / Notification
  const triggerNotification = (text: string, type: 'success' | 'info' | 'warn', med?: Medicine) => {
    setScannerNotification({ text, type, med });
    setTimeout(() => {
      setScannerNotification(null);
    }, 4500);
  };

  // -------------------------------------------------------------
  // UNIVERSAL 1D + 2D HARDWARE BARCODE SCANNER (EVM EWLS-126 READY)
  // -------------------------------------------------------------
  useHardwareBarcodeScanner({
    enabled: !isCameraScannerOpen && !barcodeLabelMed && !isBulkLabelStudioOpen,
    maxInterKeyMs: 165,
    idleFlushMs: 175,
    onScan: (parsed) => {
      processBarcodeScan(parsed);
    }
  });

  // Process Scanned Barcode (from EVM EWLS-126 2D Gun, Laser Gun, or Camera Scanner)
  const processBarcodeScan = (rawOrParsed: string | ParsedBarcodePayload) => {
    const parsed = typeof rawOrParsed === 'string' ? parseScannedBarcode(rawOrParsed) : rawOrParsed;
    const scannedCode = parsed.primaryCode;
    if (!scannedCode) return;
    posSound.playBeepSuccess();

    // 1. IF QUICK EDIT BARCODE MODAL IS OPEN:
    if (quickEditMed) {
      setQuickEditBarcode(scannedCode);
      triggerNotification(`✓ Quick Edit Barcode updated: ${scannedCode}`, 'success');
      return;
    }

    // 2. IF ADD / EDIT MODAL IS CURRENTLY OPEN:
    if (isModalOpen) {
      setFormData(prev => ({
        ...prev,
        barcode: scannedCode,
        ...(parsed.batchNumber ? { batchNumber: parsed.batchNumber } : {}),
        ...(parsed.expiryDate ? { expiryDate: parsed.expiryDate } : {})
      }));

      const matchedMaster = findMedicineByScan(masterMedicines, parsed);

      if (matchedMaster) {
        applyMasterMedicineToForm(matchedMaster, scannedCode);
        if (parsed.batchNumber || parsed.expiryDate) {
          setFormData(prev => ({
            ...prev,
            barcode: scannedCode,
            ...(parsed.batchNumber ? { batchNumber: parsed.batchNumber } : {}),
            ...(parsed.expiryDate ? { expiryDate: parsed.expiryDate } : {})
          }));
        }
        triggerNotification(
          `✓ Scanned${parsed.symbology !== '1D' ? ` [${parsed.symbology}]` : ''} "${matchedMaster.name}" — All fields auto-filled!`,
          'success'
        );
        posSound.playBeepSuccess();
      } else {
        triggerNotification(
          `✓ Barcode captured: ${scannedCode}${parsed.batchNumber ? ` | Batch: ${parsed.batchNumber}` : ''}${parsed.expiryDate ? ` | Exp: ${parsed.expiryDate}` : ''}`,
          'info'
        );
      }
      return;
    }

    // 3. IF ON MAIN CATALOG SCREEN (NO MODAL OPEN):
    const existingMed = findMedicineByScan(medicines, parsed);

    if (existingMed) {
      setHighlightedMedId(existingMed.id);
      setSearchTerm(existingMed.name);
      posSound.playBeepSuccess();
      triggerNotification(
        `⚡ Found in Store: ${existingMed.name} (Stock: ${existingMed.currentStock || 0} | Rack: ${existingMed.rackNumber || 'A1-01'})`,
        'success',
        existingMed
      );
      setTimeout(() => setHighlightedMedId(null), 4000);
      return;
    }

    // Check if known in Global Central Master Directory
    const masterMatch = findMedicineByScan(masterMedicines, parsed);

    if (masterMatch) {
      setEditingMedicine(null);
      const mrp = masterMatch.standardMrp || 100;
      const pPrice = Math.round(mrp * 0.75);
      const sPrice = Math.round(mrp * 0.92);
      const autoBatch =
        parsed.batchNumber ||
        `${(masterMatch.brand || masterMatch.name || 'MED').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}B01`;

      setFormData({
        name: masterMatch.name,
        genericName: masterMatch.genericName || masterMatch.composition || '',
        brand: masterMatch.brand || '',
        manufacturer: masterMatch.manufacturer || '',
        composition: masterMatch.composition || '',
        category: masterMatch.category || 'Antibiotics',
        salt: masterMatch.salt || '',
        hsnCode: masterMatch.hsnCode || '30049099',
        gstRate: masterMatch.gstRate ?? 12,
        mrp: mrp,
        purchasePrice: pPrice,
        sellingPrice: sPrice,
        barcode: scannedCode,
        rackNumber: 'A1-01',
        prescriptionCategory: (masterMatch.prescriptionCategory as PrescriptionCategory) || 'Schedule H',
        status: 'Active',
        minStockLevel: 20,
        unit: masterMatch.standardPackaging || 'Strip of 10',
        addOpeningStock: true,
        openingQty: 50,
        batchNumber: autoBatch,
        expiryDate: parsed.expiryDate || '2028-12-31'
      });
      setIsModalOpen(true);
      posSound.playBeepSuccess();
      triggerNotification(`🎉 Recognized "${masterMatch.name}" from Master Directory! Auto-filled all details.`, 'success');
      return;
    }

    // New unknown barcode: open modal with barcode (+ 2D batch/expiry if present) ready to add
    setEditingMedicine(null);
    setFormData({
      name: '',
      genericName: '',
      brand: '',
      manufacturer: '',
      composition: '',
      category: 'Antibiotics',
      salt: '',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 100,
      purchasePrice: 70,
      sellingPrice: 90,
      barcode: scannedCode,
      rackNumber: 'A1-01',
      prescriptionCategory: 'Schedule H',
      status: 'Active',
      minStockLevel: 20,
      unit: 'Strip of 10',
      addOpeningStock: true,
      openingQty: 50,
      batchNumber: parsed.batchNumber || `BAT${Date.now().toString().slice(-4)}`,
      expiryDate: parsed.expiryDate || '2028-12-31'
    });
    setIsModalOpen(true);
    setTimeout(() => brandInputRef.current?.focus(), 120);
    triggerNotification(
      `✓ New Barcode Scanned: ${scannedCode}${parsed.batchNumber ? ` (Batch: ${parsed.batchNumber})` : ''} — Enter Medicine Name & Save.`,
      'info'
    );
  };

  // Helper to apply Master Medicine to Form
  const applyMasterMedicineToForm = (med: MasterMedicine, explicitBarcode?: string) => {
    const mrp = med.standardMrp || 100;
    const pPrice = Math.round(mrp * 0.75);
    const sPrice = Math.round(mrp * 0.92);
    const autoBatch = `${(med.brand || med.name || 'MED').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}B01`;

    setFormData(prev => ({
      ...prev,
      name: med.name,
      genericName: med.genericName || med.composition || '',
      brand: med.brand || '',
      manufacturer: med.manufacturer || '',
      composition: med.composition || '',
      category: med.category || 'Antibiotics',
      salt: med.salt || '',
      hsnCode: med.hsnCode || '30049099',
      gstRate: med.gstRate ?? 12,
      mrp: mrp,
      purchasePrice: pPrice,
      sellingPrice: sPrice,
      barcode: explicitBarcode || med.barcode || prev.barcode || generateEan13Barcode(),
      rackNumber: prev.rackNumber || 'A1-01',
      prescriptionCategory: (med.prescriptionCategory as PrescriptionCategory) || 'Schedule H',
      unit: med.standardPackaging || 'Strip of 10',
      batchNumber: prev.batchNumber || autoBatch
    }));
    setShowSuggestions(false);
    setNameSuggestions([]);
  };

  // Filtered store medicines
  const filteredMedicines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return medicines.filter(m => {
      const matchSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.genericName || '').toLowerCase().includes(q) ||
        (m.salt || '').toLowerCase().includes(q) ||
        (m.brand || '').toLowerCase().includes(q) ||
        (m.manufacturer || '').toLowerCase().includes(q) ||
        (m.unit || '').toLowerCase().includes(q) ||
        (m.barcode || '').includes(searchTerm.trim()) ||
        (m.rackNumber || '').toLowerCase().includes(q);
      const matchCat = selectedCategory === 'All' || m.category === selectedCategory;
      const matchSch = selectedSchedule === 'All' || m.prescriptionCategory === selectedSchedule;
      const matchType = matchesProductSegmentFilter(m, productTypeFilter);
      return matchSearch && matchCat && matchSch && matchType;
    });
  }, [medicines, searchTerm, selectedCategory, selectedSchedule, productTypeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, selectedSchedule, productTypeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMedicines.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMedicines = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredMedicines.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMedicines, safePage]);

  const inStoreNameSet = useMemo(() => {
    return new Set(medicines.map(m => m.name.trim().toLowerCase()));
  }, [medicines]);

  const masterCategories = useMemo(() => {
    const set = new Set<string>(PHARMACY_AND_GENERAL_CATEGORIES);
    masterMedicines.forEach(m => {
      if (m.category && m.category.trim()) set.add(m.category.trim());
    });
    return ['All', ...Array.from(set)];
  }, [masterMedicines]);

  const filteredMasterModalList = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterMedicines.filter(m => {
      if (masterOnlyMissing && inStoreNameSet.has(m.name.trim().toLowerCase())) {
        return false;
      }
      if (masterCategoryFilter !== 'All' && m.category !== masterCategoryFilter) {
        return false;
      }
      if (masterScheduleFilter !== 'All' && m.prescriptionCategory !== masterScheduleFilter) {
        return false;
      }
      if (!matchesProductSegmentFilter(m, masterTypeFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.genericName || '').toLowerCase().includes(q) ||
        (m.salt || '').toLowerCase().includes(q) ||
        (m.brand || '').toLowerCase().includes(q) ||
        (m.manufacturer || '').toLowerCase().includes(q) ||
        (m.category || '').toLowerCase().includes(q) ||
        (m.standardPackaging || '').toLowerCase().includes(q) ||
        (m.barcode || '').includes(masterSearch.trim())
      );
    });
  }, [
    masterMedicines,
    masterSearch,
    masterTypeFilter,
    masterCategoryFilter,
    masterScheduleFilter,
    masterOnlyMissing,
    inStoreNameSet
  ]);

  useEffect(() => {
    setMasterPage(1);
  }, [masterSearch, masterTypeFilter, masterCategoryFilter, masterScheduleFilter, masterOnlyMissing]);

  const MASTER_MODAL_PAGE_SIZE = 60;
  const masterModalTotalPages = Math.max(1, Math.ceil(filteredMasterModalList.length / MASTER_MODAL_PAGE_SIZE));
  const safeMasterPage = Math.min(masterPage, masterModalTotalPages);
  const paginatedMasterModalList = useMemo(() => {
    const start = (safeMasterPage - 1) * MASTER_MODAL_PAGE_SIZE;
    return filteredMasterModalList.slice(start, start + MASTER_MODAL_PAGE_SIZE);
  }, [filteredMasterModalList, safeMasterPage]);

  const applyQuickProductPreset = (preset: ProductQuickPreset) => {
    setActivePresetId(preset.id);
    setIsCustomCategory(false);
    setFormData((prev) => ({
      ...prev,
      category: preset.category,
      prescriptionCategory: preset.prescriptionCategory,
      hsnCode: preset.hsnCode,
      gstRate: preset.gstRate,
      unit: preset.unit
    }));
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingMedicine(null);
    setActivePresetId('medicine');
    setIsCustomCategory(false);
    setFormData({
      name: '',
      genericName: '',
      brand: '',
      manufacturer: '',
      composition: '',
      category: 'Antibiotics',
      salt: '',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 100,
      purchasePrice: 70,
      sellingPrice: 90,
      barcode: generateEan13Barcode(),
      rackNumber: 'A1-01',
      prescriptionCategory: 'OTC',
      status: 'Active',
      minStockLevel: 20,
      unit: 'Strip of 10',
      addOpeningStock: true,
      openingQty: 50,
      batchNumber: `BAT${Date.now().toString().slice(-4)}`,
      expiryDate: '2028-12-31'
    });
    setShowSuggestions(false);
    setIsModalOpen(true);
    setTimeout(() => brandInputRef.current?.focus(), 150);
  };

  // Open Edit Modal
  const handleOpenEdit = (med: Medicine) => {
    setEditingMedicine(med);
    setIsCustomCategory(Boolean(med.category && !PHARMACY_AND_GENERAL_CATEGORIES.includes(med.category)));
    setFormData({
      ...med,
      addOpeningStock: false
    });
    setShowSuggestions(false);
    setIsModalOpen(true);
  };

  // Delete Medicine
  const handleDelete = async (id: string) => {
    const confirmed = await appConfirm(
      'Are you sure you want to remove this medicine from your store inventory?',
      {
        title: 'Remove Medicine',
        confirmLabel: 'Remove Medicine',
        tone: 'error'
      }
    );
    if (confirmed) {
      try {
        await fetch(`/api/medicines/${id}`, {
          method: 'DELETE',
          headers: { 'x-tenant-id': tenantId }
        });
        setMedicines(prev => prev.filter(m => m.id !== id));
        triggerNotification('Medicine removed successfully.', 'info');
      } catch {
        setMedicines(prev => prev.filter(m => m.id !== id));
      }
    }
  };

  // Save Medicine / General Product (Add or Edit)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      alert('Please enter Product / Medicine Name');
      return;
    }

    const normalizedPayload: MedicineFormData = {
      ...formData,
      name: formData.name.trim(),
      genericName:
        formData.genericName?.trim() ||
        formData.composition?.trim() ||
        formData.category?.trim() ||
        'General Store Product',
      category: formData.category?.trim() || 'General Store & FMCG'
    };

    if (editingMedicine) {
      try {
        await fetch(`/api/medicines/${editingMedicine.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-tenant-id': tenantId
          },
          body: JSON.stringify(normalizedPayload)
        });
      } catch {}
      setMedicines(prev => prev.map(m => (m.id === editingMedicine.id ? ({ ...m, ...normalizedPayload } as Medicine) : m)));
      triggerNotification(`✓ ${normalizedPayload.name} updated successfully!`, 'success');
      posSound.playBeepSuccess();
    } else {
      try {
        const res = await fetch('/api/medicines', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-tenant-id': tenantId
          },
          body: JSON.stringify(normalizedPayload)
        });
        if (res.ok) {
          const created = await res.json();
          setMedicines(prev => [created, ...prev]);
        } else {
          throw new Error('Save failed');
        }
      } catch {
        const newMed: Medicine = {
          id: `MED-${Date.now().toString().slice(-4)}`,
          currentStock: normalizedPayload.addOpeningStock ? normalizedPayload.openingQty || 50 : 0,
          batchCount: normalizedPayload.addOpeningStock ? 1 : 0,
          ...normalizedPayload
        } as Medicine;
        setMedicines(prev => [newMed, ...prev]);
      }
      triggerNotification(`✓ ${normalizedPayload.name} registered into store!`, 'success');
      posSound.playBeepSuccess();
    }
    setIsModalOpen(false);
  };

  // Open Quick Edit Drawer for a medicine
  const handleOpenQuickEdit = (med: Medicine) => {
    setQuickEditMed(med);
    setQuickEditRack(med.rackNumber || 'A1-01');
    setQuickEditSellingPrice(med.sellingPrice || 0);
    setQuickEditMrp(med.mrp || 0);
    setQuickEditMinStock(med.minStockLevel || 20);
    setQuickEditBarcode(med.barcode || '');
  };

  // Save Quick Edit
  const handleSaveQuickEdit = async () => {
    if (!quickEditMed) return;
    setQuickEditLoading(true);

    const updatedFields = {
      rackNumber: quickEditRack,
      sellingPrice: Number(quickEditSellingPrice),
      mrp: Number(quickEditMrp),
      minStockLevel: Number(quickEditMinStock),
      barcode: quickEditBarcode
    };

    // Optimistic UI update
    setMedicines(prev =>
      prev.map(m => (m.id === quickEditMed.id ? { ...m, ...updatedFields } : m))
    );

    try {
      await fetch(`/api/medicines/${quickEditMed.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify(updatedFields)
      });
      posSound.playBeepSuccess();
      triggerNotification(`⚡ Quick Updated: ${quickEditMed.name}`, 'success');
      setQuickEditMed(null);
    } catch {
      triggerNotification(`Saved locally: ${quickEditMed.name}`, 'info');
      setQuickEditMed(null);
    } finally {
      setQuickEditLoading(false);
    }
  };

  // Open Barcode Label Print Modal
  const handleOpenBarcodeLabel = (med: Medicine) => {
    setBarcodeLabelMed(med);
    setLabelBatchNo(`${(med.brand || med.name).replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}B10`);
    setLabelExpDate('12/28');
    setLabelCopies(1);
  };
  // Master Directory Import Handlers
  const handleOpenImport = () => {
    loadMasterMedicines();
    setSelectedMaster(null);
    setSelectedMasterBulkIds(new Set());
    setImportSuccessMsg(null);
    setImportErrorMsg(null);
    setIsImportModalOpen(true);
  };

  const handleSelectMaster = (med: MasterMedicine) => {
    setSelectedMaster(med);
    setImportErrorMsg(null);
    setImportPurchaseRate(Math.round(med.standardMrp * 0.75));
    setImportSellingRate(Math.round(med.standardMrp * 0.92));
    setImportRack('Rack A-1');
    setImportQty(50);
    setImportBatchNumber(
      `${med.brand.slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}B10`
    );
    setImportExpiryDate('2028-12-31');
  };

  const handleExecuteImport = async () => {
    if (!selectedMaster) return;
    setImportLoading(true);
    setImportSuccessMsg(null);
    setImportErrorMsg(null);

    try {
      const res = await fetch('/api/tenant/import-master-medicine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({
          masterMedicineId: selectedMaster.id,
          purchasePrice: importPurchaseRate,
          sellingPrice: importSellingRate,
          rackNumber: importRack,
          openingQty: importQty,
          batchNumber: importBatchNumber,
          expiryDate: importExpiryDate
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setImportSuccessMsg(`${selectedMaster.name} successfully imported into ${storeProfile.storeName}!`);
        posSound.playBeepSuccess();
        await loadMedicines();
        setSelectedMaster(null);
      } else {
        setImportErrorMsg(data.message || 'Import failed');
      }
    } catch (e: any) {
      setImportErrorMsg(e.message || 'Error executing import');
    } finally {
      setImportLoading(false);
    }
  };

  const handleBulkImportMasterSelected = async () => {
    if (selectedMasterBulkIds.size === 0) return;
    setImportLoading(true);
    setImportSuccessMsg(null);
    setImportErrorMsg(null);
    try {
      const res = await fetch('/api/tenant/import-master-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({
          masterMedicineIds: Array.from(selectedMasterBulkIds),
          openingQty: bulkOpeningQty
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setImportSuccessMsg(data.message || `Imported ${data.addedCount} products into store!`);
        posSound.playBeepSuccess();
        setSelectedMasterBulkIds(new Set());
        await loadMedicines();
      } else {
        setImportErrorMsg(data.message || 'Bulk import failed.');
      }
    } catch (e: any) {
      setImportErrorMsg(e?.message || 'Error running bulk import');
    } finally {
      setImportLoading(false);
    }
  };

  const handleSyncFullDefaultCatalog = async (productType = 'ALL') => {
    setIsSyncingDefaults(true);
    setImportSuccessMsg(null);
    setImportErrorMsg(null);
    try {
      const res = await fetch('/api/tenant/seed-default-catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({ productType })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const msg = data.message || `Synced default catalog (${data.totalCount} total SKUs)!`;
        setImportSuccessMsg(msg);
        triggerNotification(msg, 'success');
        posSound.playBeepSuccess();
        await loadMedicines();
      } else {
        const err = data.message || 'Catalog sync failed.';
        setImportErrorMsg(err);
        triggerNotification(err, 'warn');
      }
    } catch (e: any) {
      const err = e?.message || 'Network error while syncing default catalog.';
      setImportErrorMsg(err);
      triggerNotification(err, 'warn');
    } finally {
      setIsSyncingDefaults(false);
    }
  };

  // Handle Name Input Change with Typeahead Suggestion
  const handleNameInputChange = (val: string) => {
    setFormData(prev => ({ ...prev, name: val }));
    if (val.trim().length >= 2) {
      const query = val.toLowerCase().trim();
      const matches = masterMedicines
        .filter(
          m =>
            m.name.toLowerCase().includes(query) ||
            (m.brand || '').toLowerCase().includes(query) ||
            (m.salt || '').toLowerCase().includes(query) ||
            (m.genericName || '').toLowerCase().includes(query)
        )
        .slice(0, 6);
      setNameSuggestions(matches);
      setShowSuggestions(matches.length > 0);
      setActiveSuggestionIndex(-1);
    } else {
      setShowSuggestions(false);
      setNameSuggestions([]);
    }
  };

  // Keyboard navigation for suggestions
  const handleNameKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || nameSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev < nameSuggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex(prev => (prev > 0 ? prev - 1 : nameSuggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (activeSuggestionIndex >= 0 && activeSuggestionIndex < nameSuggestions.length) {
        e.preventDefault();
        applyMasterMedicineToForm(nameSuggestions[activeSuggestionIndex]);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  // Quick Margin Helpers
  const applyMarginPreset = (type: '10off' | '15off' | '20margin' | 'mrp') => {
    const mrp = Number(formData.mrp) || 0;
    const pPrice = Number(formData.purchasePrice) || 0;
    if (type === '10off') {
      setFormData(prev => ({ ...prev, sellingPrice: Math.round(mrp * 0.9) }));
    } else if (type === '15off') {
      setFormData(prev => ({ ...prev, sellingPrice: Math.round(mrp * 0.85) }));
    } else if (type === '20margin') {
      setFormData(prev => ({ ...prev, sellingPrice: Math.round(pPrice * 1.2) }));
    } else if (type === 'mrp') {
      setFormData(prev => ({ ...prev, sellingPrice: mrp }));
    }
  };

  return (
    <div className="space-y-6">
      {/* SCANNER NOTIFICATION BANNER (FLOAT) */}
      {scannerNotification && (
        <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-top-4 duration-200 left-3 sm:left-auto max-w-[calc(100vw-1.5rem)] sm:max-w-md">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-3 backdrop-blur-md max-w-md ${
              scannerNotification.type === 'success'
                ? 'bg-emerald-900/90 text-white border-emerald-400'
                : scannerNotification.type === 'info'
                ? 'bg-[#003F46]/95 text-white border-teal-400'
                : 'bg-amber-900/90 text-white border-amber-400'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Barcode className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 text-xs">
              <p className="font-bold">{scannerNotification.text}</p>
              {scannerNotification.med && (
                <p className="text-[10px] text-teal-200 mt-0.5">
                  Rack: {scannerNotification.med.rackNumber} • MRP: ₹{scannerNotification.med.mrp} • Selling: ₹
                  {scannerNotification.med.sellingPrice}
                </p>
              )}
            </div>
            {scannerNotification.med && (
              <button
                onClick={() => handleOpenQuickEdit(scannerNotification.med!)}
                className="px-2.5 py-1 bg-white text-[#003F46] font-bold text-[10px] rounded-lg hover:bg-teal-50 cursor-pointer shadow-xs shrink-0"
              >
                Quick Edit
              </button>
            )}
            <button
              onClick={() => setScannerNotification(null)}
              className="p-1 rounded-md text-white/70 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TOP HEADER & LIVE HARDWARE SCANNER STATUS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-black text-[#003F46]">Medicine Master Catalog</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {medicines.length} Medicines in {storeProfile.storeName}
            </span>

            {/* Real-Time Hardware Barcode Scanner Status Badge (Green = Connected, Red = Disconnected) */}
            <ScannerStatusBadge />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Store inventory with barcode auto-scanning, rapid EAN autofill, HSN codes, rack numbers, and batch inwarding.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Advanced Barcode Sticker Print Studio */}
          <button
            onClick={() => setIsBulkLabelStudioOpen(true)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Print customizable Thermal / A4 Barcode & 2D QR Stickers"
          >
            <Printer className="w-4 h-4 text-teal-300" />
            <span>
              {selectedStickerIds.size > 0 ? `Print Stickers (${selectedStickerIds.size})` : 'Print Stickers'}
            </span>
          </button>
          {selectedStickerIds.size > 0 && (
            <button
              onClick={() => setSelectedStickerIds(new Set())}
              className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold rounded-xl cursor-pointer"
              title="Clear selected sticker items"
            >
              Clear ({selectedStickerIds.size})
            </button>
          )}

          {/* Optical Camera Barcode Scanner */}
          <button
            onClick={() => {
              setCameraTarget('catalog');
              setIsCameraScannerOpen(true);
            }}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Scan physical medicine barcode using webcam or mobile camera"
          >
            <Camera className="w-4 h-4 text-[#008F91]" />
            <span>Camera Scan</span>
          </button>

          {/* 1-Click Sync All Default Directory Products when missing */}
          {!loading &&
            (medicines.length < 10000 ||
              (masterMedicines.length > 0 && medicines.length < masterMedicines.length - 5)) && (
            <button
              type="button"
              disabled={isSyncingDefaults}
              onClick={() => handleSyncFullDefaultCatalog('ALL')}
              className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              title="Populate all default Tablets, Generics, Syrups, Cosmetics, Shampoos, Face Wash & Cold Drinks into your store"
            >
              <Database className="w-4 h-4 text-amber-600" />
              <span>
                {isSyncingDefaults
                  ? `Syncing ${(masterMedicines.length || 14300).toLocaleString('en-IN')}+...`
                  : `Sync Default Catalog (${(masterMedicines.length || 14300).toLocaleString('en-IN')}+)`}
              </span>
            </button>
          )}

          {/* 1-Click Import from Master Medicine Directory */}
          <button
            onClick={handleOpenImport}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Import standard Indian medicines without entering details manually"
          >
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Import from Directory</span>
          </button>

          {/* Super-Fast Add New Medicine / General Product */}
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Medicine / Product</span>
          </button>
        </div>
      </div>

      {/* FILTER & SUPER-SEARCH BAR WITH INSTANT SCAN LISTENER */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search or scan barcode (e.g. 8901030829145, Dolo, Augmentin, A1-04)... [/]"
            className="w-full pl-10 pr-24 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:ring-2 focus:ring-[#008F91] focus:outline-none transition-all"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[10px] bg-slate-200 text-slate-600 font-bold px-1.5 py-0.5 rounded font-mono">
              /
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#008F91]"
          >
            {categories.map(c => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          {/* Schedule Dropdown */}
          <select
            value={selectedSchedule}
            onChange={(e) => setSelectedSchedule(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#008F91]"
          >
            {schedules.map(s => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Schedules' : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* QUICK PRODUCT TYPE PILLS (Standard Tabs, Generic Tabs, Syrups, Cosmetics, Cold Drinks) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'All', label: `All Products (${medicines.length.toLocaleString('en-IN')})` },
            { id: 'Standard', label: 'Standard Tablets & Meds' },
            { id: 'Generic', label: 'Generic Tablets & Meds' },
            { id: 'Tablet', label: 'Tablets / Capsules' },
            { id: 'Syrup', label: 'Syrups & Liquids' },
            { id: 'Cosmetic', label: 'Cosmetics & Care' },
            { id: 'Beverage', label: 'Cold Drinks & ORS' }
          ].map(pill => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setProductTypeFilter(pill.id as any)}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                productTypeFilter === pill.id
                  ? 'bg-[#003F46] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-bold text-slate-500">
          Matches: {filteredMedicines.length.toLocaleString('en-IN')}
        </span>
      </div>

      {/* MEDICINES TABLE WITH ULTRA-FAST ACTIONS */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500 tracking-wider">
                <th className="py-3 px-2.5 w-8 text-center">
                  <input
                    type="checkbox"
                    aria-label="Select visible medicines for sticker printing"
                    checked={
                      paginatedMedicines.length > 0 &&
                      paginatedMedicines.every((m) => selectedStickerIds.has(m.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStickerIds((prev) => {
                          const next = new Set(prev);
                          paginatedMedicines.forEach((m) => next.add(m.id));
                          return next;
                        });
                      } else {
                        setSelectedStickerIds((prev) => {
                          const next = new Set(prev);
                          paginatedMedicines.forEach((m) => next.delete(m.id));
                          return next;
                        });
                      }
                    }}
                    className="accent-[#008F91] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">Medicine &amp; Generic</th>
                <th className="py-3 px-3">Manufacturer</th>
                <th className="py-3 px-3">Category / Salt</th>
                <th className="py-3 px-3">Rack</th>
                <th className="py-3 px-3">Schedule</th>
                <th className="py-3 px-3 text-right">MRP (₹)</th>
                <th className="py-3 px-3 text-right">Selling (₹)</th>
                <th className="py-3 px-3 text-center">Stock</th>
                <th className="py-3 px-4 text-center">Fast Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-[#008F91] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="font-semibold text-slate-600">Loading Store Inventory...</p>
                  </td>
                </tr>
              ) : filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <Pill className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600">No matching medicines found in store</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Scan a physical barcode gun or click "+ Add New Medicine" / "Import from Directory".
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedMedicines.map(med => {
                  const isHighlighted = highlightedMedId === med.id;
                  return (
                    <tr
                      key={med.id}
                      className={`transition-colors duration-300 ${
                        isHighlighted
                          ? 'bg-amber-100/70 border-l-4 border-l-[#008F91]'
                          : selectedStickerIds.has(med.id)
                          ? 'bg-teal-50/60'
                          : 'hover:bg-teal-50/30'
                      }`}
                    >
                      <td className="py-3 px-2.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Select ${med.name} for sticker print`}
                          checked={selectedStickerIds.has(med.id)}
                          onChange={(e) => {
                            setSelectedStickerIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(med.id);
                              else next.delete(med.id);
                              return next;
                            });
                          }}
                          className="accent-[#008F91] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{med.name}</span>
                          {med.barcode && (
                            <span
                              className="font-mono text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200"
                              title={`Barcode: ${med.barcode}`}
                            >
                              {med.barcode.slice(-6)}
                            </span>
                          )}
                        </div>
                        <div
                          className="text-[11px] text-slate-500 truncate max-w-[210px]"
                          title={med.genericName}
                        >
                          {med.genericName}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          HSN: {med.hsnCode} • GST: {med.gstRate}%
                        </div>
                      </td>

                      <td className="py-3 px-3 text-slate-600 font-medium truncate max-w-[140px]">
                        {med.manufacturer}
                      </td>

                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-medium">
                          {med.category}
                        </span>
                      </td>

                      {/* Rack Location (Click to Quick-Edit) */}
                      <td className="py-3 px-3">
                        <button
                          onClick={() => handleOpenQuickEdit(med)}
                          className="font-mono font-bold text-teal-800 bg-teal-50/70 hover:bg-teal-100 px-2 py-0.5 rounded border border-teal-200 cursor-pointer transition-colors"
                          title="Click to change Rack Location"
                        >
                          {med.rackNumber || 'A1-01'}
                        </button>
                      </td>

                      {/* Schedule Badge */}
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            med.prescriptionCategory === 'Schedule H1'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : med.prescriptionCategory === 'Schedule H'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : med.prescriptionCategory === 'Schedule X / Narcotic'
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {med.prescriptionCategory}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-semibold text-slate-600">
                        ₹{(med.mrp || 0).toFixed(2)}
                      </td>

                      {/* Selling Price (Click to Quick-Edit) */}
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleOpenQuickEdit(med)}
                          className="font-black text-teal-900 hover:text-[#008F91] hover:underline cursor-pointer"
                          title="Click to update selling price"
                        >
                          ₹{(med.sellingPrice || 0).toFixed(2)}
                        </button>
                      </td>

                      {/* Stock Level */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`font-black px-2.5 py-0.5 rounded-full text-xs ${
                            (med.currentStock || 0) <= (med.minStockLevel || 10)
                              ? 'bg-rose-50 text-rose-700 border border-rose-200 animate-pulse'
                              : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {med.currentStock ?? 0}
                        </span>
                      </td>

                      {/* Fast Actions: Quick Edit, Barcode Label, Full Edit, Delete */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {/* 1-Click Quick Update */}
                          <button
                            onClick={() => handleOpenQuickEdit(med)}
                            className="p-1.5 rounded-lg text-teal-700 hover:bg-teal-100 hover:text-teal-900 cursor-pointer font-bold flex items-center gap-1 text-[11px]"
                            title="Quick Update (Price, Rack, Barcode)"
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>Quick</span>
                          </button>

                          {/* Print Barcode Label */}
                          <button
                            onClick={() => handleOpenBarcodeLabel(med)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            title="Print Barcode Sticker (50x25mm)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {/* Full Edit */}
                          <button
                            onClick={() => handleOpenEdit(med)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#008F91] hover:bg-teal-50 cursor-pointer"
                            title="Full Edit Details"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => handleDelete(med.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Remove from Store"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={safePage}
          totalItems={filteredMedicines.length}
          pageSize={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="products"
        />
      </div>

      {/* ============================================================= */}
      {/* MODAL 1: REGISTER NEW MEDICINE / FULL EDIT WITH MASTER AUTO-FILL */}
      {/* ============================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-[#16B8B0] flex items-center justify-center border border-teal-500/30">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base">
                    {editingMedicine ? 'Edit Medicine Formulation' : 'Register New Medicine to Store'}
                  </h3>
                  <p className="text-[11px] text-teal-200">
                    Type brand or scan barcode — instant auto-fill from standard formulary!
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs overflow-y-auto">
              {/* 1-Click Product Type Quick Presets (Medicines, Cosmetics, Pads, Balm, Shampoo, Cold Drinks, General) */}
              {!editingMedicine && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">
                      ⚡ Quick Product Type (Select Medicine or General Item — Auto-fills Category, GST &amp; Unit):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRODUCT_QUICK_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyQuickProductPreset(preset)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                          activePresetId === preset.id
                            ? 'bg-[#008F91] text-white border-[#008F91] shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50'
                        }`}
                      >
                        <span>{preset.icon}</span>
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Row 1: Name (with Master Directory Typeahead) & Generic Composition / Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <label className="block font-bold text-slate-700 mb-1">
                    Medicine / Product Name <span className="text-rose-500">*</span>
                    <span className="text-[10px] text-teal-600 font-normal ml-1">
                      (Type 2+ letters for auto-fill)
                    </span>
                  </label>
                  <input
                    ref={brandInputRef}
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => handleNameInputChange(e.target.value)}
                    onKeyDown={handleNameKeyDown}
                    placeholder={
                      PRODUCT_QUICK_PRESETS.find((p) => p.id === activePresetId)?.placeholderName ||
                      'e.g. Dolo 650, Zandu Balm, Whisper, Shampoo, Cold Drink...'
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#008F91] focus:outline-none"
                  />

                  {/* Smart Auto-Complete Dropdown */}
                  {showSuggestions && nameSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-2xl border border-teal-300 z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                      <div className="px-3 py-1.5 bg-teal-50 text-[10px] font-bold text-teal-800 flex items-center justify-between">
                        <span>⚡ 1-Click Auto-Fill from Master Formulary</span>
                        <span className="text-slate-400 font-mono">Use ↑↓ & Enter</span>
                      </div>
                      {nameSuggestions.map((m, idx) => (
                        <div
                          key={m.id}
                          onMouseDown={() => applyMasterMedicineToForm(m)}
                          className={`p-2.5 cursor-pointer text-xs transition-colors flex items-center justify-between ${
                            activeSuggestionIndex === idx
                              ? 'bg-teal-100 text-teal-900 font-bold'
                              : 'hover:bg-teal-50/70 text-slate-800'
                          }`}
                        >
                          <div>
                            <div className="font-bold">{m.name}</div>
                            <div className="text-[10px] text-slate-500 truncate max-w-[240px]">
                              {m.genericName || m.composition}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              {m.manufacturer} • {m.category}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-bold text-teal-800">MRP ₹{m.standardMrp}</span>
                            <div className="text-[9px] text-emerald-600 font-bold">Auto-Fill All →</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Salt / Composition / Variant
                    <span className="text-[10px] text-slate-400 font-normal ml-1">(Optional for General/Cosmetics)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.genericName || ''}
                    onChange={(e) => setFormData({ ...formData, genericName: e.target.value })}
                    placeholder="e.g. Paracetamol 650mg / XL+ / 250ml / Herbal"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#008F91] focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Manufacturer/Brand, Category (All + Custom), Prescription Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Company / Brand</label>
                  <input
                    type="text"
                    value={formData.manufacturer || ''}
                    onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                    placeholder={
                      PRODUCT_QUICK_PRESETS.find((p) => p.id === activePresetId)?.placeholderBrand ||
                      'e.g. Cipla, Emami, P&G, HUL, Coca-Cola'
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700">Category</label>
                    <button
                      type="button"
                      onClick={() => setIsCustomCategory((v) => !v)}
                      className="text-[10px] font-bold text-[#008F91] hover:underline cursor-pointer"
                    >
                      {isCustomCategory ? 'Use List' : '+ Custom'}
                    </button>
                  </div>
                  {isCustomCategory ? (
                    <input
                      type="text"
                      value={formData.category || ''}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Enter custom category..."
                      className="w-full px-3 py-2 bg-white border border-teal-300 rounded-lg font-bold text-teal-900"
                    />
                  ) : (
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                    >
                      {categories.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Prescription Category</label>
                  <select
                    value={formData.prescriptionCategory}
                    onChange={(e) => setFormData({ ...formData, prescriptionCategory: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  >
                    <option value="OTC">OTC (Over the Counter)</option>
                    <option value="Schedule H">Schedule H (Doctor Rx)</option>
                    <option value="Schedule H1">Schedule H1 (Narcotic/Restricted)</option>
                    <option value="Schedule X / Narcotic">Schedule X (Strict Narcotic)</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Rack Location, HSN Code, GST Rate */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Rack Location</label>
                  <input
                    type="text"
                    value={formData.rackNumber || ''}
                    onChange={(e) => setFormData({ ...formData, rackNumber: e.target.value })}
                    placeholder="A1-04"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-teal-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">HSN Code</label>
                  <input
                    type="text"
                    value={formData.hsnCode || ''}
                    onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                    placeholder="30041010"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GST Rate (%)</label>
                  <select
                    value={formData.gstRate}
                    onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  >
                    <option value={12}>12% (Medicine / Balm)</option>
                    <option value={5}>5% (Life-saving / Nutrition)</option>
                    <option value={18}>18% (Cosmetic / Shampoo / Soap)</option>
                    <option value={28}>28% (Cold Drinks / Aerated)</option>
                    <option value={0}>0% (Sanitary Pads / Nil)</option>
                  </select>
                </div>
              </div>

              {/* Row 4: Pricing & Margin Auto-Calculation */}
              <div className="p-3.5 bg-teal-50/60 rounded-xl border border-teal-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-teal-900 text-xs">Pricing &amp; Margins</span>
                  {/* Margin Preset Chips */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyMarginPreset('10off')}
                      className="px-2 py-0.5 bg-white hover:bg-teal-100 text-teal-800 font-bold rounded-md border border-teal-300 text-[10px] cursor-pointer"
                    >
                      10% Off MRP
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMarginPreset('15off')}
                      className="px-2 py-0.5 bg-white hover:bg-teal-100 text-teal-800 font-bold rounded-md border border-teal-300 text-[10px] cursor-pointer"
                    >
                      15% Off MRP
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMarginPreset('20margin')}
                      className="px-2 py-0.5 bg-white hover:bg-teal-100 text-teal-800 font-bold rounded-md border border-teal-300 text-[10px] cursor-pointer"
                    >
                      20% Margin
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Purchase Price (₹)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.purchasePrice || 0}
                      onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">MRP (₹)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.mrp || 0}
                      onChange={(e) => {
                        const newMrp = Number(e.target.value);
                        setFormData({
                          ...formData,
                          mrp: newMrp,
                          purchasePrice: Math.round(newMrp * 0.75),
                          sellingPrice: Math.round(newMrp * 0.92)
                        });
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Selling Rate (₹)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.sellingPrice || 0}
                      onChange={(e) => setFormData({ ...formData, sellingPrice: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-white border border-teal-300 rounded-lg font-bold text-teal-900"
                    />
                  </div>
                </div>
              </div>

              {/* Row 5: Barcode Input with Auto-Generate and Camera Scan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700">Barcode (EAN / UPC)</label>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, barcode: generateEan13Barcode() })}
                      className="text-[10px] text-[#008F91] hover:underline font-bold cursor-pointer"
                      title="Generate official Indian 13-digit EAN barcode"
                    >
                      ⚡ Auto EAN-13
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      ref={barcodeInputRef}
                      data-barcode-input="true"
                      type="text"
                      value={formData.barcode || ''}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      placeholder="Scan 1D/2D or 8901030829145"
                      className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCameraTarget('modal');
                        setIsCameraScannerOpen(true);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#008F91] cursor-pointer"
                      title="Scan with camera"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Packaging Unit</label>
                  <input
                    type="text"
                    value={formData.unit || ''}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="e.g. Bottle, Pack, Tube, Strip of 10"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {COMMON_PACKAGING_UNITS.slice(0, 6).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setFormData({ ...formData, unit: u })}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                          formData.unit === u
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-teal-50'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Reorder Level</label>
                  <input
                    type="number"
                    value={formData.minStockLevel || 0}
                    onChange={(e) => setFormData({ ...formData, minStockLevel: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                  />
                </div>
              </div>

              {/* Row 6: Initial Opening Stock Inwarding (Optional for New Medicines) */}
              {!editingMedicine && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={formData.addOpeningStock}
                      onChange={(e) => setFormData({ ...formData, addOpeningStock: e.target.checked })}
                      className="w-4 h-4 rounded text-[#008F91] focus:ring-[#008F91]"
                    />
                    <span>⚡ Immediately Inward Opening Stock Batch into Live Store Inventory</span>
                  </label>

                  {formData.addOpeningStock && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">Opening Quantity</label>
                        <input
                          type="number"
                          value={formData.openingQty || 50}
                          onChange={(e) => setFormData({ ...formData, openingQty: Number(e.target.value) })}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-teal-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">Batch Number</label>
                        <input
                          type="text"
                          value={formData.batchNumber || ''}
                          onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                          placeholder="BAT26B01"
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">Expiry Date</label>
                        <input
                          type="date"
                          value={formData.expiryDate || '2028-12-31'}
                          onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                <span
                  className={`text-[11px] font-bold font-mono flex items-center gap-1.5 ${
                    scannerConn.connected ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      scannerConn.connected ? 'bg-emerald-500' : 'bg-rose-600'
                    }`}
                  />
                  <span>
                    {scannerConn.connected
                      ? `2D & 1D Scanner Connected (${scannerConn.devices[0]?.kind || 'READY'})`
                      : 'No Scanner Connected (Plug USB / Bluetooth Gun)'}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{editingMedicine ? 'Update Medicine' : 'Save to Store Master'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 2: 1-CLICK QUICK EDIT DRAWER */}
      {/* ============================================================= */}
      {quickEditMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                <h3 className="font-bold text-sm">Quick Update: {quickEditMed.name}</h3>
              </div>
              <button
                onClick={() => setQuickEditMed(null)}
                className="p-1 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <p className="font-bold text-slate-800">{quickEditMed.name}</p>
                <p className="text-[11px] text-slate-500">{quickEditMed.genericName}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Stock: <span className="font-bold text-teal-800">{quickEditMed.currentStock || 0} units</span> •
                  Manufacturer: {quickEditMed.manufacturer}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Selling Rate (₹)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={quickEditSellingPrice}
                    onChange={(e) => setQuickEditSellingPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-teal-50 border border-teal-300 rounded-lg font-black text-teal-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={quickEditMrp}
                    onChange={(e) => setQuickEditMrp(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Rack Location</label>
                  <input
                    type="text"
                    value={quickEditRack}
                    onChange={(e) => setQuickEditRack(e.target.value)}
                    placeholder="A1-04"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-teal-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Reorder Level</label>
                  <input
                    type="number"
                    value={quickEditMinStock}
                    onChange={(e) => setQuickEditMinStock(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Barcode (EAN / UPC)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={quickEditBarcode}
                    onChange={(e) => setQuickEditBarcode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => setQuickEditBarcode(generateEan13Barcode())}
                    className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg shrink-0 text-[10px]"
                    title="Generate EAN-13"
                  >
                    ⚡ EAN
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuickEditMed(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={quickEditLoading}
                  onClick={handleSaveQuickEdit}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{quickEditLoading ? 'Saving...' : 'Update Instantly'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 3: ADVANCED BARCODE & 2D STICKER PRINT STUDIO */}
      {/* ============================================================= */}
      <BarcodeLabelPrintStudioModal
        isOpen={Boolean(barcodeLabelMed) || isBulkLabelStudioOpen}
        onClose={() => {
          setBarcodeLabelMed(null);
          setIsBulkLabelStudioOpen(false);
        }}
        storeName={storeProfile.storeName || 'SAI SAMARTH MEDICAL'}
        initialItems={
          barcodeLabelMed
            ? [
                {
                  id: barcodeLabelMed.id,
                  name: barcodeLabelMed.name,
                  genericName: barcodeLabelMed.composition || barcodeLabelMed.genericName,
                  barcode: barcodeLabelMed.barcode || '8901030829145',
                  batchNumber: labelBatchNo,
                  expiryDate: labelExpDate,
                  mrp: Number(barcodeLabelMed.mrp || 0),
                  sellingPrice: barcodeLabelMed.sellingPrice,
                  rackNumber: barcodeLabelMed.rackNumber,
                  stockQty: barcodeLabelMed.currentStock,
                  copies: labelCopies || 1
                }
              ]
            : (selectedStickerIds.size > 0
                ? medicines.filter((m) => selectedStickerIds.has(m.id))
                : filteredMedicines.slice(0, 1)
              ).map((m) => ({
                id: m.id,
                name: m.name,
                genericName: m.composition || m.genericName,
                barcode: m.barcode || '8901030829145',
                batchNumber: `${(m.brand || m.name).replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}26B10`,
                expiryDate: '12/28',
                mrp: Number(m.mrp || 0),
                sellingPrice: m.sellingPrice,
                rackNumber: m.rackNumber,
                stockQty: m.currentStock,
                copies: 1
              }))
        }
        catalogItems={medicines.map((m) => ({
          id: m.id,
          name: m.name,
          genericName: m.composition || m.genericName,
          barcode: m.barcode,
          batchNumber: `${(m.brand || m.name).replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}26B10`,
          expiryDate: '12/28',
          mrp: Number(m.mrp || 0),
          sellingPrice: m.sellingPrice,
          rackNumber: m.rackNumber,
          stockQty: m.currentStock
        }))}
      />

      {/* ============================================================= */}
      {/* MODAL 4: OPTICAL CAMERA SCANNER MODAL */}
      {/* ============================================================= */}
      <CameraBarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={(code) => {
          setIsCameraScannerOpen(false);
          processBarcodeScan(code);
        }}
      />

      {/* ============================================================= */}
      {/* MODAL 5: ENTERPRISE MASTER PRODUCT DIRECTORY STUDIO (13,600+) */}
      {/* ============================================================= */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full border border-slate-200 overflow-hidden flex flex-col h-[90dvh]">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-[#16B8B0] flex items-center justify-center border border-teal-500/30 shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base">Global Master Product Directory</h3>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-200 border border-teal-400/30">
                      {masterMedicines.length.toLocaleString('en-IN')}+ Verified Products
                    </span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                      In Store: {medicines.length.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[11px] text-teal-200 truncate">
                    Standard &amp; Generic Tablets, Syrups, Cosmetics, Cold Drinks &amp; FMCG — Multi-Select or Sync All in 1-Click
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isSyncingDefaults}
                  onClick={() => handleSyncFullDefaultCatalog('ALL')}
                  className="px-3.5 py-2 bg-[#FF8A00] hover:bg-[#e57c00] text-white text-xs font-extrabold rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {isSyncingDefaults
                      ? 'Syncing All...'
                      : medicines.length >= masterMedicines.length
                      ? 'Verify / Sync Missing'
                      : `Sync All ${(masterMedicines.length - medicines.length).toLocaleString('en-IN')}+ into Store`}
                  </span>
                </button>
                <button
                  onClick={() => setIsImportModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter & Bulk Control Bar */}
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
              {(importSuccessMsg || importErrorMsg) && (
                <div
                  className={`p-2.5 rounded-xl text-xs flex items-center justify-between gap-2 border ${
                    importErrorMsg
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {importErrorMsg ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    ) : (
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span>{importErrorMsg || importSuccessMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImportSuccessMsg(null);
                      setImportErrorMsg(null);
                    }}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={masterSearch}
                    onChange={(e) => setMasterSearch(e.target.value)}
                    placeholder={`Search ${masterMedicines.length.toLocaleString('en-IN')}+ products by Name, Company (Cipla/Sun/Jan Aushadhi), Generic Salt, HSN or Barcode...`}
                    className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:border-[#008F91] focus:outline-none"
                  />
                  {masterSearch && (
                    <button
                      type="button"
                      onClick={() => setMasterSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={masterCategoryFilter}
                  onChange={(e) => setMasterCategoryFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:border-[#008F91] focus:outline-none"
                >
                  {masterCategories.map(cat => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>

                <select
                  value={masterScheduleFilter}
                  onChange={(e) => setMasterScheduleFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:border-[#008F91] focus:outline-none"
                >
                  {schedules.map(sch => (
                    <option key={sch} value={sch}>
                      {sch === 'All' ? 'All Schedules' : sch}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRODUCT_SEGMENT_PILLS.map(pill => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setMasterTypeFilter(pill.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        masterTypeFilter === pill.id
                          ? 'bg-[#003F46] text-white shadow-2xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setMasterOnlyMissing(prev => !prev)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      masterOnlyMissing
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    {masterOnlyMissing ? '✓ Missing from Store Only' : 'Filter: Not in Store'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const visibleMissing = paginatedMasterModalList.filter(
                        m => !inStoreNameSet.has(m.name.trim().toLowerCase())
                      );
                      setSelectedMasterBulkIds(prev => {
                        const next = new Set(prev);
                        visibleMissing.forEach(m => next.add(m.id));
                        return next;
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    Select Visible ({paginatedMasterModalList.length})
                  </button>
                  {selectedMasterBulkIds.size > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedMasterBulkIds(new Set())}
                        className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        Clear ({selectedMasterBulkIds.size})
                      </button>
                      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-0.5">
                        <span className="text-[10px] font-bold text-slate-500">Qty:</span>
                        <input
                          type="number"
                          min={1}
                          value={bulkOpeningQty}
                          onChange={(e) => setBulkOpeningQty(Math.max(1, Number(e.target.value) || 50))}
                          className="w-12 text-[11px] font-bold text-slate-900 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={importLoading}
                        onClick={handleBulkImportMasterSelected}
                        className="px-3 py-1 rounded-lg bg-[#008F91] hover:bg-[#007A7C] text-white text-[11px] font-extrabold shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{importLoading ? 'Importing...' : `Bulk Import (${selectedMasterBulkIds.size})`}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Body: Scrollable Cards Grid */}
            <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4">
              {paginatedMasterModalList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-2">
                  <Pill className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="font-bold text-sm text-slate-700">No matching products in directory filter</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSearch('');
                      setMasterTypeFilter('All');
                      setMasterCategoryFilter('All');
                      setMasterScheduleFilter('All');
                      setMasterOnlyMissing(false);
                    }}
                    className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Reset Directory Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {paginatedMasterModalList.map(med => {
                    const alreadyInStore = inStoreNameSet.has(med.name.trim().toLowerCase());
                    const isBulkChecked = selectedMasterBulkIds.has(med.id);
                    const badge = getProductSegmentBadge(med);
                    const estPtr = Math.round(med.standardMrp * 0.74 * 100) / 100;

                    return (
                      <div
                        key={med.id}
                        onClick={() => handleSelectMaster(med)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer text-xs flex flex-col justify-between ${
                          selectedMaster?.id === med.id
                            ? 'border-[#008F91] bg-teal-50/70 ring-1 ring-[#008F91] shadow-xs'
                            : isBulkChecked
                            ? 'border-teal-400 bg-teal-50/35'
                            : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isBulkChecked}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  setSelectedMasterBulkIds(prev => {
                                    const next = new Set(prev);
                                    if (e.target.checked) next.add(med.id);
                                    else next.delete(med.id);
                                    return next;
                                  });
                                }}
                                aria-label={`Select ${med.name} for bulk import`}
                                className="mt-0.5 accent-[#008F91] cursor-pointer shrink-0"
                              />
                              <p className="font-bold text-slate-900 leading-snug line-clamp-2">{med.name}</p>
                            </div>
                            <span className="text-[10px] font-black text-teal-900 bg-teal-100/80 px-2 py-0.5 rounded-md shrink-0">
                              ₹{med.standardMrp.toFixed(2)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {med.prescriptionCategory}
                            </span>
                            {alreadyInStore && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                ✓ In Store
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500 truncate" title={med.genericName}>
                            {med.genericName}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {med.manufacturer} • {med.standardPackaging || med.dosageForm}
                          </p>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px]">
                          <span className="text-slate-500 font-mono">
                            HSN {med.hsnCode} • {med.gstRate}% GST • PTR ~₹{estPtr.toFixed(0)}
                          </span>
                          <span className="font-bold text-[#008F91] shrink-0">
                            {selectedMaster?.id === med.id ? '✓ Inspecting' : alreadyInStore ? 'View Rate' : '+ Import'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Selected Medicine Single-Item Import Configuration Strip */}
              {selectedMaster && (
                <div className="p-4 bg-teal-50/90 border-2 border-[#008F91] rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-teal-200">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                        Custom Rate &amp; Opening Batch Import
                      </span>
                      <h4 className="font-black text-sm text-[#003F46]">{selectedMaster.name}</h4>
                      <p className="text-xs text-slate-600">
                        {selectedMaster.composition} • {selectedMaster.manufacturer}
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 bg-[#008F91] text-white rounded-lg">
                      Std MRP: ₹{selectedMaster.standardMrp.toFixed(2)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Your Purchase Price (₹)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={importPurchaseRate}
                        onChange={(e) => setImportPurchaseRate(Number(e.target.value))}
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Your Selling Price (₹)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={importSellingRate}
                        onChange={(e) => setImportSellingRate(Number(e.target.value))}
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-bold text-teal-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Store Rack Number</label>
                      <input
                        type="text"
                        value={importRack}
                        onChange={(e) => setImportRack(e.target.value)}
                        placeholder="Rack A-1"
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Opening Stock Qty</label>
                      <input
                        type="number"
                        value={importQty}
                        onChange={(e) => setImportQty(Number(e.target.value))}
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Opening Batch Number</label>
                      <input
                        type="text"
                        value={importBatchNumber}
                        onChange={(e) => setImportBatchNumber(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Batch Expiry Date</label>
                      <input
                        type="date"
                        value={importExpiryDate}
                        onChange={(e) => setImportExpiryDate(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-teal-300 rounded-lg font-semibold"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMaster(null)}
                      className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 cursor-pointer"
                    >
                      Deselect
                    </button>
                    <button
                      type="button"
                      disabled={importLoading}
                      onClick={handleExecuteImport}
                      className="px-6 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{importLoading ? 'Importing...' : `Add ${selectedMaster.name} to My Store`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Pagination + Footer */}
            <TablePaginationFooter
              currentPage={safeMasterPage}
              totalItems={filteredMasterModalList.length}
              pageSize={MASTER_MODAL_PAGE_SIZE}
              onPageChange={setMasterPage}
              itemLabel="directory products"
            />
            <div className="px-5 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-500 font-medium">
                CODESSEVEN Central Formulary • Standard Branded, Generic IP, Syrups, Cosmetics &amp; Cold Drinks
              </span>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Close Directory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
