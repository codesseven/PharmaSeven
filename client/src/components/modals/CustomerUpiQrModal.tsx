// PHARMA SEVEN - Customer-Facing Counter UPI QR Payment Modal
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Displays dynamic QR with exact bill amount for instant scanning by patient/customer

import React, { useState } from 'react';
import {
  X,
  CheckCircle,
  Copy,
  Check,
  ShieldCheck,
  Smartphone,
  ArrowRight,
  Receipt
} from 'lucide-react';
import { UpiQrCode } from '../common/UpiQrCode';

interface CustomerUpiQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPayment: (upiRef?: string) => void;
  storeName: string;
  payeeName?: string;
  upiId: string;
  amount: number;
  billNumber?: string;
}

export const CustomerUpiQrModal: React.FC<CustomerUpiQrModalProps> = ({
  isOpen,
  onClose,
  onConfirmPayment,
  storeName,
  payeeName,
  upiId,
  amount,
  billNumber
}) => {
  const [upiRef, setUpiRef] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirm = () => {
    onConfirmPayment(upiRef.trim() || undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-2 sm:p-4 overflow-hidden animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[92vh] border border-slate-200 overflow-hidden flex flex-col my-auto">
        {/* Top Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#003F46] to-[#005f69] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center">
              <Smartphone className="w-4 h-4 text-teal-300" />
            </div>
            <div>
              <h3 className="font-bold text-sm leading-tight">UPI Counter Payment</h3>
              <p className="text-[11px] text-teal-200 font-medium">Scan QR to complete transaction</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/10 text-teal-100 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 flex flex-col items-center text-center space-y-3.5 bg-slate-50/50 flex-1 min-h-0 overflow-y-auto">
          {/* Store Name & Bill Reference */}
          <div>
            <h4 className="font-black text-slate-800 text-base">{storeName}</h4>
            {billNumber && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono mt-0.5">
                <Receipt className="w-3 h-3" /> Bill: {billNumber}
              </span>
            )}
          </div>

          {/* Amount Badge */}
          <div className="px-5 py-2.5 bg-gradient-to-r from-teal-50 to-emerald-50 rounded-2xl border border-teal-200 shadow-2xs">
            <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
              Payable Amount
            </span>
            <span className="text-3xl font-black text-[#003F46]">
              ₹{amount.toFixed(2)}
            </span>
          </div>

          {/* Dynamic UPI QR Code */}
          <div className="p-3 bg-white rounded-2xl border-2 border-teal-600 shadow-md">
            <UpiQrCode
              upiId={upiId}
              payeeName={payeeName || storeName}
              amount={amount}
              transactionNote={`Bill ${billNumber || ''}`}
              size={180}
            />
          </div>

          {/* VPA ID with Copy Button */}
          <div className="w-full bg-white px-3.5 py-2 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
            <div className="text-left">
              <span className="text-[10px] text-slate-400 block font-semibold">Store UPI ID (VPA)</span>
              <span className="font-mono font-bold text-teal-900">{upiId}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="px-2.5 py-1 text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Supported Apps Pills */}
          <div className="flex items-center justify-center gap-2 flex-wrap text-[10px] font-bold text-slate-600">
            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">Google Pay</span>
            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">PhonePe</span>
            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">Paytm</span>
            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">BHIM</span>
            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md">Cred</span>
          </div>

          {/* Optional UTR / Reference Input */}
          <div className="w-full text-left pt-2 border-t border-slate-200">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              UPI Ref / UTR Number <span className="text-slate-400 font-normal">(Optional for audit)</span>
            </label>
            <input
              type="text"
              value={upiRef}
              onChange={(e) => setUpiRef(e.target.value)}
              placeholder="e.g. 432109876543 (12-digit UTR)"
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:border-teal-600 focus:outline-hidden"
            />
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="px-5 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 text-xs font-black text-white bg-[#008F91] hover:bg-[#007A7C] rounded-xl shadow-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Mark Payment Received</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
