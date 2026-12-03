// PHARMA SEVEN - High-Resolution Local UPI QR Code Component
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// 100% Offline Generation via NPCI Deep-Link Specification

import React, { useState, useEffect } from 'react';
import { QrCode, Copy, Check } from 'lucide-react';
import { generateUpiQrDataUrl, buildUpiUri } from '../../utils/upiQr';

interface UpiQrCodeProps {
  upiId: string;
  payeeName?: string;
  amount?: number;
  transactionNote?: string;
  size?: number;
  className?: string;
  showText?: boolean;
  showCopy?: boolean;
  darkColor?: string;
  lightColor?: string;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({
  upiId,
  payeeName,
  amount,
  transactionNote,
  size = 140,
  className = '',
  showText = false,
  showCopy = false,
  darkColor = '#000000',
  lightColor = '#ffffff'
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    if (!upiId) {
      setDataUrl('');
      setLoading(false);
      return;
    }

    setLoading(true);
    generateUpiQrDataUrl(
      {
        upiId,
        payeeName,
        amount,
        transactionNote
      },
      {
        width: Math.max(size * 2, 220), // Higher DPI for sharp printing & scanning
        margin: 1,
        darkColor,
        lightColor
      }
    ).then((url) => {
      if (isMounted) {
        setDataUrl(url);
        setLoading(false);
      }
    }).catch(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [upiId, payeeName, amount, transactionNote, size, darkColor, lightColor]);

  const handleCopyUpiId = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!upiId) return;
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!upiId) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-slate-50 border border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center p-2 text-center text-slate-400 ${className}`}
      >
        <QrCode className="w-8 h-8 opacity-40 mb-1" />
        <span className="text-[10px] font-semibold">No UPI VPA set</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="relative bg-white p-1 rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex items-center justify-center"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
            <div className="w-5 h-5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-[9px] font-mono">Generating...</span>
          </div>
        ) : dataUrl ? (
          <img
            src={dataUrl}
            alt={`UPI Payment QR: ${upiId}`}
            style={{ width: size - 8, height: size - 8 }}
            className="object-contain"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-400">
            <QrCode className="w-8 h-8 text-slate-300" />
            <span className="text-[9px]">Failed to render</span>
          </div>
        )}
      </div>

      {showText && (
        <div className="mt-1.5 text-center">
          <p className="text-[10px] font-bold text-slate-800">Scan &amp; Pay via UPI</p>
          <div className="flex items-center justify-center gap-1 mt-0.5">
            <span className="font-mono text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
              {upiId}
            </span>
            {showCopy && (
              <button
                type="button"
                onClick={handleCopyUpiId}
                className="p-1 text-slate-400 hover:text-teal-700 transition-colors"
                title="Copy UPI ID"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>
          {amount !== undefined && amount > 0 && (
            <p className="text-[11px] font-black text-slate-900 mt-0.5">
              ₹{amount.toFixed(2)}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
