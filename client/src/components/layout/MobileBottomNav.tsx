import React from 'react';
import {
  LayoutDashboard,
  ReceiptText,
  Boxes,
  Users,
  Menu,
  Stethoscope,
  FileSpreadsheet
} from 'lucide-react';
import { useAuth, getTabPermission } from '../../context/AuthContext';

interface MobileBottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenMobileMenu: () => void;
  isDistributor?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentTab,
  setCurrentTab,
  onOpenMobileMenu,
  isDistributor = false
}) => {
  const businessType =
    localStorage.getItem('tenant_business_type') ||
    sessionStorage.getItem('tenant_business_type') ||
    (isDistributor ? 'WHOLESALE_DISTRIBUTOR' : 'RETAIL_PHARMACY');

  const retailItems = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'pos', label: 'Fast POS', icon: ReceiptText, isPrimary: true },
    { id: 'inventory', label: 'Stock', icon: Boxes },
    { id: 'customers', label: 'Patients', icon: Users },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true }
  ];

  const distributorItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'wholesale_pos', label: 'Fast Bill', icon: ReceiptText, isPrimary: true },
    { id: 'b2b_orders', label: 'B2B Orders', icon: Boxes },
    { id: 'inventory', label: 'Stock', icon: FileSpreadsheet },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true }
  ];

  const doctorItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'new_rx', label: 'Digital Rx', icon: Stethoscope, isPrimary: true },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'prescriptions', label: 'History', icon: FileSpreadsheet },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true }
  ];

  const stockistItems = [
    { id: 'dashboard', label: 'Depot', icon: LayoutDashboard },
    { id: 'b2b_orders', label: 'Dispatch', icon: Boxes, isPrimary: true },
    { id: 'inventory', label: 'Stock', icon: FileSpreadsheet },
    { id: 'retailers', label: 'Distributors', icon: Users },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true }
  ];

  let baseItems = retailItems;
  if (businessType === 'WHOLESALE_DISTRIBUTOR' || isDistributor) baseItems = distributorItems;
  else if (businessType === 'DOCTOR') baseItems = doctorItems;
  else if (businessType === 'SUPER_STOCKIST') baseItems = stockistItems;

  const { hasPermission } = useAuth();
  const items = baseItems.filter(item => item.isAction || hasPermission(getTabPermission(item.id)));

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:hidden pb-[env(safe-area-inset-bottom,0px)]"
      aria-label="Mobile Navigation Bar"
    >
      <div className="flex items-center justify-around h-16 px-1 max-w-xl mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          if (item.isAction) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={onOpenMobileMenu}
                className="flex-1 flex flex-col items-center justify-center py-1 text-slate-600 hover:text-[#008F91] transition-colors cursor-pointer min-h-[48px] min-w-[44px]"
                aria-label="Open Full Navigation Menu"
              >
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center mb-0.5">
                  <Menu className="w-4 h-4 text-slate-700" />
                </div>
                <span className="text-[10px] font-bold tracking-tight">More</span>
              </button>
            );
          }

          if (item.isPrimary) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentTab(item.id)}
                className="flex-1 flex flex-col items-center justify-center py-1 cursor-pointer min-h-[48px] min-w-[44px] -mt-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#003F46] to-[#008F91] text-white flex items-center justify-center shadow-md shadow-teal-900/20 active:scale-95 transition-transform border-2 border-white">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black text-[#003F46] mt-0.5 truncate max-w-full px-0.5">{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentTab(item.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors cursor-pointer min-h-[48px] min-w-[44px] ${
                isActive ? 'text-[#008F91] font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-[#008F91]' : 'text-slate-400'}`} />
              <span className="text-[10px] tracking-tight truncate max-w-full px-0.5">{item.label}</span>
              {isActive && <div className="w-1 h-1 rounded-full bg-[#008F91] mt-0.5" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
