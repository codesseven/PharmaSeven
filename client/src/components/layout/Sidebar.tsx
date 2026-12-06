// PHARMA SEVEN - Enterprise Sidebar Navigation
// A Product by CODESSEVEN | Theme: #003F46 Dark Teal Sidebar

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  ReceiptText,
  ShoppingBag,
  Truck,
  Boxes,
  Pill,
  ClockAlert,
  Users,
  Building2,
  FileSpreadsheet,
  BarChart3,
  ShieldCheck,
  RefreshCw,
  Settings,
  Sparkles,
  ChevronRight,
  X,
  KeyRound,
  Stethoscope
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSync } from '../../context/SyncContext';
import { useSystemAlerts } from '../../context/AlertContext';
import { getTabShortcutLabels, useDesktopShortcutMap } from '../../utils/desktopShortcuts';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  collapsed,
  setCollapsed,
  mobileOpen = false,
  setMobileOpen
}) => {
  const { activeRole, hasPermission } = useAuth();
  const { pendingRecords, isOnline, isDesktopElectron, requiresRecoveryLock } = useSync();
  const { lowStockCount, expiredCount, nearExpiryCount } = useSystemAlerts();
  const shortcutMap = useDesktopShortcutMap();
  const tabShortcutLabels = getTabShortcutLabels(shortcutMap);

  const [businessType, setBusinessType] = useState<string>(() => {
    return localStorage.getItem('tenant_business_type') || sessionStorage.getItem('tenant_business_type') || 'RETAIL_PHARMACY';
  });

  React.useEffect(() => {
    const handleUpdate = () => {
      setBusinessType(localStorage.getItem('tenant_business_type') || sessionStorage.getItem('tenant_business_type') || 'RETAIL_PHARMACY');
    };
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('tenant_business_type_changed', handleUpdate);
    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('tenant_business_type_changed', handleUpdate);
    };
  }, []);

  const expiryAlertsCount = expiredCount + nearExpiryCount;
  const [activeAccountSection, setActiveAccountSection] = useState<string>('dashboard');

  React.useEffect(() => {
    const onAccSync = (e: Event) => {
      const ce = e as CustomEvent<string>;
      if (ce.detail) setActiveAccountSection(ce.detail);
    };
    window.addEventListener('accounts-active-section-sync', onAccSync);
    return () => window.removeEventListener('accounts-active-section-sync', onAccSync);
  }, []);

  const ACCOUNTS_SUBMENU = [
    { id: 'dashboard', label: '1. Dashboard' },
    { id: 'accounting', label: '2. Accounting' },
    { id: 'coa', label: '3. Chart of Accounts' },
    { id: 'vouchers', label: '4. Vouchers' },
    { id: 'ledgers', label: '5. Ledgers' },
    { id: 'banking', label: '6. Banking' },
    { id: 'expenses', label: '7. Expenses' },
    { id: 'gst-management', label: '8. GST Management' },
    { id: 'gst-reconciliation', label: '9. GST Reconciliation' },
    { id: 'gst-returns', label: '10. GST Returns' },
    { id: 'financial-reports', label: '11. Financial Reports' },
    { id: 'audit-trail', label: '12. Audit Trail' },
    { id: 'settings', label: '13. Settings' }
  ];

  const isMainOwner = activeRole === 'Owner' || activeRole === 'Super Admin';
  const settingsLabel = isMainOwner ? 'Settings' : 'Printer & Desk Settings';

  const distributorNavItems = [
    { id: 'dashboard', label: 'Wholesale Overview', icon: LayoutDashboard, permission: 'dashboard', badge: 'Live ERP' },
    { id: 'wholesale_pos', label: 'Wholesale POS Counter', icon: ReceiptText, permission: 'pos', badge: 'Fast Bill' },
    { id: 'b2b_orders', label: 'B2B Wholesale Orders', icon: Boxes, permission: 'dashboard', badge: 'Orders' },
    { id: 'sales', label: 'Sales & Returns', icon: ShoppingBag, permission: 'sales', badge: 'Returns' },
    { id: 'purchase', label: 'Manufacturing Inwards', icon: Truck, permission: 'purchases', badge: null },
    { id: 'inventory', label: 'Warehouse Stock', icon: Boxes, permission: 'inventory', badge: lowStockCount > 0 ? `${lowStockCount} Low` : null },
    { id: 'medicines', label: 'Medicine Master', icon: Pill, permission: 'medicines', badge: 'Stickers' },
    { id: 'batches', label: 'Batch & Expiry', icon: ClockAlert, permission: 'batches', badge: expiryAlertsCount > 0 ? `${expiryAlertsCount} Alert` : null },
    { id: 'retailers', label: 'Retail Chemist Network', icon: Users, permission: 'dashboard', badge: 'Verified KYC' },
    { id: 'catalog', label: 'Wholesale Catalog & PTR', icon: Pill, permission: 'dashboard', badge: 'Schemes' },
    { id: 'suppliers', label: 'Suppliers & Depots', icon: Building2, permission: 'suppliers', badge: null },
    { id: 'warehouses', label: 'Depots & Multi-Warehouse', icon: Building2, permission: 'dashboard', badge: 'WH-01/02' },
    { id: 'accounts', label: 'Accounts & B2B GST', icon: FileSpreadsheet, permission: 'accounts', badge: 'GSTR-1' },
    { id: 'reports', label: 'Reports & Compliance', icon: BarChart3, permission: 'reports', badge: '10 Suites' },
    { id: 'compliance', label: 'Pharmacy Compliance', icon: ShieldCheck, permission: 'compliance', badge: '20B/21B' },
    { id: 'sync', label: 'Sync Center', icon: RefreshCw, permission: 'sync', badge: pendingRecords.length > 0 ? `${pendingRecords.length}` : null },
    { id: 'admin', label: 'Admin Control Center', icon: Building2, permission: 'admin', badge: 'Staff & Security' },
    { id: 'settings', label: isMainOwner ? 'Distributor Profile' : 'Printer & Desk Settings', icon: Settings, permission: 'settings', badge: isMainOwner ? '20B/21B' : 'Local' },
    { id: 'subscription', label: 'Subscription & License', icon: KeyRound, permission: 'subscription', badge: 'Cloud Plan' },
  ];

  const hospitalNavItems = [
    { id: 'dashboard', label: 'Hospital Overview', icon: LayoutDashboard, permission: 'dashboard', badge: 'IPD/OPD' },
    { id: 'pos', label: 'OPD Dispensary POS', icon: ReceiptText, permission: 'pos', badge: 'Dispensary' },
    { id: 'sales', label: 'Inpatient (IPD) Bills', icon: ShoppingBag, permission: 'sales', badge: null },
    { id: 'medicines', label: 'Hospital Formulary', icon: Pill, permission: 'medicines', badge: null },
    { id: 'inventory', label: 'Ward & Crash Cart Stock', icon: Boxes, permission: 'inventory', badge: lowStockCount > 0 ? `${lowStockCount} Low` : null },
    { id: 'batches', label: 'Emergency Stock Expiry', icon: ClockAlert, permission: 'batches', badge: expiryAlertsCount > 0 ? `${expiryAlertsCount} Alert` : null },
    { id: 'purchase', label: 'Central Depot Inward', icon: Truck, permission: 'purchases', badge: null },
    { id: 'customers', label: 'Patient Master Directory', icon: Users, permission: 'customers', badge: null },
    { id: 'accounts', label: 'Hospital Billing & GST', icon: FileSpreadsheet, permission: 'accounts', badge: 'GSTR-1' },
    { id: 'reports', label: 'NABH Audit & Consumption', icon: BarChart3, permission: 'reports', badge: null },
    { id: 'settings', label: isMainOwner ? 'Hospital Facility Setup' : 'Printer & Desk Settings', icon: Settings, permission: 'settings', badge: null },
    { id: 'subscription', label: 'Subscription & License', icon: KeyRound, permission: 'subscription', badge: 'Cloud Plan' },
  ];

  const doctorNavItems = [
    { id: 'dashboard', label: 'Clinical Overview', icon: Stethoscope, permission: 'dashboard', badge: 'Doctor' },
    { id: 'new_rx', label: 'Digital Rx Pad', icon: ReceiptText, permission: 'dashboard', badge: 'Generate' },
    { id: 'patients', label: 'Patient Directory', icon: Users, permission: 'dashboard', badge: 'Allergies' },
    { id: 'prescriptions', label: 'Prescription Records', icon: FileSpreadsheet, permission: 'dashboard', badge: null },
    { id: 'pharmacies', label: 'Pharmacy Network', icon: Building2, permission: 'dashboard', badge: 'Connected' },
    { id: 'accounts', label: 'Accounts & GST', icon: FileSpreadsheet, permission: 'accounts', badge: 'GST' },
    { id: 'reports', label: 'Practice Analytics', icon: BarChart3, permission: 'dashboard', badge: null },
    { id: 'settings', label: isMainOwner ? 'Council Registration' : 'Printer & Desk Settings', icon: Settings, permission: 'settings', badge: isMainOwner ? 'NMC' : null },
    { id: 'subscription', label: 'Subscription & License', icon: KeyRound, permission: 'subscription', badge: 'Cloud Plan' },
  ];

  const stockistNavItems = [
    { id: 'dashboard', label: 'Depot Command Center', icon: LayoutDashboard, permission: 'dashboard', badge: 'Super Stockist' },
    { id: 'b2b_orders', label: 'Primary Dispatch', icon: Boxes, permission: 'dashboard', badge: 'C&F' },
    { id: 'retailers', label: 'Distributor Network', icon: Users, permission: 'dashboard', badge: 'Depot KYC' },
    { id: 'catalog', label: 'Company Schemes & PTR', icon: ReceiptText, permission: 'dashboard', badge: 'Schemes' },
    { id: 'warehouses', label: 'Depot Storage Racks', icon: Building2, permission: 'dashboard', badge: 'Depot 01' },
    { id: 'purchase', label: 'Pharma Company Inwards', icon: Truck, permission: 'purchases', badge: null },
    { id: 'inventory', label: 'Depot Inventory Ledger', icon: Boxes, permission: 'inventory', badge: lowStockCount > 0 ? `${lowStockCount} Low` : null },
    { id: 'accounts', label: 'Company Claims & GST', icon: FileSpreadsheet, permission: 'accounts', badge: 'GSTR-1' },
    { id: 'reports', label: 'Secondary Sales Analytics', icon: BarChart3, permission: 'reports', badge: null },
    { id: 'settings', label: isMainOwner ? 'Stockist Profile' : 'Printer & Desk Settings', icon: Settings, permission: 'settings', badge: null },
    { id: 'subscription', label: 'Subscription & License', icon: KeyRound, permission: 'subscription', badge: 'Cloud Plan' },
  ];

  const retailNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard', badge: null },
    { id: 'pos', label: 'POS Billing', icon: ReceiptText, permission: 'pos', badge: 'Fast POS' },
    { id: 'sales', label: 'Sales Management', icon: ShoppingBag, permission: 'sales', badge: null },
    { id: 'purchase', label: 'Purchase Entry', icon: Truck, permission: 'purchases', badge: null },
    { id: 'inventory', label: 'Inventory & Stock', icon: Boxes, permission: 'inventory', badge: lowStockCount > 0 ? `${lowStockCount} Low` : null },
    { id: 'medicines', label: 'Medicine Master', icon: Pill, permission: 'medicines', badge: null },
    { id: 'batches', label: 'Batch & Expiry', icon: ClockAlert, permission: 'batches', badge: expiryAlertsCount > 0 ? `${expiryAlertsCount} Alert` : null },
    { id: 'customers', label: 'Customers', icon: Users, permission: 'customers', badge: null },
    { id: 'suppliers', label: 'Suppliers', icon: Building2, permission: 'suppliers', badge: null },
    { id: 'accounts', label: 'Accounts & GST', icon: FileSpreadsheet, permission: 'accounts', badge: 'GSTR-1' },
    { id: 'reports', label: 'Reports & Compliance', icon: BarChart3, permission: 'reports', badge: '10 Suites' },
    { id: 'compliance', label: 'Pharmacy Compliance', icon: ShieldCheck, permission: 'compliance', badge: 'Sch H1' },
    { id: 'sync', label: 'Sync Center', icon: RefreshCw, permission: 'sync', badge: pendingRecords.length > 0 ? `${pendingRecords.length}` : null },
    { id: 'admin', label: 'Admin Control Center', icon: Building2, permission: 'admin', badge: 'Staff & Security' },
    { id: 'settings', label: settingsLabel, icon: Settings, permission: 'settings', badge: null },
    { id: 'subscription', label: 'Subscription & License', icon: KeyRound, permission: 'subscription', badge: 'Cloud Plan' },
  ];

  let navItems = retailNavItems;
  if (businessType === 'WHOLESALE_DISTRIBUTOR') {
    navItems = distributorNavItems;
  } else if (businessType === 'HOSPITAL_PHARMACY') {
    navItems = hospitalNavItems;
  } else if (businessType === 'DOCTOR') {
    navItems = doctorNavItems;
  } else if (businessType === 'SUPER_STOCKIST') {
    navItems = stockistNavItems;
  }
  const isDesktopOfflineLocked = isDesktopElectron && !isOnline;
  let visibleItems = navItems.filter(item => hasPermission(item.permission));
  if (isDesktopOfflineLocked) {
    const offlinePosId = businessType === 'WHOLESALE_DISTRIBUTOR' ? 'wholesale_pos' : 'pos';
    visibleItems = visibleItems.filter(item => item.id === offlinePosId || item.id === 'pos' || item.id === 'sync');
    if (!visibleItems.some(i => i.id === offlinePosId || i.id === 'pos')) {
      visibleItems.unshift({ id: offlinePosId, label: 'Emergency Offline POS', icon: ReceiptText, permission: 'pos', badge: '24h Max' });
    }
    if (!visibleItems.some(i => i.id === 'sync')) {
      visibleItems.push({ id: 'sync', label: 'Offline Bills & Sync', icon: RefreshCw, permission: 'sync', badge: `${pendingRecords.length}` });
    }
  } else if (requiresRecoveryLock) {
    visibleItems = visibleItems.filter(item => item.id === 'sync');
  }

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen?.(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden animate-in fade-in duration-200 cursor-pointer"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-[100dvh] bg-[#003F46] text-white flex flex-col z-50 transition-transform duration-300 border-r border-[#002B30] ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } ${
          mobileOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 lg:h-20 flex items-center justify-between px-4 border-b border-[#00515A] bg-[#003338] relative shrink-0">
          <div
            className="flex items-center gap-3 overflow-hidden cursor-pointer flex-1"
            onClick={() => {
              setCurrentTab('dashboard');
              setMobileOpen?.(false);
            }}
          >
            {collapsed ? (
              <div
                className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-white/10 p-1.5 flex items-center justify-center shrink-0 border border-teal-400/30 overflow-hidden shadow-inner mx-auto hover:bg-white/15 transition-colors"
                title="PharmaSeven - A Product by CODESSEVEN"
              >
                <img
                  src="/pharmaseven-icon.png"
                  alt="PharmaSeven Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-0.5 overflow-hidden py-1">
                <img
                  src="/pharmaseven-logo-white-transparent.png"
                  alt="PharmaSeven Logo"
                  className="h-8 lg:h-9 w-auto max-w-[180px] lg:max-w-[200px] object-contain object-left filter drop-shadow-sm"
                />
                <span className="text-[10px] text-teal-200/75 font-medium tracking-wide pl-0.5">
                  A Product by CODESSEVEN
                </span>
              </div>
            )}
          </div>

          {/* Close button for mobile drawer */}
          <button
            onClick={() => setMobileOpen?.(false)}
            className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-white/10 lg:hidden cursor-pointer shrink-0 ml-2"
            title="Close Menu"
            aria-label="Close Navigation Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

      {/* Tagline Banner */}
      {!collapsed && (
        <>
          <div className="px-4 py-2 bg-[#002D32] border-b border-[#00515A]/60 flex items-center justify-between">
            <div className="flex items-center gap-1 text-[11px] text-teal-300 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-[#16B8B0]" />
              <span>Smart Pharmacy. Smarter Business.</span>
            </div>
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} title={isOnline ? 'Cloud Connected' : 'Offline Mode Active'} />
          </div>

          <div className="px-4 py-1.5 bg-[#002529] border-b border-[#00515A]/40 flex items-center justify-between text-[10px]">
            <span className="text-teal-200 font-bold uppercase tracking-wider">
              {businessType === 'RETAIL_PHARMACY' && '🏪 RETAIL PHARMACY'}
              {businessType === 'WHOLESALE_DISTRIBUTOR' && '🚚 DISTRIBUTOR / B2B'}
              {businessType === 'HOSPITAL_PHARMACY' && '🏥 HOSPITAL MULTI-WARD'}
              {businessType === 'GENERIC_PHARMACY' && '💊 GENERIC MEDICINE HUB'}
              {businessType === 'SUPER_STOCKIST' && '🏢 SUPER STOCKIST DEPOT'}
              {businessType === 'MANUFACTURING' && '🏭 PHARMA FORMULATION'}
              {businessType === 'SURGICAL_STORE' && '🩺 SURGICAL & IMPLANTS'}
              {businessType === 'DOCTOR' && '🩺 CLINICAL DOCTOR PORTAL'}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </div>
        </>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1 scrollbar-thin">
        {visibleItems.map(item => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <React.Fragment key={item.id}>
            <button
              onClick={() => {
                setCurrentTab(item.id);
                setMobileOpen?.(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative ${
                isActive
                  ? 'bg-[#008F91] text-white shadow-md font-semibold'
                  : 'text-teal-100/80 hover:bg-[#004D55] hover:text-white'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-teal-300 group-hover:text-white'}`} />
              
              {!collapsed && (
                <div className="flex-1 flex items-center justify-between truncate gap-1">
                  <span className="truncate">{item.label}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {isDesktopElectron && tabShortcutLabels[item.id] && (
                      <kbd className="text-[9px] px-1 py-0.2 rounded bg-[#00292D] text-teal-200/90 border border-teal-500/30 font-mono font-bold">
                        {tabShortcutLabels[item.id]}
                      </kbd>
                    )}
                    {item.badge && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                          item.badge.includes('Alert') || item.badge.includes('Low')
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                            : isActive
                            ? 'bg-teal-900/60 text-teal-100 border border-teal-400/40'
                            : 'bg-[#005D66] text-teal-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {isActive && !collapsed && (
                <ChevronRight className={`w-4 h-4 text-white/80 shrink-0 ${item.id === 'accounts' ? 'rotate-90' : ''}`} />
              )}
            </button>

            {item.id === 'accounts' && isActive && !collapsed && (
              <div className="ml-4 pl-3 border-l border-teal-500/30 space-y-0.5 py-1">
                {ACCOUNTS_SUBMENU.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => {
                      setActiveAccountSection(sub.id);
                      setCurrentTab('accounts');
                      window.dispatchEvent(new CustomEvent('accounts-section-change', { detail: sub.id }));
                      setMobileOpen?.(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      activeAccountSection === sub.id
                        ? 'bg-teal-900/70 text-white font-bold'
                        : 'text-teal-200/80 hover:text-white hover:bg-[#004D55]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Sidebar Footer with Role Info */}
      <div className="p-3 border-t border-[#00515A] bg-[#003136]">
        {!collapsed ? (
          <div className="flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">CODESSEVEN ERP</p>
              <div className="flex items-center gap-1.5">
                <p className="text-[10px] text-teal-300/80">Role: <span className="text-[#16B8B0] font-medium">{activeRole}</span></p>
                {isDesktopElectron && (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('open-desktop-shortcuts'))}
                    className="text-[9px] px-1.5 py-0.2 rounded bg-[#004A52] hover:bg-[#006670] text-amber-300 border border-teal-500/40 font-mono font-bold cursor-pointer"
                    title={`View / Edit Desktop (.exe) Keyboard Shortcuts (${shortcutMap.global_help || 'F1'})`}
                  >
                    {shortcutMap.global_help || 'F1'} Keys
                  </button>
                )}
              </div>
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-md hover:bg-[#004A52] text-teal-300 hover:text-white text-xs"
              title="Collapse Sidebar"
            >
              ◀
            </button>
          </div>
        ) : (
          <button
            onClick={() => setCollapsed(false)}
            className="w-full py-1 text-center text-teal-300 hover:text-white text-xs font-bold"
            title="Expand Sidebar"
          >
            ▶
          </button>
        )}
      </div>
    </aside>
    </>
  );
};
