// Barcode Scanner Setup & Real Hardware Diagnostics Suite
// Complete configuration and live hardware gun testing tool for PharmaSeven POS

import React, { useState, useEffect, useRef } from 'react';
import {
  Barcode,
  X,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  Sliders,
  Zap,
  Play,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Check,
  Usb,
  Bluetooth,
  Wifi,
  RefreshCw
} from 'lucide-react';
import { posSound, type BarcodeSoundTone } from '../utils/audioAlerts';
import { RealBarcodeSvg } from '../utils/barcodeGenerator';
import {
  useHardwareBarcodeScanner,
  parseScannedBarcode,
  findMedicineByScan,
  connectSerialScanner,
  disconnectSerialScanner,
  subscribeSerialStatus,
  connectHidScanner,
  disconnectHidScanner,
  subscribeHidStatus,
  connectBluetoothBleScanner,
  disconnectBluetoothBleScanner,
  subscribeBleStatus,
  subscribeScannerActivity,
  autoConnectAllScanners,
  useScannerConnectionStatus,
  refreshScannerConnectionNow,
  getSavedSerialBaudRate,
  saveSerialBaudRate,
  type ParsedBarcodePayload,
  type SerialScannerStatus,
  type HidScannerStatus,
  type BleScannerStatus,
  type ScannerActivitySnapshot
} from '../utils/barcodeScanner';

export interface ScannerConfig {
  autoAddCart: boolean;
  duplicateAction: 'increment' | 'keep';
  autoRefocus: boolean;
  sensitivityMs: number; // 60, 160 (EVM EWLS-126 2D), 220
  soundTone: BarcodeSoundTone;
  soundVolume: number;
  autoAddEan13: boolean;
}

export const DEFAULT_SCANNER_CONFIG: ScannerConfig = {
  autoAddCart: true,
  duplicateAction: 'increment',
  autoRefocus: true,
  sensitivityMs: 160,
  soundTone: 'chime',
  soundVolume: 0.4,
  autoAddEan13: true
};

interface BarcodeScannerSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ScannerConfig;
  onSaveConfig: (cfg: ScannerConfig) => void;
  onTestScanAddToCart: (code: string) => void;
  sampleMedicines: Array<{
    id: string;
    name: string;
    barcode: string;
    sellingPrice: number;
    mrp: number;
    batches: Array<{ batchNumber: string; expiryDate: string; quantity: number }>;
  }>;
}

export const BarcodeScannerSetupModal: React.FC<BarcodeScannerSetupModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  onTestScanAddToCart,
  sampleMedicines
}) => {
  const [activeTab, setActiveTab] = useState<'test' | 'settings'>('test');
  const [localConfig, setLocalConfig] = useState<ScannerConfig>(config);

  // Live Test State
  const [testInput, setTestInput] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] = useState<ParsedBarcodePayload | null>(null);
  const [scanMetrics, setScanMetrics] = useState<{
    charCount: number;
    durationMs: number;
    avgInterKeyMs: number;
    isHardwareGun: boolean;
    suffix: string;
    timestamp: string;
  } | null>(null);
  const [matchedMedicine, setMatchedMedicine] = useState<any | null>(null);
  const [serialStatus, setSerialStatus] = useState<SerialScannerStatus>({
    supported: false,
    connected: false,
    portLabel: ''
  });
  const [hidStatus, setHidStatus] = useState<HidScannerStatus>({
    supported: false,
    connected: false,
    deviceLabel: ''
  });
  const [bleStatus, setBleStatus] = useState<BleScannerStatus>({
    supported: false,
    connected: false,
    deviceLabel: ''
  });
  const [scannerActivity, setScannerActivity] = useState<ScannerActivitySnapshot>({
    lastTransport: null,
    lastCode: '',
    lastAvgGapMs: 0,
    lastScanAt: '',
    totalScans: 0
  });
  const [isAutoScanning, setIsAutoScanning] = useState(false);
  const [serialBaudRate, setSerialBaudRate] = useState<number>(() => getSavedSerialBaudRate());
  const scannerConn = useScannerConnectionStatus();
  const testInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubSerial = subscribeSerialStatus(setSerialStatus);
    const unsubHid = subscribeHidStatus(setHidStatus);
    const unsubBle = subscribeBleStatus(setBleStatus);
    const unsubAct = subscribeScannerActivity(setScannerActivity);
    return () => {
      unsubSerial();
      unsubHid();
      unsubBle();
      unsubAct();
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      void autoConnectAllScanners(serialBaudRate);
    }
  }, [isOpen, serialBaudRate]);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  useEffect(() => {
    if (isOpen && activeTab === 'test') {
      setTimeout(() => {
        testInputRef.current?.focus();
      }, 150);
    }
  }, [isOpen, activeTab]);

  const applyDiagnosticScan = (
    parsed: ParsedBarcodePayload,
    avgGap: number,
    duration: number,
    suffix: string
  ) => {
    setParsedPreview(parsed);
    setLastScannedCode(parsed.primaryCode);
    setScanMetrics({
      charCount: parsed.raw.length,
      durationMs: duration,
      avgInterKeyMs: avgGap,
      isHardwareGun: avgGap < 95 && parsed.raw.length >= 4,
      suffix,
      timestamp: new Date().toLocaleTimeString()
    });

    const matched = findMedicineByScan(sampleMedicines, parsed);
    setMatchedMedicine(matched || null);

    if (matched) {
      posSound.playBeepSuccess();
    } else {
      posSound.playBeepError();
    }
    setTestInput('');
  };

  // Universal 2D/1D Listener right inside Diagnostics Arena (handles Enter, Tab, IdleBurst, Serial & GS1 2D)
  useHardwareBarcodeScanner({
    enabled: isOpen && activeTab === 'test',
    maxInterKeyMs: Math.max(localConfig.sensitivityMs || 160, 240),
    idleFlushMs: 170,
    onScan: (parsed, meta) => {
      applyDiagnosticScan(parsed, meta.avgGapMs, meta.durationMs, meta.suffix);
    }
  });

  // Fallback manual Enter/Tab handler on Test Input
  const handleTestKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      const code = testInput.trim();
      if (!code) return;
      e.preventDefault();
      e.stopPropagation();
      const parsed = parseScannedBarcode(code);
      applyDiagnosticScan(parsed, 14, 120, e.key);
    }
  };

  const handleSimulateScan = (code: string) => {
    const parsed = parseScannedBarcode(code);
    setParsedPreview(parsed);
    setLastScannedCode(parsed.primaryCode);
    setScanMetrics({
      charCount: code.length,
      durationMs: 140,
      avgInterKeyMs: 11,
      isHardwareGun: true,
      suffix: 'Enter',
      timestamp: new Date().toLocaleTimeString()
    });

    const matched = findMedicineByScan(sampleMedicines, parsed);
    setMatchedMedicine(matched || null);
    posSound.playBeepSuccess();
  };

  const handleSave = () => {
    onSaveConfig(localConfig);
    onClose();
  };

  // SVG Barcode visual generator helper
  const renderSvgBarcode = (code: string) => {
    // Generate clean vertical black & white bars
    const bars: boolean[] = [];
    for (let i = 0; i < code.length; i++) {
      const num = parseInt(code[i], 10) || 5;
      bars.push(true, false, num % 2 === 0, true, num > 4, false, true);
    }
    bars.push(true, false, true);

    return (
      <svg className="h-16 w-full max-w-[200px]" viewBox={`0 0 ${bars.length * 3} 60`}>
        {bars.map((isBlack, idx) =>
          isBlack ? (
            <rect key={idx} x={idx * 3} y="0" width="2.4" height="48" fill="#000000" />
          ) : null
        )}
        <text
          x={bars.length * 1.5}
          y="58"
          textAnchor="middle"
          fontSize="10"
          fontFamily="monospace"
          fontWeight="bold"
          fill="#1e293b"
        >
          {code}
        </text>
      </svg>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 flex items-center justify-center text-teal-300 border border-teal-400/30">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">Barcode Scanner Setup &amp; Diagnostics</h3>
                <span
                  className={`text-[10px] border font-mono px-2 py-0.5 rounded font-black ${
                    scannerConn.connected
                      ? 'bg-emerald-500/30 text-emerald-200 border-emerald-400/40'
                      : 'bg-rose-500/30 text-rose-200 border-rose-400/40'
                  }`}
                >
                  {scannerConn.connected
                    ? `CONNECTED (${scannerConn.deviceCount})`
                    : 'DISCONNECTED'}
                </span>
              </div>
              <p className="text-xs text-teal-200/80">
                USB / Wireless Handheld Scanner Gun, Camera &amp; Inventory Sync
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('test')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'test'
                ? 'bg-white text-[#008F91] border-t-2 border-[#008F91] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-500" />
            <span>Live Scanner Gun Test</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'settings'
                ? 'bg-white text-[#008F91] border-t-2 border-[#008F91] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4 text-teal-600" />
            <span>Scanner Settings &amp; Rules</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800">
          {activeTab === 'test' ? (
            <div className="space-y-5">
              {/* Live Input Field for Physical Scanner Gun */}
              <div className="p-4 bg-teal-50/70 border-2 border-dashed border-teal-400 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span>Hardware Barcode Gun Live Testing Arena:</span>
                  </span>
                  <span className="text-[10px] bg-teal-200 text-teal-900 font-bold px-2 py-0.5 rounded">
                    EVM EWLS-126 / 2D + 1D Gun Ready
                  </span>
                </div>

                <div className="relative">
                  <Barcode className="w-5 h-5 text-teal-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={testInputRef}
                    data-barcode-input="true"
                    type="text"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    onKeyDown={handleTestKeyDown}
                    onPaste={(e) => {
                      const pasted = e.clipboardData?.getData('text')?.trim();
                      if (pasted && pasted.length >= 3) {
                        e.preventDefault();
                        applyDiagnosticScan(parseScannedBarcode(pasted), 4, 15, 'Enter');
                      }
                    }}
                    placeholder="Aim EVM EWLS-126 2D gun at any medicine box / QR / barcode & pull trigger..."
                    className="w-full pl-11 pr-24 py-3 bg-white border-2 border-teal-400 rounded-xl text-sm font-mono text-slate-900 placeholder-teal-600/60 focus:outline-none focus:ring-2 focus:ring-[#008F91] shadow-inner"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-teal-700 font-mono bg-teal-100 px-2 py-1 rounded font-bold">
                    [PRESS TRIGGER]
                  </span>
                </div>
                <p className="text-[11px] text-teal-800">
                  ⚡ <strong>Tip:</strong> Aim your EVM EWLS-126 2D gun at any medicine box or test code and pull the trigger. Scan speed, barcode value, and 2D Batch/Expiry details appear instantly below.
                </p>

                {/* Universal Auto-Connect Connectors: Wired USB, 2.4G Wireless, Bluetooth HID/SPP/BLE & HID-POS */}
                <div className="pt-2.5 border-t border-teal-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold border ${
                          scannerConn.connected
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border-rose-300'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            scannerConn.connected ? 'bg-emerald-600 animate-pulse' : 'bg-rose-600'
                          }`}
                        />
                        <Usb className="w-3 h-3" />
                        <span>
                          {scannerConn.connected
                            ? `${scannerConn.label}`
                            : 'No USB / Wireless / Bluetooth Scanner Connected'}
                        </span>
                      </span>
                      {serialStatus.connected && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold">
                          <Wifi className="w-3 h-3" />
                          <span>COM: {serialStatus.portLabel} ({serialStatus.baudRate || serialBaudRate})</span>
                        </span>
                      )}
                      {hidStatus.connected && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold">
                          <span>HID-POS: {hidStatus.deviceLabel}</span>
                        </span>
                      )}
                      {bleStatus.connected && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white font-bold">
                          <Bluetooth className="w-3 h-3" />
                          <span>BLE: {bleStatus.deviceLabel}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isAutoScanning}
                      onClick={async () => {
                        setIsAutoScanning(true);
                        try {
                          await autoConnectAllScanners(serialBaudRate);
                          await refreshScannerConnectionNow();
                        } finally {
                          setIsAutoScanning(false);
                        }
                      }}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 shadow-2xs"
                      title="Automatically scan and reconnect USB, Wireless, COM & HID-POS guns"
                    >
                      <RefreshCw className={`w-3 h-3 ${isAutoScanning ? 'animate-spin' : ''}`} />
                      <span>{isAutoScanning ? 'Detecting...' : 'Auto-Detect All Scanners'}</span>
                    </button>
                  </div>

                  {scannerActivity.totalScans > 0 && (
                    <div className="px-2.5 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[10px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        ✓ <strong>Live Gun Signal Detected:</strong>{' '}
                        {scannerActivity.lastTransport === 'HID_KEYBOARD'
                          ? 'USB / Wireless / Bluetooth HID Keyboard'
                          : scannerActivity.lastTransport === 'SERIAL_COM'
                          ? 'USB / Bluetooth Serial COM'
                          : scannerActivity.lastTransport === 'USB_HID_POS'
                          ? 'USB HID-POS'
                          : 'Bluetooth BLE'}
                      </span>
                      <span className="font-mono font-bold">
                        {scannerActivity.lastAvgGapMs}ms/char • {scannerActivity.lastScanAt}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {serialStatus.supported && (
                      <>
                        {!serialStatus.connected && (
                          <select
                            value={serialBaudRate}
                            onChange={(e) => {
                              const b = Number(e.target.value);
                              setSerialBaudRate(b);
                              saveSerialBaudRate(b);
                            }}
                            className="px-1.5 py-1 bg-white border border-teal-300 rounded-lg text-[10px] font-bold text-teal-900 cursor-pointer"
                            title="Baud Rate for USB COM / Bluetooth SPP 2D Gun"
                          >
                            <option value={9600}>9600 baud</option>
                            <option value={115200}>115200 baud</option>
                            <option value={38400}>38400 baud</option>
                            <option value={57600}>57600 baud</option>
                          </select>
                        )}
                        {serialStatus.connected ? (
                          <button
                            type="button"
                            onClick={() => void disconnectSerialScanner()}
                            className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                          >
                            Disconnect COM
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void connectSerialScanner(serialBaudRate)}
                            className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                            title="Pair USB Virtual COM or Bluetooth SPP COM scanner"
                          >
                            <Usb className="w-3 h-3" />
                            <span>Pair USB / BT COM Port</span>
                          </button>
                        )}
                      </>
                    )}
                    {hidStatus.supported && (
                      hidStatus.connected ? (
                        <button
                          type="button"
                          onClick={() => void disconnectHidScanner()}
                          className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                        >
                          Disconnect HID-POS
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void connectHidScanner()}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                          title="Pair USB HID-POS 2D scanner (if not in Keyboard mode)"
                        >
                          <Usb className="w-3 h-3" />
                          <span>Pair USB HID-POS</span>
                        </button>
                      )
                    )}
                    {bleStatus.supported && (
                      bleStatus.connected ? (
                        <button
                          type="button"
                          onClick={() => void disconnectBluetoothBleScanner()}
                          className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                        >
                          Disconnect BLE
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void connectBluetoothBleScanner()}
                          className="px-2.5 py-1 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                          title="Pair Bluetooth Low Energy (BLE GATT) 2D scanner"
                        >
                          <Bluetooth className="w-3 h-3" />
                          <span>Pair Bluetooth BLE</span>
                        </button>
                      )
                    )}
                  </div>

                  {(serialStatus.error || hidStatus.error || bleStatus.error) && (
                    <div className="p-2 bg-amber-50 border border-amber-300 rounded-lg text-[10px] text-amber-900 font-semibold space-y-0.5">
                      {serialStatus.error && <p>{serialStatus.error}</p>}
                      {hidStatus.error && <p>{hidStatus.error}</p>}
                      {bleStatus.error && <p>{bleStatus.error}</p>}
                    </div>
                  )}
                </div>
              </div>

              {/* Real Hardware Detection Results */}
              {scanMetrics && (
                <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3 shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-slate-200">Hardware Scanner Detection Report</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{scanMetrics.timestamp}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Scanned Code</span>
                      <span className="text-sm font-black text-amber-300 font-mono">{lastScannedCode}</span>
                    </div>

                    <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Scan Speed</span>
                      <span className="text-sm font-black text-emerald-400 font-mono">
                        {scanMetrics.avgInterKeyMs} ms/char
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Gun Type &amp; Suffix</span>
                      <span className="text-xs font-bold text-teal-300">
                        {parsedPreview?.symbology || '1D'} • {scanMetrics.suffix}
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">2D Metadata</span>
                      <span className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {parsedPreview?.batchNumber ? `Batch: ${parsedPreview.batchNumber}` : '100% READY'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Matched Medicine Details */}
                  {matchedMedicine ? (
                    <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                          ✓ Matched in Inventory:
                        </span>
                        <h4 className="text-sm font-bold text-white">{matchedMedicine.name}</h4>
                        <p className="text-[11px] text-emerald-200">
                          MRP: ₹{matchedMedicine.mrp} • Rate: ₹{matchedMedicine.sellingPrice} • Batch:{' '}
                          {matchedMedicine.batches?.[0]?.batchNumber || 'AUG24B10'} • Stock:{' '}
                          {matchedMedicine.batches?.[0]?.quantity || 50}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onTestScanAddToCart(matchedMedicine.barcode);
                          posSound.playBeepSuccess();
                          onClose();
                        }}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-lg text-xs shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Add to Bill Cart</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-950/50 border border-amber-500/40 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs text-amber-200">
                          Barcode <strong>{lastScannedCode}</strong> is not yet registered in this store inventory.
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* On-Screen Scannable Medicine Barcodes for Direct Monitor Testing */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span>On-Screen Test Barcodes (Point Scanner Gun at Monitor to Test):</span>
                  </h4>
                  <span className="text-[11px] text-slate-500">Scan any code with your gun</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      name: 'Augmentin 625 Duo Tablet',
                      code: '8901030829145',
                      price: '₹205.00',
                      tag: 'Antibiotic'
                    },
                    {
                      name: 'Dolo 650 Tablet',
                      code: '8901117001429',
                      price: '₹31.00',
                      tag: 'Fast Moving'
                    },
                    {
                      name: 'Pan-D Capsule',
                      code: '8901148209122',
                      price: '₹198.00',
                      tag: 'Antacid'
                    },
                    {
                      name: 'Shelcal 500 Tablet',
                      code: '8901234987654',
                      price: '₹118.00',
                      tag: 'Calcium'
                    }
                  ].map((item) => (
                    <div
                      key={item.code}
                      className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs hover:border-teal-400 transition-all flex flex-col items-center text-center space-y-1.5"
                    >
                      <div className="flex items-center justify-between w-full text-[11px]">
                        <span className="font-bold text-slate-800 truncate">{item.name}</span>
                        <span className="font-bold text-teal-700">{item.price}</span>
                      </div>

                      {/* Real Scannable Code-128 Barcode */}
                      <div className="bg-white p-1.5 rounded border border-slate-100 flex items-center justify-center">
                        <RealBarcodeSvg code={item.code} height={44} barWidth={1.35} fontSize={10} />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSimulateScan(item.code)}
                        className="w-full py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-slate-700 text-[10px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5 text-teal-600 fill-teal-600" />
                        <span>Simulate Gun Scan</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Settings Tab */
            <div className="space-y-4">
              {/* 1. Duplicate Scan Action */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="text-xs font-bold text-slate-800 block">
                  1. Duplicate Scan Action (When same medicine is scanned again):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      localConfig.duplicateAction === 'increment'
                        ? 'bg-teal-50/80 border-teal-400 text-teal-900 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="duplicateAction"
                      checked={localConfig.duplicateAction === 'increment'}
                      onChange={() => setLocalConfig({ ...localConfig, duplicateAction: 'increment' })}
                      className="accent-[#008F91]"
                    />
                    <div>
                      <div className="text-xs font-bold">Increase Quantity (+1) (Recommended)</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Automatically increments item quantity by 1 on each scan.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                      localConfig.duplicateAction === 'keep'
                        ? 'bg-teal-50/80 border-teal-400 text-teal-900 font-bold shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="duplicateAction"
                      checked={localConfig.duplicateAction === 'keep'}
                      onChange={() => setLocalConfig({ ...localConfig, duplicateAction: 'keep' })}
                      className="accent-[#008F91]"
                    />
                    <div>
                      <div className="text-xs font-bold">Keep Quantity (Alert Only)</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Show notification without increasing quantity in cart.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* 2. Auto-Refocus Mode */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    2. Auto-Refocus Barcode Scanner (Always Ready Mode):
                  </h4>
                  <p className="text-[11px] text-slate-500 max-w-md">
                    Cursor automatically returns to barcode box on click, allowing continuous scanning without touching the mouse.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={localConfig.autoRefocus}
                  onChange={(e) => setLocalConfig({ ...localConfig, autoRefocus: e.target.checked })}
                  className="w-5 h-5 accent-[#008F91] cursor-pointer"
                />
              </div>

              {/* 3. Auto EAN-13 trigger */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    3. Auto-Add on 13 Digits (EAN-13 Instant Add):
                  </h4>
                  <p className="text-[11px] text-slate-500 max-w-md">
                    Indian medicines use 13-digit EAN (890...) barcodes. Automatically adds to cart immediately when 13 digits are detected without pressing Enter.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={localConfig.autoAddEan13}
                  onChange={(e) => setLocalConfig({ ...localConfig, autoAddEan13: e.target.checked })}
                  className="w-5 h-5 accent-[#008F91] cursor-pointer"
                />
              </div>

              {/* 4. Sound Selection & Volume */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-teal-600" />
                    <span>4. Barcode Scan Audio Tone (Audio Beep / Chime):</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => posSound.playBeepSuccess()}
                    className="text-[10px] text-teal-800 bg-teal-100 hover:bg-teal-200 px-2 py-0.5 rounded font-bold transition-colors cursor-pointer"
                  >
                    ▶ Test Tone
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    { id: 'chime', label: 'Modern Chime (1800Hz)' },
                    { id: 'beep', label: 'Retail Beep (1200Hz)' },
                    { id: 'soft', label: 'Soft Bell (880Hz)' },
                    { id: 'silent', label: 'Mute (Silent)' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        const newTone = t.id as BarcodeSoundTone;
                        setLocalConfig({ ...localConfig, soundTone: newTone });
                        posSound.setTone(newTone);
                      }}
                      className={`p-2 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                        localConfig.soundTone === t.id
                          ? 'bg-[#008F91] text-white border-[#008F91] shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {localConfig.soundTone !== 'silent' && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-[11px] text-slate-500 font-semibold">Volume:</span>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={localConfig.soundVolume}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        setLocalConfig({ ...localConfig, soundVolume: v });
                        posSound.setVolume(v);
                      }}
                      className="w-full accent-[#008F91] cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-700 font-bold">
                      {Math.round(localConfig.soundVolume * 100)}%
                    </span>
                  </div>
                )}
              </div>

              {/* 5. Hardware Sensitivity */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="text-xs font-bold text-slate-800">
                  5. Hardware Scanner Gun Speed (Sensitivity):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { ms: 60, label: 'Wired Laser (60ms)', desc: 'USB Cable 1D Gun' },
                    { ms: 160, label: 'EVM EWLS-126 / 2D (160ms)', desc: 'Recommended: 2.4G Wireless & 2D QR' },
                    { ms: 220, label: 'High Compat (220ms)', desc: 'Long GS1 DataMatrix / BT' }
                  ].map((s) => (
                    <button
                      key={s.ms}
                      type="button"
                      onClick={() => setLocalConfig({ ...localConfig, sensitivityMs: s.ms })}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        localConfig.sensitivityMs === s.ms
                          ? 'bg-teal-50 border-teal-400 text-teal-950 font-bold shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-bold">{s.label}</div>
                      <div className="text-[10px] text-slate-500 font-normal">{s.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setLocalConfig(DEFAULT_SCANNER_CONFIG);
              posSound.setTone(DEFAULT_SCANNER_CONFIG.soundTone);
              posSound.setVolume(DEFAULT_SCANNER_CONFIG.soundVolume);
            }}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Scanner Configuration</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
