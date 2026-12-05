// PHARMA SEVEN - Advanced Customizable Barcode & 2D QR Sticker Print Studio
// Supports Thermal Rolls (38x25, 50x25, 50x30, 60x40, 2-Up), A4 Sticker Sheets (24/40/65),
// Custom mm Sizes, 1D Code-128 / EAN-13, 2D GS1 QR, Bulk Multi-Item Queue & Exact-mm Print Engine.

import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  X,
  Plus,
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
  Copy
} from 'lucide-react';
import {
  RealBarcodeSvg,
  generate1DBarcodeSvgMarkup,
  generate2DQrDataUrl,
  buildSmart2DPayload,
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
  fontScalePct: number; // 75 - 135
  barcodeHeightPx: number; // 18 - 54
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
    pageMarginMm: 2,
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
    gapXMm: 2.5,
    gapYMm: 2,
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
    gapXMm: 2,
    gapYMm: 2,
    pageMarginMm: 6,
    borderStyle: 'dashed'
  },
  {
    id: 'a4-65',
    label: 'A4 Sheet – 65 Labels (5 × 13)',
    desc: '38.1 × 21.2 mm per sticker',
    paperKind: 'a4',
    widthMm: 38.1,
    heightMm: 21.2,
    columns: 5,
    gapXMm: 1.5,
    gapYMm: 1.5,
    pageMarginMm: 6,
    borderStyle: 'dashed'
  }
];

const PREFS_STORAGE_KEY = 'pharmaseven_label_studio_prefs_v1';

export const DEFAULT_LABEL_PREFS: StickerLayoutPrefs = {
  presetId: 'thermal-50x25',
  paperKind: 'thermal',
  widthMm: 50,
  heightMm: 25,
  columns: 1,
  gapXMm: 0,
  gapYMm: 2,
  pageMarginMm: 1,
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

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatExpiryShort(exp?: string): string {
  const s = (exp || '').trim();
  if (!s) return '12/28';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return `${s.slice(5, 7)}/${s.slice(2, 4)}`;
  }
  if (/^\d{4}-\d{2}$/.test(s)) {
    return `${s.slice(5, 7)}/${s.slice(2, 4)}`;
  }
  return s;
}

interface BarcodeLabelPrintStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
  initialItems?: PrintableBarcodeItem[];
  catalogItems?: Array<{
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
  }>;
}

export const BarcodeLabelPrintStudioModal: React.FC<BarcodeLabelPrintStudioModalProps> = ({
  isOpen,
  onClose,
  storeName = 'SAI SAMARTH MEDICAL',
  initialItems = [],
  catalogItems = []
}) => {
  const [prefs, setPrefs] = useState<StickerLayoutPrefs>(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_LABEL_PREFS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_LABEL_PREFS;
  });

  const [queue, setQueue] = useState<PrintableBarcodeItem[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [previewZoom, setPreviewZoom] = useState<number>(1.15);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [isPrinting, setIsPrinting] = useState(false);

  // Persist user preferences whenever changed
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  // Seed queue when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialItems.length > 0) {
      setQueue(
        initialItems.map((it) => ({
          ...it,
          barcode: (it.barcode || '8901030829145').trim(),
          batchNumber: it.batchNumber || 'BAT26B01',
          expiryDate: formatExpiryShort(it.expiryDate),
          copies: Math.max(1, it.copies || 1)
        }))
      );
    } else if (catalogItems.length > 0 && queue.length === 0) {
      const first = catalogItems[0];
      setQueue([
        {
          id: first.id,
          name: first.name,
          genericName: first.genericName,
          barcode: first.barcode || '8901030829145',
          batchNumber: first.batchNumber || 'BAT26B01',
          expiryDate: formatExpiryShort(first.expiryDate),
          mrp: Number(first.mrp || 0),
          sellingPrice: first.sellingPrice,
          rackNumber: first.rackNumber,
          stockQty: first.stockQty,
          copies: 1
        }
      ]);
    }
  }, [isOpen, initialItems]);

  // Pre-generate crisp 2D QR data URLs for every queued item when symbology uses QR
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
          nextMap[key] = await generate2DQrDataUrl(payload, 180);
        } catch {
          // ignore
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
      borderStyle: found.borderStyle
    }));
  };

  const addCatalogItemToQueue = (med: NonNullable<BarcodeLabelPrintStudioModalProps['catalogItems']>[number]) => {
    setQueue((prev) => {
      const existing = prev.find((x) => x.id === med.id);
      if (existing) {
        return prev.map((x) => (x.id === med.id ? { ...x, copies: x.copies + 1 } : x));
      }
      return [
        ...prev,
        {
          id: med.id,
          name: med.name,
          genericName: med.genericName,
          barcode: med.barcode || `890${Math.floor(1000000000 + Math.random() * 8999999999)}`,
          batchNumber: med.batchNumber || 'BAT26B01',
          expiryDate: formatExpiryShort(med.expiryDate),
          mrp: Number(med.mrp || 0),
          sellingPrice: med.sellingPrice,
          rackNumber: med.rackNumber,
          stockQty: med.stockQty,
          copies: 1
        }
      ];
    });
    setCatalogSearch('');
  };

  const addCustomSticker = () => {
    const uid = `CUSTOM-${Date.now().toString().slice(-5)}`;
    setQueue((prev) => [
      ...prev,
      {
        id: uid,
        name: 'Custom Product Label',
        genericName: '',
        barcode: `PS${Date.now().toString().slice(-8)}`,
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

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return [];
    return catalogItems
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.barcode || '').toLowerCase().includes(q) ||
          (m.genericName || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [catalogSearch, catalogItems]);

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

  const getQrPayloadForItem = (item: PrintableBarcodeItem) =>
    prefs.encodeGs1InQr
      ? buildSmart2DPayload({
          barcode: item.barcode,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate
        })
      : item.barcode;

  // Build exact-millimeter HTML document for Thermal or A4 printing
  const buildPrintableHtmlDocument = async () => {
    const headerTitle = (prefs.customHeader || storeName || 'PHARMA SEVEN').trim();
    const scale = prefs.fontScalePct / 100;
    const isThermalSingleRoll = prefs.paperKind === 'thermal' && prefs.columns === 1;
    const pageWidthMm =
      prefs.paperKind === 'a4'
        ? 210
        : prefs.columns * prefs.widthMm + Math.max(0, prefs.columns - 1) * prefs.gapXMm + prefs.pageMarginMm * 2;
    const pageHeightMm =
      prefs.paperKind === 'a4'
        ? 297
        : prefs.heightMm + prefs.pageMarginMm * 2;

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
            width: prefs.widthMm <= 40 ? 1.25 : 1.5,
            displayValue: prefs.showBarcodeText,
            fontSize: Math.round(10 * scale),
            margin: 2
          });
        }
      }
    }

    const borderCss =
      prefs.borderStyle === 'dashed'
        ? '1px dashed #64748b'
        : prefs.borderStyle === 'solid'
        ? '1px solid #0f172a'
        : 'none';

    const stickerHtmlBlocks = expandedStickers
      .map(({ item }) => {
        const payload = getQrPayloadForItem(item);
        const qrSrc = qrCache[`${item.id}:${payload}`] || '';
        const svgMarkup =
          barcodeCache[
            `${item.id}:${item.barcode}:${prefs.barcodeFormat}:${prefs.barcodeHeightPx}:${prefs.showBarcodeText}`
          ] || '';

        const qrSizeMm = Math.min(prefs.heightMm * 0.56, prefs.symbology === 'COMBO' ? 14 : 18);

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
      })
      .join('');

    const pageSizeCss =
      prefs.paperKind === 'a4'
        ? `size: A4 portrait; margin: ${prefs.pageMarginMm}mm;`
        : `size: ${pageWidthMm}mm ${pageHeightMm}mm; margin: ${prefs.pageMarginMm}mm;`;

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
    .sheet {
      display: grid;
      grid-template-columns: repeat(${prefs.columns}, ${prefs.widthMm}mm);
      column-gap: ${prefs.gapXMm}mm;
      row-gap: ${isThermalSingleRoll ? 0 : prefs.gapYMm}mm;
      align-content: start;
      justify-content: start;
    }
    .sticker {
      width: ${prefs.widthMm}mm;
      height: ${prefs.heightMm}mm;
      padding: 1mm 1.4mm;
      border: ${borderCss};
      border-radius: ${prefs.borderStyle === 'none' ? '0' : '1mm'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      text-align: center;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
      ${isThermalSingleRoll ? 'page-break-after: always; break-after: page;' : ''}
    }
    .sticker:last-child {
      ${isThermalSingleRoll ? 'page-break-after: auto; break-after: auto;' : ''}
    }
    .store {
      font-size: ${(6.5 * scale).toFixed(1)}pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      line-height: 1.05;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .pname {
      font-size: ${(8 * scale).toFixed(1)}pt;
      font-weight: 800;
      line-height: 1.08;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .gname {
      font-size: ${(6 * scale).toFixed(1)}pt;
      color: #334155;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .code-wrap {
      width: 100%;
      flex: 1;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .code-1d svg {
      max-width: 100%;
      max-height: ${Math.max(10, prefs.heightMm - 11)}mm;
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
      gap: 1.5mm;
      width: 100%;
    }
    .combo-1d {
      flex: 1;
      min-width: 0;
    }
    .combo-1d svg {
      max-width: 100%;
      max-height: ${Math.max(10, prefs.heightMm - 11)}mm;
    }
    .bc-txt {
      font-family: monospace;
      font-size: ${(6.5 * scale).toFixed(1)}pt;
      font-weight: 700;
      line-height: 1;
    }
    .footer-row {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1mm;
      font-size: ${(6.3 * scale).toFixed(1)}pt;
      line-height: 1.05;
      border-top: 0.2mm solid #cbd5e1;
      padding-top: 0.4mm;
    }
    .meta {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .price {
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div class="sheet">${stickerHtmlBlocks}</div>
</body>
</html>`;
  };

  const handlePrintStickers = async () => {
    if (expandedStickers.length === 0) return;
    setIsPrinting(true);
    try {
      const html = await buildPrintableHtmlDocument();
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        // Wait briefly for SVG & QR images to decode before triggering print dialog
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            try {
              document.body.removeChild(iframe);
            } catch {
              // ignore
            }
          }, 1500);
        }, 250);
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
  };

  if (!isOpen) return null;

  const headerTitle = (prefs.customHeader || storeName || 'SAI SAMARTH MEDICAL').trim();
  const mmToPx = 3.7795 * previewZoom;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base">Advanced Barcode &amp; 2D Sticker Print Studio</h3>
                <span className="text-[10px] bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded font-mono font-bold">
                  THERMAL + A4 + CUSTOM MM
                </span>
              </div>
              <p className="text-[11px] text-teal-200/80">
                Real scannable Code-128 / EAN-13 &amp; 2D GS1 QR labels — customize sticker size, fields, copies &amp; batch queue
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: Sticker Designer & Bulk Queue (7 cols) */}
          <div className="lg:col-span-6 p-4 sm:p-5 overflow-y-auto space-y-4 border-b lg:border-b-0 lg:border-r border-slate-200 text-xs">
            {/* 1. Sticker Size & Layout Presets */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <LayoutGrid className="w-4 h-4 text-[#008F91]" />
                  <span>1. Sticker Size &amp; Paper Layout</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPrefs(DEFAULT_LABEL_PREFS)}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-1.5">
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

              {/* Dimension Fine-Tuning (always editable!) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Paper</label>
                  <select
                    value={prefs.paperKind}
                    onChange={(e) =>
                      setPrefs((p) => ({
                        ...p,
                        presetId: 'custom',
                        paperKind: e.target.value as 'thermal' | 'a4'
                      }))
                    }
                    className="w-full px-1.5 py-1 bg-white border border-slate-300 rounded text-[11px] font-bold"
                  >
                    <option value="thermal">Thermal</option>
                    <option value="a4">A4 Sheet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Width mm</label>
                  <input
                    type="number"
                    min={20}
                    max={200}
                    step={0.5}
                    value={prefs.widthMm}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, presetId: 'custom', widthMm: Math.max(20, Number(e.target.value) || 50) }))
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Height mm</label>
                  <input
                    type="number"
                    min={15}
                    max={150}
                    step={0.5}
                    value={prefs.heightMm}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, presetId: 'custom', heightMm: Math.max(15, Number(e.target.value) || 25) }))
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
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
                      setPrefs((p) => ({ ...p, presetId: 'custom', columns: Math.min(8, Math.max(1, Number(e.target.value) || 1)) }))
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Gap X mm</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={prefs.gapXMm}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, presetId: 'custom', gapXMm: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Gap Y mm</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={prefs.gapYMm}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, presetId: 'custom', gapYMm: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Code Type (1D / 2D QR / Combo) & Fields */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#008F91]" />
                <span>2. Barcode Type &amp; Sticker Fields</span>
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

              {/* Checkboxes for what appears on sticker */}
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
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
                    className="flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-teal-300"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((prefs as any)[f.key])}
                      onChange={(e) => setPrefs((p) => ({ ...p, [f.key]: e.target.checked }))}
                      className="accent-[#008F91] cursor-pointer"
                    />
                    <span className="text-[10px] font-semibold text-slate-700">{f.label}</span>
                  </label>
                ))}
              </div>

              {/* Style Controls: Store Header Override, Border, Font Scale, Barcode Height */}
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Header Text Override</label>
                  <input
                    type="text"
                    value={prefs.customHeader}
                    onChange={(e) => setPrefs((p) => ({ ...p, customHeader: e.target.value }))}
                    placeholder={storeName}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-[11px] font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Cut Border</label>
                  <select
                    value={prefs.borderStyle}
                    onChange={(e) => setPrefs((p) => ({ ...p, borderStyle: e.target.value as StickerBorderStyle }))}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-[11px] font-bold"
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
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-[11px] font-bold"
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
                    min={18}
                    max={52}
                    step={2}
                    value={prefs.barcodeHeightPx}
                    onChange={(e) => setPrefs((p) => ({ ...p, barcodeHeightPx: Number(e.target.value) }))}
                    className="w-full accent-[#008F91] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 3. Multi-Item Sticker Print Queue */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">
                  3. Sticker Queue ({queue.length} Items • {totalCopies} Stickers)
                </span>
                <button
                  type="button"
                  onClick={addCustomSticker}
                  className="px-2.5 py-1 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>+ Custom Sticker</span>
                </button>
              </div>

              {/* Search catalog to add more items */}
              {catalogItems.length > 0 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Add medicine to print queue (search name, salt, or barcode)..."
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                  />
                  {filteredCatalog.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl z-20 max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {filteredCatalog.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => addCatalogItemToQueue(m)}
                          className="w-full px-3 py-2 text-left hover:bg-teal-50 flex items-center justify-between text-[11px] cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{m.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {m.barcode || 'No barcode'} • B:{m.batchNumber || 'STD'}
                            </div>
                          </div>
                          <span className="font-bold text-[#008F91]">₹{Number(m.mrp || 0).toFixed(2)} + Add</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Queue Items List */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {queue.length === 0 ? (
                  <div className="p-4 text-center text-slate-400 bg-white rounded-lg border border-dashed border-slate-300">
                    No stickers in queue. Search a medicine above or click <strong>+ Custom Sticker</strong>.
                  </div>
                ) : (
                  queue.map((item) => (
                    <div key={item.id} className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-2 shadow-2xs">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateQueueItem(item.id, { name: e.target.value })}
                          className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-bold text-[11px] text-slate-900"
                          placeholder="Medicine / Label Name"
                        />
                        <div className="flex items-center gap-1 bg-teal-50 border border-teal-200 rounded-lg px-1.5 py-0.5">
                          <Copy className="w-3 h-3 text-teal-700" />
                          <span className="text-[10px] font-bold text-teal-900">Qty:</span>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={item.copies}
                            onChange={(e) =>
                              updateQueueItem(item.id, { copies: Math.min(500, Math.max(1, Number(e.target.value) || 1)) })
                            }
                            className="w-12 px-1 py-0.5 bg-white border border-teal-300 rounded text-center font-mono font-black text-[11px]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeQueueItem(item.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove from print queue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-5 gap-1.5">
                        <input
                          type="text"
                          value={item.barcode}
                          onChange={(e) => updateQueueItem(item.id, { barcode: e.target.value })}
                          className="sm:col-span-2 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono text-[10px] font-bold"
                          placeholder="Barcode Value"
                          title="Barcode Number"
                        />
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
                          title="MRP"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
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
                        {item.stockQty && item.stockQty > 0 && (
                          <button
                            type="button"
                            onClick={() => updateQueueItem(item.id, { copies: Math.min(500, item.stockQty!) })}
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                          >
                            Stock ({item.stockQty}×)
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: True-Scale Live Sticker Preview (5 cols) */}
          <div className="lg:col-span-6 bg-slate-100 p-4 sm:p-5 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <div>
                <h4 className="text-xs font-black text-slate-800">
                  Live Sticker Sheet Preview ({prefs.widthMm} × {prefs.heightMm} mm • {prefs.columns} col)
                </h4>
                <p className="text-[10px] text-slate-500">
                  Showing {Math.min(expandedStickers.length, 40)} of {totalCopies} sticker{totalCopies === 1 ? '' : 's'} • 100% Real Scannable Output
                </p>
              </div>
              <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                  className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono font-bold px-1">{Math.round(previewZoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                  className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-200/70 rounded-xl border border-slate-300 p-4 flex justify-center items-start">
              {expandedStickers.length === 0 ? (
                <div className="text-xs text-slate-500 self-center">Add an item to preview stickers</div>
              ) : (
                <div
                  className="bg-white shadow-lg p-3 rounded-lg"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${prefs.columns}, ${prefs.widthMm * mmToPx}px)`,
                    columnGap: `${prefs.gapXMm * mmToPx}px`,
                    rowGap: `${prefs.gapYMm * mmToPx}px`
                  }}
                >
                  {expandedStickers.slice(0, 40).map(({ item, copyIdx }) => {
                    const qrPayload = getQrPayloadForItem(item);
                    const qrSrc = qrDataUrls[`${item.id}:${qrPayload}`];
                    const scale = prefs.fontScalePct / 100;
                    const qrPx = Math.round(
                      Math.min(prefs.heightMm * 0.56, prefs.symbology === 'COMBO' ? 14 : 18) * mmToPx
                    );

                    return (
                      <div
                        key={`${item.id}-${copyIdx}`}
                        style={{
                          width: `${prefs.widthMm * mmToPx}px`,
                          height: `${prefs.heightMm * mmToPx}px`,
                          padding: `${1 * mmToPx}px ${1.4 * mmToPx}px`,
                          border:
                            prefs.borderStyle === 'dashed'
                              ? '1px dashed #64748b'
                              : prefs.borderStyle === 'solid'
                              ? '1px solid #0f172a'
                              : '1px dotted #e2e8f0'
                        }}
                        className="bg-white flex flex-col justify-between items-center text-center overflow-hidden select-none"
                      >
                        {prefs.showStoreName && (
                          <div
                            style={{ fontSize: `${8.5 * scale * previewZoom}px` }}
                            className="font-black uppercase tracking-tight text-slate-900 truncate max-w-full leading-none"
                          >
                            {headerTitle}
                          </div>
                        )}
                        {prefs.showProductName && (
                          <div
                            style={{ fontSize: `${10.5 * scale * previewZoom}px` }}
                            className="font-extrabold text-slate-950 truncate max-w-full leading-tight"
                          >
                            {item.name}
                          </div>
                        )}
                        {prefs.showGeneric && item.genericName && (
                          <div
                            style={{ fontSize: `${8 * scale * previewZoom}px` }}
                            className="text-slate-600 truncate max-w-full leading-none"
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
                              barWidth={prefs.widthMm <= 40 ? 1.2 : 1.45}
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
                                  style={{ fontSize: `${8.5 * scale * previewZoom}px` }}
                                  className="font-mono font-bold text-slate-900 leading-none"
                                >
                                  {item.barcode}
                                </span>
                              )}
                            </div>
                          )}
                          {prefs.symbology === 'COMBO' && (
                            <div className="flex items-center justify-center gap-1 w-full">
                              <div className="flex-1 min-w-0">
                                <RealBarcodeSvg
                                  code={item.barcode}
                                  format={prefs.barcodeFormat}
                                  height={Math.round(prefs.barcodeHeightPx * previewZoom)}
                                  barWidth={1.15}
                                  displayValue={prefs.showBarcodeText}
                                  fontSize={Math.round(8.5 * scale * previewZoom)}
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
                            style={{ fontSize: `${8.2 * scale * previewZoom}px` }}
                            className="w-full flex items-center justify-between gap-1 border-t border-slate-200 pt-0.5 text-slate-900 leading-none"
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
                            <span className="font-black whitespace-nowrap">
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
              )}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>
              Ready: <strong>{totalCopies}</strong> sticker{totalCopies === 1 ? '' : 's'} ({prefs.widthMm}×{prefs.heightMm}mm,{' '}
              {prefs.symbology === '1D' ? '1D Code-128' : prefs.symbology === '2D_QR' ? '2D QR/GS1' : '1D + 2D Combo'})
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
