// Universal 1D + 2D Hardware Barcode & QR / GS1-DataMatrix Engine
// Tuned for EVM EWLS-126 2D Wireless/USB Guns, 2.4G/Bluetooth Imagers, USB-COM Serial & Wired Lasers

import { useEffect, useRef, useState } from 'react';

export interface ParsedBarcodePayload {
  raw: string;
  primaryCode: string;
  alternateCodes: string[];
  gtin14?: string;
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
  mfgDate?: string; // YYYY-MM-DD
  serialNo?: string;
  symbology: '1D' | '2D_GS1' | '2D_QR' | 'URL_QR';
}

export interface HardwareScanMeta {
  avgGapMs: number;
  durationMs: number;
  suffix: 'Enter' | 'Tab' | 'IdleBurst' | 'Serial' | 'HID';
  charCount: number;
}

export interface SerialScannerStatus {
  supported: boolean;
  connected: boolean;
  portLabel: string;
  baudRate?: number;
  error?: string;
}

export interface HidScannerStatus {
  supported: boolean;
  connected: boolean;
  deviceLabel: string;
  error?: string;
}

export interface BleScannerStatus {
  supported: boolean;
  connected: boolean;
  deviceLabel: string;
  error?: string;
}

export type ScannerTransportMode = 'HID_KEYBOARD' | 'SERIAL_COM' | 'USB_HID_POS' | 'BLUETOOTH_BLE';

export interface ScannerActivitySnapshot {
  lastTransport: ScannerTransportMode | null;
  lastCode: string;
  lastAvgGapMs: number;
  lastScanAt: string;
  totalScans: number;
}

export interface HardwareScannerDeviceInfo {
  id: string;
  kind: string;
  label: string;
}

export interface HardwareConnectionSnapshot {
  connected: boolean;
  checking: boolean;
  source: 'USB_HID' | 'BLUETOOTH' | 'SERIAL_COM' | 'USB_HID_POS' | 'BLUETOOTH_BLE' | 'LIVE_BURST' | 'DISCONNECTED';
  label: string;
  deviceCount: number;
  devices: HardwareScannerDeviceInfo[];
  osProbeSupported: boolean;
  lastCheckedAt: string;
}

const HARDWARE_SCAN_EVENT = 'pharma-hardware-scan';

function formatGs1Date(yymmdd: string): string | undefined {
  if (!/^\d{6}$/.test(yymmdd)) return undefined;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = parseInt(yymmdd.slice(2, 4), 10);
  let dd = parseInt(yymmdd.slice(4, 6), 10);
  if (mm < 1 || mm > 12) return undefined;
  const year = yy >= 80 ? 1900 + yy : 2000 + yy;
  if (dd === 0) {
    dd = new Date(year, mm, 0).getDate();
  }
  const ddStr = String(Math.min(31, Math.max(1, dd))).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');
  return `${year}-${mmStr}-${ddStr}`;
}

/**
 * Normalizes raw output from 1D/2D scanners (including EVM EWLS-126 DataMatrix / GS1 / QR).
 * Strips AIM symbology prefixes (]d2, ]C1, ]Q1, ]E0) and leading FNC1 (\x1D), extracts GTIN/EAN-13, Batch & Expiry.
 */
export function parseScannedBarcode(rawInput: string): ParsedBarcodePayload {
  const cleanedRaw = (rawInput || '')
    .replace(/[\r\n\t\x02\x03\x04]/g, '')
    .trim();

  // Strip AIM Symbology IDs emitted by 2D imagers (e.g. ]d2 = GS1 DataMatrix, ]C1 = GS1-128, ]Q1 = QR, ]E0 = EAN-13)
  // Also strip leading Group Separator (\x1d / FNC1) if emitted at start of GS1 DataMatrix
  const noAim = cleanedRaw
    .replace(/^\]([a-zA-Z][0-9A-Za-z])/, '')
    .replace(/^\x1d+/, '');

  const alternates = new Set<string>();
  const addAlt = (v?: string | null) => {
    if (!v) return;
    const s = String(v).trim();
    if (!s) return;
    alternates.add(s);
    if (/^0\d{13}$/.test(s)) alternates.add(s.slice(1)); // GTIN-14 -> EAN-13
    if (/^\d{13}$/.test(s)) alternates.add('0' + s);     // EAN-13 -> GTIN-14
    const noLeadingZeros = s.replace(/^0+/, '');
    if (noLeadingZeros.length >= 6) alternates.add(noLeadingZeros);
  };

  addAlt(noAim);
  if (cleanedRaw !== noAim) addAlt(cleanedRaw);

  let primaryCode = noAim;
  let gtin14: string | undefined;
  let batchNumber: string | undefined;
  let expiryDate: string | undefined;
  let mfgDate: string | undefined;
  let serialNo: string | undefined;
  let symbology: ParsedBarcodePayload['symbology'] = '1D';

  // Case 1: Parenthesized GS1 Human-Readable QR / DataMatrix e.g. (01)08901234567890(17)271231(10)B123
  if (noAim.includes('(01)') || /\(\d{2,4}\)/.test(noAim)) {
    symbology = '2D_GS1';
    const gtinMatch = noAim.match(/\(01\)(\d{14})/);
    const eanMatch = noAim.match(/\(01\)(\d{12,14})/);
    const expMatch = noAim.match(/\(17\)(\d{6})/);
    const mfgMatch = noAim.match(/\(11\)(\d{6})/);
    const batchMatch = noAim.match(/\(10\)([^\(\x1d]+)/);
    const serialMatch = noAim.match(/\(21\)([^\(\x1d]+)/);

    if (gtinMatch) {
      gtin14 = gtinMatch[1];
      primaryCode = gtin14.startsWith('0') ? gtin14.slice(1) : gtin14;
      addAlt(gtin14);
      addAlt(primaryCode);
    } else if (eanMatch) {
      primaryCode = eanMatch[1];
      addAlt(primaryCode);
    }
    if (expMatch) expiryDate = formatGs1Date(expMatch[1]);
    if (mfgMatch) mfgDate = formatGs1Date(mfgMatch[1]);
    if (batchMatch) batchNumber = batchMatch[1].trim();
    if (serialMatch) serialNo = serialMatch[1].trim();
  }
  // Case 2: Raw GS1 DataMatrix / FNC1 format: e.g. 01089012345678901727123110BATCH\x1d21SERIAL
  else if (/^01\d{14}/.test(noAim)) {
    symbology = '2D_GS1';
    gtin14 = noAim.slice(2, 16);
    primaryCode = gtin14.startsWith('0') ? gtin14.slice(1) : gtin14;
    addAlt(gtin14);
    addAlt(primaryCode);

    let rest = noAim.slice(16);
    let safety = 0;
    while (rest.length > 0 && safety < 12) {
      safety++;
      if (rest.charCodeAt(0) === 29) {
        rest = rest.slice(1);
        continue;
      }
      if (rest.startsWith('17') && /^\d{6}/.test(rest.slice(2, 8))) {
        expiryDate = formatGs1Date(rest.slice(2, 8));
        rest = rest.slice(8);
      } else if (rest.startsWith('11') && /^\d{6}/.test(rest.slice(2, 8))) {
        mfgDate = formatGs1Date(rest.slice(2, 8));
        rest = rest.slice(8);
      } else if (rest.startsWith('10')) {
        const gsIdx = rest.indexOf('\x1d');
        if (gsIdx > -1) {
          batchNumber = rest.slice(2, gsIdx).trim();
          rest = rest.slice(gsIdx + 1);
        } else {
          const ai21 = rest.slice(2).search(/21[A-Za-z0-9]{4,}$/);
          if (ai21 > 0) {
            batchNumber = rest.slice(2, 2 + ai21).trim();
            serialNo = rest.slice(4 + ai21).trim();
            rest = '';
          } else {
            batchNumber = rest.slice(2).trim();
            rest = '';
          }
        }
      } else if (rest.startsWith('21')) {
        const gsIdx = rest.indexOf('\x1d');
        if (gsIdx > -1) {
          serialNo = rest.slice(2, gsIdx).trim();
          rest = rest.slice(gsIdx + 1);
        } else {
          serialNo = rest.slice(2).trim();
          rest = '';
        }
      } else {
        break;
      }
    }
  }
  // Case 3: JSON QR Payload
  else if (noAim.startsWith('{') && noAim.endsWith('}')) {
    symbology = '2D_QR';
    try {
      const parsedJson = JSON.parse(noAim);
      const code = parsedJson.barcode || parsedJson.gtin || parsedJson.ean || parsedJson.code || parsedJson.sku;
      if (code) {
        primaryCode = String(code).trim();
        addAlt(primaryCode);
      }
      if (parsedJson.batch || parsedJson.batchNumber) batchNumber = String(parsedJson.batch || parsedJson.batchNumber);
      if (parsedJson.expiry || parsedJson.expiryDate) expiryDate = String(parsedJson.expiry || parsedJson.expiryDate);
    } catch {
      // Fallback to raw
    }
  }
  // Case 4: Pharma URL QR containing GTIN / EAN-13 (e.g. https://trace.pharma/01/08901234567890)
  else if (/^https?:\/\//i.test(noAim)) {
    symbology = 'URL_QR';
    const gtinInUrl = noAim.match(/\/01\/(\d{13,14})/) || noAim.match(/(890\d{10})/) || noAim.match(/(\d{12,14})/);
    if (gtinInUrl) {
      primaryCode = gtinInUrl[1].length === 14 && gtinInUrl[1].startsWith('0')
        ? gtinInUrl[1].slice(1)
        : gtinInUrl[1];
      addAlt(gtinInUrl[1]);
      addAlt(primaryCode);
    }
  }
  // Case 5: Pipe / Semicolon delimited 2D QR (e.g. 8901030829145|DOLO650|BATCH22|2027-12-31)
  else if (noAim.includes('|') || noAim.includes(';')) {
    symbology = '2D_QR';
    const parts = noAim.split(/[|;]/).map(s => s.trim()).filter(Boolean);
    if (parts[0]) {
      primaryCode = parts[0];
      addAlt(parts[0]);
    }
    const batchCand = parts.find(p => /^[A-Z0-9]{4,14}$/i.test(p) && p !== primaryCode && !/^\d{12,14}$/.test(p));
    if (batchCand) batchNumber = batchCand;
    const expCand = parts.find(p => /^\d{4}-\d{2}-\d{2}$/.test(p));
    if (expCand) expiryDate = expCand;
  }

  return {
    raw: cleanedRaw.replace(/\x1d/g, ''),
    primaryCode: primaryCode.replace(/\x1d/g, ''),
    alternateCodes: Array.from(alternates).map(c => c.replace(/\x1d/g, '')).filter(Boolean),
    gtin14,
    batchNumber,
    expiryDate,
    mfgDate,
    serialNo,
    symbology
  };
}

/**
 * Matches parsed barcode alternates against a list of medicines/items safely.
 */
export function findMedicineByScan<T extends { id?: string; barcode?: string; name?: string }>(
  items: T[],
  parsed: ParsedBarcodePayload
): T | undefined {
  if (!items || items.length === 0) return undefined;
  const candidateSet = new Set(parsed.alternateCodes.map(c => c.toLowerCase()));
  candidateSet.add(parsed.primaryCode.toLowerCase());

  // 1. Exact barcode match (most accurate)
  const byBarcode = items.find(m => m.barcode && candidateSet.has(m.barcode.trim().toLowerCase()));
  if (byBarcode) return byBarcode;

  // 2. Stripped leading-zero barcode match
  const byZeroTrim = items.find(m => {
    const b = (m.barcode || '').trim().replace(/^0+/, '').toLowerCase();
    return b && candidateSet.has(b);
  });
  if (byZeroTrim) return byZeroTrim;

  // 3. SKU / ID fallback
  return items.find(m => m.id && candidateSet.has(m.id.trim().toLowerCase()));
}

function restoreInputValue(el: HTMLInputElement | HTMLTextAreaElement, valueToRestore: string) {
  try {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, valueToRestore);
    } else {
      el.value = valueToRestore;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } catch {
    el.value = valueToRestore;
  }
}

/**
 * Fallback physical key mapper for when Windows IME (Marathi/Hindi/etc.) reports e.key === 'Process' or 'Unidentified'.
 */
function resolveCharFromKeyboardEvent(e: KeyboardEvent): string {
  if (e.key && e.key.length === 1) return e.key;
  if (e.key !== 'Process' && e.key !== 'Unidentified' && e.key !== 'Dead') return '';

  const code = e.code || '';
  if (/^Digit(\d)$/.test(code)) return code.slice(5);
  if (/^Numpad(\d)$/.test(code)) return code.slice(6);
  if (/^Key([A-Z])$/.test(code)) {
    const letter = code.slice(3);
    return e.shiftKey ? letter : letter.toLowerCase();
  }
  const codeMap: Record<string, string> = {
    Space: ' ',
    Minus: e.shiftKey ? '_' : '-',
    Equal: e.shiftKey ? '+' : '=',
    Slash: e.shiftKey ? '?' : '/',
    Period: e.shiftKey ? '>' : '.',
    Comma: e.shiftKey ? '<' : ',',
    Semicolon: e.shiftKey ? ':' : ';',
    Quote: e.shiftKey ? '"' : "'",
    Backquote: e.shiftKey ? '~' : '`',
    Backslash: e.shiftKey ? '|' : '\\',
    BracketLeft: e.shiftKey ? '{' : '[',
    BracketRight: e.shiftKey ? '}' : ']',
    NumpadAdd: '+',
    NumpadSubtract: '-',
    NumpadMultiply: '*',
    NumpadDivide: '/',
    NumpadDecimal: '.'
  };
  return codeMap[code] || '';
}

// ============================================================================
// Web Serial (USB Virtual COM) Scanner Connector for EVM EWLS-126 / 2D Guns
// ============================================================================
let activeSerialPort: any = null;
let activeSerialReader: any = null;
let serialKeepReading = false;
let serialStatus: SerialScannerStatus = {
  supported: typeof navigator !== 'undefined' && 'serial' in navigator,
  connected: false,
  portLabel: ''
};
const serialListeners = new Set<(status: SerialScannerStatus) => void>();

function notifySerialListeners(patch: Partial<SerialScannerStatus>) {
  serialStatus = { ...serialStatus, ...patch };
  serialListeners.forEach(fn => {
    try {
      fn(serialStatus);
    } catch {
      // ignore
    }
  });
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function getSerialScannerStatus(): SerialScannerStatus {
  return serialStatus;
}

export function subscribeSerialStatus(cb: (status: SerialScannerStatus) => void): () => void {
  serialListeners.add(cb);
  cb(serialStatus);
  return () => serialListeners.delete(cb);
}

const SERIAL_BAUD_STORAGE_KEY = 'pharmaseven_serial_baud';

export function getSavedSerialBaudRate(): number {
  try {
    const raw = Number(localStorage.getItem(SERIAL_BAUD_STORAGE_KEY));
    if ([9600, 19200, 38400, 57600, 115200].includes(raw)) return raw;
  } catch {
    // ignore
  }
  return 9600;
}

export function saveSerialBaudRate(baudRate: number): void {
  try {
    localStorage.setItem(SERIAL_BAUD_STORAGE_KEY, String(baudRate));
  } catch {
    // ignore
  }
}

async function startReadingSerialPort(port: any, baudRate = getSavedSerialBaudRate()) {
  let effectiveBaud = baudRate;
  try {
    if (!port.readable) {
      try {
        await port.open({ baudRate: effectiveBaud });
      } catch (openErr) {
        const fallbackBaud = effectiveBaud === 9600 ? 115200 : 9600;
        try {
          await port.open({ baudRate: fallbackBaud });
          effectiveBaud = fallbackBaud;
        } catch {
          throw openErr;
        }
      }
    }
    saveSerialBaudRate(effectiveBaud);
    activeSerialPort = port;
    serialKeepReading = true;
    const info = typeof port.getInfo === 'function' ? port.getInfo() : {};
    const label = info.usbVendorId
      ? `USB/BT Scanner (VID:${info.usbVendorId.toString(16).toUpperCase()})`
      : 'USB / Bluetooth COM Scanner';

    notifySerialListeners({ connected: true, portLabel: label, baudRate: effectiveBaud, error: undefined });

    const decoder = new TextDecoder();
    let serialBuffer = '';
    let flushTimer: number | null = null;

    const emitSerialBuffer = () => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
      }
      const code = serialBuffer.replace(/[\r\n]+$/, '').trim();
      serialBuffer = '';
      if (code.length >= 3) {
        window.dispatchEvent(
          new CustomEvent(HARDWARE_SCAN_EVENT, {
            detail: { raw: code, source: 'Serial', durationMs: 10, avgGapMs: 1 }
          })
        );
      }
    };

    while (port.readable && serialKeepReading) {
      activeSerialReader = port.readable.getReader();
      try {
        while (serialKeepReading) {
          const { value, done } = await activeSerialReader.read();
          if (done) break;
          if (value) {
            serialBuffer += decoder.decode(value, { stream: true });
            if (serialBuffer.includes('\r') || serialBuffer.includes('\n')) {
              const lines = serialBuffer.split(/[\r\n]+/);
              const completeLines = lines.slice(0, -1);
              serialBuffer = lines[lines.length - 1] || '';
              for (const line of completeLines) {
                const clean = line.trim();
                if (clean.length >= 3) {
                  window.dispatchEvent(
                    new CustomEvent(HARDWARE_SCAN_EVENT, {
                      detail: { raw: clean, source: 'Serial', durationMs: 10, avgGapMs: 1 }
                    })
                  );
                }
              }
              if (flushTimer !== null) {
                window.clearTimeout(flushTimer);
                flushTimer = null;
              }
            } else {
              if (flushTimer !== null) window.clearTimeout(flushTimer);
              flushTimer = window.setTimeout(emitSerialBuffer, 110);
            }
          }
        }
      } finally {
        try {
          activeSerialReader.releaseLock();
        } catch {
          // ignore
        }
        activeSerialReader = null;
      }
    }
  } catch (err: any) {
    notifySerialListeners({
      connected: false,
      portLabel: '',
      error: err?.message || 'Failed to read from serial scanner'
    });
  }
}

export async function connectSerialScanner(baudRate = 9600): Promise<SerialScannerStatus> {
  if (!isWebSerialSupported()) {
    const errStatus: SerialScannerStatus = {
      supported: false,
      connected: false,
      portLabel: '',
      error: 'Web Serial is not supported in this browser. Use Chrome, Edge, or PHARMA SEVEN Desktop.'
    };
    notifySerialListeners(errStatus);
    return errStatus;
  }

  try {
    await disconnectSerialScanner();
    const port = await (navigator as any).serial.requestPort();
    void startReadingSerialPort(port, baudRate);
    // Give port.open a brief tick to surface immediate open errors or update status
    await new Promise(resolve => setTimeout(resolve, 120));
    return getSerialScannerStatus();
  } catch (err: any) {
    const isNotFound = err?.name === 'NotFoundError';
    notifySerialListeners({
      connected: false,
      portLabel: '',
      error: isNotFound
        ? 'No USB COM / Serial port found or selected. Note: If your 2D gun is in USB Keyboard (HID) mode, just click the scan box and pull the trigger — no COM connect needed!'
        : err?.message || 'Serial connection failed'
    });
    return getSerialScannerStatus();
  }
}

export async function disconnectSerialScanner(): Promise<void> {
  serialKeepReading = false;
  try {
    if (activeSerialReader) {
      await activeSerialReader.cancel();
    }
  } catch {
    // ignore
  }
  try {
    if (activeSerialPort) {
      await activeSerialPort.close();
    }
  } catch {
    // ignore
  }
  activeSerialPort = null;
  activeSerialReader = null;
  notifySerialListeners({ connected: false, portLabel: '', baudRate: undefined, error: undefined });
}

// Auto-reconnect previously authorized USB/Bluetooth Serial scanners & hot-plug listeners
if (typeof navigator !== 'undefined' && 'serial' in navigator) {
  const serialApi = (navigator as any).serial;
  serialApi
    .getPorts()
    .then((ports: any[]) => {
      if (ports && ports.length > 0 && !activeSerialPort) {
        void startReadingSerialPort(ports[0], getSavedSerialBaudRate());
      }
    })
    .catch(() => {});

  serialApi.addEventListener?.('connect', (ev: any) => {
    const port = ev?.target;
    if (port && !activeSerialPort) {
      void startReadingSerialPort(port, getSavedSerialBaudRate());
    }
  });

  serialApi.addEventListener?.('disconnect', (ev: any) => {
    if (ev?.target && ev.target === activeSerialPort) {
      void disconnectSerialScanner();
    }
  });
}

// ============================================================================
// WebHID (USB HID-POS / 2D Scanner) Connector
// ============================================================================
let activeHidDevice: any = null;
let hidInputHandler: ((ev: any) => void) | null = null;
let hidStatus: HidScannerStatus = {
  supported: typeof navigator !== 'undefined' && 'hid' in navigator,
  connected: false,
  deviceLabel: ''
};
const hidListeners = new Set<(status: HidScannerStatus) => void>();

function notifyHidListeners(patch: Partial<HidScannerStatus>) {
  hidStatus = { ...hidStatus, ...patch };
  hidListeners.forEach(fn => {
    try {
      fn(hidStatus);
    } catch {
      // ignore
    }
  });
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator;
}

export function getHidScannerStatus(): HidScannerStatus {
  return hidStatus;
}

export function subscribeHidStatus(cb: (status: HidScannerStatus) => void): () => void {
  hidListeners.add(cb);
  cb(hidStatus);
  return () => hidListeners.delete(cb);
}

function extractHidBarcodeText(dataView: DataView): string {
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
  let out = '';
  // HID-POS reports (USB Usage Page 0x8C) typically start with length byte at index 0 or 1,
  // followed by printable ASCII + GS (\x1D) + optional trailing zeros/flags.
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 29) {
      out += String.fromCharCode(b);
    }
  }
  return out.trim();
}

async function attachHidDevice(device: any) {
  if (!device) return;
  if (!device.opened) {
    await device.open();
  }
  activeHidDevice = device;
  const label = device.productName || `USB HID Scanner (VID:${Number(device.vendorId || 0).toString(16).toUpperCase()})`;
  notifyHidListeners({ connected: true, deviceLabel: label, error: undefined });

  let hidBuffer = '';
  let hidFlushTimer: number | null = null;

  const flushHidBuffer = () => {
    if (hidFlushTimer !== null) {
      window.clearTimeout(hidFlushTimer);
      hidFlushTimer = null;
    }
    const clean = hidBuffer.replace(/[\r\n]+$/, '').trim();
    hidBuffer = '';
    if (clean.length >= 3) {
      window.dispatchEvent(
        new CustomEvent(HARDWARE_SCAN_EVENT, {
          detail: { raw: clean, source: 'HID', durationMs: 8, avgGapMs: 1 }
        })
      );
    }
  };

  hidInputHandler = (ev: any) => {
    try {
      const chunk = extractHidBarcodeText(ev.data);
      if (!chunk) return;
      hidBuffer += chunk;
      if (hidFlushTimer !== null) window.clearTimeout(hidFlushTimer);
      hidFlushTimer = window.setTimeout(flushHidBuffer, 60);
    } catch {
      // ignore malformed HID packet
    }
  };

  device.addEventListener('inputreport', hidInputHandler);
}

export async function connectHidScanner(): Promise<HidScannerStatus> {
  if (!isWebHidSupported()) {
    const errStatus: HidScannerStatus = {
      supported: false,
      connected: false,
      deviceLabel: '',
      error: 'WebHID is not supported in this browser.'
    };
    notifyHidListeners(errStatus);
    return errStatus;
  }

  try {
    await disconnectHidScanner();
    // Request Barcode Scanner usage page (0x8C) or allow any vendor HID-POS scanner
    let devices = await (navigator as any).hid.requestDevice({
      filters: [{ usagePage: 0x8c }]
    });
    if (!devices || devices.length === 0) {
      devices = await (navigator as any).hid.requestDevice({ filters: [] });
    }
    if (!devices || devices.length === 0) {
      notifyHidListeners({
        connected: false,
        deviceLabel: '',
        error: 'No USB HID-POS scanner selected. Note: USB Keyboard Wedge guns do not need pairing here — just scan directly!'
      });
      return getHidScannerStatus();
    }
    await attachHidDevice(devices[0]);
    return getHidScannerStatus();
  } catch (err: any) {
    notifyHidListeners({
      connected: false,
      deviceLabel: '',
      error: err?.message || 'USB HID scanner connection failed'
    });
    return getHidScannerStatus();
  }
}

export async function disconnectHidScanner(): Promise<void> {
  try {
    if (activeHidDevice && hidInputHandler) {
      activeHidDevice.removeEventListener('inputreport', hidInputHandler);
    }
    if (activeHidDevice && activeHidDevice.opened) {
      await activeHidDevice.close();
    }
  } catch {
    // ignore
  }
  activeHidDevice = null;
  hidInputHandler = null;
  notifyHidListeners({ connected: false, deviceLabel: '', error: undefined });
}

if (typeof navigator !== 'undefined' && 'hid' in navigator) {
  const hidApi = (navigator as any).hid;
  const isScannerHidDevice = (d: any) =>
    (Array.isArray(d?.collections) && d.collections.some((c: any) => c.usagePage === 0x8c)) ||
    /scanner|barcode|evm|honeywell|zebra|symbol|datalogic|newland|rugtek|pos/i.test(d?.productName || '');

  hidApi
    .getDevices()
    .then((devices: any[]) => {
      const scanner = devices?.find(isScannerHidDevice);
      if (scanner && !activeHidDevice) {
        void attachHidDevice(scanner).catch(() => {});
      }
    })
    .catch(() => {});

  hidApi.addEventListener?.('connect', (ev: any) => {
    const dev = ev?.device;
    if (dev && !activeHidDevice && isScannerHidDevice(dev)) {
      void attachHidDevice(dev).catch(() => {});
    }
  });

  hidApi.addEventListener?.('disconnect', (ev: any) => {
    if (ev?.device && ev.device === activeHidDevice) {
      void disconnectHidScanner();
    }
  });
}

// ============================================================================
// Web Bluetooth (BLE GATT 2D Scanner) Connector
// ============================================================================
const BLE_SCANNER_SERVICES = [
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / Standard BLE Serial Scanner
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service (NUS)
  '0000fff0-0000-1000-8000-00805f9b34fb', // Common 2D BLE Scanner GATT
  '49535343-fe7d-4ae5-8fa9-9fafd205e455'  // Microchip Transparent UART
];

let activeBleDevice: any = null;
let bleCharacteristic: any = null;
let bleStatus: BleScannerStatus = {
  supported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
  connected: false,
  deviceLabel: ''
};
const bleListeners = new Set<(status: BleScannerStatus) => void>();

function notifyBleListeners(patch: Partial<BleScannerStatus>) {
  bleStatus = { ...bleStatus, ...patch };
  bleListeners.forEach(fn => {
    try {
      fn(bleStatus);
    } catch {
      // ignore
    }
  });
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function getBleScannerStatus(): BleScannerStatus {
  return bleStatus;
}

export function subscribeBleStatus(cb: (status: BleScannerStatus) => void): () => void {
  bleListeners.add(cb);
  cb(bleStatus);
  return () => bleListeners.delete(cb);
}

export async function connectBluetoothBleScanner(): Promise<BleScannerStatus> {
  if (!isWebBluetoothSupported()) {
    const errStatus: BleScannerStatus = {
      supported: false,
      connected: false,
      deviceLabel: '',
      error: 'Web Bluetooth is not supported here. Pair your Bluetooth gun in Windows Settings (HID Keyboard mode works Plug & Play!).'
    };
    notifyBleListeners(errStatus);
    return errStatus;
  }

  try {
    await disconnectBluetoothBleScanner();
    const device = await (navigator as any).bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_SCANNER_SERVICES
    });
    if (!device) return getBleScannerStatus();

    const server = await device.gatt?.connect();
    if (!server) throw new Error('Bluetooth GATT connection unavailable.');

    let notifyChar: any = null;
    for (const svcUuid of BLE_SCANNER_SERVICES) {
      try {
        const svc = await server.getPrimaryService(svcUuid);
        const chars = await svc.getCharacteristics();
        notifyChar = chars.find((c: any) => c.properties?.notify || c.properties?.indicate);
        if (notifyChar) break;
      } catch {
        // Try next service UUID
      }
    }

    if (!notifyChar) {
      device.gatt?.disconnect?.();
      throw new Error('Paired Bluetooth device uses HID/SPP instead of BLE GATT — just pair in Windows Bluetooth & scan directly!');
    }

    activeBleDevice = device;
    bleCharacteristic = notifyChar;
    const decoder = new TextDecoder();
    let bleBuffer = '';
    let bleTimer: number | null = null;

    const flushBle = () => {
      if (bleTimer !== null) {
        window.clearTimeout(bleTimer);
        bleTimer = null;
      }
      const clean = bleBuffer.replace(/[\r\n]+$/, '').trim();
      bleBuffer = '';
      if (clean.length >= 3) {
        window.dispatchEvent(
          new CustomEvent(HARDWARE_SCAN_EVENT, {
            detail: { raw: clean, source: 'BLE', durationMs: 8, avgGapMs: 1 }
          })
        );
      }
    };

    notifyChar.addEventListener('characteristicvaluechanged', (ev: any) => {
      const val: DataView | undefined = ev?.target?.value;
      if (!val) return;
      bleBuffer += decoder.decode(val, { stream: true });
      if (bleBuffer.includes('\r') || bleBuffer.includes('\n')) {
        const lines = bleBuffer.split(/[\r\n]+/);
        const complete = lines.slice(0, -1);
        bleBuffer = lines[lines.length - 1] || '';
        complete.forEach(l => {
          const clean = l.trim();
          if (clean.length >= 3) {
            window.dispatchEvent(
              new CustomEvent(HARDWARE_SCAN_EVENT, {
                detail: { raw: clean, source: 'BLE', durationMs: 8, avgGapMs: 1 }
              })
            );
          }
        });
        if (bleTimer !== null) {
          window.clearTimeout(bleTimer);
          bleTimer = null;
        }
      } else {
        if (bleTimer !== null) window.clearTimeout(bleTimer);
        bleTimer = window.setTimeout(flushBle, 90);
      }
    });

    await notifyChar.startNotifications();
    device.addEventListener('gattserverdisconnected', () => {
      notifyBleListeners({ connected: false, deviceLabel: '', error: undefined });
      activeBleDevice = null;
      bleCharacteristic = null;
    });

    notifyBleListeners({
      connected: true,
      deviceLabel: device.name || 'Bluetooth 2D Scanner',
      error: undefined
    });
    return getBleScannerStatus();
  } catch (err: any) {
    const cancelled = err?.name === 'NotFoundError';
    notifyBleListeners({
      connected: false,
      deviceLabel: '',
      error: cancelled
        ? 'No BLE GATT scanner selected. Note: Standard Bluetooth HID & Bluetooth COM guns work automatically without BLE pairing here.'
        : err?.message || 'Bluetooth BLE connection failed'
    });
    return getBleScannerStatus();
  }
}

export async function disconnectBluetoothBleScanner(): Promise<void> {
  try {
    if (bleCharacteristic) {
      await bleCharacteristic.stopNotifications().catch(() => {});
    }
    if (activeBleDevice?.gatt?.connected) {
      activeBleDevice.gatt.disconnect();
    }
  } catch {
    // ignore
  }
  activeBleDevice = null;
  bleCharacteristic = null;
  notifyBleListeners({ connected: false, deviceLabel: '', error: undefined });
}

// ============================================================================
// Live Scanner Activity Telemetry + One-Call Auto-Connect Engine
// ============================================================================
let activitySnapshot: ScannerActivitySnapshot = {
  lastTransport: null,
  lastCode: '',
  lastAvgGapMs: 0,
  lastScanAt: '',
  totalScans: 0
};
const activityListeners = new Set<(snap: ScannerActivitySnapshot) => void>();

function recordScannerActivity(transport: ScannerTransportMode, code: string, avgGapMs: number) {
  activitySnapshot = {
    lastTransport: transport,
    lastCode: code,
    lastAvgGapMs: avgGapMs,
    lastScanAt: new Date().toLocaleTimeString(),
    totalScans: activitySnapshot.totalScans + 1
  };
  if (transport === 'HID_KEYBOARD') {
    lastRealGunBurstAt = Date.now();
    recomputeConnectionSnapshot();
  }
  activityListeners.forEach(fn => {
    try {
      fn(activitySnapshot);
    } catch {
      // ignore
    }
  });
}

export function subscribeScannerActivity(cb: (snap: ScannerActivitySnapshot) => void): () => void {
  activityListeners.add(cb);
  cb(activitySnapshot);
  return () => activityListeners.delete(cb);
}

// ============================================================================
// Real-Time Hardware Scanner Connection Detector (Green ONLY when connected, Red when disconnected)
// ============================================================================
let osProbeState: { supported: boolean; connected: boolean; count: number; devices: HardwareScannerDeviceInfo[] } = {
  supported: false,
  connected: false,
  count: 0,
  devices: []
};
let lastRealGunBurstAt = 0;
let connectionSnapshot: HardwareConnectionSnapshot = {
  connected: false,
  checking: true,
  source: 'DISCONNECTED',
  label: 'Checking Scanner...',
  deviceCount: 0,
  devices: [],
  osProbeSupported: false,
  lastCheckedAt: ''
};
const connectionListeners = new Set<(snap: HardwareConnectionSnapshot) => void>();
let connectionPollTimer: number | null = null;
let electronUnsubHardware: (() => void) | null = null;
let probeInFlight: Promise<HardwareConnectionSnapshot> | null = null;

function recomputeConnectionSnapshot() {
  const devices: HardwareScannerDeviceInfo[] = [...(osProbeState.devices || [])];
  if (serialStatus.connected) {
    devices.push({ id: 'SERIAL', kind: 'Serial COM', label: serialStatus.portLabel || 'Serial COM Scanner' });
  }
  if (hidStatus.connected) {
    devices.push({ id: 'HID_POS', kind: 'USB HID-POS', label: hidStatus.deviceLabel || 'USB HID-POS Scanner' });
  }
  if (bleStatus.connected) {
    devices.push({ id: 'BLE', kind: 'Bluetooth BLE', label: bleStatus.deviceLabel || 'Bluetooth BLE Scanner' });
  }

  // If Windows OS hardware probe is active and says 0 devices connected, invalidate stale HID keyboard burst immediately!
  if (osProbeState.supported && !osProbeState.connected) {
    lastRealGunBurstAt = 0;
  }

  const hasLiveBurstFallback = !osProbeState.supported && lastRealGunBurstAt > 0;
  const connected =
    serialStatus.connected ||
    hidStatus.connected ||
    bleStatus.connected ||
    osProbeState.connected ||
    hasLiveBurstFallback;

  let source: HardwareConnectionSnapshot['source'] = 'DISCONNECTED';
  let label = 'Scanner Disconnected';

  if (serialStatus.connected) {
    source = 'SERIAL_COM';
    label = `Scanner Connected (${serialStatus.portLabel || 'Serial COM'})`;
  } else if (hidStatus.connected) {
    source = 'USB_HID_POS';
    label = `Scanner Connected (${hidStatus.deviceLabel || 'USB HID-POS'})`;
  } else if (bleStatus.connected) {
    source = 'BLUETOOTH_BLE';
    label = `Scanner Connected (${bleStatus.deviceLabel || 'Bluetooth BLE'})`;
  } else if (osProbeState.connected && osProbeState.devices.length > 0) {
    const first = osProbeState.devices[0];
    source = /bluetooth/i.test(first.kind)
      ? 'BLUETOOTH'
      : /serial/i.test(first.kind)
      ? 'SERIAL_COM'
      : /hid-pos/i.test(first.kind)
      ? 'USB_HID_POS'
      : 'USB_HID';
    label = `Scanner Connected (${first.kind})`;
  } else if (hasLiveBurstFallback) {
    source = 'LIVE_BURST';
    label = 'Scanner Connected (HID Active)';
  }

  connectionSnapshot = {
    connected,
    checking: false,
    source,
    label,
    deviceCount: devices.length || (connected ? 1 : 0),
    devices,
    osProbeSupported: osProbeState.supported,
    lastCheckedAt: new Date().toLocaleTimeString()
  };

  connectionListeners.forEach(fn => {
    try {
      fn(connectionSnapshot);
    } catch {
      // ignore
    }
  });
}

export async function refreshScannerConnectionNow(): Promise<HardwareConnectionSnapshot> {
  if (probeInFlight) return probeInFlight;

  probeInFlight = (async () => {
    try {
      const desktopApi = (window as any).pharmaDesktop;
      if (desktopApi?.getScannerHardwareStatus) {
        const res = await desktopApi.getScannerHardwareStatus();
        if (res && typeof res.supported === 'boolean') {
          osProbeState = {
            supported: res.supported,
            connected: Boolean(res.connected),
            count: Number(res.count || 0),
            devices: Array.isArray(res.devices) ? res.devices : []
          };
        }
      } else {
        const controller = new AbortController();
        const t = window.setTimeout(() => controller.abort(), 1400);
        try {
          const res = await fetch('/api/desktop/scanner-status', {
            method: 'GET',
            cache: 'no-store',
            signal: controller.signal
          });
          if (res.ok) {
            const data = await res.json();
            if (data && typeof data.supported === 'boolean') {
              osProbeState = {
                supported: data.supported,
                connected: Boolean(data.connected),
                count: Number(data.count || 0),
                devices: Array.isArray(data.devices) ? data.devices : []
              };
            }
          }
        } finally {
          window.clearTimeout(t);
        }
      }
    } catch {
      // Ignore network hiccup when backend is offline
    } finally {
      recomputeConnectionSnapshot();
      probeInFlight = null;
    }
    return connectionSnapshot;
  })();

  return probeInFlight;
}

function startSharedConnectionMonitor() {
  if (connectionPollTimer !== null) return;
  void refreshScannerConnectionNow();

  const desktopApi = (window as any).pharmaDesktop;
  if (desktopApi?.onScannerHardwareChanged && !electronUnsubHardware) {
    electronUnsubHardware = desktopApi.onScannerHardwareChanged((res: any) => {
      if (res && typeof res.supported === 'boolean') {
        osProbeState = {
          supported: res.supported,
          connected: Boolean(res.connected),
          count: Number(res.count || 0),
          devices: Array.isArray(res.devices) ? res.devices : []
        };
        recomputeConnectionSnapshot();
      }
    });
  }

  connectionPollTimer = window.setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    void refreshScannerConnectionNow();
  }, 1200);
}

function stopSharedConnectionMonitor() {
  if (connectionPollTimer !== null) {
    window.clearInterval(connectionPollTimer);
    connectionPollTimer = null;
  }
  if (electronUnsubHardware) {
    try {
      electronUnsubHardware();
    } catch {
      // ignore
    }
    electronUnsubHardware = null;
  }
}

// Keep connection snapshot synced immediately when Serial/HID/BLE status changes
serialListeners.add(() => recomputeConnectionSnapshot());
hidListeners.add(() => recomputeConnectionSnapshot());
bleListeners.add(() => recomputeConnectionSnapshot());

export function subscribeScannerConnection(cb: (snap: HardwareConnectionSnapshot) => void): () => void {
  connectionListeners.add(cb);
  cb(connectionSnapshot);
  startSharedConnectionMonitor();
  return () => {
    connectionListeners.delete(cb);
    if (connectionListeners.size === 0) {
      stopSharedConnectionMonitor();
    }
  };
}

export function useScannerConnectionStatus(): HardwareConnectionSnapshot {
  const [snap, setSnap] = useState<HardwareConnectionSnapshot>(connectionSnapshot);
  useEffect(() => {
    return subscribeScannerConnection(setSnap);
  }, []);
  return snap;
}

let autoConnectInFlight: Promise<{ serialConnected: boolean; hidConnected: boolean }> | null = null;

/**
 * Automatically connects any authorized or Electron-discovered USB / Bluetooth COM / HID-POS scanners.
 * Safe to call on startup and on device hot-plug: never blocks UI or shows unwanted dialogs in background.
 */
export async function autoConnectAllScanners(baudRate = getSavedSerialBaudRate()): Promise<{
  serialConnected: boolean;
  hidConnected: boolean;
}> {
  if (autoConnectInFlight) return autoConnectInFlight;

  autoConnectInFlight = (async () => {
    const desktopApi = (window as any).pharmaDesktop;
    try {
      // 1. Reconnect previously authorized Web Serial ports (USB / Bluetooth SPP)
      if (!activeSerialPort && isWebSerialSupported()) {
        try {
          const existingPorts = await (navigator as any).serial.getPorts();
          if (existingPorts?.length > 0) {
            await startReadingSerialPort(existingPorts[0], baudRate);
          } else if (desktopApi?.setScannerAutoPick) {
            // In Electron Desktop, silently probe for known USB/Bluetooth scanner COM ports
            await desktopApi.setScannerAutoPick(true);
            try {
              const port = await (navigator as any).serial.requestPort();
              if (port) {
                await startReadingSerialPort(port, baudRate);
              }
            } catch {
              // No auto-detected COM scanner plugged in (HID Keyboard scanners still work Plug & Play)
            } finally {
              await desktopApi.setScannerAutoPick(false);
            }
          }
        } catch {
          // ignore
        }
      }

      // 2. Reconnect previously authorized WebHID devices (USB HID-POS)
      if (!activeHidDevice && isWebHidSupported()) {
        try {
          const existingHid = await (navigator as any).hid.getDevices();
          const scanner = existingHid?.find(
            (d: any) =>
              (Array.isArray(d?.collections) && d.collections.some((c: any) => c.usagePage === 0x8c)) ||
              /scanner|barcode|evm|honeywell|zebra|symbol|datalogic|newland|rugtek/i.test(d?.productName || '')
          );
          if (scanner) {
            await attachHidDevice(scanner);
          } else if (desktopApi?.setScannerAutoPick) {
            await desktopApi.setScannerAutoPick(true);
            try {
              const devices = await (navigator as any).hid.requestDevice({ filters: [{ usagePage: 0x8c }] });
              if (devices?.length > 0) {
                await attachHidDevice(devices[0]);
              }
            } catch {
              // No HID-POS scanner present
            } finally {
              await desktopApi.setScannerAutoPick(false);
            }
          }
        } catch {
          // ignore
        }
      }
    } finally {
      autoConnectInFlight = null;
    }

    return {
      serialConnected: Boolean(activeSerialPort),
      hidConnected: Boolean(activeHidDevice)
    };
  })();

  return autoConnectInFlight;
}

export interface HardwareScannerHookOptions {
  enabled?: boolean;
  maxInterKeyMs?: number; // Default 240ms (handles EVM EWLS-126 2.4GHz wireless + 2D QR packets)
  idleFlushMs?: number;   // Auto-flush if gun has NO Enter/Tab suffix (default 170ms)
  minLength?: number;     // Minimum barcode chars (default 4)
  onScan: (parsed: ParsedBarcodePayload, meta: HardwareScanMeta) => void;
}

/**
 * Universal Hardware Barcode Gun Hook (Supports EVM EWLS-126 2D Wireless/USB, BT, Serial & Laser guns).
 * Handles:
 *  - Enter, NumpadEnter, Tab, Ctrl+M/J/I suffix AND no-suffix burst auto-flush
 *  - Zero-lag capture: suppresses React re-renders once gun velocity is confirmed (< 80ms/char)
 *  - 2.4GHz wireless jitter & long 2D QR/GS1 DataMatrix strings without losing buffer mid-scan
 *  - Group Separator (Ctrl+]) & Alt+Numpad emitted by GS1-DataMatrix 2D guns
 *  - Input protection: never leaks barcode digits into unrelated inputs, never submits forms prematurely
 *  - Latest-closure ref so cart/inventory state is never stale
 */
export function useHardwareBarcodeScanner(options: HardwareScannerHookOptions) {
  const {
    enabled = true,
    maxInterKeyMs = 240,
    idleFlushMs = 170,
    minLength = 4,
    onScan
  } = options;

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let timestamps: number[] = [];
    let gaps: number[] = [];
    let lastKeyTime = 0;
    let idleTimer: number | null = null;
    let focusedInputDuringBurst: HTMLInputElement | HTMLTextAreaElement | null = null;
    let preBurstInputValue = '';
    let gunConfirmed = false;
    let altNumpadDigits = '';

    const clearBurst = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      buffer = '';
      timestamps = [];
      gaps = [];
      lastKeyTime = 0;
      focusedInputDuringBurst = null;
      preBurstInputValue = '';
      gunConfirmed = false;
      altNumpadDigits = '';
    };

    const emitScan = (
      rawBuf: string,
      tsList: number[],
      suffix: HardwareScanMeta['suffix'],
      precomputedMeta?: { avgGapMs: number; durationMs: number; transport?: ScannerTransportMode }
    ) => {
      const charCount = rawBuf.length;
      const durationMs = precomputedMeta?.durationMs ?? (tsList.length >= 2 ? tsList[tsList.length - 1] - tsList[0] : 0);
      const avgGapMs = precomputedMeta?.avgGapMs ?? (tsList.length >= 2 ? Math.round(durationMs / (tsList.length - 1)) : 8);

      const parsed = parseScannedBarcode(rawBuf);
      if (!parsed.primaryCode && !parsed.raw) return;

      const transport: ScannerTransportMode =
        precomputedMeta?.transport ||
        (suffix === 'HID' ? 'USB_HID_POS' : suffix === 'Serial' ? 'SERIAL_COM' : 'HID_KEYBOARD');
      recordScannerActivity(transport, parsed.primaryCode, avgGapMs);

      onScanRef.current(parsed, {
        avgGapMs,
        durationMs,
        suffix,
        charCount
      });
    };

    const handleHardwareEvent = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail?.raw) return;
      const suffix: HardwareScanMeta['suffix'] = detail.source === 'HID' ? 'HID' : 'Serial';
      const transport: ScannerTransportMode =
        detail.source === 'BLE' ? 'BLUETOOTH_BLE' : detail.source === 'HID' ? 'USB_HID_POS' : 'SERIAL_COM';
      emitScan(detail.raw, [], suffix, {
        avgGapMs: detail.avgGapMs ?? 1,
        durationMs: detail.durationMs ?? 10,
        transport
      });
    };

    const scheduleIdleFlush = (isDesignatedBarcodeInput: boolean, activeEl: HTMLElement | null) => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      const isUnrelatedActive = Boolean(focusedInputDuringBurst && !focusedInputDuringBurst.hasAttribute('data-barcode-input'));
      const effectiveIdleMs = gunConfirmed ? 135 : Math.max(idleFlushMs, 175);
      idleTimer = window.setTimeout(() => {
        const len = buffer.length;
        if (len >= minLength) {
          const duration = timestamps.length >= 2 ? timestamps[timestamps.length - 1] - timestamps[0] : 9999;
          const avg = timestamps.length >= 2 ? duration / (timestamps.length - 1) : 9999;
          const maxGap = gaps.length > 0 ? Math.max(...gaps) : 9999;

          // Inside unrelated inputs (Customer, Mobile, Doctor, Search, etc.), only fire if unambiguously machine-speed with no spaces
          const isValidIdleBurst = isUnrelatedActive
            ? gunConfirmed && len >= 7 && avg <= 38 && maxGap <= 65 && !/\s/.test(buffer)
            : gunConfirmed || (len >= 5 && avg <= 165);

          if (isValidIdleBurst) {
            const rawToEmit = buffer;
            const tsCopy = [...timestamps];
            if (focusedInputDuringBurst && !focusedInputDuringBurst.hasAttribute('data-barcode-input')) {
              restoreInputValue(focusedInputDuringBurst, preBurstInputValue);
            } else if (isDesignatedBarcodeInput && activeEl) {
              restoreInputValue(activeEl as HTMLInputElement, '');
            }
            clearBurst();
            emitScan(rawToEmit, tsCopy, 'IdleBurst');
            return;
          }
        }
        clearBurst();
      }, effectiveIdleMs);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altNumpadDigits.length > 0) {
        const codePoint = parseInt(altNumpadDigits, 10);
        altNumpadDigits = '';
        if (codePoint > 0 && codePoint <= 255) {
          const ch = String.fromCharCode(codePoint);
          const now = Date.now();
          if (lastKeyTime > 0) gaps.push(now - lastKeyTime);
          buffer += ch;
          timestamps.push(now);
          lastKeyTime = now;
          const activeEl = document.activeElement as HTMLElement | null;
          scheduleIdleFlush(Boolean(activeEl?.hasAttribute('data-barcode-input')), activeEl);
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow Ctrl+] (Group Separator \x1D), Ctrl+M/J (CR/LF), Ctrl+I (Tab)
      const isGsControlChar = e.ctrlKey && !e.altKey && !e.metaKey && (e.key === ']' || e.code === 'BracketRight');
      const isCtrlEnter = e.ctrlKey && !e.altKey && !e.metaKey && (e.key.toLowerCase() === 'm' || e.key.toLowerCase() === 'j');
      const isCtrlTab = e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'i';

      // Capture Windows Alt+Numpad codes emitted by 2D GS1 scanners (e.g., Alt+029 -> \x1D)
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Numpad(\d)$/.test(e.code || '')) {
        altNumpadDigits += e.code.slice(6);
        e.preventDefault();
        return;
      }

      // Ignore modifier-only keys WITHOUT resetting buffer or timestamps
      if (
        e.key === 'Shift' ||
        e.key === 'CapsLock' ||
        e.key === 'NumLock' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'AltGraph' ||
        e.key === 'Meta'
      ) {
        return;
      }

      if ((e.ctrlKey && !isGsControlChar && !isCtrlEnter && !isCtrlTab) || e.altKey || e.metaKey) return;
      if (e.key.startsWith('F') && e.key.length <= 3) return;

      const now = Date.now();
      const gap = lastKeyTime > 0 ? now - lastKeyTime : 0;

      const activeEl = document.activeElement as HTMLElement | null;
      const isTextInput = Boolean(
        activeEl &&
          (activeEl.isContentEditable ||
            activeEl.tagName === 'SELECT' ||
            ((activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') &&
              !['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(
                (activeEl as HTMLInputElement).type || ''
              )))
      );

      const isDesignatedBarcodeInput = Boolean(activeEl?.hasAttribute('data-barcode-input'));
      const isUnrelatedTextInput = isTextInput && !isDesignatedBarcodeInput;

      // Reset buffer only if gap exceeds gun tolerance (tighter for unrelated text inputs so human typing never accumulates)
      const effectiveMaxGap = isUnrelatedTextInput
        ? gunConfirmed
          ? 70
          : 55
        : gunConfirmed || buffer.length >= 3
        ? Math.max(maxInterKeyMs, 320)
        : Math.max(maxInterKeyMs, 260);
      if (buffer.length > 0 && gap > effectiveMaxGap) {
        clearBurst();
      }

      // Suffix keys: Enter, NumpadEnter, Tab, Ctrl+M/J, Ctrl+I
      const isEnter = e.key === 'Enter' || e.code === 'NumpadEnter' || isCtrlEnter;
      const isTab = e.key === 'Tab' || isCtrlTab;

      if (isEnter || isTab) {
        const activeBuf = buffer;
        const activeTs = timestamps;
        const avgGap =
          activeTs.length >= 2 ? (activeTs[activeTs.length - 1] - activeTs[0]) / (activeTs.length - 1) : 999;

        const looksLikeGun = isUnrelatedTextInput
          ? gunConfirmed && activeBuf.length >= 6 && avgGap <= 42 && !/\s/.test(activeBuf)
          : gunConfirmed || (activeBuf.length >= minLength && avgGap <= Math.max(165, maxInterKeyMs * 0.95));

        const designatedVal = isDesignatedBarcodeInput && activeEl ? (activeEl as HTMLInputElement).value.trim() : '';

        if (looksLikeGun || (isDesignatedBarcodeInput && designatedVal.length >= minLength)) {
          e.preventDefault();
          e.stopPropagation();

          const rawToEmit = looksLikeGun ? activeBuf : designatedVal;

          // Clean up any leaked characters in inputs
          if (focusedInputDuringBurst && !focusedInputDuringBurst.hasAttribute('data-barcode-input')) {
            restoreInputValue(focusedInputDuringBurst, preBurstInputValue);
          } else if (isDesignatedBarcodeInput && activeEl) {
            restoreInputValue(activeEl as HTMLInputElement, '');
          }

          clearBurst();
          emitScan(rawToEmit, activeTs, isTab ? 'Tab' : 'Enter');
          return;
        }

        clearBurst();
        return;
      }

      // Printable character or GS1 Group Separator (with IME Process/Unidentified fallback)
      const ch = isGsControlChar ? '\x1d' : resolveCharFromKeyboardEvent(e);
      if (!ch) return;

      // Humans type spaces in Customer/Doctor/Medicine Search fields — never hijack normal spaced text!
      if (isUnrelatedTextInput && ch === ' ' && !gunConfirmed) {
        clearBurst();
        return;
      }

      if (buffer.length === 0 && isTextInput) {
        focusedInputDuringBurst = activeEl as HTMLInputElement | HTMLTextAreaElement;
        preBurstInputValue = focusedInputDuringBurst.value || '';
      }

      if (lastKeyTime > 0) gaps.push(gap);
      buffer += ch;
      timestamps.push(now);
      lastKeyTime = now;

      // Confirm hardware gun speed early (2+ chars with <= 95ms gap — covers Wired, 2.4G Wireless & Bluetooth HID)
      if (!gunConfirmed) {
        const durationSoFar = timestamps.length >= 2 ? timestamps[timestamps.length - 1] - timestamps[0] : 9999;
        const avgSoFar = timestamps.length >= 2 ? durationSoFar / (timestamps.length - 1) : 9999;
        const maxGapSoFar = gaps.length > 0 ? Math.max(...gaps) : 9999;
        if (isUnrelatedTextInput) {
          if (buffer.length >= 6 && !/\s/.test(buffer) && avgSoFar <= 32 && maxGapSoFar <= 55) {
            gunConfirmed = true;
          }
        } else if (buffer.length >= 3 && avgSoFar <= 55 && gap <= 80) {
          gunConfirmed = true;
        }
      }

      // Once gun velocity is confirmed, block characters from leaking into ANY input (including designated input)
      // so heavy React pages don't re-render 50 times mid-scan and drop keystrokes!
      if (gunConfirmed && isTextInput) {
        e.preventDefault();
      }

      // Schedule automatic idle-burst flush in case 2D gun is configured without Enter/Tab suffix
      scheduleIdleFlush(isDesignatedBarcodeInput, activeEl);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener(HARDWARE_SCAN_EVENT, handleHardwareEvent);
    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener(HARDWARE_SCAN_EVENT, handleHardwareEvent);
    };
  }, [enabled, maxInterKeyMs, idleFlushMs, minLength]);
}
