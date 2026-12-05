// PHARMA SEVEN - Windows Desktop (.exe) Exclusive Editable Keyboard-First Shortcut Registry
// Strictly active ONLY inside the Electron Desktop .exe application (never Web or Mobile).

import { useEffect, useState } from 'react';

export function isExeDesktopApp(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).pharmaDesktop?.isElectron);
}

export type ShortcutCategoryId = 'POS_BILLING' | 'POS_CONTROLS' | 'NAVIGATION' | 'RECEIPTS';

export interface ShortcutDefinition {
  id: string;
  category: ShortcutCategoryId;
  label: string;
  howToUse: string;
  defaultCombo: string;
  navTab?: string;
}

export const DESKTOP_SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  // 1. Millisecond POS Checkout
  {
    id: 'pos_bill_thermal',
    category: 'POS_BILLING',
    label: 'Instant Bill + Thermal Receipt',
    howToUse: 'Completes bill in <5ms, clears cart, syncs in background & opens Thermal Receipt.',
    defaultCombo: 'F10'
  },
  {
    id: 'pos_bill_thermal_alt',
    category: 'POS_BILLING',
    label: 'Quick Bill + Thermal (Alt Key)',
    howToUse: 'Alternate fast combo to finish bill in milliseconds & open Thermal print preview.',
    defaultCombo: 'Ctrl+Enter'
  },
  {
    id: 'pos_bill_a4',
    category: 'POS_BILLING',
    label: 'Instant Bill + A4 GST Invoice',
    howToUse: 'Completes bill in <5ms and immediately opens full A4 Tax Invoice.',
    defaultCombo: 'F11'
  },
  {
    id: 'pos_bill_save_only',
    category: 'POS_BILLING',
    label: '0ms Save Bill (No Print Modal)',
    howToUse: 'Saves bill in milliseconds and puts cursor straight back on Barcode for next customer.',
    defaultCombo: 'F12'
  },
  {
    id: 'pos_instant_cash_bill',
    category: 'POS_BILLING',
    label: '1-Key Instant CASH Bill + Print',
    howToUse: 'Sets Cash mode & completes bill in milliseconds + opens Thermal Receipt in 1 keypress.',
    defaultCombo: 'Ctrl+Shift+C'
  },
  {
    id: 'pos_instant_upi_bill',
    category: 'POS_BILLING',
    label: '1-Key Instant UPI Bill + Print',
    howToUse: 'Sets UPI mode & completes bill in milliseconds + opens Thermal Receipt in 1 keypress.',
    defaultCombo: 'Ctrl+Shift+U'
  },
  {
    id: 'pos_reprint_last',
    category: 'POS_BILLING',
    label: 'Reprint Last Completed Bill',
    howToUse: 'Instantly re-opens the Thermal Receipt of your most recent completed bill.',
    defaultCombo: 'Ctrl+Shift+P'
  },

  // 2. 99% Mouse-Free POS Controls
  {
    id: 'pos_focus_barcode',
    category: 'POS_CONTROLS',
    label: 'Jump to POS / Barcode Box',
    howToUse: 'Opens POS from anywhere and focuses Barcode input ready for 1D/2D gun or manual EAN.',
    defaultCombo: 'F2',
    navTab: 'pos'
  },
  {
    id: 'pos_focus_search',
    category: 'POS_CONTROLS',
    label: 'Medicine & Product Search',
    howToUse: 'Focuses product search; use ↑ / ↓ arrows to pick item and Enter to add to cart.',
    defaultCombo: 'F3'
  },
  {
    id: 'pos_focus_customer',
    category: 'POS_CONTROLS',
    label: 'Customer Search (Phone / Name)',
    howToUse: 'Switches to Registered Customer search; use ↑ / ↓ + Enter to select patient.',
    defaultCombo: 'F4'
  },
  {
    id: 'pos_toggle_walkin',
    category: 'POS_CONTROLS',
    label: 'Toggle Walk-In / Registered',
    howToUse: 'Switches instantly between Walk-In counter customer and Registered patient.',
    defaultCombo: 'Alt+W'
  },
  {
    id: 'pos_cycle_payment',
    category: 'POS_CONTROLS',
    label: 'Cycle Payment Mode',
    howToUse: 'Cycles through Cash → UPI → Card → Credit → Split without using mouse.',
    defaultCombo: 'F5'
  },
  {
    id: 'pos_pay_cash',
    category: 'POS_CONTROLS',
    label: 'Select Cash Payment',
    howToUse: 'Instantly sets payment mode to Cash.',
    defaultCombo: 'Alt+C'
  },
  {
    id: 'pos_pay_upi',
    category: 'POS_CONTROLS',
    label: 'Select UPI + Counter QR',
    howToUse: 'Instantly sets payment mode to UPI and displays dynamic store QR.',
    defaultCombo: 'Alt+U'
  },
  {
    id: 'pos_pay_card',
    category: 'POS_CONTROLS',
    label: 'Select Card Payment',
    howToUse: 'Instantly sets payment mode to Card.',
    defaultCombo: 'Alt+D'
  },
  {
    id: 'pos_pay_credit',
    category: 'POS_CONTROLS',
    label: 'Select Credit (Udhaar)',
    howToUse: 'Sets payment mode to Credit for the selected registered customer.',
    defaultCombo: 'Alt+K'
  },
  {
    id: 'pos_focus_cash',
    category: 'POS_CONTROLS',
    label: 'Enter Cash Received Amount',
    howToUse: 'Switches to Cash and focuses Cash Received box to auto-calculate change return.',
    defaultCombo: 'F6'
  },
  {
    id: 'pos_hold_bill',
    category: 'POS_CONTROLS',
    label: 'Hold Active Bill',
    howToUse: 'Parks current cart so you can attend the next customer right away.',
    defaultCombo: 'F7'
  },
  {
    id: 'pos_resume_held',
    category: 'POS_CONTROLS',
    label: 'Resume Latest Held Bill',
    howToUse: 'Restores the most recently held bill back into the active cart.',
    defaultCombo: 'Alt+H'
  },
  {
    id: 'pos_sales_return',
    category: 'POS_CONTROLS',
    label: 'Open Sales Return Modal',
    howToUse: 'Opens Credit Note / Medicine Return lookup by invoice number.',
    defaultCombo: 'F8'
  },
  {
    id: 'pos_clear_cart',
    category: 'POS_CONTROLS',
    label: 'Clear Active Cart',
    howToUse: 'Empties all items in the current POS cart.',
    defaultCombo: 'F9'
  },
  {
    id: 'pos_open_stickers',
    category: 'POS_CONTROLS',
    label: 'Open Barcode Sticker Print Studio',
    howToUse: 'Opens Thermal / A4 Barcode & 2D QR Sticker Print Studio loaded with cart items.',
    defaultCombo: 'Alt+M'
  },
  {
    id: 'pos_cart_prev',
    category: 'POS_CONTROLS',
    label: 'Select Previous Cart Item',
    howToUse: 'Highlights previous row in cart; then press +, -, or Delete to edit qty.',
    defaultCombo: 'Alt+ArrowUp'
  },
  {
    id: 'pos_cart_next',
    category: 'POS_CONTROLS',
    label: 'Select Next Cart Item',
    howToUse: 'Highlights next row in cart; then press +, -, or Delete to edit qty.',
    defaultCombo: 'Alt+ArrowDown'
  },
  {
    id: 'pos_quick_qty',
    category: 'POS_CONTROLS',
    label: 'Exact Qty Multiplier (Fast Type Qty)',
    howToUse: 'Opens exact quantity box on last/selected cart row (type e.g. 10 + Enter). Numpad * also works!',
    defaultCombo: 'Ctrl+Q'
  },
  {
    id: 'pos_focus_discount',
    category: 'POS_CONTROLS',
    label: 'Focus Bill Discount (%)',
    howToUse: 'Jumps directly to Bill Discount % input; type % and press Enter to return to Barcode.',
    defaultCombo: 'Ctrl+D'
  },
  {
    id: 'pos_focus_doctor',
    category: 'POS_CONTROLS',
    label: 'Focus Prescribing Doctor (Schedule H)',
    howToUse: 'Jumps cursor straight to Doctor Search box for Rx medicines.',
    defaultCombo: 'Alt+L'
  },
  {
    id: 'pos_quick_add_1',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #1 (Dolo / Top 1)',
    howToUse: 'Adds the 1st Fast-Moving medicine directly to cart in 0ms without searching.',
    defaultCombo: 'Ctrl+1'
  },
  {
    id: 'pos_quick_add_2',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #2 (Top 2)',
    howToUse: 'Adds the 2nd Fast-Moving medicine directly to cart in 0ms.',
    defaultCombo: 'Ctrl+2'
  },
  {
    id: 'pos_quick_add_3',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #3 (Top 3)',
    howToUse: 'Adds the 3rd Fast-Moving medicine directly to cart in 0ms.',
    defaultCombo: 'Ctrl+3'
  },
  {
    id: 'pos_quick_add_4',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #4 (Top 4)',
    howToUse: 'Adds the 4th Fast-Moving medicine directly to cart in 0ms.',
    defaultCombo: 'Ctrl+4'
  },
  {
    id: 'pos_quick_add_5',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #5 (Top 5)',
    howToUse: 'Adds the 5th Fast-Moving medicine directly to cart in 0ms.',
    defaultCombo: 'Ctrl+5'
  },
  {
    id: 'pos_quick_add_6',
    category: 'POS_CONTROLS',
    label: '1-Key Add Fast Item #6 (Top 6)',
    howToUse: 'Adds the 6th Fast-Moving medicine directly to cart in 0ms.',
    defaultCombo: 'Ctrl+6'
  },

  // 3. Full Software Navigation
  {
    id: 'global_help',
    category: 'NAVIGATION',
    label: 'Open / Edit Shortcut Guide',
    howToUse: 'Opens this Shortcut Customizer & Cheat-Sheet from anywhere in the .exe app.',
    defaultCombo: 'F1'
  },
  {
    id: 'global_command_palette',
    category: 'NAVIGATION',
    label: 'Command Palette (Omni Search)',
    howToUse: 'Search any module, medicine, or action and press Enter to jump.',
    defaultCombo: 'Ctrl+K'
  },
  {
    id: 'global_focus_search',
    category: 'NAVIGATION',
    label: 'Focus Page Search Bar',
    howToUse: 'Press when not typing in a field to jump directly to the current page search bar.',
    defaultCombo: '/'
  },
  {
    id: 'global_add_new',
    category: 'NAVIGATION',
    label: 'Trigger Add / New Entry',
    howToUse: 'Clicks primary Add Medicine / Product, New GRN, or Add Customer button on active page.',
    defaultCombo: 'Alt+N'
  },
  {
    id: 'global_print_page',
    category: 'NAVIGATION',
    label: 'Trigger Page Print / Stickers',
    howToUse: 'Clicks Print Stickers / Print Audit on the active page.',
    defaultCombo: 'Alt+P'
  },
  {
    id: 'nav_dashboard',
    category: 'NAVIGATION',
    label: 'Go to Dashboard',
    howToUse: 'Switches directly to Store Overview & KPIs.',
    defaultCombo: 'Alt+1',
    navTab: 'dashboard'
  },
  {
    id: 'nav_sales',
    category: 'NAVIGATION',
    label: 'Go to Sales Management',
    howToUse: 'Switches directly to Sales Invoices & History.',
    defaultCombo: 'Alt+3',
    navTab: 'sales'
  },
  {
    id: 'nav_purchase',
    category: 'NAVIGATION',
    label: 'Go to Purchase Entry (GRN)',
    howToUse: 'Switches directly to Supplier Purchases & Stock Inward.',
    defaultCombo: 'Alt+4',
    navTab: 'purchase'
  },
  {
    id: 'nav_inventory',
    category: 'NAVIGATION',
    label: 'Go to Inventory & Stock',
    howToUse: 'Switches directly to Live Stock, Audit & Barcode Stickers.',
    defaultCombo: 'Alt+5',
    navTab: 'inventory'
  },
  {
    id: 'nav_medicines',
    category: 'NAVIGATION',
    label: 'Go to Medicine & General Master',
    howToUse: 'Switches directly to Add/Edit Medicines, Cosmetics, Pads, Balms & FMCG.',
    defaultCombo: 'Alt+6',
    navTab: 'medicines'
  },
  {
    id: 'nav_batches',
    category: 'NAVIGATION',
    label: 'Go to Batch & Expiry',
    howToUse: 'Switches directly to Expiry Alerts & FEFO Batches.',
    defaultCombo: 'Alt+7',
    navTab: 'batches'
  },
  {
    id: 'nav_customers',
    category: 'NAVIGATION',
    label: 'Go to Customers Directory',
    howToUse: 'Switches directly to Patients & Credit Ledger.',
    defaultCombo: 'Alt+8',
    navTab: 'customers'
  },
  {
    id: 'nav_suppliers',
    category: 'NAVIGATION',
    label: 'Go to Suppliers',
    howToUse: 'Switches directly to Distributors & Vendors.',
    defaultCombo: 'Alt+9',
    navTab: 'suppliers'
  },
  {
    id: 'nav_accounts',
    category: 'NAVIGATION',
    label: 'Go to Accounts & GST',
    howToUse: 'Switches directly to GSTR-1 / Ledger / Tax Reports.',
    defaultCombo: 'Alt+0',
    navTab: 'accounts'
  },
  {
    id: 'nav_reports',
    category: 'NAVIGATION',
    label: 'Go to Reports & Compliance',
    howToUse: 'Switches directly to Analytics & Audit Reports.',
    defaultCombo: 'Alt+R',
    navTab: 'reports'
  },
  {
    id: 'nav_settings',
    category: 'NAVIGATION',
    label: 'Go to Settings',
    howToUse: 'Switches directly to Store Profile, Printers & Workstation Setup.',
    defaultCombo: 'Alt+S',
    navTab: 'settings'
  },
  {
    id: 'nav_sync',
    category: 'NAVIGATION',
    label: 'Go to Sync Center',
    howToUse: 'Switches directly to Cloud Sync & Offline Vault Queue.',
    defaultCombo: 'Alt+Y',
    navTab: 'sync'
  },

  // 4. Receipt Modal Shortcuts
  {
    id: 'receipt_print',
    category: 'RECEIPTS',
    label: 'Print Open Thermal / A4 Receipt',
    howToUse: 'When Thermal or A4 Receipt preview is open, immediately sends to printer.',
    defaultCombo: 'P'
  }
];

const CUSTOM_SHORTCUTS_STORAGE_KEY = 'pharmaseven_exe_custom_shortcuts_v1';
const SHORTCUTS_UPDATED_EVENT = 'pharmaseven-exe-shortcuts-updated';

export type ShortcutMap = Record<string, string>;

export function getDefaultShortcutMap(): ShortcutMap {
  const map: ShortcutMap = {};
  for (const def of DESKTOP_SHORTCUT_DEFINITIONS) {
    map[def.id] = def.defaultCombo;
  }
  return map;
}

export function getShortcutMap(): ShortcutMap {
  const defaults = getDefaultShortcutMap();
  try {
    const raw = localStorage.getItem(CUSTOM_SHORTCUTS_STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === 'object') {
      return { ...defaults, ...saved };
    }
  } catch {
    // ignore corrupt storage
  }
  return defaults;
}

export function getCustomShortcutsOverrides(): ShortcutMap {
  try {
    const raw = localStorage.getItem(CUSTOM_SHORTCUTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveCustomShortcut(id: string, combo: string): ShortcutMap {
  const overrides = getCustomShortcutsOverrides();
  const def = DESKTOP_SHORTCUT_DEFINITIONS.find((d) => d.id === id);
  if (def && def.defaultCombo === combo) {
    delete overrides[id];
  } else {
    overrides[id] = combo;
  }
  try {
    localStorage.setItem(CUSTOM_SHORTCUTS_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
  const next = getShortcutMap();
  window.dispatchEvent(new CustomEvent(SHORTCUTS_UPDATED_EVENT, { detail: next }));
  return next;
}

export function resetSingleShortcutToDefault(id: string): ShortcutMap {
  const overrides = getCustomShortcutsOverrides();
  delete overrides[id];
  try {
    localStorage.setItem(CUSTOM_SHORTCUTS_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
  const next = getShortcutMap();
  window.dispatchEvent(new CustomEvent(SHORTCUTS_UPDATED_EVENT, { detail: next }));
  return next;
}

export function resetAllShortcutsToDefault(): ShortcutMap {
  try {
    localStorage.removeItem(CUSTOM_SHORTCUTS_STORAGE_KEY);
  } catch {
    // ignore
  }
  const next = getDefaultShortcutMap();
  window.dispatchEvent(new CustomEvent(SHORTCUTS_UPDATED_EVENT, { detail: next }));
  return next;
}

export function subscribeShortcutMap(cb: (map: ShortcutMap) => void): () => void {
  const handler = () => cb(getShortcutMap());
  window.addEventListener(SHORTCUTS_UPDATED_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(SHORTCUTS_UPDATED_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function useDesktopShortcutMap(): ShortcutMap {
  const [map, setMap] = useState<ShortcutMap>(() => getShortcutMap());
  useEffect(() => {
    return subscribeShortcutMap(setMap);
  }, []);
  return map;
}

export function getTabShortcutLabels(map: ShortcutMap): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const def of DESKTOP_SHORTCUT_DEFINITIONS) {
    if (def.navTab && map[def.id]) {
      labels[def.navTab] = map[def.id];
      if (def.navTab === 'pos') labels['wholesale_pos'] = map[def.id];
      if (def.navTab === 'sales') labels['b2b_orders'] = map[def.id];
    }
  }
  return labels;
}

const MODIFIER_ONLY_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock', 'NumLock']);

function normalizeKeyToken(rawKey: string): string {
  if (!rawKey) return '';
  if (rawKey === ' ') return 'Space';
  if (/^F\d{1,2}$/i.test(rawKey)) return rawKey.toUpperCase();
  if (rawKey.length === 1) return rawKey.toUpperCase();
  return rawKey;
}

/**
 * Converts a live KeyboardEvent into a canonical shortcut string (e.g. "Ctrl+Shift+B", "Alt+1", "F10").
 * Returns null if only a modifier key was pressed.
 */
export function formatKeyboardEventToCombo(e: KeyboardEvent): string | null {
  if (MODIFIER_ONLY_KEYS.has(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const keyTok = normalizeKeyToken(e.key);
  if (!keyTok) return null;
  parts.push(keyTok);
  return parts.join('+');
}

/**
 * Checks whether a KeyboardEvent exactly matches a canonical shortcut combo string.
 */
export function matchesShortcut(e: KeyboardEvent, combo?: string): boolean {
  if (!combo) return false;
  const tokens = combo.split('+').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) return false;

  const needCtrl = tokens.some((t) => t.toLowerCase() === 'ctrl' || t.toLowerCase() === 'cmd');
  const needAlt = tokens.some((t) => t.toLowerCase() === 'alt');
  const needShift = tokens.some((t) => t.toLowerCase() === 'shift');
  const mainKey = tokens[tokens.length - 1];

  if (Boolean(e.ctrlKey || e.metaKey) !== needCtrl) return false;
  if (Boolean(e.altKey) !== needAlt) return false;

  // For single-character non-alphanumeric keys like '/' or '+', don't fail if Shift was used to type them
  const isSymbolKey = mainKey.length === 1 && !/^[A-Z0-9]$/i.test(mainKey);
  if (!isSymbolKey && Boolean(e.shiftKey) !== needShift) return false;
  if (isSymbolKey && needShift && !e.shiftKey) return false;

  const pressed = normalizeKeyToken(e.key);
  return pressed.toLowerCase() === mainKey.toLowerCase();
}
