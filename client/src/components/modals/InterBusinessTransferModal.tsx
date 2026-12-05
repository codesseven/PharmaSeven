import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRightLeft,
  Store,
  Truck,
  Building2,
  Boxes,
  Factory,
  ShieldCheck,
  Check,
  ArrowRight,
  AlertCircle,
  FileText,
  Printer,
  History,
  CheckCircle2,
  Package
} from 'lucide-react';

interface BusinessItem {
  tenantId: string;
  businessName: string;
  businessType: string;
  workspace: string;
  businessId: string;
  status: string;
}

interface BatchOption {
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  mrp: number;
  purchasePrice: number;
  expiryDate: string;
}

interface InterBusinessTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  businesses: BusinessItem[];
  currentTenantId: string;
  onTransferSuccess?: () => void;
}

export const InterBusinessTransferModal: React.FC<InterBusinessTransferModalProps> = ({
  isOpen,
  onClose,
  businesses,
  currentTenantId,
  onTransferSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'TRANSFER' | 'HISTORY'>('TRANSFER');
  const [sourceTenant, setSourceTenant] = useState<string>(currentTenantId || (businesses[0]?.tenantId || ''));
  const [targetTenant, setTargetTenant] = useState<string>('');
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(10);
  const [notes, setNotes] = useState<string>('Inter-business inventory replenishment');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<any>(null);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Set default target tenant (different from source)
  useEffect(() => {
    if (!targetTenant || targetTenant === sourceTenant) {
      const other = businesses.find(b => b.tenantId !== sourceTenant);
      if (other) setTargetTenant(other.tenantId);
    }
  }, [sourceTenant, businesses]);

  // Load batches when source tenant changes
  useEffect(() => {
    if (!isOpen || !sourceTenant) return;
    const fetchBatches = async () => {
      setLoadingBatches(true);
      setError(null);
      try {
        const res = await fetch(`/api/tenant/batches-for-transfer?tenantId=${sourceTenant}`);
        if (res.ok) {
          const data: BatchOption[] = await res.json();
          setBatches(data);
          if (data.length > 0) {
            setSelectedBatchId(data[0].batchId);
            setQuantity(Math.min(10, data[0].quantity));
          } else {
            setSelectedBatchId('');
            setQuantity(0);
          }
        }
      } catch (err) {
        console.warn('Failed to load batches for transfer:', err);
      } finally {
        setLoadingBatches(false);
      }
    };
    fetchBatches();
  }, [isOpen, sourceTenant]);

  // Load transfer history
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/tenant/inter-business-transfers');
      if (res.ok) {
        const data = await res.json();
        setHistoryLogs(data);
      }
    } catch (err) {
      console.warn('Failed to load transfer history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'HISTORY') {
      fetchHistory();
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const selectedBatch = batches.find(b => b.batchId === selectedBatchId);
  const sourceBiz = businesses.find(b => b.tenantId === sourceTenant);
  const targetBiz = businesses.find(b => b.tenantId === targetTenant);

  const getBizIcon = (type?: string) => {
    switch (type) {
      case 'RETAIL_PHARMACY': return <Store className="w-4 h-4 text-teal-600" />;
      case 'WHOLESALE_DISTRIBUTOR': return <Truck className="w-4 h-4 text-amber-600" />;
      case 'HOSPITAL_PHARMACY': return <Building2 className="w-4 h-4 text-blue-600" />;
      case 'SUPER_STOCKIST': return <Boxes className="w-4 h-4 text-indigo-600" />;
      case 'MANUFACTURING': return <Factory className="w-4 h-4 text-rose-600" />;
      case 'SURGICAL_STORE': return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      default: return <Store className="w-4 h-4 text-teal-600" />;
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) {
      setError('Please select a medicine batch to transfer.');
      return;
    }
    if (quantity <= 0 || quantity > selectedBatch.quantity) {
      setError(`Quantity must be between 1 and ${selectedBatch.quantity}.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/tenant/inter-business-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceTenantCode: sourceTenant,
          targetTenantCode: targetTenant,
          batchNumber: selectedBatch.batchNumber,
          medicineName: selectedBatch.medicineName,
          quantity: Number(quantity),
          mrp: selectedBatch.mrp,
          purchasePrice: selectedBatch.purchasePrice,
          notes
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Stock transfer failed.');
      }

      setSuccessReceipt(data.transferDetails);
      if (onTransferSuccess) onTransferSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to complete inter-business transfer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#003F46] via-[#005A64] to-[#008F91] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <ArrowRightLeft className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base">Inter-Business Stock Transfer</h3>
                <span className="text-[10px] bg-teal-400 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  STN Dispatch
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">
                Legally transfer verified stock between your licensed business workspaces with auto STN generation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-2 text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => { setActiveTab('TRANSFER'); setSuccessReceipt(null); }}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 cursor-pointer transition-all ${
              activeTab === 'TRANSFER'
                ? 'border-[#008F91] text-[#008F91]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>New Stock Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HISTORY')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 cursor-pointer transition-all ${
              activeTab === 'HISTORY'
                ? 'border-[#008F91] text-[#008F91]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Transfer History & STN Slips</span>
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: Transfer Form */}
          {activeTab === 'TRANSFER' && !successReceipt && (
            <form onSubmit={handleTransferSubmit} className="space-y-4">
              {/* Workspace Source & Destination Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <span>Source Workspace (Dispatched From)</span>
                  </label>
                  <select
                    value={sourceTenant}
                    onChange={e => setSourceTenant(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#008F91] font-medium"
                  >
                    {businesses.map(b => (
                      <option key={b.tenantId} value={b.tenantId}>
                        {b.businessName} ({b.businessId})
                      </option>
                    ))}
                  </select>
                  {sourceBiz && (
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                      {getBizIcon(sourceBiz.businessType)}
                      <span className="font-semibold">{sourceBiz.businessType.replace('_', ' ')}</span>
                      <span>•</span>
                      <span className="font-mono">{sourceBiz.businessId}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <span>Destination Workspace (Inward Into)</span>
                  </label>
                  <select
                    value={targetTenant}
                    onChange={e => setTargetTenant(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#008F91] font-medium"
                  >
                    {businesses.filter(b => b.tenantId !== sourceTenant).map(b => (
                      <option key={b.tenantId} value={b.tenantId}>
                        {b.businessName} ({b.businessId})
                      </option>
                    ))}
                  </select>
                  {targetBiz && (
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                      {getBizIcon(targetBiz.businessType)}
                      <span className="font-semibold">{targetBiz.businessType.replace('_', ' ')}</span>
                      <span>•</span>
                      <span className="font-mono">{targetBiz.businessId}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Medicine & Batch Picker */}
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Select Available Medicine & Batch (Source Stock) <span className="text-red-500">*</span>
                    </label>
                    {loadingBatches && (
                      <span className="text-[10px] text-[#008F91] font-bold animate-pulse">Loading live batches...</span>
                    )}
                  </div>

                  {batches.length === 0 && !loadingBatches ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                      No positive stock batches available in the source workspace. Choose another source workspace or inward new stock first.
                    </div>
                  ) : (
                    <select
                      value={selectedBatchId}
                      onChange={e => {
                        setSelectedBatchId(e.target.value);
                        const b = batches.find(x => x.batchId === e.target.value);
                        if (b) setQuantity(Math.min(10, b.quantity));
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#008F91] font-medium"
                    >
                      {batches.map(b => (
                        <option key={b.batchId} value={b.batchId}>
                          {b.medicineName} — Batch: {b.batchNumber} (Stock: {b.quantity} units | MRP: ₹{b.mrp.toFixed(2)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedBatch && (
                  <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] text-teal-800 font-semibold">Available Units</p>
                      <p className="font-black text-slate-900">{selectedBatch.quantity} units</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-teal-800 font-semibold">Batch Number</p>
                      <p className="font-mono font-bold text-slate-900">{selectedBatch.batchNumber}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-teal-800 font-semibold">Unit MRP</p>
                      <p className="font-bold text-slate-900">₹{selectedBatch.mrp.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-teal-800 font-semibold">Expiry Date</p>
                      <p className="font-mono font-medium text-slate-700">
                        {new Date(selectedBatch.expiryDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                )}

                {/* Transfer Quantity and Dispatch Note */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Transfer Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedBatch?.quantity || 1}
                      value={quantity}
                      onChange={e => setQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91] font-bold"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Max available: {selectedBatch?.quantity || 0}
                    </span>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Dispatch Purpose / Reference Note
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="e.g. ICU ward requisition replenishment"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008F91]"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedBatch || batches.length === 0}
                  className="px-5 py-2 bg-gradient-to-r from-[#008F91] to-[#006F71] hover:from-[#007C7E] hover:to-[#005A5C] text-white rounded-xl text-xs font-black shadow-md flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Transferring Stock...</span>
                    </>
                  ) : (
                    <>
                      <ArrowRightLeft className="w-4 h-4 text-teal-200" />
                      <span>Execute Transfer & Generate STN</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* SUCCESS RECEIPT / STN SLIP */}
          {activeTab === 'TRANSFER' && successReceipt && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-1">
                <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-700 mb-1">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-black text-sm text-emerald-950">Stock Transfer Executed Successfully</h4>
                <p className="text-xs text-emerald-800">
                  Transferred {successReceipt.quantity} units of {successReceipt.medicineName} ({successReceipt.batchNumber})
                </p>
              </div>

              {/* STN Document Preview */}
              <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3 font-mono text-xs">
                <div className="flex justify-between items-start border-b border-dashed border-slate-300 pb-2">
                  <div>
                    <h5 className="font-bold text-slate-900 font-sans text-sm">PHARMA SEVEN INTER-STORE NOTE</h5>
                    <p className="text-[10px] text-slate-500">Statutory Stock Transfer Note (STN)</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-[#008F91]">{successReceipt.stnNumber}</p>
                    <p className="text-[10px] text-slate-500">{new Date(successReceipt.transferDate).toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] font-sans">
                  <div className="p-2.5 bg-slate-50 rounded-lg">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Source Entity</span>
                    <p className="font-bold text-slate-900">{successReceipt.sourceBusiness}</p>
                    <p className="text-[10px] text-slate-500">{successReceipt.sourceTenantCode}</p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Destination Entity</span>
                    <p className="font-bold text-slate-900">{successReceipt.targetBusiness}</p>
                    <p className="text-[10px] text-slate-500">{successReceipt.targetTenantCode}</p>
                  </div>
                </div>

                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-sans">
                        <th className="py-1">Medicine</th>
                        <th className="py-1">Batch</th>
                        <th className="py-1 text-right">Qty</th>
                        <th className="py-1 text-right">Source Remainder</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-100">
                        <td className="py-2 font-bold font-sans text-slate-900">{successReceipt.medicineName}</td>
                        <td className="py-2">{successReceipt.batchNumber}</td>
                        <td className="py-2 text-right font-black text-emerald-700">+{successReceipt.quantity}</td>
                        <td className="py-2 text-right text-slate-600">{successReceipt.remainingSourceStock} units</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setSuccessReceipt(null); }}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  New Transfer
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print STN Slip</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Transfer History */}
          {activeTab === 'HISTORY' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-xs text-slate-800">Recent Inter-Business STN Logs</h4>
                <button
                  type="button"
                  onClick={fetchHistory}
                  className="text-xs text-[#008F91] font-bold hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>

              {loadingHistory ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading transfer history...</div>
              ) : historyLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-xl">
                  No inter-business stock transfers recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {historyLogs.map(log => {
                    const d = log.details || {};
                    return (
                      <div key={log.id} className="p-3 bg-white border border-slate-200 rounded-xl text-xs space-y-1.5 shadow-2xs hover:border-slate-300">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#008F91]">{d.transferNumber || 'STN-XXXX'}</span>
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-semibold">
                              {new Date(log.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <span className="font-black text-slate-900">{d.quantity || 0} units</span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-slate-600">
                          <span className="font-bold text-slate-800">{d.sourceBusinessName || d.sourceTenantCode}</span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="font-bold text-slate-800">{d.targetBusinessName || d.targetTenantCode}</span>
                        </div>

                        <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                          <span>{d.medicineName} ({d.batchNumber})</span>
                          <span className="italic">{d.notes || 'Routine transfer'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
