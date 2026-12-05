// PHARMA SEVEN - Surgical & General Medical Devices Store ERP Dashboard
// Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  ShieldCheck,
  Stethoscope,
  Clock,
  AlertTriangle,
  FileCheck,
  Sparkles,
  Plus,
  Barcode,
  Building,
  CheckCircle2,
  Package,
  Wrench,
  Search,
  Check
} from 'lucide-react';

interface SurgicalStoreDashboardProps {
  onNavigate: (tab: string) => void;
}

export const SurgicalStoreDashboard: React.FC<SurgicalStoreDashboardProps> = ({ onNavigate }) => {
  const [surgicalAssets, setSurgicalAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [isNewAssetModalOpen, setIsNewAssetModalOpen] = useState<boolean>(false);

  // New Asset Form States
  const [productName, setProductName] = useState<string>('');
  const [brand, setBrand] = useState<string>('Orthofix Apex');
  const [category, setCategory] = useState<string>('Orthopedic Implants');
  const [cdscoClass, setCdscoClass] = useState<string>('Class C');
  const [mrp, setMrp] = useState<number>(48500);
  const [hospitalRate, setHospitalRate] = useState<number>(38000);
  const [location, setLocation] = useState<string>('Tray Station C-04');

  const loadSurgicalAssets = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const activeTenant = localStorage.getItem('tenant_id') || 'TNT-SURGICAL-006';
      const res = await fetch(`/api/tenant/surgical-assets?tenantId=${activeTenant}`);
      if (res.ok) {
        setSurgicalAssets(await res.json());
      }
    } catch (err) {
      console.error('Failed to load surgical assets', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSurgicalAssets();
  }, []);

  useRealtimeRefresh(['sectors', 'inventory', 'batches', 'dashboard'], () => {
    void loadSurgicalAssets(true);
  });

  const handleRegisterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeTenant = localStorage.getItem('tenant_id') || 'TNT-SURGICAL-006';
      const res = await fetch('/api/tenant/surgical-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: activeTenant,
          productName,
          brand,
          category,
          cdscoClass,
          mrp,
          hospitalRate,
          location
        })
      });
      if (res.ok) {
        setIsNewAssetModalOpen(false);
        setProductName('');
        loadSurgicalAssets();
      }
    } catch (err) {
      console.error('Failed to register surgical asset', err);
    }
  };

  // Hospital Tender Supply Orders (CGHS / ECHS / PMJAY)
  const tenderOrders = [
    { tenderId: 'TND-MH-2026-891', hospital: 'Sancheti Orthopedic Hospital', scheme: 'PMJAY Ayushman', kit: 'Bipolar Hip Prosthesis Set (Cementless)', status: 'DELIVERED_OT', value: 125000, tenderRate: 98000 },
    { tenderId: 'TND-MH-2026-890', hospital: 'Deenanath Mangeshkar Hospital', scheme: 'CGHS Central Govt', kit: 'Laparoscopic Harmonic Scalpel Handpiece', status: 'STERILIZED_READY', value: 245000, tenderRate: 195000 },
    { tenderId: 'TND-MH-2026-889', hospital: 'Sahyadri Super Speciality', scheme: 'ECHS Ex-Servicemen', kit: 'Spinal Pedicle Screw System (Titanium)', status: 'IN_SURGERY', value: 88000, tenderRate: 72000 }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Surgical &amp; Medical Devices Edition
            </span>
            <span className="text-xs text-teal-200 font-semibold">• CDSCO MDR 2017 Regulatory Register</span>
          </div>
          <h1 className="text-lg font-bold">Serialized Implants &amp; Hospital Tender Supply</h1>
          <p className="text-xs text-teal-100/80 mt-0.5">
            Unique Device Identification (UDI) serial barcode tracking, sterilization expiry records, and institutional tender billing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsNewAssetModalOpen(true)}
            className="px-4 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Register Serialized Implant Asset</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Serialized Implants In-Stock</span>
            <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
              <Barcode className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">{surgicalAssets.length} Units</div>
            <div className="text-xs text-teal-700 font-semibold mt-1">
              <span>UDI Barcode &amp; Autoclave Tagged</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Sterility Expiry Watch (&lt;90d)</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-600">3 Implant Trays</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>Recalibration / Re-sterilization Due</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Hospital Tenders</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Building className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">12 Contracts</div>
            <div className="text-xs text-blue-600 font-semibold mt-1">
              <span>CGHS, ECHS, PMJAY Approved</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>CDSCO MDR Compliance</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-600">Class A/B/C</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>Form MD-14 Registration Verified</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Tender Orders & Orthopedic Implant Trays */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hospital Tender Orders */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Hospital Surgical Tender Supply Feed</h3>
              <p className="text-xs text-slate-500">Government &amp; Private Hospital OT indent deliveries</p>
            </div>
            <span className="px-2.5 py-1 bg-teal-50 text-[#008F91] rounded-lg text-xs font-bold">Institutional Rates</span>
          </div>

          <div className="space-y-3">
            {tenderOrders.map(t => (
              <div key={t.tenderId} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{t.hospital}</span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-[10px] font-bold">
                    {t.scheme}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 font-medium mb-2">{t.kit}</div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[11px]">
                  <div>
                    <span className="text-slate-400">MRP: ₹{t.value.toLocaleString()} • </span>
                    <span className="font-bold text-emerald-700">Tender: ₹{t.tenderRate.toLocaleString()}</span>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px]">
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sterility & Calibration Schedule */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Implant Tray Sterilization Schedule</h3>
              <p className="text-xs text-slate-500">Autoclave validation &amp; bio-indicator test cycles</p>
            </div>
            <span className="text-xs text-emerald-700 font-bold">Zero Spore Failures</span>
          </div>

          <div className="space-y-3 text-xs">
            {[
              { tray: 'Titanium DHS Locking Plate System', lastSterilized: '2026-11-10', validUntil: '2027-05-10', autoclaveCycle: '134°C Vacuum 30 PSI', status: 'VALID' },
              { tray: 'Laparoscopic Lap-Chole 5mm Instrument Set', lastSterilized: '2026-11-08', validUntil: '2026-12-08', autoclaveCycle: 'EO Gas Plasma Sterilization', status: 'VALID' },
              { tray: 'Cannulated Cancellous Screw Kit (4.0mm)', lastSterilized: '2026-06-15', validUntil: '2026-12-15', autoclaveCycle: '134°C Steam Autoclave', status: 'RETEST_DUE' }
            ].map((tray, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{tray.tray}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    tray.status === 'VALID' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {tray.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Cycle: {tray.autoclaveCycle}</span>
                  <span className="font-mono">Sterile Valid Until: <strong>{tray.validUntil}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Serialized Surgical Assets Registry */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#008F91]" />
            <h3 className="font-bold text-sm text-slate-900">Serialized Surgical Implants &amp; Equipment Registry (UDI)</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">Live Asset Catalog</span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="p-3.5">Serial UDI Barcode</th>
                <th className="p-3.5">Implant / Device Name</th>
                <th className="p-3.5">Brand</th>
                <th className="p-3.5">CDSCO Class</th>
                <th className="p-3.5">Calibration / Expiry</th>
                <th className="p-3.5">MRP</th>
                <th className="p-3.5">Hospital Rate</th>
                <th className="p-3.5 text-right">Physical Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {surgicalAssets.map((asset: any) => (
                <tr key={asset.id} className="hover:bg-slate-50/70">
                  <td className="p-3.5 font-mono font-bold text-slate-900">{asset.serialNumber}</td>
                  <td className="p-3.5 font-bold text-slate-900">{asset.productName}</td>
                  <td className="p-3.5 text-slate-600">{asset.brand}</td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 bg-cyan-100 text-cyan-800 rounded text-[10px] font-bold">
                      {asset.cdscoClass}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-slate-600">{asset.calibrationDueDate}</td>
                  <td className="p-3.5 font-bold text-slate-700">₹{Number(asset.mrp).toLocaleString('en-IN')}</td>
                  <td className="p-3.5 font-black text-emerald-700">₹{Number(asset.hospitalRate).toLocaleString('en-IN')}</td>
                  <td className="p-3.5 text-right font-mono text-slate-600">{asset.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Register Serialized Surgical Asset */}
      {isNewAssetModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-base font-bold text-slate-900">Register Serialized Surgical Implant</h3>
              <button onClick={() => setIsNewAssetModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg">✕</button>
            </div>

            <form onSubmit={handleRegisterAsset} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Implant / Equipment Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Titanium Bipolar Femoral Stem 12mm"
                  value={productName}
                  onChange={e => setProductName(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Manufacturer Brand</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={e => setBrand(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">CDSCO Medical Device Class</label>
                  <select
                    value={cdscoClass}
                    onChange={e => setCdscoClass(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] bg-white font-bold"
                  >
                    <option value="Class A">Class A (Low Risk - Surgical Gloves/Basins)</option>
                    <option value="Class B">Class B (Low-Moderate - Clamps/Needles)</option>
                    <option value="Class C">Class C (Moderate-High - Implants/Prosthetics)</option>
                    <option value="Class D">Class D (High Risk - Pacemakers/Stents)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">MRP Price (₹) *</label>
                  <input
                    type="number"
                    required
                    value={mrp}
                    onChange={e => setMrp(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hospital Tender Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    value={hospitalRate}
                    onChange={e => setHospitalRate(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sterile Cabinet / Tray Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsNewAssetModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#16B8B0] text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Register &amp; Issue UDI Barcode</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
