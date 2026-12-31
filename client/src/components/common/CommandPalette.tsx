// PHARMA SEVEN - Universal Command Palette (Ctrl + K)
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  ShoppingCart,
  FileText,
  Boxes,
  Users,
  Shield,
  ArrowRightLeft,
  Settings,
  Pill,
  Sparkles,
  Laptop,
  Activity,
  HardDrive,
  KeyRound,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Truck,
  Layers,
  Webhook,
  X,
  CornerDownLeft
} from 'lucide-react';
import { useAuth, getTabPermission } from '../../context/AuthContext';

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  category: 'NAVIGATION' | 'SUPER_ADMIN' | 'ACTION' | 'MEDICINE' | 'CLIENT';
  icon: any;
  action: () => void;
  badge?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: string) => void;
  onOpenAddBusinessModal?: () => void;
  onOpenTransferModal?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
  onOpenAddBusinessModal,
  onOpenTransferModal
}) => {
  const { activeRole, hasPermission } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [remoteResults, setRemoteResults] = useState<{ medicines: any[]; tenants: [] }>({ medicines: [], tenants: [] });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Omni-search API query debounced
  useEffect(() => {
    if (!query.trim()) {
      setRemoteResults({ medicines: [], tenants: [] });
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/super-admin/search/omni?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (data.success && data.results) {
          setRemoteResults({
            medicines: data.results.medicines || [],
            tenants: data.results.tenants || []
          });
        }
      } catch (err) {
        console.error('Omni-search error:', err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  // Static items across the platform
  const staticItems: CommandItem[] = [
    // Client ERP Navigation
    {
      id: 'nav-pos',
      title: 'Retail Counter POS Billing',
      subtitle: 'Instant barcode billing, schedule H check, patient invoice',
      category: 'NAVIGATION',
      icon: ShoppingCart,
      badge: 'POS',
      action: () => {
        if (onNavigateTab) onNavigateTab('pos');
        else window.location.hash = '#/pos';
        onClose();
      }
    },
    {
      id: 'nav-wholesale-pos',
      title: 'Wholesale B2B Counter POS',
      subtitle: 'Form 20B/21B wholesale billing, PTR schemes, credit khata & stickers',
      category: 'NAVIGATION',
      icon: Truck,
      badge: 'B2B POS',
      action: () => {
        if (onNavigateTab) onNavigateTab('wholesale_pos');
        else window.location.hash = '#/wholesale_pos';
        onClose();
      }
    },
    {
      id: 'nav-b2b-orders',
      title: 'B2B Wholesale Orders & Dispatch',
      subtitle: 'Accept chemist orders, allocate FEFO batches, dispatch e-Way bills',
      category: 'NAVIGATION',
      icon: Layers,
      badge: 'B2B',
      action: () => {
        if (onNavigateTab) onNavigateTab('b2b_orders');
        onClose();
      }
    },
    {
      id: 'nav-medicines-master',
      title: 'Medicine Master & Barcode Stickers',
      subtitle: 'Add/edit medicines, HSN, GST, multi-select barcode & 2D QR sticker printing',
      category: 'NAVIGATION',
      icon: Pill,
      badge: 'Stickers',
      action: () => {
        if (onNavigateTab) onNavigateTab('medicines');
        onClose();
      }
    },
    {
      id: 'nav-inventory',
      title: 'Medicine Inventory & Batches',
      subtitle: 'Stock levels, expiry audit, rack locations, batch master',
      category: 'NAVIGATION',
      icon: Boxes,
      badge: 'Stock',
      action: () => {
        if (onNavigateTab) onNavigateTab('inventory');
        else window.location.hash = '#/inventory';
        onClose();
      }
    },
    {
      id: 'nav-purchases',
      title: 'Purchase Inward & GRN',
      subtitle: 'Inward distributor invoices, PTR/PTS calculation, batch entry',
      category: 'NAVIGATION',
      icon: FileSpreadsheet,
      action: () => {
        if (onNavigateTab) onNavigateTab('purchases');
        else window.location.hash = '#/purchases';
        onClose();
      }
    },
    {
      id: 'nav-sales',
      title: 'Sales & Invoice Ledger',
      subtitle: 'View historical bills, credit notes, sales returns, thermal prints',
      category: 'NAVIGATION',
      icon: FileText,
      action: () => {
        if (onNavigateTab) onNavigateTab('sales');
        else window.location.hash = '#/sales';
        onClose();
      }
    },
    {
      id: 'nav-compliance',
      title: 'Schedule H / H1 Statutory Registers',
      subtitle: 'Mandatory prescription drug registers for FDA inspection',
      category: 'NAVIGATION',
      icon: CheckCircle2,
      badge: 'CDSCO',
      action: () => {
        if (onNavigateTab) onNavigateTab('compliance');
        else window.location.hash = '#/compliance';
        onClose();
      }
    },
    {
      id: 'nav-reports',
      title: 'Reports & GST Analytics (GSTR-1 / 3B)',
      subtitle: 'Turnover, profit analysis, tax audit, HSN summaries',
      category: 'NAVIGATION',
      icon: Activity,
      action: () => {
        if (onNavigateTab) onNavigateTab('reports');
        else window.location.hash = '#/reports';
        onClose();
      }
    },

    // Quick Actions
    {
      id: 'act-transfer',
      title: 'Inter-Business Stock Transfer (STN)',
      subtitle: 'Internal movement between Retail, Wholesale, Hospital workspaces',
      category: 'ACTION',
      icon: ArrowRightLeft,
      badge: 'STN',
      action: () => {
        if (onOpenTransferModal) onOpenTransferModal();
        else window.dispatchEvent(new CustomEvent('open-inter-business-transfer-modal'));
        onClose();
      }
    },
    {
      id: 'act-add-business',
      title: 'Add Another Business Workspace',
      subtitle: 'Activate Wholesale, Hospital, Stockist or Manufacturing with 20% discount',
      category: 'ACTION',
      icon: Building2,
      badge: '+ Business',
      action: () => {
        if (onOpenAddBusinessModal) onOpenAddBusinessModal();
        else window.dispatchEvent(new CustomEvent('open-add-business-modal'));
        onClose();
      }
    },

    // Super Admin 20-Module Quick Launchers
    {
      id: 'sa-overview',
      title: 'Super Admin: Master Overview',
      subtitle: 'Platform statistics, live tenants, active licenses, ARR metrics',
      category: 'SUPER_ADMIN',
      icon: Shield,
      badge: 'Root',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-clients',
      title: 'Super Admin: Client 360 & Profiles',
      subtitle: '150+ client accounts, sector filters, manual trial onboarding',
      category: 'SUPER_ADMIN',
      icon: Users,
      badge: 'Admin',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-licenses',
      title: 'Super Admin: License Vault & HMAC Keys',
      subtitle: 'HMAC-SHA256 license issuance, offline activation, extensions',
      category: 'SUPER_ADMIN',
      icon: KeyRound,
      badge: 'License',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-compliance',
      title: 'Super Admin: Regulatory Compliance Center',
      subtitle: 'CDSCO statutory registers, Form 20B/21B drug license expiries',
      category: 'SUPER_ADMIN',
      icon: Shield,
      badge: 'CDSCO',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-sync',
      title: 'Super Admin: Offline Edge Sync Telemetry',
      subtitle: 'Distributed edge node heartbeat, lag, and conflict rates',
      category: 'SUPER_ADMIN',
      icon: HardDrive,
      badge: 'Edge Sync',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-infrastructure',
      title: 'Super Admin: Data Vault & Infrastructure Health',
      subtitle: 'Cloud connection pools, memory consumption, cache hit ratios',
      category: 'SUPER_ADMIN',
      icon: Laptop,
      badge: 'Cloud-Core',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-webhooks',
      title: 'Super Admin: API & Integration Webhooks',
      subtitle: 'Tally Prime, WhatsApp Business API, CDSCO mirror connectors',
      category: 'SUPER_ADMIN',
      icon: Webhook,
      badge: 'API',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    },
    {
      id: 'sa-releases',
      title: 'Super Admin: Software Release Center',
      subtitle: 'Desktop edge client v2.4.1 installers, auto-updates, changelogs',
      category: 'SUPER_ADMIN',
      icon: Download,
      badge: 'v2.4.1',
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    }
  ];

  // Dynamic remote items (Medicines and Tenants)
  const remoteItems: CommandItem[] = [
    ...remoteResults.medicines.map((m: any) => ({
      id: `med-${m.id}`,
      title: m.name,
      subtitle: `${m.genericName || 'Formulation'} • ${m.category} • ${m.prescriptionCategory || 'OTC'}`,
      category: 'MEDICINE' as const,
      icon: Pill,
      badge: m.prescriptionCategory || 'Drug',
      action: () => {
        if (onNavigateTab) onNavigateTab('inventory');
        else window.location.hash = '#/inventory';
        onClose();
      }
    })),
    ...remoteResults.tenants.map((t: any) => ({
      id: `tenant-${t.id}`,
      title: t.businessName,
      subtitle: `${t.tenantCode} • ${t.businessType?.replace(/_/g, ' ')} • ${t.city || 'India'}`,
      category: 'CLIENT' as const,
      icon: Building2,
      badge: t.tenantCode,
      action: () => {
        window.location.hash = '#/super-admin';
        onClose();
      }
    }))
  ];

  // Filter static items by role/permission first, then by search query
  const permittedStatic = staticItems.filter(item => {
    if (item.category === 'SUPER_ADMIN') {
      return activeRole === 'Super Admin';
    }
    if (item.id === 'act-add-business') {
      return activeRole === 'Owner' || activeRole === 'Super Admin';
    }
    if (item.id === 'act-transfer') {
      return hasPermission('inventory');
    }
    const navTabMap: Record<string, string> = {
      'nav-pos': 'pos',
      'nav-wholesale-pos': 'wholesale_pos',
      'nav-b2b-orders': 'b2b_orders',
      'nav-medicines-master': 'medicines',
      'nav-inventory': 'inventory',
      'nav-purchases': 'purchases',
      'nav-sales': 'sales',
      'nav-compliance': 'compliance',
      'nav-reports': 'reports'
    };
    const targetTab = navTabMap[item.id];
    return targetTab ? hasPermission(getTabPermission(targetTab)) : true;
  });

  const filteredStatic = permittedStatic.filter(item => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
      item.category.toLowerCase().includes(q) ||
      (item.badge && item.badge.toLowerCase().includes(q))
    );
  });

  const allItems = [...remoteItems, ...filteredStatic];

  // Keyboard navigation inside palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1 < allItems.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 >= 0 ? prev - 1 : allItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (allItems[selectedIndex]) {
          allItems[selectedIndex].action();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, allItems, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-teal-500/30 overflow-hidden flex flex-col max-h-[80vh] transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 bg-slate-50/70">
          <Search className="w-5 h-5 text-teal-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command, search medicines, clients, or jump to module..."
            className="flex-1 bg-transparent border-none text-slate-800 placeholder-slate-400 text-sm focus:outline-none"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                setRemoteResults({ medicines: [], tenants: [] });
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1">
            <kbd className="px-2 py-0.5 text-[10px] font-semibold text-slate-500 bg-slate-200/80 rounded border border-slate-300 shadow-sm">
              ESC
            </kbd>
          </div>
        </div>

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1 divide-y divide-slate-100 max-h-[60vh]">
          {loading && (
            <div className="flex items-center justify-center py-6 gap-2 text-xs text-teal-700">
              <div className="w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
              <span>Searching central drug registry & tenants...</span>
            </div>
          )}

          {allItems.length === 0 && !loading && (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Sparkles className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-sm font-medium">No results matching "{query}"</p>
              <p className="text-xs text-slate-400">Try searching for "POS", "paracetamol", "transfer", or "license"</p>
            </div>
          )}

          {allItems.map((item, idx) => {
            const Icon = item.icon;
            const isSelected = idx === selectedIndex;

            return (
              <div
                key={item.id}
                onClick={() => item.action()}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left cursor-pointer transition-colors ${
                  isSelected ? 'bg-teal-50 border border-teal-300 shadow-sm' : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#008F91] text-white shadow' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold truncate ${isSelected ? 'text-teal-900' : 'text-slate-800'}`}>
                        {item.title}
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                            isSelected ? 'bg-teal-200 text-teal-800' : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.subtitle && (
                      <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <div className="flex items-center gap-1 text-[10px] text-teal-700 font-semibold shrink-0 ml-2">
                    <span>Select</span>
                    <CornerDownLeft className="w-3 h-3" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer shortcuts hint */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-300 text-[10px] font-mono shadow-xs">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-300 text-[10px] font-mono shadow-xs">↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-300 text-[10px] font-mono shadow-xs">↵</kbd>
              <span>to select</span>
            </span>
          </div>
          <span className="text-[10px] font-medium text-teal-700">
            PHARMA SEVEN Enterprise Quick Command
          </span>
        </div>
      </div>
    </div>
  );
};
