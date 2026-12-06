// PHARMA SEVEN - Advanced Customizable Barcode & 2D QR Sticker Print Studio
// Supports Thermal Rolls (38x25, 50x25, 50x30, 60x40, 2-Up), A4 Sticker Sheets (24/40/65),
// Custom mm Sizes, Skip Used A4 Slots, Multi-Select Catalog Queue, 1D Code-128 / EAN-13 / Code-39,
// 2D GS1 QR, Page-by-Page Live Preview & Exact-mm Print Engine.

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Printer,
  X,
  Plus,
  Minus,
  Trash2,
  Search,
  Sliders,
  QrCode,
  Barcode,
  LayoutGrid,
  Check,
  RotateCcw,
  Sparkles,
  Download,
  ZoomIn,
  ZoomOut,
  Copy,
  Layers,
  ChevronLeft,
  ChevronRight,
  Wand2,
  ListChecks,
  AlertTriangle
} from 'lucide-react';
import {
  RealBarcodeSvg,
  generate1DBarcodeSvgMarkup,
  generate2DQrDataUrl,
  buildSmart2DPayload,
  generateValidEan13,
  isValidEan13,
  resolveSafeBarcodeFormat,
  type BarcodeFormatMode
} from '../../utils/barcodeGenerator';

export interface PrintableBarcodeItem {
  id: string;
  name: string;
  genericName?: string;
  barcode: string;
  batchNumber?: string;
  expiryDate?: string;
  mrp: number;
  sellingPrice?: number;
  rackNumber?: string;
  stockQty?: number;
  copies: number;
}

export type StickerPresetId =
  | 'thermal-50x25'
  | 'thermal-38x25'
  | 'thermal-50x30'
  | 'thermal-2up-50x25'
  | 'thermal-60x40'
  | 'a4-24'
  | 'a4-40'
  | 'a4-65'
  | 'custom';

export type StickerSymbology = '1D' | '2D_QR' | 'COMBO';
export type StickerBorderStyle = 'none' | 'dashed' | 'solid';

export interface StickerLayoutPrefs {
  presetId: StickerPresetId;
  paperKind: 'thermal' | 'a4';
  widthMm: number;
  heightMm: number;
  columns: number;
  gapXMm: number;
  gapYMm: number;
  pageMarginMm: number;
  skipOffset: number;
  symbology: StickerSymbology;
  barcodeFormat: BarcodeFormatMode;
  encodeGs1InQr: boolean;
  showStoreName: boolean;
  customHeader: string;
  showProductName: boolean;
  showGeneric: boolean;
  showBatch: boolean;
  showExpiry: boolean;
  showMrp: boolean;
  showSellingPrice: boolean;
  showRack: boolean;
  showBarcodeText: boolean;
  borderStyle: StickerBorderStyle;
  fontScalePct: number; // 75 - 130
  barcodeHeightPx: number; // 16 - 52
}

export const STICKER_PRESETS: Array<{
  id: StickerPresetId;
  label: string;
  desc: string;
  paperKind: 'thermal' | 'a4';
  widthMm: number;
  heightMm: number;
  columns: number;
  gapXMm: number;
  gapYMm: number;
  pageMarginMm: number;
  borderStyle: StickerBorderStyle;
}> = [
  {
    id: 'thermal-50x25',
    label: '50 × 25 mm (Thermal 1-Up)',
    desc: 'Standard Indian Pharmacy Roll',
    paperKind: 'thermal',
    widthMm: 50,
    heightMm: 25,
    columns: 1,
    gapXMm: 0,
    gapYMm: 2,
    pageMarginMm: 1,
    borderStyle: 'none'
  },
  {
    id: 'thermal-38x25',
    label: '38 × 25 mm (Compact 1-Up)',
    desc: 'Small Strip / Bottle Label',
    paperKind: 'thermal',
    widthMm: 38,
    heightMm: 25,
    columns: 1,
    gapXMm: 0,
    gapYMm: 2,
    pageMarginMm: 1,
    borderStyle: 'none'
  },
  {
    id: 'thermal-50x30',
    label: '50 × 30 mm (Detailed 1-Up)',
    desc: 'Extra Space for Salt & Rate',
    paperKind: 'thermal',
    widthMm: 50,
    heightMm: 30,
    columns: 1,
    gapXMm: 0,
    gapYMm: 2,
    pageMarginMm: 1,
    borderStyle: 'none'
  },
  {
    id: 'thermal-2up-50x25',
    label: '50 × 25 mm (2-Up Twin Roll)',
    desc: '2 Stickers Side-by-Side (104mm)',
    paperKind: 'thermal',
    widthMm: 50,
    heightMm: 25,
    columns: 2,
    gapXMm: 2,
    gapYMm: 2,
    pageMarginMm: 1,
    borderStyle: 'none'
  },
  {
    id: 'thermal-60x40',
    label: '60 × 40 mm (Box / Carton)',
    desc: 'Large Box & 2D QR Label',
    paperKind: 'thermal',
    widthMm: 60,
    heightMm: 40,
    columns: 1,
    gapXMm: 0,
    gapYMm: 2,
    pageMarginMm: 1.5,
    borderStyle: 'none'
  },
  {
    id: 'a4-24',
    label: 'A4 Sheet – 24 Labels (3 × 8)',
    desc: '63.5 × 33.9 mm per sticker',
    paperKind: 'a4',
    widthMm: 63.5,
    heightMm: 33.9,
    columns: 3,
    gapXMm: 2,
    gapYMm: 1.5,
    pageMarginMm: 7,
    borderStyle: 'dashed'
  },
  {
    id: 'a4-40',
    label: 'A4 Sheet – 40 Labels (4 × 10)',
    desc: '48.5 × 25.4 mm per sticker',
    paperKind: 'a4',
    widthMm: 48.5,
    heightMm: 25.4,
    columns: 4,
    gapXMm: 1.5,
    gapYMm: 2,
    pageMarginMm: 5.5,
    borderStyle: 'dashed'
  },
  {
    id: 'a4-65',
    label: 'A4 Sheet – 65 Labels (5 × 13)',
    desc: '38.1 × 20.8 mm per sticker',
    paperKind: 'a4',
    widthMm: 38.1,
    heightMm: 20.8,
    columns: 5,
    gapXMm: 1.5,
    gapYMm: 1,
    pageMarginMm: 5.5,
    borderStyle: 'dashed'
  }
];

const PREFS_STORAGE_KEY = 'pharmaseven_label_studio_prefs_v2';
const LEGACY_PREFS_STORAGE_KEY = 'pharmaseven_label_studio_prefs_v1';
const PRINT_FRAME_ID = 'pharmaseven-barcode-print-iframe';

export const DEFAULT_LABEL_PREFS: StickerLayoutPrefs = {
  presetId: 'thermal-50x25',
  paperKind: 'thermal',
  widthMm: 50,
  heightMm: 25,
  columns: 1,
  gapXMm: 0,
  gapYMm: 2,
  pageMarginMm: 1,
  skipOffset: 0,
  symbology: '1D',
  barcodeFormat: 'CODE128',
  encodeGs1InQr: true,
  showStoreName: true,
  customHeader: '',
  showProductName: true,
  showGeneric: false,
  showBatch: true,
  showExpiry: true,
  showMrp: true,
  showSellingPrice: false,
  showRack: false,
  showBarcodeText: true,
  borderStyle: 'none',
  fontScalePct: 100,
  barcodeHeightPx: 30
};

export interface GridMetrics {
  rowsPerPage: number;
  slotsPerPage: number;
  pageWidthMm: number;
  pageHeightMm: number;
}

export function computeStickerGridMetrics(prefs: StickerLayoutPrefs): GridMetrics {
  const cols = Math.max(1, Math.min(8, Math.round(prefs.columns || 1)));
  if (prefs.paperKind === 'a4') {
    const safeMargin = Math.max(2, Math.min(20, prefs.pageMarginMm || 5));
    const usableH = 297 - 2 * safeMargin;
    const stepY = Math.max(12, prefs.heightMm) + Math.max(0, prefs.gapYMm);
    const rowsPerPage = Math.max(1, Math.floor((usableH + Math.max(0, prefs.gapYMm) + 0.05) / stepY));
    return {
      rowsPerPage,
      slotsPerPage: cols * rowsPerPage,
      pageWidthMm: 210,
      pageHeightMm: 297
    };
  }
  const margin = Math.max(0, prefs.pageMarginMm || 0);
  const pageWidthMm = cols * prefs.widthMm + Math.max(0, cols - 1) * prefs.gapXMm + margin * 2;
  const pageHeightMm = prefs.heightMm + margin * 2;
  return {
    rowsPerPage: 1,
    slotsPerPage: cols,
    pageWidthMm,
    pageHeightMm
  };
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatExpiryShort(exp?: string): string {
  const s = (exp || '').trim();
  if (!s) return '12/28';
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(s)) {
    return `${s.slice(5, 7)}/${s.slice(2, 4)}`;
  }
  // Fix legacy inverted YY-MM slices such as '27-05' -> '05/27'
  if (/^\d{2}-\d{2}$/.test(s)) {
    const [a, b] = s.split('-');
    if (Number(b) >= 1 && Number(b) <= 12) return `${b}/${a}`;
    return `${a}/${b}`;
  }
  return s;
}

function normalizeQueueEntry(raw: Partial<PrintableBarcodeItem> & { id: string; name: string }, index = 0): PrintableBarcodeItem {
  const cleanCode = (raw.barcode || '').trim() || generateValidEan13(`${raw.id}${index}`);
  return {
    id: raw.id,
    name: raw.name || 'Medicine Label',
    genericName: raw.genericName,
    barcode: cleanCode,
    batchNumber: (raw.batchNumber || 'BAT26B01').trim(),
    expiryDate: formatExpiryShort(raw.expiryDate),
    mrp: Number(raw.mrp || 0),
    sellingPrice: raw.sellingPrice != null ? Number(raw.sellingPrice) : undefined,
    rackNumber: raw.rackNumber,
    stockQty: raw.stockQty != null ? Number(raw.stockQty) : undefined,
    copies: Math.min(500, Math.max(1, Math.round(Number(raw.copies) || 1)))
  };
}

export interface StickerCatalogItem {
  id: string;
  name: string;
  genericName?: string;
  barcode?: string;
  batchNumber?: string;
  expiryDate?: string;
  mrp: number;
  sellingPrice?: number;
  rackNumber?: string;
  stockQty?: number;
}

interface BarcodeLabelPrintStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
  initialItems?: PrintableBarcodeItem[];
  catalogItems?: StickerCatalogItem[];
}

type StudioTab = 'queue' | 'layout' | 'design';
type StickerSlot = { kind: 'blank'; slotKey: string } | { kind: 'sticker'; item: PrintableBarcodeItem; slotKey: string };

export const BarcodeLabelPrintStudioModal: React.FC<BarcodeLabelPrintStudioModalProps> = ({
  isOpen,
  onClose,
  storeName = 'SAI SAMARTH MEDICAL',
  initialItems = [],
  catalogItems = []
}) => {
  const [prefs, setPrefs] = useState<StickerLayoutPrefs>(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY) || localStorage.getItem(LEGACY_PREFS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_LABEL_PREFS, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_LABEL_PREFS;
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('queue');
  const [queue, setQueue] = useState<PrintableBarcodeItem[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<Set<string>>(new Set());
  const [catalogFilterMode, setCatalogFilterMode] = useState<'all' | 'in_stock' | 'low_stock'>('all');
  const [bulkCopiesInput, setBulkCopiesInput] = useState<string>('10');
  const [previewZoom, setPreviewZoom] = useState<number>(1.1);
  const [previewPageIdx, setPreviewPageIdx] = useState<number>(0);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [isPrinting, setIsPrinting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const wasOpenRef = useRef(false);

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3200);
  };

  // Persist user preferences whenever changed
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  // Seed queue ONLY on closed -> open transition (prevents parent re-renders or clocks from wiping user selections)
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setPreviewPageIdx(0);
    setSelectedCatalogIds(new Set());
    setCatalogSearch('');

    if (initialItems.length > 0) {
      const seenIds = new Set<string>();
      const seeded = initialItems.map((it, idx) => {
        let uid = it.id || `LBL-${idx}`;
        if (seenIds.has(uid)) uid = `${uid}__${idx}`;
        seenIds.add(uid);
        return normalizeQueueEntry({ ...it, id: uid }, idx);
      });
      setQueue(seeded);
      setActiveTab('queue');
      setShowCatalogPicker(false);
    } else if (catalogItems.length > 0) {
      setQueue([normalizeQueueEntry({ ...catalogItems[0], copies: 1 }, 0)]);
      setActiveTab('queue');
      setShowCatalogPicker(true);
    } else {
      setQueue([]);
      setActiveTab('queue');
    }
  }, [isOpen, initialItems, catalogItems]);

  // Pre-generate crisp 2D QR data URLs when QR / Combo mode is active
  useEffect(() => {
    if (!isOpen || prefs.symbology === '1D') return;
    let cancelled = false;
    const generateAll = async () => {
      const nextMap: Record<string, string> = {};
      for (const item of queue) {
        const payload = prefs.encodeGs1InQr
          ? buildSmart2DPayload({
              barcode: item.barcode,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate
            })
          : item.barcode;
        const key = `${item.id}:${payload}`;
        try {
          nextMap[key] = await generate2DQrDataUrl(payload, 200);
        } catch {
          // ignore invalid input
        }
      }
      if (!cancelled) setQrDataUrls(nextMap);
    };
    void generateAll();
    return () => {
      cancelled = true;
    };
  }, [isOpen, queue, prefs.symbology, prefs.encodeGs1InQr]);

  const applyPreset = (presetId: StickerPresetId) => {
    if (presetId === 'custom') {
      setPrefs((p) => ({ ...p, presetId: 'custom' }));
      return;
    }
    const found = STICKER_PRESETS.find((x) => x.id === presetId);
    if (!found) return;
    setPrefs((p) => ({
      ...p,
      presetId: found.id,
      paperKind: found.paperKind,
      widthMm: found.widthMm,
      heightMm: found.heightMm,
      columns: found.columns,
      gapXMm: found.gapXMm,
      gapYMm: found.gapYMm,
      pageMarginMm: found.pageMarginMm,
      skipOffset: found.paperKind === 'thermal' ? 0 : p.skipOffset,
      borderStyle: found.borderStyle
    }));
    setPreviewPageIdx(0);
  };

  const addOrIncrementCatalogItem = (med: StickerCatalogItem, copies = 1) => {
    setQueue((prev) => {
      const existing = prev.find((x) => x.id === med.id);
      if (existing) {
        return prev.map((x) =>
          x.id === med.id ? { ...x, copies: Math.min(500, x.copies + copies) } : x
        );
      }
      return [...prev, normalizeQueueEntry({ ...med, copies }, prev.length)];
    });
  };

  const handleAddSelectedCatalogItems = () => {
    if (selectedCatalogIds.size === 0) return;
    const selectedMeds = catalogItems.filter((m) => selectedCatalogIds.has(m.id));
    setQueue((prev) => {
      const next = [...prev];
      const existingIds = new Set(next.map((q) => q.id));
      for (const m of selectedMeds) {
        if (!existingIds.has(m.id)) {
          next.push(normalizeQueueEntry({ ...m, copies: 1 }, next.length));
          existingIds.add(m.id);
        }
      }
      return next;
    });
    flashBanner(`Added ${selectedMeds.length} medicine${selectedMeds.length === 1 ? '' : 's'} to sticker queue`);
    setSelectedCatalogIds(new Set());
    setShowCatalogPicker(false);
  };

  const handleCloneQueueRow = (item: PrintableBarcodeItem) => {
    const uid = `${item.id.split('__copy_')[0]}__copy_${Date.now().toString().slice(-4)}`;
    setQueue((prev) => {
      const idx = prev.findIndex((x) => x.id === item.id);
      const clone: PrintableBarcodeItem = { ...item, id: uid };
      if (idx < 0) return [...prev, clone];
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
  };

  const addCustomSticker = () => {
    const uid = `CUSTOM-${Date.now().toString().slice(-5)}`;
    setQueue((prev) => [
      ...prev,
      {
        id: uid,
        name: 'Custom Product Label',
        genericName: '',
        barcode: generateValidEan13(uid),
        batchNumber: 'B2601',
        expiryDate: '12/28',
        mrp: 100,
        sellingPrice: 90,
        rackNumber: 'A-1',
        copies: 1
      }
    ]);
  };

  const updateQueueItem = (id: string, patch: Partial<PrintableBarcodeItem>) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const applyCopiesToAll = (count: number) => {
    const safe = Math.min(500, Math.max(1, Math.round(count || 1)));
    setQueue((prev) => prev.map((it) => ({ ...it, copies: safe })));
    flashBanner(`Set ${safe} sticker${safe === 1 ? '' : 's'} per queued medicine`);
  };

  const applyStockQuantitiesToAll = () => {
    let matched = 0;
    setQueue((prev) =>
      prev.map((it) => {
        const stock = Number(it.stockQty || 0);
        if (stock > 0) {
          matched += 1;
          return { ...it, copies: Math.min(500, Math.max(1, Math.round(stock))) };
        }
        return it;
      })
    );
    flashBanner(
      matched > 0 ? `Matched sticker copies to live stock for ${matched} item(s)` : 'No queued items have positive stock quantities'
    );
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogItems
      .filter((m) => {
        if (catalogFilterMode === 'in_stock' && Number(m.stockQty || 0) <= 0) return false;
        if (catalogFilterMode === 'low_stock' && (Number(m.stockQty || 0) <= 0 || Number(m.stockQty || 0) > 15)) {
          return false;
        }
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          (m.barcode || '').toLowerCase().includes(q) ||
          (m.genericName || '').toLowerCase().includes(q) ||
          (m.batchNumber || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [catalogSearch, catalogItems, catalogFilterMode]);

  const expandedStickers = useMemo(() => {
    const list: Array<{ item: PrintableBarcodeItem; copyIdx: number }> = [];
    for (const item of queue) {
      const count = Math.min(500, Math.max(1, Math.round(item.copies || 1)));
      for (let i = 0; i < count; i++) {
        list.push({ item, copyIdx: i });
      }
    }
    return list;
  }, [queue]);

  const totalCopies = expandedStickers.length;
  const gridMetrics = useMemo(() => computeStickerGridMetrics(prefs), [prefs]);

  // Paginate stickers into physical pages (rows for thermal, full sheets for A4) including blank A4 skip offset slots
  const paginatedPages = useMemo<StickerSlot[][]>(() => {
    if (expandedStickers.length === 0) return [];
    const perPage = Math.max(1, gridMetrics.slotsPerPage);
    const skipCount =
      prefs.paperKind === 'a4'
        ? Math.max(0, Math.min(perPage - 1, Math.round(prefs.skipOffset || 0)))
        : 0;

    const allSlots: StickerSlot[] = [];
    for (let s = 0; s < skipCount; s++) {
      allSlots.push({ kind: 'blank', slotKey: `blank-${s}` });
    }
    for (const { item, copyIdx } of expandedStickers) {
      allSlots.push({ kind: 'sticker', item, slotKey: `${item.id}-${copyIdx}` });
    }

    const pages: StickerSlot[][] = [];
    for (let i = 0; i < allSlots.length; i += perPage) {
      pages.push(allSlots.slice(i, i + perPage));
    }
    return pages;
  }, [expandedStickers, gridMetrics.slotsPerPage, prefs.paperKind, prefs.skipOffset]);

  // Clamp current preview page index cleanly when queue/layout shrinks
  useEffect(() => {
    if (paginatedPages.length === 0) {
      if (previewPageIdx !== 0) setPreviewPageIdx(0);
    } else if (previewPageIdx >= paginatedPages.length) {
      setPreviewPageIdx(paginatedPages.length - 1);
    }
  }, [paginatedPages.length, previewPageIdx]);

  const getQrPayloadForItem = (item: PrintableBarcodeItem) =>
    prefs.encodeGs1InQr
      ? buildSmart2DPayload({
          barcode: item.barcode,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate
        })
      : item.barcode;

  // Build exact-millimeter HTML document for Thermal or A4 printing (paginated per sheet/row)
  const buildPrintableHtmlDocument = async () => {
    const headerTitle = (prefs.customHeader || storeName || 'PHARMA SEVEN').trim();
    const scale = prefs.fontScalePct / 100;
    const { pageWidthMm, pageHeightMm } = gridMetrics;

    // Ensure QR data URLs are ready for all items
    const qrCache: Record<string, string> = { ...qrDataUrls };
    if (prefs.symbology !== '1D') {
      for (const item of queue) {
        const payload = getQrPayloadForItem(item);
        const key = `${item.id}:${payload}`;
        if (!qrCache[key]) {
          qrCache[key] = await generate2DQrDataUrl(payload, 200);
        }
      }
    }

    const barcodeCache: Record<string, string> = {};
    if (prefs.symbology !== '2D_QR') {
      for (const item of queue) {
        const key = `${item.id}:${item.barcode}:${prefs.barcodeFormat}:${prefs.barcodeHeightPx}:${prefs.showBarcodeText}`;
        if (!barcodeCache[key]) {
          barcodeCache[key] = generate1DBarcodeSvgMarkup(item.barcode, {
            format: prefs.barcodeFormat,
            height: prefs.barcodeHeightPx,
            width: prefs.widthMm <= 40 ? 1.2 : 1.45,
            displayValue: prefs.showBarcodeText,
            fontSize: Math.round(10 * scale),
            margin: 2
          });
        }
      }
    }

    const borderCss =
      prefs.borderStyle === 'dashed'
        ? '0.25mm dashed #64748b'
        : prefs.borderStyle === 'solid'
        ? '0.25mm solid #0f172a'
        : 'none';

    const renderSlotHtml = (slot: StickerSlot): string => {
      if (slot.kind === 'blank') {
        return `<div class="sticker sticker-blank"></div>`;
      }
      const { item } = slot;
      const payload = getQrPayloadForItem(item);
      const qrSrc = qrCache[`${item.id}:${payload}`] || '';
      const svgMarkup =
        barcodeCache[
          `${item.id}:${item.barcode}:${prefs.barcodeFormat}:${prefs.barcodeHeightPx}:${prefs.showBarcodeText}`
        ] || '';

      const qrSizeMm = Math.min(prefs.heightMm * 0.54, prefs.symbology === 'COMBO' ? 13.5 : 17);

      const codeSection =
        prefs.symbology === '1D'
          ? `<div class="code-1d">${svgMarkup}</div>`
          : prefs.symbology === '2D_QR'
          ? `<div class="code-2d">
               ${qrSrc ? `<img src="${qrSrc}" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;" />` : ''}
               ${prefs.showBarcodeText ? `<div class="bc-txt">${escapeHtml(item.barcode)}</div>` : ''}
             </div>`
          : `<div class="code-combo">
               <div class="combo-1d">${svgMarkup}</div>
               ${qrSrc ? `<img src="${qrSrc}" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;flex-shrink:0;" />` : ''}
             </div>`;

      const metaParts: string[] = [];
      if (prefs.showBatch && item.batchNumber) metaParts.push(`B:${escapeHtml(item.batchNumber)}`);
      if (prefs.showExpiry && item.expiryDate) metaParts.push(`E:${escapeHtml(item.expiryDate)}`);
      if (prefs.showRack && item.rackNumber) metaParts.push(`R:${escapeHtml(item.rackNumber)}`);

      const priceParts: string[] = [];
      if (prefs.showMrp) priceParts.push(`<strong>MRP ₹${Number(item.mrp || 0).toFixed(2)}</strong>`);
      if (prefs.showSellingPrice && item.sellingPrice != null) {
        priceParts.push(`Rate ₹${Number(item.sellingPrice).toFixed(2)}`);
      }

      return `
        <div class="sticker">
          ${prefs.showStoreName ? `<div class="store">${escapeHtml(headerTitle)}</div>` : ''}
          ${prefs.showProductName ? `<div class="pname">${escapeHtml(item.name)}</div>` : ''}
          ${prefs.showGeneric && item.genericName ? `<div class="gname">${escapeHtml(item.genericName)}</div>` : ''}
          <div class="code-wrap">${codeSection}</div>
          ${
            metaParts.length > 0 || priceParts.length > 0
              ? `<div class="footer-row">
                   <span class="meta">${metaParts.join(' • ')}</span>
                   <span class="price">${priceParts.join(' | ')}</span>
                 </div>`
              : ''
          }
        </div>
      `;
    };

    const pagesHtml = paginatedPages
      .map((slots) => `<div class="print-page"><div class="sheet">${slots.map(renderSlotHtml).join('')}</div></div>`)
      .join('');

    const pageSizeCss =
      prefs.paperKind === 'a4'
        ? `size: A4 portrait; margin: 0mm;`
        : `size: ${pageWidthMm}mm ${pageHeightMm}mm; margin: 0mm;`;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Stickers - ${escapeHtml(headerTitle)}</title>
  <style>
    @page { ${pageSizeCss} }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-page {
      width: ${pageWidthMm}mm;
      height: ${pageHeightMm}mm;
      padding: ${prefs.pageMarginMm}mm;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .print-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .sheet {
      display: grid;
      grid-template-columns: repeat(${prefs.columns}, ${prefs.widthMm}mm);
      column-gap: ${prefs.gapXMm}mm;
      row-gap: ${prefs.paperKind === 'a4' ? prefs.gapYMm : 0}mm;
      align-content: start;
      justify-content: start;
    }
    .sticker {
      width: ${prefs.widthMm}mm;
      height: ${prefs.heightMm}mm;
      padding: 0.9mm 1.3mm;
      border: ${borderCss};
      border-radius: ${prefs.borderStyle === 'none' ? '0' : '0.8mm'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      text-align: center;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sticker-blank {
      border-color: transparent !important;
      visibility: hidden;
    }
    .store {
      font-size: ${(6.3 * scale).toFixed(1)}pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.25px;
      line-height: 1.05;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      flex-shrink: 0;
    }
    .pname {
      font-size: ${(7.8 * scale).toFixed(1)}pt;
      font-weight: 800;
      line-height: 1.08;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      flex-shrink: 0;
    }
    .gname {
      font-size: ${(5.8 * scale).toFixed(1)}pt;
      color: #334155;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      flex-shrink: 0;
    }
    .code-wrap {
      width: 100%;
      flex: 1;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .code-1d {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .code-1d svg {
      max-width: 100%;
      max-height: ${Math.max(8, prefs.heightMm - 9.5)}mm;
      width: auto;
      height: auto;
    }
    .code-2d {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .code-combo {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1.2mm;
      width: 100%;
      height: 100%;
    }
    .combo-1d {
      flex: 1;
      min-width: 0;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .combo-1d svg {
      max-width: 100%;
      max-height: ${Math.max(8, prefs.heightMm - 9.5)}mm;
      width: auto;
      height: auto;
    }
    .bc-txt {
      font-family: monospace;
      font-size: ${(6.2 * scale).toFixed(1)}pt;
      font-weight: 700;
      line-height: 1;
    }
    .footer-row {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1mm;
      font-size: ${(6.1 * scale).toFixed(1)}pt;
      line-height: 1.05;
      border-top: 0.2mm solid #cbd5e1;
      padding-top: 0.35mm;
      flex-shrink: 0;
    }
    .meta {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .price {
      white-space: nowrap;
      flex-shrink: 0;
    }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`;
  };

  const handlePrintStickers = async () => {
    if (expandedStickers.length === 0) return;
    setIsPrinting(true);
    try {
      const html = await buildPrintableHtmlDocument();
      const oldFrame = document.getElementById(PRINT_FRAME_ID);
      if (oldFrame) oldFrame.remove();

      const iframe = document.createElement('iframe');
      iframe.id = PRINT_FRAME_ID;
      iframe.style.position = 'fixed';
      iframe.style.left = '-10000px';
      iframe.style.top = '0';
      iframe.style.width = `${gridMetrics.pageWidthMm}mm`;
      iframe.style.height = `${gridMetrics.pageHeightMm}mm`;
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const win = iframe.contentWindow;
      const doc = win?.document;
      if (doc && win) {
        doc.open();
        doc.write(html);
        doc.close();

        // Wait for images (2D QR) & layout paint before invoking OS print dialog
        const imgs = Array.from(doc.querySelectorAll('img'));
        await Promise.all(
          imgs.map(
            (img) =>
              img.complete
                ? Promise.resolve()
                : new Promise<void>((res) => {
                    img.onload = () => res();
                    img.onerror = () => res();
                    setTimeout(res, 600);
                  })
          )
        );
        await new Promise((r) => setTimeout(r, 120));

        const cleanup = () => {
          try {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          } catch {
            // ignore
          }
        };
        win.addEventListener('afterprint', cleanup, { once: true });
        setTimeout(cleanup, 120000);

        win.focus();
        win.print();
      }
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDownloadHtml = async () => {
    if (expandedStickers.length === 0) return;
    const html = await buildPrintableHtmlDocument();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PharmaSeven_Barcodes_${prefs.presetId}_${totalCopies}pcs.html`;
    a.click();
    URL.revokeObjectURL(url);
    flashBanner(`Saved printable sheet (${totalCopies} stickers) as HTML`);
  };

  if (!isOpen) return null;

  const headerTitle = (prefs.customHeader || storeName || 'SAI SAMARTH MEDICAL').trim();
  const mmToPx = 3.7795 * previewZoom;
  const currentPresetMeta = STICKER_PRESETS.find((x) => x.id === prefs.presetId);
  const currentFormatLabel =
    prefs.barcodeFormat === 'EAN13' ? 'EAN-13' : prefs.barcodeFormat === 'CODE39' ? 'Code-39' : 'Code-128';

  const previewRows =
    prefs.paperKind === 'a4'
      ? [paginatedPages[previewPageIdx] || []]
      : paginatedPages.slice(previewPageIdx, Math.min(paginatedPages.length, previewPageIdx + 8));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[95vh]">
        {/* Top Modal Header */}
        <div className="px-5 py-3 bg-[#003F46] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">Advanced Barcode &amp; 2D Sticker Print Studio</h3>
                <span className="text-[10px] bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded font-mono font-bold">
                  THERMAL + A4 + MULTI-ITEM BULK
                </span>
              </div>
              <p className="text-[11px] text-teal-200/80">
                Real scannable Code-128 / EAN-13 &amp; 2D GS1 QR labels — multi-medicine queue, stock qty sync &amp; exact-mm sheet layout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            title="Close Print Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: Tabbed Queue + Size + Design Controls */}
          <div className="lg:col-span-6 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/50 text-xs">
            {/* Persistent Quick Preset & Tab Strip */}
            <div className="p-3 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: 'queue', label: `Queue & Multi-Add (${queue.length})`, icon: ListChecks },
                    { id: 'layout', label: 'Size & Paper', icon: LayoutGrid },
                    { id: 'design', label: 'Fields & Code', icon: QrCode }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as StudioTab)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#008F91] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Paper Selector right from Queue view */}
                <select
                  value={prefs.presetId}
                  onChange={(e) => applyPreset(e.target.value as StickerPresetId)}
                  className="px-2 py-1.5 bg-teal-50 border border-teal-200 text-[#003F46] rounded-lg text-[11px] font-bold cursor-pointer"
                  title="Quick switch label paper preset"
                >
                  {STICKER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Custom ({prefs.widthMm}×{prefs.heightMm}mm)</option>
                </select>
              </div>

              {statusBanner && (
                <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold flex items-center justify-between">
                  <span>{statusBanner}</span>
                  <button type="button" onClick={() => setStatusBanner(null)} className="text-emerald-600 hover:text-emerald-900 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Active Tab Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
              {/* TAB 1: STICKER QUEUE & MULTI-ADD */}
              {activeTab === 'queue' && (
                <>
                  {/* Global Bulk Controls */}
                  <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-slate-800 text-xs">
                          Sticker Print Queue ({queue.length} item{queue.length === 1 ? '' : 's'} • {totalCopies} sticker{totalCopies === 1 ? '' : 's'})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {catalogItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowCatalogPicker((v) => !v)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer border ${
                              showCatalogPicker
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-teal-50 text-[#003F46] border-teal-300 hover:bg-teal-100'
                            }`}
                          >
                            <Layers className="w-3 h-3" />
                            <span>{showCatalogPicker ? 'Hide Catalog Picker' : '+ Browse / Select Multiple'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={addCustomSticker}
                          className="px-2.5 py-1 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Custom Label</span>
                        </button>
                      </div>
                    </div>

                    {/* Quick Global Quantity Bar */}
                    {queue.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                        <span className="text-[10px] font-bold text-slate-500">All Items Qty:</span>
                        {[1, 5, 10, 24, 40, 65].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => applyCopiesToAll(cnt)}
                            className="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 hover:text-[#008F91] text-slate-700 border border-slate-200 text-[10px] font-bold cursor-pointer"
                          >
                            {cnt}×
                          </button>
                        ))}
                        <div className="flex items-center gap-1 ml-0.5">
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={bulkCopiesInput}
                            onChange={(e) => setBulkCopiesInput(e.target.value)}
                            className="w-12 px-1.5 py-0.5 border border-slate-300 rounded text-[10px] font-mono font-bold text-center"
                          />
                          <button
                            type="button"
                            onClick={() => applyCopiesToAll(Number(bulkCopiesInput) || 1)}
                            className="px-2 py-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Apply
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={applyStockQuantitiesToAll}
                          className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded text-[10px] font-bold cursor-pointer"
                          title="Set sticker count equal to each medicine's available stock"
                        >
                          Match Stock Qty
                        </button>
                        {queue.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQueue([])}
                            className="ml-auto px-2 py-0.5 text-rose-600 hover:bg-rose-50 rounded text-[10px] font-bold cursor-pointer"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                    )}

                    {/* Quick Single Search Box when Picker Drawer is collapsed */}
                    {catalogItems.length > 0 && !showCatalogPicker && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={catalogSearch}
                          onChange={(e) => setCatalogSearch(e.target.value)}
                          placeholder="Quick add medicine by name, salt, batch or barcode..."
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-[11px]"
                        />
                        {catalogSearch.trim() && filteredCatalog.length > 0 && (
                          <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl z-20 max-h-52 overflow-y-auto divide-y divide-slate-100">
                            {filteredCatalog.map((m) => {
                              const inQueue = queue.find((q) => q.id === m.id);
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    addOrIncrementCatalogItem(m, 1);
                                    setCatalogSearch('');
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-teal-50 flex items-center justify-between text-[11px] cursor-pointer"
                                >
                                  <div>
                                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                      <span>{m.name}</span>
                                      {inQueue && (
                                        <span className="text-[9px] px-1.5 py-0.2 bg-teal-100 text-teal-800 rounded font-bold">
                                          In Queue ({inQueue.copies}×)
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {m.barcode || 'Auto-EAN'} • B:{m.batchNumber || 'STD'} • Stock:{m.stockQty ?? 0}
                                    </div>
                                  </div>
                                  <span className="font-bold text-[#008F91]">₹{Number(m.mrp || 0).toFixed(2)} + Add</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Multi-Select Catalog Checklist Drawer */}
                  {showCatalogPicker && catalogItems.length > 0 && (
                    <div className="p-3 bg-teal-50/60 border border-teal-200 rounded-xl space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black text-[#003F46] text-[11px]">
                          Multi-Select Medicines to Add ({selectedCatalogIds.size} checked)
                        </span>
                        <div className="flex items-center gap-1">
                          {[
                            { id: 'all', label: 'All' },
                            { id: 'in_stock', label: 'In Stock' },
                            { id: 'low_stock', label: 'Low Stock' }
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setCatalogFilterMode(f.id as any)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                catalogFilterMode === f.id
                                  ? 'bg-[#008F91] text-white'
                                  : 'bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={catalogSearch}
                            onChange={(e) => setCatalogSearch(e.target.value)}
                            placeholder="Filter medicines by name, generic, barcode..."
                            className="w-full pl-8 pr-2 py-1 bg-white border border-slate-300 rounded-lg text-[11px]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCatalogIds(new Set(filteredCatalog.map((m) => m.id)))}
                          className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-[10px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                        >
                          Select Visible ({filteredCatalog.length})
                        </button>
                        {selectedCatalogIds.size > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedCatalogIds(new Set())}
                            className="px-2 py-1 bg-white border border-slate-300 rounded-lg text-[10px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
                        {filteredCatalog.length === 0 ? (
                          <div className="p-3 text-center text-slate-400 text-[11px]">No matching medicines</div>
                        ) : (
                          filteredCatalog.map((m) => {
                            const checked = selectedCatalogIds.has(m.id);
                            const alreadyQueued = queue.some((q) => q.id === m.id);
                            return (
                              <label
                                key={m.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer hover:bg-teal-50/50 ${
                                  checked ? 'bg-teal-50' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setSelectedCatalogIds((prev) => {
                                        const next = new Set(prev);
                                        if (e.target.checked) next.add(m.id);
                                        else next.delete(m.id);
                                        return next;
                                      });
                                    }}
                                    className="accent-[#008F91] cursor-pointer shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-800 truncate">{m.name}</div>
                                    <div className="text-[10px] text-slate-500 font-mono truncate">
                                      {m.barcode || 'No code'} • Stock: {m.stockQty ?? 0}
                                      {alreadyQueued ? ' • Already queued' : ''}
                                    </div>
                                  </div>
                                </div>
                                <span className="font-bold text-[#008F91] shrink-0">₹{Number(m.mrp || 0).toFixed(2)}</span>
                              </label>
                            );
                          })
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCatalogPicker(false)}
                          className="px-3 py-1 bg-white border border-slate-300 text-slate-600 rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Done
                        </button>
                        <button
                          type="button"
                          disabled={selectedCatalogIds.size === 0}
                          onClick={handleAddSelectedCatalogItems}
                          className="px-3.5 py-1 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          + Add Selected ({selectedCatalogIds.size}) to Queue
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Active Queue Items Cards */}
                  <div className="space-y-2">
                    {queue.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-300">
                        No stickers in queue. Use <strong>Browse / Select Multiple</strong> or click <strong>Custom Label</strong> above.
                      </div>
                    ) : (
                      queue.map((item, idx) => {
                        const effectiveFmt = resolveSafeBarcodeFormat(item.barcode, prefs.barcodeFormat);
                        const eanFallbackWarning =
                          prefs.symbology !== '2D_QR' &&
                          prefs.barcodeFormat === 'EAN13' &&
                          effectiveFmt !== 'EAN13';

                        return (
                          <div key={item.id} className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-2 shadow-2xs">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-600 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => updateQueueItem(item.id, { name: e.target.value })}
                                className="flex-1 min-w-0 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-bold text-[11px] text-slate-900"
                                placeholder="Medicine / Label Name"
                              />
                              <div className="flex items-center gap-0.5 bg-teal-50 border border-teal-200 rounded-lg px-1 py-0.5 shrink-0">
                                <Copy className="w-3 h-3 text-teal-700 mr-0.5" />
                                <button
                                  type="button"
                                  onClick={() => updateQueueItem(item.id, { copies: Math.max(1, item.copies - 1) })}
                                  className="p-0.5 text-teal-800 hover:bg-teal-100 rounded cursor-pointer"
                                  title="Decrease copies"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={500}
                                  value={item.copies}
                                  onChange={(e) =>
                                    updateQueueItem(item.id, {
                                      copies: Math.min(500, Math.max(1, Number(e.target.value) || 1))
                                    })
                                  }
                                  className="w-11 px-1 py-0.5 bg-white border border-teal-300 rounded text-center font-mono font-black text-[11px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateQueueItem(item.id, { copies: Math.min(500, item.copies + 1) })}
                                  className="p-0.5 text-teal-800 hover:bg-teal-100 rounded cursor-pointer"
                                  title="Increase copies"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCloneQueueRow(item)}
                                className="p-1 text-slate-400 hover:text-[#008F91] cursor-pointer"
                                title="Duplicate row for another batch"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeQueueItem(item.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Remove from print queue"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                              <div className="col-span-2 flex items-center gap-1">
                                <input
                                  type="text"
                                  value={item.barcode}
                                  onChange={(e) => updateQueueItem(item.id, { barcode: e.target.value })}
                                  className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px] font-bold"
                                  placeholder="Barcode Value"
                                  title="Barcode Number"
                                />
                                {!isValidEan13(item.barcode) && (
                                  <button
                                    type="button"
                                    onClick={() => updateQueueItem(item.id, { barcode: generateValidEan13(item.barcode || item.id) })}
                                    className="p-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 rounded shrink-0 cursor-pointer"
                                    title="Generate Valid 13-Digit Indian EAN-13 Checksum"
                                  >
                                    <Wand2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                value={item.batchNumber || ''}
                                onChange={(e) => updateQueueItem(item.id, { batchNumber: e.target.value })}
                                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px]"
                                placeholder="Batch"
                                title="Batch Number"
                              />
                              <input
                                type="text"
                                value={item.expiryDate || ''}
                                onChange={(e) => updateQueueItem(item.id, { expiryDate: e.target.value })}
                                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px]"
                                placeholder="MM/YY"
                                title="Expiry (MM/YY)"
                              />
                              <input
                                type="number"
                                step="0.01"
                                value={item.mrp}
                                onChange={(e) => updateQueueItem(item.id, { mrp: Number(e.target.value) || 0 })}
                                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px] font-bold"
                                placeholder="MRP ₹"
                                title="MRP (₹)"
                              />
                              <input
                                type="text"
                                value={item.rackNumber || ''}
                                onChange={(e) => updateQueueItem(item.id, { rackNumber: e.target.value })}
                                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px]"
                                placeholder="Rack"
                                title="Rack / Shelf"
                              />
                            </div>

                            {eanFallbackWarning && (
                              <div className="flex items-center justify-between gap-2 px-2 py-1 bg-amber-50 border border-amber-200 rounded text-[10px] text-amber-800">
                                <span className="flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>Not a valid 12/13-digit EAN-13; auto-encoded as Code-128.</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQueueItem(item.id, { barcode: generateValidEan13(item.barcode || item.id) })}
                                  className="font-bold underline cursor-pointer shrink-0"
                                >
                                  Fix to EAN-13
                                </button>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-1">
                              {[1, 5, 10, 24, 40, 65].map((q) => (
                                <button
                                  key={q}
                                  type="button"
                                  onClick={() => updateQueueItem(item.id, { copies: q })}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                                    item.copies === q
                                      ? 'bg-[#008F91] text-white border-[#008F91]'
                                      : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-teal-50'
                                  }`}
                                >
                                  {q}×
                                </button>
                              ))}
                              {item.stockQty != null && item.stockQty > 0 && (
                                <button
                                  type="button"
                                  onClick={() => updateQueueItem(item.id, { copies: Math.min(500, Math.round(item.stockQty!)) })}
                                  className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                                >
                                  Stock ({item.stockQty}×)
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {/* TAB 2: STICKER SIZE & PAPER LAYOUT */}
              {activeTab === 'layout' && (
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <LayoutGrid className="w-4 h-4 text-[#008F91]" />
                      <span>Sticker Size &amp; Paper Layout</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPrefs(DEFAULT_LABEL_PREFS);
                        setPreviewPageIdx(0);
                      }}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Defaults</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {STICKER_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                          prefs.presetId === p.id
                            ? 'bg-teal-50 border-[#008F91] text-[#003F46] ring-1 ring-[#008F91]'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300'
                        }`}
                      >
                        <div className="font-bold text-[10px] leading-tight">{p.label}</div>
                        <div className="text-[9px] text-slate-500 mt-0.5 truncate">{p.desc}</div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => applyPreset('custom')}
                      className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                        prefs.presetId === 'custom'
                          ? 'bg-amber-50 border-amber-500 text-amber-950 ring-1 ring-amber-500'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      <div className="font-bold text-[10px] leading-tight flex items-center gap-1">
                        <Sliders className="w-3 h-3 text-amber-600" />
                        <span>Custom Size (mm)</span>
                      </div>
                      <div className="text-[9px] text-slate-500 mt-0.5">Any Width × Height</div>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Paper Mode</label>
                      <select
                        value={prefs.paperKind}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            presetId: 'custom',
                            paperKind: e.target.value as 'thermal' | 'a4'
                          }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-[11px] font-bold"
                      >
                        <option value="thermal">Thermal Roll</option>
                        <option value="a4">A4 Sheet (210×297mm)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Width (mm)</label>
                      <input
                        type="number"
                        min={20}
                        max={205}
                        step={0.5}
                        value={prefs.widthMm}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            presetId: 'custom',
                            widthMm: Math.min(205, Math.max(20, Number(e.target.value) || 50))
                          }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Height (mm)</label>
                      <input
                        type="number"
                        min={15}
                        max={150}
                        step={0.5}
                        value={prefs.heightMm}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            presetId: 'custom',
                            heightMm: Math.min(150, Math.max(15, Number(e.target.value) || 25))
                          }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Columns</label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={prefs.columns}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            presetId: 'custom',
                            columns: Math.min(8, Math.max(1, Number(e.target.value) || 1))
                          }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Gap X (mm)</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={prefs.gapXMm}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, presetId: 'custom', gapXMm: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Gap Y (mm)</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={prefs.gapYMm}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, presetId: 'custom', gapYMm: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Page Margin (mm)</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={prefs.pageMarginMm}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            presetId: 'custom',
                            pageMarginMm: Math.min(20, Math.max(0, Number(e.target.value) || 0))
                          }))
                        }
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                      />
                    </div>
                    {prefs.paperKind === 'a4' && (
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold text-teal-800 mb-0.5">
                          Skip Used Labels on Sheet (0–{Math.max(0, gridMetrics.slotsPerPage - 1)})
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            aria-label="Skip Used Labels on Sheet"
                            data-studio-field="skipOffset"
                            min={0}
                            max={Math.max(0, gridMetrics.slotsPerPage - 1)}
                            value={prefs.skipOffset}
                            onChange={(e) =>
                              setPrefs((p) => ({
                                ...p,
                                skipOffset: Math.min(
                                  Math.max(0, gridMetrics.slotsPerPage - 1),
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }))
                            }
                            className="w-20 px-2 py-1.5 bg-teal-50 border border-teal-300 rounded font-mono font-bold text-[11px]"
                          />
                          <span className="text-[10px] text-slate-500">
                            Starts printing at slot #{Math.min(gridMetrics.slotsPerPage, (prefs.skipOffset || 0) + 1)} of {gridMetrics.slotsPerPage}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Page Size: <strong>{gridMetrics.pageWidthMm.toFixed(1)} × {gridMetrics.pageHeightMm.toFixed(1)} mm</strong>
                    </span>
                    <span>
                      Capacity: <strong>{gridMetrics.slotsPerPage} label{gridMetrics.slotsPerPage === 1 ? '' : 's'} / page</strong> ({paginatedPages.length} page{paginatedPages.length === 1 ? '' : 's'})
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 3: BARCODE TYPE & STICKER FIELDS */}
              {activeTab === 'design' && (
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3 shadow-2xs">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-[#008F91]" />
                    <span>Barcode Type &amp; Sticker Fields</span>
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: '1D', label: '1D Barcode', sub: 'Code-128 / EAN', icon: Barcode },
                      { id: '2D_QR', label: '2D QR / GS1', sub: 'For 2D Guns', icon: QrCode },
                      { id: 'COMBO', label: '1D + 2D Combo', sub: 'Bars + QR', icon: Sparkles }
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, symbology: opt.id as StickerSymbology }))}
                          className={`p-2 rounded-lg border flex items-center gap-2 cursor-pointer transition-all ${
                            prefs.symbology === opt.id
                              ? 'bg-[#008F91] text-white border-[#008F91] shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div className="text-left">
                            <div className="font-bold text-[11px] leading-tight">{opt.label}</div>
                            <div className={`text-[9px] ${prefs.symbology === opt.id ? 'text-teal-100' : 'text-slate-400'}`}>
                              {opt.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Fields Visible on Sticker */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {[
                      { key: 'showStoreName', label: 'Store Name' },
                      { key: 'showProductName', label: 'Medicine Name' },
                      { key: 'showGeneric', label: 'Generic / Salt' },
                      { key: 'showBatch', label: 'Batch No.' },
                      { key: 'showExpiry', label: 'Expiry Date' },
                      { key: 'showMrp', label: 'MRP (₹)' },
                      { key: 'showSellingPrice', label: 'Sale Rate (₹)' },
                      { key: 'showRack', label: 'Rack / Shelf' },
                      { key: 'showBarcodeText', label: 'Barcode No.' },
                      { key: 'encodeGs1InQr', label: 'Batch+Exp in QR' }
                    ].map((f) => (
                      <label
                        key={f.key}
                        className="flex items-center gap-1.5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:border-teal-300"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean((prefs as unknown as Record<string, unknown>)[f.key])}
                          onChange={(e) => setPrefs((p) => ({ ...p, [f.key]: e.target.checked }))}
                          className="accent-[#008F91] cursor-pointer"
                        />
                        <span className="text-[10px] font-semibold text-slate-700">{f.label}</span>
                      </label>
                    ))}
                  </div>

                  {/* Style Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Header Text Override</label>
                      <input
                        type="text"
                        value={prefs.customHeader}
                        onChange={(e) => setPrefs((p) => ({ ...p, customHeader: e.target.value }))}
                        placeholder={storeName}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-[11px] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Cut Border</label>
                      <select
                        value={prefs.borderStyle}
                        onChange={(e) => setPrefs((p) => ({ ...p, borderStyle: e.target.value as StickerBorderStyle }))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-[11px] font-bold"
                      >
                        <option value="none">No Border</option>
                        <option value="dashed">Dashed Cut</option>
                        <option value="solid">Solid Box</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">1D Format</label>
                      <select
                        value={prefs.barcodeFormat}
                        onChange={(e) => setPrefs((p) => ({ ...p, barcodeFormat: e.target.value as BarcodeFormatMode }))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-[11px] font-bold"
                      >
                        <option value="CODE128">Code-128 (All)</option>
                        <option value="EAN13">EAN-13 (13-Digit)</option>
                        <option value="CODE39">Code-39</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">Font {prefs.fontScalePct}%</span>
                      <input
                        type="range"
                        min={75}
                        max={130}
                        step={5}
                        value={prefs.fontScalePct}
                        onChange={(e) => setPrefs((p) => ({ ...p, fontScalePct: Number(e.target.value) }))}
                        className="w-full accent-[#008F91] cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">Bar H: {prefs.barcodeHeightPx}px</span>
                      <input
                        type="range"
                        min={16}
                        max={52}
                        step={2}
                        value={prefs.barcodeHeightPx}
                        onChange={(e) => setPrefs((p) => ({ ...p, barcodeHeightPx: Number(e.target.value) }))}
                        className="w-full accent-[#008F91] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Paginated Live Sticker Preview */}
          <div className="lg:col-span-6 bg-slate-100 p-4 flex flex-col min-h-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 shrink-0">
              <div>
                <h4 className="text-xs font-black text-slate-800">
                  Live Sticker Sheet Preview ({prefs.widthMm} × {prefs.heightMm} mm • {prefs.columns} col{prefs.columns > 1 ? 's' : ''})
                </h4>
                <p className="text-[10px] text-slate-500">
                  {totalCopies} sticker{totalCopies === 1 ? '' : 's'} across {paginatedPages.length || 1} {prefs.paperKind === 'a4' ? 'A4 page' : 'roll row'}{paginatedPages.length === 1 ? '' : 's'} • 100% Real Scannable Output
                </p>
              </div>
              <div className="flex items-center gap-2">
                {paginatedPages.length > 1 && (
                  <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-1.5 py-1">
                    <button
                      type="button"
                      disabled={previewPageIdx <= 0}
                      onClick={() => setPreviewPageIdx((p) => Math.max(0, p - 1))}
                      className="p-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                      title="Previous Page / Rows"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono font-bold px-1">
                      {prefs.paperKind === 'a4' ? `Pg ${previewPageIdx + 1}/${paginatedPages.length}` : `Rows ${previewPageIdx + 1}+`}
                    </span>
                    <button
                      type="button"
                      disabled={previewPageIdx >= paginatedPages.length - 1}
                      onClick={() => setPreviewPageIdx((p) => Math.min(paginatedPages.length - 1, p + 1))}
                      className="p-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                      title="Next Page / Rows"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-1.5 py-1">
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                    className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] font-mono font-bold px-1">{Math.round(previewZoom * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
                    className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto bg-slate-200/70 rounded-xl border border-slate-300 p-4 flex justify-center items-start">
              {expandedStickers.length === 0 ? (
                <div className="text-xs text-slate-500 self-center">Add at least one medicine to preview stickers</div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  {previewRows.map((pageSlots, rIdx) => (
                    <div
                      key={`pv-page-${previewPageIdx + rIdx}`}
                      className="bg-white shadow-lg rounded-md border border-slate-300/70"
                      style={{
                        padding: `${Math.max(4, prefs.pageMarginMm * mmToPx)}px`,
                        display: 'grid',
                        gridTemplateColumns: `repeat(${prefs.columns}, ${prefs.widthMm * mmToPx}px)`,
                        columnGap: `${prefs.gapXMm * mmToPx}px`,
                        rowGap: `${(prefs.paperKind === 'a4' ? prefs.gapYMm : 1) * mmToPx}px`
                      }}
                    >
                      {pageSlots.map((slot) => {
                        if (slot.kind === 'blank') {
                          return (
                            <div
                              key={slot.slotKey}
                              style={{
                                width: `${prefs.widthMm * mmToPx}px`,
                                height: `${prefs.heightMm * mmToPx}px`
                              }}
                              className="border border-dashed border-slate-200 bg-slate-100/80 flex items-center justify-center text-[9px] font-mono text-slate-400 select-none"
                            >
                              SKIP
                            </div>
                          );
                        }

                        const { item } = slot;
                        const qrPayload = getQrPayloadForItem(item);
                        const qrSrc = qrDataUrls[`${item.id}:${qrPayload}`];
                        const scale = prefs.fontScalePct / 100;
                        const qrPx = Math.round(
                          Math.min(prefs.heightMm * 0.54, prefs.symbology === 'COMBO' ? 13.5 : 17) * mmToPx
                        );
                        const barWidthScaled = Number(
                          ((prefs.widthMm <= 40 ? 1.1 : 1.35) * previewZoom * (prefs.symbology === 'COMBO' ? 0.85 : 1)).toFixed(2)
                        );

                        return (
                          <div
                            key={slot.slotKey}
                            style={{
                              width: `${prefs.widthMm * mmToPx}px`,
                              height: `${prefs.heightMm * mmToPx}px`,
                              padding: `${0.9 * mmToPx}px ${1.3 * mmToPx}px`,
                              border:
                                prefs.borderStyle === 'dashed'
                                  ? '1px dashed #64748b'
                                  : prefs.borderStyle === 'solid'
                                  ? '1px solid #0f172a'
                                  : '1px dotted #cbd5e1'
                            }}
                            className="bg-white flex flex-col justify-between items-center text-center overflow-hidden select-none"
                          >
                            {prefs.showStoreName && (
                              <div
                                style={{ fontSize: `${8.2 * scale * previewZoom}px` }}
                                className="font-black uppercase tracking-tight text-slate-900 truncate max-w-full leading-none shrink-0"
                              >
                                {headerTitle}
                              </div>
                            )}
                            {prefs.showProductName && (
                              <div
                                style={{ fontSize: `${10.2 * scale * previewZoom}px` }}
                                className="font-extrabold text-slate-950 truncate max-w-full leading-tight shrink-0"
                              >
                                {item.name}
                              </div>
                            )}
                            {prefs.showGeneric && item.genericName && (
                              <div
                                style={{ fontSize: `${7.8 * scale * previewZoom}px` }}
                                className="text-slate-600 truncate max-w-full leading-none shrink-0"
                              >
                                {item.genericName}
                              </div>
                            )}

                            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
                              {prefs.symbology === '1D' && (
                                <RealBarcodeSvg
                                  code={item.barcode}
                                  format={prefs.barcodeFormat}
                                  height={Math.round(prefs.barcodeHeightPx * previewZoom)}
                                  barWidth={barWidthScaled}
                                  displayValue={prefs.showBarcodeText}
                                  fontSize={Math.round(9.5 * scale * previewZoom)}
                                />
                              )}
                              {prefs.symbology === '2D_QR' && (
                                <div className="flex flex-col items-center justify-center">
                                  {qrSrc && (
                                    <img
                                      src={qrSrc}
                                      alt={item.barcode}
                                      style={{ width: `${qrPx}px`, height: `${qrPx}px` }}
                                      className="object-contain"
                                    />
                                  )}
                                  {prefs.showBarcodeText && (
                                    <span
                                      style={{ fontSize: `${8.2 * scale * previewZoom}px` }}
                                      className="font-mono font-bold text-slate-900 leading-none"
                                    >
                                      {item.barcode}
                                    </span>
                                  )}
                                </div>
                              )}
                              {prefs.symbology === 'COMBO' && (
                                <div className="flex items-center justify-center gap-1 w-full h-full">
                                  <div className="flex-1 min-w-0 h-full flex items-center justify-center">
                                    <RealBarcodeSvg
                                      code={item.barcode}
                                      format={prefs.barcodeFormat}
                                      height={Math.round(prefs.barcodeHeightPx * previewZoom)}
                                      barWidth={barWidthScaled}
                                      displayValue={prefs.showBarcodeText}
                                      fontSize={Math.round(8.2 * scale * previewZoom)}
                                    />
                                  </div>
                                  {qrSrc && (
                                    <img
                                      src={qrSrc}
                                      alt={item.barcode}
                                      style={{ width: `${qrPx}px`, height: `${qrPx}px` }}
                                      className="object-contain shrink-0"
                                    />
                                  )}
                                </div>
                              )}
                            </div>

                            {(prefs.showBatch || prefs.showExpiry || prefs.showRack || prefs.showMrp || prefs.showSellingPrice) && (
                              <div
                                style={{ fontSize: `${8 * scale * previewZoom}px` }}
                                className="w-full flex items-center justify-between gap-1 border-t border-slate-200 pt-0.5 text-slate-900 leading-none shrink-0"
                              >
                                <span className="truncate">
                                  {[
                                    prefs.showBatch && item.batchNumber ? `B:${item.batchNumber}` : '',
                                    prefs.showExpiry && item.expiryDate ? `E:${item.expiryDate}` : '',
                                    prefs.showRack && item.rackNumber ? `R:${item.rackNumber}` : ''
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </span>
                                <span className="font-black whitespace-nowrap shrink-0">
                                  {[
                                    prefs.showMrp ? `MRP ₹${Number(item.mrp || 0).toFixed(2)}` : '',
                                    prefs.showSellingPrice && item.sellingPrice != null
                                      ? `₹${Number(item.sellingPrice).toFixed(2)}`
                                      : ''
                                  ]
                                    .filter(Boolean)
                                    .join(' | ')}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Ready: <strong>{totalCopies}</strong> sticker{totalCopies === 1 ? '' : 's'} ({queue.length} item{queue.length === 1 ? '' : 's'} •{' '}
              {currentPresetMeta?.paperKind === 'a4' || prefs.paperKind === 'a4' ? 'A4' : 'Thermal'} {prefs.widthMm}×{prefs.heightMm}mm,{' '}
              {prefs.symbology === '1D'
                ? `1D ${currentFormatLabel}`
                : prefs.symbology === '2D_QR'
                ? '2D QR/GS1'
                : `${currentFormatLabel} + QR`}
              )
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-xl cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={totalCopies === 0}
              onClick={() => void handleDownloadHtml()}
              className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save HTML</span>
            </button>
            <button
              type="button"
              disabled={totalCopies === 0 || isPrinting}
              onClick={() => void handlePrintStickers()}
              className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>{isPrinting ? 'Preparing...' : `Print ${totalCopies} Sticker${totalCopies === 1 ? '' : 's'}`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
