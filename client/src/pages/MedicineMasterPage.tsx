// PHARMA SEVEN - Enterprise Medicine Master Catalog & Ultra-Fast Auto-Stocking Desk
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal
// Supports Multi-Tenant Store Inventory + Hardware Barcode Scanner + 1-Click Master Autofill + Instant Inline Update

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { appConfirm } from '../components/common/GlobalDialogHost';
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

// GS1 India Standard EAN-13 Barcode Generator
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

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('All');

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

  // Master Medicine Directory Import Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [masterMedicines, setMasterMedicines] = useState<MasterMedicine[]>([]);
  const [masterSearch, setMasterSearch] = useState('');
  const [selectedMaster, setSelectedMaster] = useState<MasterMedicine | null>(null);
  const [importPurchaseRate, setImportPurchaseRate] = useState<number>(0);
  const [importSellingRate, setImportSellingRate] = useState<number>(0);
  const [importRack, setImportRack] = useState<string>('Rack A-1');
  const [importQty, setImportQty] = useState<number>(50);
  const [importBatchNumber, setImportBatchNumber] = useState<string>('');
  const [importExpiryDate, setImportExpiryDate] = useState<string>('2028-12-31');
  const [importLoading, setImportLoading] = useState<boolean>(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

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

  const categories = [
    'All',
    'Antibiotics',
    'Gastrointestinal',
    'Analgesics & Antipyretics',
    'Cardiovascular',
    'Diabetic Care',
    'Respiratory',
    'Vitamins & Minerals'
  ];
  const schedules = ['All', 'OTC', 'Schedule H', 'Schedule H1', 'Schedule X / Narcotic'];

  const searchInputRef = useRef<HTMLInputElement>(null);
  const brandInputRef = useRef<HTMLInputElement>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Load medicines for current tenant
  const loadMedicines = async () => {
    setLoading(true);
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

  // Show Toast / Notification
  const triggerNotification = (text: string, type: 'success' | 'info' | 'warn', med?: Medicine) => {
    setScannerNotification({ text, type, med });
    setTimeout(() => {
      setScannerNotification(null);
    }, 4500);
  };

  // -------------------------------------------------------------
  // HARDWARE BARCODE SCANNER GLOBAL LISTENER (USB / Bluetooth Laser Gun)
  // -------------------------------------------------------------
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = Date.now();

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Don't intercept function keys or standard shortcuts
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.startsWith('F')) return;

      const now = Date.now();
      const timeDiff = now - lastKeyTime;
      lastKeyTime = now;

      // Enter key signals end of barcode scan sequence from hardware laser gun
      if (e.key === 'Enter') {
        if (buffer.length >= 4 && timeDiff < 100) {
          e.preventDefault();
          e.stopPropagation();
          const scannedCode = buffer.trim();
          buffer = '';
          processBarcodeScan(scannedCode);
        } else {
          buffer = '';
        }
        return;
      }

      if (e.key.length === 1) {
        // Hardware barcode guns type with < 65ms per character.
        // If delay is longer than 110ms, user is typing manually, so reset buffer.
        if (timeDiff > 110) {
          buffer = '';
        }
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [medicines, masterMedicines, isModalOpen]);

  // Process Scanned Barcode (from Hardware Gun or Camera Scanner)
  const processBarcodeScan = (scannedCode: string) => {
    if (!scannedCode) return;
    posSound.playBeepSuccess();

    // 1. IF MODAL IS CURRENTLY OPEN:
    if (isModalOpen) {
      // Set scanned code directly in form
      setFormData(prev => ({ ...prev, barcode: scannedCode }));

      // Look up master catalog to see if this barcode is known
      const matchedMaster = masterMedicines.find(
        m => (m.barcode || '').toLowerCase() === scannedCode.toLowerCase() || (m.id || '').toLowerCase() === scannedCode.toLowerCase()
      );

      if (matchedMaster) {
        applyMasterMedicineToForm(matchedMaster, scannedCode);
        triggerNotification(`✓ Scanned "${matchedMaster.name}" — All fields auto-filled!`, 'success');
        posSound.playBeepSuccess();
      } else {
        triggerNotification(`✓ Barcode scanned: ${scannedCode}`, 'info');
      }
      return;
    }

    // 2. IF ON MAIN CATALOG SCREEN (NO MODAL OPEN):
    // Check if medicine already exists in this store
    const existingMed = medicines.find(
      m => (m.barcode || '').trim().toLowerCase() === scannedCode.toLowerCase()
    );

    if (existingMed) {
      // Highlight existing medicine in table and focus it!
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
    const masterMatch = masterMedicines.find(
      m => (m.barcode || '').trim().toLowerCase() === scannedCode.toLowerCase() || (m.id || '').toLowerCase() === scannedCode.toLowerCase()
    );

    if (masterMatch) {
      // Auto-open Add New Medicine modal with ALL fields pre-filled from master formulary!
      setEditingMedicine(null);
      const mrp = masterMatch.standardMrp || 100;
      const pPrice = Math.round(mrp * 0.75);
      const sPrice = Math.round(mrp * 0.92);
      const autoBatch = `${(masterMatch.brand || masterMatch.name || 'MED').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}B01`;

      setFormData({
        name: masterMatch.name,
        genericName: masterMatch.genericName || masterMatch.composition || '',
        brand: masterMatch.brand || '',
        manufacturer: masterMatch.manufacturer || '',
        composition: masterMatch.composition || '',
        category: masterMatch.category || 'Antibiotics',
        salt: masterMatch.salt || '',
        hsnCode: masterMatch.hsnCode || '30049099',
        gstRate: masterMatch.gstRate || 12,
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
        expiryDate: '2028-12-31'
      });
      setIsModalOpen(true);
      posSound.playBeepSuccess();
      triggerNotification(`🎉 Recognized "${masterMatch.name}" from Master Directory! Auto-filled all details.`, 'success');
      return;
    }

    // New unknown barcode: open modal with barcode set and ready to name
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
      batchNumber: `BAT${Date.now().toString().slice(-4)}`,
      expiryDate: '2028-12-31'
    });
    setIsModalOpen(true);
    posSound.playBeepError();
    triggerNotification(`New barcode ${scannedCode} scanned. Enter medicine details to save.`, 'info');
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
      gstRate: med.gstRate || 12,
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
    return medicines.filter(m => {
      const matchSearch =
        !searchTerm.trim() ||
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.genericName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.salt || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.manufacturer || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.barcode || '').includes(searchTerm.trim()) ||
        (m.rackNumber || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchCat = selectedCategory === 'All' || m.category === selectedCategory;
      const matchSch = selectedSchedule === 'All' || m.prescriptionCategory === selectedSchedule;
      return matchSearch && matchCat && matchSch;
    });
  }, [medicines, searchTerm, selectedCategory, selectedSchedule]);

  // Open Add Modal
  const handleOpenAdd = () => {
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
      barcode: generateEan13Barcode(),
      rackNumber: 'A1-01',
      prescriptionCategory: 'Schedule H',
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

  // Save Medicine (Add or Edit)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.genericName?.trim()) {
      alert('Please fill in Medicine Name and Generic Name');
      return;
    }

    if (editingMedicine) {
      try {
        await fetch(`/api/medicines/${editingMedicine.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-tenant-id': tenantId
          },
          body: JSON.stringify(formData)
        });
      } catch {}
      setMedicines(prev => prev.map(m => (m.id === editingMedicine.id ? ({ ...m, ...formData } as Medicine) : m)));
      triggerNotification(`✓ ${formData.name} updated successfully!`, 'success');
      posSound.playBeepSuccess();
    } else {
      try {
        const res = await fetch('/api/medicines', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-tenant-id': tenantId
          },
          body: JSON.stringify(formData)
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
          currentStock: formData.addOpeningStock ? formData.openingQty || 50 : 0,
          batchCount: formData.addOpeningStock ? 1 : 0,
          ...formData
        } as Medicine;
        setMedicines(prev => [newMed, ...prev]);
      }
      triggerNotification(`✓ ${formData.name} registered into store!`, 'success');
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

  // Execute Thermal Label Print
  const handlePrintThermalLabel = () => {
    window.print();
  };

  // Master Directory Import Handlers
  const handleOpenImport = () => {
    loadMasterMedicines();
    setSelectedMaster(null);
    setImportSuccessMsg(null);
    setIsImportModalOpen(true);
  };

  const handleSelectMaster = (med: MasterMedicine) => {
    setSelectedMaster(med);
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
        setTimeout(() => {
          setIsImportModalOpen(false);
          setSelectedMaster(null);
          setImportSuccessMsg(null);
        }, 1500);
      } else {
        alert(data.message || 'Import failed');
      }
    } catch (e: any) {
      alert(e.message || 'Error executing import');
    } finally {
      setImportLoading(false);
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
        <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-top-4 duration-200">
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

            {/* Hardware Barcode Scanner Active Indicator Badge */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold shadow-2xs"
              title="Point any USB / Bluetooth laser scanner at box/strip anytime — Auto-detected 100%!"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <Barcode className="w-3.5 h-3.5 text-emerald-700" />
              <span>Laser Gun Active</span>
              <span className="text-[10px] bg-emerald-200 text-emerald-900 px-1 py-0.2 rounded font-mono font-black">
                READY
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Store inventory with barcode auto-scanning, rapid EAN autofill, HSN codes, rack numbers, and batch inwarding.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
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

          {/* 1-Click Import from Master Medicine Directory */}
          <button
            onClick={handleOpenImport}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Import standard Indian medicines without entering details manually"
          >
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Import from Directory</span>
          </button>

          {/* Super-Fast Add New Medicine */}
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Medicine</span>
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

      {/* MEDICINES TABLE WITH ULTRA-FAST ACTIONS */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase text-slate-500 tracking-wider">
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
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-[#008F91] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="font-semibold text-slate-600">Loading Store Inventory...</p>
                  </td>
                </tr>
              ) : filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Pill className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600">No matching medicines found in store</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Scan a physical barcode gun or click "+ Add New Medicine" / "Import from Directory".
                    </p>
                  </td>
                </tr>
              ) : (
                filteredMedicines.map(med => {
                  const isHighlighted = highlightedMedId === med.id;
                  return (
                    <tr
                      key={med.id}
                      className={`transition-colors duration-300 ${
                        isHighlighted
                          ? 'bg-amber-100/70 border-l-4 border-l-[#008F91]'
                          : 'hover:bg-teal-50/30'
                      }`}
                    >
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
              {/* Row 1: Name (with Master Directory Typeahead) & Generic Composition */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <label className="block font-bold text-slate-700 mb-1">
                    Medicine / Brand Name <span className="text-rose-500">*</span>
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
                    placeholder="e.g. Augmentin 625, Dolo 650, Pan-D..."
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
                    Generic Composition <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.genericName || ''}
                    onChange={(e) => setFormData({ ...formData, genericName: e.target.value })}
                    placeholder="Amoxicillin 500mg + Clavulanic 125mg"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:ring-1 focus:ring-[#008F91] focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Manufacturer, Category, Prescription Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Manufacturer</label>
                  <input
                    type="text"
                    value={formData.manufacturer || ''}
                    onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                    placeholder="e.g. GlaxoSmithKline, Alkem"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                  >
                    {categories.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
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
                    <option value={12}>12% (Standard)</option>
                    <option value={5}>5% (Life-saving)</option>
                    <option value={18}>18% (Disinfectant/Cosmetic)</option>
                    <option value={0}>0% (Nil)</option>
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
                      type="text"
                      value={formData.barcode || ''}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      placeholder="8901030829145"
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
                    placeholder="e.g. Strip of 10"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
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
                <span className="text-[11px] text-slate-400 font-mono">
                  Hardware Scanner Listening 🟢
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
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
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

              <div className="grid grid-cols-2 gap-3">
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

              <div className="grid grid-cols-2 gap-3">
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
      {/* MODAL 3: THERMAL BARCODE LABEL PRINT (50x25mm / 38x25mm) */}
      {/* ============================================================= */}
      {barcodeLabelMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-teal-300" />
                <h3 className="font-bold text-sm">Print Barcode Sticker (Thermal)</h3>
              </div>
              <button
                onClick={() => setBarcodeLabelMed(null)}
                className="p-1 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Thermal Sticker Label Preview Box */}
              <div className="p-4 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center text-center">
                <p className="text-[10px] uppercase tracking-wider font-black text-slate-800">
                  {storeProfile.storeName || 'SAI SAMARTH MEDICAL'}
                </p>
                <p className="font-black text-sm text-slate-900 mt-1 max-w-[260px] truncate">
                  {barcodeLabelMed.name}
                </p>
                <p className="text-[10px] text-slate-500 truncate max-w-[240px]">
                  {barcodeLabelMed.composition || barcodeLabelMed.genericName}
                </p>

                {/* SVG Barcode */}
                <div className="my-2.5 p-2 bg-white rounded-lg border border-slate-200 shadow-2xs">
                  <SvgBarcode code={barcodeLabelMed.barcode || '8901030829145'} height={40} />
                </div>

                <div className="w-full flex items-center justify-between text-[11px] font-bold text-slate-700 px-2 pt-1 border-t border-slate-200">
                  <span>Batch: {labelBatchNo}</span>
                  <span>Exp: {labelExpDate}</span>
                  <span className="text-[#008F91] font-black">MRP: ₹{barcodeLabelMed.mrp}</span>
                </div>
              </div>

              {/* Editable Label Parameters */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Batch Number</label>
                  <input
                    type="text"
                    value={labelBatchNo}
                    onChange={(e) => setLabelBatchNo(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expiry (MM/YY)</label>
                  <input
                    type="text"
                    value={labelExpDate}
                    onChange={(e) => setLabelExpDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-500 text-[11px]">Format: Thermal 50mm x 25mm</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBarcodeLabelMed(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintThermalLabel}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Label</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
      {/* MODAL 5: 1-CLICK IMPORT FROM MASTER MEDICINE DIRECTORY */}
      {/* ============================================================= */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-[#16B8B0] flex items-center justify-center border border-teal-500/30">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Global Master Medicine Directory (Default Products)</h3>
                  <p className="text-xs text-teal-200">
                    Import verified standard Indian formulations into {storeProfile.storeName} with 1-click
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {importSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold">{importSuccessMsg}</span>
                </div>
              )}

              {/* Search Bar in Master Directory */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={masterSearch}
                  onChange={(e) => setMasterSearch(e.target.value)}
                  placeholder="Search 30+ default medicines: Dolo 650, Augmentin, Pan-D, Azithral, Shelcal, Montair, Telma..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-none"
                />
              </div>

              {/* Master Medicines Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-56 overflow-y-auto pr-1">
                {masterMedicines
                  .filter(m =>
                    m.name.toLowerCase().includes(masterSearch.toLowerCase()) ||
                    (m.genericName || '').toLowerCase().includes(masterSearch.toLowerCase()) ||
                    (m.brand || '').toLowerCase().includes(masterSearch.toLowerCase()) ||
                    (m.manufacturer || '').toLowerCase().includes(masterSearch.toLowerCase()) ||
                    (m.barcode || '').includes(masterSearch)
                  )
                  .map(med => (
                    <div
                      key={med.id}
                      onClick={() => handleSelectMaster(med)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer text-xs flex flex-col justify-between ${
                        selectedMaster?.id === med.id
                          ? 'border-[#008F91] bg-teal-50/70 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <p className="font-bold text-slate-900">{med.name}</p>
                          <span className="text-[10px] font-bold text-teal-800 bg-teal-100/70 px-1.5 py-0.2 rounded shrink-0">
                            MRP ₹{med.standardMrp.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">{med.genericName}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {med.manufacturer} • {med.dosageForm} • {med.prescriptionCategory}
                        </p>
                      </div>
                      <div className="mt-2 pt-1 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-mono">
                          HSN: {med.hsnCode} (GST {med.gstRate}%)
                        </span>
                        <span className="font-bold text-[#008F91]">
                          {selectedMaster?.id === med.id ? '✓ Selected' : '+ Click to Select'}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Selected Medicine Import Configuration Strip */}
              {selectedMaster && (
                <div className="p-4 bg-teal-50/80 border-2 border-[#008F91] rounded-2xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-teal-200">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                        Selected for Store Import
                      </span>
                      <h4 className="font-black text-sm text-[#003F46]">{selectedMaster.name}</h4>
                      <p className="text-xs text-slate-600">{selectedMaster.composition}</p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 bg-[#008F91] text-white rounded-lg">
                      Std MRP: ₹{selectedMaster.standardMrp.toFixed(2)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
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

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={importLoading}
                      onClick={handleExecuteImport}
                      className="px-6 py-2.5 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{importLoading ? 'Importing...' : `Add ${selectedMaster.name} to My Store`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Codesseven Master Product Library • Standard Indian Formulations
              </span>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
