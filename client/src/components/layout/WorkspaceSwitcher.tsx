import React, { useState, useEffect, useRef } from 'react';
import {
  Store,
  Truck,
  Building2,
  Boxes,
  Factory,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  Plus,
  ArrowRightLeft,
  Check,
  Layers,
  Stethoscope
} from 'lucide-react';
import { AddBusinessModal } from '../modals/AddBusinessModal';
import type { EligibleAddition } from '../modals/AddBusinessModal';
import { InterBusinessTransferModal } from '../modals/InterBusinessTransferModal';
import { PlanUpgradeModal } from '../modals/PlanUpgradeModal';

interface BusinessItem {
  tenantId: string;
  dbId?: string;
  businessName: string;
  businessType: string;
  workspace: string;
  businessId: string;
  status: string;
  isPrimary?: boolean;
  gstin?: string;
  drugLicence?: string;
}

interface EntitlementsResponse {
  success: boolean;
  userCode: string;
  planCategory: string;
  allowedWorkspaces: string[];
  activeWorkspace: string;
  activeBusinessId: string;
  ownedBusinessTypes?: string[];
  currentTenant: {
    id: string;
    businessName: string;
    businessType: string;
    businessId: string;
  };
  retailBusiness?: {
    tenantId: string;
    businessName: string;
    businessType: string;
    businessId: string;
    drugLicence20B?: string;
  } | null;
  distributorBusiness?: {
    tenantId: string;
    businessName: string;
    businessType: string;
    businessId: string;
    wholesaleDlNo20B?: string;
  } | null;
  businesses: BusinessItem[];
  eligibleAdditions?: EligibleAddition[];
}

export const WorkspaceSwitcher: React.FC = () => {
  const [entitlements, setEntitlements] = useState<EntitlementsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isAddBusinessModalOpen, setIsAddBusinessModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchEntitlements = async () => {
    try {
      const res = await fetch('/api/tenant/subscription-entitlements');
      if (res.ok) {
        const data: EntitlementsResponse = await res.json();
        setEntitlements(data);
      }
    } catch (err) {
      console.warn('Failed to fetch subscription entitlements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntitlements();

    const handleWorkspaceChanged = () => {
      fetchEntitlements();
    };

    window.addEventListener('tenant_business_type_changed', handleWorkspaceChanged);
    return () => {
      window.removeEventListener('tenant_business_type_changed', handleWorkspaceChanged);
    };
  }, []);

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSwitchWorkspace = async (targetTenantCode: string) => {
    if (!entitlements || switching) return;
    setSwitching(true);
    setDropdownOpen(false);

    try {
      const res = await fetch('/api/tenant/switch-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetTenantCode })
      });

      if (!res.ok) {
        const errData = await res.json();
        alert(errData.message || 'Workspace switch failed');
        return;
      }

      const data = await res.json();

      if (data.token) {
        localStorage.setItem('auth_token', data.token);
        sessionStorage.setItem('auth_token', data.token);
      }
      if (data.tenantId) {
        localStorage.setItem('tenant_id', data.tenantId);
        sessionStorage.setItem('tenant_id', data.tenantId);
      }
      if (data.tenant?.businessType) {
        localStorage.setItem('tenant_business_type', data.tenant.businessType);
        sessionStorage.setItem('tenant_business_type', data.tenant.businessType);
      }

      window.dispatchEvent(
        new CustomEvent('tenant_business_type_changed', {
          detail: {
            businessType: data.tenant?.businessType,
            tenantId: data.tenantId
          }
        })
      );

      await fetchEntitlements();

      // Navigate smoothly back to dashboard
      if (window.location.hash !== '#/' && window.location.hash !== '') {
        window.location.hash = '#/';
      }
    } catch (err) {
      console.error('Error switching workspace:', err);
      alert('Network error while switching workspace');
    } finally {
      setSwitching(false);
    }
  };

  if (loading || !entitlements) {
    return null;
  }

  const { activeWorkspace, activeBusinessId, currentTenant, businesses, userCode } = entitlements;

  const getWorkspaceIcon = (type?: string, className = 'w-3.5 h-3.5') => {
    switch (type) {
      case 'WHOLESALE_DISTRIBUTOR':
        return <Truck className={`${className} text-amber-500`} />;
      case 'HOSPITAL_PHARMACY':
        return <Building2 className={`${className} text-blue-500`} />;
      case 'SUPER_STOCKIST':
        return <Boxes className={`${className} text-indigo-500`} />;
      case 'MANUFACTURING':
        return <Factory className={`${className} text-rose-500`} />;
      case 'SURGICAL_STORE':
        return <ShieldCheck className={`${className} text-emerald-500`} />;
      case 'DOCTOR':
        return <Stethoscope className={`${className} text-teal-600`} />;
      case 'RETAIL_PHARMACY':
      default:
        return <Store className={`${className} text-teal-500`} />;
    }
  };

  const getWorkspaceBadgeColor = (type?: string) => {
    switch (type) {
      case 'WHOLESALE_DISTRIBUTOR':
        return 'bg-amber-100 text-amber-900 border-amber-200';
      case 'HOSPITAL_PHARMACY':
        return 'bg-blue-100 text-blue-900 border-blue-200';
      case 'SUPER_STOCKIST':
        return 'bg-indigo-100 text-indigo-900 border-indigo-200';
      case 'MANUFACTURING':
        return 'bg-rose-100 text-rose-900 border-rose-200';
      case 'SURGICAL_STORE':
        return 'bg-emerald-100 text-emerald-900 border-emerald-200';
      case 'DOCTOR':
        return 'bg-teal-100 text-teal-900 border-teal-300';
      case 'RETAIL_PHARMACY':
      default:
        return 'bg-teal-100 text-teal-900 border-teal-200';
    }
  };

  const getReadableType = (type?: string) => {
    switch (type) {
      case 'WHOLESALE_DISTRIBUTOR': return 'Wholesale';
      case 'HOSPITAL_PHARMACY': return 'Hospital';
      case 'SUPER_STOCKIST': return 'Stockist';
      case 'MANUFACTURING': return 'Manufacturing';
      case 'SURGICAL_STORE': return 'Surgical';
      case 'DOCTOR': return 'Doctor Clinic';
      case 'RETAIL_PHARMACY': return 'Retail';
      default: return 'Store';
    }
  };

  return (
    <>
      <div className="relative shrink-0" ref={dropdownRef}>
        {/* Workspace Switcher Trigger Button */}
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          disabled={switching}
          className={`flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs text-xs font-bold shrink-0 ${
            dropdownOpen
              ? 'bg-slate-100 border-slate-300 ring-2 ring-[#008F91]/20'
              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
          }`}
          title="Switch Business Workspace or Add New Business"
        >
          {/* Sector Icon */}
          <div className="p-1 rounded-lg bg-slate-100 border border-slate-200/60 shrink-0">
            {getWorkspaceIcon(currentTenant.businessType, 'w-3.5 h-3.5')}
          </div>

          {/* Current Business Info */}
          <div className="flex items-center gap-1.5">
            <span className="max-w-[90px] sm:max-w-[130px] md:max-w-[160px] truncate font-black text-slate-900 text-left">
              {currentTenant.businessName}
            </span>
            <span
              className={`hidden sm:inline-flex text-[10px] px-1.5 py-0.2 rounded font-mono font-bold border ${getWorkspaceBadgeColor(
                currentTenant.businessType
              )}`}
            >
              {activeBusinessId || currentTenant.businessId}
            </span>
          </div>

          {/* Dropdown Chevron */}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${
              dropdownOpen ? 'rotate-180 text-teal-600' : ''
            }`}
          />
        </button>

        {/* Dropdown Popover Menu */}
        {dropdownOpen && (
          <div className="fixed left-3 right-3 top-16 sm:absolute sm:inset-auto sm:left-0 sm:top-full sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 py-3 z-50 animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="px-4 pb-2.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Switch Business Workspace
                </p>
                <p className="text-xs font-bold text-slate-800">
                  Account: <span className="font-mono text-[#008F91]">{userCode}</span>
                </p>
              </div>
              <span className="text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full">
                {businesses.length} {businesses.length === 1 ? 'Workspace' : 'Workspaces'}
              </span>
            </div>

            {/* List of Owned Workspaces */}
            <div className="px-2 py-2 max-h-60 overflow-y-auto space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                My Active Businesses
              </p>
              {businesses.map(b => {
                const isActive = b.tenantId === currentTenant.id;
                return (
                  <button
                    key={b.tenantId}
                    onClick={() => handleSwitchWorkspace(b.tenantId)}
                    disabled={switching || isActive}
                    className={`w-full p-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-teal-50/70 border border-teal-200 shadow-2xs'
                        : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
                        {getWorkspaceIcon(b.businessType, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-slate-900 truncate">{b.businessName}</p>
                          <span className="text-[9px] font-bold bg-slate-100 text-slate-600 px-1 rounded uppercase shrink-0">
                            {getReadableType(b.businessType)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500 font-mono">
                          <span className="font-bold text-[#008F91]">{b.businessId}</span>
                          <span>•</span>
                          <span>{b.tenantId}</span>
                        </div>
                      </div>
                    </div>

                    {isActive ? (
                      <span className="p-1 rounded-full bg-[#008F91] text-white shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400 hover:text-slate-700 shrink-0">
                        Switch →
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions Footer */}
            <div className="pt-2 px-3 border-t border-slate-100 space-y-1.5">
              {/* Add Another Business Button */}
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  setIsAddBusinessModalOpen(true);
                }}
                className="w-full px-3 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-amber-200" />
                <span>Add Another Business Workspace (-20% Off)</span>
              </button>

              {/* Inter-Business Transfer (Enabled if user owns 2 or more businesses) */}
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  if (businesses.length < 2) {
                    setIsAddBusinessModalOpen(true);
                  } else {
                    setIsTransferModalOpen(true);
                  }
                }}
                className="w-full px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#008F91]" />
                <span>
                  {businesses.length >= 2
                    ? 'Inter-Business Stock Transfer (STN)'
                    : 'Add 2nd Business to Enable Stock Transfers'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Business Modal */}
      <AddBusinessModal
        isOpen={isAddBusinessModalOpen}
        onClose={() => setIsAddBusinessModalOpen(false)}
        eligibleAdditions={entitlements.eligibleAdditions || []}
        onSuccess={() => fetchEntitlements()}
      />

      {/* Inter-Business Stock Transfer Modal */}
      <InterBusinessTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        businesses={businesses}
        currentTenantId={currentTenant.id}
        onTransferSuccess={() => fetchEntitlements()}
      />

      {/* Legacy Combined Upgrade Modal */}
      <PlanUpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        onUpgradeSuccess={() => fetchEntitlements()}
        currentUserCode={userCode}
      />
    </>
  );
};
