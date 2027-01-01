// PHARMA SEVEN - High-Speed POS Billing Terminal & Smart Customer Recognition
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal, #FF8A00 Orange Accent

import React, { useState, useEffect, useRef } from 'react';
import { appConfirm } from '../components/common/GlobalDialogHost';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { useLicense } from '../context/LicenseContext';
import { useTrustedClock, getTrustedDate, getTrustedIsoString, getTrustedNowMs, formatTrustedTime } from '../utils/trustedClock';
import {
  Search,
  Barcode,
  Plus,
  Minus,
  Trash2,
  Pause,
  Play,
  Printer,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  CreditCard,
  QrCode,
  User,
  Users,
  UserPlus,
  Stethoscope,
  ShieldAlert,
  Percent,
  RefreshCw,
  FileText,
  Phone,
  Mail,
  MapPin,
  Clock,
  Sparkles,
  ArrowRight,
  Share2,
  Edit3,
  X,
  RotateCcw,
  Check,
  Gift,
  Volume2,
  VolumeX,
  Camera,
  Zap,
  TrendingUp,
  Tag,
  Sliders
} from 'lucide-react';
import type { CartItem, Invoice, Customer, Doctor } from '../types';
import { useBranch } from '../context/BranchContext';
import { useSync } from '../context/SyncContext';
import { useAuth } from '../context/AuthContext';
import { posSound } from '../utils/audioAlerts';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  autoConnectAllScanners,
  type ParsedBarcodePayload
} from '../utils/barcodeScanner';
import { CameraBarcodeScannerModal } from '../components/CameraBarcodeScannerModal';
import { BarcodeScannerSetupModal, type ScannerConfig, DEFAULT_SCANNER_CONFIG } from '../components/BarcodeScannerSetupModal';
import { BarcodeLabelPrintStudioModal } from '../components/modals/BarcodeLabelPrintStudioModal';
import { ScannerStatusBadge } from '../components/common/ScannerStatusBadge';
import { matchesShortcut, useDesktopShortcutMap } from '../utils/desktopShortcuts';
import { GenericSubstituteModal } from '../components/GenericSubstituteModal';
import { UpiQrCode } from '../components/common/UpiQrCode';
import { CustomerUpiQrModal } from '../components/modals/CustomerUpiQrModal';

interface POSBillingPageProps {
  onBillCompleted: (invoice: Invoice) => void;
  onOpenReceipt: (invoice: Invoice) => void;
  onOpenA4: (invoice: Invoice) => void;
}

export const POSBillingPage: React.FC<POSBillingPageProps> = ({
  onBillCompleted,
  onOpenReceipt,
  onOpenA4
}) => {
  const { currentBranch } = useBranch();
  const {
    isOnline,
    isSyncing,
    isDesktopElectron,
    pendingRecords,
    graceTimeRemainingFormatted,
    isGraceExpired,
    maxOfflineHours,
    snapshotTimeUtc,
    refreshEmergencyState,
    enqueueOfflineTransaction,
    triggerManualSync
  } = useSync();
  const { storeProfile } = useAuth();
  const { canOperateBilling, licenseStatus } = useLicense();
  const shortcutMap = useDesktopShortcutMap();

  // Search & Medicine catalog
  const [searchQuery, setSearchQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);

  // Customer Mode & Search
  const [customerMode, setCustomerMode] = useState<'walkin' | 'registered'>('walkin');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [customerSearchResults, setCustomerSearchResults] = useState<Customer[]>([]);
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [isSearchingCustomers, setIsSearchingCustomers] = useState(false);
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Customer form inputs (for walk-in or editing)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Family Member / Collected By State
  const [collectedByRelation, setCollectedByRelation] = useState<string>('Self');
  const [collectedByName, setCollectedByName] = useState<string>('');

  // Doctor search & selection
  const [doctorSearchQuery, setDoctorSearchQuery] = useState('');
  const [doctorSearchResults, setDoctorSearchResults] = useState<Doctor[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [isDoctorDropdownOpen, setIsDoctorDropdownOpen] = useState(false);
  const [doctorHighlightedIndex, setDoctorHighlightedIndex] = useState(-1);
  const [doctorName, setDoctorName] = useState('');
  const [doctorRegNo, setDoctorRegNo] = useState('');

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split'>(() => {
    return (storeProfile?.defaultPaymentMethod as any) || 'Cash';
  });
  const [upiRef, setUpiRef] = useState<string>('');
  const [showCustomerQrModal, setShowCustomerQrModal] = useState<boolean>(false);
  const [isLabelStudioOpen, setIsLabelStudioOpen] = useState<boolean>(false);
  const [tenderedCash, setTenderedCash] = useState<string>('');
  const [splitCashAmount, setSplitCashAmount] = useState<number>(0);
  const [splitUpiAmount, setSplitUpiAmount] = useState<number>(0);
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastCompletedInvoice, setLastCompletedInvoice] = useState<Invoice | null>(null);

  // Protect active billing transactions from interrupting desktop auto-restarts
  useEffect(() => {
    const busy = cart.length > 0 || isProcessing;
    const reason = isProcessing
      ? 'POS bill checkout currently processing.'
      : cart.length > 0
      ? `${cart.length} item(s) currently active in POS Cart.`
      : '';
    window.dispatchEvent(new CustomEvent('pharmaseven:transaction-busy', { detail: { busy, reason } }));
    return () => {
      window.dispatchEvent(new CustomEvent('pharmaseven:transaction-busy', { detail: { busy: false, reason: '' } }));
    };
  }, [cart.length, isProcessing]);

  useEffect(() => {
    if (storeProfile?.defaultPaymentMethod) {
      setPaymentMethod(storeProfile.defaultPaymentMethod);
    }
  }, [storeProfile?.defaultPaymentMethod]);

  // Live Real-Time Server-Synced Date & Clock (100% accurate even if Windows PC clock is wrong)
  const { dateFormatted: liveDateFormatted, timeFormatted: liveTimeFormatted } = useTrustedClock(1000);

  // Advance Search, Barcode & Audio States
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(posSound.isEnabled());
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isSubstitutesModalOpen, setIsSubstitutesModalOpen] = useState(false);
  const [isScannerSetupOpen, setIsScannerSetupOpen] = useState(false);
  const [scannerConfig, setScannerConfig] = useState<ScannerConfig>(() => {
    try {
      const saved = localStorage.getItem('pharmaseven_scanner_config');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_SCANNER_CONFIG;
  });
  const [selectedMedicineForSubstitutes, setSelectedMedicineForSubstitutes] = useState<any | null>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'FAST' | 'OTC' | 'GENERAL' | 'SCHEDULE_H' | 'NEAR_EXPIRY' | 'LOW_STOCK'>('ALL');
  const [highlightedMedicineIndex, setHighlightedMedicineIndex] = useState<number>(-1);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'warning' | 'info'; text: string } | null>(null);
  const [autoAddEan13, setAutoAddEan13] = useState<boolean>(true);
  const [selectedCartIndex, setSelectedCartIndex] = useState<number>(-1);
  const [editingCartQtyIdx, setEditingCartQtyIdx] = useState<number | null>(null);
  const [editingCartQtyVal, setEditingCartQtyVal] = useState<string>('1');

  // References for fast focus & navigation
  const searchInputRef = useRef<HTMLInputElement>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const customerInputRef = useRef<HTMLInputElement>(null);
  const doctorInputRef = useRef<HTMLInputElement>(null);
  const tenderedCashInputRef = useRef<HTMLInputElement>(null);
  const globalDiscountInputRef = useRef<HTMLInputElement>(null);
  const cartQtyInputRef = useRef<HTMLInputElement>(null);

  const FAST_MOVING_PRESETS = [
    { name: 'Dolo 650', price: '₹31.00', match: 'Dolo' },
    { name: 'Augmentin 625', price: '₹205.00', match: 'Augmentin' },
    { name: 'Pan-D', price: '₹180.00', match: 'Pan-D' },
    { name: 'Azithral 500', price: '₹120.00', match: 'Azithral' },
    { name: 'Shelcal 500', price: '₹118.00', match: 'Shelcal' },
    { name: 'Telma-H', price: '₹260.00', match: 'Telma-H' },
    { name: 'Combiflam', price: '₹42.00', match: 'Combiflam' }
  ];

  const showToast = (text: string, type: 'success' | 'warning' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(prev => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const toggleSound = () => {
    const nextState = posSound.toggleSound();
    setIsSoundEnabled(nextState);
    showToast(nextState ? '🔊 Sound Alerts Enabled' : '🔇 Sound Alerts Muted', 'info');
  };

  // Modals
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isAddDoctorModalOpen, setIsAddDoctorModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);

  // Return state
  const [returnInvoiceNumber, setReturnInvoiceNumber] = useState('');
  const [returnOriginalInvoice, setReturnOriginalInvoice] = useState<any | null>(null);
  const [recentReturnInvoices, setRecentReturnInvoices] = useState<any[]>([]);
  const [returnReason, setReturnReason] = useState('Customer request');
  const [returnCondition, setReturnCondition] = useState<'Saleable' | 'Damaged / Quarantine'>('Saleable');
  const [returnRefundMode, setReturnRefundMode] = useState<'Cash' | 'UPI' | 'Credit Note'>('Cash');
  const [returnItemsSelection, setReturnItemsSelection] = useState<Record<string, number>>({});
  const [isProcessingReturn, setIsProcessingReturn] = useState(false);

  // Held Bills
  const [heldBills, setHeldBills] = useState<{ id: string; time: string; title: string; cart: CartItem[]; customer?: { name?: string; phone?: string } }[]>([]);

  // New Customer Form State
  const [newCustomerForm, setNewCustomerForm] = useState({
    name: '',
    phone: '',
    alternatePhone: '',
    email: '',
    address: '',
    gender: 'Male',
    customerType: 'Regular',
    creditLimit: 5000,
    allergies: '',
    gstin: '',
    doctorName: '',
    doctorRegNo: '',
    discountPercent: 0
  });

  // New Doctor Form State
  const [newDoctorForm, setNewDoctorForm] = useState({
    name: '',
    phone: '',
    email: '',
    regNo: '',
    specialization: 'General Physician',
    clinicAddress: '',
    commissionPercent: 5.0
  });

  // Sample fallback medicines with batches and generic substitutes
  const sampleCatalog = [
    {
      id: 'MED-001',
      name: 'Augmentin 625 Duo Tablet',
      genericName: 'Amoxicillin + Clavulanic Acid',
      mrp: 223.50,
      sellingPrice: 205.00,
      gstRate: 12,
      barcode: '8901030829145',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'A1-04',
      batches: [
        { batchNumber: 'AUG24B10', expiryDate: '2026-05-31', quantity: 64, mrp: 223.50, rate: 205.00 },
        { batchNumber: 'AUG23K12', expiryDate: '2026-02-28', quantity: 14, mrp: 223.50, rate: 205.00 },
      ]
    },
    {
      id: 'MED-SUB-001',
      name: 'Moxikind-CV 625 Tablet',
      genericName: 'Amoxicillin + Clavulanic Acid',
      mrp: 185.00,
      sellingPrice: 155.00,
      gstRate: 12,
      barcode: '8901030829999',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'A1-05',
      batches: [
        { batchNumber: 'MXK24D01', expiryDate: '2026-09-30', quantity: 45, mrp: 185.00, rate: 155.00 },
      ]
    },
    {
      id: 'MED-SUB-001B',
      name: 'Clavam 625 Tablet',
      genericName: 'Amoxicillin + Clavulanic Acid',
      mrp: 198.00,
      sellingPrice: 168.00,
      gstRate: 12,
      barcode: '8901030829888',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'A1-06',
      batches: [
        { batchNumber: 'CLM24F09', expiryDate: '2026-11-15', quantity: 38, mrp: 198.00, rate: 168.00 },
      ]
    },
    {
      id: 'MED-002',
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole + Domperidone',
      mrp: 199.00,
      sellingPrice: 180.00,
      gstRate: 12,
      barcode: '8901148209122',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'B2-01',
      batches: [
        { batchNumber: 'PND24A02', expiryDate: '2026-03-31', quantity: 82, mrp: 199.00, rate: 180.00 },
      ]
    },
    {
      id: 'MED-SUB-002',
      name: 'Pantocid-D SR Capsule',
      genericName: 'Pantoprazole + Domperidone',
      mrp: 175.00,
      sellingPrice: 145.00,
      gstRate: 12,
      barcode: '8901234567777',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'B2-02',
      batches: [
        { batchNumber: 'PCD24C11', expiryDate: '2026-08-31', quantity: 60, mrp: 175.00, rate: 145.00 },
      ]
    },
    {
      id: 'MED-003',
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol 650mg',
      mrp: 33.60,
      sellingPrice: 31.00,
      gstRate: 12,
      barcode: '8901117001429',
      prescriptionCategory: 'OTC',
      rackNumber: 'A1-01',
      batches: [
        { batchNumber: 'DLO24F18', expiryDate: '2027-06-30', quantity: 120, mrp: 33.60, rate: 31.00 },
      ]
    },
    {
      id: 'MED-SUB-003',
      name: 'Calpol 650 Tablet',
      genericName: 'Paracetamol 650mg',
      mrp: 31.00,
      sellingPrice: 28.50,
      gstRate: 12,
      barcode: '8901117001555',
      prescriptionCategory: 'OTC',
      rackNumber: 'A1-02',
      batches: [
        { batchNumber: 'CAL24E05', expiryDate: '2027-03-31', quantity: 90, mrp: 31.00, rate: 28.50 },
      ]
    },
    {
      id: 'MED-SUB-003B',
      name: 'P-650 Tablet',
      genericName: 'Paracetamol 650mg',
      mrp: 26.50,
      sellingPrice: 24.00,
      gstRate: 12,
      barcode: '8901117001666',
      prescriptionCategory: 'OTC',
      rackNumber: 'A1-03',
      batches: [
        { batchNumber: 'P6524H12', expiryDate: '2026-12-31', quantity: 110, mrp: 26.50, rate: 24.00 },
      ]
    },
    {
      id: 'MED-004',
      name: 'Azithral 500 Tablet',
      genericName: 'Azithromycin 500mg',
      mrp: 132.00,
      sellingPrice: 120.00,
      gstRate: 12,
      barcode: '8901030718224',
      prescriptionCategory: 'Schedule H1',
      rackNumber: 'A2-08',
      batches: [
        { batchNumber: 'AZT24C05', expiryDate: '2026-02-28', quantity: 18, mrp: 132.00, rate: 120.00 },
      ]
    },
    {
      id: 'MED-SUB-004',
      name: 'Azee 500 Tablet',
      genericName: 'Azithromycin 500mg',
      mrp: 119.00,
      sellingPrice: 98.00,
      gstRate: 12,
      barcode: '8901030718333',
      prescriptionCategory: 'Schedule H1',
      rackNumber: 'A2-09',
      batches: [
        { batchNumber: 'AZE24G04', expiryDate: '2026-10-31', quantity: 34, mrp: 119.00, rate: 98.00 },
      ]
    },
    {
      id: 'MED-005',
      name: 'Telma-H Tablet',
      genericName: 'Telmisartan + Hydrochlorothiazide',
      mrp: 285.00,
      sellingPrice: 260.00,
      gstRate: 12,
      barcode: '8901148209122',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'C1-03',
      batches: [
        { batchNumber: 'TEL23H04', expiryDate: '2026-11-20', quantity: 6, mrp: 285.00, rate: 260.00 },
      ]
    },
    {
      id: 'MED-SUB-005',
      name: 'Telmikind-H Tablet',
      genericName: 'Telmisartan + Hydrochlorothiazide',
      mrp: 230.00,
      sellingPrice: 195.00,
      gstRate: 12,
      barcode: '8901148209333',
      prescriptionCategory: 'Schedule H',
      rackNumber: 'C1-04',
      batches: [
        { batchNumber: 'TMK24K02', expiryDate: '2027-04-30', quantity: 28, mrp: 230.00, rate: 195.00 },
      ]
    },
    {
      id: 'MED-008',
      name: 'Shelcal 500 Tablet',
      genericName: 'Calcium + Vitamin D3',
      mrp: 131.00,
      sellingPrice: 118.00,
      gstRate: 12,
      barcode: '8901234987654',
      prescriptionCategory: 'OTC',
      rackNumber: 'D1-02',
      batches: [
        { batchNumber: 'SHL24J12', expiryDate: '2026-08-31', quantity: 95, mrp: 131.00, rate: 118.00 },
      ]
    },
    {
      id: 'MED-SUB-008',
      name: 'Cipcal 500 Tablet',
      genericName: 'Calcium + Vitamin D3',
      mrp: 115.00,
      sellingPrice: 88.00,
      gstRate: 12,
      barcode: '8901234987111',
      prescriptionCategory: 'OTC',
      rackNumber: 'D1-03',
      batches: [
        { batchNumber: 'CPC24M08', expiryDate: '2027-01-31', quantity: 50, mrp: 115.00, rate: 88.00 },
      ]
    },
    {
      id: 'MED-009',
      name: 'Combiflam Tablet',
      genericName: 'Ibuprofen + Paracetamol',
      mrp: 48.00,
      sellingPrice: 42.00,
      gstRate: 12,
      barcode: '8901030999001',
      prescriptionCategory: 'OTC',
      rackNumber: 'A1-07',
      batches: [
        { batchNumber: 'CMB24B02', expiryDate: '2027-05-31', quantity: 150, mrp: 48.00, rate: 42.00 },
      ]
    },
    {
      id: 'MED-010',
      name: 'Cetirizine 10mg Tablet',
      genericName: 'Cetirizine Hydrochloride',
      mrp: 22.00,
      sellingPrice: 18.00,
      gstRate: 12,
      barcode: '8901030999002',
      prescriptionCategory: 'OTC',
      rackNumber: 'A2-01',
      batches: [
        { batchNumber: 'CTZ24A10', expiryDate: '2027-08-31', quantity: 130, mrp: 22.00, rate: 18.00 },
      ]
    }
  ];

  // 1. Live Medicine Catalog & Search with Instant Debounce
  const fetchLiveCatalog = async (query = '') => {
    try {
      const res = await fetch(`/api/pos/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        const formatted = (Array.isArray(data) ? data : []).map((m: any) => {
          const rawBatches = (m.availableBatches && m.availableBatches.length > 0)
            ? m.availableBatches
            : (m.batches && m.batches.length > 0 ? m.batches : []);
          return {
            ...m,
            batches: rawBatches.map((b: any) => ({
              batchNumber: b.batchNumber,
              expiryDate: b.expiryDate,
              quantity: b.quantity,
              mrp: b.mrp,
              rate: b.rate || b.sellingPrice || m.sellingPrice || b.mrp
            }))
          };
        });
        setSearchResults(formatted);
        setHighlightedMedicineIndex(formatted.length > 0 ? 0 : -1);
      }
    } catch {
      if (!isDesktopElectron) {
        setSearchResults([]);
        setHighlightedMedicineIndex(-1);
      }
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLiveCatalog(searchQuery);
    }, 40);
    return () => clearTimeout(timer);
  }, [searchQuery, isOnline]);

  // Pre-load all customers and doctors into memory for 0ms instant search
  const refreshCustomersCache = async () => {
    try {
      const res = await fetch('/api/customers');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setAllCustomers(list);
      }
    } catch {}
  };

  const refreshDoctorsCache = async () => {
    try {
      const res = await fetch('/api/doctors');
      if (res.ok) {
        const docs = await res.json();
        if (Array.isArray(docs)) setAllDoctors(docs);
      }
    } catch {}
  };

  useEffect(() => {
    refreshCustomersCache();
    refreshDoctorsCache();
  }, []);

  useRealtimeRefresh(['pos', 'inventory', 'medicines', 'batches', 'purchases', 'invoices'], () => {
    void fetchLiveCatalog(searchQuery);
  });

  useRealtimeRefresh(['customers', 'partners', 'pos'], () => {
    void refreshCustomersCache();
    void refreshDoctorsCache();
  });

  // 2. Real-time 0ms Instant Customer Search (Local Cache + Async Sync)
  useEffect(() => {
    if (customerMode !== 'registered') return;
    const q = customerSearchQuery.trim();
    if (!q) {
      setCustomerSearchResults([]);
      setIsCustomerDropdownOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    const qLower = q.toLowerCase();
    const cleanDigits = q.replace(/[^0-9]/g, '');

    // 0ms INSTANT local search
    const localMatches = allCustomers.filter(c => {
      const name = (c.name || '').toLowerCase();
      const phoneDigits = (c.phone || '').replace(/[^0-9]/g, '');
      const id = (c.id || '').toLowerCase();
      const email = (c.email || '').toLowerCase();

      const matchName = name.includes(qLower);
      const matchPhone = cleanDigits.length >= 2 && phoneDigits.includes(cleanDigits);
      const matchId = id.includes(qLower);
      const matchEmail = email.includes(qLower);

      return matchName || matchPhone || matchId || matchEmail;
    });

    // Priority sort: startsWith match first
    localMatches.sort((a, b) => {
      const aStart = a.name.toLowerCase().startsWith(qLower);
      const bStart = b.name.toLowerCase().startsWith(qLower);
      if (aStart && !bStart) return -1;
      if (!aStart && bStart) return 1;
      return 0;
    });

    setCustomerSearchResults(localMatches);
    setIsCustomerDropdownOpen(true);
    setHighlightedIndex(localMatches.length > 0 ? 0 : -1);

    // Fast background debounce to sync with backend
    setIsSearchingCustomers(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const list: Customer[] = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            setCustomerSearchResults(list);
          }
        }
      } catch (err) {
        console.error('Customer search error:', err);
      } finally {
        setIsSearchingCustomers(false);
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [customerSearchQuery, customerMode, allCustomers]);

  // 3. Real-time 0ms Instant Doctor Search
  useEffect(() => {
    const q = doctorSearchQuery.trim();
    if (!q) {
      setDoctorSearchResults([]);
      setIsDoctorDropdownOpen(false);
      setDoctorHighlightedIndex(-1);
      return;
    }

    const qLower = q.toLowerCase();
    const cleanDocQuery = qLower.replace(/^dr\.?\s*/i, '');

    // 0ms INSTANT local doctor search
    const localDocs = allDoctors.filter(d => {
      const name = (d.name || '').toLowerCase();
      const reg = (d.regNo || '').toLowerCase();
      const spec = (d.specialization || '').toLowerCase();
      const clinic = (d.clinicAddress || '').toLowerCase();

      return name.includes(qLower) || reg.includes(qLower) || spec.includes(qLower) || clinic.includes(qLower);
    });

    localDocs.sort((a, b) => {
      const cleanA = a.name.toLowerCase().replace(/^dr\.?\s*/i, '');
      const cleanB = b.name.toLowerCase().replace(/^dr\.?\s*/i, '');
      const aStart = cleanA.startsWith(cleanDocQuery) || a.name.toLowerCase().startsWith(qLower);
      const bStart = cleanB.startsWith(cleanDocQuery) || b.name.toLowerCase().startsWith(qLower);
      if (aStart && !bStart) return -1;
      if (!aStart && bStart) return 1;
      return 0;
    });

    setDoctorSearchResults(localDocs);
    setIsDoctorDropdownOpen(localDocs.length > 0);
    setDoctorHighlightedIndex(localDocs.length > 0 ? 0 : -1);

    // Fast background debounce
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/doctors/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const docs: Doctor[] = await res.json();
          if (Array.isArray(docs) && docs.length > 0) {
            setDoctorSearchResults(docs);
          }
        }
      } catch {}
    }, 120);

    return () => clearTimeout(timer);
  }, [doctorSearchQuery, allDoctors]);

  // Load held bills
  useEffect(() => {
    fetch('/api/pos/held')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setHeldBills(data);
      })
      .catch(() => {});
  }, []);

  // Customer Selection & Smart Auto-load
  const handleSelectCustomer = (cust: Customer) => {
    setSelectedCustomer(cust);
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone);
    setCustomerEmail(cust.email || '');
    setCustomerAddress(cust.address || '');

    // Auto-load preferred doctor if present
    if (cust.doctorName) {
      setDoctorName(cust.doctorName);
      setDoctorRegNo(cust.doctorRegNo || '');
      setDoctorSearchQuery(cust.doctorName);
    }

    // Auto-apply customer tier discount (e.g. VIP 10%, Senior Citizen 8%)
    if (cust.discountPercent && cust.discountPercent > 0) {
      setGlobalDiscount(cust.discountPercent);
    }

    setIsCustomerDropdownOpen(false);
    setCustomerSearchQuery('');
  };

  // Unlink / change selected customer
  const handleUnlinkCustomer = () => {
    setSelectedCustomer(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setCustomerAddress('');
    setCollectedByRelation('Self');
    setCollectedByName('');
    setGlobalDiscount(0);
    setCustomerSearchQuery('');
  };

  // Keyboard navigation for customer search
  const handleCustomerKeyDown = (e: React.KeyboardEvent) => {
    // Shift+Enter OR Enter with no registered match -> instantly set as Walk-in Name!
    if (e.key === 'Enter' && (e.shiftKey || highlightedIndex === -1)) {
      if (customerSearchQuery.trim()) {
        e.preventDefault();
        const enteredName = customerSearchQuery.trim();
        setCustomerMode('walkin');
        setCustomerName(enteredName);
        setIsCustomerDropdownOpen(false);
        setCustomerSearchQuery('');
        showToast(`⚡ Walk-in customer set to "${enteredName}"`, 'info');
        return;
      }
    }

    if (!isCustomerDropdownOpen || customerSearchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev < customerSearchResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev > 0 ? prev - 1 : customerSearchResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < customerSearchResults.length) {
        handleSelectCustomer(customerSearchResults[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsCustomerDropdownOpen(false);
    }
  };

  // Keyboard navigation for doctor search
  const handleDoctorKeyDown = (e: React.KeyboardEvent) => {
    if (!isDoctorDropdownOpen || doctorSearchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDoctorHighlightedIndex(prev => (prev < doctorSearchResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDoctorHighlightedIndex(prev => (prev > 0 ? prev - 1 : doctorSearchResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (doctorHighlightedIndex >= 0 && doctorHighlightedIndex < doctorSearchResults.length) {
        const doc = doctorSearchResults[doctorHighlightedIndex];
        setDoctorName(doc.name);
        setDoctorRegNo(doc.regNo || '');
        setDoctorSearchQuery('');
        setIsDoctorDropdownOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsDoctorDropdownOpen(false);
    }
  };

  // Highlight matching characters in customer name safely (escape regex metacharacters)
  const renderHighlightedText = (text: string, query: string) => {
    if (!query || !text) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) =>
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={i} className="bg-teal-100 text-teal-900 font-black px-0.5 rounded">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  // Find FEFO batch (First Expiry First Out)
  const getFefoBatch = (med: any) => {
    const batches = med.batches || med.availableBatches || [];
    const trustedNow = getTrustedDate();
    const valid = batches.filter((b: any) => new Date(b.expiryDate) > trustedNow && (b.quantity || 0) > 0);
    if (valid.length > 0) {
      return [...valid].sort((a: any, b: any) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];
    }
    return batches[0] || {
      batchNumber: `${(med.brand || med.name || 'MED').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}24A1`,
      expiryDate: '2027-12-31',
      quantity: med.currentStock || 50,
      mrp: med.mrp,
      rate: med.sellingPrice || med.mrp
    };
  };

  // Filtered medicines based on activeFilter
  const getFilteredMedicines = () => {
    return searchResults.filter(med => {
      if (activeFilter === 'FAST') {
        const fastKeys = ['dolo', 'augmentin', 'pan-d', 'azithral', 'shelcal', 'telma', 'moxi', 'combiflam'];
        return fastKeys.some(fk => med.name.toLowerCase().includes(fk));
      }
      if (activeFilter === 'OTC') {
        return med.prescriptionCategory === 'OTC';
      }
      if (activeFilter === 'GENERAL') {
        const cat = (med.category || '').toLowerCase();
        return /cosmetic|pad|hygiene|balm|shampoo|hair|drink|beverage|baby|diaper|soap|oral|dental|general|fmcg|surgical|first aid|ayurvedic|nutrition/.test(cat);
      }
      if (activeFilter === 'SCHEDULE_H') {
        return med.prescriptionCategory === 'Schedule H' || med.prescriptionCategory === 'Schedule H1';
      }
      if (activeFilter === 'NEAR_EXPIRY') {
        const trustedNow = getTrustedDate();
        const threshold = new Date(getTrustedNowMs() + 90 * 86400000);
        return (med.batches || []).some((b: any) => new Date(b.expiryDate) <= threshold && new Date(b.expiryDate) > trustedNow);
      }
      if (activeFilter === 'LOW_STOCK') {
        const totalQty = (med.batches || []).reduce((sum: number, b: any) => sum + (b.quantity || 0), 0);
        return totalQty < 25;
      }
      return true;
    });
  };

  const lastScanDedupeRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  // Ultra-Fast 1D + 2D Barcode Processing (EVM EWLS-126 2D Gun, Camera, GS1 DataMatrix, or Manual Input)
  const processBarcodeScan = async (codeOrPayload: string | ParsedBarcodePayload) => {
    const parsed = typeof codeOrPayload === 'string' ? parseScannedBarcode(codeOrPayload) : codeOrPayload;
    const code = parsed.primaryCode.trim();
    if (!code) return;

    // Prevent single-scan double-trigger (<180ms between input change and trailing Enter)
    const now = Date.now();
    if (lastScanDedupeRef.current.code === code && now - lastScanDedupeRef.current.ts < 180) {
      return;
    }
    lastScanDedupeRef.current = { code, ts: now };

    try {
      // 1. Check in local searchResults or sampleCatalog first for 0ms latency across all 1D/2D alternate codes
      let matched = findMedicineByScan([...searchResults, ...sampleCatalog], parsed);

      // 2. If not found locally, query API
      if (!matched) {
        const res = await fetch(`/api/pos/search?q=${encodeURIComponent(code)}`);
        if (res.ok) {
          const matches = await res.json();
          matched = findMedicineByScan(matches, parsed) || matches[0];
        }
      }

      if (matched) {
        const batches = matched.batches || matched.availableBatches || [];
        const matchedBatchFrom2D = parsed.batchNumber
          ? batches.find((b: any) => (b.batchNumber || '').toLowerCase() === parsed.batchNumber!.toLowerCase())
          : null;
        const bestBatch = matchedBatchFrom2D || getFefoBatch(matched);

        if (new Date(bestBatch.expiryDate) < getTrustedDate()) {
          posSound.playBeepError();
          showToast(`CRITICAL: Batch ${bestBatch.batchNumber} of ${matched.name} is EXPIRED (${bestBatch.expiryDate})!`, 'warning');
          return;
        }

        // Check current cart for duplicate handling before functional update
        const currentExistingIdx = cart.findIndex(
          item => item.medicineId === matched.id && item.batchNumber === bestBatch.batchNumber
        );

        if (currentExistingIdx > -1) {
          if (scannerConfig.duplicateAction === 'increment') {
            const nextQty = cart[currentExistingIdx].quantity + 1;
            setCart(prevCart => {
              const idx = prevCart.findIndex(
                item => item.medicineId === matched.id && item.batchNumber === bestBatch.batchNumber
              );
              if (idx === -1) return prevCart;
              const updated = [...prevCart];
              const q = updated[idx].quantity + 1;
              updated[idx] = {
                ...updated[idx],
                quantity: q,
                amount: q * updated[idx].rate * (1 - updated[idx].discountPercent / 100)
              };
              return updated;
            });
            posSound.playBeepSuccess();
            showToast(`✓ Qty +1: ${matched.name} (Total: ${nextQty})`, 'success');
          } else {
            posSound.playBeepSuccess();
            showToast(`ℹ️ Already in cart: ${matched.name}`, 'info');
          }
        } else {
          addToCart(matched, bestBatch);
          posSound.playBeepSuccess();
          showToast(
            `✓ Scanned${parsed.symbology !== '1D' ? ` [${parsed.symbology}]` : ''}: ${matched.name} (${bestBatch.batchNumber}) - ₹${Number(bestBatch.rate || matched.sellingPrice || matched.mrp).toFixed(2)}`,
            'success'
          );
        }

        setBarcodeInput('');
        if (scannerConfig.autoRefocus) {
          setTimeout(() => {
            const ae = document.activeElement as HTMLElement | null;
            const userBusyElsewhere = Boolean(
              ae &&
                !ae.hasAttribute('data-barcode-input') &&
                (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)
            );
            if (!userBusyElsewhere) {
              barcodeInputRef.current?.focus({ preventScroll: true });
            }
          }, 50);
        }
        return;
      }
    } catch (err) {
      console.error(err);
    }

    posSound.playBeepError();
    showToast(`⚠️ Barcode "${code}" not found in active inventory.`, 'warning');
    setBarcodeInput('');
    if (scannerConfig.autoRefocus) {
      setTimeout(() => {
        const ae = document.activeElement as HTMLElement | null;
        const userBusyElsewhere = Boolean(
          ae &&
            !ae.hasAttribute('data-barcode-input') &&
            (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)
        );
        if (!userBusyElsewhere) {
          barcodeInputRef.current?.focus({ preventScroll: true });
        }
      }, 50);
    }
  };

  // Quick Barcode Scanning via Form Submit / Tab
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    processBarcodeScan(barcodeInput);
  };

  // Auto-scan only on stable 13-digit manual/no-Enter entry (debounced 140ms so gun Enter clears safely)
  useEffect(() => {
    const trimmed = barcodeInput.trim();
    if (!autoAddEan13 || trimmed.length !== 13 || !/^\d{13}$/.test(trimmed)) return;
    const t = window.setTimeout(() => {
      if (barcodeInputRef.current && barcodeInputRef.current.value.trim() === trimmed) {
        processBarcodeScan(trimmed);
      }
    }, 140);
    return () => window.clearTimeout(t);
  }, [barcodeInput, autoAddEan13]);

  // Universal Hardware 1D + 2D Scanner Hook (Wired USB, 2.4GHz Wireless, Bluetooth HID/SPP/BLE, Serial & HID-POS)
  useEffect(() => {
    void autoConnectAllScanners();
    const onWinFocus = () => {
      void autoConnectAllScanners();
    };
    window.addEventListener('focus', onWinFocus);
    return () => window.removeEventListener('focus', onWinFocus);
  }, []);

  useHardwareBarcodeScanner({
    enabled:
      !isScannerSetupOpen &&
      !isCameraModalOpen &&
      !isNewCustomerModalOpen &&
      !isReturnModalOpen &&
      !isSubstitutesModalOpen &&
      !isLabelStudioOpen &&
      !showCustomerQrModal,
    maxInterKeyMs: Math.max(scannerConfig.sensitivityMs || 160, 220),
    idleFlushMs: 175,
    onScan: (parsed) => {
      processBarcodeScan(parsed);
    }
  });

  // Keyboard navigation for Medicine Search input
  const handleMedicineSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const list = getFilteredMedicines();

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedMedicineIndex(prev => (prev < list.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedMedicineIndex(prev => (prev > 0 ? prev - 1 : list.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = searchQuery.trim();
      // If user typed a pure numeric barcode, process as barcode scan
      if (/^\d{6,14}$/.test(trimmed)) {
        processBarcodeScan(trimmed);
        setSearchQuery('');
        return;
      }

      if (highlightedMedicineIndex >= 0 && highlightedMedicineIndex < list.length) {
        const med = list[highlightedMedicineIndex];
        const batch = getFefoBatch(med);
        addToCart(med, batch);
      } else if (list.length > 0) {
        const med = list[0];
        const batch = getFefoBatch(med);
        addToCart(med, batch);
      }
    } else if (e.key === 'Escape') {
      setSearchQuery('');
      setHighlightedMedicineIndex(-1);
    }
  };

  // Add Item to Cart
  const addToCart = (med: any, batch: any) => {
    const expDate = new Date(batch.expiryDate);
    const now = new Date();
    if (expDate < now) {
      posSound.playBeepError();
      showToast(`CRITICAL ALERT: Batch ${batch.batchNumber} of ${med.name} is EXPIRED (${batch.expiryDate})! Dispensation strictly prohibited.`, 'warning');
      return;
    }

    const existingIndex = cart.findIndex(
      item => item.medicineId === med.id && item.batchNumber === batch.batchNumber
    );

    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      const base = updated[existingIndex].quantity * updated[existingIndex].rate;
      const disc = base * (updated[existingIndex].discountPercent / 100);
      updated[existingIndex].amount = base - disc;
      setCart(updated);
      posSound.playBeepSuccess();
      showToast(`+1 Added: ${med.name} (${batch.batchNumber}) [Total: ${updated[existingIndex].quantity}]`, 'success');
    } else {
      const rate = Number(batch.rate) || Number(med.sellingPrice) || Number(med.mrp) || 0;
      const itemDisc = selectedCustomer?.discountPercent || 0;
      const base = 1 * rate;
      const disc = base * (itemDisc / 100);
      const newItem: CartItem = {
        medicineId: med.id,
        name: med.name,
        genericName: med.genericName,
        prescriptionCategory: med.prescriptionCategory,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        availableBatchQty: batch.quantity || 50,
        quantity: 1,
        freeQuantity: 0,
        mrp: Number(batch.mrp) || Number(med.mrp) || 0,
        rate,
        discountPercent: itemDisc,
        gstPercent: med.gstRate || 12,
        amount: base - disc,
        rackNumber: med.rackNumber || 'A1'
      };
      setCart([newItem, ...cart]);
      posSound.playBeepSuccess();
      showToast(`✓ Added: ${med.name} (${batch.batchNumber}) - ₹${rate.toFixed(2)}`, 'success');
    }
  };

  // Update item quantity & free quantity
  const updateQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }
    const updated = [...cart];
    updated[index].quantity = newQty;
    const base = newQty * updated[index].rate;
    const disc = base * (updated[index].discountPercent / 100);
    updated[index].amount = base - disc;
    setCart(updated);
  };

  const updateFreeQuantity = (index: number, freeQty: number) => {
    const updated = [...cart];
    updated[index].freeQuantity = Math.max(0, freeQty);
    setCart(updated);
  };

  const updateDiscount = (index: number, disc: number) => {
    const updated = [...cart];
    updated[index].discountPercent = Math.min(100, Math.max(0, disc));
    const base = updated[index].quantity * updated[index].rate;
    const discAmt = base * (updated[index].discountPercent / 100);
    updated[index].amount = base - discAmt;
    setCart(updated);
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  // Financial calculations
  const rawSubTotal = cart.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
  const itemsDiscount = cart.reduce((sum, item) => {
    const base = item.quantity * item.rate;
    return sum + (base * (item.discountPercent / 100));
  }, 0);

  const globalDiscAmt = globalDiscount > 0 ? ((rawSubTotal - itemsDiscount) * (globalDiscount / 100)) : 0;
  const totalDiscount = itemsDiscount + globalDiscAmt;
  const taxableAmount = Math.max(0, rawSubTotal - totalDiscount);

  const totalGst = cart.reduce((sum, item) => {
    const itemNet = (item.quantity * item.rate) * (1 - item.discountPercent / 100) * (1 - globalDiscount / 100);
    return sum + (itemNet * (item.gstPercent / 100));
  }, 0);

  const cgst = totalGst / 2;
  const sgst = totalGst / 2;
  const rawGrandTotal = taxableAmount + totalGst;
  const grandTotal = Math.round(rawGrandTotal);
  const roundOff = Number((grandTotal - rawGrandTotal).toFixed(2));

  // Cash change
  const tenderedNum = parseFloat(tenderedCash) || 0;
  const changeDue = paymentMethod === 'Cash' ? Math.max(0, tenderedNum - grandTotal) : 0;

  // Schedule H verification
  const hasScheduleH = cart.some(
    item => item.prescriptionCategory === 'Schedule H' || item.prescriptionCategory === 'Schedule H1'
  );

  // 4. Save Walk-in as Registered Customer
  const handleConvertWalkin = async () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      alert('Please enter at least Customer Name and Mobile Phone number to register.');
      return;
    }

    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
          address: customerAddress,
          creditLimit: 5000,
          customerType: 'Regular'
        })
      });

      if (res.ok) {
        const created: Customer = await res.json();
        handleSelectCustomer(created);
        setCustomerMode('registered');
        alert(`✓ ${customerName} has been registered successfully!`);
      }
    } catch (err) {
      alert('Failed to register customer: ' + String(err));
    }
  };

  // 5. Create Brand New Customer Modal Submit
  const handleCreateNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerForm.name || !newCustomerForm.phone) {
      alert('Customer Name and Phone are required.');
      return;
    }

    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCustomerForm)
      });
      if (res.ok) {
        const created: Customer = await res.json();
        handleSelectCustomer(created);
        setIsNewCustomerModalOpen(false);
        setCustomerMode('registered');
        alert(`Customer ${created.name} registered and selected for billing.`);
      }
    } catch (err) {
      alert('Error creating customer profile');
    }
  };

  // 6. Update Existing Customer Details
  const handleSaveCustomerEdits = async () => {
    if (!selectedCustomer) return;
    try {
      const res = await fetch(`/api/customers/${selectedCustomer.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
          address: customerAddress
        })
      });
      if (res.ok) {
        const updated = await res.json();
        setSelectedCustomer({ ...selectedCustomer, ...updated });
        setIsEditingCustomer(false);
        alert('Customer details updated successfully.');
      }
    } catch {
      alert('Failed to update customer details.');
    }
  };

  // 7. Add New Doctor
  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoctorForm.name.trim()) {
      alert('Doctor Name is required.');
      return;
    }
    try {
      const res = await fetch('/api/doctors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newDoctorForm)
      });
      if (res.ok) {
        const doc = await res.json();
        setDoctorName(doc.name);
        setDoctorRegNo(doc.regNo || '');
        setDoctorSearchQuery('');
        setAllDoctors(prev => [doc, ...prev]);
        setIsAddDoctorModalOpen(false);
        showToast(`✓ Doctor ${doc.name} registered and selected.`, 'success');
      }
    } catch {
      alert('Error registering doctor');
    }
  };

  // 8. Bill Hold & Resume
  const handleHoldBill = async () => {
    if (cart.length === 0) return;
    const holdTitle = customerName ? `${customerName} (${cart.length} items)` : `Bill #${heldBills.length + 1} (${cart.length} items)`;
    const newHold = {
      id: `HOLD-${getTrustedNowMs()}`,
      time: formatTrustedTime(getTrustedDate(), { hour: '2-digit', minute: '2-digit', hour12: true }),
      title: holdTitle,
      cart: [...cart],
      customer: { name: customerName, phone: customerPhone }
    };

    setHeldBills([...heldBills, newHold]);
    setCart([]);
    handleUnlinkCustomer();

    try {
      await fetch('/api/pos/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: holdTitle, cart, customer: { name: customerName, phone: customerPhone } })
      });
    } catch {}
  };

  const resumeBill = async (id: string) => {
    const found = heldBills.find(h => h.id === id);
    if (found) {
      setCart(found.cart);
      if (found.customer?.name) {
        setCustomerName(found.customer.name);
        setCustomerPhone(found.customer.phone || '');
      }
      setHeldBills(heldBills.filter(h => h.id !== id));
      try {
        await fetch(`/api/pos/held/${id}`, { method: 'DELETE' });
      } catch {}
    }
  };

  // 9. Complete Sale Execution (Millisecond Optimistic Mode in .EXE Desktop)
  const handleCompleteSale = async (
    postPrintMode: 'NONE' | 'THERMAL' | 'A4' = 'NONE',
    paymentMethodOverride?: 'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split'
  ) => {
    const startPerf = performance.now();
    if (!canOperateBilling) {
      window.dispatchEvent(
        new CustomEvent('pharmaseven:subscription-locked', {
          detail: {
            status: licenseStatus,
            message: 'Subscription expired! Billing is locked in view-only mode. Please renew or activate a license key to generate bills.'
          }
        })
      );
      showToast('View-Only Mode: Renew your subscription to resume billing.', 'warning');
      return;
    }
    const effectivePaymentMethod = paymentMethodOverride || paymentMethod;
    if (paymentMethodOverride) {
      setPaymentMethod(paymentMethodOverride);
    }
    if (cart.length === 0) {
      showToast('Cart is empty. Scan or add medicines first.', 'warning');
      return;
    }

    if (!isOnline && !isDesktopElectron) {
      alert('CLOUD CONNECTIVITY REQUIRED:\nMobile (Android/iOS) and web browsers cannot bill offline. Emergency 24h Offline POS is restricted to authorized Windows Desktop terminals.');
      return;
    }

    if (!isOnline && isGraceExpired) {
      alert(`EMERGENCY OFFLINE LIMIT REACHED (${maxOfflineHours} Hours):\nContinuous offline operation has reached the strict 24-hour maximum window.\nConnect this terminal to the internet to synchronize committed offline bills and resume billing.`);
      return;
    }

    const isWalkIn = customerMode === 'walkin' || !selectedCustomer || selectedCustomer.id === 'WALK-IN';

    // SCHEDULE H COMPLIANCE CHECK:
    // If customer is Walk-In, Doctor is NOT compulsory! (Per counter retail protocol: "walk in asel dr compulsory nasel")
    // Only mandate doctor if the dispensation is to a Registered Patient record
    if (!isWalkIn && hasScheduleH && !doctorName.trim()) {
      alert('SCHEDULE H COMPLIANCE MANDATE:\nPlease select or enter Prescribing Doctor Name to generate a valid prescription record for this registered patient.');
      return;
    }

    // Credit limit check
    if (effectivePaymentMethod === 'Credit') {
      if (!selectedCustomer) {
        alert('Credit billing is only permitted for Registered Customers. Please select or register a customer.');
        return;
      }
      const newBalance = (Number(selectedCustomer.outstandingBalance) || 0) + grandTotal;
      const limit = Number(selectedCustomer.creditLimit) || 5000;
      if (newBalance > limit) {
        const confirmCredit = await appConfirm(
          `Customer outstanding (₹${newBalance.toFixed(2)}) will exceed their credit limit (₹${limit.toFixed(2)}).\nDo you want to proceed with Manager authorization?`,
          {
            title: 'Credit Limit Override',
            confirmLabel: 'Authorize Credit Sale',
            cancelLabel: 'Cancel Sale',
            tone: 'warning'
          }
        );
        if (!confirmCredit) return;
      }
    }

    if (effectivePaymentMethod === 'Cash' && tenderedNum > 0 && tenderedNum < grandTotal) {
      alert(`Tendered cash (₹${tenderedNum}) is less than total amount (₹${grandTotal}).`);
      return;
    }

    if (effectivePaymentMethod === 'Split') {
      const splitSum = Number(splitCashAmount || 0) + Number(splitUpiAmount || 0);
      if (Math.abs(splitSum - grandTotal) > 0.5) {
        alert(`Split payment total (₹${splitSum.toFixed(2)}) must equal Grand Total (₹${grandTotal.toFixed(2)}).`);
        return;
      }
    }

    const finalCustomerName = (selectedCustomer ? selectedCustomer.name : customerName.trim()) || 'Walk-in Customer';
    const finalCustomerPhone = customerPhone.trim() || (selectedCustomer?.phone || '+91 90000 00000');
    const finalDoctorName = doctorName.trim() || '';
    const finalDoctorRegNo = doctorRegNo.trim() || '';
    const finalCollectedBy = collectedByRelation === 'Self' ? undefined : (collectedByName.trim() ? `${collectedByName.trim()} (${collectedByRelation})` : collectedByRelation);

    const invoiceNum = `PS/${currentBranch.code}/26/${Math.floor(1090 + Math.random() * 9000)}`;
    const idempotencyKey = `POS-${currentBranch.code}-${getTrustedNowMs()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const snapshotCart = [...cart];
    const snapshotPaymentMethod = effectivePaymentMethod;
    const snapshotUpiRef = upiRef;
    const snapshotHasSchH = hasScheduleH;
    const billPayload = {
      invoiceNumber: invoiceNum,
      idempotencyKey,
      branchId: currentBranch.id,
      customerId: selectedCustomer ? selectedCustomer.id : undefined,
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone,
      doctorName: finalDoctorName,
      doctorRegNo: finalDoctorRegNo,
      collectedBy: finalCollectedBy,
      patientRelation: collectedByRelation,
      patientName: finalCustomerName,
      items: snapshotCart.map(c => ({
        medicineId: c.medicineId,
        name: c.name,
        batchNumber: c.batchNumber,
        expiryDate: c.expiryDate,
        quantity: c.quantity,
        freeQuantity: c.freeQuantity || 0,
        rate: c.rate,
        mrp: c.mrp,
        discountPercent: c.discountPercent,
        gstPercent: c.gstPercent,
        amount: c.amount,
        prescriptionCategory: c.prescriptionCategory
      })),
      subTotal: rawSubTotal,
      discountTotal: totalDiscount,
      taxableAmount,
      cgst,
      sgst,
      igst: 0,
      roundOff,
      grandTotal,
      paymentMethod: snapshotPaymentMethod,
      splitDetails: snapshotPaymentMethod === 'Split' ? { cash: splitCashAmount, upi: splitUpiAmount } : undefined,
      cashierName: 'Chief Pharmacist'
    };

    // MILLISECOND OPTIMISTIC CHECKOUT FOR ONLINE WINDOWS DESKTOP (.EXE)
    // When offline (Emergency Mode), await Vault commit synchronously so 24h/license checks gate before receipt!
    if (isDesktopElectron && isOnline) {
      const instantId = `INV-${getTrustedNowMs()}`;
      const instantInvoice: Invoice = {
        id: instantId,
        invoiceNumber: invoiceNum,
        date: getTrustedIsoString(),
        branchId: currentBranch.id,
        branchName: currentBranch.name,
        customerId: selectedCustomer?.id || 'WALK-IN',
        customerName: finalCustomerName,
        customerPhone: finalCustomerPhone,
        doctorName: finalDoctorName,
        doctorRegNo: finalDoctorRegNo,
        collectedBy: finalCollectedBy,
        patientRelation: collectedByRelation,
        patientName: finalCustomerName,
        items: snapshotCart,
        subTotal: rawSubTotal,
        discountTotal: totalDiscount,
        taxableAmount,
        cgst,
        sgst,
        igst: 0,
        roundOff,
        grandTotal,
        paymentMethod: snapshotPaymentMethod,
        paymentStatus: snapshotPaymentMethod === 'Credit' ? 'Credit' : 'Paid',
        cashierName: 'Chief Pharmacist',
        pharmacistName: 'Registered Pharmacist',
        prescriptionRequired: snapshotHasSchH,
        upiRef: (snapshotPaymentMethod === 'UPI' || snapshotPaymentMethod === 'Split') ? snapshotUpiRef : undefined
      };

      posSound.playCheckoutSuccess();
      setLastCompletedInvoice(instantInvoice);
      onBillCompleted(instantInvoice);
      setCart([]);
      setSelectedCartIndex(-1);
      handleUnlinkCustomer();
      setTenderedCash('');
      setUpiRef('');
      setIsProcessing(false);

      const elapsedMs = Math.max(1, Math.round(performance.now() - startPerf));
      showToast(`⚡ Bill #${instantInvoice.invoiceNumber} Done in ${elapsedMs}ms!`, 'success');

      if (postPrintMode === 'THERMAL') {
        onOpenReceipt(instantInvoice);
      } else if (postPrintMode === 'A4') {
        onOpenA4(instantInvoice);
      } else if (scannerConfig.autoRefocus) {
        setTimeout(() => {
          const ae = document.activeElement as HTMLElement | null;
          if (!ae || ae === document.body || ae.hasAttribute('data-barcode-input')) {
            barcodeInputRef.current?.focus({ preventScroll: true });
          }
        }, 20);
      }

      // Async background commit to Cloud / Local Emergency Vault (non-blocking)
      void fetch('/api/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(billPayload)
      })
        .then(async (res) => {
          if (res.ok) {
            const result = await res.json();
            if (result?.invoice) {
              setLastCompletedInvoice((prev) =>
                prev && prev.id === instantId
                  ? { ...prev, id: result.invoice.id, invoiceNumber: result.invoice.invoiceNumber, date: result.invoice.date }
                  : prev
              );
            }
            if (result?.txId) {
              void refreshEmergencyState();
            }
            void fetchLiveCatalog(searchQuery);
            if (isOnline) void refreshCustomersCache();
          } else {
            const errData = await res.json().catch(() => null);
            const errMsg = errData?.message || errData?.error || `Sync warning (HTTP ${res.status})`;
            posSound.playBeepError();
            showToast(`⚠️ Server Sync Notice: ${errMsg}`, 'warning');
          }
        })
        .catch(() => {
          // Network unreachable handled cleanly by Electron emergency proxy on next check
        });
      return;
    }

    setIsProcessing(true);

    try {
      const res = await fetch('/api/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(billPayload)
      });

      if (res.ok) {
        const result = await res.json();
        const resolvedInv = result.invoice || {};
        const createdInv: Invoice = {
          id: resolvedInv.id || resolvedInv.txId || result.txId || `INV-${getTrustedNowMs()}`,
          invoiceNumber: resolvedInv.invoiceNumber || result.invoiceNumber || invoiceNum,
          date: resolvedInv.date || getTrustedIsoString(),
          branchId: currentBranch.id,
          branchName: currentBranch.name,
          customerId: selectedCustomer?.id || 'WALK-IN',
          customerName: finalCustomerName,
          customerPhone: finalCustomerPhone,
          doctorName: finalDoctorName,
          doctorRegNo: finalDoctorRegNo,
          collectedBy: finalCollectedBy,
          patientRelation: collectedByRelation,
          patientName: finalCustomerName,
          items: snapshotCart,
          subTotal: rawSubTotal,
          discountTotal: totalDiscount,
          taxableAmount,
          cgst,
          sgst,
          igst: 0,
          roundOff,
          grandTotal,
          paymentMethod: snapshotPaymentMethod,
          paymentStatus: snapshotPaymentMethod === 'Credit' ? 'Credit' : 'Paid',
          cashierName: 'Chief Pharmacist',
          pharmacistName: 'Registered Pharmacist',
          prescriptionRequired: snapshotHasSchH,
          upiRef: (snapshotPaymentMethod === 'UPI' || snapshotPaymentMethod === 'Split') ? snapshotUpiRef : undefined
        };

        posSound.playCheckoutSuccess();
        if (result.txId) {
          await refreshEmergencyState();
          showToast(`⚡ Emergency Offline Bill #${createdInv.invoiceNumber} Encrypted & Saved in Local Vault!`, 'success');
        } else {
          showToast(`🎉 Bill #${createdInv.invoiceNumber} Generated!`, 'success');
        }
        setLastCompletedInvoice(createdInv);
        onBillCompleted(createdInv);
        setCart([]);
        handleUnlinkCustomer();
        setTenderedCash('');
        setUpiRef('');
        setIsProcessing(false);
        fetchLiveCatalog(searchQuery);
        if (isOnline) refreshCustomersCache();
        return;
      } else {
        const errData = await res.json().catch(() => null);
        const errMsg = errData?.message || errData?.error || `Checkout failed (HTTP ${res.status})`;
        posSound.playBeepError();
        alert(errMsg);
        setIsProcessing(false);
        return;
      }
    } catch {
      alert('Network Error: Could not reach PHARMA SEVEN POS service.');
      setIsProcessing(false);
      return;
    }

    // Legacy non-reached block retained cleanly as unreachable fallback

    // Local offline completion fallback
    const offlineInv: Invoice = {
      id: `INV-OFFLINE-${getTrustedNowMs()}`,
      invoiceNumber: invoiceNum,
      date: getTrustedIsoString(),
      branchId: currentBranch.id,
      branchName: currentBranch.name,
      customerId: selectedCustomer?.id || 'WALK-IN',
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone,
      doctorName: finalDoctorName,
      doctorRegNo: finalDoctorRegNo,
      collectedBy: finalCollectedBy,
      patientRelation: collectedByRelation,
      patientName: finalCustomerName,
      items: cart,
      subTotal: rawSubTotal,
      discountTotal: totalDiscount,
      taxableAmount,
      cgst,
      sgst,
      igst: 0,
      roundOff,
      grandTotal,
      paymentMethod,
      paymentStatus: paymentMethod === 'Credit' ? 'Credit' : 'Paid',
      cashierName: 'Chief Pharmacist',
      pharmacistName: 'Registered Pharmacist',
      prescriptionRequired: hasScheduleH,
      upiRef: (paymentMethod === 'UPI' || paymentMethod === 'Split') ? upiRef : undefined
    };

    // Enqueue for automatic cloud upload when network reconnects
    enqueueOfflineTransaction('INVOICE', {
      ...billPayload,
      id: offlineInv.id,
      invoiceNumber: offlineInv.invoiceNumber,
      date: offlineInv.date
    });

    posSound.playCheckoutSuccess();
    showToast(`⚡ Emergency Offline Bill #${offlineInv.invoiceNumber} Saved! (${pendingRecords.length + 1} queued for auto-upload)`, 'success');
    setLastCompletedInvoice(offlineInv);
    onBillCompleted(offlineInv);
    setCart([]);
    handleUnlinkCustomer();
    setTenderedCash('');
    setUpiRef('');
    setIsProcessing(false);
  };

  const handleQuickAddPreset = (presetIndex: number) => {
    const item = FAST_MOVING_PRESETS[presetIndex];
    if (!item) return;
    const found =
      searchResults.find(m => m.name.toLowerCase().includes(item.match.toLowerCase())) ||
      sampleCatalog.find(m => m.name.toLowerCase().includes(item.match.toLowerCase()));
    if (found) {
      const batch = getFefoBatch(found);
      addToCart(found, batch);
      posSound.playBeepSuccess();
      showToast(`⚡ Added ${found.name}`, 'success');
    } else {
      setSearchQuery(item.match);
    }
  };

  // Windows Desktop (.EXE) EXCLUSIVE 99% Mouse-Free POS Keyboard Engine
  // Strictly inactive on Web & Mobile browsers.
  const exePosKeyRef = useRef({
    cart,
    selectedCartIndex,
    paymentMethod,
    customerMode,
    heldBills,
    lastCompletedInvoice,
    barcodeInput,
    shortcutMap,
    hasModalOpen: false,
    handleCompleteSale,
    handleHoldBill,
    resumeBill,
    updateQuantity,
    removeFromCart,
    handleQuickAddPreset,
    onOpenReceipt
  });
  exePosKeyRef.current = {
    cart,
    selectedCartIndex,
    paymentMethod,
    customerMode,
    heldBills,
    lastCompletedInvoice,
    barcodeInput,
    shortcutMap,
    hasModalOpen: Boolean(
      isNewCustomerModalOpen ||
      isReturnModalOpen ||
      isCameraModalOpen ||
      isSubstitutesModalOpen ||
      isScannerSetupOpen ||
      isLabelStudioOpen ||
      showCustomerQrModal
    ),
    handleCompleteSale,
    handleHoldBill,
    resumeBill,
    updateQuantity,
    removeFromCart,
    handleQuickAddPreset,
    onOpenReceipt
  };

  // Initial mount focus only (never steal focus when user clicks/types in other fields or App re-renders)
  useEffect(() => {
    const t = window.setTimeout(() => {
      const ae = document.activeElement as HTMLElement | null;
      if (!ae || ae === document.body) {
        barcodeInputRef.current?.focus({ preventScroll: true });
      }
    }, 40);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!isDesktopElectron) return;

    const focusBarcode = () => {
      setTimeout(() => {
        barcodeInputRef.current?.focus({ preventScroll: true });
        barcodeInputRef.current?.select();
      }, 15);
    };

    const openInlineQtyEditor = (idx: number) => {
      const targetItem = exePosKeyRef.current.cart[idx];
      if (!targetItem) return;
      setSelectedCartIndex(idx);
      setEditingCartQtyIdx(idx);
      setEditingCartQtyVal(String(targetItem.quantity));
      setTimeout(() => {
        cartQtyInputRef.current?.focus();
        cartQtyInputRef.current?.select();
      }, 15);
    };

    const handlePosKeyDown = (e: KeyboardEvent) => {
      const state = exePosKeyRef.current;
      const km = state.shortcutMap;
      const target = e.target as HTMLElement | null;
      const isTextInput =
        Boolean(target) &&
        (target!.tagName === 'INPUT' || target!.tagName === 'TEXTAREA' || target!.tagName === 'SELECT');
      const isEmptyBarcodeInput = Boolean(target?.hasAttribute('data-barcode-input')) && !state.barcodeInput.trim();

      if (e.key === 'Escape') {
        if (editingCartQtyIdx !== null) { setEditingCartQtyIdx(null); focusBarcode(); return; }
        if (isLabelStudioOpen) { setIsLabelStudioOpen(false); focusBarcode(); return; }
        if (isScannerSetupOpen) { setIsScannerSetupOpen(false); focusBarcode(); return; }
        if (isCameraModalOpen) { setIsCameraModalOpen(false); focusBarcode(); return; }
        if (isSubstitutesModalOpen) { setIsSubstitutesModalOpen(false); focusBarcode(); return; }
        if (showCustomerQrModal) { setShowCustomerQrModal(false); focusBarcode(); return; }
        if (isReturnModalOpen) { setIsReturnModalOpen(false); focusBarcode(); return; }
        if (isNewCustomerModalOpen) { setIsNewCustomerModalOpen(false); focusBarcode(); return; }
        setSelectedCartIndex(-1);
        focusBarcode();
        return;
      }

      if (state.hasModalOpen) return;

      // Instant Millisecond Billing & 1-Key Payment+Print Macros
      if (matchesShortcut(e, km.pos_instant_cash_bill)) {
        e.preventDefault();
        void state.handleCompleteSale('THERMAL', 'Cash');
        return;
      }
      if (matchesShortcut(e, km.pos_instant_upi_bill)) {
        e.preventDefault();
        void state.handleCompleteSale('THERMAL', 'UPI');
        return;
      }
      if (matchesShortcut(e, km.pos_reprint_last)) {
        e.preventDefault();
        if (state.lastCompletedInvoice) {
          state.onOpenReceipt(state.lastCompletedInvoice);
        } else {
          showToast('No completed bill yet to reprint.', 'info');
        }
        return;
      }
      if (matchesShortcut(e, km.pos_bill_thermal) || matchesShortcut(e, km.pos_bill_thermal_alt)) {
        e.preventDefault();
        void state.handleCompleteSale('THERMAL');
        return;
      }
      if (matchesShortcut(e, km.pos_bill_a4)) {
        e.preventDefault();
        void state.handleCompleteSale('A4');
        return;
      }
      if (matchesShortcut(e, km.pos_bill_save_only)) {
        e.preventDefault();
        void state.handleCompleteSale('NONE');
        return;
      }

      // 1-Key Quick-Add Fast-Moving Medicines (Ctrl+1 .. Ctrl+6)
      for (let i = 0; i < 6; i++) {
        if (matchesShortcut(e, km[`pos_quick_add_${i + 1}`])) {
          e.preventDefault();
          state.handleQuickAddPreset(i);
          return;
        }
      }

      // Focus & Action Keys
      if (matchesShortcut(e, km.pos_focus_barcode)) {
        e.preventDefault();
        focusBarcode();
        return;
      }
      if (matchesShortcut(e, km.pos_focus_search)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (matchesShortcut(e, km.pos_focus_customer)) {
        e.preventDefault();
        if (state.customerMode === 'walkin') {
          setCustomerMode('registered');
        }
        setTimeout(() => {
          customerInputRef.current?.focus();
          customerInputRef.current?.select();
        }, 25);
        return;
      }
      if (matchesShortcut(e, km.pos_focus_doctor)) {
        e.preventDefault();
        doctorInputRef.current?.focus();
        doctorInputRef.current?.select();
        return;
      }
      if (matchesShortcut(e, km.pos_focus_discount)) {
        e.preventDefault();
        globalDiscountInputRef.current?.focus();
        globalDiscountInputRef.current?.select();
        return;
      }
      if (matchesShortcut(e, km.pos_cycle_payment)) {
        e.preventDefault();
        const modes: Array<'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split'> = ['Cash', 'UPI', 'Card', 'Credit', 'Split'];
        const next = modes[(modes.indexOf(state.paymentMethod) + 1) % modes.length];
        setPaymentMethod(next);
        showToast(`Payment Mode: ${next}`, 'info');
        return;
      }
      if (matchesShortcut(e, km.pos_focus_cash)) {
        e.preventDefault();
        setPaymentMethod('Cash');
        setTimeout(() => {
          tenderedCashInputRef.current?.focus();
          tenderedCashInputRef.current?.select();
        }, 20);
        return;
      }
      if (matchesShortcut(e, km.pos_hold_bill)) {
        e.preventDefault();
        if (state.cart.length > 0) state.handleHoldBill();
        return;
      }
      if (matchesShortcut(e, km.pos_sales_return)) {
        e.preventDefault();
        setIsReturnModalOpen(true);
        return;
      }
      if (matchesShortcut(e, km.pos_clear_cart)) {
        e.preventDefault();
        if (state.cart.length > 0) {
          setCart([]);
          setSelectedCartIndex(-1);
          showToast(`Cart Cleared [${km.pos_clear_cart}]`, 'info');
          focusBarcode();
        }
        return;
      }

      if (matchesShortcut(e, km.pos_pay_cash)) { e.preventDefault(); setPaymentMethod('Cash'); showToast('Payment: Cash', 'info'); return; }
      if (matchesShortcut(e, km.pos_pay_upi)) { e.preventDefault(); setPaymentMethod('UPI'); showToast('Payment: UPI', 'info'); return; }
      if (matchesShortcut(e, km.pos_pay_card)) { e.preventDefault(); setPaymentMethod('Card'); showToast('Payment: Card', 'info'); return; }
      if (matchesShortcut(e, km.pos_pay_credit)) { e.preventDefault(); setPaymentMethod('Credit'); showToast('Payment: Credit', 'info'); return; }
      if (matchesShortcut(e, km.pos_toggle_walkin)) {
        e.preventDefault();
        const nextMode = state.customerMode === 'walkin' ? 'registered' : 'walkin';
        setCustomerMode(nextMode);
        showToast(`Customer: ${nextMode === 'walkin' ? 'Walk-In' : 'Registered'}`, 'info');
        return;
      }
      if (matchesShortcut(e, km.pos_resume_held)) {
        e.preventDefault();
        if (state.heldBills.length > 0) {
          state.resumeBill(state.heldBills[state.heldBills.length - 1].id);
        }
        return;
      }
      if (matchesShortcut(e, km.pos_open_stickers)) {
        e.preventDefault();
        setIsLabelStudioOpen(true);
        return;
      }
      if (matchesShortcut(e, km.pos_cart_next) && state.cart.length > 0) {
        e.preventDefault();
        setSelectedCartIndex(prev => (prev < state.cart.length - 1 ? prev + 1 : 0));
        return;
      }
      if (matchesShortcut(e, km.pos_cart_prev) && state.cart.length > 0) {
        e.preventDefault();
        setSelectedCartIndex(prev => (prev > 0 ? prev - 1 : state.cart.length - 1));
        return;
      }
      if (matchesShortcut(e, km.pos_quick_qty) && state.cart.length > 0) {
        e.preventDefault();
        const activeIdx = state.selectedCartIndex >= 0 && state.selectedCartIndex < state.cart.length
          ? state.selectedCartIndex
          : state.cart.length - 1;
        openInlineQtyEditor(activeIdx);
        return;
      }

      // Ultra-Fast Numpad + / - / * / Del on empty Barcode Box OR outside inputs (zero conflict with barcode scanners)
      if (state.cart.length > 0 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const activeIdx = state.selectedCartIndex >= 0 && state.selectedCartIndex < state.cart.length
          ? state.selectedCartIndex
          : state.cart.length - 1;
        const activeItem = state.cart[activeIdx];
        if (!activeItem) return;

        const isNumpadSpeed =
          (e.code === 'NumpadAdd' || e.code === 'NumpadSubtract' || e.code === 'NumpadMultiply') &&
          (!isTextInput || isEmptyBarcodeInput);

        if (isNumpadSpeed || (!isTextInput && (e.key === '+' || e.key === '=' || e.key === 'ArrowRight' || e.key === '-' || e.key === 'ArrowLeft' || e.key === '*' || e.key === 'Delete')) || (isEmptyBarcodeInput && e.key === 'Delete')) {
          if (e.code === 'NumpadAdd' || e.key === '+' || e.key === '=' || e.key === 'ArrowRight') {
            e.preventDefault();
            setSelectedCartIndex(activeIdx);
            state.updateQuantity(activeIdx, activeItem.quantity + 1);
            posSound.playBeepSuccess();
            return;
          }
          if (e.code === 'NumpadSubtract' || e.key === '-' || e.key === 'ArrowLeft') {
            e.preventDefault();
            setSelectedCartIndex(activeIdx);
            state.updateQuantity(activeIdx, activeItem.quantity - 1);
            return;
          }
          if (e.code === 'NumpadMultiply' || e.key === '*') {
            e.preventDefault();
            openInlineQtyEditor(activeIdx);
            return;
          }
          if (e.key === 'Delete') {
            e.preventDefault();
            state.removeFromCart(activeIdx);
            setSelectedCartIndex(prev => Math.max(-1, prev - 1));
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', handlePosKeyDown);
    window.addEventListener('pos-focus-barcode', focusBarcode);
    return () => {
      window.removeEventListener('keydown', handlePosKeyDown);
      window.removeEventListener('pos-focus-barcode', focusBarcode);
    };
  }, [
    isDesktopElectron,
    editingCartQtyIdx,
    isLabelStudioOpen,
    isScannerSetupOpen,
    isCameraModalOpen,
    isSubstitutesModalOpen,
    showCustomerQrModal,
    isReturnModalOpen,
    isNewCustomerModalOpen
  ]);

  // 10. Load & Process Sales Return
  useEffect(() => {
    if (!isReturnModalOpen) return;
    fetch('/api/invoices')
      .then(r => (r.ok ? r.json() : []))
      .then(invs => {
        if (Array.isArray(invs)) setRecentReturnInvoices(invs.slice(0, 8));
      })
      .catch(() => {});
  }, [isReturnModalOpen]);

  const selectInvoiceForReturn = (found: any) => {
    setReturnOriginalInvoice(found);
    setReturnInvoiceNumber(found.invoiceNumber || '');
    const initialSelection: Record<string, number> = {};
    const items = Array.isArray(found.items) ? found.items : [];
    items.forEach((it: any, idx: number) => {
      const key = `${it.batchNumber || it.batchNo || 'NOBAT'}_${idx}`;
      // Default to 1 if single line item on invoice, otherwise 0 so cashier picks exact items quickly
      initialSelection[key] = items.length === 1 ? Math.max(1, Number(it.quantity ?? it.qty) || 1) : 0;
    });
    setReturnItemsSelection(initialSelection);
  };

  const handleFetchReturnInvoice = async (overrideNo?: string) => {
    const queryNo = String(overrideNo ?? returnInvoiceNumber).trim();
    if (!queryNo) return;
    try {
      const res = await fetch('/api/invoices');
      if (res.ok) {
        const invs = await res.json();
        const found =
          invs.find((i: any) => String(i.invoiceNumber || '').trim().toLowerCase() === queryNo.toLowerCase()) ||
          invs.find((i: any) => String(i.invoiceNumber || '').trim().toLowerCase().endsWith(queryNo.toLowerCase()));
        if (found) {
          selectInvoiceForReturn(found);
        } else {
          alert(`Invoice #${queryNo} not found.`);
        }
      }
    } catch {
      alert('Error fetching invoice for return.');
    }
  };

  const handleExecuteReturn = async () => {
    if (!returnOriginalInvoice) return;
    const origItems = Array.isArray(returnOriginalInvoice.items) ? returnOriginalInvoice.items : [];
    const itemsToReturn: any[] = [];
    let calculatedRefund = 0;

    const origSubTotal = Number(returnOriginalInvoice.subTotal) || origItems.reduce((s: number, it: any) => s + (Number(it.quantity ?? it.qty) || 1) * (Number(it.rate ?? it.mrp) || 0), 0);
    const origGrand = Number(returnOriginalInvoice.grandTotal) || origSubTotal;
    const taxAndDiscountFactor = origSubTotal > 0 ? origGrand / origSubTotal : 1;

    origItems.forEach((it: any, idx: number) => {
      const batchCode = it.batchNumber || it.batchNo || 'NOBAT';
      const key = `${batchCode}_${idx}`;
      const qty = returnItemsSelection[key] || 0;
      if (qty > 0) {
        const itemRate = Number(it.rate ?? it.mrp) || 0;
        const itemDiscPct = Number(it.discountPercent) || 0;
        const netUnitAmt = qty * itemRate * (1 - itemDiscPct / 100);
        const refund = Math.round(netUnitAmt * taxAndDiscountFactor * 100) / 100;
        calculatedRefund += refund;
        itemsToReturn.push({
          medicineId: it.medicineId,
          name: it.name || it.medicineName || 'Medicine',
          batchNumber: it.batchNumber || it.batchNo || '',
          quantity: qty,
          rate: itemRate,
          refundAmount: refund
        });
      }
    });

    if (itemsToReturn.length === 0) {
      alert('Please specify quantity to return for at least one item.');
      return;
    }

    setIsProcessingReturn(true);
    try {
      const res = await fetch('/api/sales/return', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: returnOriginalInvoice.invoiceNumber,
          itemsToReturn,
          reason: returnReason,
          condition: returnCondition,
          refundMode: returnRefundMode,
          refundAmount: origGrand > 0 ? Math.min(origGrand, Math.round(calculatedRefund * 100) / 100) : Math.round(calculatedRefund * 100) / 100
        })
      });

      const result = await res.json().catch(() => ({}));
      if (res.ok && result.success !== false) {
        posSound.playBeepSuccess();
        showToast(result.message || `✓ Return #${result.returnNumber || ''} processed & restocked!`, 'success');
        void fetchLiveCatalog(searchQuery);
        setIsReturnModalOpen(false);
        setReturnOriginalInvoice(null);
        setReturnInvoiceNumber('');
      } else {
        posSound.playBeepError();
        alert(`Return failed: ${result.message || result.error || `HTTP ${res.status}`}`);
      }
    } catch (err) {
      alert('Failed to process return: ' + String(err));
    } finally {
      setIsProcessingReturn(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:gap-2 lg:flex-1 lg:min-h-0 lg:overflow-hidden relative">
      {/* Top Banner Toolbar */}
      <div className="shrink-0 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 bg-white px-3 py-2 lg:py-1.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-teal-50 flex items-center justify-center border border-teal-200 text-[#008F91] shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-black text-[#003F46] leading-tight">Smart POS Billing Terminal</h2>
            <p className="text-[10px] text-slate-500 hidden xl:block truncate">
              High-speed barcode scanner, intelligent patient search, auto-loaded history &amp; compliant GSTR billing.
            </p>
          </div>
        </div>

        {/* Live Automatic Real-Time Date & Clock Badge */}
        <div className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200 rounded-xl shadow-2xs">
          <div className="relative flex items-center justify-center shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping absolute" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 relative" />
          </div>
          <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <div className="flex items-center gap-1 font-mono text-[11px] whitespace-nowrap">
            <span className="font-bold text-slate-800">{liveDateFormatted}</span>
            <span className="text-slate-300 font-bold">•</span>
            <span className="font-black text-[#003F46] bg-white px-1.5 py-0.2 rounded border border-emerald-200 shadow-2xs">
              {liveTimeFormatted}
            </span>
          </div>
          <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-black tracking-wider uppercase shrink-0">
            LIVE
          </span>
        </div>

        {/* Offline Status & Auto-Sync Engine Banner */}
        {!isOnline ? (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl shadow-2xs text-amber-950">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-amber-900">⚠️ 24h Emergency POS (Stale Cached Stock{snapshotTimeUtc ? `: ${new Date(snapshotTimeUtc).toLocaleTimeString('en-IN')}` : ''})</span>
              <span className="text-amber-400 font-bold">•</span>
              <span className="text-[11px] font-semibold text-slate-700">
                Remaining:{' '}
                <span className={`font-mono font-black ${isGraceExpired ? 'text-red-600 animate-pulse' : 'text-amber-900'}`}>
                  {graceTimeRemainingFormatted}
                </span>
              </span>
              {pendingRecords.length > 0 && (
                <>
                  <span className="text-amber-400 font-bold">•</span>
                  <span className="text-[10px] bg-amber-200 text-amber-950 font-bold px-1.5 py-0.2 rounded font-mono">
                    {pendingRecords.length} Queued
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => triggerManualSync()}
              disabled={isSyncing}
              className="px-2 py-0.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs ml-1"
              title="Test connection and sync immediately"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${isSyncing ? 'animate-spin text-amber-600' : 'text-amber-600'}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          </div>
        ) : isSyncing || pendingRecords.length > 0 ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200 rounded-xl shadow-2xs text-blue-900 shrink-0">
            <RefreshCw className="w-3 h-3 text-blue-600 animate-spin shrink-0" />
            <div className="text-[11px] font-bold">
              Auto-Uploading {pendingRecords.length} Offline {pendingRecords.length === 1 ? 'Bill' : 'Bills'} to Server...
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 shadow-2xs text-[11px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Cloud Sync Active</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {heldBills.length > 0 && (
            <div className="flex items-center gap-1.5 bg-amber-50 px-2 py-0.5 rounded-xl border border-amber-200 text-xs">
              <span className="font-bold text-amber-800 text-[10px]">{heldBills.length} Held:</span>
              {heldBills.map(h => (
                <button
                  key={h.id}
                  onClick={() => resumeBill(h.id)}
                  className="px-2 py-0.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5 fill-amber-700" />
                  <span>{h.time}</span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              if (!canOperateBilling) {
                window.dispatchEvent(new CustomEvent('pharmaseven:open-renew-modal'));
                return;
              }
              setIsReturnModalOpen(true);
            }}
            disabled={!canOperateBilling}
            title={!canOperateBilling ? 'Locked in View-Only Mode until subscription renewal' : 'Process Sales Return'}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3 h-3 text-slate-500" />
            <span>Sales Return</span>
          </button>

          <button
            onClick={() => {
              if (!canOperateBilling) {
                window.dispatchEvent(new CustomEvent('pharmaseven:open-renew-modal'));
                return;
              }
              setIsNewCustomerModalOpen(true);
            }}
            disabled={!canOperateBilling}
            title={!canOperateBilling ? 'Locked in View-Only Mode until subscription renewal' : 'Register New Patient'}
            className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 font-bold rounded-xl text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <UserPlus className="w-3 h-3" />
            <span>+ New Patient</span>
          </button>
        </div>
      </div>

      {/* Main 12-Col Split Workspace (Viewport-Locked on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-2.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* LEFT SECTION: Search, Barcode & Medicine Inventory (7 Cols) */}
      <div className="lg:col-span-7 flex flex-col gap-3 lg:gap-2 lg:min-h-0 lg:h-full">
        {/* Barcode & Search Controls */}
        <div className="shrink-0 bg-white p-3 lg:p-2.5 rounded-2xl border border-slate-200 shadow-xs space-y-2 lg:space-y-1.5">
          {/* Top Barcode Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] px-1">
              <ScannerStatusBadge onClick={() => setIsScannerSetupOpen(true)} />

              <div className="flex items-center gap-2">
                {/* 13-Digit EAN Auto-Add Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !scannerConfig.autoAddEan13;
                    const updated = { ...scannerConfig, autoAddEan13: next };
                    setScannerConfig(updated);
                    localStorage.setItem('pharmaseven_scanner_config', JSON.stringify(updated));
                    showToast(next ? '⚡ Auto-Add on 13 Digits (ON)' : 'Manual Enter on EAN (OFF)', 'info');
                  }}
                  className={`text-[10px] px-2 py-0.5 rounded font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                    scannerConfig.autoAddEan13
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                  title="Auto-adds to cart immediately when 13 digits are scanned"
                >
                  <Zap className="w-3 h-3 text-[#FF8A00]" />
                  <span>Auto 13-Digit EAN</span>
                </button>

                {/* Sound Toggle */}
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`p-1 rounded-lg border transition-colors cursor-pointer ${
                    isSoundEnabled
                      ? 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
                      : 'bg-slate-100 text-slate-400 border-slate-200'
                  }`}
                  title={isSoundEnabled ? 'Sound alerts enabled' : 'Sound alerts muted'}
                >
                  {isSoundEnabled ? <Volume2 className="w-3.5 h-3.5 text-teal-700" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                </button>

                {/* Optical Camera Scan Button */}
                <button
                  type="button"
                  onClick={() => setIsCameraModalOpen(true)}
                  className="px-2.5 py-0.5 bg-gradient-to-r from-teal-50 to-emerald-50 hover:from-teal-100 hover:to-emerald-100 text-[#008F91] border border-teal-300 rounded font-bold text-[10px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                  title="Scan with laptop/phone camera"
                >
                  <Camera className="w-3 h-3 text-teal-600" />
                  <span>Camera Scan</span>
                </button>

                {/* Print Barcode Stickers Studio Button */}
                <button
                  type="button"
                  onClick={() => setIsLabelStudioOpen(true)}
                  className="px-2.5 py-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded font-bold text-[10px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                  title="Print customizable Thermal / A4 Barcode & 2D QR Stickers"
                >
                  <Printer className="w-3 h-3 text-teal-300" />
                  <span>Print Stickers</span>
                </button>

                {/* Scanner Setup Button */}
                <button
                  type="button"
                  onClick={() => setIsScannerSetupOpen(true)}
                  className="px-2.5 py-0.5 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-300 rounded font-bold text-[10px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                  title="Scanner Gun Setup, Live Hardware Diagnostics & Settings"
                >
                  <Sliders className="w-3 h-3 text-teal-600" />
                  <span>Scanner Setup</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleBarcodeSubmit} className="relative flex items-center">
              <Barcode className="w-4 h-4 text-teal-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={barcodeInputRef}
                data-barcode-input="true"
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData('text')?.trim();
                  if (pasted && pasted.length >= 3) {
                    e.preventDefault();
                    processBarcodeScan(pasted);
                  }
                }}
                placeholder="Scan EVM EWLS-126 / 2D / 1D Barcode or Enter EAN..."
                className="w-full pl-10 pr-10 py-2 lg:py-1.5 bg-teal-50/40 border-2 border-teal-300/80 rounded-xl text-xs font-mono text-slate-800 placeholder-teal-700/60 focus:outline-none focus:ring-2 focus:ring-[#008F91] focus:bg-white transition-all shadow-2xs"
              />
              {barcodeInput && (
                <button
                  type="button"
                  onClick={() => setBarcodeInput('')}
                  className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>

          {/* Bottom Medicine Brand / Salt Search Row */}
          <div className="space-y-1.5">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleMedicineSearchKeyDown}
                placeholder="Search medicine brand, salt composition (e.g. Paracetamol, Augmentin, Dolo)..."
                className="w-full pl-10 pr-10 py-2 lg:py-1.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008F91] focus:border-[#008F91] focus:bg-white transition-all shadow-2xs font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category / Status Filter Chips */}
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {[
                { id: 'ALL', label: 'All Items' },
                { id: 'FAST', label: '⚡ Fast Moving' },
                { id: 'OTC', label: 'OTC Only' },
                { id: 'GENERAL', label: '🧴 Cosmetics / General' },
                { id: 'SCHEDULE_H', label: 'Schedule H / H1' },
                { id: 'NEAR_EXPIRY', label: '⏳ Near Expiry' },
                { id: 'LOW_STOCK', label: '⚠️ Low Stock' }
              ].map(chip => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setActiveFilter(chip.id as any)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    activeFilter === chip.id
                      ? 'bg-[#008F91] text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Fast-Moving Medicines Quick 1-Click Pills */}
            <div className="px-2 py-1.5 bg-gradient-to-r from-teal-50/60 via-slate-50 to-emerald-50/60 rounded-xl border border-teal-100 flex items-center gap-2 overflow-x-auto text-xs">
              <span className="text-[10px] font-black text-[#003F46] uppercase shrink-0 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-[#FF8A00]" />
                <span>Quick Add:</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {FAST_MOVING_PRESETS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickAddPreset(idx)}
                    className="px-2 py-0.5 bg-white hover:bg-teal-50 text-slate-800 hover:text-[#008F91] border border-slate-200 hover:border-teal-300 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all shadow-2xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-2.5 h-2.5 text-[#008F91]" />
                    <span>{item.name}</span>
                    <span className="text-[#008F91] font-mono">{item.price}</span>
                    {isDesktopElectron && idx < 6 && shortcutMap[`pos_quick_add_${idx + 1}`] && (
                      <kbd className="text-[8px] px-1 py-0.2 bg-slate-900 text-amber-300 rounded font-mono">
                        {shortcutMap[`pos_quick_add_${idx + 1}`]}
                      </kbd>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Medicine Inventory Grid */}
        <div className="bg-white p-3 lg:p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Available Medicines &amp; Batches
              </span>
              <span className="text-[10px] font-bold bg-teal-50 text-[#008F91] px-2 py-0.5 rounded-full border border-teal-200">
                {getFilteredMedicines().length} medicines matching
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[58vh] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto pr-1">
            {getFilteredMedicines().map((med, idx) => {
              const isHighlighted = idx === highlightedMedicineIndex;
              const bestBatch = getFefoBatch(med);

              return (
                <div
                  key={med.id}
                  onClick={() => setHighlightedMedicineIndex(idx)}
                  className={`p-3 rounded-xl border transition-all flex flex-col justify-between group cursor-pointer ${
                    isHighlighted
                      ? 'border-[#008F91] ring-2 ring-[#008F91]/30 bg-teal-50/20 shadow-xs'
                      : 'border-slate-200 hover:border-teal-300 hover:shadow-xs bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        {isHighlighted && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#008F91] shrink-0 animate-ping" />
                        )}
                        <h4 className="text-xs font-bold text-slate-900 leading-snug group-hover:text-[#003F46] truncate">
                          {med.name}
                        </h4>
                      </div>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                          med.prescriptionCategory === 'Schedule H1'
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : med.prescriptionCategory === 'Schedule H'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {med.prescriptionCategory || 'OTC'}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{med.genericName}</p>

                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px]">
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded font-bold text-slate-700">
                          Rack: {med.rackNumber || 'A1'}
                        </span>
                        <span>GST: {med.gstRate || 12}%</span>
                      </div>

                      {/* Generic Substitute Trigger */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMedicineForSubstitutes(med);
                          setIsSubstitutesModalOpen(true);
                        }}
                        className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded font-bold text-[10px] flex items-center gap-1 transition-colors cursor-pointer"
                        title="Find Generic Substitutes with identical salt & lower price"
                      >
                        <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                        <span>Substitutes</span>
                      </button>
                    </div>
                  </div>

                  {/* Batches Selection */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1">
                    {med.batches && med.batches.map((b: any, bIdx: number) => {
                      const isExp = new Date(b.expiryDate) < getTrustedDate();
                      const daysLeft = Math.ceil((new Date(b.expiryDate).getTime() - getTrustedNowMs()) / (1000 * 60 * 60 * 24));
                      const isFefo = bestBatch?.batchNumber === b.batchNumber && !isExp;

                      return (
                        <div
                          key={bIdx}
                          className={`p-1.5 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                            isExp
                              ? 'bg-red-50/60 border-red-200 text-red-700 opacity-60'
                              : isFefo
                              ? 'bg-emerald-50/60 hover:bg-emerald-100/80 border-emerald-300 hover:border-emerald-400 cursor-pointer'
                              : 'bg-slate-50 hover:bg-teal-50 border-slate-200 hover:border-teal-300 cursor-pointer'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isExp) addToCart(med, b);
                          }}
                        >
                          <div>
                            <div className="font-mono font-bold text-[11px] text-slate-800 flex items-center gap-1">
                              <span>{b.batchNumber}</span>
                              {isFefo && (
                                <span className="text-[9px] bg-emerald-600 text-white font-black px-1.5 py-0.1 rounded uppercase">
                                  FEFO
                                </span>
                              )}
                              {isExp && <span className="ml-1 text-[9px] font-bold text-red-600">[EXPIRED]</span>}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                              <span>Exp: {b.expiryDate.slice(0, 7)}</span>
                              {!isExp && daysLeft <= 90 && (
                                <span className="text-amber-700 font-bold">({daysLeft}d left)</span>
                              )}
                              <span>•</span>
                              <span>{b.quantity} in stock</span>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-bold text-[#008F91] text-xs">₹{Number(b.rate).toFixed(2)}</div>
                            <span className="text-[9px] text-slate-400 line-through">₹{Number(b.mrp).toFixed(2)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT SECTION: Cart, Customer Recognition, Prescription & Checkout (5 Cols) */}
      <div className="lg:col-span-5 flex flex-col gap-3 lg:gap-2 lg:min-h-0 lg:h-full">
        {/* Customer Recognition & Smart Auto-load Panel */}
        <div className="shrink-0 bg-white p-3 lg:p-2.5 rounded-2xl border border-slate-200 shadow-xs space-y-2 lg:space-y-1.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#008F91]" />
              Customer Recognition
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setCustomerMode('walkin');
                  handleUnlinkCustomer();
                }}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  customerMode === 'walkin' ? 'bg-[#003F46] text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Walk-In
              </button>
              <button
                onClick={() => setCustomerMode('registered')}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                  customerMode === 'registered' ? 'bg-[#008F91] text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Registered Search
              </button>
            </div>
          </div>

          {/* MODE 1: Registered Customer Smart Search with Debounce & Keyboard Nav */}
          {customerMode === 'registered' && !selectedCustomer && (
            <div className="relative space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={customerInputRef}
                  type="text"
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  onKeyDown={handleCustomerKeyDown}
                  placeholder="Search name (e.g. Su -> Suraj, Sujal), mobile (+91..), bill #..."
                  className="w-full pl-9 pr-14 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:ring-2 focus:ring-[#008F91] transition-all"
                  autoFocus
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {isSearchingCustomers && (
                    <div className="w-3.5 h-3.5 border-2 border-[#008F91] border-t-transparent rounded-full animate-spin" />
                  )}
                  {customerSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerSearchQuery('');
                        setCustomerSearchResults([]);
                        setIsCustomerDropdownOpen(false);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Quick-Select Recent Customers Chips (When search box is empty or initial) */}
              {!customerSearchQuery && allCustomers.length > 0 && (
                <div className="pt-0.5 flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-500 no-scrollbar">
                  <span className="text-[10px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" /> Quick Select:
                  </span>
                  {allCustomers.slice(0, 4).map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCustomer(c)}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-300 border border-slate-200 rounded-full text-[10px] font-semibold truncate transition-colors cursor-pointer shrink-0"
                      title={`${c.name} (${c.phone || ''})`}
                    >
                      {c.name.split(' ')[0]} {c.phone ? `(${c.phone.slice(-4)})` : ''}
                    </button>
                  ))}
                </div>
              )}

              {/* Autocomplete Dropdown with Walk-in Quick Option & 0ms Matching */}
              {isCustomerDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-50 max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {/* Top Action 1: 1-Click "Bill as Walk-In" with Typed Name */}
                  {customerSearchQuery.trim() && (
                    <div
                      onMouseDown={() => {
                        const entered = customerSearchQuery.trim();
                        setCustomerMode('walkin');
                        setCustomerName(entered);
                        setIsCustomerDropdownOpen(false);
                        setCustomerSearchQuery('');
                        showToast(`⚡ Walk-in set to "${entered}"`, 'info');
                      }}
                      className="p-2.5 bg-gradient-to-r from-amber-50 to-orange-50/70 border-b border-amber-200 text-amber-950 font-semibold flex items-center justify-between hover:bg-amber-100/80 transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-2 text-xs">
                        <Zap className="w-4 h-4 text-amber-600 fill-amber-500 shrink-0" />
                        <span>Bill as Walk-in: <strong className="font-bold underline text-amber-900">"{customerSearchQuery.trim()}"</strong></span>
                      </span>
                      <span className="text-[9px] bg-amber-200/90 text-amber-900 font-bold px-2 py-0.5 rounded-full group-hover:bg-amber-300">
                        Shift+Enter / Click ↵
                      </span>
                    </div>
                  )}

                  {/* Matching Registered Customers List */}
                  {customerSearchResults.map((c, idx) => {
                    const isSelected = idx === highlightedIndex;
                    const due = Number(c.outstandingBalance) || 0;

                    return (
                      <div
                        key={c.id}
                        onMouseDown={() => handleSelectCustomer(c)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        className={`p-2.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected ? 'bg-teal-50/90 text-teal-950' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            {renderHighlightedText(c.name, customerSearchQuery)}
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-slate-100 text-slate-600">
                              {c.customerType || 'Regular'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="font-mono">{renderHighlightedText(c.phone || '', customerSearchQuery)}</span>
                            {c.allergies && c.allergies !== 'None' && (
                              <span className="text-red-600 font-bold text-[10px]">⚠️ {c.allergies}</span>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className={`text-[10px] font-bold block ${due > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {due > 0 ? `₹${due.toFixed(2)} Due` : '✓ Clear'}
                          </span>
                          <span className="text-[9px] text-slate-400">Limit: ₹{Number(c.creditLimit).toFixed(0)}</span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Empty state: prompt to quick register */}
                  {customerSearchResults.length === 0 && customerSearchQuery.trim() && (
                    <div
                      onMouseDown={() => {
                        const entered = customerSearchQuery.trim();
                        const isDigits = /^[0-9+ ]+$/.test(entered);
                        if (isDigits) {
                          setCustomerPhone(entered);
                          setCustomerName('');
                        } else {
                          setCustomerName(entered);
                          setCustomerPhone('');
                        }
                        setCustomerMode('walkin');
                        setIsCustomerDropdownOpen(false);
                        setCustomerSearchQuery('');
                      }}
                      className="p-3 text-center text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-[#008F91] mx-auto mb-1" />
                      <span>No registered customer found. Click to <strong>Enter as Walk-in Customer</strong>.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 2: Smart Customer Auto-Loaded Profile Strip */}
          {selectedCustomer && (
            <div className="p-3 bg-gradient-to-br from-teal-50/70 to-slate-50 rounded-xl border border-teal-200 text-xs space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-sm text-[#003F46]">{selectedCustomer.name}</h4>
                    <span className="text-[10px] bg-teal-100 text-teal-800 font-bold px-1.5 py-0.2 rounded">
                      {selectedCustomer.customerType || 'Regular'}
                    </span>
                    {selectedCustomer.discountPercent ? (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                        {selectedCustomer.discountPercent}% Disc
                      </span>
                    ) : null}
                  </div>
                  <div className="text-slate-600 text-[11px] flex items-center gap-3 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" /> {selectedCustomer.phone}
                    </span>
                    {selectedCustomer.address && (
                      <span className="flex items-center gap-1 truncate max-w-[150px]">
                        <MapPin className="w-3 h-3 text-slate-400" /> {selectedCustomer.address}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsEditingCustomer(!isEditingCustomer)}
                    className="p-1 text-slate-500 hover:text-[#008F91] rounded cursor-pointer"
                    title="Edit customer details"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleUnlinkCustomer}
                    className="p-1 text-slate-400 hover:text-red-500 rounded cursor-pointer"
                    title="Change / Unlink customer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Credit & Allergy Alerts */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-100 text-[11px]">
                <span className="text-slate-600">
                  Credit Limit: <strong>₹{Number(selectedCustomer.creditLimit || 5000).toFixed(2)}</strong>
                </span>
                <span className={`font-bold ${Number(selectedCustomer.outstandingBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  Due: ₹{Number(selectedCustomer.outstandingBalance || 0).toFixed(2)}
                </span>
              </div>

              {selectedCustomer.allergies && selectedCustomer.allergies !== 'None' && (
                <div className="p-1.5 bg-red-100/70 border border-red-300 rounded text-red-800 font-bold text-[10px] flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3 text-red-600 shrink-0" />
                  <span>Allergy Warning: {selectedCustomer.allergies}</span>
                </div>
              )}

              {/* Frequent Medications 1-Click Refill Strip */}
              {selectedCustomer.frequentMedicines && selectedCustomer.frequentMedicines.length > 0 && (
                <div className="pt-1.5 border-t border-teal-100">
                  <span className="text-[10px] text-slate-500 font-bold block mb-1">
                    Previous Prescriptions &amp; Frequent Medicines:
                  </span>
                  <div className="flex flex-wrap gap-1 max-h-14 overflow-y-auto pr-0.5">
                    {selectedCustomer.frequentMedicines.map((m, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          const catalogMatch = searchResults.find(s => s.name.toLowerCase().includes(m.name.toLowerCase())) ||
                            sampleCatalog.find(s => s.name.toLowerCase().includes(m.name.toLowerCase()));
                          if (catalogMatch && catalogMatch.batches && catalogMatch.batches[0]) {
                            addToCart(catalogMatch, catalogMatch.batches[0]);
                          } else {
                            setSearchQuery(m.name);
                          }
                        }}
                        className="px-2 py-0.5 bg-white border border-teal-300 hover:bg-teal-50 text-teal-800 text-[10px] font-bold rounded-md flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>{m.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: Walk-in Quick Inputs & Convert Option */}
          {customerMode === 'walkin' && !selectedCustomer && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name (e.g. Ramesh Pawar)"
                    className="w-full pl-8 pr-7 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91] font-medium"
                  />
                  {customerName && (
                    <button
                      type="button"
                      onClick={() => setCustomerName('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Mobile (+91...) (Optional)"
                    className="w-full pl-8 pr-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                  />
                </div>
              </div>

              {/* Quick Walk-in Tags & Live Indicator */}
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1 overflow-x-auto text-[10px] text-slate-400">
                  <span className="font-semibold">Quick:</span>
                  {['Cash Customer', 'Quick OTC', 'Local Resident'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setCustomerName(tag)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                {customerName.trim() && (
                  <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                    ✓ Invoice: {customerName.trim()}
                  </span>
                )}
              </div>

              {customerName.trim() && customerPhone.trim() && (
                <button
                  type="button"
                  onClick={handleConvertWalkin}
                  className="w-full py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Register this Patient &amp; Save History</span>
                </button>
              )}
            </div>
          )}

          {/* FAMILY MEMBER / COLLECTED BY SELECTOR */}
          <div className="px-2 py-1.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-700 flex items-center gap-1 shrink-0 whitespace-nowrap">
                <Users className="w-3 h-3 text-[#008F91]" />
                <span>Collected By:</span>
              </span>

              {/* Quick Relationship Pills */}
              <div className="flex-1 flex items-center gap-1 overflow-x-auto text-[10px] no-scrollbar">
                {[
                  { key: 'Self', label: '👤 Self' },
                  { key: 'Father', label: '👨 Father' },
                  { key: 'Mother', label: '👩 Mother' },
                  { key: 'Spouse', label: '💍 Spouse' },
                  { key: 'Son', label: '👦 Son' },
                  { key: 'Daughter', label: '👧 Daughter' },
                  { key: 'Brother/Sister', label: '🧑‍🤝‍🧑 Brother / Sister' },
                  { key: 'Caretaker', label: '🩺 Caretaker' },
                  { key: 'Other', label: '✏️ Other' }
                ].map(rel => (
                  <button
                    key={rel.key}
                    type="button"
                    onClick={() => {
                      setCollectedByRelation(rel.key);
                      if (rel.key === 'Self') setCollectedByName('');
                    }}
                    className={`px-1.5 py-0.5 rounded-md font-bold transition-all cursor-pointer shrink-0 ${
                      collectedByRelation === rel.key
                        ? 'bg-[#008F91] text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {rel.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Inline Name Field & Clarification if Family Member Selected */}
            {collectedByRelation !== 'Self' && (
              <div className="p-2 bg-amber-50/70 rounded-lg border border-amber-200 space-y-1.5 animate-in fade-in">
                <div className="flex items-center gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={collectedByName}
                      onChange={(e) => setCollectedByName(e.target.value)}
                      placeholder={`Representative Name (e.g. Rahul Sharma - ${collectedByRelation})`}
                      className="w-full px-2.5 py-1 bg-white border border-amber-300 rounded-md text-[11px] font-medium focus:ring-1 focus:ring-[#008F91] focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCollectedByRelation('Self');
                      setCollectedByName('');
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                    title="Reset to Self"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[10px] text-amber-900 font-semibold flex items-center justify-between">
                  <span>
                    🏷️ On Bill: Patient: <strong>{selectedCustomer ? selectedCustomer.name : customerName || 'Walk-in'}</strong> (Collected by: <strong>{collectedByName.trim() || collectedByRelation}</strong>)
                  </span>
                  <span className="text-[9px] text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded font-mono">
                    Relation: {collectedByRelation}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Prescribing Doctor Details (Optional for Walk-In, Real-Time Autocomplete) */}
          <div className={`px-2 py-1.5 rounded-xl border text-xs space-y-1 transition-colors relative ${
            hasScheduleH && customerMode !== 'walkin' && selectedCustomer
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-slate-50/90 border-slate-200'
          }`}>
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="font-semibold text-slate-700 flex items-center gap-1 text-[11px] flex-wrap">
                <Stethoscope className="w-3 h-3 text-teal-700 shrink-0" />
                <span>Doctor</span>
                {hasScheduleH ? (
                  <span className="text-amber-700 font-bold text-[10px] bg-amber-50 px-1.5 py-0.2 rounded-md border border-amber-200">
                    *Rx Req (Sch H)
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold text-[10px] bg-emerald-50 px-1.5 py-0.2 rounded-md border border-emerald-200">
                    ✓ Optional
                  </span>
                )}
                {allDoctors.length > 0 && (
                  <div className="flex items-center gap-1 text-[10px] ml-1">
                    {allDoctors.slice(0, 2).map(d => {
                      const shortName = d.name.split(',')[0].trim();
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setDoctorName(d.name);
                            setDoctorRegNo(d.regNo || '');
                            setDoctorSearchQuery('');
                            setIsDoctorDropdownOpen(false);
                          }}
                          className={`px-1.5 py-0.2 rounded border text-[10px] font-semibold transition-all cursor-pointer truncate max-w-[92px] ${
                            doctorName === d.name
                              ? 'bg-[#003F46] text-white border-[#003F46] shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:text-teal-800'
                          }`}
                          title={`${d.name}${d.regNo ? ` (${d.regNo})` : ''}`}
                        >
                          {shortName}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {doctorName && (
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorName('');
                      setDoctorRegNo('');
                      setDoctorSearchQuery('');
                    }}
                    className="px-1.5 py-0.2 rounded bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 hover:border-rose-200 text-[10px] font-semibold transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsAddDoctorModalOpen(true)}
                  className="text-[10px] text-[#008F91] hover:underline font-bold flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  <span>+ Doctor</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 relative">
              <div className="relative sm:col-span-8">
                <input
                  ref={doctorInputRef}
                  type="text"
                  value={doctorSearchQuery || doctorName}
                  onChange={(e) => {
                    setDoctorSearchQuery(e.target.value);
                    setDoctorName(e.target.value);
                  }}
                  onKeyDown={handleDoctorKeyDown}
                  placeholder="Search Doctor (e.g. Gupta, Joshi)..."
                  className="w-full px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:ring-1 focus:ring-[#008F91] focus:border-[#008F91] focus:outline-hidden"
                />
                {isDoctorDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-slate-200 z-50 max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {/* 1-Click Set Custom Doctor Name */}
                    {doctorSearchQuery.trim() && (
                      <div
                        onMouseDown={() => {
                          const customDoc = doctorSearchQuery.trim();
                          setDoctorName(customDoc.startsWith('Dr.') ? customDoc : `Dr. ${customDoc}`);
                          setDoctorSearchQuery('');
                          setIsDoctorDropdownOpen(false);
                        }}
                        className="p-2 bg-teal-50/70 hover:bg-teal-100 text-[#008F91] font-bold cursor-pointer text-[11px] flex items-center gap-1.5"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Use "{doctorSearchQuery.trim()}" as Doctor</span>
                      </div>
                    )}

                    {doctorSearchResults.map((doc, dIdx) => (
                      <div
                        key={doc.id}
                        onMouseDown={() => {
                          setDoctorName(doc.name);
                          setDoctorRegNo(doc.regNo || '');
                          setDoctorSearchQuery('');
                          setIsDoctorDropdownOpen(false);
                        }}
                        onMouseEnter={() => setDoctorHighlightedIndex(dIdx)}
                        className={`p-2 cursor-pointer transition-colors ${
                          dIdx === doctorHighlightedIndex ? 'bg-teal-50 text-teal-950 font-medium' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-slate-900">{doc.name}</div>
                        <div className="text-[10px] text-slate-500">{doc.regNo || 'Reg Pending'} • {doc.specialization || 'General Practice'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={doctorRegNo}
                onChange={(e) => setDoctorRegNo(e.target.value)}
                placeholder="Reg # (e.g. KMC-41290)"
                className="sm:col-span-4 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:ring-1 focus:ring-[#008F91] focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* Current Cart Bill Items */}
        <div className="bg-white p-3 lg:p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between min-h-[380px] lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          <div className="flex-1 min-h-[120px] lg:min-h-0 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 shrink-0 gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider whitespace-nowrap">Active Cart</span>
                <span className="px-2 py-0.2 rounded-full bg-teal-50 text-[#008F91] text-[11px] font-bold border border-teal-200 whitespace-nowrap shrink-0">
                  {cart.length} items
                </span>
                <span className="hidden xl:inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-slate-50 border border-slate-200 text-[10px] font-mono text-slate-600 whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{liveTimeFormatted}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleHoldBill}
                  disabled={cart.length === 0}
                  className="px-2.5 py-1 text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 rounded-lg flex items-center gap-1 transition-colors disabled:opacity-40 cursor-pointer"
                  title="Hold bill to attend another customer"
                >
                  <Pause className="w-3 h-3" />
                  <span>Hold</span>
                </button>
                <button
                  onClick={() => setCart([])}
                  disabled={cart.length === 0}
                  className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors disabled:opacity-40 cursor-pointer"
                  title="Clear Cart"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cart Items Table */}
            <div className="divide-y divide-slate-100 max-h-56 lg:max-h-none lg:flex-1 lg:min-h-[78px] overflow-y-auto mt-1 pr-1">
              {cart.length === 0 ? (
                <div className="py-4 lg:py-2 text-center text-slate-400 text-[11px]">
                  <p>Cart is empty — scan barcode or click Quick Add / medicine batch.</p>
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => isDesktopElectron && setSelectedCartIndex(idx)}
                    className={`py-1.5 text-xs flex items-center justify-between gap-2 px-1.5 rounded-lg transition-all ${
                      isDesktopElectron && selectedCartIndex === idx
                        ? 'bg-teal-50 border border-[#008F91] ring-1 ring-[#008F91]/40'
                        : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex-1 truncate">
                      <div className="font-bold text-slate-900 truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2">
                        <span className="font-mono">{item.batchNumber}</span>
                        <span>Exp: {item.expiryDate.slice(0, 7)}</span>
                        <span>GST: {item.gstPercent}%</span>
                      </div>
                    </div>

                    {/* Quantity & Free Quantity Controls */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center border border-slate-200 rounded-md overflow-hidden">
                        <button
                          onClick={() => updateQuantity(idx, item.quantity - 1)}
                          className="w-5 h-6 bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-600"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        {isDesktopElectron && editingCartQtyIdx === idx ? (
                          <input
                            ref={cartQtyInputRef}
                            type="number"
                            min={1}
                            value={editingCartQtyVal}
                            onChange={(e) => setEditingCartQtyVal(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const parsedQty = Math.max(1, parseInt(editingCartQtyVal, 10) || 1);
                                updateQuantity(idx, parsedQty);
                                setEditingCartQtyIdx(null);
                                setTimeout(() => barcodeInputRef.current?.focus(), 15);
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                setEditingCartQtyIdx(null);
                                setTimeout(() => barcodeInputRef.current?.focus(), 15);
                              }
                            }}
                            onBlur={() => {
                              const parsedQty = Math.max(1, parseInt(editingCartQtyVal, 10) || item.quantity);
                              updateQuantity(idx, parsedQty);
                              setEditingCartQtyIdx(null);
                            }}
                            className="w-10 text-center font-mono font-black text-teal-900 bg-amber-50 text-[11px] focus:outline-none"
                          />
                        ) : (
                          <span
                            onDoubleClick={() => {
                              if (!isDesktopElectron) return;
                              setEditingCartQtyIdx(idx);
                              setEditingCartQtyVal(String(item.quantity));
                              setTimeout(() => {
                                cartQtyInputRef.current?.focus();
                                cartQtyInputRef.current?.select();
                              }, 15);
                            }}
                            className="w-6 text-center font-bold text-slate-800 text-[11px]"
                            title={isDesktopElectron ? `Qty (${shortcutMap.pos_quick_qty || 'Ctrl+Q'} or * to type exact qty)` : undefined}
                          >
                            {item.quantity}
                          </span>
                        )}
                        <button
                          onClick={() => updateQuantity(idx, item.quantity + 1)}
                          className="w-5 h-6 bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-600"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      {/* Free Qty */}
                      <div className="flex items-center gap-0.5 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded text-[10px] text-amber-800" title="Free / Bonus Units">
                        <Gift className="w-2.5 h-2.5 text-amber-600" />
                        <input
                          type="number"
                          min={0}
                          value={item.freeQuantity || 0}
                          onChange={(e) => updateFreeQuantity(idx, parseInt(e.target.value) || 0)}
                          className="w-6 text-center font-bold bg-transparent focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Amount & Remove */}
                    <div className="text-right w-16">
                      <div className="font-bold text-slate-900">₹{item.amount.toFixed(2)}</div>
                      <div className="text-[9px] text-slate-400">@₹{item.rate}</div>
                    </div>

                    <button
                      onClick={() => removeFromCart(idx)}
                      className="text-slate-300 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Checkout & Total Summary Section */}
          <div className="shrink-0 border-t border-slate-200 pt-1.5 flex flex-col gap-1.5 lg:max-h-[72%] lg:min-h-0">
            <div className="space-y-1 lg:min-h-0 lg:overflow-y-auto pr-0.5">
            {/* Totals Breakdown */}
            <div className="text-[11px] space-y-0.5 text-slate-600">
              <div className="flex justify-between items-center gap-2">
                <span>Subtotal ({cart.length} items): <strong>₹{rawSubTotal.toFixed(2)}</strong></span>
                <span>GST (CGST+SGST): <strong>₹{totalGst.toFixed(2)}</strong></span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1">
                  <span>Bill Discount (%):</span>
                  {isDesktopElectron && (
                    <kbd className="text-[9px] px-1 py-0.2 bg-slate-100 border border-slate-300 rounded font-mono text-slate-600">
                      {shortcutMap.pos_focus_discount || 'Ctrl+D'}
                    </kbd>
                  )}
                </span>
                <div className="flex items-center gap-1">
                  {[0, 5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setGlobalDiscount(pct)}
                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold border cursor-pointer ${
                        globalDiscount === pct
                          ? 'bg-[#008F91] text-white border-[#008F91]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-teal-50'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                  <input
                    ref={globalDiscountInputRef}
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={globalDiscount}
                    onChange={(e) => setGlobalDiscount(Math.min(50, Math.max(0, Number(e.target.value) || 0)))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        barcodeInputRef.current?.focus();
                      }
                    }}
                    className="w-12 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-right font-mono font-bold text-[11px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#008F91]"
                  />
                </div>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount Total:</span>
                  <span>-₹{totalDiscount.toFixed(2)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Round Off:</span>
                  <span>{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-black text-[#003F46] pt-0.5 border-t border-slate-200">
                <span>Grand Total:</span>
                <span>₹{grandTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
              {(['Cash', 'UPI', 'Card', 'Credit', 'Split'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setPaymentMethod(mode)}
                  className={`py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    paymentMethod === mode
                      ? 'bg-[#003F46] text-white border-[#003F46] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Cash Tendered & Change Return Calculator */}
            {paymentMethod === 'Cash' && (
              <div className="px-2.5 py-1 bg-teal-50/60 rounded-xl border border-teal-200 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-teal-900">Cash Received:</span>
                  <input
                    ref={tenderedCashInputRef}
                    type="number"
                    value={tenderedCash}
                    onChange={(e) => setTenderedCash(e.target.value)}
                    placeholder={`₹${grandTotal}`}
                    className="w-24 px-2 py-0.5 bg-white border border-teal-300 rounded font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#008F91]"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-right">
                  <span className="text-[10px] text-slate-500">Change:</span>
                  <span className="font-black text-xs text-emerald-700">₹{changeDue.toFixed(2)}</span>
                </div>
              </div>
            )}

            {/* Split Payment Calculator */}
            {paymentMethod === 'Split' && (
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-700 font-bold text-[11px]">
                  <span>Split Payment Breakdown:</span>
                  <span className="text-teal-800 font-mono">Total: ₹{grandTotal}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Cash Amount (₹)</label>
                    <input
                      type="number"
                      value={splitCashAmount}
                      onChange={(e) => {
                        const cash = Number(e.target.value) || 0;
                        setSplitCashAmount(cash);
                        setSplitUpiAmount(Math.max(0, grandTotal - cash));
                      }}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">UPI / Card Amount (₹)</label>
                    <input
                      type="number"
                      value={splitUpiAmount}
                      onChange={(e) => {
                        const upi = Number(e.target.value) || 0;
                        setSplitUpiAmount(upi);
                        setSplitCashAmount(Math.max(0, grandTotal - upi));
                      }}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-bold"
                    />
                  </div>
                </div>

                {/* If Split has UPI amount > 0, show button to display QR */}
                {splitUpiAmount > 0 && storeProfile.upiId && (
                  <div className="p-2 bg-teal-50/70 rounded-xl border border-teal-200 flex items-center justify-between text-xs mt-2">
                    <div className="flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#008F91]" />
                      <div>
                        <p className="font-bold text-slate-800 text-[11px]">UPI Portion: ₹{splitUpiAmount.toFixed(2)}</p>
                        <p className="font-mono text-[9px] text-teal-700">{storeProfile.upiId}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCustomerQrModal(true)}
                      className="px-2.5 py-1 text-[10px] font-bold bg-[#008F91] text-white rounded-lg hover:bg-[#007A7C] transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <span>Counter QR</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* UPI Payment Configuration & Live Counter QR */}
            {paymentMethod === 'UPI' && (
              <div className="p-2 bg-gradient-to-b from-teal-50/70 to-slate-50 rounded-xl border border-teal-200/80 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#008F91]" />
                    <span className="font-bold text-slate-800 text-[11px]">Dynamic UPI Counter QR</span>
                  </div>
                  <span className="font-mono font-black text-[11px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded border border-emerald-200">
                    ₹{grandTotal.toFixed(2)}
                  </span>
                </div>

                {storeProfile.showUpiQrOnPos !== false && storeProfile.upiId ? (
                  <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-2xs">
                    <UpiQrCode
                      upiId={storeProfile.upiId}
                      payeeName={storeProfile.upiPayeeName || storeProfile.storeName}
                      amount={storeProfile.upiDynamicAmount !== false ? grandTotal : undefined}
                      transactionNote="PharmaSeven Bill"
                      size={52}
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-mono text-[10px] font-bold text-teal-900 truncate">{storeProfile.upiId}</p>
                        <button
                          type="button"
                          onClick={() => setShowCustomerQrModal(true)}
                          className="shrink-0 px-2 py-0.5 text-[10px] font-bold bg-[#008F91] hover:bg-[#007A7C] text-white rounded flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <QrCode className="w-2.5 h-2.5" />
                          <span>Zoom QR</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={upiRef}
                        onChange={(e) => setUpiRef(e.target.value)}
                        placeholder="UPI Ref / UTR # (Optional)"
                        className="w-full px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono font-semibold text-slate-800 focus:border-[#008F91] focus:bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-1.5 bg-amber-50 rounded-lg border border-amber-200 text-[10px] text-amber-800">
                    No store UPI VPA configured. Please configure your UPI ID in Settings.
                  </div>
                )}
              </div>
            )}

            {/* Credit Billing Alert */}
            {paymentMethod === 'Credit' && selectedCustomer && (
              <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center justify-between">
                <span>Account Receivable:</span>
                <span className="font-black">₹{((Number(selectedCustomer.outstandingBalance) || 0) + grandTotal).toFixed(2)}</span>
              </div>
            )}

            {/* Live Auto Billing Date & Time Timestamp (Mobile only; desktop shows in toolbar & cart header) */}
            <div className="flex lg:hidden items-center justify-between px-2.5 py-1 bg-gradient-to-r from-slate-50 via-teal-50/40 to-slate-50 border border-slate-200 rounded-xl text-[10px]">
              <span className="flex items-center gap-1 font-semibold text-slate-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Clock className="w-3 h-3 text-teal-700" />
                <span>Live Bill Timestamp:</span>
              </span>
              <span className="font-mono font-black text-slate-800 bg-white px-1.5 py-0.2 rounded border border-slate-200 shadow-2xs">
                {liveDateFormatted} • {liveTimeFormatted}
              </span>
            </div>
            </div>

            {/* Complete Sale Action Button */}
            <div className="shrink-0 space-y-1">
            {!canOperateBilling ? (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('pharmaseven:open-renew-modal'))}
                className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Billing Locked ({licenseStatus}) • Renew Subscription</span>
              </button>
            ) : (
            <button
              onClick={() => void handleCompleteSale('NONE')}
              disabled={cart.length === 0 || isProcessing}
              className="w-full py-2 bg-[#008F91] hover:bg-[#007A7C] text-white font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isProcessing
                  ? 'Processing Transaction...'
                  : `Complete Sale • ₹${grandTotal.toFixed(2)}${isDesktopElectron ? ` [${shortcutMap.pos_bill_save_only || 'F12'}]` : ''}`}
              </span>
            </button>
            )}

            {/* Post-Billing Instant Actions */}
            {lastCompletedInvoice && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-emerald-900 font-bold text-[11px]">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Bill #{lastCompletedInvoice.invoiceNumber} Generated!</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onOpenReceipt(lastCompletedInvoice)}
                    className="px-2 py-1 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-bold rounded text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    <span>Thermal</span>
                  </button>
                  <button
                    onClick={() => onOpenA4(lastCompletedInvoice)}
                    className="px-2 py-1 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-bold rounded text-[10px] flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    <span>A4 GST</span>
                  </button>
                  <a
                    href={`https://api.whatsapp.com/send?phone=${encodeURIComponent(
                      lastCompletedInvoice.customerPhone || ''
                    )}&text=${encodeURIComponent(
                      `Hello ${lastCompletedInvoice.customerName}, your tax invoice #${lastCompletedInvoice.invoiceNumber} for ₹${lastCompletedInvoice.grandTotal} at ${storeProfile.storeName} is ready. Thank you!`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-[10px] flex items-center gap-1"
                    title="Share bill on WhatsApp"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* MODAL 1: Create New Customer */}
      {isNewCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Register New Customer Directly from POS</h3>
              </div>
              <button onClick={() => setIsNewCustomerModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewCustomer} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Patient Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newCustomerForm.name}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
                    placeholder="e.g. Ramesh Kulkarni"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={newCustomerForm.phone}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })}
                    placeholder="+91 98200..."
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gender</label>
                  <select
                    value={newCustomerForm.gender}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, gender: e.target.value })}
                    className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newCustomerForm.customerType}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, customerType: e.target.value })}
                    className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                  >
                    <option value="Regular">Regular</option>
                    <option value="VIP">VIP (10% Disc)</option>
                    <option value="Senior Citizen">Senior Citizen (8% Disc)</option>
                    <option value="Chronic Patient">Chronic Patient (5% Disc)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={newCustomerForm.creditLimit}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, creditLimit: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Residential / Clinic Address</label>
                <input
                  type="text"
                  value={newCustomerForm.address}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, address: e.target.value })}
                  placeholder="Street, City, Pincode"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-red-600 mb-1">Known Drug Allergies</label>
                <input
                  type="text"
                  value={newCustomerForm.allergies}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, allergies: e.target.value })}
                  placeholder="e.g. Penicillin, Aspirin, Sulfa drugs"
                  className="w-full px-3 py-1.5 bg-red-50/50 border border-red-200 rounded-lg text-red-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewCustomerModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-xs cursor-pointer"
                >
                  Register &amp; Select for Billing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Register Doctor */}
      {isAddDoctorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Register Medical Practitioner / Doctor</h3>
              </div>
              <button onClick={() => setIsAddDoctorModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDoctor} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Doctor Full Name *</label>
                <input
                  type="text"
                  required
                  value={newDoctorForm.name}
                  onChange={(e) => setNewDoctorForm({ ...newDoctorForm, name: e.target.value })}
                  placeholder="e.g. Dr. Amit Deshpande, MD"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Medical Reg # (Council)</label>
                  <input
                    type="text"
                    value={newDoctorForm.regNo}
                    onChange={(e) => setNewDoctorForm({ ...newDoctorForm, regNo: e.target.value })}
                    placeholder="e.g. MMC-2020-4102"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Specialization</label>
                  <input
                    type="text"
                    value={newDoctorForm.specialization}
                    onChange={(e) => setNewDoctorForm({ ...newDoctorForm, specialization: e.target.value })}
                    placeholder="e.g. Cardiologist, Physician"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Clinic Address</label>
                <input
                  type="text"
                  value={newDoctorForm.clinicAddress}
                  onChange={(e) => setNewDoctorForm({ ...newDoctorForm, clinicAddress: e.target.value })}
                  placeholder="Clinic location"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddDoctorModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-xs cursor-pointer"
                >
                  Save Doctor Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Sales Return & Credit Note */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Process Sales Return &amp; Credit Note</h3>
              </div>
              <button onClick={() => setIsReturnModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {/* Invoice Lookup Bar */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={returnInvoiceNumber}
                  onChange={(e) => setReturnInvoiceNumber(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleFetchReturnInvoice();
                    }
                  }}
                  placeholder="Enter Original Bill # (e.g. PS/DF/26/1001) or suffix..."
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
                <button
                  type="button"
                  onClick={() => void handleFetchReturnInvoice()}
                  className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl text-xs cursor-pointer"
                >
                  Lookup Bill
                </button>
              </div>

              {!returnOriginalInvoice && recentReturnInvoices.length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-slate-500 block mb-1.5">Recent Bills (1-Click Select):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {recentReturnInvoices.map((inv: any) => (
                      <button
                        key={inv.id || inv.invoiceNumber}
                        type="button"
                        onClick={() => selectInvoiceForReturn(inv)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-[#008F91] border border-slate-200 hover:border-teal-300 rounded-lg text-[11px] font-mono font-bold cursor-pointer"
                      >
                        {inv.invoiceNumber} • ₹{Number(inv.grandTotal || 0).toFixed(0)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {returnOriginalInvoice && (
                <div className="space-y-4">
                  {/* Bill Details */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Customer:</span>
                      <strong className="text-slate-800">{returnOriginalInvoice.customerName || 'Walk-in'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Date &amp; Total:</span>
                      <strong className="text-slate-800">
                        {new Date(returnOriginalInvoice.date).toLocaleDateString()} • ₹{returnOriginalInvoice.grandTotal}
                      </strong>
                    </div>
                  </div>

                  {/* Items to Return Table */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-bold text-slate-700">Select Items and Return Quantities:</label>
                      <button
                        type="button"
                        onClick={() => {
                          const allSel: Record<string, number> = {};
                          (returnOriginalInvoice.items || []).forEach((it: any, idx: number) => {
                            const key = `${it.batchNumber || it.batchNo || 'NOBAT'}_${idx}`;
                            allSel[key] = Number(it.quantity ?? it.qty) || 1;
                          });
                          setReturnItemsSelection(allSel);
                        }}
                        className="text-[11px] font-bold text-[#008F91] hover:underline cursor-pointer"
                      >
                        Return Full Bill Qty
                      </button>
                    </div>
                    <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                      {returnOriginalInvoice.items && returnOriginalInvoice.items.map((it: any, idx: number) => {
                        const batchCode = it.batchNumber || it.batchNo || 'NOBAT';
                        const key = `${batchCode}_${idx}`;
                        const maxQty = Number(it.quantity ?? it.qty) || 1;
                        const currentQty = returnItemsSelection[key] || 0;
                        return (
                          <div key={idx} className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50">
                            <div>
                              <div className="font-bold text-slate-900">{it.name || it.medicineName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                Batch: {it.batchNumber || it.batchNo || 'N/A'} • Billed Qty: {maxQty} @ ₹{it.rate || it.mrp}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-500">Return Qty:</span>
                              <input
                                type="number"
                                min={0}
                                max={maxQty}
                                value={currentQty}
                                onChange={(e) => setReturnItemsSelection({
                                  ...returnItemsSelection,
                                  [key]: Math.min(maxQty, Math.max(0, parseInt(e.target.value, 10) || 0))
                                })}
                                className="w-14 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-center"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Return Reason & Stock Condition */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Return Reason</label>
                      <select
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        <option value="Customer request">Customer request</option>
                        <option value="Doctor changed medicine">Doctor changed prescription</option>
                        <option value="Wrong medicine dispensed">Wrong medicine dispensed</option>
                        <option value="Damaged packaging">Damaged packaging</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Stock Condition</label>
                      <select
                        value={returnCondition}
                        onChange={(e) => setReturnCondition(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                      >
                        <option value="Saleable">Saleable (Restock to Active Batches)</option>
                        <option value="Damaged / Quarantine">Damaged / Quarantine (Do Not Restock)</option>
                      </select>
                    </div>
                  </div>

                  {/* Refund Mode */}
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Refund Method</label>
                    <select
                      value={returnRefundMode}
                      onChange={(e) => setReturnRefundMode(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                    >
                      <option value="Cash">Cash Refund</option>
                      <option value="UPI">UPI Refund</option>
                      <option value="Credit Note">Credit Note / Account Balance Adjustment</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsReturnModalOpen(false)}
                className="px-3.5 py-1.5 text-xs text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-lg font-semibold cursor-pointer"
              >
                Close
              </button>
              {returnOriginalInvoice && (
                <button
                  type="button"
                  disabled={isProcessingReturn}
                  onClick={handleExecuteReturn}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-xs cursor-pointer"
                >
                  {isProcessingReturn ? 'Processing Return...' : 'Confirm Return & Issue Credit Note'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Camera Optical Barcode Scanner */}
      <CameraBarcodeScannerModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onScan={(code) => processBarcodeScan(code)}
      />

      {/* MODAL: Barcode Scanner Setup & Test Suite */}
      <BarcodeScannerSetupModal
        isOpen={isScannerSetupOpen}
        onClose={() => setIsScannerSetupOpen(false)}
        config={scannerConfig}
        onSaveConfig={(cfg) => {
          setScannerConfig(cfg);
          localStorage.setItem('pharmaseven_scanner_config', JSON.stringify(cfg));
          showToast('✓ Barcode Scanner Configuration Saved!', 'success');
        }}
        onTestScanAddToCart={(code) => processBarcodeScan(code)}
        sampleMedicines={searchResults.length > 0 ? searchResults : sampleCatalog}
      />

      {/* MODAL: Advanced Barcode & 2D Sticker Print Studio */}
      <BarcodeLabelPrintStudioModal
        isOpen={isLabelStudioOpen}
        onClose={() => setIsLabelStudioOpen(false)}
        storeName={storeProfile.storeName || 'SAI SAMARTH MEDICAL'}
        initialItems={
          cart.length > 0
            ? cart.map((c) => ({
                id: c.medicineId,
                name: c.name,
                genericName: c.genericName,
                barcode:
                  (searchResults.find((m) => m.id === c.medicineId)?.barcode ||
                    sampleCatalog.find((m) => m.id === c.medicineId)?.barcode ||
                    c.medicineId),
                batchNumber: c.batchNumber,
                expiryDate: c.expiryDate,
                mrp: Number(c.mrp || c.rate || 0),
                sellingPrice: Number(c.rate || 0),
                rackNumber: c.rackNumber,
                copies: Math.max(1, c.quantity || 1)
              }))
            : (searchResults.length > 0 ? searchResults : sampleCatalog).slice(0, 1).map((m: any) => ({
                id: m.id,
                name: m.name,
                genericName: m.genericName,
                barcode: m.barcode || '8901030829145',
                batchNumber: m.batches?.[0]?.batchNumber || 'BAT26B01',
                expiryDate: m.batches?.[0]?.expiryDate || '12/28',
                mrp: Number(m.mrp || 0),
                sellingPrice: Number(m.sellingPrice || m.mrp || 0),
                rackNumber: m.rackNumber,
                stockQty: Number(m.totalStock ?? m.currentStock ?? 0),
                copies: 1
              }))
        }
        catalogItems={(searchResults.length > 0 ? searchResults : sampleCatalog).map((m: any) => ({
          id: m.id,
          name: m.name,
          genericName: m.genericName,
          barcode: m.barcode,
          batchNumber: m.batches?.[0]?.batchNumber,
          expiryDate: m.batches?.[0]?.expiryDate,
          mrp: Number(m.mrp || 0),
          sellingPrice: Number(m.sellingPrice || m.mrp || 0),
          rackNumber: m.rackNumber,
          stockQty: Number(m.totalStock ?? m.currentStock ?? 0)
        }))}
      />

      {/* MODAL 5: Generic Substitute Finder */}
      <GenericSubstituteModal
        isOpen={isSubstitutesModalOpen}
        onClose={() => setIsSubstitutesModalOpen(false)}
        selectedMedicine={selectedMedicineForSubstitutes}
        allMedicines={searchResults.length > 0 ? searchResults : sampleCatalog}
        onSelectSubstitute={(sub, batch) => addToCart(sub, batch)}
      />

      {/* MODAL 6: Customer Counter UPI QR Modal */}
      <CustomerUpiQrModal
        isOpen={showCustomerQrModal}
        onClose={() => setShowCustomerQrModal(false)}
        onConfirmPayment={(ref) => {
          if (ref) setUpiRef(ref);
          showToast('✓ Counter UPI Payment Marked Confirmed!', 'success');
        }}
        storeName={storeProfile.storeName}
        payeeName={storeProfile.upiPayeeName}
        upiId={storeProfile.upiId}
        amount={paymentMethod === 'Split' ? splitUpiAmount : grandTotal}
        billNumber={`COUNTER-${Date.now().toString().slice(-4)}`}
      />

      {/* Windows Desktop (.EXE) Exclusive 99% Mouse-Free POS Shortcut Bar */}
      {isDesktopElectron && (
        <div className="shrink-0 bg-[#003F46] text-teal-100 px-3 py-1.5 rounded-xl border border-[#005B64] flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono shadow-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_focus_barcode || 'F2'}</kbd> Barcode</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_focus_search || 'F3'}</kbd> Search</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_focus_customer || 'F4'}</kbd> Cust</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">Ctrl+1..6</kbd> Quick Add</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">+ / - / *</kbd> Qty</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_focus_discount || 'Ctrl+D'}</kbd> Disc%</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_cycle_payment || 'F5'}</kbd> Pay</span>
            <span><kbd className="px-1.5 py-0.5 bg-[#00282C] text-amber-300 rounded font-bold">{shortcutMap.pos_focus_cash || 'F6'}</kbd> Cash</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-emerald-300 font-bold">
              <kbd className="px-1.5 py-0.5 bg-emerald-900 text-emerald-200 rounded">{shortcutMap.pos_instant_cash_bill || 'Ctrl+Shift+C'}</kbd> Cash+Print
            </span>
            <span className="text-emerald-300 font-bold">
              <kbd className="px-1.5 py-0.5 bg-emerald-900 text-emerald-200 rounded">{shortcutMap.pos_bill_thermal || 'F10'}</kbd> Bill+Thermal
            </span>
            <span className="text-sky-300 font-bold">
              <kbd className="px-1.5 py-0.5 bg-sky-900 text-sky-200 rounded">{shortcutMap.pos_bill_a4 || 'F11'}</kbd> A4
            </span>
            <span className="text-amber-300 font-bold">
              <kbd className="px-1.5 py-0.5 bg-amber-900 text-amber-200 rounded">{shortcutMap.pos_bill_save_only || 'F12'}</kbd> 0ms Save
            </span>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-desktop-shortcuts'))}
              className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded font-bold cursor-pointer"
            >
              {shortcutMap.global_help || 'F1'} Edit Keys
            </button>
          </div>
        </div>
      )}

      {/* Floating Action Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 left-3 sm:left-auto z-50 max-w-[calc(100vw-1.5rem)] sm:max-w-md animate-in slide-in-from-bottom-3 duration-200">
          <div className={`px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold border backdrop-blur-md ${
            toastMessage.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/40 shadow-emerald-900/30'
              : toastMessage.type === 'warning'
              ? 'bg-amber-950/90 text-amber-200 border-amber-500/40 shadow-amber-900/30'
              : 'bg-slate-900/90 text-teal-200 border-teal-500/40 shadow-slate-900/40'
          }`}>
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : toastMessage.type === 'warning' ? (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Zap className="w-4 h-4 text-[#FF8A00]" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}
    </div>
  );
};
