// PHARMA SEVEN - Complete Pharmacy ERP Software
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { useState, useEffect, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BranchProvider } from './context/BranchContext';
import { SyncProvider, useSync } from './context/SyncContext';
import { LicenseProvider, useLicense } from './context/LicenseContext';
import { AlertProvider } from './context/AlertContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ThermalReceiptModal } from './components/modals/ThermalReceiptModal';
import { StandardInvoiceModal } from './components/modals/StandardInvoiceModal';
import { LicenseActivationModal } from './components/modals/LicenseActivationModal';
import { TrialExpiredModal } from './components/modals/TrialExpiredModal';
import { TrialApplicationModal } from './components/modals/TrialApplicationModal';
import { CommandPalette } from './components/common/CommandPalette';
import { GlobalDialogHost } from './components/common/GlobalDialogHost';
import { AiSupportWidget } from './components/common/AiSupportWidget';
import { DesktopShortcutsModal } from './components/modals/DesktopShortcutsModal';
import { DESKTOP_SHORTCUT_DEFINITIONS, matchesShortcut, useDesktopShortcutMap } from './utils/desktopShortcuts';
import { useRealtimeRefresh } from './utils/realtimeClient';
import type { Invoice } from './types';
import { AlertTriangle, KeyRound, ShieldAlert, WifiOff, RefreshCw, Clock, Lock, Download, Sparkles, X } from 'lucide-react';

// Lazy-loaded Portals & Pages for optimal mobile/low-end device performance
const SuperAdminPortal = React.lazy(() => import('./components/superadmin/SuperAdminPortal').then(m => ({ default: m.SuperAdminPortal })));
const SubAdminPortal = React.lazy(() => import('./components/superadmin/SubAdminPortal').then(m => ({ default: m.SubAdminPortal })));
const DashboardPage = React.lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const POSBillingPage = React.lazy(() => import('./pages/POSBillingPage').then(m => ({ default: m.POSBillingPage })));
const SalesPage = React.lazy(() => import('./pages/SalesPage').then(m => ({ default: m.SalesPage })));
const PurchasePage = React.lazy(() => import('./pages/PurchasePage').then(m => ({ default: m.PurchasePage })));
const InventoryPage = React.lazy(() => import('./pages/InventoryPage').then(m => ({ default: m.InventoryPage })));
const MedicineMasterPage = React.lazy(() => import('./pages/MedicineMasterPage').then(m => ({ default: m.MedicineMasterPage })));
const BatchExpiryPage = React.lazy(() => import('./pages/BatchExpiryPage').then(m => ({ default: m.BatchExpiryPage })));
const CustomersPage = React.lazy(() => import('./pages/CustomersPage').then(m => ({ default: m.CustomersPage })));
const SuppliersPage = React.lazy(() => import('./pages/SuppliersPage').then(m => ({ default: m.SuppliersPage })));
const AccountsGstPage = React.lazy(() => import('./pages/AccountsGstPage').then(m => ({ default: m.AccountsGstPage })));
const ReportsAnalyticsPage = React.lazy(() => import('./pages/ReportsAnalyticsPage').then(m => ({ default: m.ReportsAnalyticsPage })));
const CompliancePage = React.lazy(() => import('./pages/CompliancePage').then(m => ({ default: m.CompliancePage })));
const SyncCenterPage = React.lazy(() => import('./pages/SyncCenterPage').then(m => ({ default: m.SyncCenterPage })));
const AdminManagementPage = React.lazy(() => import('./pages/AdminManagementPage').then(m => ({ default: m.AdminManagementPage })));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const AuthLoginPage = React.lazy(() => import('./pages/AuthLoginPage').then(m => ({ default: m.AuthLoginPage })));
const PublicShowcasePage = React.lazy(() => import('./pages/PublicShowcasePage').then(m => ({ default: m.PublicShowcasePage })));
const SubscriptionLicenseCenter = React.lazy(() => import('./pages/SubscriptionLicenseCenter').then(m => ({ default: m.SubscriptionLicenseCenter })));
const PublicLicenseVerificationPage = React.lazy(() => import('./pages/PublicLicenseVerificationPage').then(m => ({ default: m.PublicLicenseVerificationPage })));
const DistributorDashboard = React.lazy(() => import('./components/business-dashboards/DistributorDashboard').then(m => ({ default: m.DistributorDashboard })));
const DoctorPortal = React.lazy(() => import('./components/business-dashboards/DoctorPortal').then(m => ({ default: m.DoctorPortal })));
const AiAssistantPage = React.lazy(() => import('./pages/AiAssistantPage'));

const PageLoadingSkeleton: React.FC = () => (
  <div className="p-4 sm:p-6 space-y-4 animate-pulse w-full max-w-[1600px] mx-auto">
    <div className="h-16 rounded-2xl bg-white border border-slate-200/80" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
      <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
      <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
      <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
    </div>
  </div>
);

const MainApp: React.FC = () => {
  const { isAuthenticated, user, tenantId, activeRole, hasPermission } = useAuth();
  const {
    isOnline,
    isDesktopElectron,
    isMobileClient,
    requiresCloudLockScreen,
    requiresRecoveryLock,
    graceTimeRemainingFormatted,
    isGraceExpired,
    warningLevel,
    clockTamperDetected,
    snapshotTimeUtc,
    pendingRecords,
    failedRecords,
    triggerManualSync
  } = useSync();
  const {
    license,
    licenseStatus,
    daysRemaining,
    isGracePeriod,
    graceDaysRemaining,
    isUpgradeModalOpen,
    setIsUpgradeModalOpen,
    canOperateBilling
  } = useLicense();

  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);
  const shortcutMap = useDesktopShortcutMap();

  const [isTrialExpiredModalOpen, setIsTrialExpiredModalOpen] = useState<boolean>(false);
  const [desktopUpdateNotice, setDesktopUpdateNotice] = useState<any>(null);
  const [isInstallingDesktopUpdate, setIsInstallingDesktopUpdate] = useState<boolean>(false);
  const [desktopUpdateProgress, setDesktopUpdateProgress] = useState<{
    phase: string;
    percent: number;
    downloadedBytes: number;
    totalBytes: number;
    message: string;
  } | null>(null);
  const [desktopUpdateError, setDesktopUpdateError] = useState<string | null>(null);
  const [desktopRestartingOverlay, setDesktopRestartingOverlay] = useState<boolean>(false);

  useEffect(() => {
    const desktopApi = (window as any).pharmaDesktop;
    if (!desktopApi?.isElectron) return;
    let unsubAvailable: (() => void) | undefined;
    let unsubProgress: (() => void) | undefined;
    let unsubState: (() => void) | undefined;
    if (typeof desktopApi.onUpdateAvailable === 'function') {
      unsubAvailable = desktopApi.onUpdateAvailable((info: any) => {
        // Show modal popup strictly for mandatory native EXE binary upgrades; normal updates use the sleek Header "Restart to Update ->" pill!
        if (info?.updateAvailable && info?.updateMode === 'EXE_INSTALLER' && info?.mandatory) {
          setDesktopUpdateError(null);
          setDesktopUpdateNotice(info);
        }
      });
    }
    if (typeof desktopApi.onUpdateProgress === 'function') {
      unsubProgress = desktopApi.onUpdateProgress((prog: any) => {
        if (prog) setDesktopUpdateProgress(prog);
      });
    }
    if (typeof desktopApi.onUpdateState === 'function') {
      unsubState = desktopApi.onUpdateState((st: any) => {
        if (st?.status === 'restarting') {
          setDesktopRestartingOverlay(true);
        }
      });
    }
    if (typeof desktopApi.checkUpdates === 'function') {
      desktopApi.checkUpdates().then((info: any) => {
        if (info?.updateAvailable && info?.updateMode === 'EXE_INSTALLER' && info?.mandatory) {
          setDesktopUpdateError(null);
          setDesktopUpdateNotice(info);
        }
      }).catch(() => {});
    }
    return () => {
      if (unsubAvailable) unsubAvailable();
      if (unsubProgress) unsubProgress();
      if (unsubState) unsubState();
    };
  }, []);

  // Dedicated Route Detection: Isolates Super Admin, Sub Admin, Public Showcase/Plans, License Verification, and Store ERP
  const [routePath, setRoutePath] = useState<string>(() => {
    if (window.location.pathname.startsWith('/super-admin') || window.location.hash.startsWith('#/super-admin')) {
      return 'super-admin';
    }
    if (window.location.pathname.startsWith('/sub-admin') || window.location.hash.startsWith('#/sub-admin')) {
      return 'sub-admin';
    }
    if (window.location.pathname.startsWith('/verify-license') || window.location.hash.startsWith('#/verify-license')) {
      return 'verify-license';
    }
    if (
      window.location.pathname.startsWith('/plans') ||
      window.location.hash.startsWith('#/plans') ||
      window.location.pathname.startsWith('/pricing') ||
      window.location.hash.startsWith('#/pricing') ||
      window.location.pathname.startsWith('/features') ||
      window.location.hash.startsWith('#/features')
    ) {
      return 'plans';
    }
    if (window.location.pathname.startsWith('/login') || window.location.hash.startsWith('#/login')) {
      return 'login';
    }
    return 'pharmacy';
  });

  useEffect(() => {
    const handleRouteChange = () => {
      const isSA = window.location.pathname.startsWith('/super-admin') || window.location.hash.startsWith('#/super-admin');
      const isSub = window.location.pathname.startsWith('/sub-admin') || window.location.hash.startsWith('#/sub-admin');
      const isVerify = window.location.pathname.startsWith('/verify-license') || window.location.hash.startsWith('#/verify-license');
      const isPlans =
        window.location.pathname.startsWith('/plans') ||
        window.location.hash.startsWith('#/plans') ||
        window.location.pathname.startsWith('/pricing') ||
        window.location.hash.startsWith('#/pricing') ||
        window.location.pathname.startsWith('/features') ||
        window.location.hash.startsWith('#/features');
      const isLogin = window.location.pathname.startsWith('/login') || window.location.hash.startsWith('#/login');
      if (isSA) setRoutePath('super-admin');
      else if (isSub) setRoutePath('sub-admin');
      else if (isVerify) setRoutePath('verify-license');
      else if (isPlans) setRoutePath('plans');
      else if (isLogin) setRoutePath('login');
      else setRoutePath('pharmacy');
    };
    window.addEventListener('hashchange', handleRouteChange);
    window.addEventListener('popstate', handleRouteChange);
    return () => {
      window.removeEventListener('hashchange', handleRouteChange);
      window.removeEventListener('popstate', handleRouteChange);
    };
  }, []);

  // Global fetch interceptor to catch Server-Side 403 SUBSCRIPTION_EXPIRED_READ_ONLY
  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const res = await originalFetch(...args);
      if (res.status === 403) {
        try {
          const clone = res.clone();
          const data = await clone.json();
          if (data?.error === 'SUBSCRIPTION_EXPIRED_READ_ONLY') {
            setIsTrialExpiredModalOpen(true);
          }
        } catch {}
      }
      return res;
    };
    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  // Global Invoices Store initialized with live backend data
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // Load real store invoices from server whenever tenant changes
  const refreshGlobalInvoices = () => {
    fetch('/api/invoices')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) {
          setInvoices(data);
        }
      })
      .catch(() => setInvoices([]));
  };

  useEffect(() => {
    refreshGlobalInvoices();
  }, [tenantId]);

  useRealtimeRefresh(['invoices', 'pos', 'sales', 'accounts', 'sync'], refreshGlobalInvoices);

  // Invoice Print Modals State
  const [activeReceiptModalInvoice, setActiveReceiptModalInvoice] = useState<Invoice | null>(null);
  const [activeStandardInvoiceModal, setActiveStandardInvoiceModal] = useState<Invoice | null>(null);

  // Windows Desktop (.EXE) EXCLUSIVE Full-Software Keyboard-First Shortcut Engine
  // Strictly disabled on Web & Mobile browsers per deployment policy
  useEffect(() => {
    if (!isDesktopElectron) return;

    const desktopTabsOrder = [
      'dashboard',
      'pos',
      'sales',
      'purchase',
      'inventory',
      'medicines',
      'batches',
      'customers',
      'suppliers',
      'accounts',
      'reports',
      'settings',
      'sync'
    ];

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target!.tagName === 'INPUT' || target!.tagName === 'TEXTAREA' || target!.tagName === 'SELECT' || target!.isContentEditable);

      // Help Cheat-Sheet & Customizer
      if (matchesShortcut(e, shortcutMap.global_help)) {
        e.preventDefault();
        setIsShortcutsModalOpen(prev => !prev);
        return;
      }

      // Jump directly to POS Billing & focus Barcode Input
      if (matchesShortcut(e, shortcutMap.pos_focus_barcode)) {
        e.preventDefault();
        const isDist = localStorage.getItem('tenant_business_type') === 'WHOLESALE_DISTRIBUTOR';
        setCurrentTab(isDist ? 'wholesale_pos' : 'pos');
        setTimeout(() => window.dispatchEvent(new CustomEvent('pos-focus-barcode')), 40);
        return;
      }

      // Command Palette
      if (matchesShortcut(e, shortcutMap.global_command_palette)) {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      // Dynamic Module Navigation Shortcuts
      const matchedNavDef = DESKTOP_SHORTCUT_DEFINITIONS.find(
        (d) => d.navTab && d.id !== 'pos_focus_barcode' && matchesShortcut(e, shortcutMap[d.id])
      );
      if (matchedNavDef?.navTab) {
        e.preventDefault();
        const targetTab = matchedNavDef.navTab;
        const isDist = localStorage.getItem('tenant_business_type') === 'WHOLESALE_DISTRIBUTOR';
        if (targetTab === 'sales' && isDist) {
          setCurrentTab('b2b_orders');
        } else {
          setCurrentTab(targetTab);
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'PageDown' || e.key === 'PageUp')) {
        e.preventDefault();
        setCurrentTab(prev => {
          const idx = desktopTabsOrder.indexOf(prev);
          const safeIdx = idx === -1 ? 0 : idx;
          const delta = e.key === 'PageDown' ? 1 : -1;
          const nextIdx = (safeIdx + delta + desktopTabsOrder.length) % desktopTabsOrder.length;
          return desktopTabsOrder[nextIdx];
        });
        return;
      }

      // Trigger primary Add / New button on active page
      if (matchesShortcut(e, shortcutMap.global_add_new)) {
        e.preventDefault();
        const candidates = Array.from(document.querySelectorAll('main button, button')) as HTMLButtonElement[];
        const addBtn = candidates.find(
          btn =>
            !btn.disabled &&
            btn.offsetParent !== null &&
            (/^(add|new)\b/i.test(btn.textContent?.trim() || '') ||
              /(add new|add medicine|add product|new purchase|new grn|add customer|add supplier)/i.test(btn.textContent || ''))
        );
        addBtn?.click();
        return;
      }

      // Trigger Print / Print Stickers on active page when no receipt modal is open
      if (!activeReceiptModalInvoice && !activeStandardInvoiceModal && matchesShortcut(e, shortcutMap.global_print_page)) {
        e.preventDefault();
        const candidates = Array.from(document.querySelectorAll('button')) as HTMLButtonElement[];
        const printBtn = candidates.find(
          btn =>
            !btn.disabled &&
            btn.offsetParent !== null &&
            /(print stickers|print label|print audit|print)/i.test(btn.textContent || '')
        );
        printBtn?.click();
        return;
      }

      // Focus main search box on active page when not typing
      if (!isTyping && matchesShortcut(e, shortcutMap.global_focus_search)) {
        const searchInputs = Array.from(
          document.querySelectorAll('input[type="text"], input[type="search"]')
        ) as HTMLInputElement[];
        const targetSearch = searchInputs.find(
          inp =>
            inp.offsetParent !== null &&
            !inp.readOnly &&
            /search|scan|find|filter/i.test(inp.placeholder || '')
        );
        if (targetSearch) {
          e.preventDefault();
          targetSearch.focus();
          targetSearch.select();
        }
        return;
      }

      // Escape: Close top-most open modal cleanly
      if (e.key === 'Escape') {
        if (isShortcutsModalOpen) {
          e.preventDefault();
          setIsShortcutsModalOpen(false);
          return;
        }
        if (isCommandPaletteOpen) {
          e.preventDefault();
          setIsCommandPaletteOpen(false);
          return;
        }
        if (activeReceiptModalInvoice) {
          e.preventDefault();
          setActiveReceiptModalInvoice(null);
          setTimeout(() => window.dispatchEvent(new CustomEvent('pos-focus-barcode')), 40);
          return;
        }
        if (activeStandardInvoiceModal) {
          e.preventDefault();
          setActiveStandardInvoiceModal(null);
          setTimeout(() => window.dispatchEvent(new CustomEvent('pos-focus-barcode')), 40);
          return;
        }
        if (isUpgradeModalOpen) {
          e.preventDefault();
          setIsUpgradeModalOpen(false);
          return;
        }
        if (isTrialExpiredModalOpen) {
          e.preventDefault();
          setIsTrialExpiredModalOpen(false);
        }
      }
    };

    const handleOpenPalette = () => setIsCommandPaletteOpen(true);
    const handleOpenShortcuts = () => setIsShortcutsModalOpen(true);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-command-palette', handleOpenPalette);
    window.addEventListener('open-desktop-shortcuts', handleOpenShortcuts);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-command-palette', handleOpenPalette);
      window.removeEventListener('open-desktop-shortcuts', handleOpenShortcuts);
    };
  }, [
    isDesktopElectron,
    shortcutMap,
    isShortcutsModalOpen,
    isCommandPaletteOpen,
    activeReceiptModalInvoice,
    activeStandardInvoiceModal,
    isUpgradeModalOpen,
    isTrialExpiredModalOpen,
    setIsUpgradeModalOpen
  ]);

  // Strict Tenant Role Isolation & Live RBAC Redirect
  const activeBusinessType = localStorage.getItem('tenant_business_type');
  useEffect(() => {
    if (activeBusinessType === 'WHOLESALE_DISTRIBUTOR') {
      const forbiddenRetailTabs = ['pos', 'customers', 'compliance', 'batches', 'medicines'];
      if (forbiddenRetailTabs.includes(currentTab)) {
        setCurrentTab('dashboard');
        return;
      }
    }

    const permissionMap: Record<string, string> = {
      pos: 'pos',
      sales: 'sales',
      purchase: 'purchases',
      inventory: 'inventory',
      medicines: 'medicines',
      batches: 'batches',
      customers: 'customers',
      suppliers: 'suppliers',
      accounts: 'accounts',
      reports: 'reports',
      compliance: 'compliance',
      admin: 'admin',
      settings: 'settings',
      subscription: 'subscription'
    };

    const reqPerm = permissionMap[currentTab];
    if (reqPerm && !hasPermission(reqPerm)) {
      setCurrentTab('dashboard');
    }
  }, [currentTab, activeBusinessType, activeRole, hasPermission]);

  const handleBillCompleted = (newInvoice: Invoice) => {
    setInvoices(prev => [newInvoice, ...prev]);
    setActiveReceiptModalInvoice(newInvoice);
  };

  // Enforce Desktop-ONLY Emergency Offline POS module lock & Post-Recovery Sync Lock
  useEffect(() => {
    if (isDesktopElectron && !isOnline) {
      if (currentTab !== 'pos' && currentTab !== 'sync') {
        setCurrentTab('pos');
      }
    } else if (requiresRecoveryLock && currentTab !== 'sync') {
      setCurrentTab('sync');
    }
  }, [isDesktopElectron, isOnline, requiresRecoveryLock, currentTab]);

  // Dedicated CODESSEVEN Super Admin Route (/super-admin or #/super-admin)
  // Accessible ONLY via dedicated URL
  if (routePath === 'super-admin') {
    return (
      <Suspense fallback={<PageLoadingSkeleton />}>
        <SuperAdminPortal />
      </Suspense>
    );
  }

  // Dedicated CODESSEVEN Sub Admin Route (/sub-admin or #/sub-admin)
  // Accessible ONLY via dedicated URL
  if (routePath === 'sub-admin') {
    return (
      <Suspense fallback={<PageLoadingSkeleton />}>
        <SubAdminPortal />
      </Suspense>
    );
  }

  // Dedicated Public License Verification Route (/verify-license or #/verify-license)
  if (routePath === 'verify-license') {
    return (
      <Suspense fallback={<PageLoadingSkeleton />}>
        <PublicLicenseVerificationPage />
      </Suspense>
    );
  }

  // Shared AI Technical Support Chatbot (available across Login, Plans, Offline Lock, and all ERP modules)
  const renderSupportChatbot = () => (
    <AiSupportWidget
      currentTab={currentTab}
      routePath={routePath}
      onNavigateTab={(tab) => setCurrentTab(tab)}
      onOpenShortcuts={isDesktopElectron ? () => setIsShortcutsModalOpen(true) : undefined}
    />
  );

  // Dedicated Public Showcase, Features & Plans Portal (/plans, #/plans, /pricing, #/features)
  // Accessible to prospective clients, new customers, chemists, and distributors
  if (routePath === 'plans') {
    return (
      <Suspense fallback={<PageLoadingSkeleton />}>
        <PublicShowcasePage
          onBackToLogin={() => {
            window.location.hash = '#/login';
          }}
          onSelectPlan={(_planId) => {
            window.location.hash = '#/login?register=true';
          }}
        />
        {renderSupportChatbot()}
      </Suspense>
    );
  }

  // Regular Client Medical Store Application:
  // If not authenticated or routed to /login, display the Client Medical Store Login Screen
  if (!isAuthenticated || routePath === 'login') {
    if (requiresCloudLockScreen) {
      return (
        <>
          <div className="min-h-screen bg-[#003F46] text-white flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <WifiOff className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-black text-[#003F46]">Cloud Connectivity Required</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isMobileClient
                  ? 'PHARMA SEVEN Android & iOS applications are 100% cloud-dependent. Emergency offline POS billing is only supported on authorized Windows Desktop terminals.'
                  : 'PHARMA SEVEN Web ERP requires an active connection to the Central Cloud Server. Connect to internet or use the Windows Desktop Terminal for 24-hour Emergency Offline POS.'}
              </p>
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Cloud Connection</span>
              </button>
            </div>
          </div>
          {renderSupportChatbot()}
        </>
      );
    }
    return (
      <Suspense fallback={<PageLoadingSkeleton />}>
        <AuthLoginPage />
        {renderSupportChatbot()}
      </Suspense>
    );
  }

  // Mobile (Android/iOS) & Web Non-Desktop strictly blocked whenever internet/cloud is lost
  if (requiresCloudLockScreen) {
    return (
      <>
        <div className="min-h-screen bg-[#003F46] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white text-slate-900 rounded-2xl p-7 shadow-2xl space-y-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <WifiOff className="w-8 h-8" />
            </div>
            <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase tracking-wider inline-block">
              {isMobileClient ? 'Mobile Cloud-Only Policy' : 'Cloud Connectivity Lost'}
            </span>
            <h1 className="text-xl font-black text-[#003F46]">Internet Connection Unavailable</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              PHARMA SEVEN ERP operations require an active Cloud server connection. Offline ERP and Mobile offline billing are disabled by security policy. Please restore internet connectivity to continue.
            </p>
            <button
              onClick={() => triggerManualSync()}
              className="w-full py-2.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Check Cloud Connection</span>
            </button>
          </div>
        </div>
        {renderSupportChatbot()}
      </>
    );
  }

  return (
    <div className={`${currentTab === 'pos' ? 'min-h-screen lg:h-[100dvh] lg:overflow-hidden' : 'min-h-screen'} bg-[#F5FAFA] flex flex-col font-sans`}>
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileNavOpen}
        setMobileOpen={setMobileNavOpen}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 pl-0 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        } ${currentTab === 'pos' ? 'lg:min-h-0 lg:overflow-hidden' : ''}`}
      >
        {/* Top Control Header */}
        <Header
          onSearch={(q) => {
            if (q.trim()) {
              setCurrentTab('medicines');
            }
          }}
          onNavigate={(tab) => setCurrentTab(tab)}
          onOpenMobileMenu={() => setMobileNavOpen(true)}
        />

        {/* Persistent 24-Hour Desktop Emergency Offline Banner OR Recovery Sync Gate */}
        {isDesktopElectron && !isOnline && (
          <div className={`${isGraceExpired || warningLevel === 'CRITICAL' ? 'bg-rose-700 text-white' : 'bg-amber-400 text-slate-950'} px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-xs`}>
            <div className="flex items-center gap-2 flex-wrap">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {isGraceExpired
                  ? '24-HOUR OFFLINE LIMIT REACHED: New billing locked. Existing committed offline bills remain safely encrypted.'
                  : `DESKTOP 24H EMERGENCY OFFLINE POS ONLY • Remaining: ${graceTimeRemainingFormatted}`}
              </span>
              <span className="opacity-80 font-semibold">
                • Cached Stock Snapshot{snapshotTimeUtc ? ` (${new Date(snapshotTimeUtc).toLocaleTimeString('en-IN')})` : ''} — Verify physical shelf stock!
              </span>
              {clockTamperDetected && (
                <span className="px-2 py-0.5 bg-black/20 rounded text-[10px] uppercase">Clock Tamper Guard Triggered</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-black/15 font-mono">
                {pendingRecords.length} Encrypted Bills
              </span>
              <button
                onClick={() => setCurrentTab('sync')}
                className="px-3 py-1 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Inspect Offline Bills
              </button>
            </div>
          </div>
        )}

        {requiresRecoveryLock && (
          <div className="bg-indigo-700 text-white px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-xs">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                CLOUD RECOVERY REQUIRED: {pendingRecords.length} pending &amp; {failedRecords.length} conflicted emergency bills must finish server validation before unlocking full ERP modules.
              </span>
            </div>
            <button
              onClick={() => triggerManualSync(false)}
              className="px-3 py-1 bg-white text-indigo-800 rounded-lg text-xs font-extrabold cursor-pointer"
            >
              Synchronize &amp; Verify Now
            </button>
          </div>
        )}

        {/* Persistent License Grace / Expiry Warning Banners */}
        {isGracePeriod && (
          <div className="bg-amber-500 text-slate-900 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-slate-900 shrink-0" />
              <span>
                Offline Grace Active: Your license expired. Active POS billing will continue without interruption for {graceDaysRemaining} more days.
              </span>
            </div>
            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-black transition-colors shrink-0 cursor-pointer"
            >
              Renew Online Now
            </button>
          </div>
        )}

        {licenseStatus === 'EXPIRED' && (
          <div className="bg-rose-600 text-white px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-white shrink-0" />
              <span>
                Subscription Grace Period Ended: Operating in restricted data-viewing mode. Historical data &amp; exports remain 100% safe.
              </span>
            </div>
            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="px-3 py-1.5 bg-white text-rose-700 rounded-lg text-xs font-bold hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              Enter License Key / Renew
            </button>
          </div>
        )}

        {/* Viewport Content Router */}
        <main
          className={`flex-1 max-w-[1600px] 2xl:max-w-[1760px] w-full mx-auto min-w-0 ${
            currentTab === 'pos'
              ? 'p-2.5 sm:p-3 lg:p-2.5 lg:pb-2 pb-20 lg:flex lg:flex-col lg:min-h-0 lg:overflow-hidden'
              : 'p-3 sm:p-4 lg:p-6 pb-24 lg:pb-8'
          }`}
        >
          <Suspense fallback={<PageLoadingSkeleton />}>
          {currentTab === 'dashboard' && (
            <DashboardPage
              onNavigate={(tab) => setCurrentTab(tab)}
              onOpenReceipt={(inv) => setActiveReceiptModalInvoice(inv)}
              onOpenStandardInvoice={(inv) => setActiveStandardInvoiceModal(inv)}
            />
          )}

          {currentTab === 'b2b_orders' && (
            <DistributorDashboard initialTab="orders" onNavigate={(tab) => setCurrentTab(tab)} />
          )}

          {currentTab === 'wholesale_pos' && (
            <DistributorDashboard initialTab="wholesale_pos" onNavigate={(tab) => setCurrentTab(tab)} />
          )}

          {(currentTab === 'new_rx' || currentTab === 'patients' || currentTab === 'prescriptions') && (
            <DoctorPortal
              initialTab={currentTab === 'new_rx' ? 'new_rx' : currentTab === 'patients' ? 'patients' : 'rx_history'}
              onNavigate={(tab) => setCurrentTab(tab)}
            />
          )}

          {currentTab === 'retailers' && (
            <DistributorDashboard initialTab="retailers" onNavigate={(tab) => setCurrentTab(tab)} />
          )}

          {currentTab === 'catalog' && (
            <DistributorDashboard initialTab="catalog" onNavigate={(tab) => setCurrentTab(tab)} />
          )}

          {currentTab === 'warehouses' && (
            <DistributorDashboard initialTab="warehouses" onNavigate={(tab) => setCurrentTab(tab)} />
          )}

          {currentTab === 'pos' && (
            <POSBillingPage
              onBillCompleted={handleBillCompleted}
              onOpenReceipt={(inv) => setActiveReceiptModalInvoice(inv)}
              onOpenA4={(inv) => setActiveStandardInvoiceModal(inv)}
            />
          )}

          {currentTab === 'sales' && (
            <SalesPage
              invoices={invoices}
              onOpenReceipt={(inv) => setActiveReceiptModalInvoice(inv)}
              onOpenA4={(inv) => setActiveStandardInvoiceModal(inv)}
            />
          )}

          {(currentTab === 'purchase' || currentTab === 'purchases') && <PurchasePage />}
          {currentTab === 'pharmacies' && <SuppliersPage onNavigate={(tab) => setCurrentTab(tab)} />}
          {currentTab === 'inventory' && <InventoryPage />}
          {currentTab === 'medicines' && <MedicineMasterPage />}
          {currentTab === 'batches' && <BatchExpiryPage />}
          {currentTab === 'customers' && <CustomersPage />}
          {currentTab === 'suppliers' && <SuppliersPage onNavigate={(tab) => setCurrentTab(tab)} />}
          {currentTab === 'accounts' && <AccountsGstPage />}
          {currentTab === 'reports' && <ReportsAnalyticsPage />}
          {currentTab === 'compliance' && <CompliancePage />}
          {currentTab === 'sync' && <SyncCenterPage />}
          {currentTab === 'admin' && hasPermission('admin') && <AdminManagementPage />}
          {currentTab === 'settings' && hasPermission('settings') && <SettingsPage />}
          {currentTab === 'ai_assistant' && (
            <React.Suspense
              fallback={
                <div className="p-10 text-center text-xs text-slate-500 font-semibold">
                  Loading PHARMA SEVEN Enterprise AI Workspace...
                </div>
              }
            >
              <AiAssistantPage onNavigate={(tab) => setCurrentTab(tab)} />
            </React.Suspense>
          )}
          {currentTab === 'subscription' && hasPermission('subscription') && <SubscriptionLicenseCenter />}
          </Suspense>
        </main>
      </div>

      {/* Desktop (.EXE ONLY) Restarting Transition Overlay */}
      {isDesktopElectron && desktopRestartingOverlay && (
        <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#003F46]/95 text-white backdrop-blur-sm">
          <RefreshCw className="w-10 h-10 animate-spin text-teal-300 mb-3" />
          <h3 className="text-lg font-black tracking-tight">Restarting PHARMA SEVEN...</h3>
          <p className="text-xs text-teal-100 mt-1">Applying latest software updates &amp; new features (data preserved)</p>
        </div>
      )}

      {/* Desktop (.EXE ONLY) Mandatory Binary Update Modal */}
      {isDesktopElectron && desktopUpdateNotice?.updateAvailable && desktopUpdateNotice?.updateMode === 'EXE_INSTALLER' && desktopUpdateNotice?.mandatory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-teal-200 max-w-md w-full max-h-[90dvh] overflow-y-auto modal-responsive-panel">
            <div className="bg-linear-to-r from-[#003F46] to-[#007476] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-black text-sm">New Update Available!</h3>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-400/25 border border-emerald-300/40 text-[9px] font-extrabold uppercase tracking-wide text-emerald-100">
                      Desktop .EXE
                    </span>
                  </div>
                  <p className="text-[11px] text-teal-100 mt-0.5">
                    {desktopUpdateNotice.updateMode === 'OTA_CLOUD_BUNDLE'
                      ? `Cloud Build Sync Ready (${desktopUpdateNotice.webBundleFileCount || 'Latest'} modules)`
                      : `PHARMA SEVEN v${desktopUpdateNotice.latestVersion} (Current: v${desktopUpdateNotice.currentVersion})`}
                  </p>
                </div>
              </div>
              {!desktopUpdateNotice.mandatory && !isInstallingDesktopUpdate && (
                <button
                  type="button"
                  onClick={() => {
                    const desktopApi = (window as any).pharmaDesktop;
                    desktopApi?.dismissUpdateNotice?.(desktopUpdateNotice.updateKey || '').catch(() => {});
                    setDesktopUpdateNotice(null);
                  }}
                  className="text-teal-100 hover:text-white p-1 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="p-6 space-y-4">
              <div>
                <p className="font-bold text-slate-900 text-sm">{desktopUpdateNotice.title || 'New Features & Enhancements'}</p>
                {desktopUpdateNotice.releaseDate && (
                  <p className="text-[11px] text-slate-400 mt-0.5">Released: {desktopUpdateNotice.releaseDate}</p>
                )}
              </div>
              {Array.isArray(desktopUpdateNotice.features) && desktopUpdateNotice.features.length > 0 && (
                <div className="bg-teal-50/70 border border-teal-100 rounded-2xl p-3.5 space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase text-[#003F46]">What&apos;s New:</p>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                    {desktopUpdateNotice.features.map((feat: string, idx: number) => (
                      <li key={idx}>{feat}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(isInstallingDesktopUpdate || (desktopUpdateProgress && desktopUpdateProgress.percent > 0)) && desktopUpdateProgress && (
                <div className={`border rounded-2xl p-3.5 space-y-2 ${desktopUpdateProgress.phase === 'ready' || desktopUpdateProgress.phase === 'done' ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-teal-200'}`}>
                  <div className="flex items-center justify-between text-xs font-bold text-[#003F46]">
                    <span className="truncate pr-2">{desktopUpdateProgress.message || 'Updating PHARMA SEVEN...'}</span>
                    <span className="shrink-0 font-mono text-[#008F91]">{Math.min(100, Math.max(0, desktopUpdateProgress.percent || 0))}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-linear-to-r from-[#008F91] to-emerald-500 transition-all duration-200 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(4, desktopUpdateProgress.percent || 0))}%` }}
                    />
                  </div>
                  {desktopUpdateProgress.totalBytes > 0 && (
                    <p className="text-[10px] text-slate-500 font-mono text-right">
                      {(desktopUpdateProgress.downloadedBytes / (1024 * 1024)).toFixed(2)} MB /{' '}
                      {(desktopUpdateProgress.totalBytes / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  )}
                </div>
              )}

              {!isInstallingDesktopUpdate && !desktopUpdateProgress && desktopUpdateNotice.readyToInstall && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between">
                  <span>v{desktopUpdateNotice.latestVersion} Auto-Downloaded &amp; SHA-256 Verified</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black">READY</span>
                </div>
              )}

              {desktopUpdateError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs font-semibold">
                  {desktopUpdateError}
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Your local Encrypted SQLite Vault and pending invoices stay 100% preserved and auto-backed up during update.
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                {!desktopUpdateNotice.mandatory && !isInstallingDesktopUpdate && (
                  <button
                    type="button"
                    onClick={() => {
                      const desktopApi = (window as any).pharmaDesktop;
                      desktopApi?.dismissUpdateNotice?.(desktopUpdateNotice.updateKey || '').catch(() => {});
                      setDesktopUpdateNotice(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Later
                  </button>
                )}
                <button
                  type="button"
                  disabled={isInstallingDesktopUpdate}
                  onClick={async () => {
                    const desktopApi = (window as any).pharmaDesktop;
                    if (!desktopApi?.installUpdate) return;
                    setDesktopUpdateError(null);
                    setIsInstallingDesktopUpdate(true);
                    setDesktopUpdateProgress({
                      phase: 'starting',
                      percent: 4,
                      downloadedBytes: 0,
                      totalBytes: 0,
                      message: 'Preparing automated in-app update...'
                    });
                    try {
                      await desktopApi.installUpdate({
                        downloadUrl: desktopUpdateNotice.downloadUrl || '',
                        updateMode: desktopUpdateNotice.updateMode || '',
                        webBundleHash: desktopUpdateNotice.webBundleHash || '',
                        latestVersion: desktopUpdateNotice.latestVersion || '',
                        checksumSha256: desktopUpdateNotice.checksumSha256 || ''
                      });
                    } catch (err: any) {
                      setDesktopUpdateError(err?.message || 'Automatic update failed. Please try again.');
                      setIsInstallingDesktopUpdate(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isInstallingDesktopUpdate
                      ? `Installing (${desktopUpdateProgress?.percent ?? 0}%)...`
                      : desktopUpdateNotice.readyToInstall || desktopUpdateProgress?.phase === 'ready'
                      ? 'Fast Reinstall & Restart Now'
                      : desktopUpdateNotice.updateMode === 'EXE_INSTALLER'
                      ? `Download & Install v${desktopUpdateNotice.latestVersion}`
                      : 'Update Now'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <TrialExpiredModal
        isOpen={isTrialExpiredModalOpen}
        onClose={() => setIsTrialExpiredModalOpen(false)}
        onBuySubscription={() => {
          setIsTrialExpiredModalOpen(false);
          setCurrentTab('subscription');
        }}
        onViewPlans={() => {
          setIsTrialExpiredModalOpen(false);
          setCurrentTab('subscription');
        }}
        daysRemaining={daysRemaining}
      />
      <ThermalReceiptModal
        invoice={activeReceiptModalInvoice}
        isOpen={Boolean(activeReceiptModalInvoice)}
        onClose={() => setActiveReceiptModalInvoice(null)}
      />

      <StandardInvoiceModal
        invoice={activeStandardInvoiceModal}
        isOpen={Boolean(activeStandardInvoiceModal)}
        onClose={() => setActiveStandardInvoiceModal(null)}
      />

      <LicenseActivationModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
      />

      {/* Universal Command Palette (Ctrl + K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigateTab={(tab) => setCurrentTab(tab)}
      />

      {/* Windows Desktop (.exe) Exclusive Keyboard Shortcuts Cheat-Sheet (F1) */}
      {isDesktopElectron && (
        <DesktopShortcutsModal
          isOpen={isShortcutsModalOpen}
          onClose={() => setIsShortcutsModalOpen(false)}
        />
      )}

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <MobileBottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenMobileMenu={() => setMobileNavOpen(true)}
        isDistributor={activeBusinessType === 'WHOLESALE_DISTRIBUTOR'}
      />

      {/* Global AI Technical Support Engineer ("Aria") */}
      {renderSupportChatbot()}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BranchProvider>
        <SyncProvider>
          <LicenseProvider>
            <AlertProvider>
              <GlobalDialogHost />
              <MainApp />
            </AlertProvider>
          </LicenseProvider>
        </SyncProvider>
      </BranchProvider>
    </AuthProvider>
  );
}
