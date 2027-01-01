// PHARMA SEVEN - Wholesale Pharma & Distributor ERP Enterprise Dashboard
// Engineered by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal, #FF8A00 Amber Accent
// Ultra-Fast Keyboard Billing, Form 20B/21B Wholesale Compliance & Multi-Depot FEFO Engine

import React, { useState, useEffect, useRef } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import { TablePaginationFooter } from '../common/TablePaginationFooter';
import {
  Truck,
  TrendingUp,
  TrendingDown,
  FileText,
  Boxes,
  Users,
  AlertCircle,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Printer,
  CreditCard,
  MapPin,
  Calendar,
  Share2,
  ShieldCheck,
  Building,
  Building2,
  Store,
  ArrowUpRight,
  RefreshCw,
  PackageCheck,
  Percent,
  Warehouse as WarehouseIcon,
  UserCheck,
  UserPlus,
  Send,
  BadgeAlert,
  ChevronRight,
  ExternalLink,
  Phone,
  Mail,
  Receipt,
  Hash,
  Thermometer,
  Activity,
  Edit3,
  SlidersHorizontal,
  Eye,
  CheckCheck,
  FileSpreadsheet,
  Download,
  Trash2,
  Zap,
  IndianRupee,
  Package,
  AlertTriangle,
  PlusCircle,
  Pill,
  Sparkles,
  ShoppingBag,
  ShieldAlert,
  PauseCircle,
  PlayCircle,
  Layers,
  Barcode,
  FileCheck,
  QrCode,
  Check,
  Tag,
  BookOpen,
  Wallet,
  MessageSquare,
  RotateCcw,
  Camera
} from 'lucide-react';
import { useTrustedClock, getTrustedNowMs, getTrustedIsoDate, formatTrustedDate, formatTrustedTime } from '../../utils/trustedClock';
import { useSync } from '../../context/SyncContext';
import { CameraBarcodeScannerModal } from '../CameraBarcodeScannerModal';
import { ScannerStatusBadge } from '../common/ScannerStatusBadge';
import { BarcodeLabelPrintStudioModal, type PrintableBarcodeItem } from '../modals/BarcodeLabelPrintStudioModal';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { posSound } from '../../utils/audioAlerts';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  type ParsedBarcodePayload
} from '../../utils/barcodeScanner';

interface DistributorDashboardProps {
  onNavigate?: (tab: string) => void;
  onOpenReceipt?: (invoice: any) => void;
  onOpenStandardInvoice?: (invoice: any) => void;
  initialTab?: 'overview' | 'orders' | 'retailers' | 'catalog' | 'warehouses' | 'wholesale_pos';
}

export const DistributorDashboard: React.FC<DistributorDashboardProps> = ({
  initialTab = 'overview',
  onNavigate,
  onOpenReceipt,
  onOpenStandardInvoice
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'retailers' | 'catalog' | 'warehouses' | 'wholesale_pos'>(initialTab);
  const { dateFormatted: liveDateFormatted, timeFormatted: liveTimeFormatted } = useTrustedClock(1000);
  const { isOnline, refreshEmergencyState } = useSync();
  const [depotInvoices, setDepotInvoices] = useState<any[]>([]);
  const [depotBatches, setDepotBatches] = useState<any[]>([]);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState<boolean>(false);
  const [isLabelStudioOpen, setIsLabelStudioOpen] = useState<boolean>(false);
  const [labelStudioSeedItem, setLabelStudioSeedItem] = useState<any | null>(null);
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Loading & Data States
  const [loading, setLoading] = useState<boolean>(true);
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [profileData, setProfileData] = useState<any | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [retailers, setRetailers] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState<string>('');
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [salesmen, setSalesmen] = useState<any[]>([]);
  const [schemes, setSchemes] = useState<any[]>([]);
  const [salesRange, setSalesRange] = useState<'7d' | '30d'>('7d');

  // Modals State
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [activeTaxInvoiceOrder, setActiveTaxInvoiceOrder] = useState<any | null>(null);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState<boolean>(false);
  const [dispatchOrderId, setDispatchOrderId] = useState<string>('');
  const [transporterName, setTransporterName] = useState<string>('Apex Express Logistics');
  const [vehicleNumber, setVehicleNumber] = useState<string>('MH-12-RN-9988');
  const [lrNumber, setLrNumber] = useState<string>('LR-PUN-88491');

  // Search & Connect Retailers Modal
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);
  const [connectModalTab, setConnectModalTab] = useState<'PHARMASEVEN' | 'MANUAL'>('PHARMASEVEN');
  const [retailerSearchQuery, setRetailerSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchingRetailers, setSearchingRetailers] = useState<boolean>(false);
  const [lookupPreviewRetailer, setLookupPreviewRetailer] = useState<any | null>(null);
  const [lookupErrorMsg, setLookupErrorMsg] = useState<string>('');
  const [connectCreditLimit, setConnectCreditLimit] = useState<number>(150000);
  const [connectCreditDays, setConnectCreditDays] = useState<number>(30);
  const [connectPricingCategory, setConnectPricingCategory] = useState<string>('Standard B2B');
  const [editingConnectionChemist, setEditingConnectionChemist] = useState<any | null>(null);
  const [editConnLimit, setEditConnLimit] = useState<number>(150000);
  const [editConnDays, setEditConnDays] = useState<number>(30);
  const [editConnTier, setEditConnTier] = useState<string>('Standard B2B');
  const [editConnStatus, setEditConnStatus] = useState<string>('ACTIVE');
  const [savingConnEdit, setSavingConnEdit] = useState<boolean>(false);

  // Chemist Master Profile & History Modal
  const [selectedChemistForProfile, setSelectedChemistForProfile] = useState<any | null>(null);
  const [chemistHistoryData, setChemistHistoryData] = useState<any | null>(null);
  const [loadingChemistHistory, setLoadingChemistHistory] = useState<boolean>(false);

  // Khatabook & Bahi-Khata Suite States
  const [selectedChemistForKhata, setSelectedChemistForKhata] = useState<any | null>(null);
  const [khatabookData, setKhatabookData] = useState<any | null>(null);
  const [loadingKhata, setLoadingKhata] = useState<boolean>(false);
  const [isKhatabookModalOpen, setIsKhatabookModalOpen] = useState<boolean>(false);
  const [khataFilterType, setKhataFilterType] = useState<'ALL' | 'INVOICES' | 'PAYMENTS'>('ALL');
  const [isKhataPaymentDrawerOpen, setIsKhataPaymentDrawerOpen] = useState<boolean>(false);

  // Quick Payment Collection Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [payingChemist, setPayingChemist] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | string>('');
  const [paymentDate, setPaymentDate] = useState<string>(() => getTrustedIsoDate());
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'NEFT' | 'Cheque'>('UPI');
  const [paymentRefNumber, setPaymentRefNumber] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [processingPayment, setProcessingPayment] = useState<boolean>(false);

  // Chemist Filter on Network Tab
  const [chemistViewFilter, setChemistViewFilter] = useState<'ALL' | 'PENDING_DUE' | 'ZERO_DUE'>('ALL');
  const [chemistNetworkSearch, setChemistNetworkSearch] = useState<string>('');
  const [catalogPage, setCatalogPage] = useState<number>(1);
  const CATALOG_PAGE_SIZE = 50;

  // New Chemist Registration Modal
  const [isRegisterChemistModalOpen, setIsRegisterChemistModalOpen] = useState<boolean>(false);

  // Inter-Depot Warehouse Stock Transfer Modal
  const [isWarehouseTransferOpen, setIsWarehouseTransferOpen] = useState<boolean>(false);
  const [transferSourceWh, setTransferSourceWh] = useState<string>('');
  const [transferTargetWh, setTransferTargetWh] = useState<string>('');
  const [transferMedName, setTransferMedName] = useState<string>('');
  const [transferQty, setTransferQty] = useState<number>(25);
  const [transferSubmitting, setTransferSubmitting] = useState<boolean>(false);
  const [newChemistForm, setNewChemistForm] = useState({
    businessName: '',
    ownerName: '',
    phone: '',
    email: '',
    address: '',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411037',
    dlNo: '20B-MH-PUN-9912, 21B-MH-PUN-9913',
    gstin: '',
    retailerTenantId: '',
    pricingCategory: 'Standard B2B',
    creditLimit: 150000,
    creditDays: 30
  });

  // Incoming Chemist Connection Requests
  const [connectionRequests, setConnectionRequests] = useState<any[]>([]);
  const [approvalModalRequest, setApprovalModalRequest] = useState<any | null>(null);
  const [approveCreditLimit, setApproveCreditLimit] = useState<number>(150000);
  const [approveCreditDays, setApproveCreditDays] = useState<number>(30);

  // Advanced B2B Wholesale Order Modal
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState<boolean>(false);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>('TNT-RETAIL-001');
  const [orderExpectedDate, setOrderExpectedDate] = useState<string>(() =>
    new Date(getTrustedNowMs() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [orderPaymentTerms, setOrderPaymentTerms] = useState<string>('30 Days Net');
  const [orderNotes, setOrderNotes] = useState<string>('Urgent stock replenishment. Please dispatch with GST Tax Invoice.');
  const [orderTransporter, setOrderTransporter] = useState<string>('Apex Express Logistics (MH-12-RN-9988)');
  const [orderItems, setOrderItems] = useState<Array<{
    id: string;
    medicineId: string;
    name: string;
    genericName?: string;
    batchNumber: string;
    expiryDate: string;
    rate: number;
    quantity: number;
    freeQty: number;
    mrp: number;
    gstPercent: number;
    scheme: string;
    availableStock: number;
  }>>([
    {
      id: 'item-1',
      medicineId: 'CAT-MED-01',
      name: 'Augmentin 625 Duo Tablet',
      genericName: 'Amoxicillin and Potassium Clavulanate 625mg',
      batchNumber: 'AUG24D01',
      expiryDate: '2027-08-31',
      rate: 170.00,
      quantity: 40,
      freeQty: 4,
      mrp: 223.50,
      gstPercent: 12,
      scheme: '10 + 1 Free',
      availableStock: 480
    },
    {
      id: 'item-2',
      medicineId: 'CAT-MED-02',
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole and Domperidone',
      batchNumber: 'PAN24K12',
      expiryDate: '2027-10-31',
      rate: 138.00,
      quantity: 40,
      freeQty: 4,
      mrp: 199.00,
      gstPercent: 12,
      scheme: '10 + 1 Free',
      availableStock: 650
    },
    {
      id: 'item-3',
      medicineId: 'CAT-MED-03',
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol Tablets IP 650mg',
      batchNumber: 'DLO24F18',
      expiryDate: '2027-06-30',
      rate: 23.50,
      quantity: 40,
      freeQty: 4,
      mrp: 33.60,
      gstPercent: 12,
      scheme: '20 + 2 Free',
      availableStock: 1200
    }
  ]);

  // Edit Catalog Item Modal
  const [editingCatalogItem, setEditingCatalogItem] = useState<any | null>(null);
  const [editPtr, setEditPtr] = useState<number>(0);
  const [editScheme, setEditScheme] = useState<string>('');
  const [editStock, setEditStock] = useState<number>(0);

  // Dedicated Wholesale POS Counter Billing State
  const posSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [posCategoryFilter, setPosCategoryFilter] = useState<string>('ALL');
  const [posCashDiscountPercent, setPosCashDiscountPercent] = useState<number>(0);
  const [posCreditOverride, setPosCreditOverride] = useState<boolean>(false);
  const [posBuyerType, setPosBuyerType] = useState<string>('REGISTERED_RETAILER');
  const [posSelectedRetailerId, setPosSelectedRetailerId] = useState<string>('');
  const [posWalkinType, setPosWalkinType] = useState<string>('RETAILER');
  const [posWalkinName, setPosWalkinName] = useState<string>('Apex Community Chemist');
  const [posWalkinPhone, setPosWalkinPhone] = useState<string>('9822019481');
  const [posWalkinGstin, setPosWalkinGstin] = useState<string>('27AABCS1429K1Z5');
  const [posWalkinDl, setPosWalkinDl] = useState<string>('20B-MH-PUN-9912, 21B-MH-PUN-9913');
  const [posWalkinAddress, setPosWalkinAddress] = useState<string>('Shop 12, Market Yard, Pune - 411037');
  const [posPaymentMode, setPosPaymentMode] = useState<string>('Cash');
  const [posTenderedCash, setPosTenderedCash] = useState<number>(20000);
  const [posSearchTerm, setPosSearchTerm] = useState<string>('');
  const [scanAlert, setScanAlert] = useState<string>('');

  // Multi-Batch Modal State
  const [isBatchModalOpen, setIsBatchModalOpen] = useState<boolean>(false);
  const [selectedProductForBatch, setSelectedProductForBatch] = useState<any | null>(null);
  const [batchModalSelectedNo, setBatchModalSelectedNo] = useState<string>('');
  const [batchModalQty, setBatchModalQty] = useState<number>(10);
  const [batchModalFreeQty, setBatchModalFreeQty] = useState<number>(1);
  const [batchModalDisc, setBatchModalDisc] = useState<number>(0);
  const [batchModalPack, setBatchModalPack] = useState<string>('Boxes');

  // Multi-Cart / Parked Bills State
  const [isParkedModalOpen, setIsParkedModalOpen] = useState<boolean>(false);
  const [parkedBills, setParkedBills] = useState<Array<{
    id: string;
    savedAt: string;
    buyerType: string;
    buyerName: string;
    buyerGstin?: string;
    buyerDl?: string;
    buyerPhone?: string;
    buyerAddress?: string;
    selectedRetailerId?: string;
    items: any[];
    totalAmount: number;
    paymentMode: string;
  }>>(() => {
    try {
      const saved = localStorage.getItem('pharma_wholesale_parked_bills');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Invoice Print Format Toggle (A4 Tax Invoice vs 80mm Fast Thermal)
  const [invoicePrintFormat, setInvoicePrintFormat] = useState<'A4' | 'THERMAL'>('A4');

  // Pos Cart Line Items (Starts clean ready for barcode / quick-add)
  const [posCart, setPosCart] = useState<Array<{
    id: string;
    medicineId: string;
    name: string;
    genericName?: string;
    batchNumber: string;
    expiryDate?: string;
    packSize?: string;
    unit?: string;
    rate: number;
    discountPercent: number;
    quantity: number;
    freeQty: number;
    mrp: number;
    gstPercent: number;
    hsnCode?: string;
  }>>([]);

  const [actionSuccessMsg, setActionSuccessMsg] = useState<string>('');
  const activeTenant =
    localStorage.getItem('tenant_id') ||
    sessionStorage.getItem('tenant_id') ||
    'TNT-WHOLESALE-002';

  // Sync parked bills to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('pharma_wholesale_parked_bills', JSON.stringify(parkedBills));
    } catch (e) {
      console.error('Failed to sync parked bills', e);
    }
  }, [parkedBills]);

  // Initial Data Fetch
  const fetchDistributorData = async (silent?: boolean | React.SyntheticEvent) => {
    const isSilent = silent === true;
    try {
      if (!isSilent) setLoading(true);
      const [dashRes, profRes, ordRes, retRes, prodRes, whRes, smRes, schRes, reqRes, invRes, batRes] = await Promise.all([
        fetch(`/api/distributor/dashboard?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/profile?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/orders?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/retailers?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/products?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/warehouses?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/salesmen?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/schemes?tenantId=${activeTenant}`).catch(() => null),
        fetch(`/api/distributor/connection-requests?tenantId=${activeTenant}`).catch(() => null),
        fetch('/api/invoices').catch(() => null),
        fetch('/api/batches').catch(() => null)
      ]);

      if (dashRes && dashRes.ok) setDashboardData(await dashRes.json());
      if (profRes && profRes.ok) setProfileData(await profRes.json());
      if (ordRes && ordRes.ok) setOrders(await ordRes.json());
      if (retRes && retRes.ok) {
        const retData = await retRes.json();
        setRetailers(retData);
        if (retData.length > 0 && !posSelectedRetailerId) {
          const firstId = retData[0].retailerTenantId || retData[0].businessId || retData[0].retailerId || retData[0].id;
          setPosSelectedRetailerId(firstId);
        }
      }
      if (prodRes && prodRes.ok) setCatalog(await prodRes.json());
      if (whRes && whRes.ok) setWarehouses(await whRes.json());
      if (smRes && smRes.ok) setSalesmen(await smRes.json());
      if (schRes && schRes.ok) setSchemes(await schRes.json());
      if (reqRes && reqRes.ok) {
        const reqData = await reqRes.json();
        if (Array.isArray(reqData)) setConnectionRequests(reqData);
      }
      if (invRes && invRes.ok) {
        const invData = await invRes.json();
        if (Array.isArray(invData)) setDepotInvoices(invData);
      }
      if (batRes && batRes.ok) {
        const batData = await batRes.json();
        if (Array.isArray(batData)) setDepotBatches(batData);
      }
    } catch (err) {
      console.error('Failed to load distributor data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDistributorData();
  }, [activeTenant, isOnline]);

  useRealtimeRefresh(['distributor', 'purchases', 'inventory', 'batches', 'accounts', 'suppliers', 'customers', 'dashboard', 'sync'], () => {
    void fetchDistributorData(true);
  });

  // KEYBOARD SHORTCUTS LISTENER FOR WHOLESALE POS
  useEffect(() => {
    if (activeTab !== 'wholesale_pos') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape: Close active modals or clear search
      if (e.key === 'Escape') {
        if (isBatchModalOpen) {
          setIsBatchModalOpen(false);
        } else if (isParkedModalOpen) {
          setIsParkedModalOpen(false);
        } else if (activeTaxInvoiceOrder) {
          setActiveTaxInvoiceOrder(null);
        } else {
          setPosSearchTerm('');
        }
        return;
      }

      // If an overlay modal is open, do not trigger background hotkeys
      if (isBatchModalOpen || isParkedModalOpen || activeTaxInvoiceOrder || selectedOrder || isDispatchModalOpen || isConnectModalOpen || isNewOrderModalOpen || isRegisterChemistModalOpen || selectedChemistForProfile || approvalModalRequest || editingConnectionChemist) {
        return;
      }

      // F2: Focus Search / Barcode Gun
      if (e.key === 'F2') {
        e.preventDefault();
        posSearchInputRef.current?.focus();
        posSearchInputRef.current?.select();
        setScanAlert('⚡ Search / Barcode Scanner Active (F2)');
        setTimeout(() => setScanAlert(''), 2000);
        return;
      }

      // F4: Toggle Buyer Mode
      if (e.key === 'F4') {
        e.preventDefault();
        setPosBuyerType(prev => (prev === 'REGISTERED_RETAILER' ? 'WALKIN' : 'REGISTERED_RETAILER'));
        setScanAlert('Switched Buyer Mode (F4)');
        setTimeout(() => setScanAlert(''), 2000);
        return;
      }

      // F6: Hold Current Sale / View Parked Bills
      if (e.key === 'F6') {
        e.preventDefault();
        if (posCart.length > 0) {
          handleParkCurrentSale();
        } else {
          setIsParkedModalOpen(true);
        }
        return;
      }

      // F9: Cycle Payment Method
      if (e.key === 'F9') {
        e.preventDefault();
        const modes = ['Cash', 'UPI', 'BankTransfer', 'CreditLedger'];
        setPosPaymentMode(prev => {
          const nextIdx = (modes.indexOf(prev) + 1) % modes.length;
          return modes[nextIdx];
        });
        return;
      }

      // F10 or Ctrl+Enter: Complete Sale & Print
      if (e.key === 'F10' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
        e.preventDefault();
        handleCompleteWholesalePOS();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, isBatchModalOpen, isParkedModalOpen, activeTaxInvoiceOrder, posCart, posBuyerType]);

  // Barcode Gun Scanning & Instant Enter Search (1D + 2D EVM EWLS-126 Ready)
  const handleBarcodeOrInstantAdd = (queryOrParsed: string | ParsedBarcodePayload) => {
    const parsed = typeof queryOrParsed === 'string' ? parseScannedBarcode(queryOrParsed) : queryOrParsed;
    const trimmed = parsed.primaryCode.trim().toLowerCase();
    if (!trimmed) return;

    const match =
      findMedicineByScan(catalog, parsed) ||
      catalog.find(p =>
        p.name.toLowerCase() === trimmed ||
        p.name.toLowerCase().includes(trimmed) ||
        (p.genericName && p.genericName.toLowerCase().includes(trimmed))
      );

    if (match) {
      const matchedBatch = parsed.batchNumber && Array.isArray(match.batches)
        ? match.batches.find((b: any) => (b.batchNumber || '').toLowerCase() === parsed.batchNumber!.toLowerCase())
        : undefined;
      handleAddProductToPosCart(match, matchedBatch);
      posSound.playBeepSuccess();
      setPosSearchTerm('');
      setScanAlert(`⚡ Scanned & Added: ${match.name}${matchedBatch ? ` (${matchedBatch.batchNumber})` : ''}`);
      setTimeout(() => setScanAlert(''), 2500);
      posSearchInputRef.current?.focus();
    } else {
      posSound.playBeepError();
      setScanAlert(`⚠️ No medicine matching barcode "${parsed.primaryCode}"`);
      setTimeout(() => setScanAlert(''), 2500);
    }
  };

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('pharmaseven:transaction-busy', {
        detail: {
          busy: activeTab === 'wholesale_pos' && posCart.length > 0,
          reason: posCart.length > 0 ? 'Wholesale B2B invoice in cart — complete or hold sale first.' : ''
        }
      })
    );
  }, [activeTab, posCart.length]);

  useHardwareBarcodeScanner({
    enabled:
      activeTab === 'wholesale_pos' &&
      !isBatchModalOpen &&
      !isParkedModalOpen &&
      !activeTaxInvoiceOrder &&
      !isLabelStudioOpen &&
      !isCameraScannerOpen &&
      !isConnectModalOpen &&
      !isNewOrderModalOpen &&
      !isRegisterChemistModalOpen,
    maxInterKeyMs: 165,
    idleFlushMs: 175,
    onScan: (parsed) => handleBarcodeOrInstantAdd(parsed)
  });

  // Add Product to Cart (FEFO Auto-Allocation or Increment)
  const handleAddProductToPosCart = (prod: any, chosenBatch?: any, qty = 10, free = 1, disc = 0) => {
    setPosCart(prev => {
      const existing = prev.find(c => c.name === prod.name && (!chosenBatch || c.batchNumber === chosenBatch.batchNumber));
      if (existing) {
        return prev.map(c =>
          c.id === existing.id
            ? {
                ...c,
                quantity: c.quantity + qty,
                freeQty: c.freeQty + (free || Math.floor((c.quantity + qty) / 10))
              }
            : c
        );
      }
      const primaryBatch = chosenBatch || (prod.batches && prod.batches.length > 0 ? prod.batches[0] : null);
      const batchNo = primaryBatch?.batchNumber || prod.batchNumber || `BAT-${Math.floor(100 + Math.random() * 900)}`;
      const expDate = primaryBatch?.expiryDate || '2027-12';
      const mrp = Number(primaryBatch?.mrp || prod.mrp || 200);
      const rate = Number(primaryBatch?.rate || prod.ptr || prod.purchasePrice || mrp * 0.82);

      return [
        ...prev,
        {
          id: `pos-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          medicineId: prod.id || 'CAT-MED',
          name: prod.name,
          genericName: prod.genericName || prod.name,
          batchNumber: batchNo,
          expiryDate: expDate,
          packSize: prod.packSize || '10x10 Strips',
          unit: 'Boxes',
          rate,
          discountPercent: disc,
          quantity: qty,
          freeQty: free,
          mrp,
          gstPercent: Number(prod.gstRate || 12),
          hsnCode: prod.hsnCode || '30049099'
        }
      ];
    });

    setActionSuccessMsg(`Added ${prod.name} to Wholesale Cart`);
    setTimeout(() => setActionSuccessMsg(''), 3000);
  };

  // Open FEFO Batch Picker Modal
  const handleOpenBatchPicker = (prod: any) => {
    setSelectedProductForBatch(prod);
    const firstBatch = prod.batches && prod.batches.length > 0 ? prod.batches[0] : null;
    setBatchModalSelectedNo(firstBatch ? firstBatch.batchNumber : `BAT-${Date.now().toString().slice(-4)}`);
    setBatchModalQty(10);
    setBatchModalFreeQty(1);
    setBatchModalDisc(0);
    setBatchModalPack('Boxes');
    setIsBatchModalOpen(true);
  };

  // Confirm Batch Selection from Modal
  const handleConfirmBatchModal = () => {
    if (!selectedProductForBatch) return;
    const chosenBatch = (selectedProductForBatch.batches || []).find((b: any) => b.batchNumber === batchModalSelectedNo);
    handleAddProductToPosCart(
      selectedProductForBatch,
      chosenBatch,
      batchModalQty,
      batchModalFreeQty,
      batchModalDisc
    );
    setIsBatchModalOpen(false);
    setSelectedProductForBatch(null);
  };

  // Park Current Sale (Counter Queue Hold)
  const handleParkCurrentSale = () => {
    if (posCart.length === 0) {
      alert('Cart is empty. Nothing to park.');
      return;
    }

    const selectedRet = retailers.find(r =>
      (r.retailerTenantId && r.retailerTenantId === posSelectedRetailerId) ||
      (r.businessId && r.businessId === posSelectedRetailerId) ||
      (r.retailerId && r.retailerId === posSelectedRetailerId) ||
      (r.id && r.id === posSelectedRetailerId)
    );

    const buyerName =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerName || selectedRet.businessName)
        : (posWalkinName || 'Walk-in B2B Chemist');

    const subTotal = posCart.reduce((sum, it) => sum + it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100), 0);
    const gst = posCart.reduce((sum, it) => sum + (it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100) * it.gstPercent) / 100, 0);
    const totalAmount = Math.round(subTotal + gst);

    const newParked = {
      id: `PARK-${getTrustedNowMs().toString().slice(-6)}`,
      savedAt: formatTrustedTime(undefined, { hour: '2-digit', minute: '2-digit', hour12: true }),
      buyerType: posBuyerType,
      buyerName,
      buyerGstin: posBuyerType === 'REGISTERED_RETAILER' ? selectedRet?.retailerGstin : posWalkinGstin,
      buyerDl: posBuyerType === 'REGISTERED_RETAILER' ? selectedRet?.retailerDl : posWalkinDl,
      buyerPhone: posBuyerType === 'REGISTERED_RETAILER' ? selectedRet?.phone : posWalkinPhone,
      buyerAddress: posBuyerType === 'REGISTERED_RETAILER' ? selectedRet?.address : posWalkinAddress,
      selectedRetailerId: posSelectedRetailerId,
      items: [...posCart],
      totalAmount,
      paymentMode: posPaymentMode
    };

    setParkedBills(prev => [newParked, ...prev.slice(0, 4)]); // Hold up to 5 bills
    setPosCart([]);
    setActionSuccessMsg(`Sale parked for ${buyerName} (Desk Cleared for Next Chemist)`);
    setTimeout(() => setActionSuccessMsg(''), 4000);
  };

  // Resume Parked Sale
  const handleResumeParkedSale = (parkedId: string) => {
    const bill = parkedBills.find(b => b.id === parkedId);
    if (!bill) return;

    setPosCart(bill.items);
    setPosBuyerType(bill.buyerType);
    if (bill.selectedRetailerId) setPosSelectedRetailerId(bill.selectedRetailerId);
    if (bill.buyerName && bill.buyerType === 'WALKIN') setPosWalkinName(bill.buyerName);
    if (bill.buyerGstin) setPosWalkinGstin(bill.buyerGstin);
    if (bill.buyerDl) setPosWalkinDl(bill.buyerDl);
    if (bill.buyerPhone) setPosWalkinPhone(bill.buyerPhone);
    if (bill.buyerAddress) setPosWalkinAddress(bill.buyerAddress);
    if (bill.paymentMode) setPosPaymentMode(bill.paymentMode);

    setParkedBills(prev => prev.filter(b => b.id !== parkedId));
    setIsParkedModalOpen(false);
    setActionSuccessMsg(`Resumed parked sale for ${bill.buyerName}`);
    setTimeout(() => setActionSuccessMsg(''), 3000);
  };

  // Discard Parked Sale
  const handleDeleteParkedSale = (parkedId: string) => {
    setParkedBills(prev => prev.filter(b => b.id !== parkedId));
  };

  // Complete Wholesale POS Billing & Generate Form 20B/21B Tax Invoice
  const handleCompleteWholesalePOS = async () => {
    if (posCart.length === 0) {
      alert('Cart is empty. Add products before billing.');
      return;
    }

    const selectedRet = retailers.find(r =>
      (r.retailerTenantId && r.retailerTenantId === posSelectedRetailerId) ||
      (r.businessId && r.businessId === posSelectedRetailerId) ||
      (r.retailerId && r.retailerId === posSelectedRetailerId) ||
      (r.id && r.id === posSelectedRetailerId)
    );

    const buyerName =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerName || selectedRet.businessName)
        : (posWalkinName || 'Walk-in Registered Chemist');

    const buyerGstin =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerGstin || selectedRet.gstin || '27AAACP0912K1Z8')
        : (posWalkinGstin || '27AAACP0912K1Z8');

    const buyerDlNo =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerDl || selectedRet.dlNumber || selectedRet.drugLicence20B || 'MH-MZ4-20B-182947')
        : (posWalkinDl || '20B-MH-PUN-9912');

    const buyerPhone =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerPhone || selectedRet.phone || '9822019481')
        : (posWalkinPhone || '9822019481');

    const buyerAddress =
      posBuyerType === 'REGISTERED_RETAILER' && selectedRet
        ? (selectedRet.retailerAddress || selectedRet.address || 'Shop No. 4, Market Yard, Pune - 411037')
        : (posWalkinAddress || 'Direct Wholesale Counter Handover');

    // Calculate Totals & Detect Inter-State Supply
    const sellerGstin = profileData?.tenant?.gstin || '27AABCM8234M1Z5';
    const sellerStateCode = sellerGstin.slice(0, 2);
    const buyerStateCode = (buyerGstin || sellerGstin).slice(0, 2);
    const isInterState = sellerStateCode !== buyerStateCode;

    const subTotal = posCart.reduce((acc, it) => acc + it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100), 0);
    const cashDiscountAmount = (subTotal * posCashDiscountPercent) / 100;
    const taxableAmount = Math.max(0, subTotal - cashDiscountAmount);
    const totalTax = posCart.reduce(
      (acc, it) =>
        acc + (it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100) * (1 - posCashDiscountPercent / 100) * it.gstPercent) / 100,
      0
    );

    const rawGrandTotal = taxableAmount + totalTax;
    const grandTotal = Math.round(rawGrandTotal);
    const roundOff = Number((grandTotal - rawGrandTotal).toFixed(2));

    // Check Credit Limit Safeguard
    if (posPaymentMode === 'CreditLedger' && selectedRet) {
      const avail = Number(
        selectedRet.availableCredit ??
          (selectedRet.creditLimit != null ? selectedRet.creditLimit - (selectedRet.outstandingBalance || 0) : 150000)
      );
      if (grandTotal > avail && !posCreditOverride) {
        alert(`Credit Limit Breach! Bill total (₹${grandTotal.toLocaleString('en-IN')}) exceeds Chemist available credit (₹${avail.toLocaleString('en-IN')}). Please approve Manager Override to proceed.`);
        return;
      }
    }

    try {
      const wsInvoiceNum = `WS-POS-26-${Math.floor(1000 + Math.random() * 9000)}`;
      const wsIdempotencyKey = `WS-${activeTenant}-${getTrustedNowMs()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const payload = {
        invoiceNumber: wsInvoiceNum,
        idempotencyKey: wsIdempotencyKey,
        buyerType: posBuyerType,
        buyerName,
        customerName: buyerName,
        buyerPhone,
        customerPhone: buyerPhone,
        buyerGstin,
        buyerDlNo,
        buyerAddress,
        retailerTenantId: selectedRet?.retailerTenantId || selectedRet?.id || posSelectedRetailerId,
        paymentMode: posPaymentMode,
        paymentMethod: posPaymentMode,
        tenderedCash: posTenderedCash,
        cashDiscountPercent: posCashDiscountPercent,
        isInterState,
        subTotal,
        discountTotal: cashDiscountAmount,
        taxableAmount,
        cgst: isInterState ? 0 : totalTax / 2,
        sgst: isInterState ? 0 : totalTax / 2,
        igst: isInterState ? totalTax : 0,
        roundOff,
        grandTotal,
        items: posCart
      };

      const res = await fetch(`/api/distributor/pos-bill?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        const invNum = data.invoiceNumber || wsInvoiceNum;

        if (data.txId) {
          await refreshEmergencyState();
        }

        const successMessage = data.txId
          ? `⚡ Emergency Offline Wholesale Bill #${invNum} Encrypted & Saved in Local Vault!`
          : data.syncedToRetailer
          ? `✅ Tax Invoice ${invNum} generated! Auto-inwarded to Chemist (${data.retailerName || buyerName}) with notification.`
          : `✅ Wholesale Tax Invoice ${invNum} generated & stock deducted!`;

        setActionSuccessMsg(successMessage);
        setTimeout(() => setActionSuccessMsg(''), 7000);

        // Open Tax Invoice Print Preview Modal immediately
        const paidNow = posPaymentMode === 'Split' ? (Number(posTenderedCash) || 0) : (posPaymentMode === 'Cash' || posPaymentMode === 'UPI' || posPaymentMode === 'BankTransfer' ? grandTotal : 0);
        const creditAmt = posPaymentMode === 'CreditLedger' ? grandTotal : (posPaymentMode === 'Split' ? Math.max(0, grandTotal - paidNow) : 0);
        const prevBal = Number(selectedRet?.outstandingBalance || 0);

        setActiveTaxInvoiceOrder({
          invoiceNumber: invNum,
          invoiceDate: getTrustedIsoDate(),
          retailerName: data.retailerName || buyerName,
          retailerGstin: buyerGstin,
          retailerDl: buyerDlNo,
          retailerAddress: buyerAddress,
          retailerPhone: buyerPhone,
          paymentTerms: posPaymentMode === 'CreditLedger' ? 'Chemist Credit (30 Days)' : (posPaymentMode === 'Split' ? 'Split (Cash + Khata)' : posPaymentMode),
          transporterName: 'Counter Delivery / Direct Handover',
          vehicleNumber: 'N/A (Dock Handover)',
          lrNumber: 'HANDOVER-POS',
          subTotal,
          cashDiscountPercent: posCashDiscountPercent,
          cashDiscountAmount,
          taxableAmount,
          taxAmount: totalTax,
          cgst: isInterState ? 0 : totalTax / 2,
          sgst: isInterState ? 0 : totalTax / 2,
          igst: isInterState ? totalTax : 0,
          isInterState,
          roundOff,
          totalAmount: grandTotal,
          items: [...posCart],
          khatabook: data.printData?.khatabook || {
            previousBalance: prevBal,
            billAmount: grandTotal,
            cashPaid: paidNow,
            creditAmount: creditAmt,
            closingBalance: prevBal + creditAmt
          }
        });

        setPosCart([]);
        setPosCreditOverride(false);
        if (isOnline) {
          fetchDistributorData();
        } else {
          fetchDistributorData(true);
        }
      } else {
        const errData = await res.json().catch(() => null);
        const errMsg = errData?.message || errData?.error || 'Failed to generate wholesale bill. Please check logs.';
        alert(`Wholesale Billing Notice: ${errMsg}`);
      }
    } catch (err) {
      console.error('Failed to complete wholesale POS bill', err);
      alert('Network error while completing wholesale bill. Please try again.');
    }
  };

  // Search Retailers
  const searchRetailers = async (q: string) => {
    try {
      setSearchingRetailers(true);
      setLookupErrorMsg('');
      const res = await fetch(`/api/distributor/retailers/search?tenantId=${activeTenant}&q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
        const qClean = q.trim().toLowerCase();
        const exact = Array.isArray(data)
          ? data.find((r: any) =>
              (r.businessId || '').toLowerCase() === qClean ||
              (r.tenantCode || '').toLowerCase() === qClean ||
              (r.gstin || '').toLowerCase() === qClean
            )
          : null;
        if (exact) setLookupPreviewRetailer(exact);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSearchingRetailers(false);
    }
  };

  // Exact PharmaSeven ID Lookup -> auto-fetch complete Chemist Profile
  const handleLookupPharmaSevenId = async (idOrCode: string, autoFillRegisterForm = false) => {
    const query = idOrCode.trim();
    if (!query) {
      setLookupErrorMsg('Enter PharmaSeven Store ID (e.g. PS-RET-000001), GSTIN, or Mobile.');
      return;
    }
    try {
      setSearchingRetailers(true);
      setLookupErrorMsg('');
      const res = await fetch(`/api/distributor/retailers/lookup?tenantId=${activeTenant}&idOrCode=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.found && data.retailer) {
          setLookupPreviewRetailer(data.retailer);
          if (autoFillRegisterForm) {
            setNewChemistForm(prev => ({
              ...prev,
              retailerTenantId: data.retailer.businessId || data.retailer.tenantCode || query.toUpperCase(),
              businessName: data.retailer.businessName || prev.businessName,
              ownerName: data.retailer.ownerName || prev.ownerName,
              phone: data.retailer.phone || prev.phone,
              email: data.retailer.email || prev.email,
              address: data.retailer.address || prev.address,
              city: data.retailer.city || prev.city,
              state: data.retailer.state || prev.state,
              pincode: data.retailer.pincode || prev.pincode,
              gstin: data.retailer.gstin && !data.retailer.gstin.includes('URD') ? data.retailer.gstin : prev.gstin,
              dlNo: data.retailer.dlNo || prev.dlNo
            }));
            setActionSuccessMsg(`⚡ Fetched live PharmaSeven account for ${data.retailer.businessName} (${data.retailer.businessId})!`);
            setTimeout(() => setActionSuccessMsg(''), 5000);
          }
        } else {
          setLookupPreviewRetailer(null);
          setLookupErrorMsg(data.message || `No PharmaSeven account found for "${query}". Create a Manual Chemist Account.`);
        }
      }
    } catch (err) {
      console.error(err);
      setLookupErrorMsg('Unable to look up PharmaSeven ID right now.');
    } finally {
      setSearchingRetailers(false);
    }
  };

  // Connect Retailer
  const handleConnectRetailer = async (retTenantId: string) => {
    try {
      const res = await fetch(`/api/distributor/retailers/connect?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({
          distributorTenantId: activeTenant,
          retailerTenantId: retTenantId,
          creditLimit: connectCreditLimit,
          creditDays: connectCreditDays,
          pricingCategory: connectPricingCategory
        })
      });
      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(`✅ ${data.message || 'B2B Retailer Connection activated & data synced!'}`);
        setTimeout(() => setActionSuccessMsg(''), 7000);
        setIsConnectModalOpen(false);
        setLookupPreviewRetailer(null);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveConnectionTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConnectionChemist) return;
    setSavingConnEdit(true);
    try {
      const targetId = editingConnectionChemist.retailerTenantId || editingConnectionChemist.businessId || editingConnectionChemist.id;
      const res = await fetch(`/api/distributor/retailers/${encodeURIComponent(targetId)}/connection?tenantId=${activeTenant}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': activeTenant },
        body: JSON.stringify({
          creditLimit: editConnLimit,
          creditDays: editConnDays,
          pricingCategory: editConnTier,
          status: editConnStatus
        })
      });
      if (res.ok) {
        setActionSuccessMsg(`✅ Updated credit terms & pricing tier for ${editingConnectionChemist.businessName || editingConnectionChemist.retailerName}!`);
        setTimeout(() => setActionSuccessMsg(''), 6000);
        setEditingConnectionChemist(null);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingConnEdit(false);
    }
  };

  // View Chemist Profile & History
  const handleViewChemistProfile = async (chemist: any) => {
    setSelectedChemistForProfile(chemist);
    setLoadingChemistHistory(true);
    try {
      const chemId = chemist.retailerTenantId || chemist.businessId || chemist.retailerId || chemist.id;
      const res = await fetch(`/api/distributor/retailers/${encodeURIComponent(chemId)}/history?tenantId=${activeTenant}`);
      if (res.ok) {
        const data = await res.json();
        setChemistHistoryData(data);
      } else {
        setChemistHistoryData(null);
      }
    } catch (err) {
      console.error('Failed to load chemist history', err);
      setChemistHistoryData(null);
    } finally {
      setLoadingChemistHistory(false);
    }
  };

  // Register New B2B Chemist Partner (Supports PharmaSeven Sync OR Manual Offline Account)
  const handleRegisterChemistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChemistForm.businessName.trim() || !newChemistForm.phone.trim()) {
      alert('Pharmacy / Business name and mobile phone are required.');
      return;
    }

    try {
      const res = await fetch(`/api/distributor/retailers/register?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify(newChemistForm)
      });

      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(`✅ ${data.message || 'B2B Chemist partner registered successfully!'}`);
        setTimeout(() => setActionSuccessMsg(''), 7000);
        setIsRegisterChemistModalOpen(false);
        setIsConnectModalOpen(false);
        setNewChemistForm({
          businessName: '',
          ownerName: '',
          phone: '',
          email: '',
          address: '',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411037',
          dlNo: '20B-MH-PUN-9912, 21B-MH-PUN-9913',
          gstin: '',
          retailerTenantId: '',
          pricingCategory: 'Standard B2B',
          creditLimit: 150000,
          creditDays: 30
        });
        fetchDistributorData();
      } else {
        const err = await res.json().catch(() => null);
        alert(err?.error || err?.message || 'Failed to register chemist.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error while registering chemist.');
    }
  };

  // Accept Connection Request
  const handleAcceptConnection = async (reqId: string, limit: number, days: number) => {
    try {
      const res = await fetch(`/api/distributor/connection-requests/${encodeURIComponent(reqId)}/accept?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({ creditLimit: limit, creditDays: days })
      });

      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(`🤝 ${data.message || 'Connection accepted successfully!'}`);
        setTimeout(() => setActionSuccessMsg(''), 7000);
        setApprovalModalRequest(null);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // -------------------------------------------------------------
  // KHATABOOK & PAYMENT COLLECTION HANDLERS
  // -------------------------------------------------------------
  const openKhatabookModal = async (chemist: any) => {
    setSelectedChemistForKhata(chemist);
    setIsKhatabookModalOpen(true);
    setLoadingKhata(true);
    setIsKhataPaymentDrawerOpen(false);
    try {
      const chemId = chemist.retailerTenantId || chemist.businessId || chemist.retailerId || chemist.id;
      const res = await fetch(`/api/distributor/retailers/${chemId}/khatabook?tenantId=${activeTenant}`);
      if (res.ok) {
        const data = await res.json();
        setKhatabookData(data);
      }
    } catch (err) {
      console.error('Failed to load Khatabook ledger', err);
    } finally {
      setLoadingKhata(false);
    }
  };

  const openPaymentModal = (chemist: any) => {
    setPayingChemist(chemist);
    setPaymentAmount(chemist.outstandingBalance || '');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentMode('UPI');
    setPaymentRefNumber('');
    setPaymentNotes('');
    setIsPaymentModalOpen(true);
  };

  const handleRecordPayment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!payingChemist) return;
    const numAmt = Number(paymentAmount);
    if (!numAmt || numAmt <= 0) {
      alert('Please enter a valid payment amount.');
      return;
    }

    const chemId = payingChemist.retailerTenantId || payingChemist.businessId || payingChemist.retailerId || payingChemist.id;
    setProcessingPayment(true);
    try {
      const res = await fetch(`/api/distributor/retailers/${chemId}/payments?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({
          amount: numAmt,
          paymentDate,
          paymentMode,
          referenceNumber: paymentRefNumber,
          notes: paymentNotes
        })
      });

      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(`✅ Payment of ₹${numAmt.toLocaleString('en-IN')} recorded successfully! Receipt #${data.receiptNumber}`);
        setTimeout(() => setActionSuccessMsg(''), 6000);
        setIsPaymentModalOpen(false);
        setIsKhataPaymentDrawerOpen(false);

        // Refresh chemist ledger if currently open
        if (selectedChemistForKhata) {
          openKhatabookModal(selectedChemistForKhata);
        }
        fetchDistributorData();
      } else {
        const err = await res.json().catch(() => null);
        alert(`Payment Error: ${err?.message || err?.error || 'Failed to record payment'}`);
      }
    } catch (err) {
      console.error('Payment error', err);
      alert('Network error while recording payment.');
    } finally {
      setProcessingPayment(false);
    }
  };

  const sendWhatsAppReminder = (chemist: any) => {
    const name = chemist.retailerName || chemist.businessName || 'Chemist Store';
    const owner = chemist.ownerName ? ` (${chemist.ownerName})` : '';
    const phone = (chemist.phone || chemist.retailerPhone || '9886012345').replace(/[^0-9]/g, '');
    const due = Number(chemist.outstandingBalance || 0);
    const msg = encodeURIComponent(
      `*Dear ${name}${owner},*\n\n` +
      `Your closing outstanding credit balance with MedSource Pharma Distributors is *₹${due.toLocaleString('en-IN', { minimumFractionDigits: 2 })}*.\n\n` +
      `Kindly arrange payment at your earliest convenience to ensure uninterrupted wholesale supply.\n` +
      `Bank & UPI Transfer Details:\n` +
      `• UPI ID: medsource@axisbank\n` +
      `• HDFC Bank A/C: 50200088991122 (IFSC: HDFC0001234)\n\n` +
      `Thank you for your business! 🙏\n*MedSource Pharma Distributors*`
    );
    window.open(`https://wa.me/91${phone.slice(-10)}?text=${msg}`, '_blank');
  };

  // Reject Connection Request
  const handleRejectConnection = async (reqId: string) => {
    if (!confirm('Are you sure you want to decline this chemist connection request?')) return;
    try {
      const res = await fetch(`/api/distributor/connection-requests/${encodeURIComponent(reqId)}/reject?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: { 'x-tenant-id': activeTenant }
      });
      if (res.ok) {
        setActionSuccessMsg('Connection request rejected.');
        setTimeout(() => setActionSuccessMsg(''), 5000);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Update Catalog Item
  const handleSaveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCatalogItem) return;

    try {
      const res = await fetch(`/api/distributor/products/${editingCatalogItem.id}?tenantId=${activeTenant}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({
          ptr: editPtr,
          scheme: editScheme,
          stock: editStock
        })
      });
      if (res.ok) {
        setActionSuccessMsg('Catalog item pricing & scheme updated successfully!');
        setEditingCatalogItem(null);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Accept Order
  const handleAcceptOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/distributor/orders/${orderId}/status?tenantId=${activeTenant}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({ status: 'ACCEPTED' })
      });
      if (res.ok) {
        setActionSuccessMsg('Order accepted and moved to dispatch queue!');
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Generate Invoice from Order
  const handleGenerateInvoice = async (orderId: string) => {
    try {
      const res = await fetch(`/api/distributor/orders/${orderId}/generate-invoice?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({})
      });
      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(`Invoice ${data.invoiceNumber} created!`);
        const baseOrder = data.order || orders.find(o => o.id === orderId);
        if (baseOrder) {
          setActiveTaxInvoiceOrder({
            ...baseOrder,
            invoiceNumber: data.invoiceNumber || baseOrder.invoiceNumber,
            items: Array.isArray(baseOrder.items) ? baseOrder.items : (Array.isArray(baseOrder.itemsJson) ? baseOrder.itemsJson : [])
          });
        }
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Inter-Depot Warehouse Stock Transfer
  const handleSubmitWarehouseTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferSourceWh || !transferTargetWh || transferSourceWh === transferTargetWh || !transferMedName || transferQty <= 0) {
      alert('Please select distinct source/destination depots, a medicine SKU, and quantity greater than 0.');
      return;
    }
    setTransferSubmitting(true);
    try {
      const res = await fetch(`/api/distributor/warehouse-transfer?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({
          sourceWarehouseId: transferSourceWh,
          targetWarehouseId: transferTargetWh,
          medicineName: transferMedName,
          quantity: transferQty
        })
      });
      if (res.ok) {
        const data = await res.json();
        setActionSuccessMsg(data.message || `Inter-depot transfer #${data.transferNumber || ''} recorded!`);
        setTimeout(() => setActionSuccessMsg(''), 5000);
        setIsWarehouseTransferOpen(false);
        fetchDistributorData();
      } else {
        const err = await res.json().catch(() => null);
        alert(err?.message || 'Unable to process depot transfer.');
      }
    } catch {
      alert('Network error while transferring stock between depots.');
    } finally {
      setTransferSubmitting(false);
    }
  };

  // Dispatch Order
  const handleDispatchOrder = async () => {
    try {
      const res = await fetch(`/api/distributor/orders/${dispatchOrderId}/dispatch?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': activeTenant
        },
        body: JSON.stringify({
          transporterName,
          vehicleNumber,
          lrNumber
        })
      });
      if (res.ok) {
        setActionSuccessMsg('Order dispatched and LR Note issued!');
        setIsDispatchModalOpen(false);
        fetchDistributorData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Business Profile details
  const businessId = profileData?.profile?.businessId || 'DIST-29-MEDSOURCE';
  const businessName = profileData?.tenant?.businessName || 'MedSource Pharma Distributors Pvt Ltd';
  const dl20B = profileData?.profile?.wholesaleDlNo20B || '20B-MH-PUN-7821';
  const dl21B = profileData?.profile?.wholesaleDlNo21B || '21B-MH-PUN-7822';
  const gstin = profileData?.tenant?.gstin || '27AABCM8234M1Z5';

  return (
    <div className={activeTab === 'wholesale_pos' ? 'flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:overflow-hidden' : 'space-y-6'}>
      {/* Action Success Toast */}
      {actionSuccessMsg && (
        <div className={`bg-emerald-600 text-white px-4 ${activeTab === 'wholesale_pos' ? 'py-1.5 shrink-0' : 'py-3'} rounded-xl shadow-lg flex items-center justify-between animate-fade-in text-xs font-bold`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{actionSuccessMsg}</span>
          </div>
          <button onClick={() => setActionSuccessMsg('')} className="text-emerald-100 hover:text-white cursor-pointer">✕</button>
        </div>
      )}

      {/* Top Header Banner (Hidden on Wholesale POS for full-screen focus) */}
      {activeTab !== 'wholesale_pos' && (
        <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 bg-teal-500/20 text-teal-100 border border-teal-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                Wholesale Pharma &amp; B2B Edition
              </span>
              <span className="text-xs text-teal-200 font-semibold whitespace-nowrap">
                • Form 20B/21B &amp; Cold-Chain (2°C-8°C)
              </span>
            </div>
            <h1 className="text-lg font-bold leading-snug">Wholesale B2B Distribution &amp; Central Depot Command</h1>
            <p className="text-xs text-teal-100/80 mt-0.5">
              Real-time chemist order fulfillment, multi-depot FEFO dispatch, e-Way bills &amp; B2B purchase ledger sync.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-2.5 py-1.5 bg-white/10 border border-white/20 rounded-xl flex items-center gap-1.5 text-[11px] font-mono font-bold text-teal-100 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-teal-300" />
              <span>{liveDateFormatted}</span>
              <span className="text-white">•</span>
              <span className="text-white font-black">{liveTimeFormatted}</span>
              <span className="text-[9px] bg-emerald-500/30 text-emerald-200 px-1 rounded">LIVE</span>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="View Wholesale Invoices & Process Sales Return"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                <span>Sales &amp; Return</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setLabelStudioSeedItem(null);
                setIsLabelStudioOpen(true);
              }}
              className="px-2.5 py-1.5 bg-slate-900/60 hover:bg-slate-900 border border-white/20 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Open Advanced Barcode & 2D Sticker Print Studio"
            >
              <Printer className="w-3.5 h-3.5 text-teal-300" />
              <span>Print Stickers</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConnectModalTab('PHARMASEVEN');
                setLookupPreviewRetailer(null);
                setLookupErrorMsg('');
                setIsConnectModalOpen(true);
                searchRetailers('');
              }}
              className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-200" />
              <span>Connect Chemist</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate('wholesale_pos');
                else setActiveTab('wholesale_pos');
                setTimeout(() => posSearchInputRef.current?.focus(), 60);
              }}
              className="px-3.5 py-1.5 bg-[#16B8B0] hover:bg-teal-400 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Launch Wholesale POS (F2)</span>
            </button>

            <button
              type="button"
              onClick={() => fetchDistributorData()}
              title="Refresh ERP Data"
              className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}



      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW & EXECUTIVE KPIS */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (() => {
        const invoiceRevenueTotal = depotInvoices.reduce((s, inv) => s + (Number(inv.grandTotal) || 0), 0);
        const displaySales = Number(dashboardData?.kpis?.todaySales ?? 0) || invoiceRevenueTotal;
        const nearExpiryCount = depotBatches.filter((b) => {
          const diff = Math.ceil((new Date(b.expiryDate).getTime() - getTrustedNowMs()) / 86400000);
          return diff >= 0 && diff <= 90;
        }).length || Number(dashboardData?.kpis?.inventory?.nearExpiryBatches ?? 0);
        const lowStockCount = catalog.filter((c) => Number(c.availableStock ?? 0) <= 20).length || Number(dashboardData?.kpis?.inventory?.lowStockProducts ?? 0);
        const pendingOrdersCount = orders.filter(o => o.status === 'PENDING' || o.status === 'PLACED' || o.status === 'ACCEPTED' || o.status === 'INVOICED').length;
        const computedCatalogValuation = catalog.reduce(
          (sum, c) => sum + Number(c.purchasePrice || c.ptr || 0) * Number(c.availableStock || 0),
          0
        );
        const stockVal = Number(dashboardData?.kpis?.inventory?.stockValuation ?? dashboardData?.kpis?.totalInventoryValue ?? 0) || computedCatalogValuation;

        return (
        <div className="space-y-5">
          {/* Quick All-Suite Shortcuts (Retailer + Wholesale Feature Parity) */}
          {onNavigate && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider px-1">Quick Suite Access:</span>
              {[
                {
                  label: 'Wholesale POS',
                  icon: Receipt,
                  tab: 'wholesale_pos',
                  action: () => (onNavigate ? onNavigate('wholesale_pos') : setActiveTab('wholesale_pos'))
                },
                { label: 'Sales & Returns', icon: RotateCcw, tab: 'sales' },
                { label: 'Manufacturing Inwards', icon: Truck, tab: 'purchase' },
                { label: 'Warehouse Stock', icon: Boxes, tab: 'inventory' },
                { label: 'Medicine Master', icon: Pill, tab: 'medicines' },
                { label: `Batch & Expiry (${nearExpiryCount})`, icon: Clock, tab: 'batches' },
                { label: 'B2B GST & Accounts', icon: FileSpreadsheet, tab: 'accounts' },
                { label: '10 Report Suites', icon: Activity, tab: 'reports' },
                { label: '20B/21B Compliance', icon: ShieldCheck, tab: 'compliance' }
              ].map((q) => {
                const QIcon = q.icon;
                return (
                  <button
                    key={q.tab}
                    type="button"
                    onClick={() => (q.action ? q.action() : onNavigate(q.tab))}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-[#008F91] border border-slate-200 hover:border-teal-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <QIcon className="w-3.5 h-3.5 text-[#008F91]" />
                    <span>{q.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Top Clickable KPI Cards (Bound to Live DB) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              onClick={() => onNavigate?.('sales')}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-teal-300 hover:shadow-md transition-all cursor-pointer group"
              title="Click to open Sales & Returns Register"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-[#008F91]">Recorded Wholesale Sales</span>
                <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl font-black text-slate-900 mt-2">
                ₹{displaySales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-bold mt-1">
                <ArrowUpRight className="w-3 h-3" />
                <span>{depotInvoices.length} invoices &bull; View Sales &amp; Returns →</span>
              </div>
            </div>

            <div
              onClick={() => setActiveTab('orders')}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
              title="Click to manage B2B Chemist Orders"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-blue-600">Active B2B Chemist Orders</span>
                <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <Boxes className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl font-black text-slate-900 mt-2">
                {pendingOrdersCount} Pending
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Total Orders: <strong className="text-slate-800">{orders.length}</strong> &bull; {retailers.length} KYC Chemists
              </div>
            </div>

            <div
              onClick={() => onNavigate?.('batches')}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-300 hover:shadow-md transition-all cursor-pointer group"
              title="Click to open Batch & Expiry Quarantine Control"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-amber-600">Near Expiry (&lt;90d) &amp; Stock Alerts</span>
                <span className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                  <Clock className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl font-black text-amber-600 mt-2">
                {nearExpiryCount} Expiring Batches
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-amber-700 font-semibold mt-1">
                <span>{lowStockCount} Low Stock SKUs</span>
                <span>&bull;</span>
                <span className="inline-flex items-center whitespace-nowrap">Inspect Batch Center →</span>
              </div>
            </div>

            <div
              onClick={() => onNavigate?.('inventory')}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group"
              title="Click to inspect Warehouse Stock Ledger"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 group-hover:text-emerald-600">Total Depot Stock Value</span>
                <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                  <IndianRupee className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl font-black text-slate-900 mt-2">
                ₹{stockVal.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Formulary: <strong className="text-slate-800">{catalog.length} SKUs</strong> &bull; {warehouses.length} Depot(s)
              </div>
            </div>
          </div>

          {/* Sales Analytics Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Wholesale Revenue &amp; Chemist Purchase Trend</h3>
                  <p className="text-xs text-slate-500">Real-time B2B invoicing performance</p>
                </div>
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setSalesRange('7d')}
                    className={`px-3 py-1 rounded-lg transition-all ${salesRange === '7d' ? 'bg-white shadow-xs text-[#008F91] font-bold' : 'text-slate-600'}`}
                  >
                    Last 7 Days
                  </button>
                  <button
                    onClick={() => setSalesRange('30d')}
                    className={`px-3 py-1 rounded-lg transition-all ${salesRange === '30d' ? 'bg-white shadow-xs text-[#008F91] font-bold' : 'text-slate-600'}`}
                  >
                    30 Days
                  </button>
                </div>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dashboardData?.charts?.dailySales || [
                    { day: 'Mon', sales: 120000 },
                    { day: 'Tue', sales: 145000 },
                    { day: 'Wed', sales: 165000 },
                    { day: 'Thu', sales: 130000 },
                    { day: 'Fri', sales: 195000 },
                    { day: 'Sat', sales: 220000 },
                    { day: 'Sun', sales: 184500 }
                  ]}>
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#008F91" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#008F91" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `₹${v / 1000}k`} />
                    <Tooltip formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Billing Value']} />
                    <Area type="monotone" dataKey="sales" stroke="#008F91" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSales)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Therapeutic Share */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-slate-900">Therapeutic Formulary Share</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Antibiotics', value: 35, color: '#008F91' },
                        { name: 'Cardiovascular', value: 25, color: '#16B8B0' },
                        { name: 'Gastro', value: 20, color: '#3984D6' },
                        { name: 'Analgesics', value: 20, color: '#F59E0B' }
                      ]}
                      dataKey="value"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {[{ color: '#008F91' }, { color: '#16B8B0' }, { color: '#3984D6' }, { color: '#F59E0B' }].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#008F91]"></span><span>Antibiotics (35%)</span></div>
                <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#16B8B0]"></span><span>Cardiovascular (25%)</span></div>
                <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#3984D6]"></span><span>Gastro (20%)</span></div>
                <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span><span>Analgesics (20%)</span></div>
              </div>
            </div>
          </div>

          {/* Recent Wholesale Invoices & Quick Returns Table (Parity with Retailer Overview) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#008F91]" />
                <h3 className="font-bold text-sm text-slate-900">Recent Wholesale Bills &amp; Tax Invoices</h3>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('sales')}
                  className="text-xs text-[#008F91] font-bold hover:underline cursor-pointer"
                >
                  Open Sales &amp; Returns Register →
                </button>
              )}
            </div>
            {depotInvoices.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No wholesale counter invoices yet. Click <strong>Launch Wholesale POS (F2)</strong> above to generate your first GST Tax Invoice.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="p-3">Invoice #</th>
                      <th className="p-3">Date &amp; Time</th>
                      <th className="p-3">Chemist / Buyer</th>
                      <th className="p-3">Payment</th>
                      <th className="p-3 text-right">Grand Total</th>
                      <th className="p-3 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {depotInvoices.slice(0, 8).map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="p-3 font-mono font-bold text-teal-800">{inv.invoiceNumber}</td>
                        <td className="p-3 text-slate-500">
                          {formatTrustedDate(inv.date)} {formatTrustedTime(inv.date, { hour: '2-digit', minute: '2-digit', hour12: true })}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">{inv.customerName || 'B2B Chemist Store'}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {inv.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className="p-3 text-right font-mono font-black text-slate-900">
                          ₹{Number(inv.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {onOpenReceipt && (
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(inv)}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                Thermal
                              </button>
                            )}
                            {onOpenStandardInvoice && (
                              <button
                                type="button"
                                onClick={() => onOpenStandardInvoice(inv)}
                                className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                A4 Tax
                              </button>
                            )}
                            {onNavigate && (
                              <button
                                type="button"
                                onClick={() => onNavigate('sales')}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                Return
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 2: WHOLESALE POS COUNTER BILLING (ULTRA-FAST & STREAMLINED) */}
      {/* ========================================================================= */}
      {activeTab === 'wholesale_pos' && (
        <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:overflow-hidden animate-fade-in">
          {/* Top Compact Buyer Card & Desk Actions (Single-Screen Header) */}
          <div className="shrink-0 bg-white px-3 py-1.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col gap-1.5 text-xs">
            {/* Row 1: Buyer Selector + Walk-in Toggle + Inline KYC/Credit Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[260px]">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#008F91] flex items-center justify-center font-bold border border-teal-200/60 shrink-0">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                {posBuyerType === 'REGISTERED_RETAILER' ? (
                  <div className="min-w-[200px] flex-1 max-w-md flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider shrink-0 whitespace-nowrap">
                      B2B Chemist:
                    </span>
                    <select
                      value={posSelectedRetailerId}
                      onChange={e => setPosSelectedRetailerId(e.target.value)}
                      className="w-full font-bold text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 hover:border-[#008F91] focus:border-[#008F91] outline-hidden cursor-pointer truncate"
                    >
                      <option value="">-- Select Registered Chemist --</option>
                      {retailers.map(r => {
                        const rId = r.retailerTenantId || r.businessId || r.retailerId || r.id;
                        const rName = r.retailerName || r.businessName || 'Registered Chemist';
                        const rCity = r.city || 'Pune';
                        const rLimit = Number(r.creditLimit || 150000).toLocaleString('en-IN');
                        return (
                          <option key={rId} value={rId}>
                            {rName} — {rCity} (Limit: ₹{rLimit})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">
                        Walk-in:
                      </span>
                      <input
                        type="text"
                        placeholder="Chemist / Clinic Name *"
                        value={posWalkinName}
                        onChange={e => setPosWalkinName(e.target.value)}
                        className="py-1 px-2 border border-slate-300 rounded-lg font-bold text-xs text-slate-900 focus:border-[#008F91] w-44 sm:w-48"
                      />
                      <input
                        type="text"
                        placeholder="GSTIN (15-digit)"
                        value={posWalkinGstin}
                        onChange={e => setPosWalkinGstin(e.target.value.toUpperCase())}
                        className="py-1 px-2 border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:border-[#008F91] w-36 uppercase"
                      />
                      <input
                        type="text"
                        placeholder="Drug License No *"
                        value={posWalkinDl}
                        onChange={e => setPosWalkinDl(e.target.value.toUpperCase())}
                        className="py-1 px-2 border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:border-[#008F91] w-44 sm:w-48 uppercase"
                      />
                    </div>
                  </div>
                )}

                {/* Toggle to Walkin / Chemist */}
                <button
                  type="button"
                  onClick={() => setPosBuyerType(prev => (prev === 'REGISTERED_RETAILER' ? 'WALKIN' : 'REGISTERED_RETAILER'))}
                  className="px-2 py-1 rounded-lg bg-teal-50/80 hover:bg-teal-100 border border-teal-200/80 text-[11px] text-[#008F91] font-bold cursor-pointer shrink-0 transition-colors whitespace-nowrap"
                >
                  {posBuyerType === 'REGISTERED_RETAILER' ? '+ Walk-in Chemist' : '← Registered Chemist'}
                </button>
              </div>

              {/* Inline Registered Chemist KYC & Credit Strip */}
              {posBuyerType === 'REGISTERED_RETAILER' && (() => {
                const selectedRetailer = retailers.find(x =>
                  (x.retailerTenantId && x.retailerTenantId === posSelectedRetailerId) ||
                  (x.businessId && x.businessId === posSelectedRetailerId) ||
                  (x.retailerId && x.retailerId === posSelectedRetailerId) ||
                  (x.id && x.id === posSelectedRetailerId)
                );

                if (!selectedRetailer) return null;

                const gstin = selectedRetailer.retailerGstin || selectedRetailer.gstin || '27AAACP0912K1Z8';
                const dl = selectedRetailer.retailerDl || selectedRetailer.dlNumber || '20B-MH-PUN-9912';
                const due = Number(selectedRetailer.outstandingBalance || 0);
                const limit = Number(selectedRetailer.creditLimit || 150000);
                const avail = Number(selectedRetailer.availableCredit ?? (limit - due));

                return (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-700 whitespace-nowrap">
                      GST: <strong className="text-slate-900">{gstin}</strong>
                    </span>
                    <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-slate-700 whitespace-nowrap hidden xl:inline-flex">
                      DL: <strong className="text-slate-900 ml-1">{dl}</strong>
                    </span>
                    <span className={`px-2 py-0.5 rounded-md border font-bold font-mono whitespace-nowrap ${due > 0 ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                      Due: ₹{due.toLocaleString('en-IN')}
                    </span>
                    <span className="px-2 py-0.5 bg-teal-50/70 border border-teal-200/80 rounded-md text-[#003F46] font-bold font-mono whitespace-nowrap">
                      Credit: ₹{avail.toLocaleString('en-IN')} / ₹{limit.toLocaleString('en-IN')}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Row 2: Desk Quick Actions + Live Clock + Barcode / Sticker Tools */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                <div className="px-2 py-1 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-1 text-[11px] font-mono font-bold text-[#003F46]">
                  <Clock className="w-3 h-3 text-[#008F91]" />
                  <span>{liveDateFormatted}</span>
                  <span>•</span>
                  <span className="font-black">{liveTimeFormatted}</span>
                  <span className="text-[9px] bg-emerald-600 text-white px-1 rounded">LIVE</span>
                </div>

                <ScannerStatusBadge />

                <button
                  type="button"
                  onClick={() => setIsCameraScannerOpen(true)}
                  className="px-2 py-1 text-[11px] text-[#003F46] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg font-bold cursor-pointer flex items-center gap-1"
                  title="Scan barcode via Webcam / Camera"
                >
                  <Camera className="w-3.5 h-3.5 text-[#008F91]" />
                  <span>Camera Scan</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLabelStudioSeedItem(null);
                    setIsLabelStudioOpen(true);
                  }}
                  className="px-2 py-1 text-[11px] text-white bg-slate-800 hover:bg-slate-900 rounded-lg font-bold cursor-pointer flex items-center gap-1"
                  title="Print Thermal / A4 Barcode & 2D QR Stickers"
                >
                  <Printer className="w-3.5 h-3.5 text-teal-300" />
                  <span>Print Stickers</span>
                </button>

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('sales')}
                    className="px-2 py-1 text-[11px] text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg font-bold cursor-pointer flex items-center gap-1"
                    title="Open Sales Register & Process Sales Return"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#008F91]" />
                    <span>Sales Return</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleParkCurrentSale}
                  disabled={posCart.length === 0}
                  className="px-2 py-1 text-[11px] text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg font-bold cursor-pointer flex items-center gap-1 disabled:opacity-40 transition-all"
                  title="Hold current sale (F6)"
                >
                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Hold (F6)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsParkedModalOpen(true)}
                  className="px-2 py-1 text-[11px] text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg font-bold cursor-pointer flex items-center gap-1 transition-all"
                >
                  <span>Parked Bills</span>
                  {parkedBills.length > 0 && (
                    <span className="px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px] font-black">
                      {parkedBills.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPosCart([])}
                  disabled={posCart.length === 0}
                  className="px-2 py-1 text-[11px] text-slate-500 hover:text-rose-600 font-bold cursor-pointer disabled:opacity-40 transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>

          {/* Barcode / Scan Alert Flash Toast */}
          {scanAlert && (
            <div className="shrink-0 bg-[#003F46] text-teal-100 border border-teal-400/40 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 animate-fade-in shadow-xs">
              <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{scanAlert}</span>
            </div>
          )}

          {/* Main 2-Column Split Layout (Fixed-Viewport Height-Locked on Desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
            {/* Left Column (8 of 12 = 67%): Fast Universal Search + Invoice Items Table + Fast Picks */}
            <div className="lg:col-span-8 flex flex-col gap-2 lg:min-h-0 lg:h-full">
              {/* Universal Barcode & Medicine Search Bar */}
              <div className="shrink-0 bg-white p-2 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5 relative">
                <div className="relative">
                  <Barcode className="w-4 h-4 absolute left-3 top-2 text-slate-400" />
                  <input
                    ref={posSearchInputRef}
                    data-barcode-input="true"
                    type="text"
                    placeholder="Scan EVM EWLS-126 / 2D / 1D Barcode Gun or Type Medicine... (F2 to focus)"
                    value={posSearchTerm}
                    onChange={e => setPosSearchTerm(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleBarcodeOrInstantAdd(posSearchTerm);
                      }
                    }}
                    className="w-full pl-9 pr-24 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold focus:border-[#008F91] focus:ring-2 focus:ring-[#008F91]/20 outline-hidden transition-all bg-slate-50/50 focus:bg-white"
                  />
                  <div className="absolute right-1.5 top-1 flex items-center gap-1">
                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono font-bold border border-slate-200">
                      F2
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBarcodeOrInstantAdd(posSearchTerm)}
                      className="px-2 py-0.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg text-[11px] font-bold cursor-pointer transition-all shadow-2xs"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                {/* Category Filter Chips */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold">
                    {['ALL', 'ANTIBIOTICS', 'GASTRO', 'ANALGESIC', 'CARDIAC'].map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPosCategoryFilter(cat)}
                        className={`px-2.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                          posCategoryFilter === cat
                            ? 'bg-[#008F91] text-white font-bold shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">
                    FEFO Auto Batch &bull; Form 20B/21B
                  </span>
                </div>

                {/* Instant Floating Search Results Overlay (Opens when typing) */}
                {posSearchTerm.trim().length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 z-30 bg-white rounded-2xl border border-teal-300 shadow-2xl p-2 max-h-80 overflow-y-auto space-y-1.5">
                    {(() => {
                      const matches = catalog.filter(p => {
                        const q = posSearchTerm.toLowerCase();
                        return (
                          p.name.toLowerCase().includes(q) ||
                          (p.genericName && p.genericName.toLowerCase().includes(q)) ||
                          (p.barcode && p.barcode.toLowerCase().includes(q))
                        );
                      }).slice(0, 8);

                      if (matches.length === 0) {
                        return (
                          <div className="p-4 text-center text-xs text-slate-500">
                            No depot medicines matching <strong className="text-slate-800">"{posSearchTerm}"</strong>. Press Enter to search anyway.
                          </div>
                        );
                      }

                      return matches.map(prod => {
                        const firstBatch = prod.batches && prod.batches.length > 0 ? prod.batches[0] : null;
                        const ptr = Number(prod.ptr || prod.purchasePrice || 140);
                        const mrp = Number(prod.mrp || 190);

                        return (
                          <div
                            key={prod.id}
                            className="p-2.5 border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 rounded-xl transition-all flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 truncate">{prod.name}</span>
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-sm bg-slate-100 text-slate-700">
                                  {prod.dosageForm || 'Tab'}
                                </span>
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded-sm border border-amber-200">
                                  Scheme: {prod.scheme || '10+1 Free'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {prod.genericName || 'Standard Formulation'} &bull; Batch: <span className="font-mono text-slate-800">{firstBatch?.batchNumber || 'AUG24D01'}</span> &bull; Exp: <span className="font-mono text-slate-800">{firstBatch?.expiryDate?.slice(0, 7) || '2027-08'}</span> &bull; Stock: <span className="text-emerald-700 font-bold">{prod.availableStock || 500}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right">
                                <div className="font-mono font-black text-slate-900 text-xs">PTR: ₹{ptr.toFixed(2)}</div>
                                <div className="text-[10px] text-slate-400 line-through">MRP: ₹{mrp.toFixed(2)}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  handleOpenBatchPicker(prod);
                                  setPosSearchTerm('');
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer"
                              >
                                Batches
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddProductToPosCart(prod);
                                  setPosSearchTerm('');
                                  posSearchInputRef.current?.focus();
                                }}
                                className="px-3 py-1 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg font-bold text-xs cursor-pointer shadow-2xs"
                              >
                                + Add
                              </button>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>

              {/* Invoice Items Table (Scrolls internally within fixed-height viewport) */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#008F91]" />
                    <h3 className="font-bold text-sm text-slate-900">
                      Wholesale Invoice Items
                    </h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                      {posCart.length} Lines &bull; {posCart.reduce((s, it) => s + it.quantity, 0)} Units
                    </span>
                  </div>

                  <span className="text-[11px] font-semibold text-slate-500">
                    Form 20B/21B Wholesale Bill
                  </span>
                </div>

                {posCart.length === 0 ? (
                  <div className="p-4 flex-1 flex flex-col items-center justify-center text-center space-y-2.5">
                    <div className="w-10 h-10 bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center mx-auto">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-800">Your wholesale bill is empty</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Scan a barcode or use the search bar above (Press F2) to add medicines to this bill.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 flex-wrap text-xs">
                      <span className="text-slate-400 text-[11px]">⚡ Fast Add:</span>
                      {catalog.slice(0, 3).map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleAddProductToPosCart(p)}
                          className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-lg font-bold text-xs cursor-pointer transition-all"
                        >
                          + {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-auto flex-1 min-h-0">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0 z-10">
                        <tr>
                          <th className="p-3 w-8">#</th>
                          <th className="p-3">Medicine &amp; Salt</th>
                          <th className="p-3">Batch &amp; Exp</th>
                          <th className="p-3">Pack</th>
                          <th className="p-3 text-center">Billed Qty</th>
                          <th className="p-3 text-center">Free Scheme</th>
                          <th className="p-3">PTR (₹)</th>
                          <th className="p-3">Disc%</th>
                          <th className="p-3">GST%</th>
                          <th className="p-3 text-right">Total (₹)</th>
                          <th className="p-3 text-right w-10">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {posCart.map((it, idx) => {
                          const lineBase = it.quantity * it.rate;
                          const lineDisc = (lineBase * (it.discountPercent || 0)) / 100;
                          const lineNet = lineBase - lineDisc;
                          const lineTax = (lineNet * it.gstPercent) / 100;
                          const lineTotal = lineNet + lineTax;

                          return (
                            <tr key={it.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                              <td className="p-3 min-w-[170px]">
                                <span className="font-bold text-slate-900 block">{it.name}</span>
                                <span className="text-[10px] text-slate-500 line-clamp-1">{it.genericName || 'Formula'}</span>
                              </td>
                              <td className="p-3 font-mono whitespace-nowrap">
                                <span className="font-bold text-slate-800 block">{it.batchNumber}</span>
                                <span className="text-[10px] text-slate-500">{it.expiryDate || '2027-08'}</span>
                              </td>
                              <td className="p-3 text-[11px] text-slate-600 whitespace-nowrap">{it.packSize || '10x10'}</td>

                              {/* Billed Qty Stepper */}
                              <td className="p-3">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = Math.max(1, it.quantity - 10);
                                      setPosCart(prev =>
                                        prev.map(c =>
                                          c.id === it.id
                                            ? { ...c, quantity: next, freeQty: Math.floor(next / 10) }
                                            : c
                                        )
                                      );
                                    }}
                                    className="w-5 h-5 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700 flex items-center justify-center cursor-pointer text-xs"
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    value={it.quantity}
                                    onChange={e => {
                                      const val = Math.max(1, Number(e.target.value) || 1);
                                      setPosCart(prev =>
                                        prev.map(c =>
                                          c.id === it.id
                                            ? { ...c, quantity: val, freeQty: Math.floor(val / 10) }
                                            : c
                                        )
                                      );
                                    }}
                                    className="w-14 p-1 border border-slate-300 rounded font-bold text-center text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = it.quantity + 10;
                                      setPosCart(prev =>
                                        prev.map(c =>
                                          c.id === it.id
                                            ? { ...c, quantity: next, freeQty: Math.floor(next / 10) }
                                            : c
                                        )
                                      );
                                    }}
                                    className="w-5 h-5 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700 flex items-center justify-center cursor-pointer text-xs"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>

                              {/* Editable Free Scheme Qty */}
                              <td className="p-3 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <span className="text-[10px] text-amber-700 font-bold">🎁</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={it.freeQty}
                                    onChange={e => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      setPosCart(prev => prev.map(c => (c.id === it.id ? { ...c, freeQty: val } : c)));
                                    }}
                                    className="w-12 p-1 border border-amber-300 bg-amber-50/70 rounded font-bold text-center text-amber-800 text-xs"
                                  />
                                </div>
                              </td>

                              {/* PTR Rate */}
                              <td className="p-3">
                                <input
                                  type="number"
                                  step="0.5"
                                  value={it.rate}
                                  onChange={e => {
                                    const val = Number(e.target.value) || 0;
                                    setPosCart(prev => prev.map(c => (c.id === it.id ? { ...c, rate: val } : c)));
                                  }}
                                  className="w-16 p-1 border border-slate-200 rounded font-mono font-bold text-xs"
                                />
                              </td>

                              {/* Trade Discount % */}
                              <td className="p-3">
                                <input
                                  type="number"
                                  min="0"
                                  max="50"
                                  value={it.discountPercent || 0}
                                  onChange={e => {
                                    const val = Number(e.target.value) || 0;
                                    setPosCart(prev => prev.map(c => (c.id === it.id ? { ...c, discountPercent: val } : c)));
                                  }}
                                  className="w-12 p-1 border border-slate-200 rounded text-center text-xs font-semibold"
                                />
                              </td>

                              <td className="p-3 text-slate-600 font-semibold">{it.gstPercent}%</td>

                              {/* Line Total */}
                              <td className="p-3 font-mono font-black text-slate-900 text-right whitespace-nowrap">
                                ₹{lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>

                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setPosCart(prev => prev.filter(c => c.id !== it.id))}
                                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer transition-colors"
                                  title="Remove item"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Fast-Picks Shelf (⚡ Popular Depot SKUs) */}
              <div className="shrink-0 bg-white p-2.5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Fast-Picks Depot Shelf</span>
                    <span className="text-[10px] text-slate-400 font-normal">(1-Click Counter Add)</span>
                  </div>
                  <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                    Standard Wholesale PTR
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                  {catalog
                    .filter(p => {
                      if (posCategoryFilter === 'ALL') return true;
                      const form = (p.dosageForm || p.category || '').toUpperCase();
                      const gen = (p.genericName || '').toUpperCase();
                      const nm = p.name.toUpperCase();
                      if (posCategoryFilter === 'ANTIBIOTICS' && !nm.includes('AUG') && !nm.includes('AZI') && !gen.includes('AMOX') && !gen.includes('AZITH')) return false;
                      if (posCategoryFilter === 'GASTRO' && !nm.includes('PAN') && !gen.includes('PANTO')) return false;
                      if (posCategoryFilter === 'ANALGESIC' && !nm.includes('DOLO') && !gen.includes('PARA')) return false;
                      return true;
                    })
                    .slice(0, 4)
                    .map(prod => {
                      const ptr = Number(prod.ptr || prod.purchasePrice || 140);
                      const mrp = Number(prod.mrp || 190);
                      return (
                        <div
                          key={prod.id}
                          className="p-2 border border-slate-200/80 hover:border-teal-400 rounded-xl bg-slate-50/50 hover:bg-teal-50/20 transition-all flex flex-col justify-between space-y-1 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900 line-clamp-1">{prod.name}</div>
                            <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px]">
                              <span className="font-mono font-bold text-slate-900 whitespace-nowrap">PTR: ₹{ptr.toFixed(0)}</span>
                              <span className="text-slate-400 line-through whitespace-nowrap">₹{mrp.toFixed(0)}</span>
                              <span className="px-1 py-0.2 rounded bg-amber-50 border border-amber-200/80 text-amber-800 font-bold text-[9px] truncate max-w-[72px]">
                                {prod.scheme || '10+1'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 pt-1 border-t border-slate-200/60">
                            <button
                              type="button"
                              onClick={() => handleOpenBatchPicker(prod)}
                              className="px-1.5 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md text-[10px] font-bold cursor-pointer"
                            >
                              Batches
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddProductToPosCart(prod)}
                              className="flex-1 py-0.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-md text-[10px] font-bold cursor-pointer transition-all shadow-2xs text-center"
                            >
                              + Quick Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Right Column (4 of 12 = 33%): Wholesale Bill Summary & Checkout Dock */}
            <div className="lg:col-span-4 flex flex-col lg:min-h-0 lg:h-full">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:h-full lg:min-h-0 overflow-hidden">
                <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-3.5 py-2">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 leading-tight">Wholesale Bill Summary</h3>
                    <p className="text-[10px] text-slate-400">Form 20B/21B Wholesale Compliance</p>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-bold border border-teal-200">
                    Marg Engine
                  </span>
                </div>

                {(() => {
                  const selectedRet = retailers.find(x =>
                    (x.retailerTenantId && x.retailerTenantId === posSelectedRetailerId) ||
                    (x.businessId && x.businessId === posSelectedRetailerId) ||
                    (x.retailerId && x.retailerId === posSelectedRetailerId) ||
                    (x.id && x.id === posSelectedRetailerId)
                  );

                  const buyerGstin =
                    posBuyerType === 'REGISTERED_RETAILER' && selectedRet
                      ? (selectedRet.retailerGstin || selectedRet.gstin || '27AAACP0912K1Z8')
                      : (posWalkinGstin || '27AAACP0912K1Z8');

                  const sellerGstin = profileData?.tenant?.gstin || '27AABCM8234M1Z5';
                  const isInterState = sellerGstin.slice(0, 2) !== (buyerGstin || sellerGstin).slice(0, 2);

                  const subTotal = posCart.reduce(
                    (acc, it) => acc + it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100),
                    0
                  );
                  const cashDiscountAmount = (subTotal * posCashDiscountPercent) / 100;
                  const taxableSubtotal = Math.max(0, subTotal - cashDiscountAmount);
                  const totalGst = posCart.reduce(
                    (acc, it) =>
                      acc +
                      (it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100) * (1 - posCashDiscountPercent / 100) * it.gstPercent) /
                        100,
                    0
                  );
                  const totalFreeUnits = posCart.reduce((acc, it) => acc + (it.freeQty || 0), 0);
                  const rawGrandTotal = taxableSubtotal + totalGst;
                  const grandTotal = Math.round(rawGrandTotal);
                  const roundOff = Number((grandTotal - rawGrandTotal).toFixed(2));

                  // Credit limit check
                  const availCredit = Number(
                    selectedRet?.availableCredit ??
                      (selectedRet?.creditLimit != null ? selectedRet.creditLimit - (selectedRet?.outstandingBalance || 0) : 150000)
                  );
                  const isCreditBreached = posPaymentMode === 'CreditLedger' && grandTotal > availCredit;

                  return (
                    <>
                      {/* Scrollable Breakdown & Calculator Region */}
                      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2 space-y-1.5 text-xs">
                        <div className="flex justify-between items-center text-slate-600">
                          <span className="font-medium">Gross Line Subtotal:</span>
                          <span className="font-mono font-bold text-slate-900">₹{subTotal.toFixed(2)}</span>
                        </div>

                        {/* Cash Discount (CD%) Selector */}
                        <div className="bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200/80 space-y-1">
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="font-bold text-slate-700">Cash Discount (CD%):</span>
                            <span className="font-mono text-emerald-700 font-bold">-₹{cashDiscountAmount.toFixed(2)}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[0, 1, 2, 3].map(pct => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setPosCashDiscountPercent(pct)}
                                className={`py-0.5 text-[11px] font-bold rounded-md border transition-all cursor-pointer text-center ${
                                  posCashDiscountPercent === pct
                                    ? 'bg-[#008F91] text-white border-[#008F91] shadow-2xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {pct === 0 ? 'None' : `${pct}%`}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-slate-700 font-semibold">
                          <span>Taxable Subtotal:</span>
                          <span className="font-mono font-bold text-slate-900">₹{taxableSubtotal.toFixed(2)}</span>
                        </div>

                        <div className="flex justify-between items-center text-emerald-700 font-bold">
                          <span>Free Units Applied:</span>
                          <span className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-emerald-800 text-[10px]">
                            +{totalFreeUnits} Free Units
                          </span>
                        </div>

                        {/* GST Split (Intra vs Inter) */}
                        {isInterState ? (
                          <div className="flex justify-between items-center text-slate-600">
                            <span>IGST (12% - Inter-State):</span>
                            <span className="font-mono font-semibold">₹{totalGst.toFixed(2)}</span>
                          </div>
                        ) : (
                          <div className="flex justify-between items-center text-slate-600 text-[11px]">
                            <span>CGST (6%) + SGST (6%):</span>
                            <span className="font-mono font-semibold">₹{(totalGst / 2).toFixed(2)} + ₹{(totalGst / 2).toFixed(2)}</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center text-slate-500 text-[11px]">
                          <span>Round Off:</span>
                          <span className="font-mono font-semibold">{roundOff >= 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span>
                        </div>

                        {/* Statutory E-Way Bill Notice if > 50,000 */}
                        {grandTotal > 50000 && (
                          <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-bold flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Part-A e-Way Bill mandatory (&gt; ₹50,000)</span>
                          </div>
                        )}

                        {/* Split Payment Calculator (Partial Cash + Balance to Khata) */}
                        {posPaymentMode === 'Split' && (
                          <div className="p-2.5 bg-teal-50/80 border border-teal-200 rounded-xl space-y-1.5 text-xs">
                            <div className="flex items-center justify-between font-bold text-teal-900 text-[11px]">
                              <span className="flex items-center gap-1">
                                <Zap className="w-3 h-3 text-teal-700" />
                                Split Billing (Cash + Khata)
                              </span>
                              <span className="font-mono font-black text-teal-800">₹{grandTotal.toLocaleString('en-IN')}</span>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                                Cash Received Now (₹):
                              </label>
                              <input
                                type="number"
                                min="0"
                                max={grandTotal}
                                value={posTenderedCash || ''}
                                placeholder="e.g. 500"
                                onChange={e => setPosTenderedCash(Number(e.target.value))}
                                className="w-full px-2.5 py-1 bg-white border border-teal-300 rounded-lg font-mono font-bold text-xs text-slate-900 focus:outline-teal-600 shadow-2xs"
                              />
                            </div>
                            <div className="bg-white/90 p-2 rounded-lg border border-teal-100 space-y-0.5 text-[11px] font-semibold text-slate-700">
                              <div className="flex justify-between">
                                <span>Added to Khata:</span>
                                <span className="font-bold text-rose-700 font-mono">
                                  ₹{Math.max(0, grandTotal - (Number(posTenderedCash) || 0)).toLocaleString('en-IN')}
                                </span>
                              </div>
                              {selectedRet && (() => {
                                const oldDue = Number(selectedRet.outstandingBalance || 0);
                                const newClosing = oldDue + Math.max(0, grandTotal - (Number(posTenderedCash) || 0));
                                return (
                                  <div className="flex justify-between text-slate-900 font-bold border-t border-slate-200 pt-0.5">
                                    <span>New Closing Due:</span>
                                    <span className="font-mono text-rose-800 font-black">
                                      ₹{newClosing.toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        )}

                        {/* Full Khata Mode Breakdown */}
                        {posPaymentMode === 'CreditLedger' && selectedRet && (() => {
                          const oldDue = Number(selectedRet.outstandingBalance || 0);
                          return (
                            <div className="p-2 bg-amber-50/80 border border-amber-200 rounded-xl space-y-0.5 text-[11px]">
                              <div className="flex items-center justify-between font-bold text-amber-900">
                                <span className="flex items-center gap-1">
                                  <BookOpen className="w-3 h-3 text-amber-700" />
                                  Added to Credit Khata:
                                </span>
                                <span className="font-mono font-bold text-amber-800">+₹{grandTotal.toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between font-bold text-slate-900">
                                <span>New Closing Balance:</span>
                                <span className="font-mono text-rose-800 font-black">
                                  ₹{(oldDue + grandTotal).toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Chemist Credit Warning & Manager Override */}
                        {isCreditBreached && (
                          <div className="p-2 bg-rose-50 border border-rose-300 rounded-xl text-[11px] space-y-1 text-rose-900">
                            <div className="flex items-center gap-1 font-bold">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span>Credit Limit Exceeded (Avail: ₹{availCredit.toLocaleString('en-IN')})</span>
                            </div>
                            <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                              <input
                                type="checkbox"
                                checked={posCreditOverride}
                                onChange={e => setPosCreditOverride(e.target.checked)}
                                className="w-3.5 h-3.5 text-[#008F91] rounded border-slate-300"
                              />
                              <span>Manager Override Authorized</span>
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Pinned Checkout Footer (Always Visible on Fixed Screen) */}
                      <div className="shrink-0 px-3.5 pt-2 pb-2 border-t border-slate-100 bg-white space-y-2 text-xs">
                        {/* Highlighted Grand Total Display Box */}
                        <div className="bg-gradient-to-r from-teal-50 to-emerald-50 px-3 py-2 rounded-xl border border-teal-200/90 flex items-center justify-between shadow-2xs">
                          <div>
                            <span className="text-[10px] uppercase font-bold text-teal-900 tracking-wider block leading-tight">
                              Grand Total (Payable)
                            </span>
                            <span className="text-[10px] text-slate-500 leading-tight">
                              Net B2B Tax Invoice Amount
                            </span>
                          </div>
                          <div className="text-xl font-black text-[#003F46] font-mono tracking-tight">
                            ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                        </div>

                        {/* Payment Method Selector */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-slate-700 text-[11px]">
                              Payment Mode <span className="text-[10px] font-normal text-slate-400">(F9 to cycle)</span>
                            </label>
                          </div>
                          <div className="grid grid-cols-6 gap-1.5">
                            {[
                              { id: 'Cash', label: '💵 Cash (F9)', span: 'col-span-2' },
                              { id: 'UPI', label: '📱 UPI / QR', span: 'col-span-2' },
                              { id: 'BankTransfer', label: '🏦 NEFT', span: 'col-span-2' },
                              { id: 'CreditLedger', label: '📖 Add to Khata', span: 'col-span-3' },
                              { id: 'Split', label: '⚡ Split (Cash+Khata)', span: 'col-span-3' }
                            ].map(pm => (
                              <button
                                key={pm.id}
                                type="button"
                                onClick={() => setPosPaymentMode(pm.id)}
                                className={`${pm.span} py-1.5 px-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer text-center truncate ${
                                  posPaymentMode === pm.id
                                    ? 'bg-[#003F46] text-white border-[#003F46] shadow-2xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {pm.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Invoice Print Format Selection */}
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-600">Print Format:</span>
                          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg font-bold">
                            <button
                              type="button"
                              onClick={() => setInvoicePrintFormat('A4')}
                              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                invoicePrintFormat === 'A4'
                                  ? 'bg-white text-[#008F91] shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              A4 Tax Invoice
                            </button>
                            <button
                              type="button"
                              onClick={() => setInvoicePrintFormat('THERMAL')}
                              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                invoicePrintFormat === 'THERMAL'
                                  ? 'bg-white text-[#008F91] shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              80mm Thermal
                            </button>
                          </div>
                        </div>

                        {/* Complete Sale Button */}
                        <button
                          type="button"
                          onClick={handleCompleteWholesalePOS}
                          disabled={posCart.length === 0 || (isCreditBreached && !posCreditOverride)}
                          className="w-full py-2.5 bg-[#008F91] hover:bg-[#007577] disabled:opacity-50 text-white rounded-xl font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Receipt className="w-4 h-4" />
                          <span>Complete Wholesale Sale &amp; Print (F10 / ↵)</span>
                        </button>

                        {/* Shortcuts Guide Footer */}
                        <div className="text-center text-[10px] text-slate-400 font-mono leading-tight">
                          F2 Search &bull; F4 Buyer &bull; F6 Hold &bull; F9 Pay &bull; F10 Bill
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: B2B ORDER DESK */}
      {/* ========================================================================= */}
      {activeTab === 'orders' && (() => {
        const filteredOrders = orders.filter(o => {
          if (orderFilter !== 'ALL') {
            if (orderFilter === 'PENDING') {
              if (!['PENDING', 'PLACED', 'REVIEW'].includes(o.status)) return false;
            } else if (orderFilter === 'PROCESSING') {
              if (!['PROCESSING', 'INVOICED', 'STOCK_RESERVED', 'BATCH_ALLOCATED', 'PACKED'].includes(o.status)) return false;
            } else if (o.status !== orderFilter) {
              return false;
            }
          }
          if (!orderSearchQuery) return true;
          const q = orderSearchQuery.toLowerCase();
          return (
            (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
            (o.retailerName && o.retailerName.toLowerCase().includes(q))
          );
        });

        return (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'PENDING', 'ACCEPTED', 'INVOICED', 'DISPATCHED', 'DELIVERED'].map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    orderFilter === st
                      ? 'bg-[#008F91] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Chemist or Order #..."
                  value={orderSearchQuery}
                  onChange={e => setOrderSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:border-[#008F91] outline-hidden"
                />
              </div>
              <button
                type="button"
                onClick={() => fetchDistributorData()}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer shrink-0"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredOrders.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Boxes className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">No B2B chemist orders match this filter</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Retail chemists linked to your depot ({businessId}) can place B2B replenishment orders, or you can bill directly at Wholesale POS.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {(orderFilter !== 'ALL' || orderSearchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOrderFilter('ALL');
                        setOrderSearchQuery('');
                      }}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Show All Orders
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('wholesale_pos')}
                    className="px-4 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    + Bill in Wholesale POS (F2)
                  </button>
                </div>
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-3">Order #</th>
                    <th className="p-3">Chemist / Retailer</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Lines</th>
                    <th className="p-3">Total Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map(order => {
                      const rawDate = order.orderDate || order.createdAt;
                      const formattedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toLocaleDateString('en-IN') : '—';
                      return (
                      <tr key={order.id} className="hover:bg-slate-50/60">
                        <td className="p-3 font-mono font-bold text-teal-800 whitespace-nowrap">{order.orderNumber}</td>
                        <td className="p-3">
                          <span className="font-bold text-slate-900 block">{order.retailerName}</span>
                          <span className="text-[10px] font-mono text-slate-500">GSTIN: {order.retailerGstin || '27AAACP0912K1Z8'}</span>
                        </td>
                        <td className="p-3 text-slate-600 whitespace-nowrap">{formattedDate}</td>
                        <td className="p-3 font-semibold text-slate-800 whitespace-nowrap">{order.items?.length || 0} Items</td>
                        <td className="p-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          ₹{Number(order.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-3">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                            order.status === 'DELIVERED' || order.status === 'GRN_VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.status === 'DISPATCHED'
                              ? 'bg-blue-100 text-blue-800'
                              : order.status === 'ACCEPTED' || order.status === 'INVOICED'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {order.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              View
                            </button>
                            {['PENDING', 'PLACED', 'REVIEW'].includes(order.status) && (
                              <button
                                type="button"
                                onClick={() => handleAcceptOrder(order.id)}
                                className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
                            {order.status === 'ACCEPTED' && (
                              <button
                                type="button"
                                onClick={() => handleGenerateInvoice(order.id)}
                                className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                              >
                                Invoice
                              </button>
                            )}
                            {['PROCESSING', 'INVOICED', 'ACCEPTED'].includes(order.status) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDispatchOrderId(order.id);
                                  setIsDispatchModalOpen(true);
                                }}
                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                              >
                                Dispatch
                              </button>
                            )}
                            {order.invoiceNumber && (
                              <button
                                type="button"
                                onClick={() => setActiveTaxInvoiceOrder(order)}
                                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                              >
                                Tax Bill
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 4: RETAIL CHEMIST NETWORK */}
      {/* ========================================================================= */}
      {activeTab === 'retailers' && (
        <div className="space-y-4">
          {/* Top Control Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900">
                  Verified Retail Chemist Network ({retailers.length} Chemist Partners)
                </h3>
                {connectionRequests.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold animate-pulse border border-amber-300">
                    {connectionRequests.length} Pending Approval
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Form 20B &amp; 21B statutory drug license verified chemist partners with live POS auto-inward linking
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-xl text-[11px] flex items-center gap-2">
                <span className="text-slate-500 font-semibold">My Wholesale ID:</span>
                <span className="font-mono font-black text-[#003F46]">{activeTenant}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeTenant);
                    setActionSuccessMsg(`📋 Copied Wholesale PharmaSeven ID "${activeTenant}" — share with chemists for 1-click connect!`);
                    setTimeout(() => setActionSuccessMsg(''), 4000);
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-md font-bold cursor-pointer"
                >
                  Copy ID
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsRegisterChemistModalOpen(true)}
                className="px-4 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Register / Manual Chemist</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setConnectModalTab('PHARMASEVEN');
                  setLookupPreviewRetailer(null);
                  setLookupErrorMsg('');
                  setIsConnectModalOpen(true);
                  searchRetailers('');
                }}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors"
              >
                <UserCheck className="w-4 h-4 text-slate-600" />
                <span>🔗 Connect by PharmaSeven ID</span>
              </button>
            </div>
          </div>

          {/* Incoming Chemist Connection Requests Banner */}
          {connectionRequests.length > 0 && (
            <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-100 rounded-xl text-amber-800">
                    <BadgeAlert className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-amber-900">
                      Pending Chemist Connection Requests ({connectionRequests.length} Chemist Awaiting Approval)
                    </h4>
                    <p className="text-[11px] text-amber-700">
                      These retail pharmacies entered your Wholesale Depot Code. Review and accept to unlock direct ordering and automated invoice inwards.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {connectionRequests.map(req => (
                  <div key={req.id} className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-bold text-slate-900 text-xs block">{req.retailerStoreName}</span>
                        <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 inline-block mt-0.5">
                          Retailer ID: {req.retailerTenantId}
                        </span>
                      </div>
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                        Pending Handshake
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-0.5">
                      <div>Owner: <strong>{req.ownerName || 'Verified Pharmacist'}</strong> &bull; {req.phone || '+91 98860 12345'}</div>
                      <div className="text-[10px] font-mono text-slate-500">GST: {req.retailerGstin} | DL: {req.dlNo || '20B-MH-PUN-9912'}</div>
                      <div className="text-[10px] text-slate-500 truncate">{req.address || 'Pune, Maharashtra'}</div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleRejectConnection(req.id)}
                        className="px-3 py-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setApprovalModalRequest(req);
                          setApproveCreditLimit(req.creditLimit || 150000);
                          setApproveCreditDays(req.creditDays || 30);
                        }}
                        className="px-3.5 py-1 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Accept &amp; Approve</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* KHATABOOK / UDHAR BAHI-KHATA AGGREGATE STRIP & RECOVERY SUMMARY           */}
          {/* ========================================================================= */}
          {(() => {
            const totalMarketUdhar = retailers.reduce((acc, r) => acc + (Number(r.outstandingBalance) || 0), 0);
            const dueChemistsCount = retailers.filter(r => (Number(r.outstandingBalance) || 0) > 0).length;
            const zeroDueChemistsCount = retailers.filter(r => (Number(r.outstandingBalance) || 0) === 0).length;
            const totalSanctionedLimit = retailers.reduce((acc, r) => acc + (Number(r.creditLimit) || 0), 0);

            return (
              <div className="space-y-3">
                {/* 4 Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-gradient-to-br from-rose-50 to-white p-4 rounded-2xl border border-rose-200 shadow-2xs flex flex-col justify-between space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-rose-800">
                      <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse shrink-0"></span>
                        <span className="truncate">Market Receivables</span>
                      </span>
                      <BookOpen className="w-4 h-4 text-rose-600 shrink-0" />
                    </div>
                    <div className="text-xl font-black font-mono text-rose-900">
                      ₹{totalMarketUdhar.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <p className="text-[10px] text-rose-700/80">Active recovery balance from {dueChemistsCount} chemist partner(s)</p>
                  </div>

                  <div className="bg-gradient-to-br from-amber-50 to-white p-4 rounded-2xl border border-amber-200 shadow-2xs flex flex-col justify-between space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-amber-800">
                      <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">Accounts With Due</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 font-extrabold text-[10px] shrink-0 whitespace-nowrap">
                        Recovery
                      </span>
                    </div>
                    <div className="text-xl font-black font-mono text-amber-900">
                      {dueChemistsCount} <span className="text-xs font-semibold text-amber-800">Partners</span>
                    </div>
                    <p className="text-[10px] text-amber-700/80">Pending payment clearing within terms</p>
                  </div>

                  <div className="bg-gradient-to-br from-emerald-50 to-white p-4 rounded-2xl border border-emerald-200 shadow-2xs flex flex-col justify-between space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-emerald-800">
                      <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">Zero Due Accounts</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 font-extrabold text-[10px] shrink-0 whitespace-nowrap">
                        100% Paid
                      </span>
                    </div>
                    <div className="text-xl font-black font-mono text-emerald-900">
                      {zeroDueChemistsCount} <span className="text-xs font-semibold text-emerald-800">Chemists</span>
                    </div>
                    <p className="text-[10px] text-emerald-700/80">All dues cleared, maximum credit available</p>
                  </div>

                  <div className="bg-gradient-to-br from-teal-50 to-white p-4 rounded-2xl border border-teal-200 shadow-2xs flex flex-col justify-between space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-teal-800">
                      <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                        <span className="truncate">Approved Credit Limit</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-bold text-[10px] shrink-0 whitespace-nowrap">
                        Total Limit
                      </span>
                    </div>
                    <div className="text-xl font-black font-mono text-teal-950">
                      ₹{totalSanctionedLimit.toLocaleString('en-IN')}
                    </div>
                    <p className="text-[10px] text-teal-700/80">Aggregated credit limit across network</p>
                  </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                    <span className="text-xs font-bold text-slate-700">Ledger Filter:</span>
                    {[
                      { id: 'ALL', label: `All Chemists (${retailers.length})` },
                      { id: 'PENDING_DUE', label: `🔴 Pending Due (${dueChemistsCount})` },
                      { id: 'ZERO_DUE', label: `🟢 Zero Due (${zeroDueChemistsCount})` }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setChemistViewFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          chemistViewFilter === tab.id
                            ? 'bg-[#003F46] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search chemist by name, phone, GSTIN or ID..."
                      value={chemistNetworkSearch}
                      onChange={e => setChemistNetworkSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:border-[#008F91] outline-hidden"
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Chemist Partners Grid */}
          {(() => {
            const filteredRetailers = retailers.filter(ret => {
              const rBalance = Number(ret.outstandingBalance || 0);
              if (chemistViewFilter === 'PENDING_DUE' && rBalance <= 0) return false;
              if (chemistViewFilter === 'ZERO_DUE' && rBalance > 0) return false;
              if (chemistNetworkSearch.trim()) {
                const q = chemistNetworkSearch.trim().toLowerCase();
                const name = (ret.retailerName || ret.businessName || '').toLowerCase();
                const id = (ret.retailerTenantId || ret.businessId || ret.retailerId || ret.id || '').toLowerCase();
                const phone = (ret.phone || '').toLowerCase();
                const gstin = (ret.retailerGstin || ret.gstin || '').toLowerCase();
                return name.includes(q) || id.includes(q) || phone.includes(q) || gstin.includes(q);
              }
              return true;
            });

            if (filteredRetailers.length === 0) {
              return (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">No chemist partners match your filter</h4>
                    <p className="text-xs text-slate-500 mt-1">Reset filters or register / connect a new Retail Chemist partner.</p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setChemistViewFilter('ALL');
                        setChemistNetworkSearch('');
                      }}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Show All Chemists
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRegisterChemistModalOpen(true)}
                      className="px-4 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      + Register New B2B Chemist
                    </button>
                  </div>
                </div>
              );
            }

            return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRetailers.map(ret => {
              const rId = ret.retailerTenantId || ret.businessId || ret.retailerId || ret.id;
              const rName = ret.retailerName || ret.businessName || 'Verified Chemist Store';
              const rGstin = ret.retailerGstin || ret.gstin || '27AAACP0912K1Z8';
              const rDl = ret.retailerDl || ret.dlNumber || '20B-MH-PUN-9912, 21B-MH-PUN-9913';
              const rLimit = Number(ret.creditLimit || 150000);
              const rBalance = Number(ret.outstandingBalance || 0);
              const avail = Number(ret.availableCredit ?? (rLimit - rBalance));

              return (
                <div key={rId} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3 hover:border-teal-300 transition-all flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">{rName}</h4>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200" title="Retailer Linked Tenant ID">
                            ID: {rId}
                          </span>
                          {ret.isManualAccount ? (
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded">
                              Manual / Offline
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded">
                              PharmaSeven Synced
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {ret.city || 'Pune'}{ret.pincode ? ` (${ret.pincode})` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full">
                          ✓ Form 20/21
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold">
                          {ret.pricingCategory || 'Standard B2B'}
                        </span>
                      </div>
                    </div>

                    {/* KHATABOOK PROMINENT UDHAR STATUS BADGE */}
                    {rBalance > 0 ? (
                      <div className="p-3 bg-gradient-to-r from-rose-50 to-rose-100/60 border border-rose-200 rounded-2xl flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>
                            OUTSTANDING DUE
                          </span>
                          <div className="text-base font-black font-mono text-rose-900 mt-0.5">
                            ₹{rBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openPaymentModal(ret)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Receive Payment</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-3 bg-gradient-to-r from-emerald-50 to-emerald-100/50 border border-emerald-200 rounded-2xl flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Zero Due (Account Clear)
                          </span>
                          <div className="text-sm font-black font-mono text-emerald-800 mt-0.5">
                            ₹0.00 Due
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-200/80 px-2.5 py-1 rounded-full">
                          100% Cleared
                        </span>
                      </div>
                    )}

                    <div className="space-y-1 text-xs text-slate-600">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Owner:</span>
                        <span className="font-semibold text-slate-800">{ret.ownerName || 'Dr. Ramesh Patil'}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Mobile:</span>
                        <span className="font-mono text-slate-800">{ret.phone || '+91 98860 12345'}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className="text-slate-500">GSTIN:</span>
                        <span className="font-bold text-slate-800">{rGstin}</span>
                      </div>
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className="text-slate-500">DL No:</span>
                        <span className="font-bold text-slate-800 truncate max-w-[170px]" title={rDl}>{rDl}</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-600 font-semibold text-[11px]">
                        <span>Available Credit:</span>
                        <span className="text-emerald-700 font-black">₹{avail.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-[#008F91] h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, (rBalance / rLimit) * 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>Used: ₹{rBalance.toLocaleString('en-IN')}</span>
                        <span>Limit: ₹{rLimit.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Terms: <strong>{ret.creditDays || 30} Days Net</strong></span>
                      <span className="text-[10px] text-emerald-700 font-bold">Auto-Inward Ready</span>
                    </div>

                    {/* Action Buttons Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openKhatabookModal(ret)}
                        className="px-2.5 py-2 bg-gradient-to-r from-teal-50 to-teal-100 hover:from-teal-100 hover:to-teal-200 border border-teal-200 text-[#003F46] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                        title="View Credit Ledger"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#008F91]" />
                        <span>Khatabook Ledger</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => sendWhatsAppReminder(ret)}
                        className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                        title="Send WhatsApp Payment Reminder"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                        <span>WhatsApp Reminder</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleViewChemistProfile(ret)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>View Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPosSelectedRetailerId(rId);
                          if (onNavigate) onNavigate('wholesale_pos');
                          else setActiveTab('wholesale_pos');
                        }}
                        className="px-2.5 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shadow-xs transition-colors"
                      >
                        <span>POS Bill &rarr;</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingConnectionChemist(ret);
                          setEditConnLimit(Number(ret.creditLimit || 150000));
                          setEditConnDays(Number(ret.creditDays || 30));
                          setEditConnTier(ret.pricingCategory || 'Standard B2B');
                          setEditConnStatus(ret.status || 'ACTIVE');
                        }}
                        className="sm:col-span-2 px-2.5 py-1.5 bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-[#008F91] border border-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Adjust Credit Limit / Tier / Hold Status</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
            );
          })()}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: WHOLESALE CATALOG & PTR */}
      {/* ========================================================================= */}
      {activeTab === 'catalog' && (() => {
        const filteredCatalog = catalog.filter(c => {
          if (!catalogSearchQuery) return true;
          const q = catalogSearchQuery.toLowerCase();
          return (
            c.name.toLowerCase().includes(q) ||
            (c.genericName && c.genericName.toLowerCase().includes(q)) ||
            (c.barcode && c.barcode.toLowerCase().includes(q))
          );
        });
        const safeCatalogPage = Math.min(catalogPage, Math.max(1, Math.ceil(filteredCatalog.length / CATALOG_PAGE_SIZE)));
        const pagedCatalog = filteredCatalog.slice(
          (safeCatalogPage - 1) * CATALOG_PAGE_SIZE,
          safeCatalogPage * CATALOG_PAGE_SIZE
        );

        return (
        <div className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-slate-900">Wholesale Formulary &amp; PTR Price Master ({catalog.length} SKUs)</h3>
              <p className="text-xs text-slate-500">Price to Retailer (PTR), GST Rates, Active Wholesale Schemes &amp; Bulk Barcode Stickers</p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 absolute left-3 top-2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Medicine or Formula..."
                  value={catalogSearchQuery}
                  onChange={e => setCatalogSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:border-[#008F91] outline-hidden"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setLabelStudioSeedItem(null);
                  setIsLabelStudioOpen(true);
                }}
                className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  {selectedCatalogIds.size > 0 ? `Print Stickers (${selectedCatalogIds.size})` : 'Print Stickers'}
                </span>
              </button>

              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('medicines')}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-teal-300" />
                  <span>Full Medicine Master</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredCatalog.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <Pill className="w-9 h-9 text-slate-300 mx-auto" />
                <h4 className="font-bold text-sm text-slate-800">No formulary medicines matching &ldquo;{catalogSearchQuery}&rdquo;</h4>
                <button
                  type="button"
                  onClick={() => setCatalogSearchQuery('')}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Clear Search
                </button>
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-3 w-8 text-center">
                      <input
                        type="checkbox"
                        aria-label="Select all catalog medicines for sticker print"
                        checked={catalog.length > 0 && catalog.every((c) => selectedCatalogIds.has(c.id))}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedCatalogIds(new Set(catalog.map((c) => c.id)));
                          else setSelectedCatalogIds(new Set());
                        }}
                        className="accent-[#008F91] cursor-pointer"
                      />
                    </th>
                    <th className="p-3">Brand &amp; Composition</th>
                    <th className="p-3">Pack Size</th>
                    <th className="p-3">Active Scheme</th>
                    <th className="p-3">PTR (₹)</th>
                    <th className="p-3">MRP (₹)</th>
                    <th className="p-3">GST%</th>
                    <th className="p-3">Available Stock</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedCatalog.map(item => (
                      <tr key={item.id} className={`hover:bg-slate-50/60 ${selectedCatalogIds.has(item.id) ? 'bg-teal-50/50' : ''}`}>
                        <td className="p-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.name} for sticker print`}
                            checked={selectedCatalogIds.has(item.id)}
                            onChange={(e) => {
                              setSelectedCatalogIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(item.id);
                                else next.delete(item.id);
                                return next;
                              });
                            }}
                            className="accent-[#008F91] cursor-pointer"
                          />
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-slate-900 block">{item.name}</span>
                          <span className="text-[10px] text-teal-800">{item.genericName || item.composition}</span>
                        </td>
                        <td className="p-3 text-slate-600">{item.packSize || '10x10 Strips'}</td>
                        <td className="p-3 font-bold text-amber-700">{item.scheme || '10+1 Free'}</td>
                        <td className="p-3 font-mono font-bold text-slate-900">₹{Number(item.ptr || item.purchasePrice || 140).toFixed(2)}</td>
                        <td className="p-3 font-mono text-slate-500">₹{Number(item.mrp || 190).toFixed(2)}</td>
                        <td className="p-3">{item.gstRate || 12}%</td>
                        <td className="p-3">
                          <span className="font-bold text-emerald-700">{item.availableStock ?? 0}</span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setLabelStudioSeedItem(item);
                                setIsLabelStudioOpen(true);
                              }}
                              className="p-1.5 text-slate-500 hover:text-[#008F91] cursor-pointer"
                              title="Print Barcode Sticker"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatalogItem(item);
                                setEditPtr(Number(item.ptr || 140));
                                setEditScheme(item.scheme || '10+1 Free');
                                setEditStock(Number(item.availableStock ?? 0));
                              }}
                              className="p-1.5 text-slate-600 hover:text-[#008F91] cursor-pointer"
                              title="Edit PTR / Scheme / Stock"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            )}
            <TablePaginationFooter
              currentPage={catalogPage}
              totalItems={filteredCatalog.length}
              pageSize={CATALOG_PAGE_SIZE}
              onPageChange={setCatalogPage}
              itemLabel="SKUs"
            />
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 6: MULTI-DEPOT & FIELD FORCE */}
      {/* ========================================================================= */}
      {activeTab === 'warehouses' && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Depot Warehouses &amp; Cold-Chain Vaults ({warehouses.length})</h3>
              <p className="text-xs text-slate-500">Multi-depot cold-chain storage monitoring, supervisor assignment, and inter-depot stock transfer</p>
            </div>
            {warehouses.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setTransferSourceWh(warehouses[0]?.id || '');
                  setTransferTargetWh(warehouses[1]?.id || '');
                  setTransferMedName(catalog[0]?.name || '');
                  setTransferQty(25);
                  setIsWarehouseTransferOpen(true);
                }}
                className="px-3.5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Transfer Stock Between Depots</span>
              </button>
            )}
          </div>

          {warehouses.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500 shadow-xs">
              No depot warehouses configured yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {warehouses.map(wh => (
                <div key={wh.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 hover:border-teal-300 transition-all">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm text-slate-900">{wh.name}</h4>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-mono text-[10px] font-bold rounded">
                          {wh.warehouseCode || wh.code || 'WH-01'}
                        </span>
                        {wh.isMain && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                            Primary Hub
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {wh.address || 'Market Yard Logistics Hub'}{wh.city ? `, ${wh.city}` : ''}{wh.state ? `, ${wh.state}` : ''}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 bg-teal-50 text-teal-800 text-[10px] font-bold rounded-lg border border-teal-200 shrink-0 whitespace-nowrap">
                      Cold-Chain: 2°C - 8°C
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Storage Capacity</span>
                      <span className="font-bold text-slate-800">
                        {wh.capacitySqFt ? `${Number(wh.capacitySqFt).toLocaleString('en-IN')} Sq Ft` : (wh.capacity || '10,000 Boxes')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Depot In-Charge</span>
                      <span className="font-bold text-slate-800 block">{wh.managerName || wh.inCharge || 'Pharmacist Supervisor'}</span>
                      {wh.managerPhone && <span className="text-[10px] font-mono text-slate-500">{wh.managerPhone}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <h3 className="font-bold text-sm text-slate-900 mb-3">Field Sales Representatives &amp; Chemist Beat Routes ({salesmen.length})</h3>
            {salesmen.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500 shadow-xs">
                No field sales representatives assigned yet.
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {salesmen.map(sm => (
                <div key={sm.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2.5 hover:border-teal-300 transition-all">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{sm.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-bold shrink-0">
                      {sm.routeArea || sm.beatRoute || 'Route A'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono">Phone: {sm.phone || '+91 98220 00112'}</p>
                  <div className="flex justify-between text-xs pt-2 border-t border-slate-100 font-semibold">
                    <span className="text-slate-500">Monthly Target:</span>
                    <span className="text-emerald-700 font-mono font-bold">
                      ₹{Number(sm.targetMonthlySales ?? sm.target ?? 50000).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: FEFO MULTI-BATCH SELECTOR MODAL */}
      {/* ========================================================================= */}
      {isBatchModalOpen && selectedProductForBatch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">{selectedProductForBatch.name}</h3>
                <p className="text-xs text-slate-500">{selectedProductForBatch.genericName || 'Formula'}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsBatchModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block font-bold text-slate-700">Available Depot Batches (FEFO Order)</label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedProductForBatch.batches && selectedProductForBatch.batches.length > 0
                  ? selectedProductForBatch.batches
                  : [
                      { batchNumber: 'AUG24D01', expiryDate: '2027-08-31', quantity: 380, mrp: 223.5, rate: 170 },
                      { batchNumber: 'AUG24D02', expiryDate: '2028-02-28', quantity: 250, mrp: 223.5, rate: 170 }
                    ]
                ).map((b: any) => (
                  <div
                    key={b.batchNumber}
                    onClick={() => setBatchModalSelectedNo(b.batchNumber)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                      batchModalSelectedNo === b.batchNumber
                        ? 'bg-teal-50/70 border-[#008F91] ring-1 ring-[#008F91]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900 block">{b.batchNumber}</span>
                      <span className="text-[11px] text-slate-500">Exp: {b.expiryDate?.slice(0, 7) || '2027-08'}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-slate-800">PTR: ₹{Number(b.rate || selectedProductForBatch.ptr || 170).toFixed(2)}</span>
                      <span className="text-[11px] text-emerald-700 font-bold block">Available: {b.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Billed Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={batchModalQty}
                    onChange={e => {
                      const v = Math.max(1, Number(e.target.value) || 1);
                      setBatchModalQty(v);
                      setBatchModalFreeQty(Math.floor(v / 10));
                    }}
                    className="w-full p-2 border border-slate-300 rounded-xl font-bold text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Scheme Free</label>
                  <input
                    type="number"
                    min="0"
                    value={batchModalFreeQty}
                    onChange={e => setBatchModalFreeQty(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full p-2 border border-amber-300 bg-amber-50/60 rounded-xl font-bold text-amber-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trade Disc %</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={batchModalDisc}
                    onChange={e => setBatchModalDisc(Number(e.target.value) || 0)}
                    className="w-full p-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsBatchModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchModal}
                className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
              >
                + Add Batch to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PARKED BILLS (HOLD CART) */}
      {/* ========================================================================= */}
      {isParkedModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PauseCircle className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">Held &amp; Parked Counter Sales ({parkedBills.length})</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsParkedModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {parkedBills.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                <PauseCircle className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p>No parked sales on hold.</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Press F6 during billing to park the current sale.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {parkedBills.map(b => (
                  <div key={b.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{b.buyerName}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded font-semibold">{b.savedAt}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {b.items.length} Lines &bull; Total: <strong className="font-mono text-slate-900">₹{b.totalAmount.toLocaleString('en-IN')}</strong> &bull; {b.paymentMode}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleResumeParkedSale(b.id)}
                        className="px-3 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteParkedSale(b.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsParkedModalOpen(false)}
                className="px-5 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ORDER DETAILS */}
      {/* ========================================================================= */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Wholesale Order #{selectedOrder.orderNumber}</h3>
                <p className="text-xs text-slate-500">Retailer: {selectedOrder.retailerName}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl">
              <div>
                <span className="text-slate-500">Retailer Address:</span>
                <p className="font-semibold text-slate-900">{selectedOrder.retailerAddress || 'Bengaluru, Karnataka'}</p>
              </div>
              <div>
                <span className="text-slate-500">GSTIN:</span>
                <p className="font-mono font-semibold text-slate-900">{selectedOrder.retailerGstin || '29AABCS1429K1Z5'}</p>
              </div>
              <div>
                <span className="text-slate-500">Invoice Number:</span>
                <p className="font-mono font-bold text-teal-700">{selectedOrder.invoiceNumber || 'Pending Generation'}</p>
              </div>
              <div>
                <span className="text-slate-500">Transporter / LR:</span>
                <p className="font-bold text-slate-800">{selectedOrder.transporterName || 'Apex Logistics'} &bull; {selectedOrder.lrNumber || 'Pending'}</p>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-xs text-slate-900 mb-2">Order Line Items</h4>
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-semibold">
                    <tr>
                      <th className="p-2.5">Medicine Name</th>
                      <th className="p-2.5">Batch</th>
                      <th className="p-2.5">Qty + Free</th>
                      <th className="p-2.5">Rate (₹)</th>
                      <th className="p-2.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selectedOrder.items || []).map((it: any, idx: number) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-bold text-slate-900">{it.name}</td>
                        <td className="p-2.5 font-mono text-slate-600">{it.batchNumber || 'BAT-2026'}</td>
                        <td className="p-2.5 font-semibold text-slate-900">
                          {it.quantity} {it.freeQty ? `+ ${it.freeQty} Free` : ''}
                        </td>
                        <td className="p-2.5 font-mono">₹{Number(it.rate).toFixed(2)}</td>
                        <td className="p-2.5 font-bold text-slate-900 text-right">
                          ₹{(Number(it.rate) * Number(it.quantity)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <div>
                <span className="text-xs text-slate-500">Total Invoice Value:</span>
                <div className="text-lg font-black text-slate-900">
                  ₹{Number(selectedOrder.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                {selectedOrder.status === 'ACCEPTED' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleGenerateInvoice(selectedOrder.id);
                      setSelectedOrder(null);
                    }}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Generate Invoice
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: FORM 20B/21B WHOLESALE GST TAX INVOICE & THERMAL RECEIPT */}
      {/* ========================================================================= */}
      {activeTaxInvoiceOrder && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Header with Print Controls & Format Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 print:hidden">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#008F91]" />
                <h3 className="text-base font-bold text-slate-900">Wholesale Tax Invoice &amp; Print Preview</h3>
              </div>

              <div className="flex items-center gap-2">
                {/* Format Toggle */}
                <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setInvoicePrintFormat('A4')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      invoicePrintFormat === 'A4' ? 'bg-white text-[#008F91] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    A4 Form 20B/21B
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoicePrintFormat('THERMAL')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      invoicePrintFormat === 'THERMAL' ? 'bg-white text-[#008F91] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    80mm Thermal Slip
                  </button>
                </div>

                {/* WhatsApp Share Button */}
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `*Wholesale Tax Invoice - ${businessName}*\\nInvoice No: ${activeTaxInvoiceOrder.invoiceNumber}\\nBuyer: ${activeTaxInvoiceOrder.retailerName}\\nGrand Total: ₹${Number(activeTaxInvoiceOrder.totalAmount).toLocaleString('en-IN')}\\nThank you for your business!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>

                {/* Print Button */}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTaxInvoiceOrder(null)}
                  className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer ml-1"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* FORMAT 1: A4 FORM 20B/21B WHOLESALE TAX INVOICE */}
            {invoicePrintFormat === 'A4' ? (
              <div className="p-6 border border-slate-300 rounded-xl bg-white text-slate-800 space-y-4 font-sans text-xs print:p-0 print:border-none">
                {/* Header Letterhead */}
                <div className="border-b-2 border-slate-800 pb-3 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black tracking-tight text-[#003F46]">{businessName}</h1>
                    <p className="text-[11px] text-slate-600 mt-0.5">Plot 45, Market Yard Industrial Hub, Swargate, Pune - 411037</p>
                    <p className="text-[11px] font-semibold text-slate-700 mt-0.5">
                      <strong>Wholesale DL:</strong> {dl20B} &bull; {dl21B} | <strong>GSTIN:</strong> {gstin}
                    </p>
                    <p className="text-[11px] text-slate-600">Phone: +91 98860 12345 | Email: wholesale@pharmaseven.com</p>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 bg-slate-900 text-white font-mono font-bold text-xs rounded">TAX INVOICE</span>
                    <div className="font-mono font-black text-sm text-teal-800 mt-1.5">{activeTaxInvoiceOrder.invoiceNumber || 'INV/MED/26/1202'}</div>
                    <div className="text-[11px] text-slate-500">Date: {activeTaxInvoiceOrder.invoiceDate || new Date().toISOString().slice(0, 10)}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-bold uppercase">Original For Buyer</div>
                  </div>
                </div>

                {/* Buyer & Dispatch Particulars */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Billed To (Chemist / Consignee):</span>
                    <h4 className="font-bold text-slate-900 text-xs mt-0.5">{activeTaxInvoiceOrder.retailerName}</h4>
                    <p className="text-[11px] text-slate-600">{activeTaxInvoiceOrder.retailerAddress || 'Pune, Maharashtra'}</p>
                    <p className="text-[11px] font-mono text-slate-700 mt-0.5">GSTIN: {activeTaxInvoiceOrder.retailerGstin || '27AAACP0912K1Z8'}</p>
                    <p className="text-[11px] text-slate-600">Retail DL: {activeTaxInvoiceOrder.retailerDl || '20B-MH-PUN-9912, 21B-MH-PUN-9913'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Transport &amp; Dispatch Details:</span>
                    <p className="text-[11px] mt-0.5"><strong>Transporter:</strong> {activeTaxInvoiceOrder.transporterName || 'Direct Counter Delivery'}</p>
                    <p className="text-[11px]"><strong>Vehicle No:</strong> {activeTaxInvoiceOrder.vehicleNumber || 'N/A'}</p>
                    <p className="text-[11px]"><strong>LR / GR Note:</strong> {activeTaxInvoiceOrder.lrNumber || 'HANDOVER-POS'}</p>
                    <p className="text-[11px]"><strong>Payment Terms:</strong> {activeTaxInvoiceOrder.paymentTerms || 'Cash / Counter'}</p>
                  </div>
                </div>

                {/* Items Table */}
                <div className="border border-slate-300 rounded overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                      <tr>
                        <th className="p-2">#</th>
                        <th className="p-2">Medicine Formulation</th>
                        <th className="p-2">Batch</th>
                        <th className="p-2">Exp</th>
                        <th className="p-2 text-center">Qty</th>
                        <th className="p-2 text-center">Free</th>
                        <th className="p-2 text-right">PTR (₹)</th>
                        <th className="p-2 text-center">GST %</th>
                        <th className="p-2 text-right">Taxable (₹)</th>
                        <th className="p-2 text-right">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(activeTaxInvoiceOrder.items || []).map((it: any, idx: number) => {
                        const qty = Number(it.quantity) || 1;
                        const rate = Number(it.rate) || 100;
                        const gst = Number(it.gstPercent) || 12;
                        const disc = Number(it.discountPercent) || 0;
                        const base = qty * rate * (1 - disc / 100);
                        const lineTot = base * (1 + gst / 100);

                        return (
                          <tr key={idx}>
                            <td className="p-2 text-slate-500">{idx + 1}</td>
                            <td className="p-2 font-bold text-slate-900">{it.name}</td>
                            <td className="p-2 font-mono text-slate-700">{it.batchNumber || 'BAT-2026'}</td>
                            <td className="p-2 font-mono text-slate-700">{it.expiryDate || '2027-08'}</td>
                            <td className="p-2 text-center font-bold">{qty}</td>
                            <td className="p-2 text-center text-amber-700 font-bold">+{it.freeQty || 0}</td>
                            <td className="p-2 text-right font-mono">₹{rate.toFixed(2)}</td>
                            <td className="p-2 text-center">{gst}%</td>
                            <td className="p-2 text-right font-mono">₹{base.toFixed(2)}</td>
                            <td className="p-2 text-right font-bold text-slate-900 font-mono">₹{lineTot.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Total Calculation & Settlement */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-3 bg-slate-50 rounded border border-slate-200 text-[11px] space-y-1">
                    <span className="font-bold text-slate-800">RTGS / NEFT Settlement Bank Details:</span>
                    <p>Bank: <strong>HDFC Bank Ltd</strong> &bull; A/C: <strong>50200088991122</strong></p>
                    <p>IFSC: <strong>HDFC0001234</strong> &bull; Branch: <strong>Market Yard Branch</strong></p>
                    <p className="text-[10px] text-slate-500 pt-1">
                      Declaration: Goods sold under Form 20B/21B wholesale license. No returns accepted without authorized debit note.
                    </p>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Taxable Subtotal:</span>
                      <span className="font-mono font-semibold">₹{Number(activeTaxInvoiceOrder.taxableAmount || activeTaxInvoiceOrder.subTotal || 0).toFixed(2)}</span>
                    </div>
                    {activeTaxInvoiceOrder.isInterState ? (
                      <div className="flex justify-between text-slate-600">
                        <span>IGST (12%):</span>
                        <span className="font-mono">₹{Number(activeTaxInvoiceOrder.igst || activeTaxInvoiceOrder.taxAmount || 0).toFixed(2)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST (6%):</span>
                          <span className="font-mono">₹{Number(activeTaxInvoiceOrder.cgst || (activeTaxInvoiceOrder.taxAmount || 0) / 2).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST (6%):</span>
                          <span className="font-mono">₹{Number(activeTaxInvoiceOrder.sgst || (activeTaxInvoiceOrder.taxAmount || 0) / 2).toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Round Off:</span>
                      <span className="font-mono font-semibold">₹{Number(activeTaxInvoiceOrder.roundOff || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-slate-900 pt-1 border-t border-slate-300">
                      <span>Invoice Grand Total:</span>
                      <span className="text-teal-800 font-mono">
                        ₹{Number(activeTaxInvoiceOrder.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Khatabook / Bahi-Khata Running Ledger Status Box */}
                {activeTaxInvoiceOrder.khatabook && (
                  <div className="p-3 bg-gradient-to-r from-teal-50/70 to-slate-50 rounded-xl border border-teal-200 text-xs space-y-1.5">
                    <div className="flex items-center justify-between font-bold text-teal-950 text-[11px] border-b border-teal-200/80 pb-1">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#008F91]" />
                        Khatabook Credit Ledger Summary
                      </span>
                      <span className="text-[10px] text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full font-extrabold">
                        Live Ledger Synced
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-center pt-0.5">
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">Previous Balance</span>
                        <span className="font-mono font-bold text-slate-800 text-xs">
                          ₹{Number(activeTaxInvoiceOrder.khatabook.previousBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">Current Bill</span>
                        <span className="font-mono font-bold text-slate-900 text-xs">
                          +₹{Number(activeTaxInvoiceOrder.khatabook.billAmount || activeTaxInvoiceOrder.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">Cash Received</span>
                        <span className="font-mono font-bold text-emerald-700 text-xs">
                          -₹{Number(activeTaxInvoiceOrder.khatabook.cashPaid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-white/80 p-1.5 rounded-lg border border-rose-200">
                        <span className="text-[10px] text-rose-700 block font-bold">New Closing Due</span>
                        <span className="font-mono font-black text-rose-800 text-xs">
                          ₹{Number(activeTaxInvoiceOrder.khatabook.closingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Signatures */}
                <div className="flex justify-between items-end pt-6 text-[11px] text-slate-600">
                  <div>
                    <p>Chemist Receiver's Signature &amp; Stamp</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">For {businessName}</p>
                    <p className="mt-8 text-slate-500">Authorized Pharmacist / Signatory</p>
                  </div>
                </div>
              </div>
            ) : (
              /* FORMAT 2: 80MM FAST THERMAL SLIP */
              <div className="max-w-xs mx-auto p-4 border border-dashed border-slate-400 bg-white font-mono text-[11px] text-slate-900 space-y-2">
                <div className="text-center border-b border-dashed border-slate-400 pb-2">
                  <div className="font-bold text-xs uppercase">{businessName}</div>
                  <div className="text-[10px]">PUNE CENTRAL PHARMA DEPOT</div>
                  <div className="text-[10px]">DL: {dl20B} | GST: {gstin}</div>
                  <div className="font-bold text-[11px] mt-1">WHOLESALE COUNTER SLIP</div>
                </div>

                <div className="border-b border-dashed border-slate-400 pb-2 space-y-0.5 text-[10px]">
                  <div>Inv No: <strong>{activeTaxInvoiceOrder.invoiceNumber}</strong></div>
                  <div>Date: {activeTaxInvoiceOrder.invoiceDate || new Date().toISOString().slice(0, 10)}</div>
                  <div>Chemist: <strong>{activeTaxInvoiceOrder.retailerName}</strong></div>
                  <div>DL: {activeTaxInvoiceOrder.retailerDl || 'MH-PUN-20B-9912'}</div>
                  <div>GSTIN: {activeTaxInvoiceOrder.retailerGstin}</div>
                  <div>Mode: <strong>{activeTaxInvoiceOrder.paymentTerms}</strong></div>
                </div>

                <div className="border-b border-dashed border-slate-400 pb-2 space-y-1 text-[10px]">
                  {(activeTaxInvoiceOrder.items || []).map((it: any, idx: number) => (
                    <div key={idx} className="flex justify-between">
                      <div className="truncate w-36">
                        {it.name} <span className="text-[9px]">({it.batchNumber})</span>
                      </div>
                      <div className="text-right font-bold">
                        {it.quantity}{it.freeQty ? `+${it.freeQty}` : ''} @ ₹{Number(it.rate).toFixed(0)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-b border-dashed border-slate-400 pb-2 text-[11px] space-y-0.5">
                  <div className="flex justify-between">
                    <span>Taxable:</span>
                    <span>₹{Number(activeTaxInvoiceOrder.taxableAmount || activeTaxInvoiceOrder.subTotal || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST Tax:</span>
                    <span>₹{Number(activeTaxInvoiceOrder.taxAmount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-300">
                    <span>NET TOTAL:</span>
                    <span>₹{Number(activeTaxInvoiceOrder.totalAmount).toFixed(2)}</span>
                  </div>
                </div>

                {activeTaxInvoiceOrder.khatabook && (
                  <div className="border-b border-dashed border-slate-400 pb-2 text-[10px] space-y-0.5">
                    <div className="font-bold text-center text-slate-800">** KHATABOOK / CREDIT SUMMARY **</div>
                    <div className="flex justify-between text-slate-600">
                      <span>Previous Due:</span>
                      <span className="font-mono">₹{Number(activeTaxInvoiceOrder.khatabook.previousBalance || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Current Bill:</span>
                      <span className="font-mono">+₹{Number(activeTaxInvoiceOrder.khatabook.billAmount || activeTaxInvoiceOrder.totalAmount || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Cash Paid:</span>
                      <span className="font-mono">-₹{Number(activeTaxInvoiceOrder.khatabook.cashPaid || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 border-t border-dotted border-slate-400 pt-0.5">
                      <span>Closing Due:</span>
                      <span className="font-mono font-black">₹{Number(activeTaxInvoiceOrder.khatabook.closingBalance || 0).toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <div className="text-center text-[9px] pt-1">
                  Thank You &bull; Form 20B Verified
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTaxInvoiceOrder(null)}
                className="px-5 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DISPATCH ORDER */}
      {/* ========================================================================= */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Dispatch Order &amp; Generate LR</h3>
              </div>
              <button onClick={() => setIsDispatchModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Transporter / Logistics Partner *</label>
                <input
                  type="text"
                  value={transporterName}
                  onChange={e => setTransporterName(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vehicle Number *</label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={e => setVehicleNumber(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-mono focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">LR / Consignment Note # *</label>
                <input
                  type="text"
                  value={lrNumber}
                  onChange={e => setLrNumber(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-mono focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsDispatchModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDispatchOrder}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CONNECT RETAILER */}
      {/* ========================================================================= */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#008F91]" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">Connect Chemist Partner</h3>
                  <p className="text-[11px] text-slate-500">
                    Sync a PharmaSeven Retailer automatically by ID, or create a manual offline account for non-PharmaSeven buyers
                  </p>
                </div>
              </div>
              <button onClick={() => setIsConnectModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            {/* Mode Switcher Tabs: PharmaSeven Account vs Manual (Without PharmaSeven) */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setConnectModalTab('PHARMASEVEN')}
                className={`py-2 px-3 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  connectModalTab === 'PHARMASEVEN'
                    ? 'bg-white text-[#003F46] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#008F91]" />
                <span>PharmaSeven User (ID Sync)</span>
              </button>
              <button
                type="button"
                onClick={() => setConnectModalTab('MANUAL')}
                className={`py-2 px-3 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  connectModalTab === 'MANUAL'
                    ? 'bg-white text-[#003F46] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-600" />
                <span>Manual Account (Without PharmaSeven)</span>
              </button>
            </div>

            {connectModalTab === 'PHARMASEVEN' ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Enter PharmaSeven ID (PS-RET-...), Name, Pincode, Phone, or GSTIN..."
                      value={retailerSearchQuery}
                      onChange={e => {
                        setRetailerSearchQuery(e.target.value);
                        searchRetailers(e.target.value);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleLookupPharmaSevenId(retailerSearchQuery, false);
                        }
                      }}
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:border-[#008F91] outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLookupPharmaSevenId(retailerSearchQuery, false)}
                    className="px-3.5 py-2 bg-[#003F46] hover:bg-teal-900 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16B8B0]" />
                    <span>Fetch PharmaSeven Data</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Credit Limit (₹)</label>
                    <input
                      type="number"
                      value={connectCreditLimit}
                      onChange={e => setConnectCreditLimit(Number(e.target.value))}
                      className="w-full p-2 border border-slate-200 rounded-xl font-bold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Credit Days</label>
                    <input
                      type="number"
                      value={connectCreditDays}
                      onChange={e => setConnectCreditDays(Number(e.target.value))}
                      className="w-full p-2 border border-slate-200 rounded-xl font-bold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Pricing Tier</label>
                    <select
                      value={connectPricingCategory}
                      onChange={e => setConnectPricingCategory(e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded-xl font-bold bg-white"
                    >
                      <option value="Standard B2B">Standard PTR</option>
                      <option value="Tier-A Stockist">Tier-A Bulk (-2% PTR)</option>
                      <option value="Hospital / Clinic">Hospital / Institutional</option>
                    </select>
                  </div>
                </div>

                {/* Live Synced PharmaSeven Account Data Card (When Found by ID / GSTIN) */}
                {lookupErrorMsg && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-amber-900">
                    <span>{lookupErrorMsg}</span>
                    <button
                      type="button"
                      onClick={() => setConnectModalTab('MANUAL')}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Create Manual Account &rarr;
                    </button>
                  </div>
                )}

                {lookupPreviewRetailer && (
                  <div className="p-4 bg-gradient-to-br from-teal-50/90 to-emerald-50/70 border-2 border-[#008F91]/50 rounded-2xl space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm text-[#003F46]">{lookupPreviewRetailer.businessName}</span>
                          <span className="px-2 py-0.5 bg-[#003F46] text-teal-100 rounded-md font-mono text-[10px] font-bold">
                            ID: {lookupPreviewRetailer.businessId}
                          </span>
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">
                            ✓ PharmaSeven Profile Synced
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-700 mt-1">
                          Owner: <strong>{lookupPreviewRetailer.ownerName}</strong> &bull; Mobile: <span className="font-mono">{lookupPreviewRetailer.phone}</span>
                          {lookupPreviewRetailer.email && <> &bull; {lookupPreviewRetailer.email}</>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConnectRetailer(lookupPreviewRetailer.id)}
                        className="px-4 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl font-black text-xs shadow-sm cursor-pointer shrink-0"
                      >
                        {lookupPreviewRetailer.connectionStatus === 'ACTIVE' ? 'Update & Sync' : 'Connect & Sync Chemist'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-teal-200/70 text-[11px]">
                      <div className="bg-white/80 px-2.5 py-1.5 rounded-lg font-mono">
                        <span className="text-slate-400 block text-[10px]">GSTIN</span>
                        <strong className="text-slate-900">{lookupPreviewRetailer.gstin || 'N/A'}</strong>
                      </div>
                      <div className="bg-white/80 px-2.5 py-1.5 rounded-lg font-mono">
                        <span className="text-slate-400 block text-[10px]">Drug License (20B/21B)</span>
                        <strong className="text-slate-900 truncate block">{lookupPreviewRetailer.dlNo}</strong>
                      </div>
                      <div className="bg-white/80 px-2.5 py-1.5 rounded-lg">
                        <span className="text-slate-400 block text-[10px]">Location &amp; Pincode</span>
                        <strong className="text-slate-900">
                          {lookupPreviewRetailer.city || 'Pune'}{lookupPreviewRetailer.pincode ? ` - ${lookupPreviewRetailer.pincode}` : ''}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                <div className="max-h-56 overflow-y-auto space-y-2 pt-1">
                  {searchingRetailers ? (
                    <p className="text-center py-4 text-slate-400">Searching PharmaSeven pharmacies...</p>
                  ) : searchResults.length === 0 ? (
                    <div className="text-center py-5 space-y-2">
                      <p className="text-slate-500">No registered PharmaSeven chemist matched &quot;{retailerSearchQuery}&quot;.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setNewChemistForm(prev => ({
                            ...prev,
                            businessName: retailerSearchQuery.trim()
                          }));
                          setConnectModalTab('MANUAL');
                        }}
                        className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                      >
                        + Create Manual Account (Without PharmaSeven)
                      </button>
                    </div>
                  ) : (
                    searchResults.map(r => (
                      <div key={r.id} className="p-3 bg-slate-50 border border-slate-200 hover:border-teal-300 rounded-xl flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900">{r.businessName || r.name}</span>
                            <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200">
                              {r.businessId}
                            </span>
                            {r.connectionStatus === 'ACTIVE' && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                Connected
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate">
                            {r.ownerName} &bull; {r.phone} &bull; GST: {r.gstin || 'URD'} &bull; {r.city || 'Pune'}{r.pincode ? ` (${r.pincode})` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setLookupPreviewRetailer(r)}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConnectRetailer(r.id)}
                            className="px-3 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                          >
                            {r.connectionStatus === 'ACTIVE' ? 'Re-Sync' : 'Connect'}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              /* Manual Account Tab (Without PharmaSeven) */
              <form onSubmit={handleRegisterChemistSubmit} className="space-y-3 text-xs">
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                  Creating a <strong>Manual B2B Chemist Account</strong> for stores/clinics not yet using PharmaSeven. You can still bill them in POS, track Khatabook, and file GST returns.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Chemist / Clinic Name <span className="text-rose-500">*</span></label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Anand Medical & Clinic Stores"
                      value={newChemistForm.businessName}
                      onChange={e => setNewChemistForm({ ...newChemistForm, businessName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Owner / Contact Name <span className="text-rose-500">*</span></label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Suresh Kulkarni"
                      value={newChemistForm.ownerName}
                      onChange={e => setNewChemistForm({ ...newChemistForm, ownerName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Mobile Number <span className="text-rose-500">*</span></label>
                    <input
                      type="tel"
                      required
                      placeholder="9822011223"
                      value={newChemistForm.phone}
                      onChange={e => setNewChemistForm({ ...newChemistForm, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Pincode</label>
                    <input
                      type="text"
                      placeholder="411037"
                      value={newChemistForm.pincode}
                      onChange={e => setNewChemistForm({ ...newChemistForm, pincode: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      placeholder="Pune"
                      value={newChemistForm.city}
                      onChange={e => setNewChemistForm({ ...newChemistForm, city: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Shop Address</label>
                    <input
                      type="text"
                      placeholder="Shop 5, Main Market Road"
                      value={newChemistForm.address}
                      onChange={e => setNewChemistForm({ ...newChemistForm, address: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GSTIN (Leave empty if Unregistered)</label>
                    <input
                      type="text"
                      maxLength={15}
                      placeholder="Optional 15-digit GSTIN or URD"
                      value={newChemistForm.gstin}
                      onChange={e => setNewChemistForm({ ...newChemistForm, gstin: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Drug License (Optional 20B/21B)</label>
                    <input
                      type="text"
                      placeholder="20B-MH-PUN-XXXX"
                      value={newChemistForm.dlNo}
                      onChange={e => setNewChemistForm({ ...newChemistForm, dlNo: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                    <input
                      type="number"
                      value={newChemistForm.creditLimit}
                      onChange={e => setNewChemistForm({ ...newChemistForm, creditLimit: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Days</label>
                    <input
                      type="number"
                      value={newChemistForm.creditDays}
                      onChange={e => setNewChemistForm({ ...newChemistForm, creditDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsConnectModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl font-bold shadow-sm cursor-pointer"
                  >
                    + Create Manual Chemist Account
                  </button>
                </div>
              </form>
            )}

            {connectModalTab === 'PHARMASEVEN' && (
              <div className="flex justify-end pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-5 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT CATALOG ITEM */}
      {/* ========================================================================= */}
      {editingCatalogItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit PTR &amp; Scheme</h3>
                <p className="text-xs text-slate-500">{editingCatalogItem.name}</p>
              </div>
              <button onClick={() => setEditingCatalogItem(null)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveCatalogItem} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Wholesale PTR Price (₹)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editPtr}
                  onChange={e => setEditPtr(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold font-mono focus:border-[#008F91]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Wholesale Scheme (e.g. 10+1 Free)</label>
                <input
                  type="text"
                  value={editScheme}
                  onChange={e => setEditScheme(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-semibold focus:border-[#008F91]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Depot Available Stock</label>
                <input
                  type="number"
                  value={editStock}
                  onChange={e => setEditStock(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold font-mono focus:border-[#008F91]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingCatalogItem(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REGISTER NEW B2B CHEMIST / BUYER PARTNER                           */}
      {/* ========================================================================= */}
      {isRegisterChemistModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-teal-50 rounded-xl text-[#008F91]">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Register New B2B Chemist / Buyer Partner</h3>
                  <p className="text-xs text-slate-500">Statutory KYC registration for direct wholesale billing and automated retail sync</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRegisterChemistModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterChemistSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Pharmacy / Chemist Business Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shree Ganesh Medical & General Stores"
                    value={newChemistForm.businessName}
                    onChange={e => setNewChemistForm({ ...newChemistForm, businessName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Owner / Pharmacist Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Ramesh Patil"
                    value={newChemistForm.ownerName}
                    onChange={e => setNewChemistForm({ ...newChemistForm, ownerName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Mobile Contact Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9822019481"
                    value={newChemistForm.phone}
                    onChange={e => setNewChemistForm({ ...newChemistForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="chemist@pharma.in"
                    value={newChemistForm.email}
                    onChange={e => setNewChemistForm({ ...newChemistForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    PharmaSeven Retailer ID <span className="text-teal-700 font-semibold">(Auto-Fetch If On PharmaSeven)</span>
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. PS-RET-000001 (leave blank for Manual account)"
                      value={newChemistForm.retailerTenantId}
                      onChange={e => setNewChemistForm({ ...newChemistForm, retailerTenantId: e.target.value.toUpperCase() })}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-teal-800 bg-teal-50/50 uppercase focus:border-[#008F91] focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => handleLookupPharmaSevenId(newChemistForm.retailerTenantId, true)}
                      className="px-2.5 py-2 bg-[#003F46] hover:bg-teal-900 text-white rounded-xl font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      ⚡ Lookup ID
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Enter PharmaSeven ID &amp; click Lookup ID to fetch all store KYC details automatically, or leave blank for a manual account.
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Premises &amp; Delivery Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Shop 12, Market Yard Commercial Complex"
                    value={newChemistForm.address}
                    onChange={e => setNewChemistForm({ ...newChemistForm, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={newChemistForm.city}
                    onChange={e => setNewChemistForm({ ...newChemistForm, city: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    value={newChemistForm.pincode}
                    onChange={e => setNewChemistForm({ ...newChemistForm, pincode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Chemist GSTIN (Optional — Blank for Unregistered / URD)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="27AABCS1429K1Z5 or leave blank"
                    value={newChemistForm.gstin}
                    onChange={e => setNewChemistForm({ ...newChemistForm, gstin: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 uppercase focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Drug License No (Form 20B &amp; 21B)
                  </label>
                  <input
                    type="text"
                    placeholder="20B-MH-PUN-9912, 21B-MH-PUN-9913"
                    value={newChemistForm.dlNo}
                    onChange={e => setNewChemistForm({ ...newChemistForm, dlNo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Approved Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={newChemistForm.creditLimit}
                    onChange={e => setNewChemistForm({ ...newChemistForm, creditLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-emerald-700 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Payment Days</label>
                  <input
                    type="number"
                    value={newChemistForm.creditDays}
                    onChange={e => setNewChemistForm({ ...newChemistForm, creditDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsRegisterChemistModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register &amp; Activate Chemist Partner</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADJUST CHEMIST CREDIT LIMIT / PRICING TIER / HOLD */}
      {editingConnectionChemist && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Manage B2B Chemist Terms</h3>
                <p className="text-xs text-slate-500">
                  {editingConnectionChemist.businessName || editingConnectionChemist.retailerName}
                </p>
              </div>
              <button type="button" onClick={() => setEditingConnectionChemist(null)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveConnectionTerms} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editConnLimit}
                    onChange={e => setEditConnLimit(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Days</label>
                  <input
                    type="number"
                    min="0"
                    value={editConnDays}
                    onChange={e => setEditConnDays(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Pricing / Discount Category</label>
                <select
                  value={editConnTier}
                  onChange={e => setEditConnTier(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-white"
                >
                  <option value="Standard B2B">Standard B2B (PTR)</option>
                  <option value="Tier-A Stockist">Tier-A Bulk (-2% on PTR)</option>
                  <option value="Hospital / Clinic">Hospital / Institutional Rate</option>
                  <option value="Cash-and-Carry">Cash &amp; Carry Special</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Status</label>
                <select
                  value={editConnStatus}
                  onChange={e => setEditConnStatus(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-white"
                >
                  <option value="ACTIVE">Active (Direct POS &amp; Credit Enabled)</option>
                  <option value="ON_HOLD">On Credit Hold (Cash Only / Warning)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingConnectionChemist(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingConnEdit}
                  className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingConnEdit ? 'Saving...' : 'Save Terms'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CHEMIST MASTER PROFILE & LIFETIME TRANSACTION HISTORY             */}
      {/* ========================================================================= */}
      {selectedChemistForProfile && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#003F46] text-white flex items-center justify-center font-black text-lg">
                  {selectedChemistForProfile.businessName?.[0] || 'C'}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-slate-900">
                      {selectedChemistForProfile.businessName || selectedChemistForProfile.retailerName}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold">
                      ✓ Verified Form 20/21 Partner
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Retailer Tenant ID: <strong className="text-teal-800">{selectedChemistForProfile.retailerTenantId || selectedChemistForProfile.retailerId || selectedChemistForProfile.businessId}</strong> &bull; {selectedChemistForProfile.city || 'Pune'}, {selectedChemistForProfile.state || 'Maharashtra'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedChemistForProfile(null);
                  setChemistHistoryData(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* KYC & Credit Particulars Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Contact &amp; Pharmacist</span>
                <p className="font-bold text-slate-900 text-xs">{selectedChemistForProfile.ownerName || 'Dr. Ramesh Patil'}</p>
                <p className="font-mono text-slate-600">{selectedChemistForProfile.phone || '+91 98860 12345'}</p>
                <p className="text-slate-500 truncate">{selectedChemistForProfile.email || 'chemist@pharma.in'}</p>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Drug Licenses &amp; GST</span>
                <p className="font-mono text-slate-800">GST: <strong>{selectedChemistForProfile.gstin || selectedChemistForProfile.retailerGstin || '27AABCS1429K1Z5'}</strong></p>
                <p className="font-mono text-slate-600 text-[11px] truncate" title={selectedChemistForProfile.dlNo}>
                  DL: {selectedChemistForProfile.dlNo || '20B-MH-PUN-9912, 21B-MH-PUN-9913'}
                </p>
                <p className="text-slate-500 text-[11px] truncate">{selectedChemistForProfile.address || 'Pune Market Yard'}</p>
              </div>

              <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400">Credit Ledger Health</span>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Available:</span>
                  <span className="font-black text-emerald-700">
                    ₹{Number((selectedChemistForProfile.creditLimit || 150000) - (selectedChemistForProfile.outstandingBalance || 0)).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span>Outstanding:</span>
                  <span className="font-mono text-rose-700 font-bold">₹{Number(selectedChemistForProfile.outstandingBalance || 0).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-400 pt-0.5 border-t border-slate-100">
                  <span>Terms:</span>
                  <span className="font-bold text-slate-700">{selectedChemistForProfile.creditDays || 30} Days Net</span>
                </div>
              </div>
            </div>

            {/* Lifetime Transaction History */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-slate-900">Lifetime Wholesale Invoices &amp; B2B Orders</h4>
                  <p className="text-[11px] text-slate-500">Every tax invoice generated and auto-inwarded to this chemist account</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-700">
                    Total Purchases: <strong className="text-teal-800">₹{Number(chemistHistoryData?.totalSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                  </span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  {loadingChemistHistory ? (
                    <div className="py-8 text-center text-slate-400 text-xs">Loading transaction history...</div>
                  ) : !chemistHistoryData || !chemistHistoryData.orders || chemistHistoryData.orders.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      No past wholesale invoices recorded for this chemist yet. Generate a bill via the Wholesale POS counter to start transaction ledger.
                    </div>
                  ) : (
                    <div className="overflow-x-auto w-full">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] sticky top-0">
                          <tr>
                            <th className="py-2.5 px-3">Order / Invoice #</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3 text-center">Items</th>
                            <th className="py-2.5 px-3">Payment Terms</th>
                            <th className="py-2.5 px-3 text-right">Invoice Total (₹)</th>
                            <th className="py-2.5 px-3 text-center">Fulfillment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {chemistHistoryData.orders.map((ord: any) => (
                            <tr key={ord.id || ord.orderNumber} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3">
                                <span className="font-bold text-slate-900 block">{ord.supplierInvoiceNumber || ord.invoiceNumber || ord.orderNumber}</span>
                                <span className="text-[10px] text-slate-400">{ord.orderNumber}</span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 font-sans">
                                {(ord.orderDate || ord.invoiceDate || '').slice(0, 10)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold font-sans">
                                {ord.items?.length || 1} lines
                              </td>
                              <td className="py-2.5 px-3 font-sans text-slate-700">
                                {ord.paymentTerms || 'Cash'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-black text-slate-900">
                                ₹{Number(ord.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-center font-sans">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    ord.status === 'GRN_VERIFIED' || ord.status === 'DELIVERED'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                                  }`}
                                >
                                  {ord.status === 'GRN_VERIFIED' ? 'GRN Inwarded' : ord.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <span className="text-xs text-slate-500">
                PharmaSeven B2B Retail Handshake Active &bull; Form 20B/21B Compliant
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const chemId = selectedChemistForProfile.retailerTenantId || selectedChemistForProfile.retailerId || selectedChemistForProfile.businessId;
                    setPosSelectedRetailerId(chemId);
                    setSelectedChemistForProfile(null);
                    setChemistHistoryData(null);
                    setActiveTab('wholesale_pos');
                  }}
                  className="px-4 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Generate Wholesale Bill for this Chemist &rarr;</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChemistForProfile(null);
                    setChemistHistoryData(null);
                  }}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: APPROVE CHEMIST CONNECTION REQUEST                                 */}
      {/* ========================================================================= */}
      {approvalModalRequest && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CheckCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Approve Chemist Partnership</h3>
              </div>
              <button
                type="button"
                onClick={() => setApprovalModalRequest(null)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
              <span className="font-bold text-slate-900 text-sm block">{approvalModalRequest.retailerStoreName}</span>
              <p className="text-slate-600 font-mono text-[11px]">Retailer ID: <strong>{approvalModalRequest.retailerTenantId}</strong></p>
              <p className="text-slate-600">Owner: {approvalModalRequest.ownerName || 'Pharmacist'} &bull; Phone: {approvalModalRequest.phone}</p>
              <p className="text-slate-500 font-mono text-[11px]">GSTIN: {approvalModalRequest.retailerGstin}</p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Approved Credit Limit (₹)</label>
                <input
                  type="number"
                  value={approveCreditLimit}
                  onChange={e => setApproveCreditLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold font-mono text-emerald-700 text-sm focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Approved Payment Days (Net)</label>
                <input
                  type="number"
                  value={approveCreditDays}
                  onChange={e => setApproveCreditDays(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setApprovalModalRequest(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleAcceptConnection(approvalModalRequest.id, approveCreditLimit, approveCreditDays)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Confirm &amp; Accept Partnership</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KHATABOOK / UDHAR BAHI-KHATA DETAILED LEDGER                       */}
      {/* ========================================================================= */}
      {isKhatabookModalOpen && selectedChemistForKhata && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#003F46] to-[#008F91] text-white flex items-center justify-center font-black text-xl shadow-sm">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-slate-900">
                      {selectedChemistForKhata.businessName || selectedChemistForKhata.retailerName}
                    </h3>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 font-extrabold border border-teal-200">
                      📖 Credit Ledger (Khatabook)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Retailer ID: <strong className="text-teal-800">{selectedChemistForKhata.retailerTenantId || selectedChemistForKhata.retailerId || selectedChemistForKhata.businessId}</strong> &bull; {selectedChemistForKhata.ownerName || 'Dr. Ramesh Patil'} ({selectedChemistForKhata.phone || '+91 98860 12345'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsKhatabookModalOpen(false);
                  setSelectedChemistForKhata(null);
                  setKhatabookData(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Khatabook Net Due & KPI Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-2xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">NET OUTSTANDING DUE</span>
                <div className="text-xl font-black font-mono text-rose-900">
                  ₹{Number(khatabookData?.summary?.netOutstanding ?? selectedChemistForKhata.outstandingBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <span className="text-[10px] text-rose-700/80">Pending settlement</span>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">TOTAL PURCHASES (DEBITS)</span>
                <div className="text-xl font-black font-mono text-slate-900">
                  ₹{Number(khatabookData?.summary?.totalDebit ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <span className="text-[10px] text-slate-500">All wholesale invoices</span>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">TOTAL PAID (CREDITS)</span>
                <div className="text-xl font-black font-mono text-emerald-800">
                  ₹{Number(khatabookData?.summary?.totalCredit ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <span className="text-[10px] text-emerald-700/80">Receipts &amp; Cash Collected</span>
              </div>

              <div className="bg-teal-50 border border-teal-200 p-3.5 rounded-2xl space-y-0.5">
                <span className="text-[10px] font-bold uppercase text-teal-700 block">AVAILABLE CREDIT LIMIT</span>
                <div className="text-xl font-black font-mono text-teal-900">
                  ₹{Number(khatabookData?.summary?.availableCredit ?? (Number(selectedChemistForKhata.creditLimit || 150000) - Number(selectedChemistForKhata.outstandingBalance || 0))).toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-teal-700/80">Limit: ₹{Number(selectedChemistForKhata.creditLimit || 150000).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Quick Actions Toolbar */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsKhataPaymentDrawerOpen(!isKhataPaymentDrawerOpen)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isKhataPaymentDrawerOpen ? 'Close Form' : 'Record Payment'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => sendWhatsAppReminder(selectedChemistForKhata)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp Reminder</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>🖨️ Print Ledger Statement</span>
                </button>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                {[
                  { id: 'ALL', label: 'All Entries' },
                  { id: 'INVOICES', label: 'Invoices (Debits)' },
                  { id: 'PAYMENTS', label: 'Payments (Credits)' }
                ].map(flt => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setKhataFilterType(flt.id as any)}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      khataFilterType === flt.id
                        ? 'bg-white text-[#008F91] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Inline Payment Collection Drawer */}
            {isKhataPaymentDrawerOpen && (
              <form onSubmit={handleRecordPayment} className="bg-gradient-to-r from-rose-50/70 to-teal-50/70 p-4 rounded-2xl border border-rose-200 space-y-3 animate-fade-in text-xs">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="flex items-center gap-1.5 text-rose-900">
                    <Wallet className="w-4 h-4 text-rose-600" />
                    Record New Payment Receipt:
                  </span>
                  <span className="text-slate-500 font-normal">
                    Current Net Due: <strong className="font-mono text-rose-700">₹{Number(selectedChemistForKhata.outstandingBalance || 0).toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Amount (₹) *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={paymentAmount}
                      onChange={e => setPaymentAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl font-mono font-bold text-sm text-slate-900 focus:outline-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Date</label>
                    <input
                      type="date"
                      value={paymentDate}
                      onChange={e => setPaymentDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                    <select
                      value={paymentMode}
                      onChange={e => setPaymentMode(e.target.value as any)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-xs"
                    >
                      <option value="UPI">📱 PhonePe / GPay / UPI</option>
                      <option value="Cash">💵 Cash</option>
                      <option value="NEFT">🏦 Bank Transfer (NEFT/RTGS)</option>
                      <option value="Cheque">📄 Cheque</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Reference / UTR / Cheque No</label>
                    <input
                      type="text"
                      value={paymentRefNumber}
                      onChange={e => setPaymentRefNumber(e.target.value)}
                      placeholder="e.g. UPI-98234-AXIS"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={e => setPaymentNotes(e.target.value)}
                    placeholder="Notes / Remarks (e.g. Cash received against invoice)..."
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    disabled={processingPayment}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>{processingPayment ? 'Processing...' : 'Confirm Payment'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Bahi-Khata Ledger Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              {loadingKhata ? (
                <div className="py-12 text-center space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#008F91] mx-auto" />
                  <p className="text-xs text-slate-500 font-semibold">Loading ledger statement...</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Particulars &amp; Description</th>
                        <th className="p-3">Ref #</th>
                        <th className="p-3">Mode</th>
                        <th className="p-3 text-right text-rose-800">Debit (₹)</th>
                        <th className="p-3 text-right text-emerald-800">Credit (₹)</th>
                        <th className="p-3 text-right font-black">Running Balance (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(khatabookData?.ledger || [])
                        .filter((entry: any) => {
                          if (khataFilterType === 'INVOICES') return entry.debit > 0;
                          if (khataFilterType === 'PAYMENTS') return entry.credit > 0;
                          return true;
                        })
                        .map((entry: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                            <td className="p-3 font-mono text-slate-600 whitespace-nowrap">{entry.date}</td>
                            <td className="p-3">
                              <span className="font-bold text-slate-900 block">{entry.title}</span>
                              <span className="text-[10px] text-slate-500">{entry.notes}</span>
                            </td>
                            <td className="p-3 font-mono font-bold text-teal-800 whitespace-nowrap">{entry.refNumber}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                {entry.mode}
                              </span>
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                              {entry.debit > 0 ? `+₹${entry.debit.toFixed(2)}` : '—'}
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {entry.credit > 0 ? `-₹${entry.credit.toFixed(2)}` : '—'}
                            </td>
                            <td className="p-3 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                              ₹{entry.balance.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                      <tr>
                        <td colSpan={4} className="p-3 text-right text-slate-700 uppercase tracking-wider text-[11px]">
                          Statement Totals (Ledger Summary):
                        </td>
                        <td className="p-3 text-right font-mono text-rose-800">
                          +₹{Number(khatabookData?.summary?.totalDebit || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-mono text-emerald-800">
                          -₹{Number(khatabookData?.summary?.totalCredit || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-mono font-black text-rose-900 text-sm">
                          ₹{Number(khatabookData?.summary?.netOutstanding || selectedChemistForKhata.outstandingBalance || 0).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-xs text-slate-500">
                Ledger Status: <strong className="text-emerald-700">Live Synced &amp; Verified</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsKhatabookModalOpen(false);
                  setSelectedChemistForKhata(null);
                  setKhatabookData(null);
                }}
                className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: QUICK RECEIVE PAYMENT                                              */}
      {/* ========================================================================= */}
      {isPaymentModalOpen && payingChemist && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-rose-100 text-rose-700 rounded-2xl">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Record Payment Received</h3>
                  <p className="text-xs text-slate-500">{payingChemist.retailerName || payingChemist.businessName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800">Current Outstanding Due:</span>
              <span className="font-mono font-black text-base text-rose-900">
                ₹{Number(payingChemist.outstandingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Received Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full px-3.5 py-2.5 border border-rose-300 rounded-xl font-mono font-bold text-base text-slate-900 focus:border-rose-500 focus:outline-hidden"
                />
              </div>

              {/* Quick shortcut pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-slate-500 font-semibold">Shortcuts:</span>
                {[2000, 5000, 10000, 25000].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setPaymentAmount(amt)}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[10px] font-bold cursor-pointer"
                  >
                    +₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
                {Number(payingChemist.outstandingBalance || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentAmount(Number(payingChemist.outstandingBalance))}
                    className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-mono text-[10px] font-black cursor-pointer"
                  >
                    Full Due (₹{Number(payingChemist.outstandingBalance).toLocaleString('en-IN')})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={e => setPaymentMode(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-xs"
                  >
                    <option value="UPI">📱 PhonePe / GPay / UPI</option>
                    <option value="Cash">💵 Cash</option>
                    <option value="NEFT">🏦 Bank Transfer (NEFT/RTGS)</option>
                    <option value="Cheque">📄 Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reference / UTR / Cheque Number</label>
                <input
                  type="text"
                  value={paymentRefNumber}
                  onChange={e => setPaymentRefNumber(e.target.value)}
                  placeholder="e.g. UPI-2910-HDFC-9912"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Remarks / Notes</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={e => setPaymentNotes(e.target.value)}
                  placeholder="e.g. Cash received at counter / Collected by Salesman"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingPayment}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>{processingPayment ? 'Processing Receipt...' : 'Confirm Receipt'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: INTER-DEPOT WAREHOUSE STOCK TRANSFER                               */}
      {/* ========================================================================= */}
      {isWarehouseTransferOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#008F91]" />
                <h3 className="text-base font-bold text-slate-900">Inter-Depot Stock Transfer</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsWarehouseTransferOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitWarehouseTransfer} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Source Depot</label>
                <select
                  value={transferSourceWh}
                  onChange={e => setTransferSourceWh(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.warehouseCode || w.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination Depot</label>
                <select
                  value={transferTargetWh}
                  onChange={e => setTransferTargetWh(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.warehouseCode || w.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Medicine SKU</label>
                <select
                  value={transferMedName}
                  onChange={e => setTransferMedName(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                >
                  {catalog.map(c => (
                    <option key={c.id} value={c.name}>{c.name} (Avail: {c.availableStock ?? 0})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Transfer Quantity (Units/Boxes)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={transferQty}
                  onChange={e => setTransferQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsWarehouseTransferOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferSubmitting}
                  className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {transferSubmitting ? 'Transferring...' : 'Confirm Depot Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Optical Camera Barcode Scanner Modal */}
      <CameraBarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={(code) => {
          setIsCameraScannerOpen(false);
          handleBarcodeOrInstantAdd(code);
        }}
      />

      {/* Advanced Barcode & 2D Sticker Print Studio */}
      <BarcodeLabelPrintStudioModal
        isOpen={isLabelStudioOpen}
        onClose={() => {
          setIsLabelStudioOpen(false);
          setLabelStudioSeedItem(null);
        }}
        storeName={businessName}
        initialItems={
          labelStudioSeedItem
            ? [
                {
                  id: labelStudioSeedItem.id,
                  name: labelStudioSeedItem.name,
                  genericName: labelStudioSeedItem.genericName || labelStudioSeedItem.composition,
                  barcode: labelStudioSeedItem.barcode || '8901030829145',
                  batchNumber: labelStudioSeedItem.batches?.[0]?.batchNumber || 'BAT26B01',
                  expiryDate: labelStudioSeedItem.batches?.[0]?.expiryDate || '12/28',
                  mrp: Number(labelStudioSeedItem.mrp || 0),
                  sellingPrice: Number(labelStudioSeedItem.ptr || labelStudioSeedItem.purchasePrice || labelStudioSeedItem.mrp || 0),
                  stockQty: Number(labelStudioSeedItem.availableStock ?? 0),
                  copies: 1
                }
              ]
            : activeTab === 'wholesale_pos' && posCart.length > 0
            ? posCart.map((c): PrintableBarcodeItem => ({
                id: c.medicineId || c.id,
                name: c.name,
                genericName: c.genericName,
                barcode:
                  catalog.find((p) => p.id === c.medicineId || p.name === c.name)?.barcode ||
                  c.medicineId ||
                  '8901030829145',
                batchNumber: c.batchNumber,
                expiryDate: c.expiryDate,
                mrp: Number(c.mrp || 0),
                sellingPrice: Number(c.rate || 0),
                copies: Math.max(1, c.quantity || 1)
              }))
            : (selectedCatalogIds.size > 0
                ? catalog.filter((c) => selectedCatalogIds.has(c.id))
                : catalog.slice(0, 1)
              ).map((it): PrintableBarcodeItem => ({
                id: it.id,
                name: it.name,
                genericName: it.genericName || it.composition,
                barcode: it.barcode || '8901030829145',
                batchNumber: it.batches?.[0]?.batchNumber || 'BAT26B01',
                expiryDate: it.batches?.[0]?.expiryDate || '12/28',
                mrp: Number(it.mrp || 0),
                sellingPrice: Number(it.ptr || it.purchasePrice || it.mrp || 0),
                stockQty: Number(it.availableStock ?? 0),
                copies: 1
              }))
        }
        catalogItems={catalog.map((m) => ({
          id: m.id,
          name: m.name,
          genericName: m.genericName || m.composition,
          barcode: m.barcode,
          batchNumber: m.batches?.[0]?.batchNumber,
          expiryDate: m.batches?.[0]?.expiryDate,
          mrp: Number(m.mrp || 0),
          sellingPrice: Number(m.ptr || m.purchasePrice || m.mrp || 0),
          stockQty: Number(m.availableStock ?? 0)
        }))}
      />
    </div>
  );
};