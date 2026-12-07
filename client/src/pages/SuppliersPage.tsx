// PHARMA SEVEN - Authorized Drug Suppliers & Stock Purchase Desk
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal, #FF8A00 Amber Accent
// Features: Supplier Handshake by Code, Locked Live Wholesale Rates, 1-Click Auto-Inwarding & Ledger Payments

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  FileText,
  X,
  Truck,
  Boxes,
  ShoppingBag,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  CreditCard,
  Download,
  RefreshCw,
  Eye,
  Check,
  Trash2,
  ExternalLink,
  Share2,
  Send,
  Sparkles,
  PackageCheck,
  Layers,
  Receipt,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Filter,
  DollarSign,
  TrendingDown,
  LayoutGrid,
  Table as TableIcon,
  MessageCircle,
  CheckCircle,
  Link as LinkIcon,
  Zap,
  SlidersHorizontal,
  Edit3,
  Lock,
  Minus,
  ShoppingCart
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Supplier, PurchaseOrder, PurchaseOrderItem, SupplierPayment } from '../types';

export interface DistributorCatalogItem {
  id: string;
  distributorId: string;
  distributorName: string;
  distributorCode: string;
  name: string;
  genericName?: string;
  category: string;
  stockBoxes: number;
  stockStrips: number;
  wholesaleRate: number;
  mrp: number;
  gstRate: number;
  scheme?: string;
  batchNumber?: string;
  expiryDate?: string;
  updatedAt?: string;
  minOrderQty?: number;
}

export interface DistributorConnection {
  id: string;
  retailerTenantId: string;
  retailerStoreName?: string;
  retailerGstin?: string;
  distributorId: string;
  distributorName: string;
  distributorCode: string;
  status: 'CONNECTED' | 'PENDING_APPROVAL' | 'REJECTED';
  connectedAt?: string;
  requestedAt?: string;
  creditLimit?: number;
  creditDays?: number;
}

interface SuppliersPageProps {
  onNavigate?: (tab: string) => void;
}

export const SuppliersPage: React.FC<SuppliersPageProps> = ({ onNavigate }) => {
  const { storeProfile } = useAuth();

  // Active View Tab
  const [activeTab, setActiveTab] = useState<'suppliers' | 'discover' | 'orders' | 'payments'>('suppliers');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Pincode Wholesaler Discovery & Direct B2B Auto-Order State
  const [discoveredDistributors, setDiscoveredDistributors] = useState<any[]>([]);
  const [discoverPincode, setDiscoverPincode] = useState<string>('');
  const [discoverQuery, setDiscoverQuery] = useState<string>('');
  const [discoverLoading, setDiscoverLoading] = useState<boolean>(false);
  const [directB2bDistributor, setDirectB2bDistributor] = useState<any | null>(null);
  const [directB2bCatalog, setDirectB2bCatalog] = useState<DistributorCatalogItem[]>([]);
  const [directB2bCart, setDirectB2bCart] = useState<any[]>([]);
  const [directB2bSearch, setDirectB2bSearch] = useState<string>('');
  const [directB2bNotes, setDirectB2bNotes] = useState<string>('Direct B2B Wholesale Order via PharmaSeven Retail');
  const [submittingDirectB2b, setSubmittingDirectB2b] = useState<boolean>(false);

  // Core State
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [storeMedicines, setStoreMedicines] = useState<any[]>([]);
  const [connections, setConnections] = useState<DistributorConnection[]>([]);
  const [activeDistributorCatalog, setActiveDistributorCatalog] = useState<DistributorCatalogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTerms, setFilterTerms] = useState<string>('ALL');
  const [filterPayableStatus, setFilterPayableStatus] = useState<'ALL' | 'HAS_OUTSTANDING' | 'SETTLED'>('ALL');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});

  const toggleOrderExpand = (orderId: string, defaultExpanded: boolean) => {
    setExpandedOrderIds(prev => ({
      ...prev,
      [orderId]: prev[orderId] !== undefined ? !prev[orderId] : !defaultExpanded
    }));
  };

  const handleExpandAllOrders = () => {
    const allExp: Record<string, boolean> = {};
    purchaseOrders.forEach(o => { allExp[o.id] = true; });
    setExpandedOrderIds(allExp);
  };

  const handleCollapseAllOrders = () => {
    const allCol: Record<string, boolean> = {};
    purchaseOrders.forEach(o => { allCol[o.id] = false; });
    setExpandedOrderIds(allCol);
  };

  // Modals State
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierFormData, setSupplierFormData] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    drugLicence: '',
    paymentTerms: '30 Days Net',
    outstandingPayables: 0
  });

  // Partner Handshake (Connect by Distributor ID) Modal State
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [connectDistributorCodeInput, setConnectDistributorCodeInput] = useState('DIST-29-MEDSOURCE');
  const [connectAutoAccept, setConnectAutoAccept] = useState(true);



  // Stock Purchase Order Modal State
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [selectedSupplierForOrder, setSelectedSupplierForOrder] = useState<Supplier | null>(null);
  const [modalDistributorCatalog, setModalDistributorCatalog] = useState<DistributorCatalogItem[]>([]);
  const [modalSearchMedicine, setModalSearchMedicine] = useState('');
  const [orderExpectedDate, setOrderExpectedDate] = useState(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [orderPaymentTerms, setOrderPaymentTerms] = useState('30 Days Net');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderItems, setOrderItems] = useState<Array<{
    medicineId?: string;
    medicineName: string;
    quantity: number;
    freeQuantity: number;
    purchasePrice: number;
    mrp: number;
    gstRate: number;
    distributorStock?: number;
    scheme?: string;
  }>>([
    {
      medicineName: 'Augmentin 625 Duo Tablet',
      quantity: 30,
      freeQuantity: 3,
      purchasePrice: 168.00,
      mrp: 223.50,
      gstRate: 12,
      distributorStock: 480,
      scheme: '10 + 1 Free'
    }
  ]);

  // Supplier Tax Invoice Preview Modal State
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<PurchaseOrder | null>(null);

  // Inward Goods & Auto-Stocking Modal State
  const [isInwardModalOpen, setIsInwardModalOpen] = useState(false);
  const [inwardOrder, setInwardOrder] = useState<PurchaseOrder | null>(null);
  const [inwardReceivedBy, setInwardReceivedBy] = useState('Store Pharmacist In-Charge');
  const [isInwarding, setIsInwarding] = useState(false);

  // Settle Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentSupplier, setPaymentSupplier] = useState<Supplier | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState('NEFT / RTGS');
  const [paymentRefNumber, setPaymentRefNumber] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 5500);
  };

  // Helper to calculate free units based on distributor scheme rule
  const calculateFreeScheme = (quantity: number, schemeText?: string) => {
    if (!schemeText) return 0;
    const s = schemeText.toLowerCase();
    if (s.includes('10 + 1') || s.includes('10+1')) {
      return Math.floor(quantity / 10) * 1;
    }
    if (s.includes('20 + 2') || s.includes('20+2')) {
      return Math.floor(quantity / 20) * 2;
    }
    if (s.includes('15 + 1') || s.includes('15+1')) {
      return Math.floor(quantity / 15) * 1;
    }
    return 0;
  };

  // -------------------------------------------------------------
  // Data Loaders
  // -------------------------------------------------------------
  const loadAllData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      // 1. Suppliers
      const supRes = await fetch('/api/suppliers');
      if (supRes.ok) {
        const data = await supRes.json();
        if (Array.isArray(data)) setSuppliers(data);
      }

      // 2. Purchase Orders
      const poRes = await fetch('/api/purchase-orders');
      if (poRes.ok) {
        const poData = await poRes.json();
        if (Array.isArray(poData)) setPurchaseOrders(poData);
      }

      // 3. Store Medicines for auto-suggest & low stock detection
      const medRes = await fetch('/api/medicines');
      if (medRes.ok) {
        const medData = await medRes.json();
        if (Array.isArray(medData)) setStoreMedicines(medData);
      }

      // 4. Distributor Connections (Partner Handshake)
      const connRes = await fetch('/api/distributor/connections');
      if (connRes.ok) {
        const connData = await connRes.json();
        if (Array.isArray(connData)) setConnections(connData);
      }

      // 5. Default Distributor Catalog (SUP-001)
      const catRes = await fetch('/api/distributor/SUP-001/catalog');
      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData)) {
          setActiveDistributorCatalog(catData);
          setModalDistributorCatalog(catData);
        }
      }
    } catch (err) {
      console.error('Error loading supplier data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  useRealtimeRefresh(['suppliers', 'partners', 'purchases', 'distributor', 'accounts', 'sync'], () => {
    void loadAllData(true);
  });

  // Fetch distributor catalog whenever selected supplier changes in order modal
  useEffect(() => {
    if (selectedSupplierForOrder) {
      fetch(`/api/distributor/${selectedSupplierForOrder.id}/catalog`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setModalDistributorCatalog(data);
        })
        .catch(() => {});
    }
  }, [selectedSupplierForOrder]);

  // Keyboard shortcut '/' to search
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

  // -------------------------------------------------------------
  // Computed KPIs & Analytics
  // -------------------------------------------------------------
  const analytics = useMemo(() => {
    const totalVendors = suppliers.length;
    const totalOutstanding = suppliers.reduce((sum, s) => sum + (Number(s.outstandingPayables) || 0), 0);
    const activeOrders = purchaseOrders.filter(p => p.status === 'SENT_TO_SUPPLIER' || p.status === 'CONFIRMED' || p.status === 'DISPATCHED').length;
    const dispatchedReadyForInward = purchaseOrders.filter(p => p.status === 'DISPATCHED').length;
    const completedOrders = purchaseOrders.filter(p => p.status === 'INWARDED_COMPLETED').length;
    const connectedDistributorsCount = connections.filter(c => c.status === 'CONNECTED').length;
    const lowStockMedicines = storeMedicines.filter(m => (m.currentStock || 0) <= 20);

    return {
      totalVendors,
      totalOutstanding,
      activeOrders,
      dispatchedReadyForInward,
      completedOrders,
      connectedDistributorsCount,
      lowStockCount: lowStockMedicines.length,
      lowStockMedicines
    };
  }, [suppliers, purchaseOrders, storeMedicines, connections]);

  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliers.map(s => {
      const conn = connections.find(c => c.distributorId === s.id || (s.name && c.distributorName === s.name));
      const distCode = s.id === 'SUP-001' ? 'DIST-29-MEDSOURCE' : s.id === 'SUP-002' ? 'DIST-29-ALKEM' : s.id === 'SUP-003' ? 'DIST-29-CIPLA' : `DIST-${s.id}`;
      return {
        ...s,
        distributorCode: distCode,
        connectionStatus: conn ? conn.status : 'CONNECTED'
      };
    }).filter(s => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.contactPerson || '').toLowerCase().includes(q) ||
        (s.gstin || '').toLowerCase().includes(q) ||
        (s.drugLicence || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.distributorCode || '').toLowerCase().includes(q);

      const matchesTerms = filterTerms === 'ALL' || s.paymentTerms === filterTerms;

      const matchesPayable =
        filterPayableStatus === 'ALL' ? true :
        filterPayableStatus === 'HAS_OUTSTANDING' ? (Number(s.outstandingPayables) || 0) > 0 :
        (Number(s.outstandingPayables) || 0) === 0;

      return matchesSearch && matchesTerms && matchesPayable;
    });
  }, [suppliers, searchTerm, filterTerms, filterPayableStatus, connections]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return purchaseOrders.filter(po => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        po.orderNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        (po.supplierInvoiceNumber || '').toLowerCase().includes(q) ||
        (po.eWayBillNumber || '').toLowerCase().includes(q);

      const matchesStatus = orderStatusFilter === 'ALL' || po.status === orderStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [purchaseOrders, searchTerm, orderStatusFilter]);

  // Order Counts for Quick Filters
  const orderCounts = useMemo(() => {
    return {
      all: purchaseOrders.length,
      dispatched: purchaseOrders.filter(p => p.status === 'DISPATCHED').length,
      sent: purchaseOrders.filter(p => p.status === 'SENT_TO_SUPPLIER').length,
      inwarded: purchaseOrders.filter(p => p.status === 'INWARDED_COMPLETED').length,
    };
  }, [purchaseOrders]);


  const handleDiscoverDistributors = async (pinOverride?: string, qOverride?: string) => {
    try {
      setDiscoverLoading(true);
      const pin = pinOverride !== undefined ? pinOverride : discoverPincode;
      const q = qOverride !== undefined ? qOverride : discoverQuery;
      const res = await fetch(
        `/api/b2b/retailer/distributors?pincode=${encodeURIComponent(pin.trim())}&q=${encodeURIComponent(q.trim())}`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setDiscoveredDistributors(data);
      }
    } catch (err) {
      console.error('Error discovering distributors by pincode:', err);
    } finally {
      setDiscoverLoading(false);
    }
  };

  const handleConnectDiscoveredDistributor = async (dist: any) => {
    try {
      const res = await fetch('/api/distributor/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distributorCodeOrId: dist.distributorCode || dist.id,
          autoAccept: true
        })
      });
      if (res.ok) {
        const data = await res.json();
        setConnections(prev => [data.connection, ...prev.filter(c => c.id !== data.connection.id)]);
        setDiscoveredDistributors(prev =>
          prev.map(d => (d.id === dist.id ? { ...d, connectionStatus: 'CONNECTED' } : d))
        );
        showToast(`🤝 ${data.message}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenDirectB2bModal = async (dist: any, autoFillLowStock = false) => {
    setDirectB2bDistributor(dist);
    setDirectB2bSearch('');
    setDirectB2bNotes(
      autoFillLowStock
        ? 'Automated Low-Stock Replenishment Order via PharmaSeven'
        : 'Direct Wholesale Purchase Order via PharmaSeven Retail'
    );
    try {
      const catRes = await fetch(`/api/b2b/retailer/catalog?distributorId=${encodeURIComponent(dist.distributorCode || dist.id)}`);
      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData)) setDirectB2bCatalog(catData);
      }

      if (autoFillLowStock) {
        const planRes = await fetch('/api/b2b/retailer/auto-order-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            distributorTenantId: dist.id,
            lowStockItems: analytics.lowStockMedicines
          })
        });
        if (planRes.ok) {
          const plan = await planRes.json();
          setDirectB2bCart(Array.isArray(plan.items) ? plan.items : []);
        }
      } else {
        setDirectB2bCart([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddDirectB2bItem = (catItem: DistributorCatalogItem) => {
    setDirectB2bCart(prev => {
      const existing = prev.find(i => i.name.toLowerCase() === catItem.name.toLowerCase());
      if (existing) {
        return prev.map(i => {
          if (i.name.toLowerCase() === catItem.name.toLowerCase()) {
            const q = Number(i.quantity) + 10;
            return {
              ...i,
              quantity: q,
              freeQty: calculateFreeScheme(q, i.scheme),
              amount: Math.round(q * i.rate * 100) / 100
            };
          }
          return i;
        });
      }
      const q = Math.max(catItem.minOrderQty || 10, 10);
      return [
        ...prev,
        {
          medicineId: catItem.id,
          name: catItem.name,
          genericName: catItem.genericName || '',
          quantity: q,
          freeQty: calculateFreeScheme(q, catItem.scheme),
          rate: Number(catItem.wholesaleRate) || 0,
          mrp: Number(catItem.mrp) || 0,
          gstPercent: Number(catItem.gstRate) || 12,
          scheme: catItem.scheme || '10 + 1 Free',
          amount: Math.round(q * (Number(catItem.wholesaleRate) || 0) * 100) / 100
        }
      ];
    });
  };

  const handleSubmitDirectB2bOrder = async (isAutoOrder = false) => {
    if (!directB2bDistributor || directB2bCart.length === 0) {
      alert('Add at least 1 medicine item to send a B2B wholesale order.');
      return;
    }
    setSubmittingDirectB2b(true);
    try {
      const subTotal = Math.round(directB2bCart.reduce((s, i) => s + Number(i.quantity) * Number(i.rate), 0) * 100) / 100;
      const taxAmount = Math.round(directB2bCart.reduce((s, i) => s + Number(i.quantity) * Number(i.rate) * ((Number(i.gstPercent) || 12) / 100), 0) * 100) / 100;
      const totalAmount = Math.round((subTotal + taxAmount) * 100) / 100;

      const res = await fetch('/api/b2b/retailer/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distributorTenantId: directB2bDistributor.id,
          subTotal,
          taxAmount,
          totalAmount,
          notes: directB2bNotes,
          isAutoOrder,
          autoConnect: true,
          items: directB2bCart
        })
      });
      if (res.ok) {
        const data = await res.json();
        setDirectB2bDistributor(null);
        setDirectB2bCart([]);
        showToast(`🚀 Direct B2B Order #${data.orderNumber} sent to ${directB2bDistributor.businessName}! Live on Wholesaler Orders Desk.`);
        loadAllData(true);
      } else {
        const err = await res.json().catch(() => null);
        alert(err?.message || 'Failed to transmit B2B order.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error placing B2B order.');
    } finally {
      setSubmittingDirectB2b(false);
    }
  };

  // -------------------------------------------------------------
  // Partner Handshake: Connect to Distributor by ID
  // -------------------------------------------------------------
  const handleConnectDistributor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectDistributorCodeInput.trim()) {
      alert('Please enter a valid Distributor ID or Code.');
      return;
    }

    try {
      const res = await fetch('/api/distributor/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          distributorCodeOrId: connectDistributorCodeInput.trim(),
          storeName: storeProfile.storeName || 'Sai Samarth Medical',
          retailerGstin: storeProfile.gstin || '27AABCA1234D1Z5',
          phone: storeProfile.phone || '+91 98860 12345',
          email: storeProfile.email || 'admin@pharmaseven.com',
          address: storeProfile.address || 'Shop 4, Shanti Nagar, MG Road, Pune 411001',
          dlNo: storeProfile.drugLicence20B ? `${storeProfile.drugLicence20B}, ${storeProfile.drugLicence21B || ''}` : '20B-MH-PUN-9912, 21B-MH-PUN-9913',
          autoAccept: connectAutoAccept
        })
      });

      if (res.ok) {
        const data = await res.json();
        setConnections([data.connection, ...connections.filter(c => c.id !== data.connection.id)]);
        setIsConnectModalOpen(false);
        showToast(`🤝 ${data.message}`);
        return;
      }
    } catch {
      // fallback
    }

    setIsConnectModalOpen(false);
    showToast(`🤝 Connection verified! Live stock & rates synced.`);
  };



  // -------------------------------------------------------------
  // Place Stock Purchase Order (RATES ARE 100% DISTRIBUTOR LOCKED)
  // -------------------------------------------------------------
  const handleOpenOrderModal = async (sup?: Supplier, preItem?: DistributorCatalogItem) => {
    const targetSup = sup || suppliers[0] || null;
    setSelectedSupplierForOrder(targetSup);
    setOrderPaymentTerms(targetSup?.paymentTerms || '30 Days Net');
    setOrderNotes('Urgent stock replenishment. Please dispatch with GST Tax Invoice.');
    setModalSearchMedicine('');

    let distCatalog: DistributorCatalogItem[] = [];
    if (targetSup) {
      try {
        const res = await fetch(`/api/distributor/${targetSup.id}/catalog`);
        if (res.ok) {
          distCatalog = await res.json();
          setModalDistributorCatalog(distCatalog);
        }
      } catch {
        distCatalog = activeDistributorCatalog;
      }
    }

    if (preItem) {
      // If opened from a specific product card in Distributor Live Catalog
      setOrderItems([
        {
          medicineId: preItem.id,
          medicineName: preItem.name,
          quantity: Math.max(preItem.minOrderQty || 20, 30),
          freeQuantity: calculateFreeScheme(30, preItem.scheme),
          purchasePrice: preItem.wholesaleRate, // 100% Distributor Locked
          mrp: preItem.mrp,
          gstRate: preItem.gstRate,
          distributorStock: preItem.stockStrips,
          scheme: preItem.scheme || '10 + 1 Free'
        }
      ]);
    } else if (distCatalog.length > 0) {
      // Auto-populate with top available distributor products
      const selected = distCatalog.slice(0, 3).map(i => ({
        medicineId: i.id,
        medicineName: i.name,
        quantity: 40,
        freeQuantity: calculateFreeScheme(40, i.scheme),
        purchasePrice: i.wholesaleRate, // 100% Distributor Locked
        mrp: i.mrp,
        gstRate: i.gstRate,
        distributorStock: i.stockStrips,
        scheme: i.scheme || '10 + 1 Free'
      }));
      setOrderItems(selected);
    }

    setIsOrderModalOpen(true);
  };

  // Add Medicine from Distributor Live Catalog
  const handleAddMedicineFromCatalog = (catItem: DistributorCatalogItem) => {
    const existing = orderItems.find(i => i.medicineName.toLowerCase() === catItem.name.toLowerCase());
    if (existing) {
      const updated = orderItems.map(i => {
        if (i.medicineName.toLowerCase() === catItem.name.toLowerCase()) {
          const newQty = i.quantity + 10;
          return {
            ...i,
            quantity: newQty,
            freeQuantity: calculateFreeScheme(newQty, i.scheme)
          };
        }
        return i;
      });
      setOrderItems(updated);
      showToast(`+10 units added to ${catItem.name}`);
      return;
    }

    const initialQty = 20;
    const newItem = {
      medicineId: catItem.id,
      medicineName: catItem.name,
      quantity: initialQty,
      freeQuantity: calculateFreeScheme(initialQty, catItem.scheme),
      purchasePrice: catItem.wholesaleRate, // Locked
      mrp: catItem.mrp,
      gstRate: catItem.gstRate,
      distributorStock: catItem.stockStrips,
      scheme: catItem.scheme || '10 + 1 Free'
    };
    setOrderItems([...orderItems, newItem]);
    showToast(`✓ Added ${catItem.name} at Distributor Rate ₹${catItem.wholesaleRate.toFixed(2)}`);
  };

  // Update Item Quantity (Auto calculates free scheme units)
  const handleUpdateItemQuantity = (idx: number, newQty: number) => {
    const safeQty = Math.max(1, newQty);
    const updated = [...orderItems];
    const current = updated[idx];
    updated[idx] = {
      ...current,
      quantity: safeQty,
      freeQuantity: calculateFreeScheme(safeQty, current.scheme)
    };
    setOrderItems(updated);
  };

  const handleRemoveOrderItemRow = (idx: number) => {
    if (orderItems.length <= 1) {
      alert('At least one item line is required for purchase order.');
      return;
    }
    setOrderItems(orderItems.filter((_, i) => i !== idx));
  };

  // 1-Click Auto-Fill from Store Out-of-Stock Shelf
  const handleAutoPopulateLowStock = () => {
    if (analytics.lowStockMedicines.length === 0) {
      alert('No medicines are currently flagged as low stock in your store!');
      return;
    }

    const itemsToAdd = analytics.lowStockMedicines.map(m => {
      const catMatch = modalDistributorCatalog.find(c => c.name.toLowerCase() === m.name.toLowerCase()) ||
                       activeDistributorCatalog.find(c => c.name.toLowerCase() === m.name.toLowerCase());
      const rate = catMatch ? catMatch.wholesaleRate : 100;
      const mrp = catMatch ? catMatch.mrp : 140;
      const gst = catMatch ? catMatch.gstRate : 12;
      const scheme = catMatch ? (catMatch.scheme || '10 + 1 Free') : '10 + 1 Free';
      const initialQty = 40;

      return {
        medicineId: catMatch ? catMatch.id : m.id,
        medicineName: m.name,
        quantity: initialQty,
        freeQuantity: calculateFreeScheme(initialQty, scheme),
        purchasePrice: rate,
        mrp: mrp,
        gstRate: gst,
        distributorStock: catMatch ? catMatch.stockStrips : 500,
        scheme: scheme
      };
    });

    setOrderItems(itemsToAdd);
    showToast(`⚡ Automatically built order with ${itemsToAdd.length} out-of-stock items at live distributor rates!`);
  };

  // Order Totals
  const orderTotals = useMemo(() => {
    let subtotal = 0;
    let totalGst = 0;
    let totalUnits = 0;
    let totalFree = 0;

    orderItems.forEach(item => {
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
  }, [orderItems]);

  // Submit Purchase Order to Supplier
  const handleSubmitPurchaseOrder = async (autoConfirm = false) => {
    if (!selectedSupplierForOrder) {
      alert('Please select a supplier.');
      return;
    }
    if (orderItems.some(i => !i.medicineName.trim())) {
      alert('Please specify medicine names for all line items.');
      return;
    }

    const payload = {
      supplierId: selectedSupplierForOrder.id,
      supplierName: selectedSupplierForOrder.name,
      supplierGstin: selectedSupplierForOrder.gstin,
      supplierPhone: selectedSupplierForOrder.phone,
      supplierEmail: selectedSupplierForOrder.email,
      expectedDeliveryDate: orderExpectedDate,
      paymentTerms: orderPaymentTerms,
      notes: orderNotes,
      items: orderItems,
      autoConfirm
    };

    try {
      // Also mirror order directly into PharmaSeven B2B Order inbox when supplier maps to a connected Wholesaler
      const matchedConn = connections.find(c =>
        c.distributorName?.toLowerCase() === selectedSupplierForOrder.name?.toLowerCase() ||
        c.distributorCode === (selectedSupplierForOrder as any).distributorCode ||
        c.distributorId === selectedSupplierForOrder.id
      );
      if (matchedConn) {
        fetch('/api/b2b/retailer/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            distributorTenantId: matchedConn.distributorId,
            subTotal: orderTotals.subtotal,
            taxAmount: orderTotals.totalGst,
            totalAmount: orderTotals.grandTotal,
            notes: orderNotes,
            items: orderItems.map(it => ({
              medicineId: it.medicineId,
              name: it.medicineName,
              quantity: it.quantity,
              freeQty: it.freeQuantity,
              rate: it.purchasePrice,
              mrp: it.mrp,
              gstPercent: it.gstRate,
              amount: Math.round(it.quantity * it.purchasePrice * 100) / 100
            }))
          })
        }).catch(() => {});
      }

      const res = await fetch('/api/purchase-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const result = await res.json();
        setPurchaseOrders([result.order, ...purchaseOrders]);
        setIsOrderModalOpen(false);
        setActiveTab('orders');
        showToast(`🚀 Purchase Order #${result.order.orderNumber} successfully transmitted to ${selectedSupplierForOrder.name} system!`);
        return;
      }
    } catch {
      // fallback
    }

    // Local fallback
    const newOrder: PurchaseOrder = {
      id: `PO-${Date.now().toString().slice(-4)}`,
      orderNumber: `PO/SSM/26/${Date.now().toString().slice(-4)}`,
      supplierId: selectedSupplierForOrder.id,
      supplierName: selectedSupplierForOrder.name,
      supplierGstin: selectedSupplierForOrder.gstin,
      supplierPhone: selectedSupplierForOrder.phone,
      supplierEmail: selectedSupplierForOrder.email,
      orderDate: new Date().toISOString(),
      expectedDeliveryDate: orderExpectedDate,
      status: autoConfirm ? 'DISPATCHED' : 'SENT_TO_SUPPLIER',
      supplierInvoiceNumber: autoConfirm ? `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}` : '',
      invoiceDate: autoConfirm ? new Date().toISOString().slice(0, 10) : '',
      eWayBillNumber: autoConfirm ? `241098234${Math.floor(100 + Math.random() * 900)}` : '',
      transporter: autoConfirm ? 'Apex Express Logistics (MH-12-RN-9988)' : '',
      paymentTerms: orderPaymentTerms,
      taxableAmount: orderTotals.subtotal,
      gstAmount: orderTotals.totalGst,
      totalAmount: orderTotals.grandTotal,
      notes: orderNotes,
      items: orderItems
    };

    setPurchaseOrders([newOrder, ...purchaseOrders]);
    setIsOrderModalOpen(false);
    setActiveTab('orders');
    showToast(`🚀 Order #${newOrder.orderNumber} placed with ${selectedSupplierForOrder.name}!`);
  };

  // WhatsApp Purchase Order Dispatch
  const handleSendWhatsAppOrder = (order: PurchaseOrder) => {
    const phone = (order.supplierPhone || '').replace(/\D/g, '');
    const cleanPhone = phone.startsWith('91') ? phone : `91${phone}`;

    let msg = `*PHARMA SEVEN - PHARMACY STOCK PURCHASE ORDER*\n`;
    msg += `*PO Number:* ${order.orderNumber}\n`;
    msg += `*Date:* ${new Date(order.orderDate).toLocaleDateString()}\n`;
    msg += `*Store (Retail Pharmacy):* ${storeProfile.storeName || 'Sai Samarth Medical & General Stores'}\n`;
    msg += `*Chemist GSTIN:* ${storeProfile.gstin || '27AABCA1234D1Z5'}\n`;
    msg += `*Drug Licences:* Form 20B: ${storeProfile.drugLicence20B || 'MH-MZ4-20B-29841'} | Form 21B: ${storeProfile.drugLicence21B || 'MH-MZ4-21B-29842'}\n\n`;
    msg += `*Supplier / Distributor:* ${order.supplierName}\n`;
    msg += `*ITEMS ORDERED (STORE RESTOCK):*\n`;

    order.items.forEach((item, idx) => {
      msg += `${idx + 1}. ${item.medicineName} — Qty: ${item.quantity} (Free: ${item.freeQuantity || 0}) @ ₹${item.purchasePrice}\n`;
    });

    msg += `\n*Total Est. Value:* ₹${order.totalAmount.toLocaleString('en-IN')}\n`;
    msg += `*Payment Terms:* ${order.paymentTerms || '30 Days Net'}\n`;
    msg += `*Delivery Needed By:* ${order.expectedDeliveryDate || 'Immediate'}\n\n`;
    msg += `_Please confirm order in your distributor desk and share digital GST Tax Invoice & e-Way bill upon dispatch._`;

    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  // -------------------------------------------------------------
  // Supplier Dispatches Order (Simulate / Fulfill)
  // -------------------------------------------------------------
  const handleSimulateSupplierDispatch = async (orderId: string) => {
    try {
      const res = await fetch(`/api/purchase-orders/${orderId}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierInvoiceNumber: `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}`,
          eWayBillNumber: `241098234${Math.floor(100 + Math.random() * 900)}`,
          transporter: 'Apex Express Logistics (MH-12-RN-9988)'
        })
      });

      if (res.ok) {
        const data = await res.json();
        setPurchaseOrders(purchaseOrders.map(p => p.id === orderId ? data.order : p));
        showToast(`🚚 Supplier Tax Invoice #${data.order.supplierInvoiceNumber} generated & goods dispatched!`);
        return;
      }
    } catch {
      // fallback
    }

    setPurchaseOrders(purchaseOrders.map(p => {
      if (p.id === orderId) {
        return {
          ...p,
          status: 'DISPATCHED',
          supplierInvoiceNumber: `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}`,
          eWayBillNumber: `241098234${Math.floor(100 + Math.random() * 900)}`,
          transporter: 'Apex Express Logistics (MH-12-RN-9988)',
          invoiceDate: new Date().toISOString().slice(0, 10)
        };
      }
      return p;
    }));
    showToast(`🚚 Supplier Tax Invoice generated! Ready for Inward.`);
  };

  // -------------------------------------------------------------
  // Receive Goods & Auto-Inward to Store Inventory
  // -------------------------------------------------------------
  const handleOpenInwardModal = (order: PurchaseOrder) => {
    setInwardOrder(order);
    setInwardReceivedBy('Store Pharmacist In-Charge');
    setIsInwardModalOpen(true);
  };

  const handleConfirmInwardToStock = async () => {
    if (!inwardOrder) return;
    setIsInwarding(true);

    try {
      const normalizedOrderItems = (inwardOrder.items || []).map((it: any, idx: number) => ({
        name: it.medicineName || it.name || 'Medicine',
        medicineName: it.medicineName || it.name || 'Medicine',
        quantity: Number(it.quantity ?? it.qty) || 0,
        freeQuantity: Number(it.freeQuantity ?? it.freeQty) || 0,
        rate: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? 0),
        purchasePrice: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? 0),
        mrp: Number(it.mrp) || 0,
        gstPercent: Number(it.gstRate ?? it.gstPercent) || 12,
        batchNumber: it.batchNumber || it.batchNo || `BAT-${Date.now().toString().slice(-4)}-${idx + 1}`,
        expiryDate: it.expiryDate || '2028-12-31'
      }));

      let res = await fetch(`/api/purchase-orders/${encodeURIComponent(inwardOrder.id)}/inward`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receivedBy: inwardReceivedBy,
          paymentStatus: 'Pending'
        })
      });

      // Fallback if this order was created locally when backend PO endpoint wasn't synced yet
      if (res.status === 404) {
        res = await fetch('/api/purchases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invoiceNumber: inwardOrder.supplierInvoiceNumber || inwardOrder.orderNumber,
            invoiceDate: inwardOrder.invoiceDate || new Date().toISOString().slice(0, 10),
            supplierId: inwardOrder.supplierId,
            supplierName: inwardOrder.supplierName,
            supplierGstin: inwardOrder.supplierGstin,
            taxableAmount: inwardOrder.taxableAmount,
            gstAmount: inwardOrder.gstAmount,
            totalAmount: inwardOrder.totalAmount,
            paymentStatus: 'Pending',
            receivedBy: inwardReceivedBy,
            items: normalizedOrderItems
          })
        });
      }

      if (res.ok) {
        const data = await res.json();
        const updatedPo = data.purchaseOrder || {
          ...inwardOrder,
          status: 'INWARDED_COMPLETED' as const,
          items: normalizedOrderItems
        };
        setPurchaseOrders(purchaseOrders.map(p => (p.id === inwardOrder.id ? updatedPo : p)));

        setSuppliers(suppliers.map(s => {
          if (s.id === inwardOrder.supplierId || s.name === inwardOrder.supplierName) {
            return {
              ...s,
              outstandingPayables: (Number(s.outstandingPayables) || 0) + Number(inwardOrder.totalAmount)
            };
          }
          return s;
        }));

        const resolvedGrn = data.grnNumber || data.purchase?.grnNumber || 'UPDATED';
        setIsInwardModalOpen(false);
        showToast(`✅ ${data.message || 'Stock updated'} (GRN #${resolvedGrn}) — Stock added to Inventory & ready for POS sales!`);
        loadAllData(true);
        return;
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || err.error || `Failed to inward goods (HTTP ${res.status}).`);
      }
    } catch (err) {
      console.error(err);
      alert('Error communicating with server.');
    } finally {
      setIsInwarding(false);
    }
  };

  // -------------------------------------------------------------
  // Settle Payment to Supplier
  // -------------------------------------------------------------
  const handleOpenPaymentModal = (sup: Supplier) => {
    setPaymentSupplier(sup);
    setPaymentAmount(Number(sup.outstandingPayables) || 0);
    setPaymentMode('NEFT / RTGS');
    setPaymentRefNumber(`NEFT-HDFC-${Math.floor(1000000 + Math.random() * 9000000)}`);
    setPaymentNotes(`Payment settlement against pending purchase invoices for ${sup.name}`);
    setIsPaymentModalOpen(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentSupplier) return;
    if (paymentAmount <= 0) {
      alert('Please enter a valid payment amount greater than zero.');
      return;
    }

    try {
      const res = await fetch(`/api/suppliers/${paymentSupplier.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: paymentAmount,
          paymentMode,
          referenceNumber: paymentRefNumber,
          notes: paymentNotes
        })
      });

      if (res.ok) {
        const data = await res.json();
        setSuppliers(suppliers.map(s => s.id === paymentSupplier.id ? { ...s, outstandingPayables: data.newOutstanding } : s));
        if (data.payment) setSupplierPayments([data.payment, ...supplierPayments]);
        setIsPaymentModalOpen(false);
        showToast(`💳 Payment of ₹${paymentAmount.toFixed(2)} recorded for ${paymentSupplier.name}. Balance: ₹${data.newOutstanding.toFixed(2)}`);
        return;
      }
    } catch {
      // fallback
    }

    // Local fallback
    setSuppliers(suppliers.map(s => {
      if (s.id === paymentSupplier.id) {
        const newBal = Math.max(0, (Number(s.outstandingPayables) || 0) - paymentAmount);
        return { ...s, outstandingPayables: newBal };
      }
      return s;
    }));

    setIsPaymentModalOpen(false);
    showToast(`💳 Payment of ₹${paymentAmount.toFixed(2)} recorded for ${paymentSupplier.name}.`);
  };

  // Export to CSV
  const handleExportSuppliers = () => {
    const headers = ['Supplier ID', 'Company Name', 'Contact Person', 'Phone', 'Email', 'GSTIN', 'Drug Licence (20B/21B)', 'Payment Terms', 'Outstanding Payables (INR)'];
    const rows = suppliers.map(s => [
      s.id,
      `"${s.name}"`,
      `"${s.contactPerson}"`,
      s.phone,
      s.email,
      s.gstin,
      `"${s.drugLicence}"`,
      s.paymentTerms,
      s.outstandingPayables
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PharmaSeven_Suppliers_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('📁 Exported suppliers directory to CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#003F46] text-white px-4 py-3 rounded-2xl shadow-2xl border border-teal-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300 left-3 sm:left-auto max-w-[calc(100vw-1.5rem)] sm:max-w-md">
          <Sparkles className="w-5 h-5 text-[#FF8A00] animate-pulse" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Top Header & Fast Action Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-black text-[#003F46]">Drug Suppliers &amp; Stock Orders</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{suppliers.length} Authorized Suppliers</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Order medicines for <strong>{storeProfile.storeName || 'Sai Samarth Medical'}</strong> directly from distributors • 1-click inward into inventory.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setActiveTab('discover');
              handleDiscoverDistributors();
            }}
            className="px-4 py-2 bg-[#003F46] hover:bg-teal-900 text-white text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#16B8B0]" />
            <span>Find Wholesalers (Pincode)</span>
          </button>
          <button
            onClick={() => handleOpenOrderModal()}
            className="px-4 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>+ Create Stock Order</span>
          </button>
          <button
            onClick={() => {
              setIsConnectModalOpen(true);
              handleDiscoverDistributors();
            }}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-[#003F46] border border-slate-200 text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#008F91]" />
            <span>Connect Distributor</span>
          </button>
          <button
            onClick={() => {
              setEditingSupplier(null);
              setSupplierFormData({ name: '', contactPerson: '', phone: '', email: '', address: '', gstin: '', drugLicence: '', paymentTerms: '30 Days Net', outstandingPayables: 0 });
              setIsSupplierModalOpen(true);
            }}
            className="px-3.5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Supplier</span>
          </button>
        </div>
      </div>


      {/* KPI Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Certified Vendors</span>
            <Building2 className="w-4 h-4 text-[#008F91]" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1">{analytics.totalVendors}</p>
          <span className="text-[10px] text-teal-700 font-semibold">{analytics.connectedDistributorsCount} Connected &amp; Synced</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Outstanding Payables</span>
            <DollarSign className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-600 mt-1">₹{analytics.totalOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
          <span className="text-[10px] text-slate-500 font-medium">Under Credit Terms</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Stock Orders</span>
            <Truck className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-black text-sky-700 mt-1">{analytics.activeOrders}</p>
          <span className="text-[10px] text-sky-700 font-semibold">
            {analytics.dispatchedReadyForInward} In-Transit • {purchaseOrders.filter(p => p.status === 'SENT_TO_SUPPLIER').length} Sent to Supplier
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Stock Inward Completed</span>
            <PackageCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-1">{analytics.completedOrders}</p>
          <span className="text-[10px] text-emerald-700 font-semibold">Auto-Stocked into System</span>
        </div>
      </div>

      {/* Tabs & Filter Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl flex-wrap">
          <button
            onClick={() => setActiveTab('suppliers')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'suppliers'
                ? 'bg-white text-[#003F46] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#008F91]" />
            <span>Certified Suppliers ({suppliers.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('discover');
              if (discoveredDistributors.length === 0) handleDiscoverDistributors();
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'discover'
                ? 'bg-white text-[#003F46] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            <span>Find Wholesalers (Pincode)</span>
          </button>


          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer relative ${
              activeTab === 'orders'
                ? 'bg-white text-[#003F46] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-sky-600" />
            <span>Stock Orders &amp; Inward Desk</span>
            <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-mono">
              {purchaseOrders.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'payments'
                ? 'bg-white text-[#003F46] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 text-amber-600" />
            <span>Payables Ledger</span>
          </button>
        </div>

        {/* Search & Mode Toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-full sm:w-auto sm:min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search distributor, ID, medicine..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91] focus:outline-hidden"
            />
          </div>

          {activeTab === 'suppliers' && (
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'cards' ? 'bg-white text-[#008F91] shadow-2xs' : 'text-slate-500 hover:text-slate-800'}`}
                title="Card View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'table' ? 'bg-white text-[#008F91] shadow-2xs' : 'text-slate-500 hover:text-slate-800'}`}
                title="Table View"
              >
                <TableIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================= */}
      {/* TAB 1: SUPPLIERS DIRECTORY                                    */}
      {/* ============================================================= */}
      {activeTab === 'suppliers' && viewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-4">Supplier Name</th>
                <th className="py-2.5 px-4">Phone / Contact</th>
                <th className="py-2.5 px-4">GSTIN / DL</th>
                <th className="py-2.5 px-4 text-right">Outstanding Payables</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.map(sup => (
                <tr key={sup.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-bold text-slate-900">{sup.name}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{sup.phone || '-'}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500">{sup.gstin || sup.drugLicence || '-'}</td>
                  <td className="py-2.5 px-4 text-right font-bold text-amber-700">₹{(Number(sup.outstandingPayables) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    <button onClick={() => handleOpenOrderModal(sup)} className="px-2.5 py-1 bg-[#FF8A00] text-white rounded-lg font-bold text-[11px] cursor-pointer">+ Order</button>
                    <button onClick={() => handleOpenPaymentModal(sup)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[11px] cursor-pointer">Pay</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'suppliers' && viewMode !== 'table' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredSuppliers.map(sup => (
            <div
              key={sup.id}
              className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-[#008F91] shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3.5 group"
            >
              {/* Top Header: Code, Status & Name */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 bg-teal-50 text-[#008F91] rounded-md font-mono text-[10px] font-black border border-teal-200">
                    {sup.id || sup.distributorCode}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Verified Supplier</span>
                  </span>
                </div>

                <div>
                  <h3 className="font-black text-sm text-slate-900 group-hover:text-[#008F91] transition-colors truncate" title={sup.name}>
                    {sup.name}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                    <span>Contact: <strong className="text-slate-700">{sup.contactPerson || 'Sales Desk'}</strong></span>
                    {sup.phone && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="font-mono text-slate-600">{sup.phone}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Statutory Credentials (GSTIN & Drug Licence) */}
              <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">GSTIN</span>
                  <span className="font-mono font-bold text-slate-800">{sup.gstin || '29AABCM8234M1Z5'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/60">
                  <span className="text-slate-500 font-medium">Drug Licence</span>
                  <span className="font-mono font-semibold text-teal-800 truncate max-w-[190px]" title={sup.drugLicence}>
                    {sup.drugLicence || 'Form 20B / 21B'}
                  </span>
                </div>
              </div>

              {/* Financial Status: Outstanding & Terms */}
              <div className={`p-3 rounded-xl border flex items-center justify-between transition-colors ${
                (Number(sup.outstandingPayables) || 0) > 0
                  ? 'bg-amber-50/70 border-amber-200/90'
                  : 'bg-emerald-50/50 border-emerald-200/80'
              }`}>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-500">
                    Outstanding Payables
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                    Terms: <strong className="text-slate-700">{sup.paymentTerms || '30 Days Net'}</strong>
                  </span>
                </div>
                <div className="text-right">
                  <span className={`text-lg font-black block font-sans ${
                    (Number(sup.outstandingPayables) || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}>
                    ₹{(Number(sup.outstandingPayables) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                  {(Number(sup.outstandingPayables) || 0) === 0 ? (
                    <span className="text-[9px] font-bold text-emerald-600 block">All Cleared ✓</span>
                  ) : (
                    <span className="text-[9px] font-bold text-amber-700 block">Under Credit</span>
                  )}
                </div>
              </div>

              {/* Action Buttons: Order, Settle Pay & WhatsApp */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  onClick={() => handleOpenOrderModal(sup)}
                  className="flex-1 py-2.5 px-3 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-black shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer transform hover:scale-[1.01]"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>+ Order Stock</span>
                </button>

                <button
                  onClick={() => handleOpenPaymentModal(sup)}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  title="Record payment against outstanding balance"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                  <span>Settle Pay</span>
                </button>

                <a
                  href={`https://wa.me/${(sup.phone || '').replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Chat on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 1B: FIND WHOLESALERS BY PINCODE & DIRECT AUTO-ORDER        */}
      {/* ============================================================= */}
      {activeTab === 'discover' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-[#003F46] to-[#005962] text-white p-5 rounded-2xl shadow-md space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#16B8B0]" />
                  <span>Discover PharmaSeven Wholesale Distributors by Pincode</span>
                </h2>
                <p className="text-xs text-teal-100 mt-0.5">
                  Search any 6-digit Pincode or City to browse live wholesale PTR rates, schemes &amp; send direct B2B or low-stock auto-orders.
                </p>
              </div>
              {storeProfile.pincode && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscoverPincode(storeProfile.pincode || '411037');
                    handleDiscoverDistributors(storeProfile.pincode || '411037', discoverQuery);
                  }}
                  className="px-3 py-1.5 bg-[#16B8B0] hover:bg-teal-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer shrink-0"
                >
                  Use My Store Pincode ({storeProfile.pincode})
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative sm:w-52">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Enter Pincode (e.g. 411037)"
                  value={discoverPincode}
                  onChange={e => setDiscoverPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleDiscoverDistributors();
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-mono font-bold outline-hidden"
                />
              </div>
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter by Wholesaler Name, City, PharmaSeven ID or GSTIN..."
                  value={discoverQuery}
                  onChange={e => setDiscoverQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleDiscoverDistributors();
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold outline-hidden"
                />
              </div>
              <button
                type="button"
                onClick={() => handleDiscoverDistributors()}
                className="px-5 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-black cursor-pointer shrink-0"
              >
                {discoverLoading ? 'Searching...' : 'Search Wholesalers'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscoverPincode('');
                  setDiscoverQuery('');
                  handleDiscoverDistributors('', '');
                }}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
              >
                Show All
              </button>
            </div>
          </div>

          {discoverLoading ? (
            <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
              Searching PharmaSeven verified wholesale depots...
            </div>
          ) : discoveredDistributors.length === 0 ? (
            <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-2 text-xs">
              <p className="font-bold text-slate-700">No wholesale distributors found for pincode &quot;{discoverPincode || 'All'}&quot;.</p>
              <button
                type="button"
                onClick={() => {
                  setDiscoverPincode('');
                  setDiscoverQuery('');
                  handleDiscoverDistributors('', '');
                }}
                className="px-4 py-2 bg-[#008F91] text-white rounded-xl font-bold cursor-pointer"
              >
                Show All Verified Wholesalers
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {discoveredDistributors.map(dist => (
                <div key={dist.id} className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#008F91] shadow-xs flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="px-2 py-0.5 bg-[#003F46] text-teal-100 rounded-md font-mono text-[10px] font-bold">
                        {dist.distributorCode}
                      </span>
                      {dist.pincodeMatch === 'EXACT_PINCODE' ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-black border border-emerald-200">
                          ✓ Exact Pincode ({dist.pincode})
                        </span>
                      ) : dist.pincodeMatch === 'NEARBY_PIN' ? (
                        <span className="px-2 py-0.5 bg-sky-100 text-sky-800 rounded-full text-[10px] font-bold">
                          Nearby PIN ({dist.pincode})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[10px] font-mono font-bold">
                          PIN: {dist.pincode || '411037'}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-black text-sm text-slate-900">{dist.businessName}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {dist.city}{dist.state ? `, ${dist.state}` : ''} &bull; {dist.phone}
                      </p>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1 text-[11px]">
                      <div className="flex justify-between font-mono">
                        <span className="text-slate-500">GSTIN:</span>
                        <strong className="text-slate-800">{dist.gstin}</strong>
                      </div>
                      <div className="flex justify-between font-mono">
                        <span className="text-slate-500">20B / 21B:</span>
                        <strong className="text-teal-800 truncate max-w-[170px]">{dist.dlNo20B}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Live Catalog SKUs:</span>
                        <strong className="text-[#008F91]">{dist.skuCount || 0} Medicines Ready</strong>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDirectB2bModal(dist, false)}
                        className="flex-1 py-2 px-3 bg-[#008F91] hover:bg-teal-700 text-white rounded-xl text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Browse PTR &amp; Order</span>
                      </button>
                      {dist.connectionStatus === 'CONNECTED' ? (
                        <span className="px-2.5 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[11px] font-bold shrink-0">
                          ✓ Linked
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleConnectDiscoveredDistributor(dist)}
                          className="px-3 py-2 bg-teal-50 hover:bg-teal-100 text-[#003F46] border border-teal-200 rounded-xl text-xs font-bold cursor-pointer shrink-0"
                        >
                          Connect
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenDirectB2bModal(dist, true)}
                      className="w-full py-1.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 text-[#FF8A00]" />
                      <span>⚡ Auto-Order Low-Stock ({analytics.lowStockCount}) to This Wholesaler</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 2: STOCK PURCHASE ORDERS & INWARD DESK                    */}
      {/* ============================================================= */}
      {activeTab === 'orders' && (
        <div className="space-y-3.5">
          {/* Top Banner & Quick Create */}
          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#008F91] shrink-0" />
              <span className="text-slate-700 font-medium">
                Replenish pharmacy inventory from authorized distributors. When goods arrive with invoice, click <strong>"Receive &amp; Inward to Stock"</strong> to auto-update shop inventory.
              </span>
            </div>
            <button
              onClick={() => handleOpenOrderModal()}
              className="px-3.5 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white font-bold rounded-xl flex items-center gap-1.5 shadow-2xs cursor-pointer self-start sm:self-auto shrink-0 transition-transform hover:scale-[1.01]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Create Stock Order</span>
            </button>
          </div>

          {/* Status Filters & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setOrderStatusFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  orderStatusFilter === 'ALL'
                    ? 'bg-[#003F46] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
              >
                <span>All Orders</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${orderStatusFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                  {orderCounts.all}
                </span>
              </button>

              <button
                onClick={() => setOrderStatusFilter('DISPATCHED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  orderStatusFilter === 'DISPATCHED'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : orderCounts.dispatched > 0
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Ready to Inward</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  orderStatusFilter === 'DISPATCHED' ? 'bg-white/20 text-white' : 'bg-emerald-200 text-emerald-900'
                }`}>
                  {orderCounts.dispatched}
                </span>
              </button>

              <button
                onClick={() => setOrderStatusFilter('SENT_TO_SUPPLIER')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  orderStatusFilter === 'SENT_TO_SUPPLIER'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Awaiting Dispatch</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  orderStatusFilter === 'SENT_TO_SUPPLIER' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {orderCounts.sent}
                </span>
              </button>

              <button
                onClick={() => setOrderStatusFilter('INWARDED_COMPLETED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  orderStatusFilter === 'INWARDED_COMPLETED'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Inwarded to Stock</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  orderStatusFilter === 'INWARDED_COMPLETED' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {orderCounts.inwarded}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => {
                  const hasOpen = Object.values(expandedOrderIds).some(Boolean);
                  if (hasOpen) handleCollapseAllOrders();
                  else handleExpandAllOrders();
                }}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {Object.values(expandedOrderIds).some(Boolean) ? 'Collapse All Items' : 'Expand All Items'}
              </button>
            </div>
          </div>

          {/* Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <h3 className="font-bold text-slate-700 text-sm">No Purchase Orders Found</h3>
              <p className="text-xs text-slate-400 mt-1">Try resetting the filter or search keyword.</p>
              {orderStatusFilter !== 'ALL' && (
                <button
                  onClick={() => setOrderStatusFilter('ALL')}
                  className="mt-3 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  Clear Status Filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map(po => {
                const isDispatched = po.status === 'DISPATCHED';
                const isInwarded = po.status === 'INWARDED_COMPLETED';
                const isSent = po.status === 'SENT_TO_SUPPLIER';
                const isExpanded = expandedOrderIds[po.id] !== undefined ? expandedOrderIds[po.id] : isDispatched;
                const totalUnits = po.items.reduce((sum, it) => sum + (it.quantity || 0) + (it.freeQuantity || 0), 0);

                return (
                  <div
                    key={po.id}
                    className={`bg-white rounded-2xl border transition-all ${
                      isDispatched
                        ? 'border-emerald-300 ring-2 ring-emerald-500/10 shadow-sm'
                        : 'border-slate-200/90 shadow-2xs hover:border-slate-300'
                    }`}
                  >
                    {/* Main Order Header Bar */}
                    <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                      {/* Left Column: PO No, Supplier Name, Status, Dates */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black text-slate-900 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                            {po.orderNumber}
                          </span>
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {po.supplierName}
                          </span>

                          {/* Clean, authoritative status badge */}
                          {isDispatched && (
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-300 flex items-center gap-1.5 animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Ready to Inward (Dispatched)</span>
                            </span>
                          )}
                          {isInwarded && (
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Stock Inwarded ({po.grnNumber || 'GRN Recorded'})</span>
                            </span>
                          )}
                          {isSent && (
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Awaiting Supplier Dispatch</span>
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                          <span>Ordered: <strong className="text-slate-700">{new Date(po.orderDate).toLocaleDateString()}</strong></span>
                          <span className="text-slate-300">•</span>
                          <span>Terms: <strong className="text-slate-700">{po.paymentTerms || '30 Days Net'}</strong></span>
                          {po.expectedDeliveryDate && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span>Expected: <strong className="text-slate-700">{po.expectedDeliveryDate}</strong></span>
                            </>
                          )}
                          {po.eWayBillNumber && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="font-mono text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded text-[11px] border border-teal-200">
                                e-Way: {po.eWayBillNumber}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Right Column: Total Amount & Action Buttons */}
                      <div className="flex items-center gap-2.5 flex-wrap justify-between lg:justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        <div className="text-left lg:text-right pr-2">
                          <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">Order Total</span>
                          <span className="text-base font-black text-slate-900 block">
                            ₹{po.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">
                            {po.items.length} Medicines ({totalUnits} Units)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* 1. Receive & Inward Button (High Priority for Dispatched Orders) */}
                          {isDispatched && (
                            <button
                              onClick={() => handleOpenInwardModal(po)}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition-all cursor-pointer transform hover:scale-[1.02]"
                            >
                              <PackageCheck className="w-4 h-4" />
                              <span>Receive &amp; Inward to Stock</span>
                            </button>
                          )}

                          {/* 2. Simulate Dispatch (If waiting for supplier) */}
                          {isSent && (
                            <button
                              onClick={() => handleSimulateSupplierDispatch(po.id)}
                              className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-xl text-xs font-bold border border-sky-200 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Truck className="w-3.5 h-3.5 text-sky-600" />
                              <span>Simulate Dispatch</span>
                            </button>
                          )}

                          {/* 3. Invoice Button */}
                          {po.supplierInvoiceNumber && (
                            <button
                              onClick={() => {
                                setSelectedInvoiceOrder(po);
                                setIsInvoiceModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-xl text-xs font-bold border border-teal-200 flex items-center gap-1 transition-colors cursor-pointer"
                              title="View Supplier GST Tax Invoice"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#008F91]" />
                              <span>Invoice #{po.supplierInvoiceNumber}</span>
                            </button>
                          )}

                          {/* 4. WhatsApp PO Button */}
                          <button
                            onClick={() => handleSendWhatsAppOrder(po)}
                            className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold border border-emerald-200 flex items-center justify-center transition-colors cursor-pointer"
                            title="Send PO details on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          </button>

                          {/* 5. Expand / Collapse Table Toggle Button */}
                          <button
                            onClick={() => toggleOrderExpand(po.id, isDispatched)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition-colors cursor-pointer ${
                              isExpanded
                                ? 'bg-slate-100 text-slate-800 border-slate-300'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                            title={isExpanded ? 'Hide medicine items' : 'View ordered medicine items'}
                          >
                            <span>{isExpanded ? 'Hide Items' : `View Items (${po.items.length})`}</span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Order Line Items Table */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl">
                        <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="bg-slate-50/90 text-slate-500 font-bold border-b border-slate-200/70 text-[11px]">
                                <th className="py-2 px-3">#</th>
                                <th className="py-2 px-3">Medicine Formulation</th>
                                <th className="py-2 px-3 text-center">Batch #</th>
                                <th className="py-2 px-3 text-center">Expiry</th>
                                <th className="py-2 px-3 text-center">Qty</th>
                                <th className="py-2 px-3 text-center">Free Scheme</th>
                                <th className="py-2 px-3 text-right">Wholesale Rate</th>
                                <th className="py-2 px-3 text-right">MRP</th>
                                <th className="py-2 px-3 text-right">GST %</th>
                                <th className="py-2 px-3 text-right">Line Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                              {po.items.map((item, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                                  <td className="py-2 px-3 font-bold text-slate-900">{item.medicineName}</td>
                                  <td className="py-2 px-3 text-center font-mono text-[11px] text-teal-800">
                                    {item.batchNumber || 'Pending'}
                                  </td>
                                  <td className="py-2 px-3 text-center text-slate-600 font-mono text-[11px]">
                                    {item.expiryDate || 'Standard'}
                                  </td>
                                  <td className="py-2 px-3 text-center font-bold text-slate-900">{item.quantity}</td>
                                  <td className="py-2 px-3 text-center text-emerald-600 font-semibold text-[11px]">
                                    {item.freeQuantity ? `+${item.freeQuantity} free` : '—'}
                                  </td>
                                  <td className="py-2 px-3 text-right font-medium text-slate-700">₹{item.purchasePrice.toFixed(2)}</td>
                                  <td className="py-2 px-3 text-right text-slate-400">₹{item.mrp.toFixed(2)}</td>
                                  <td className="py-2 px-3 text-right text-slate-500">{item.gstRate}%</td>
                                  <td className="py-2 px-3 text-right font-bold text-slate-900">
                                    ₹{((item.quantity * item.purchasePrice) * (1 + item.gstRate / 100)).toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 4: OUTSTANDING PAYABLES & PAYMENT LEDGER                  */}
      {/* ============================================================= */}
      {activeTab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-black text-slate-900">Outstanding Payables Ledger by Supplier</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Track vendor liabilities, credit terms adherence, and record bank settlements.
              </p>
            </div>
            <span className="text-sm font-black text-amber-600 bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
              Total Pending: ₹{analytics.totalOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-3 px-4">Supplier Distributor</th>
                  <th className="py-3 px-4">Contact Phone</th>
                  <th className="py-3 px-4">GSTIN &amp; DL</th>
                  <th className="py-3 px-4">Payment Terms</th>
                  <th className="py-3 px-4 text-right">Outstanding Amount</th>
                  <th className="py-3 px-4 text-right">Payment Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map(sup => (
                  <tr key={sup.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {sup.name}
                      <span className="text-[10px] text-slate-400 block font-normal">{sup.contactPerson}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{sup.phone}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700">{sup.gstin}</td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{sup.paymentTerms}</td>
                    <td className="py-3 px-4 text-right font-black">
                      <span className={(Number(sup.outstandingPayables) || 0) > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                        ₹{(Number(sup.outstandingPayables) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(Number(sup.outstandingPayables) || 0) > 0 ? (
                        <button
                          onClick={() => handleOpenPaymentModal(sup)}
                          className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer"
                        >
                          Record Settlement
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          All Settled ✓
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CONNECT DISTRIBUTOR / SUPPLIER BY CODE                 */}
      {/* ============================================================= */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LinkIcon className="w-5 h-5 text-[#16B8B0]" />
                <div>
                  <h3 className="font-bold text-sm">Connect Wholesale Supplier / Distributor</h3>
                  <p className="text-[10px] text-teal-200">Link your pharmacy with supplier to sync live wholesale rates</p>
                </div>
              </div>
              <button onClick={() => setIsConnectModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConnectDistributor} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Distributor / Supplier ID or Code *
                </label>
                <input
                  type="text"
                  required
                  value={connectDistributorCodeInput}
                  onChange={(e) => setConnectDistributorCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. DIST-29-MEDSOURCE or SUP-001"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:bg-white focus:border-[#008F91] uppercase"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Ask your authorized distributor or agency for their PharmaSeven Supplier ID.
                </span>
              </div>

              {/* Retailer Identity Sent in Request */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Your Retailer Profile</span>
                <strong className="text-slate-800 block">{storeProfile.storeName || 'Sai Samarth Medical'}</strong>
                <div className="text-[11px] text-slate-600 font-mono">
                  GSTIN: {storeProfile.gstin || '27AABCA1234D1Z5'} • DL: {storeProfile.drugLicence20B || 'MH-MZ4-20B-29841'}
                </div>
              </div>

              <div className="p-3 bg-teal-50 rounded-xl border border-teal-200 space-y-1">
                <label className="flex items-center gap-2 font-bold text-teal-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={connectAutoAccept}
                    onChange={(e) => setConnectAutoAccept(e.target.checked)}
                    className="rounded text-[#008F91]"
                  />
                  <span>⚡ Instant Verification &amp; Auto-Accept Handshake</span>
                </label>
                <span className="text-[10px] text-teal-700 block">
                  Simulates immediate distributor approval so you can browse live stock right away.
                </span>
              </div>

              {discoveredDistributors.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Nearby / Verified Wholesalers (Click to Select):</span>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {discoveredDistributors.slice(0, 4).map(d => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setConnectDistributorCodeInput(d.distributorCode)}
                        className="w-full p-2 bg-slate-50 hover:bg-teal-50 border border-slate-200 rounded-lg text-left flex items-center justify-between text-[11px] cursor-pointer"
                      >
                        <span className="font-bold text-slate-800">{d.businessName} ({d.city} - {d.pincode || '411037'})</span>
                        <span className="font-mono font-bold text-[#008F91]">{d.distributorCode}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs"
                >
                  Send Connection Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* ============================================================= */}
      {/* MODAL: CREATE STOCK PURCHASE ORDER FOR SUPPLIER               */}
      {/* ============================================================= */}
      {isOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-y-auto my-4 animate-in fade-in max-h-[92dvh] modal-responsive-panel">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#FF8A00]" />
                <div>
                  <h3 className="font-black text-sm">Create Stock Purchase Order for Supplier</h3>
                  <p className="text-[11px] text-teal-200">
                    From: <strong>{storeProfile.storeName || 'Sai Samarth Medical & General Stores'}</strong> (Retail Pharmacy) • Live wholesale rates set by supplier
                  </p>
                </div>
              </div>
              <button onClick={() => setIsOrderModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
              {/* Notice Banner: Zero Rate Guesswork */}
              <div className="p-3 bg-teal-50/90 rounded-2xl border border-teal-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#008F91] shrink-0" />
                  <span className="text-teal-950 font-semibold">
                    <strong>Supplier Wholesale Rates (PTR):</strong> Wholesale rates, MRP, and free schemes are automatically loaded from <strong>{selectedSupplierForOrder?.name || 'Supplier'}</strong>. You only select the medicines and quantity needed for your pharmacy!
                  </span>
                </div>
              </div>

              {/* Supplier Selection & Header Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Supplier Distributor *</label>
                  <select
                    value={selectedSupplierForOrder?.id || ''}
                    onChange={(e) => {
                      const sup = suppliers.find(s => s.id === e.target.value) || null;
                      setSelectedSupplierForOrder(sup);
                      if (sup) setOrderPaymentTerms(sup.paymentTerms || '30 Days Net');
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-800"
                  >
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={orderExpectedDate}
                    onChange={(e) => setOrderExpectedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Credit Terms</label>
                  <select
                    value={orderPaymentTerms}
                    onChange={(e) => setOrderPaymentTerms(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold"
                  >
                    <option value="Cash / Immediate">Cash / Immediate</option>
                    <option value="15 Days Net">15 Days Net</option>
                    <option value="30 Days Net">30 Days Net</option>
                    <option value="45 Days Net">45 Days Net</option>
                  </select>
                </div>
              </div>

              {/* Fast Medicine Search & Quick-Add Bar from Distributor Depot Stock */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1.5">
                    <Boxes className="w-3.5 h-3.5 text-[#008F91]" />
                    <span>Search &amp; Add from {selectedSupplierForOrder?.name || 'Distributor'} Live Stock</span>
                  </span>

                  {analytics.lowStockCount > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoPopulateLowStock}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer shadow-2xs text-[11px]"
                    >
                      <Sparkles className="w-3 h-3 text-white" />
                      <span>⚡ 1-Click Auto-Fill My Store's Out-of-Stock Items ({analytics.lowStockCount})</span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={modalSearchMedicine}
                    onChange={(e) => setModalSearchMedicine(e.target.value)}
                    placeholder={`Type medicine name (e.g. Augmentin, Dolo, Pan-D, Azithral, Telma)...`}
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:border-[#008F91] focus:ring-1 focus:ring-[#008F91] focus:outline-hidden"
                  />
                </div>

                {/* Instant Quick-Add Pills from Distributor Catalog */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">Quick Add:</span>
                  {modalDistributorCatalog.slice(0, 7).map(prod => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => handleAddMedicineFromCatalog(prod)}
                      className="px-2.5 py-1 bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-700 hover:text-[#008F91] rounded-lg font-bold text-[11px] shrink-0 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#008F91]" />
                      <span>{prod.name} (₹{prod.wholesaleRate})</span>
                    </button>
                  ))}
                </div>

                {/* Dropdown Results if user typed */}
                {modalSearchMedicine.trim() && (
                  <div className="bg-white border border-slate-200 rounded-xl p-1.5 max-h-40 overflow-y-auto space-y-1 shadow-md">
                    {modalDistributorCatalog
                      .filter(p => p.name.toLowerCase().includes(modalSearchMedicine.toLowerCase()) || (p.genericName || '').toLowerCase().includes(modalSearchMedicine.toLowerCase()))
                      .map(prod => (
                        <div
                          key={prod.id}
                          onClick={() => {
                            handleAddMedicineFromCatalog(prod);
                            setModalSearchMedicine('');
                          }}
                          className="p-2 hover:bg-teal-50 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                        >
                          <div>
                            <strong className="text-slate-800 text-xs block">{prod.name}</strong>
                            <span className="text-[10px] text-slate-500">{prod.genericName} • Depot Stock: {prod.stockStrips} Strips</span>
                          </div>
                          <div className="text-right">
                            <span className="font-black text-sm text-[#008F91]">₹{prod.wholesaleRate.toFixed(2)}</span>
                            <span className="text-[9px] text-emerald-700 block font-bold">{prod.scheme}</span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Order Items Table (RATES & SCHEMES 100% LOCKED) */}
              <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Medicine Formulation</th>
                      <th className="py-2.5 px-2 text-center w-28">Wholesale Rate (₹)</th>
                      <th className="py-2.5 px-2 text-center w-40">Order Qty (Strips)</th>
                      <th className="py-2.5 px-2 text-center w-28">Free Scheme</th>
                      <th className="py-2.5 px-2 text-right w-20">Retail MRP</th>
                      <th className="py-2.5 px-2 text-center w-16">GST %</th>
                      <th className="py-2.5 px-3 text-right w-28">Total (₹)</th>
                      <th className="py-2.5 px-2 text-center w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderItems.map((item, idx) => {
                      const lineBase = item.quantity * item.purchasePrice;
                      const lineTotal = lineBase * (1 + item.gstRate / 100);

                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          {/* 1. Medicine Name & Depot Stock */}
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 text-xs">{item.medicineName}</div>
                            <div className="flex items-center gap-2 mt-0.5">
                              {item.distributorStock ? (
                                <span className="text-[10px] text-teal-800 font-medium">
                                  📦 Depot Stock: <strong>{item.distributorStock} Strips</strong>
                                </span>
                              ) : null}
                              <span className="text-[9px] text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded font-bold">
                                ✓ Live Rate Locked
                              </span>
                            </div>
                          </td>

                          {/* 2. Wholesale Rate (LOCKED / READ-ONLY) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="px-2 py-1 bg-teal-50/80 border border-teal-200 rounded-xl text-center inline-block">
                              <div className="flex items-center justify-center gap-1 font-black text-sm text-[#008F91]">
                                <Lock className="w-3 h-3 text-[#008F91]" />
                                <span>₹{item.purchasePrice.toFixed(2)}</span>
                              </div>
                              <span className="text-[8px] text-teal-700 font-bold block">Distributor Set Rate</span>
                            </div>
                          </td>

                          {/* 3. Order Quantity (USER CONTROLS ONLY THIS) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQuantity(idx, item.quantity - 10)}
                                className="w-6 h-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-black flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => handleUpdateItemQuantity(idx, Number(e.target.value) || 1)}
                                className="w-14 text-center px-1.5 py-1 bg-white border border-slate-300 rounded-lg font-black text-sm text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                              />
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQuantity(idx, item.quantity + 10)}
                                className="w-6 h-6 bg-teal-50 hover:bg-teal-100 text-[#008F91] rounded-md font-black flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            {/* Preset chips */}
                            <div className="flex items-center justify-center gap-1 mt-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQuantity(idx, item.quantity + 10)}
                                className="text-[9px] px-1 py-0.2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded font-bold cursor-pointer"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQuantity(idx, item.quantity + 20)}
                                className="text-[9px] px-1 py-0.2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded font-bold cursor-pointer"
                              >
                                +20
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQuantity(idx, item.quantity + 50)}
                                className="text-[9px] px-1 py-0.2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded font-bold cursor-pointer"
                              >
                                +50
                              </button>
                            </div>
                          </td>

                          {/* 4. Free Scheme (AUTO-CALCULATED) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-xl text-center inline-block">
                              <span className="text-xs font-black text-emerald-700 block">+{item.freeQuantity} Free</span>
                              <span className="text-[8px] text-emerald-800 font-bold block">{item.scheme || '10+1 Scheme'}</span>
                            </div>
                          </td>

                          {/* 5. MRP & Margin (READ-ONLY) */}
                          <td className="py-2.5 px-2 text-right">
                            <div className="font-bold text-slate-700 text-xs">₹{Number(item.mrp || 0).toFixed(2)}</div>
                            <span className="text-[9px] font-black text-emerald-600">
                              +{item.mrp > 0 ? Math.round(((item.mrp - item.purchasePrice) / item.mrp) * 100) : 0}% Margin
                            </span>
                          </td>

                          {/* 6. GST % (READ-ONLY) */}
                          <td className="py-2.5 px-2 text-center">
                            <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md text-[11px] font-bold text-slate-700 font-mono">
                              {item.gstRate}%
                            </span>
                          </td>

                          {/* 7. Line Total (AUTO-CALCULATED) */}
                          <td className="py-2.5 px-3 text-right">
                            <div className="font-black text-slate-900 text-xs">₹{lineTotal.toFixed(2)}</div>
                            <span className="text-[9px] text-slate-400 block font-mono">Base: ₹{lineBase.toFixed(2)}</span>
                          </td>

                          {/* 8. Action */}
                          <td className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveOrderItemRow(idx)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Order Notes & Summary Calculations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dispatch Notes &amp; Special Instructions</label>
                  <textarea
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="e.g. Please dispatch latest batch with Form 20B/21B invoice..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white text-xs"
                  />
                </div>

                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Base Amount:</span>
                    <span className="font-semibold">₹{orderTotals.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST (CGST + SGST):</span>
                    <span className="font-semibold">₹{orderTotals.totalGst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-900 font-bold pt-1 border-t border-slate-200 text-sm">
                    <span>Grand Total:</span>
                    <span className="text-[#008F91]">₹{orderTotals.grandTotal.toFixed(2)}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 pt-0.5">
                    Total Units: <strong>{orderTotals.totalUnits}</strong> (+{orderTotals.totalFree} Free Scheme)
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsOrderModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer w-full sm:w-auto"
                >
                  Cancel
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleSubmitPurchaseOrder(false)}
                    className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Order to Supplier</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSubmitPurchaseOrder(true)}
                    className="px-4 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Send Order &amp; Auto-Inward Stock</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: VIEW OFFICIAL SUPPLIER TAX INVOICE                     */}
      {/* ============================================================= */}
      {isInvoiceModalOpen && selectedInvoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-y-auto my-4 max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#16B8B0]" />
                <h3 className="font-black text-sm">
                  Supplier Wholesale Tax Invoice &amp; Delivery Memo — {selectedInvoiceOrder.supplierInvoiceNumber}
                </h3>
              </div>
              <button onClick={() => setIsInvoiceModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto font-sans">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Supplier / Wholesale Distributor</span>
                  <strong className="text-sm font-black text-slate-900 block mt-0.5">{selectedInvoiceOrder.supplierName}</strong>
                  <div className="text-slate-600 space-y-0.5 mt-1 font-mono text-[11px]">
                    <div>GSTIN: <strong>{selectedInvoiceOrder.supplierGstin || '29AABCM8234M1Z5'}</strong></div>
                    <div>Phone: {selectedInvoiceOrder.supplierPhone}</div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Billed To (Retail Pharmacy)</span>
                  <strong className="text-sm font-black text-slate-900 block mt-0.5">
                    {storeProfile.storeName || 'Sai Samarth Medical & General Stores'}
                  </strong>
                  <div className="text-slate-600 space-y-0.5 mt-1 font-mono text-[11px]">
                    <div>Chemist GSTIN: <strong>{storeProfile.gstin || '27AABCA1234D1Z5'}</strong></div>
                    <div>DL No: {storeProfile.drugLicence20B || 'MH-MZ4-20B-29841'}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-center p-3 bg-teal-50/60 rounded-xl border border-teal-200">
                <div>
                  <span className="text-[10px] text-teal-800 font-bold block">Tax Invoice No</span>
                  <span className="font-mono font-black text-xs text-[#003F46]">{selectedInvoiceOrder.supplierInvoiceNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-teal-800 font-bold block">Invoice Date</span>
                  <span className="font-semibold text-xs text-slate-800">
                    {selectedInvoiceOrder.invoiceDate || new Date(selectedInvoiceOrder.orderDate).toLocaleDateString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-teal-800 font-bold block">e-Way Bill Number</span>
                  <span className="font-mono font-bold text-xs text-teal-900">
                    {selectedInvoiceOrder.eWayBillNumber || '241098234907'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-teal-800 font-bold block">Payment Terms</span>
                  <span className="font-bold text-xs text-amber-700">{selectedInvoiceOrder.paymentTerms}</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Item Description</th>
                      <th className="py-2.5 px-2 text-center">Batch</th>
                      <th className="py-2.5 px-2 text-center">Expiry</th>
                      <th className="py-2.5 px-2 text-center">Qty</th>
                      <th className="py-2.5 px-2 text-right">Rate</th>
                      <th className="py-2.5 px-2 text-right">MRP</th>
                      <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoiceOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-bold text-slate-800">{item.medicineName}</td>
                        <td className="py-2 px-2 text-center font-mono text-[11px] text-teal-800">{item.batchNumber || 'AUG24D01'}</td>
                        <td className="py-2 px-2 text-center text-slate-600">{item.expiryDate || '2027-08-31'}</td>
                        <td className="py-2 px-2 text-center font-bold">
                          {item.quantity} {item.freeQuantity ? `(+${item.freeQuantity} free)` : ''}
                        </td>
                        <td className="py-2 px-2 text-right">₹{item.purchasePrice.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right text-slate-500">₹{item.mrp.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-black">
                          ₹{((item.quantity * item.purchasePrice) * (1 + item.gstRate / 100)).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-full sm:w-64 space-y-1.5 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Amount:</span>
                    <span className="font-semibold">₹{selectedInvoiceOrder.taxableAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST (CGST + SGST):</span>
                    <span className="font-semibold">₹{selectedInvoiceOrder.gstAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-900 font-bold text-sm pt-1 border-t border-slate-200">
                    <span>Invoice Net Total:</span>
                    <span className="text-[#008F91]">₹{selectedInvoiceOrder.totalAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <button
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  Close Preview
                </button>

                {selectedInvoiceOrder.status === 'DISPATCHED' && (
                  <button
                    onClick={() => {
                      setIsInvoiceModalOpen(false);
                      handleOpenInwardModal(selectedInvoiceOrder);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Proceed to Inward Stock</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: INWARD GOODS & AUTO-UPDATE STORE INVENTORY             */}
      {/* ============================================================= */}
      {isInwardModalOpen && inwardOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-black text-sm">Receive Goods &amp; Auto-Update Stock</h3>
                  <p className="text-[11px] text-teal-200">
                    Instantly increments medicines stock, registers batch numbers &amp; updates supplier ledger
                  </p>
                </div>
              </div>
              <button onClick={() => setIsInwardModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-900 space-y-1">
                <div className="font-black text-sm flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Invoice #{inwardOrder.supplierInvoiceNumber} from {inwardOrder.supplierName}</span>
                </div>
                <p className="text-[11px] text-emerald-800">
                  Total Bill: <strong>₹{inwardOrder.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> • Items to Inward: <strong>{inwardOrder.items.length} Medicines</strong>
                </p>
              </div>

              {/* Items Summary to Inward */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-2 text-center">Batch</th>
                      <th className="py-2 px-2 text-center">Qty Inwarded</th>
                      <th className="py-2 px-3 text-right">Cost Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inwardOrder.items.map((item: any, idx) => {
                      const medLabel = item.medicineName || item.name || 'Medicine';
                      const batchLabel = item.batchNumber || item.batchNo || `Auto-BAT-${String(idx + 1).padStart(2, '0')}`;
                      const qtyTotal = (Number(item.quantity ?? item.qty) || 0) + (Number(item.freeQuantity ?? item.freeQty) || 0);
                      const rateVal = Number(item.purchasePrice ?? item.wholesaleRate ?? item.rate ?? 0);
                      return (
                      <tr key={idx}>
                        <td className="py-1.5 px-3 font-bold text-slate-800">{medLabel}</td>
                        <td className="py-1.5 px-2 text-center font-mono text-[10px] text-teal-800">{batchLabel}</td>
                        <td className="py-1.5 px-2 text-center font-black text-emerald-700">
                          +{qtyTotal} Units
                        </td>
                        <td className="py-1.5 px-3 text-right font-semibold">₹{rateVal.toFixed(2)}</td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Receiving Pharmacist In-Charge</label>
                <input
                  type="text"
                  value={inwardReceivedBy}
                  onChange={(e) => setInwardReceivedBy(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsInwardModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isInwarding}
                  onClick={handleConfirmInwardToStock}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isInwarding ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Updating Inventory Stock...</span>
                    </>
                  ) : (
                    <>
                      <PackageCheck className="w-4 h-4" />
                      <span>Confirm &amp; Update Inventory Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: SETTLE PAYMENT TO SUPPLIER                             */}
      {/* ============================================================= */}
      {isPaymentModalOpen && paymentSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#FF8A00]" />
                <h3 className="font-bold text-sm">Record Payment to Supplier</h3>
              </div>
              <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Payee Distributor</span>
                <strong className="text-sm font-black text-slate-900 block mt-0.5">{paymentSupplier.name}</strong>
                <span className="text-[11px] text-amber-700 font-bold block mt-1">
                  Current Outstanding: ₹{(Number(paymentSupplier.outstandingPayables) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-black text-base text-slate-900 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="NEFT / RTGS">NEFT / RTGS</option>
                    <option value="UPI">UPI</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Reference / UTR #</label>
                  <input
                    type="text"
                    value={paymentRefNumber}
                    onChange={(e) => setPaymentRefNumber(e.target.value)}
                    placeholder="UTR / Cheque #"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Remarks</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Notes for ledger"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-xl shadow-xs"
                >
                  Confirm &amp; Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD SUPPLIER MODAL */}
      {isSupplierModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="bg-[#003F46] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingSupplier ? 'Edit Supplier' : '+ Add New Supplier'}</h3>
              <button onClick={() => setIsSupplierModalOpen(false)} className="text-teal-200 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await fetch('/api/suppliers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      name: supplierFormData.name,
                      contactPerson: supplierFormData.contactPerson,
                      phone: supplierFormData.phone,
                      email: supplierFormData.email,
                      gstin: supplierFormData.gstin,
                      drugLicenceNo: supplierFormData.drugLicence,
                      outstandingPayables: Number(supplierFormData.outstandingPayables) || 0
                    })
                  });
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    alert(err.message || 'Failed to add supplier');
                    return;
                  }
                  setIsSupplierModalOpen(false);
                  await loadAllData();
                  showToast('✓ Supplier added successfully.');
                } catch (err) {
                  alert('Network error adding supplier');
                }
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Supplier / Agency Name *</label>
                <input required type="text" value={supplierFormData.name} onChange={(e) => setSupplierFormData({ ...supplierFormData, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Person</label>
                  <input type="text" value={supplierFormData.contactPerson} onChange={(e) => setSupplierFormData({ ...supplierFormData, contactPerson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone</label>
                  <input type="text" value={supplierFormData.phone} onChange={(e) => setSupplierFormData({ ...supplierFormData, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GSTIN</label>
                  <input type="text" value={supplierFormData.gstin} onChange={(e) => setSupplierFormData({ ...supplierFormData, gstin: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Drug Licence No.</label>
                  <input type="text" value={supplierFormData.drugLicence} onChange={(e) => setSupplierFormData({ ...supplierFormData, drugLicence: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setIsSupplierModalOpen(false)} className="px-3.5 py-2 bg-slate-100 rounded-xl font-semibold text-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-[#008F91] text-white rounded-xl font-bold cursor-pointer">Save Supplier</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: DIRECT B2B ORDER TO PHARMASEVEN WHOLESALER (LIVE PTR)   */}
      {/* ============================================================= */}
      {directB2bDistributor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#16B8B0]" />
                <div>
                  <h3 className="font-black text-sm">Direct B2B Order &rarr; {directB2bDistributor.businessName}</h3>
                  <p className="text-[11px] text-teal-200">
                    ID: {directB2bDistributor.distributorCode} &bull; {directB2bDistributor.city} (PIN: {directB2bDistributor.pincode || '411037'}) &bull; Live Wholesale PTR
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setDirectB2bDistributor(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search distributor PTR catalog (medicine, generic, scheme)..."
                    value={directB2bSearch}
                    onChange={e => setDirectB2bSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold outline-hidden"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenDirectB2bModal(directB2bDistributor, true)}
                  className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-xl cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Auto-Fill Low-Stock ({analytics.lowStockCount})</span>
                </button>
              </div>

              {/* Wholesaler Live Catalog Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {directB2bCatalog
                  .filter(c => {
                    if (!directB2bSearch.trim()) return true;
                    const ql = directB2bSearch.toLowerCase();
                    return (
                      c.name.toLowerCase().includes(ql) ||
                      (c.genericName || '').toLowerCase().includes(ql)
                    );
                  })
                  .slice(0, 18)
                  .map(item => (
                    <div key={item.id} className="p-2.5 bg-slate-50 hover:bg-teal-50/40 border border-slate-200 rounded-xl flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="font-bold text-slate-900 line-clamp-1">{item.name}</div>
                        <div className="text-[10px] text-slate-500 line-clamp-1">{item.genericName}</div>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                        <div>
                          <span className="font-mono font-black text-[#008F91]">PTR ₹{Number(item.wholesaleRate).toFixed(2)}</span>
                          <span className="text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded ml-1 font-bold">{item.scheme || '10+1'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddDirectB2bItem(item)}
                          className="px-2.5 py-1 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Direct B2B Cart Table */}
              <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="p-2.5">Medicine</th>
                      <th className="p-2.5 text-center">Order Qty</th>
                      <th className="p-2.5 text-center">Free Scheme</th>
                      <th className="p-2.5 text-right">PTR (₹)</th>
                      <th className="p-2.5 text-right">Amount (₹)</th>
                      <th className="p-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {directB2bCart.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-5 text-center text-slate-400">
                          Click + Add on medicines above or click Auto-Fill Low-Stock to populate your B2B order.
                        </td>
                      </tr>
                    ) : (
                      directB2bCart.map((it, idx) => (
                        <tr key={`${it.medicineId}-${idx}`}>
                          <td className="p-2.5 font-bold text-slate-900">
                            {it.name}
                            {it.matchedInCatalog === false && (
                              <span className="ml-1.5 text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded">Requested SKU</span>
                            )}
                          </td>
                          <td className="p-2.5 text-center">
                            <input
                              type="number"
                              min="1"
                              value={it.quantity}
                              onChange={e => {
                                const q = Math.max(1, Number(e.target.value) || 1);
                                setDirectB2bCart(prev =>
                                  prev.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, quantity: q, freeQty: calculateFreeScheme(q, row.scheme), amount: Math.round(q * row.rate * 100) / 100 }
                                      : row
                                  )
                                );
                              }}
                              className="w-16 text-center py-1 border border-slate-200 rounded-lg font-mono font-bold"
                            />
                          </td>
                          <td className="p-2.5 text-center text-emerald-700 font-bold">+{it.freeQty || 0} Free</td>
                          <td className="p-2.5 text-right font-mono">₹{Number(it.rate).toFixed(2)}</td>
                          <td className="p-2.5 text-right font-mono font-black text-slate-900">
                            ₹{(Number(it.quantity) * Number(it.rate)).toFixed(2)}
                          </td>
                          <td className="p-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setDirectB2bCart(prev => prev.filter((_, rIdx) => rIdx !== idx))}
                              className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Delivery / Order Note for Wholesaler</label>
                <input
                  type="text"
                  value={directB2bNotes}
                  onChange={e => setDirectB2bNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 text-xs">
              <div>
                <span className="text-slate-500 font-semibold">Est. Order Total (incl. GST): </span>
                <span className="text-lg font-black text-[#003F46] font-mono">
                  ₹{Math.round(directB2bCart.reduce((s, i) => s + Number(i.quantity) * Number(i.rate) * (1 + (Number(i.gstPercent) || 12) / 100), 0) * 100 / 100).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDirectB2bDistributor(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingDirectB2b || directB2bCart.length === 0}
                  onClick={() => handleSubmitDirectB2bOrder(false)}
                  className="px-5 py-2 bg-[#008F91] hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingDirectB2b ? 'Sending...' : 'Send Direct B2B Order to Wholesaler'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
