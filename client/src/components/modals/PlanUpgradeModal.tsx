import React, { useState } from 'react';
import { X, Sparkles, Building2, ShieldCheck, Check, ArrowRight, FileText, MapPin, AlertCircle } from 'lucide-react';

interface PlanUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgradeSuccess: (newPlanCategory: string, allocatedBusinessId: string) => void;
  currentUserCode?: string;
}

export const PlanUpgradeModal: React.FC<PlanUpgradeModalProps> = ({
  isOpen,
  onClose,
  onUpgradeSuccess,
  currentUserCode = 'USR-000125'
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    businessName: 'Apex Wholesale Pharma Depot',
    wholesaleDlNo20B: '20B-MH-PUN-99201',
    wholesaleDlNo21B: '21B-MH-PUN-99202',
    fssaiNumber: '11521034000888',
    gstin: '27AABCJ4455K1Z1',
    warehouseAddress: 'Building A, Hadapsar Pharma Logistics Park',
    warehouseCity: 'Pune',
    warehouseCapacitySqFt: 15000,
    phone: '+91 98220 77889'
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/tenant/upgrade-to-combined', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Upgrade request failed');
      }

      onUpgradeSuccess('COMBINED', data.allocatedBusinessId);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to upgrade plan. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#003F46] via-[#005A64] to-[#008F91] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base">Upgrade to Combined Plan</h3>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Retail + Wholesale
                </span>
              </div>
              <p className="text-xs text-teal-100 mt-0.5">
                Unlock instant workspace switching, wholesale distribution, and permanent Business ID allocation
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

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Value Proposition Banner */}
          <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl">
            <h4 className="font-bold text-xs text-[#003F46] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#008F91]" />
              <span>What unlocks with Combined Plan (User ID: {currentUserCode}):</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-xs text-slate-700">
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Permanent Distributor ID (PS-DIS-xxxxxx)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Instant 1-click Workspace Switcher</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Complete Wholesale B2B ERP & Invoicing</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Strict Retail / Wholesale Stock Isolation</span>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Wholesale Business Name</label>
                <input
                  type="text"
                  required
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  placeholder="e.g. Apex Wholesale Pharma Depot"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Wholesale GSTIN</label>
                <input
                  type="text"
                  required
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                  placeholder="27AABCJ4455K1Z1"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Wholesale Drug Licence 20B</label>
                <input
                  type="text"
                  required
                  value={formData.wholesaleDlNo20B}
                  onChange={(e) => setFormData({ ...formData, wholesaleDlNo20B: e.target.value })}
                  placeholder="20B-MH-PUN-99201"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Wholesale Drug Licence 21B</label>
                <input
                  type="text"
                  required
                  value={formData.wholesaleDlNo21B}
                  onChange={(e) => setFormData({ ...formData, wholesaleDlNo21B: e.target.value })}
                  placeholder="21B-MH-PUN-99202"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Warehouse Logistics Address</label>
                <input
                  type="text"
                  required
                  value={formData.warehouseAddress}
                  onChange={(e) => setFormData({ ...formData, warehouseAddress: e.target.value })}
                  placeholder="Building / Plot, Industrial Area"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Depot City</label>
                <input
                  type="text"
                  required
                  value={formData.warehouseCity}
                  onChange={(e) => setFormData({ ...formData, warehouseCity: e.target.value })}
                  placeholder="Pune / Mumbai"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                />
              </div>
            </div>
          </div>

          {/* Pricing Confirmation */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-slate-800">Combined Max Yearly Enterprise:</span>
              <span className="text-slate-500 block">Retail Pharmacy + Wholesale Distributor Full Suite</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-black text-[#008F91]">₹32,999 / yr</span>
              <span className="text-[10px] text-slate-400 block line-through">₹44,999</span>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-gradient-to-r from-[#008F91] to-[#005A64] hover:from-[#007A7C] hover:to-[#004A52] text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <span>Provisioning Wholesale Account...</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify Documents &amp; Activate Combined Plan</span>
                  <ArrowRight className="w-4 h-4 ml-0.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
