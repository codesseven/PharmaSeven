// PHARMA SEVEN - Pharma Formulation & Manufacturing Plant ERP Dashboard
// Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  Factory,
  Beaker,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Play,
  RotateCw,
  Plus,
  Flame,
  Layers,
  Award,
  Archive
} from 'lucide-react';

interface PharmaManufacturingDashboardProps {
  onNavigate: (tab: string) => void;
}

export const PharmaManufacturingDashboard: React.FC<PharmaManufacturingDashboardProps> = ({ onNavigate }) => {
  const [formulations, setFormulations] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [isNewBatchModalOpen, setIsNewBatchModalOpen] = useState<boolean>(false);

  // New Batch Form States
  const [selectedFormulation, setSelectedFormulation] = useState<string>('FORM-AMOX-625');
  const [plannedUnits, setPlannedUnits] = useState<number>(100000);
  const [activeApiLot, setActiveApiLot] = useState<string>('LOT-AMOX-API-9901');

  const loadManufacturingData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [fRes, bRes] = await Promise.all([
        fetch('/api/tenant/mfr-formulations'),
        fetch('/api/tenant/mfr-batches')
      ]);
      if (fRes.ok) setFormulations(await fRes.json());
      if (bRes.ok) setBatches(await bRes.json());
    } catch (err) {
      console.error('Failed to load manufacturing data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadManufacturingData();
  }, []);

  useRealtimeRefresh(['sectors', 'inventory', 'batches', 'dashboard'], () => {
    void loadManufacturingData(true);
  });

  const handleLaunchBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeTenant = localStorage.getItem('tenant_id') || 'TNT-MANUFACTURING-005';
      const res = await fetch('/api/tenant/mfr-batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: activeTenant,
          formulationId: selectedFormulation,
          productName: selectedFormulation === 'FORM-AMOX-625' ? 'Amoxicillin & Potassium Clavulanate 625mg' : 'Paracetamol 650mg Tablets BP',
          plannedUnits
        })
      });
      if (res.ok) {
        setIsNewBatchModalOpen(false);
        loadManufacturingData();
      }
    } catch (err) {
      console.error('Failed to launch batch', err);
    }
  };

  // Raw Material Quarantine & Release Log
  const apiQuarantineLots = [
    { lot: 'LOT-AMOX-API-9901', material: 'Amoxicillin Trihydrate IP (Micronized)', supplier: 'Aurobindo API Works', qtyKg: 520, status: 'QA_APPROVED', purity: '99.4%' },
    { lot: 'LOT-CLAV-EXC-8812', material: 'Potassium Clavulanate with Syloid (1:1)', supplier: 'DSM Sinochem', qtyKg: 140, status: 'QA_APPROVED', purity: '98.8%' },
    { lot: 'LOT-MCCP-102-4410', material: 'Microcrystalline Cellulose (Avicel PH-102)', supplier: 'FMC Biopolymer', qtyKg: 1200, status: 'UNDER_QUARANTINE_TEST', purity: 'Pending Loss on Drying' },
    { lot: 'LOT-MAG-ST-3319', material: 'Magnesium Stearate Vegetable Grade IP', supplier: 'Peter Greven', qtyKg: 85, status: 'QA_APPROVED', purity: '99.9%' }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Pharma Formulation &amp; Manufacturing Edition
            </span>
            <span className="text-xs text-teal-200 font-semibold">• WHO-GMP &amp; Schedule M Certified</span>
          </div>
          <h1 className="text-lg font-bold">Formulation Plant Control &amp; Batch Production Records</h1>
          <p className="text-xs text-teal-100/80 mt-0.5">
            Master Formula Records (MFR), active API/excipient Bill of Materials (BOM), QA release quarantine, and Certificates of Analysis (COA).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsNewBatchModalOpen(true)}
            className="px-4 py-2.5 bg-[#16B8B0] hover:bg-teal-400 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Launch Batch Production (BPR)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Batch Production (BPR)</span>
            <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
              <Factory className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">{batches.length} Runs Active</div>
            <div className="text-xs text-teal-700 font-semibold mt-1">
              <span>Granulation &amp; Compression Lines</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>API Quarantine Lots</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Beaker className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-600">1 Lot in QC Hold</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>Microcrystalline Cellulose PH-102</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Certificates of Analysis (COA)</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Award className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-600">100% Release</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>Finished Goods QA Digitally Signed</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Average Line Yield</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <RotateCw className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">99.2% Yield</div>
            <div className="text-xs text-blue-600 font-semibold mt-1">
              <span>Variance &lt; 0.8% (Target Compliant)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: MFR Master Formulas & API Quarantine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Approved Master Formula Records (MFR) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Approved Master Formula Records (MFR)</h3>
              <p className="text-xs text-slate-500">Standard Bill of Materials per 100,000 unit batch</p>
            </div>
            <span className="px-2.5 py-1 bg-teal-50 text-[#008F91] rounded-lg text-xs font-bold">Standardized BOM</span>
          </div>

          <div className="space-y-3">
            {formulations.map((form: any) => (
              <div key={form.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{form.productName}</span>
                  <span className="font-mono text-[10px] bg-teal-100 text-teal-800 px-2 py-0.5 rounded font-bold">
                    {form.formulationCode}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 mb-2">
                  Dosage Form: {form.dosageForm} • Standard Batch: {Number(form.standardBatchSize).toLocaleString()} Units
                </div>

                <div className="p-2 bg-white rounded-lg border border-slate-200 text-[10px] space-y-1">
                  <div className="font-semibold text-slate-700">Active Bill of Materials (BOM):</div>
                  {form.billOfMaterials?.map((bom: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-slate-500">
                      <span>• {bom.materialName} ({bom.type})</span>
                      <span className="font-mono font-bold text-slate-700">{bom.qtyPerBatchKg} kg</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* API & Raw Material Quarantine Desk */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Raw Material &amp; API Quarantine Release</h3>
              <p className="text-xs text-slate-500">QC laboratory test assays before batch staging</p>
            </div>
            <span className="text-xs text-emerald-700 font-bold">Schedule M Log</span>
          </div>

          <div className="space-y-3">
            {apiQuarantineLots.map(lot => (
              <div key={lot.lot} className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs flex flex-col justify-between">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{lot.material}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    lot.status === 'QA_APPROVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800 animate-pulse'
                  }`}>
                    {lot.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Supplier: {lot.supplier}</span>
                  <span className="font-mono font-bold text-slate-800">{lot.qtyKg} kg</span>
                </div>

                <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-[10px]">
                  <span className="font-mono text-slate-400">Lot Ref: {lot.lot}</span>
                  <span className="font-semibold text-teal-700">Assay Purity: {lot.purity}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Manufacturing Batches */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#008F91]" />
            <h3 className="font-bold text-sm text-slate-900">Active Batch Production Records (BPR) &amp; COA Certificates</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">Live Shopfloor Feed</span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="p-3.5">Batch Number</th>
                <th className="p-3.5">Pharmaceutical Product</th>
                <th className="p-3.5">Batch Size</th>
                <th className="p-3.5">Mfg Date</th>
                <th className="p-3.5">Expiry Date</th>
                <th className="p-3.5">COA Number</th>
                <th className="p-3.5">Schedule M Audit</th>
                <th className="p-3.5 text-right">QC Release Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b: any) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="p-3.5 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                  <td className="p-3.5 font-bold text-slate-900">{b.productName}</td>
                  <td className="p-3.5 font-mono font-semibold text-slate-700">{Number(b.plannedUnits).toLocaleString()} Tabs</td>
                  <td className="p-3.5 text-slate-600">{b.mfgDate}</td>
                  <td className="p-3.5 text-slate-600">{b.expiryDate}</td>
                  <td className="p-3.5 font-mono text-teal-700 font-semibold">{b.coaNumber}</td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded text-[10px] font-bold">
                      COMPLIANT
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      b.qcStatus === 'PASSED_RELEASED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {b.qcStatus.replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Launch Batch Production */}
      {isNewBatchModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-base font-bold text-slate-900">Initiate Batch Manufacturing Record (BMR)</h3>
              <button onClick={() => setIsNewBatchModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg">✕</button>
            </div>

            <form onSubmit={handleLaunchBatch} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Approved Master Formula (MFR) *</label>
                <select
                  value={selectedFormulation}
                  onChange={e => setSelectedFormulation(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] focus:outline-hidden bg-white font-medium"
                >
                  <option value="FORM-AMOX-625">Amoxicillin &amp; Potassium Clavulanate 625mg Tablet (MFR-01)</option>
                  <option value="FORM-PARA-650">Paracetamol 650mg Antipyretic Tablets BP (MFR-02)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Planned Production Units *</label>
                  <input
                    type="number"
                    required
                    value={plannedUnits}
                    onChange={e => setPlannedUnits(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Active API Lot</label>
                  <input
                    type="text"
                    value={activeApiLot}
                    onChange={e => setActiveApiLot(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-mono"
                  />
                </div>
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-800 text-[11px] leading-relaxed">
                Schedule M Warning: Initiating batch will deduct raw API kilograms from physical warehouse stock and allocate line equipment with electronic calibration logging.
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsNewBatchModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#16B8B0] text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Launch Production Line</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
