import React from 'react';
import {
  LayoutDashboard,
  ReceiptText,
  Boxes,
  Users,
  Menu,
  Truck,
  PlusCircle
} from 'lucide-react';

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
  const retailItems = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'pos', label: 'Fast POS', icon: ReceiptText, isPrimary: true },
    { id: 'inventory', label: 'Stock', icon: Boxes },
    { id: 'customers', label: 'Patients', icon: Users },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true },
  ];

  const distributorItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'b2b_orders', label: 'B2B Orders', icon: Boxes, isPrimary: true },
    { id: 'catalog', label: 'PTR Catalog', icon: ReceiptText },
    { id: 'retailers', label: 'Chemists', icon: Users },
    { id: '__menu__', label: 'More', icon: Menu, isAction: true },
  ];

  const items = isDistributor ? distributorItems : retailItems;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] md:hidden pb-[env(safe-area-inset-bottom,0px)]"
      aria-label="Mobile Navigation Bar"
    >
      <div className="flex items-center justify-around h-15 px-1 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          if (item.isAction) {
            return (
              <button
                key={item.id}
                onClick={onOpenMobileMenu}
                className="flex-1 flex flex-col items-center justify-center py-1 text-slate-600 hover:text-[#008F91] transition-colors cursor-pointer min-h-[48px]"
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
                onClick={() => setCurrentTab(item.id)}
                className="flex-1 flex flex-col items-center justify-center py-1 cursor-pointer min-h-[48px] -mt-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#003F46] to-[#008F91] text-white flex items-center justify-center shadow-md shadow-teal-900/20 active:scale-95 transition-transform border-2 border-white">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black text-[#003F46] mt-0.5">{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors cursor-pointer min-h-[48px] ${
                isActive ? 'text-[#008F91] font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-[#008F91]' : 'text-slate-400'}`} />
              <span className="text-[10px] tracking-tight">{item.label}</span>
              {isActive && (
                <div className="w-1 h-1 rounded-full bg-[#008F91] mt-0.5" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
