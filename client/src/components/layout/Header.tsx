// PHARMA SEVEN - Enterprise Top Navigation & Control Header
// A Product by CODESSEVEN

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  Building,
  User,
  Wifi,
  WifiOff,
  Clock,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  LogOut,
  RefreshCw,
  HelpCircle,
  KeyRound,
  ShieldCheck,
  Menu,
  Sparkles,
  Copy,
  Check,
  Crown,
  UserCheck,
  Stethoscope,
  Receipt,
  Calculator,
  Package,
  MapPin,
  FileCheck2,
  Cloud,
  Bot
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSync } from '../../context/SyncContext';
import { useLicense } from '../../context/LicenseContext';
import { useSystemAlerts } from '../../context/AlertContext';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import type { Role } from '../../types';

interface HeaderProps {
  onSearch?: (query: string) => void;
  openGlobalSearch?: () => void;
  onNavigate?: (tab: string) => void;
  onOpenMobileMenu?: () => void;
  onOpenAiSupport?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onSearch,
  openGlobalSearch,
  onNavigate,
  onOpenMobileMenu,
  onOpenAiSupport
}) => {
  const { user, activeRole, baseRole, switchRole, logout, tenantId, storeProfile, switchTenant, is2FAVerified } = useAuth();
  const canSwitchRoles = baseRole === 'Owner' || baseRole === 'Super Admin';
  const formatRoleLabel = (r: Role) => (r === 'Branch Manager' ? 'Store Manager' : r);
  const { isOnline, toggleOnline, pendingRecords, isSyncing, triggerManualSync } = useSync();
  const { license, licenseStatus, daysRemaining, graceDaysRemaining, isGracePeriod, setIsUpgradeModalOpen } = useLicense();
  const { alerts, totalAlertsCount, dismissAlert, clearAllAlerts } = useSystemAlerts();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showStoreMenu, setShowStoreMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [myBusinesses, setMyBusinesses] = useState<any[]>([]);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [tenantStats, setTenantStats] = useState<{ staffCount: number | null; activeStaffCount: number | null; terminalCount: number | null }>({
    staffCount: null,
    activeStaffCount: null,
    terminalCount: null
  });
  const roleMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showRoleMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(event.target as Node)) {
        setShowRoleMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowRoleMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showRoleMenu]);

  useEffect(() => {
    if (!showRoleMenu) return;
    let cancelled = false;

    const fetchLiveAccountStats = async () => {
      try {
        const [staffRes, terminalsRes] = await Promise.all([
          fetch('/api/tenant/staff').catch(() => null),
          fetch('/api/tenant/terminals').catch(() => null)
        ]);
        if (cancelled) return;

        let staffCount: number | null = null;
        let activeStaffCount: number | null = null;
        let terminalCount: number | null = null;

        if (staffRes && staffRes.ok) {
          const staffData = await staffRes.json();
          const staffList = Array.isArray(staffData) ? staffData : Array.isArray(staffData?.staff) ? staffData.staff : null;
          if (staffList) {
            staffCount = staffList.length;
            activeStaffCount = staffList.filter((s: any) => s.active !== false && s.status !== 'INACTIVE').length;
          }
        }

        if (terminalsRes && terminalsRes.ok) {
          const termData = await terminalsRes.json();
          const termList = Array.isArray(termData) ? termData : Array.isArray(termData?.terminals) ? termData.terminals : null;
          if (termList) {
            terminalCount = termList.filter((t: any) => t.status !== 'REVOKED' && t.active !== false).length;
          }
        }

        if (!cancelled) {
          setTenantStats({ staffCount, activeStaffCount, terminalCount });
        }
      } catch {
        // Keep null stats silently when offline
      }
    };

    fetchLiveAccountStats();
    return () => {
      cancelled = true;
    };
  }, [showRoleMenu, tenantId]);

  const copyToClipboard = (label: string, value?: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(label);
      setTimeout(() => setCopiedField(prev => (prev === label ? null : prev)), 1800);
    }).catch(() => {});
  };

  React.useEffect(() => {
    const fetchBusinesses = async () => {
      try {
        const res = await fetch('/api/tenant/my-businesses');
        if (res.ok) {
          const data = await res.json();
          if (data.businesses && data.businesses.length > 0) {
            setMyBusinesses(data.businesses);
          }
        }
      } catch {
        // offline fallback
      }
    };
    fetchBusinesses();
  }, [tenantId]);

  const allAvailablePackages = [
    { type: 'RETAIL_PHARMACY', label: 'Retail Pharmacy', icon: '🏪', desc: 'Chemist & Druggist Counter POS' },
    { type: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale & B2B', icon: '🚚', desc: 'Bulk Supply & Route Dispatch' },
    { type: 'GENERIC_PHARMACY', label: 'Generic Medicine Hub', icon: '💊', desc: 'Affordable Salt Substitutes' },
    { type: 'HOSPITAL_PHARMACY', label: 'Hospital Multi-Ward', icon: '🏥', desc: 'IPD & Crash Cart Dispensary' },
    { type: 'DOCTOR', label: 'Doctor Clinic & Rx', icon: '🩺', desc: 'Clinical Practice & Digital Prescriptions' },
    { type: 'SURGICAL_STORE', label: 'Surgical & Supplies', icon: '🩹', desc: 'Implants & Sterilization UDI' },
  ];

  const activeBusinessType = localStorage.getItem('tenant_business_type') || 'RETAIL_PHARMACY';
  const isDistributor = activeBusinessType === 'WHOLESALE_DISTRIBUTOR';

  // Real businesses only for this logged-in account
  const realBusinesses = myBusinesses.length > 0
    ? myBusinesses
    : [
        {
          id: tenantId,
          tenantId: tenantId,
          businessName: storeProfile?.storeName || (isDistributor ? 'Apex Pharma Distributors' : 'Sai Samarth Medical Stores'),
          businessType: activeBusinessType,
          role: user?.role || 'Owner'
        }
      ];

  const roles: Role[] = [
    'Owner',
    'Branch Manager',
    'Pharmacist',
    'Billing Staff',
    'Accountant',
    'Inventory Manager'
  ];

  const roleDetails: Record<Role, { scope: string; badge: string; icon: React.ComponentType<{ className?: string }> }> = {
    'Owner': {
      scope: 'Full Control • Billing, GST, Staff, Compliance & Settings',
      badge: 'All Modules',
      icon: Crown
    },
    'Branch Manager': {
      scope: 'Store Ops • POS, Staff, Accounts, Compliance & Reports',
      badge: '12 Modules',
      icon: UserCheck
    },
    'Pharmacist': {
      scope: 'Dispensary • POS, Medicines, Batches, Rx & Schedule H1',
      badge: '8 Modules',
      icon: Stethoscope
    },
    'Billing Staff': {
      scope: 'Counter • Fast POS Billing, Sales History & Customers',
      badge: '4 Modules',
      icon: Receipt
    },
    'Accountant': {
      scope: 'Finance • GST Filings, Ledger, Purchases & Audit Reports',
      badge: '6 Modules',
      icon: Calculator
    },
    'Inventory Manager': {
      scope: 'Stock • Medicines Master, Batches, GRN & Suppliers',
      badge: '6 Modules',
      icon: Package
    },
    'Super Admin': {
      scope: 'Platform Administration',
      badge: 'Platform',
      icon: ShieldCheck
    }
  };

  const userInitials = user?.name
    ? user.name
        .replace(/^(Dr\.?|Mr\.?|Mrs\.?|Ms\.?)\s+/i, '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join('') || user.name.charAt(0).toUpperCase()
    : 'U';

  const licenseProgressPct = Math.min(100, Math.max(4, Math.round((Math.max(0, daysRemaining) / 365) * 100)));

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) onSearch(searchQuery);
  };

  const currentDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs gap-2 sm:gap-3">
      {/* Left Area: Mobile Hamburger + Global Search */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Mobile Hamburger Drawer Trigger */}
        <button
          onClick={onOpenMobileMenu}
          className="p-1.5 -ml-1 text-slate-700 hover:bg-slate-100 rounded-xl lg:hidden cursor-pointer shrink-0"
          aria-label="Open Navigation"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5 text-[#003F46]" />
        </button>

        {/* Global Search Bar (Universal Command Palette Trigger) */}
        <div className="w-32 sm:w-44 md:w-56 lg:w-64 shrink-0">
          <div
            onClick={() => {
              if (openGlobalSearch) openGlobalSearch();
              window.dispatchEvent(new CustomEvent('open-command-palette'));
            }}
            className="relative cursor-pointer group"
            title="Press Ctrl + K to open Command Palette"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-600 absolute left-2.5 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
            <input
              type="text"
              readOnly
              placeholder="Search or jump to... (Ctrl + K)"
              className="w-full pl-8 sm:pl-9 pr-14 py-1.5 bg-slate-50 group-hover:bg-slate-100/80 border border-slate-200 group-hover:border-teal-400 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none transition-all cursor-pointer shadow-2xs"
            />
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono font-bold text-slate-400 group-hover:text-teal-700 bg-white group-hover:bg-teal-50 rounded border border-slate-200 group-hover:border-teal-300 absolute right-2 top-1/2 -translate-y-1/2 transition-colors shadow-2xs">
              <span>⌘</span><span>K</span>
            </kbd>
          </div>
        </div>
      </div>

      {/* Center / Right Control Panel */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Instant Multi-Business Workspace Switcher (Main Owner Only) */}
        {canSwitchRoles && activeRole === 'Owner' && <WorkspaceSwitcher />}

        {/* Active Medical Store Switcher (Shown on 3xl ultra-wide screens only) */}
        <div className="relative hidden 3xl:block">
          <button
            onClick={() => {
              setShowStoreMenu(!showStoreMenu);
              setShowRoleMenu(false);
              setShowNotifications(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-teal-50/80 border border-teal-300 rounded-lg text-xs font-bold text-[#003F46] hover:bg-teal-100 transition-colors shadow-2xs cursor-pointer shrink-0"
            title="Active Pharmacy Store Account"
          >
            <Building className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
            <span className="max-w-[120px] lg:max-w-[150px] truncate">
              {isDistributor ? 'Apex Distributors' : (storeProfile?.storeName || 'Sai Samarth')}
            </span>
            <ChevronDown className="w-3 h-3 text-teal-700 shrink-0" />
          </button>

          {showStoreMenu && (
            <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95">
              <div className="px-3 pb-2 border-b border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {isDistributor ? 'Current Wholesale Enterprise' : 'Current Medical Store'}
                </p>
                <p className="font-bold text-xs text-[#003F46] mt-0.5">{storeProfile?.storeName || (isDistributor ? 'Apex Pharma Distributors' : 'Sai Samarth Medical Store')}</p>
                <p className="text-[10px] text-teal-700 font-medium">
                  {isDistributor ? 'Wholesale DL: 20B/21B • PS-DIS-000001' : `DL: ${storeProfile?.drugLicence20B || 'MH-MZ4-20B-29841'}`}
                </p>
              </div>

              <div className="px-3 py-1.5 text-[10px] font-bold uppercase text-slate-400">
                Active Business Account
              </div>

              {realBusinesses.map(b => {
                const bId = b.tenantId || b.id;
                const isCurrent = true;
                const pkg = allAvailablePackages.find(p => p.type === b.businessType) || allAvailablePackages[0];

                return (
                  <div
                    key={bId}
                    className="mx-2 mb-1 p-2.5 rounded-xl border border-teal-200 bg-teal-50/60 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate flex items-center gap-1.5 text-xs font-bold text-[#003F46]">
                        <span>{pkg.icon}</span>
                        <span>{b.businessName}</span>
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-teal-600 text-white rounded font-bold shrink-0">Active</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                      <span className="text-teal-700 font-semibold">{pkg.label}</span>
                      <span>Role: <strong>{b.role || 'Owner'}</strong></span>
                    </div>
                  </div>
                );
              })}

              {/* Only show Super Admin root link if user is actually root super admin */}
              {user?.role === 'Super Admin' && (
                <div className="pt-2 border-t border-slate-100 px-2 mt-1">
                  <a
                    href="#/super-admin"
                    className="w-full flex items-center justify-between px-3 py-2 bg-slate-900 hover:bg-black text-white text-[11px] font-bold rounded-lg transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                      <span>CODESSEVEN Super Admin</span>
                    </span>
                    <span className="text-[9px] bg-teal-500/30 text-teal-300 px-1.5 py-0.5 rounded font-mono">ROOT</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Online / Offline Status Badge */}
        <button
          onClick={toggleOnline}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            isOnline
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100 animate-pulse'
          }`}
          title="Click to toggle Network Simulator (Online/Offline)"
        >
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Online</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
              <span>Offline ({pendingRecords.length})</span>
            </>
          )}
        </button>

        {/* Sync Trigger Button */}
        {pendingRecords.length > 0 && (
          <button
            onClick={() => triggerManualSync()}
            disabled={isSyncing}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#008F91] text-white rounded-lg text-xs font-semibold shadow-xs hover:bg-[#007A7C] transition-colors"
            title="Sync Pending Transactions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync ({pendingRecords.length})</span>
          </button>
        )}

        {/* AI Technical Support Trigger */}
        {onOpenAiSupport && (
          <button
            type="button"
            onClick={onOpenAiSupport}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#003F46] border border-teal-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
            title="Open Aria AI Technical Support Engineer"
          >
            <Bot className="w-3.5 h-3.5 text-[#008F91]" />
            <span>AI Support</span>
          </button>
        )}

        {/* Real-time System Alerts & Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowRoleMenu(false);
            }}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg relative transition-colors"
            title="System Stock & Expiry Alerts"
          >
            <Bell className="w-4 h-4" />
            {totalAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 text-[9px] font-bold bg-rose-600 text-white rounded-full min-w-[16px] text-center shadow-xs">
                {totalAlertsCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-[340px] sm:w-[390px] max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 py-2.5 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-800">Live Store Alerts</span>
                  <span className={`text-[10px] px-2 py-0.5 font-bold rounded-full whitespace-nowrap ${
                    totalAlertsCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {totalAlertsCount > 0 ? `${totalAlertsCount} Active` : 'All Optimal'}
                  </span>
                </div>
                {alerts.length > 0 && (
                  <button
                    onClick={() => clearAllAlerts()}
                    className="text-[11px] text-slate-400 hover:text-slate-700 font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="max-h-84 overflow-y-auto divide-y divide-slate-100">
                {alerts.length === 0 ? (
                  <div className="p-6 text-center text-slate-500">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">All Systems Normal</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      No stock shortages or expiring medicine batches detected.
                    </p>
                  </div>
                ) : (
                  alerts.map(n => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (n.tabTarget === 'license') {
                          setIsUpgradeModalOpen(true);
                        } else if (onNavigate && n.tabTarget) {
                          onNavigate(n.tabTarget);
                        }
                        setShowNotifications(false);
                      }}
                      className="p-3.5 hover:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start gap-3">
                        {n.type === 'danger' && (
                          <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0 mt-0.5">
                            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                          </div>
                        )}
                        {n.type === 'warning' && (
                          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          </div>
                        )}
                        {n.type === 'info' && (
                          <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0 mt-0.5">
                            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 group-hover:text-[#008F91] transition-colors truncate">
                              {n.title}
                            </p>
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-semibold whitespace-nowrap shrink-0">
                              {n.time}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                            {n.desc}
                          </p>
                          <span className="text-[10px] text-teal-600 font-bold mt-1.5 inline-block group-hover:underline">
                            Click to review in {n.tabTarget} →
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* License & Subscription Status Pill (Main Owner Only, 3xl ultra-wide screens) */}
        {(activeRole === 'Owner' || activeRole === 'Super Admin') && (
          <button
            onClick={() => setIsUpgradeModalOpen(true)}
            className={`hidden 3xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all shrink-0 whitespace-nowrap ${
              licenseStatus === 'ACTIVE'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                : isGracePeriod
                ? 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100 animate-pulse'
                : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
            }`}
            title="Click to view license status or upgrade subscription"
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">
              {licenseStatus === 'ACTIVE'
                ? `License: ${license?.planCode || 'YEARLY'} (${daysRemaining}d)`
                : isGracePeriod
                ? `Grace Period (${graceDaysRemaining}d)`
                : 'Renew License'}
            </span>
          </button>
        )}

        {/* Role Switcher Pill & Enterprise Account Control Center */}
        <div ref={roleMenuRef} className="relative shrink-0">
          <button
            onClick={() => {
              setShowRoleMenu(!showRoleMenu);
              setShowNotifications(false);
              setShowStoreMenu(false);
            }}
            className={`flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl text-xs font-medium transition-all shrink-0 border cursor-pointer ${
              showRoleMenu
                ? 'bg-teal-50 border-teal-300 text-[#003F46] shadow-xs'
                : 'bg-slate-100/90 hover:bg-slate-200/80 border-transparent text-slate-700'
            }`}
          >
            <div
              className="relative w-7 h-7 rounded-full bg-[#008F91] bg-gradient-to-br from-[#008F91] to-[#003F46] text-white flex items-center justify-center font-bold text-[11px] shadow-sm shrink-0"
              style={{ background: 'linear-gradient(135deg, #008F91 0%, #003F46 100%)' }}
            >
              {userInitials}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[90px]">
                {user ? user.name.split(' ').slice(0, 2).join(' ') : 'Owner'}
              </span>
              <span className="text-[10px] text-[#008F91] font-semibold leading-tight">
                {formatRoleLabel(activeRole)}
              </span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                showRoleMenu ? 'rotate-180 text-[#008F91]' : ''
              }`}
            />
          </button>

          {showRoleMenu && (
            <div className="absolute right-0 mt-2 w-[355px] sm:w-[395px] max-w-[calc(100vw-1rem)] max-h-[86vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 overflow-x-hidden">
              {/* 1. Identity & Compliance Banner */}
              <div
                className="bg-[#003F46] bg-gradient-to-br from-[#003F46] via-[#00555D] to-[#007478] text-white px-4 py-3.5"
                style={{ background: 'linear-gradient(135deg, #003F46 0%, #00555D 55%, #007478 100%)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center font-extrabold text-sm text-white shrink-0 shadow-inner">
                      {userInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-extrabold text-white truncate">{user?.name || 'Authorized User'}</p>
                        {is2FAVerified && (
                          <span
                            title="Two-Factor Verified Session"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-300/40 text-[9px] font-bold text-emerald-100 shrink-0"
                          >
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>Verified</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-teal-100 truncate">{user?.email}</p>
                      {user?.phone && (
                        <p className="text-[10px] text-teal-100/80 mt-0.5">{user.phone}</p>
                      )}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white/20 border border-white/25 text-[10px] font-bold text-white shrink-0">
                    {formatRoleLabel(activeRole)}
                  </span>
                </div>

                {/* Pharmacist Reg / GSTIN Quick Copy Chips */}
                {(user?.regNo || storeProfile?.pharmacistCouncilReg || storeProfile?.gstin) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(user?.regNo || storeProfile?.pharmacistCouncilReg) && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard('reg', user?.regNo || storeProfile?.pharmacistCouncilReg)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/20 hover:bg-black/30 border border-white/15 text-[10px] font-medium text-teal-50 transition-colors cursor-pointer"
                        title="Click to copy Pharmacist Registration"
                      >
                        <FileCheck2 className="w-3 h-3 text-teal-200 shrink-0" />
                        <span>Reg: {user?.regNo || storeProfile?.pharmacistCouncilReg}</span>
                        {copiedField === 'reg' ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-2.5 h-2.5 text-teal-200/75" />
                        )}
                      </button>
                    )}
                    {storeProfile?.gstin && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard('gstin', storeProfile.gstin)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/20 hover:bg-black/30 border border-white/15 text-[10px] font-medium text-teal-50 transition-colors cursor-pointer"
                        title="Click to copy Store GSTIN"
                      >
                        <span>GSTIN: {storeProfile.gstin}</span>
                        {copiedField === 'gstin' ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-2.5 h-2.5 text-teal-200/75" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Store, Drug Licence & Inline Multi-Branch Switcher */}
              <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-100 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Building className="w-3 h-3 text-[#008F91]" />
                      <span>Active Organization</span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                      {storeProfile?.storeName || (isDistributor ? 'Apex Pharma Distributors' : 'Sai Samarth Medical Stores')}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>
                        {[storeProfile?.city, storeProfile?.state].filter(Boolean).join(', ') || 'Registered Workspace'}
                        {storeProfile?.drugLicence20B ? ` • DL: ${storeProfile.drugLicence20B}` : ''}
                      </span>
                    </p>
                  </div>
                  {storeProfile?.drugLicenceValidUpto && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[9px] font-bold text-emerald-700 shrink-0">
                      DL Valid {storeProfile.drugLicenceValidUpto.slice(0, 4)}
                    </span>
                  )}
                </div>

                {/* 3. License, Sync & Team Telemetry */}
                <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <KeyRound className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                      <span className="text-xs font-bold text-slate-800 truncate">
                        {license?.planCode || 'YEARLY'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                          licenseStatus === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isGracePeriod
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {licenseStatus === 'OFFLINE_GRACE' ? `GRACE ${graceDaysRemaining}D` : licenseStatus}
                      </span>
                    </div>
                    <span className="text-[11px] font-extrabold text-[#008F91] shrink-0">
                      {daysRemaining}d left
                    </span>
                  </div>

                  {/* Remaining Days Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        daysRemaining > 30 ? 'bg-[#008F91]' : daysRemaining > 7 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${licenseProgressPct}%` }}
                    />
                  </div>

                  {/* Live Sync, Staff, Terminals & Plan Links */}
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] flex-wrap">
                    <div className="flex items-center gap-1.5 text-slate-600 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 font-semibold">
                        <Cloud className={`w-3 h-3 ${isOnline ? 'text-emerald-600' : 'text-amber-500'}`} />
                        <span>{isOnline ? 'Cloud Live' : 'Offline'}</span>
                        {pendingRecords.length > 0 && (
                          <span className="text-amber-600 font-bold">({pendingRecords.length} queued)</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerManualSync()}
                        disabled={isSyncing}
                        className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-[#008F91] transition-colors cursor-pointer"
                        title="Sync Now"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-[#008F91]' : ''}`} />
                      </button>
                      {tenantStats.activeStaffCount !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                          {tenantStats.activeStaffCount} Staff
                        </span>
                      )}
                      {tenantStats.terminalCount !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                          {tenantStats.terminalCount} Terminals
                        </span>
                      )}
                    </div>

                    {(activeRole === 'Owner' || activeRole === 'Super Admin') && (
                      <div className="flex items-center gap-2 shrink-0 ml-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setIsUpgradeModalOpen(true);
                            setShowRoleMenu(false);
                          }}
                          className="text-slate-600 hover:text-[#008F91] font-bold hover:underline cursor-pointer"
                        >
                          License Key
                        </button>
                        <span className="text-slate-300">•</span>
                        <a
                          href="#/plans"
                          onClick={() => setShowRoleMenu(false)}
                          className="text-[#008F91] font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-[#FF8A00]" />
                          <span>Plans</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. Advanced RBAC Role Switcher (Owner Preview) or Assigned Role Lock (Staff) */}
              {canSwitchRoles ? (
                <>
                  <div className="px-3 pt-2.5 pb-1 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Switch Active Role (RBAC Preview)
                    </span>
                    <span className="text-[10px] font-semibold text-[#008F91]">
                      {roleDetails[activeRole]?.badge || 'Custom'}
                    </span>
                  </div>
                  <div className="px-2 pb-2 space-y-1">
                    {roles.map(r => {
                      const detail = roleDetails[r];
                      const RoleIcon = detail.icon;
                      const isActive = r === activeRole;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            switchRole(r);
                            setShowRoleMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-teal-50/90 border-teal-200 text-[#003F46] shadow-2xs'
                              : 'bg-transparent border-transparent hover:bg-slate-50 hover:border-slate-200/70 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'bg-[#008F91] text-white'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              <RoleIcon className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-xs truncate ${isActive ? 'font-bold text-[#003F46]' : 'font-semibold text-slate-800'}`}>
                                  {formatRoleLabel(r)}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 font-medium shrink-0">
                                  {detail.badge}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 truncate mt-0.5">{detail.scope}</p>
                            </div>
                          </div>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-100 text-[#008F91] text-[10px] font-bold shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Active</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="px-4 py-3 border-t border-slate-100 bg-white">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Assigned Account Role (RBAC)
                  </div>
                  <div className="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#003F46]">{formatRoleLabel(activeRole)}</div>
                      <p className="text-[10px] text-slate-600 truncate mt-0.5">
                        {roleDetails[activeRole]?.scope || 'Store Staff Access'}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-teal-100 text-[#008F91] text-[10px] font-bold shrink-0">
                      {roleDetails[activeRole]?.badge || 'Assigned'}
                    </span>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 px-3 py-2 flex items-center justify-between bg-white">
                <a
                  href="#/plans"
                  onClick={() => setShowRoleMenu(false)}
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 text-[11px] text-slate-500 hover:text-[#008F91] font-medium transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Compare Plans</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setShowRoleMenu(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
