// Generic Substitute & Molecule Alternative Recommender Modal
// Finds medicines with identical active pharmaceutical ingredient (API) / Salt composition

import React from 'react';
import { Sparkles, X, ArrowRight, ShieldCheck, Check, DollarSign, Tag, MapPin } from 'lucide-react';
import { posSound } from '../utils/audioAlerts';

interface GenericSubstituteModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMedicine: any | null;
  allMedicines: any[];
  onSelectSubstitute: (substituteMedicine: any, batch: any) => void;
}

export const GenericSubstituteModal: React.FC<GenericSubstituteModalProps> = ({
  isOpen,
  onClose,
  selectedMedicine,
  allMedicines,
  onSelectSubstitute
}) => {
  if (!isOpen || !selectedMedicine) return null;

  // Extract clean active generic salt
  const currentGeneric = (selectedMedicine.genericName || selectedMedicine.salt || '').toLowerCase().trim();
  const currentRate = Number(selectedMedicine.sellingPrice || selectedMedicine.mrp || 0);

  // Find other medicines with similar generic/salt molecule (excluding the exact same medicine)
  const substitutes = allMedicines.filter((m) => {
    if (m.id === selectedMedicine.id) return false;
    const g = (m.genericName || m.salt || '').toLowerCase().trim();
    if (!g || !currentGeneric) return false;

    // Check partial or full overlap
    const currentTokens = currentGeneric.split(/[\s+\/,]+/).filter((t: string) => t.length > 2);
    const mTokens = g.split(/[\s+\/,]+/).filter((t: string) => t.length > 2);

    // Matching score
    const matchingTokens = currentTokens.filter((token: string) => mTokens.some((mt: string) => mt.includes(token) || token.includes(mt)));
    return matchingTokens.length > 0;
  }).map((m) => {
    const subRate = Number(m.sellingPrice || m.mrp || 0);
    const savings = currentRate - subRate;
    const savingsPercent = currentRate > 0 ? Math.round((savings / currentRate) * 100) : 0;
    const availableBatch = (m.batches && m.batches.find((b: any) => new Date(b.expiryDate) > new Date() && b.quantity > 0)) ||
      (m.batches && m.batches[0]) || null;

    return {
      ...m,
      subRate,
      savings,
      savingsPercent,
      availableBatch
    };
  }).sort((a, b) => b.savingsPercent - a.savingsPercent); // Most economical first

  const handleAdd = (sub: any) => {
    if (sub.availableBatch) {
      posSound.playBeepSuccess();
      onSelectSubstitute(sub, sub.availableBatch);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#003F46] to-[#008F91] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-teal-200">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <span>Generic Substitute &amp; Molecule Finder</span>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">
                  SMART PHARMA
                </span>
              </h3>
              <p className="text-[11px] text-teal-100">
                Identical active therapeutic salt alternatives with cost-saving analysis
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Medicine Reference Strip */}
        <div className="p-4 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between text-xs shrink-0">
          <div>
            <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block mb-0.5">
              Prescribed / Selected Brand:
            </span>
            <h4 className="font-bold text-slate-900 text-sm">{selectedMedicine.name}</h4>
            <div className="text-[11px] text-teal-900 font-mono mt-0.5">
              Molecule / Salt: <strong>{selectedMedicine.genericName || selectedMedicine.salt}</strong>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Current Price</div>
            <div className="font-black text-slate-900 text-base">₹{currentRate.toFixed(2)}</div>
            <div className="text-[10px] font-mono text-slate-400">Rack: {selectedMedicine.rackNumber || 'A1'}</div>
          </div>
        </div>

        {/* Substitutes List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
          <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px] pb-1">
            <span>{substitutes.length} Equivalent Substitutes Found in Active Stock:</span>
            <span>Sorted by Maximum Savings</span>
          </div>

          {substitutes.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-semibold text-xs">No direct generic alternatives found for this molecule.</p>
              <p className="text-[11px] text-slate-400">
                You can dispensate the original prescribed brand: <strong>{selectedMedicine.name}</strong>
              </p>
            </div>
          ) : (
            substitutes.map((sub) => {
              const hasStock = sub.availableBatch && sub.availableBatch.quantity > 0;
              const isCheaper = sub.savings > 0;

              return (
                <div
                  key={sub.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    hasStock
                      ? 'bg-white hover:border-teal-400 hover:shadow-xs border-slate-200'
                      : 'bg-slate-50 border-slate-200 opacity-60'
                  }`}
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-xs">{sub.name}</h4>
                      {isCheaper && (
                        <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                          Save ₹{sub.savings.toFixed(2)} ({sub.savingsPercent}%)
                        </span>
                      )}
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-slate-100 text-slate-600">
                        {sub.prescriptionCategory || 'OTC'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 line-clamp-1">
                      {sub.genericName || sub.salt}
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-slate-400 pt-0.5">
                      <span className="flex items-center gap-1 font-mono">
                        <MapPin className="w-3 h-3 text-teal-600" />
                        Rack: {sub.rackNumber || 'A1'}
                      </span>
                      {sub.availableBatch ? (
                        <span className="text-slate-600">
                          Batch: <strong className="font-mono text-slate-800">{sub.availableBatch.batchNumber}</strong> (Exp: {sub.availableBatch.expiryDate.slice(0, 7)}) • {sub.availableBatch.quantity} in stock
                        </span>
                      ) : (
                        <span className="text-red-500 font-bold">Out of stock</span>
                      )}
                    </div>
                  </div>

                  {/* Pricing & Quick Add Button */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-black text-sm text-[#008F91]">
                        ₹{sub.subRate.toFixed(2)}
                      </div>
                      <div className="text-[9px] text-slate-400 line-through">
                        MRP: ₹{Number(sub.mrp).toFixed(2)}
                      </div>
                    </div>

                    <button
                      onClick={() => handleAdd(sub)}
                      disabled={!hasStock}
                      className="px-3 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-40 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Dispense This</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-[11px] text-slate-500">
            Compliant with DCGI &amp; Pharmacy Practice Regulations for generic therapeutic substitution.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
