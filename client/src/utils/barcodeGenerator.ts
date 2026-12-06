// Real Scannable 1D (Code-128 / EAN-13) + 2D (QR / GS1) Barcode Generator
// Produces crisp ISO-compliant vector SVGs and high-DPI QR codes for thermal & A4 sticker printing.

import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';

export type BarcodeFormatMode = 'CODE128' | 'EAN13' | 'CODE39';

export interface BarcodeRenderOptions {
  format?: BarcodeFormatMode;
  height?: number;
  width?: number; // bar module width in px
  displayValue?: boolean;
  fontSize?: number;
  margin?: number;
  lineColor?: string;
  background?: string;
}

/**
 * Resolves a safe JsBarcode format for arbitrary pharmacy barcodes.
 */
export function isValidEan13(code: string): boolean {
  const clean = (code || '').trim();
  if (/^\d{12}$/.test(clean)) return true;
  if (!/^\d{13}$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(clean[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return Number(clean[12]) === check;
}

export function generateValidEan13(seed?: string): string {
  const digitsOnly = (seed || '').replace(/\D/g, '');
  let body12 = '';
  if (digitsOnly.length >= 12) {
    body12 = digitsOnly.slice(0, 12);
  } else {
    const suffix = `${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
    body12 = `890${digitsOnly}${suffix}`.replace(/\D/g, '').slice(0, 12).padEnd(12, '0');
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${body12}${check}`;
}

export function resolveSafeBarcodeFormat(code: string, preferred: BarcodeFormatMode = 'CODE128'): BarcodeFormatMode {
  const clean = (code || '').trim();
  if (preferred === 'EAN13' && isValidEan13(clean)) {
    return 'EAN13';
  }
  if (preferred === 'CODE39' && /^[0-9A-Z\-. $/+%]+$/.test(clean)) {
    return 'CODE39';
  }
  return 'CODE128';
}

/**
 * Generates an inline SVG string for a real scannable 1D barcode (for iframe thermal/A4 printouts).
 */
export function generate1DBarcodeSvgMarkup(
  rawCode: string,
  options: BarcodeRenderOptions = {}
): string {
  const code = (rawCode || '8901030829145').trim() || '8901030829145';
  const format = resolveSafeBarcodeFormat(code, options.format || 'CODE128');

  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const runBarcode = (fmt: BarcodeFormatMode) => {
      JsBarcode(svg, code, {
        format: fmt,
        width: options.width ?? 1.6,
        height: options.height ?? 36,
        displayValue: options.displayValue ?? true,
        fontSize: options.fontSize ?? 11,
        font: 'monospace',
        fontOptions: 'bold',
        textMargin: 2,
        margin: options.margin ?? 4,
        lineColor: options.lineColor ?? '#000000',
        background: options.background ?? '#ffffff'
      });
    };

    try {
      runBarcode(format);
    } catch {
      // Fallback to CODE128 if e.g. EAN13 check digit didn't match
      runBarcode('CODE128');
    }

    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('style', 'max-width:100%;max-height:100%;width:auto;height:auto;display:block;margin:0 auto;');
    return svg.outerHTML;
  } catch {
    return `<div style="font-family:monospace;font-size:11px;font-weight:bold;border:1px solid #000;padding:2px 6px;">${code}</div>`;
  }
}

/**
 * Generates a high-DPI 2D QR Data URL (for 2D scanner guns & printouts).
 */
export async function generate2DQrDataUrl(payload: string, sizePx = 160): Promise<string> {
  const text = (payload || '8901030829145').trim() || '8901030829145';
  return QRCode.toDataURL(text, {
    width: Math.max(sizePx, 120),
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });
}

/**
 * Builds a GS1-compatible or delimited 2D QR payload so PHARMA SEVEN's 2D scanner engine
 * automatically extracts Medicine Barcode + Batch + Expiry on a single trigger pull!
 */
export function buildSmart2DPayload(params: {
  barcode: string;
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD or MM/YY
}): string {
  const code = (params.barcode || '').trim();
  if (!code) return '8901030829145';

  const batch = (params.batchNumber || '').trim();
  const rawExp = (params.expiryDate || '').trim();

  // Convert YYYY-MM-DD or MM/YY to GS1 YYMMDD
  let yymmdd = '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawExp)) {
    yymmdd = rawExp.slice(2, 4) + rawExp.slice(5, 7) + rawExp.slice(8, 10);
  } else if (/^\d{2}\/\d{2}$/.test(rawExp)) {
    const [mm, yy] = rawExp.split('/');
    yymmdd = `${yy}${mm}28`;
  } else if (/^\d{4}-\d{2}$/.test(rawExp)) {
    yymmdd = rawExp.slice(2, 4) + rawExp.slice(5, 7) + '28';
  }

  // If numeric 12-14 digit GTIN/EAN, emit parenthesized GS1 QR (parsed by parseScannedBarcode Case 1)
  if (/^\d{12,14}$/.test(code) && (batch || yymmdd)) {
    const gtin14 = code.padStart(14, '0');
    return `(01)${gtin14}${yymmdd ? `(17)${yymmdd}` : ''}${batch ? `(10)${batch}` : ''}`;
  }

  if (batch || rawExp) {
    return `${code}|${batch || 'STD'}|${rawExp || ''}`.replace(/\|$/, '');
  }

  return code;
}

/**
 * React SVG component rendering a 100% real scannable 1D barcode (Code-128 / EAN-13 / Code-39).
 */
export const RealBarcodeSvg: React.FC<{
  code: string;
  format?: BarcodeFormatMode;
  height?: number;
  barWidth?: number;
  displayValue?: boolean;
  fontSize?: number;
  className?: string;
}> = ({
  code,
  format = 'CODE128',
  height = 38,
  barWidth = 1.6,
  displayValue = true,
  fontSize = 11,
  className = ''
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const clean = (code || '8901030829145').trim() || '8901030829145';
    const targetFmt = resolveSafeBarcodeFormat(clean, format);

    const draw = (fmt: BarcodeFormatMode) => {
      JsBarcode(el, clean, {
        format: fmt,
        width: barWidth,
        height,
        displayValue,
        fontSize,
        font: 'monospace',
        fontOptions: 'bold',
        textMargin: 2,
        margin: 4,
        lineColor: '#000000',
        background: '#ffffff'
      });
    };

    try {
      draw(targetFmt);
    } catch {
      try {
        draw('CODE128');
      } catch {
        // ignore invalid input edge case
      }
    }
  }, [code, format, height, barWidth, displayValue, fontSize]);

  return React.createElement('svg', {
    ref: svgRef,
    preserveAspectRatio: 'xMidYMid meet',
    style: { maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto' },
    className: `block mx-auto ${className}`
  });
};
