// Live Hardware Barcode Scanner Connection Badge
// Shows GREEN ONLY when a real USB / Wireless / Bluetooth / Serial / HID-POS scanner is connected,
// and RED immediately when disconnected!

import React from 'react';
import { Barcode } from 'lucide-react';
import { useScannerConnectionStatus, refreshScannerConnectionNow } from '../../utils/barcodeScanner';

interface ScannerStatusBadgeProps {
  onClick?: () => void;
  compact?: boolean;
  className?: string;
}

export const ScannerStatusBadge: React.FC<ScannerStatusBadgeProps> = ({
  onClick,
  compact = false,
  className = ''
}) => {
  const status = useScannerConnectionStatus();
  const isConnected = status.connected;

  const deviceTitle = isConnected
    ? `Connected: ${status.devices.map((d) => d.label).join(', ') || status.label} (Updated ${status.lastCheckedAt})`
    : 'No barcode scanner gun detected — plug in USB/2.4G receiver or connect Bluetooth scanner.';

  return (
    <button
      type="button"
      onClick={() => {
        void refreshScannerConnectionNow();
        if (onClick) onClick();
      }}
      title={deviceTitle}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold shadow-2xs transition-all cursor-pointer ${
        isConnected
          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
          : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
      } ${className}`}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {isConnected && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            isConnected ? 'bg-emerald-500' : 'bg-rose-600'
          }`}
        />
      </span>
      <Barcode className={`w-3.5 h-3.5 shrink-0 ${isConnected ? 'text-emerald-700' : 'text-rose-600'}`} />
      <span>
        {isConnected
          ? compact
            ? 'Scanner Connected'
            : `Scanner Connected${status.devices[0]?.kind ? ` • ${status.devices[0].kind}` : ''}`
          : compact
          ? 'Scanner Disconnected'
          : 'Scanner Disconnected'}
      </span>
      <span
        className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-black ${
          isConnected ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-200 text-rose-900'
        }`}
      >
        {isConnected ? 'READY' : 'OFF'}
      </span>
    </button>
  );
};
