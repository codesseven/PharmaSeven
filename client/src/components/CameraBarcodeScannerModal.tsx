// Real Optical Camera Barcode & QR Code Scanner Modal
// Powered by html5-qrcode for 100% real-world mobile/webcam scanning

import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, RefreshCw, AlertCircle, CheckCircle2, Zap, Flashlight } from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { posSound } from '../utils/audioAlerts';

interface CameraBarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
}

export const CameraBarcodeScannerModal: React.FC<CameraBarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan
}) => {
  const containerId = 'pharmaseven-camera-scanner-reader';
  const qrCodeScannerRef = useRef<Html5Qrcode | null>(null);
  const activeRunIdRef = useRef(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');

  useEffect(() => {
    if (!isOpen) {
      activeRunIdRef.current++;
      void stopScanner();
      return;
    }

    const runId = ++activeRunIdRef.current;
    // Defer slightly so React StrictMode double-mount cancels stale run #1 before touching hardware
    const timer = window.setTimeout(() => {
      if (activeRunIdRef.current === runId) {
        void initAndStartScanner(runId);
      }
    }, 60);

    return () => {
      window.clearTimeout(timer);
      activeRunIdRef.current++;
      void stopScanner();
    };
  }, [isOpen]);

  const stopScanner = async () => {
    try {
      if (qrCodeScannerRef.current) {
        if (qrCodeScannerRef.current.isScanning) {
          await qrCodeScannerRef.current.stop();
        }
        qrCodeScannerRef.current.clear();
        qrCodeScannerRef.current = null;
      }
    } catch {
      // Ignored cleanup errors
    }
    setCameraActive(false);
    setTorchOn(false);
  };

  const formatCameraError = async (err: any): Promise<string> => {
    const rawMsg = String(err?.message || err || '');
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLocalhost = host === 'localhost' || host === '127.0.0.1';

    if (typeof window !== 'undefined' && !window.isSecureContext && !isLocalhost && !navigator?.mediaDevices?.getUserMedia) {
      return `Camera requires HTTPS on LAN IPs (${window.location.origin}). Open on http://localhost or HTTPS, or use USB/Manual barcode below.`;
    }

    let permState = '';
    try {
      const status = await navigator.permissions?.query({ name: 'camera' as PermissionName });
      if (status?.state) permState = status.state;
    } catch {
      // Permissions API unsupported in some browsers
    }

    if (permState === 'denied' || /NotAllowedError|Permission denied|PermissionDismissedError/i.test(rawMsg)) {
      if (permState === 'denied') {
        return 'Browser Site Permission for Camera is set to BLOCKED. Click the Tune/Lock icon to the left of the URL bar → toggle Camera ON (or Reset permission), then reload the page.';
      }
      return 'Camera permission was dismissed or blocked by browser/Windows. Allow Camera in the address bar icon and click Retry Camera.';
    }
    if (/NotFoundError|DevicesNotFoundError|No camera/i.test(rawMsg)) {
      return 'No camera detected on this device. Connect a webcam or use the USB/Manual barcode box below.';
    }
    if (/NotReadableError|TrackStartError|Could not start video/i.test(rawMsg)) {
      return 'Camera is currently busy in another app/tab. Close other camera apps and click Retry Camera.';
    }
    return rawMsg || 'Camera access failed. Check browser permissions.';
  };

  const initAndStartScanner = async (expectedRunId?: number) => {
    const runId = expectedRunId ?? ++activeRunIdRef.current;
    setErrorMessage(null);
    setLastScanned(null);

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Camera API (mediaDevices) is unavailable on this HTTP address. Use http://localhost or HTTPS.');
      }

      // Single clean camera enumeration; fall back to direct facingMode start if labels are hidden
      let devices: Array<{ id: string; label: string }> = [];
      try {
        devices = await Html5Qrcode.getCameras();
      } catch {
        devices = [];
      }

      if (activeRunIdRef.current !== runId) return;

      if (!devices || devices.length === 0) {
        await startScanningWithCamera({ facingMode: 'environment' }, runId);
        return;
      }

      setCameras(devices);
      const defaultCam = devices.find(d => /back|rear|environment/i.test(d.label)) || devices[0];
      const camId = defaultCam.id;
      setSelectedCameraId(camId);

      await startScanningWithCamera(camId, runId);
    } catch (err: any) {
      if (activeRunIdRef.current !== runId) return;
      setErrorMessage(await formatCameraError(err));
      setCameraActive(false);
    }
  };

  const startScanningWithCamera = async (
    cameraIdOrConfig: string | MediaTrackConstraints,
    expectedRunId?: number
  ) => {
    const runId = expectedRunId ?? activeRunIdRef.current;
    try {
      await stopScanner();
      if (activeRunIdRef.current !== runId) return;

      const scanner = new Html5Qrcode(containerId);
      qrCodeScannerRef.current = scanner;

      const config = {
        fps: 20,
        qrbox: { width: 300, height: 160 },
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX
        ]
      };

      await scanner.start(
        cameraIdOrConfig,
        config,
        (decodedText: string) => {
          if (decodedText) {
            setLastScanned(decodedText);
            posSound.playBeepSuccess();
            onScan(decodedText);
            void stopScanner();
            onClose();
          }
        },
        () => {
          // ignore scan frame misses
        }
      );

      if (activeRunIdRef.current !== runId) {
        await stopScanner();
        return;
      }

      setCameraActive(true);

      // Check if torch/flashlight is supported
      try {
        const capabilities = scanner.getRunningTrackCapabilities();
        if ((capabilities as any)?.torch) {
          setHasTorch(true);
        }
      } catch {}
    } catch (err: any) {
      if (activeRunIdRef.current !== runId) return;
      setErrorMessage(await formatCameraError(err));
      setCameraActive(false);
    }
  };

  const toggleTorch = async () => {
    if (!qrCodeScannerRef.current || !hasTorch) return;
    try {
      const nextState = !torchOn;
      await qrCodeScannerRef.current.applyVideoConstraints({
        advanced: [{ torch: nextState } as any]
      });
      setTorchOn(nextState);
    } catch {}
  };

  const handleCameraChange = async (newCamId: string) => {
    setSelectedCameraId(newCamId);
    await startScanningWithCamera(newCamId);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-y-auto flex flex-col max-h-[92dvh] modal-responsive-panel">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#003F46] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 flex items-center justify-center text-teal-300">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Real Optical Camera Barcode Scanner</h3>
              <p className="text-[11px] text-teal-200/80">EAN-13, 1D Medicine Barcodes &amp; QR Codes</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Scanner Area */}
        <div className="p-5 space-y-4">
          <div className="relative min-h-[260px] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center border-2 border-teal-500/30">
            {/* Target element for html5-qrcode */}
            <div id={containerId} className="w-full h-full" />

            {/* Glowing Laser Sweep Animation when camera is active */}
            {cameraActive && (
              <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 pointer-events-none">
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_12px_#ef4444] animate-pulse" />
              </div>
            )}

            {errorMessage && (
              <div className="absolute inset-0 p-5 flex flex-col items-center justify-center bg-slate-950/95 text-center text-slate-300 space-y-3">
                <AlertCircle className="w-9 h-9 text-amber-400" />
                <p className="text-xs text-white font-semibold max-w-sm leading-relaxed">{errorMessage}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void initAndStartScanner()}
                    className="px-4 py-1.5 bg-[#008F91] text-white rounded-lg text-xs font-bold hover:bg-[#007A7C] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Camera</span>
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = manualBarcode.trim();
                    if (!code) return;
                    posSound.playBeepSuccess();
                    onScan(code);
                    setManualBarcode('');
                    stopScanner();
                    onClose();
                  }}
                  className="w-full max-w-xs flex items-center gap-1.5 pt-1"
                >
                  <input
                    type="text"
                    value={manualBarcode}
                    onChange={(e) => setManualBarcode(e.target.value)}
                    placeholder="USB Scanner / Enter Barcode..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#008F91]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Camera Selection & Torch Toolbar */}
          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            {cameras.length > 1 ? (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 font-semibold">Camera:</span>
                <select
                  value={selectedCameraId}
                  onChange={(e) => handleCameraChange(e.target.value)}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008F91]"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label || `Camera ${c.id.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                <span className={`w-2 h-2 rounded-full ${cameraActive ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                <span>{cameraActive ? 'Webcam / Mobile Camera Active' : 'Camera Standby / USB Barcode Ready'}</span>
              </div>
            )}

            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                  torchOn
                    ? 'bg-amber-400 text-amber-950 border-amber-500 shadow-xs'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <Flashlight className="w-3.5 h-3.5" />
                <span>{torchOn ? 'Torch ON' : 'Torch OFF'}</span>
              </button>
            )}
          </div>

          {/* Tips */}
          <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center gap-2.5 text-[11px] text-teal-900">
            <Zap className="w-4 h-4 text-[#FF8A00] shrink-0" />
            <p>
              Hold medicine box 10-15 cm from camera in good lighting. Barcodes on blister strips or boxes are automatically recognized and added to bill.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
