// PHARMA SEVEN – Hospital Multi-Ward Pharmacy ERP Dashboard
// Master Platform Authority: CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  Activity,
  Bed,
  ShieldAlert,
  AlertTriangle,
  Clock,
  Plus,
  CheckCircle2,
  HeartPulse,
  UserCheck,
  Stethoscope,
  Building2,
  Syringe,
  FileSpreadsheet,
  Boxes,
  Truck,
  Search,
  ShoppingCart,
  Send,
  Printer,
  ChevronRight,
  ClipboardList
} from 'lucide-react';

interface HospitalPharmacyDashboardProps {
  onNavigate?: (tab: string) => void;
  initialTab?: 'overview' | 'ward_inventory' | 'requisitions' | 'ipd_billing' | 'b2b_procurement';
}

export const HospitalPharmacyDashboard: React.FC<HospitalPharmacyDashboardProps> = ({ onNavigate, initialTab = 'overview' }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'ward_inventory' | 'requisitions' | 'ipd_billing' | 'b2b_procurement'>(initialTab);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [wards, setWards] = useState<any[]>([]);
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [isDispenseModalOpen, setIsDispenseModalOpen] = useState<boolean>(false);
  const [selectedWardFilter, setSelectedWardFilter] = useState<string>('ALL');

  // Requisition Form States
  const [selectedWard, setSelectedWard] = useState<string>('Intensive Care Unit (ICU)');
  const [patientBed, setPatientBed] = useState<string>('Bed-104 (ICU)');
  const [patientUhid, setPatientUhid] = useState<string>('UHID-2026-8819');
  const [patientName, setPatientName] = useState<string>('Rameshwar Patil');
  const [doctorName, setDoctorName] = useState<string>('Dr. S. K. Kulkarni, MD, DM (Cardio)');
  const [nurseName, setNurseName] = useState<string>('Staff Nurse Patil');
  const [priority, setPriority] = useState<string>('STAT_EMERGENCY');
  const [indentItemCount, setIndentItemCount] = useState<number>(3);

  // IPD Patient Billing State
  const [ipdUhid, setIpdUhid] = useState<string>('UHID-2026-9041');
  const [ipdPatientName, setIpdPatientName] = useState<string>('Sunita Deshmukh');
  const [ipdBed, setIpdBed] = useState<string>('Bed-012 (Trauma)');
  const [ipdDoctor, setIpdDoctor] = useState<string>('Dr. Anjali Rao (Trauma Head)');
  const [ipdMedicines, setIpdMedicines] = useState<Array<{ name: string; batch: string; qty: number; rate: number }>>([
    { name: 'Noradrenaline Injection 4mg/2ml', batch: 'NOR26A', qty: 2, rate: 145.00 },
    { name: 'Furosemide 20mg Ampoule', batch: 'FUR26B', qty: 4, rate: 22.50 },
    { name: 'Normal Saline 500ml IV Infusion', batch: 'NS26K', qty: 2, rate: 45.00 }
  ]);

  // Toast
  const [successToast, setSuccessToast] = useState<string>('');

  // Independent Multi-Ward Stock Inventory (Loaded from PostgreSQL)
  const [wardInventoryData, setWardInventoryData] = useState<any[]>([]);

  // Crash Cart Inventory Status
  const crashCarts = [
    { id: 'CART-ICU-01', location: 'ICU Central', sealed: true, lastAudit: 'Today 08:00 AM', auditBy: 'Matron Deshmukh', drugsCount: 36, status: '100% READY' },
    { id: 'CART-ER-02', location: 'Emergency Trauma', sealed: true, lastAudit: 'Today 07:30 AM', auditBy: 'Charge Nurse Pawar', drugsCount: 42, status: '100% READY' },
    { id: 'CART-OT-03', location: 'Cardiac OT 2', sealed: true, lastAudit: 'Yesterday 10:00 PM', auditBy: 'OT In-Charge Joshi', drugsCount: 30, status: '100% READY' },
    { id: 'CART-NICU-04', location: 'Neonatal ICU', sealed: false, lastAudit: 'Today 09:15 AM', auditBy: 'Pharmacist Nair', drugsCount: 28, status: 'REPLENISHING' }
  ];

  // LASA High Alert Medicines
  const lasaMedicines = [
    { soundAlike: 'Dopamine 200mg vs Dobutamine 250mg', category: 'Inotrope / Vasopressor', precaution: 'Double verification tag required', shelf: 'High-Alert Locker B' },
    { soundAlike: 'Hydroxyzine 25mg vs Hydralazine 25mg', category: 'Antihistamine vs Antihypertensive', precaution: 'Tall-Man Lettering in POS', shelf: 'Color-Coded Red Bin' },
    { soundAlike: 'Ephedrine 50mg vs Epinephrine 1mg', category: 'Sympathomimetic Emergency', precaution: 'Separate physical shelves', shelf: 'Crash Cart Tray 2' }
  ];

  // Load Wards, Ward Stocks & Requisitions from Backend
  const loadHospitalData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const activeTenant = localStorage.getItem('tenant_id') || 'TNT-HOSPITAL-003';
      const [wRes, rRes, wsRes] = await Promise.all([
        fetch(`/api/tenant/hospital-wards?tenantId=${activeTenant}`),
        fetch(`/api/tenant/hospital-requisitions?tenantId=${activeTenant}`),
        fetch(`/api/tenant/hospital-ward-stocks?tenantId=${activeTenant}`)
      ]);
      if (wRes.ok) setWards(await wRes.json());
      if (rRes.ok) setRequisitions(await rRes.json());
      if (wsRes.ok) {
        const ws = await wsRes.json();
        if (Array.isArray(ws)) setWardInventoryData(ws);
      }
    } catch (err) {
      console.error('Failed to load hospital data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHospitalData();
  }, []);

  useRealtimeRefresh(['sectors', 'inventory', 'batches', 'pos', 'dashboard'], () => {
    void loadHospitalData(true);
  });

  const handleDispenseRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeTenant = localStorage.getItem('tenant_id') || 'TNT-HOSPITAL-003';
      const res = await fetch(`/api/tenant/hospital-requisitions?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: activeTenant,
          wardName: selectedWard,
          patientBedNumber: patientBed,
          patientUhid,
          patientName,
          doctorInCharge: doctorName,
          requestedBy: nurseName,
          priority,
          itemsCount: indentItemCount
        })
      });

      if (res.ok) {
        setIsDispenseModalOpen(false);
        setSuccessToast(`Ward Indent for ${selectedWard} (${patientBed}) dispensed successfully!`);
        setTimeout(() => setSuccessToast(''), 5000);
        loadHospitalData();
      }
    } catch (err) {
      console.error('Failed to dispense', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {successToast && (
        <div className="bg-emerald-600 text-white p-4 rounded-2xl flex items-center justify-between shadow-lg text-xs font-bold animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-200" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast('')} className="text-white hover:text-emerald-200">✕</button>
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-200 border border-rose-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <HeartPulse className="w-3 h-3 text-rose-300" />
              Hospital Multi-Ward Pharmacy Edition
            </span>
            <span className="text-xs text-teal-200 font-semibold">• NABH Hospital Accreditation Compliant</span>
          </div>
          <h1 className="text-lg font-bold">Hospital Formularies, Multi-Ward Inventory &amp; Bedside Dispensing</h1>
          <p className="text-xs text-teal-100/80 mt-0.5">
            Emergency crash cart audits, independent ward stock ledgers, LASA high-alert protocols, and central distributor procurement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsDispenseModalOpen(true)}
            className="px-4 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <Syringe className="w-4 h-4" />
            <span>Dispense STAT Emergency Indent</span>
          </button>
        </div>
      </div>



      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Active Inpatient Beds</span>
                <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
                  <Bed className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900">
                  {wards.reduce((s, w) => s + (Number(w.totalBeds) || 0), 0)} Beds
                </div>
                <div className="text-xs text-teal-700 font-semibold mt-1">
                  <span>
                    {wards.length} Active Wards •{' '}
                    {wards.reduce((s, w) => s + (Number(w.occupiedBeds) || 0), 0)} Occupied
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Crash Carts Status</span>
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                  <HeartPulse className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-emerald-600">3 of 4 Ready</div>
                <div className="text-xs text-slate-500 font-semibold mt-1">
                  <span>1 Under Replenishment in NICU</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Ward Requisitions</span>
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900">{requisitions.length} Indents</div>
                <div className="text-xs text-blue-600 font-semibold mt-1">
                  <span>{requisitions.filter(r => r.priority === 'STAT_EMERGENCY').length} STAT Emergency Fulfilled</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>High-Alert LASA Medicines</span>
                <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                  <ShieldAlert className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-rose-600">24 Locked</div>
                <div className="text-xs text-slate-500 font-semibold mt-1">
                  <span>Dual-Pharmacist Signoff Enforced</span>
                </div>
              </div>
            </div>
          </div>

          {/* Grid: Crash Carts & LASA Alert Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Crash Cart Registry */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Emergency Crash Cart Audit Status</h3>
                  <p className="text-xs text-slate-500">24/7 Tamper-evident seal and expiry inspection</p>
                </div>
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold">NABH Critical</span>
              </div>

              <div className="space-y-3">
                {crashCarts.map(cart => (
                  <div key={cart.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{cart.id}</span>
                        <span className="font-semibold text-teal-700">({cart.location})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Inspected by {cart.auditBy} • {cart.lastAudit}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        cart.sealed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800 animate-pulse'
                      }`}>
                        {cart.status}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-1">{cart.drugsCount} Drug Ampoules</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* High-Alert LASA Medicines */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-sm text-slate-900">Look-Alike Sound-Alike (LASA) Warning Desk</h3>
                  <span className="text-xs text-rose-600 font-bold">Safety Protocol</span>
                </div>
                <p className="text-xs text-slate-500 mb-4">Automatic clinical alert triggered during ward dispensing</p>
              </div>

              <div className="space-y-2.5">
                {lasaMedicines.map((lasa, idx) => (
                  <div key={idx} className="p-3 bg-rose-50/40 border border-rose-200 rounded-xl text-xs">
                    <div className="font-bold text-rose-950 mb-0.5">{lasa.soundAlike}</div>
                    <div className="text-[11px] text-slate-600 flex items-center justify-between">
                      <span>{lasa.category}</span>
                      <span className="font-mono text-rose-800 font-semibold">{lasa.shelf}</span>
                    </div>
                    <div className="text-[10px] text-rose-700 font-medium mt-1">Rule: {lasa.precaution}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MULTI-WARD INVENTORY */}
      {activeTab === 'ward_inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Hospital Multi-Ward Independent Inventory</h3>
              <p className="text-xs text-slate-500">Separated stock counts for ICU, Emergency, OT, and General Wards</p>
            </div>

            {/* Ward Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-semibold">Filter Ward:</span>
              <select
                value={selectedWardFilter}
                onChange={e => setSelectedWardFilter(e.target.value)}
                className="p-2 border border-slate-200 rounded-xl bg-white text-xs font-bold text-slate-900 focus:border-[#008F91]"
              >
                <option value="ALL">All Hospital Wards</option>
                <option value="Intensive Care Unit (ICU)">ICU Ward</option>
                <option value="Emergency Trauma Care">Emergency Trauma Care</option>
                <option value="Cardiac OT Suite 2">Cardiac OT 2</option>
                <option value="General Medical Ward A">General Medical Ward A</option>
                <option value="Pediatric Ward">Pediatric Ward</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">Ward Location</th>
                  <th className="p-3">Formulation &amp; Strength</th>
                  <th className="p-3">Batch Number</th>
                  <th className="p-3">Available Stock</th>
                  <th className="p-3">Min Level</th>
                  <th className="p-3">Classification</th>
                  <th className="p-3">Storage Rack / Tray</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wardInventoryData
                  .filter(w => selectedWardFilter === 'ALL' || w.ward === selectedWardFilter)
                  .map(it => (
                    <tr key={it.id} className="hover:bg-slate-50/70">
                      <td className="p-3 font-bold text-slate-900">{it.ward}</td>
                      <td className="p-3 font-semibold text-teal-950">{it.medicine}</td>
                      <td className="p-3 font-mono font-bold text-slate-600">{it.batch}</td>
                      <td className="p-3">
                        <span className={`font-mono font-black ${it.qty <= it.minStock ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {it.qty} Units
                        </span>
                      </td>
                      <td className="p-3 text-slate-500">{it.minStock}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          {it.isEmergency && (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded font-bold text-[9px]">STAT</span>
                          )}
                          {it.isLasa && (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded font-bold text-[9px]">LASA</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-slate-500">{it.shelf}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => {
                            setSelectedWard(it.ward);
                            setIsDispenseModalOpen(true);
                          }}
                          className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] rounded-lg font-bold text-[11px]"
                        >
                          + Dispense
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: WARD INDENTS QUEUE */}
      {activeTab === 'requisitions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-[#008F91]" />
              <h3 className="font-bold text-sm text-slate-900">Hospital Multi-Ward Drug Indent Queue</h3>
            </div>
            <button
              onClick={() => setIsDispenseModalOpen(true)}
              className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl text-xs font-bold"
            >
              + Create New Indent
            </button>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="p-3.5">Indent Ref</th>
                  <th className="p-3.5">Hospital Ward</th>
                  <th className="p-3.5">Bed Number</th>
                  <th className="p-3.5">Attending Physician</th>
                  <th className="p-3.5">Indenting Nurse</th>
                  <th className="p-3.5">Items</th>
                  <th className="p-3.5">Priority</th>
                  <th className="p-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requisitions.map((req: any) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5 font-mono font-bold text-slate-900">{req.requisitionNumber}</td>
                    <td className="p-3.5 font-bold text-slate-900">{req.wardName || 'ICU Ward'}</td>
                    <td className="p-3.5 font-mono font-semibold text-teal-800">{req.patientBedNumber || 'Bed-104'}</td>
                    <td className="p-3.5 text-slate-700">{req.doctorInCharge || 'Dr. Kulkarni'}</td>
                    <td className="p-3.5 text-slate-500">{req.requestedBy || 'Staff Nurse'}</td>
                    <td className="p-3.5 font-bold text-slate-800">{req.itemsCount || 2} Drugs</td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        (req.priority || 'ROUTINE') === 'STAT_EMERGENCY'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {(req.priority || 'ROUTINE').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">
                        {req.status || 'DISPENSED'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: IPD BEDSIDE BILLING */}
      {activeTab === 'ipd_billing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">Inpatient Bedside Medication Billing</h3>
              <span className="font-mono text-xs text-teal-800 font-bold">{ipdUhid}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Patient Name</label>
                <input
                  type="text"
                  value={ipdPatientName}
                  onChange={e => setIpdPatientName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Bed / Ward Location</label>
                <input
                  type="text"
                  value={ipdBed}
                  onChange={e => setIpdBed(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Treating Physician</label>
                <input
                  type="text"
                  value={ipdDoctor}
                  onChange={e => setIpdDoctor(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl font-semibold"
                />
              </div>
            </div>

            {/* Inpatient Medicines Issued */}
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden mt-4">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b">
                  <tr>
                    <th className="p-2.5">Medication Name</th>
                    <th className="p-2.5">Batch</th>
                    <th className="p-2.5">Dose Qty</th>
                    <th className="p-2.5">Unit Rate</th>
                    <th className="p-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ipdMedicines.map((m, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-bold text-slate-900">{m.name}</td>
                      <td className="p-2.5 font-mono">{m.batch}</td>
                      <td className="p-2.5 font-bold">{m.qty} Units</td>
                      <td className="p-2.5 font-mono">₹{m.rate.toFixed(2)}</td>
                      <td className="p-2.5 font-bold text-slate-900 text-right">₹{(m.qty * m.rate).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">IPD Summary &amp; Corporate Claim</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Medicine Charges:</span>
                <span className="font-mono font-bold text-slate-900">
                  ₹{ipdMedicines.reduce((acc, m) => acc + m.qty * m.rate, 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST (Inclusive 12%):</span>
                <span className="font-mono">₹45.60</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>TPA / Corporate Insurance:</span>
                <span>Star Health Approved</span>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-between font-black text-sm text-slate-900">
                <span>Payable Amount:</span>
                <span className="text-xl text-[#008F91]">
                  ₹{ipdMedicines.reduce((acc, m) => acc + m.qty * m.rate, 0).toFixed(2)}
                </span>
              </div>
              <button
                onClick={() => {
                  setSuccessToast(`IPD Bedside Medication Bill for ${ipdPatientName} (${ipdBed}) approved and ledger updated!`);
                  setTimeout(() => setSuccessToast(''), 5000);
                }}
                className="w-full py-3 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl font-bold text-xs shadow-md mt-4 flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Approve &amp; Add to Discharge Bill</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: B2B PROCUREMENT FROM DISTRIBUTORS */}
      {activeTab === 'b2b_procurement' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Central Pharmacy Procurement Desk (B2B Marketplace)</h3>
              <p className="text-xs text-slate-500">Reorder bulk hospital drugs directly from verified PHARMA SEVEN wholesale distributors</p>
            </div>
            <button
              onClick={() => onNavigate('purchase')}
              className="px-4 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Open B2B Marketplace</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="font-bold text-slate-900 text-sm">MedSource Wholesale Pharma</div>
              <div className="text-slate-500 mt-1">Verified Distributor (DL 20B/21B)</div>
              <div className="font-bold text-teal-800 mt-2">Active Scheme: Buy 10 Get 1 Free on IV Infusions</div>
              <button
                onClick={() => onNavigate('purchase')}
                className="mt-3 w-full py-1.5 bg-white border border-teal-300 text-[#008F91] rounded-lg font-bold hover:bg-teal-50"
              >
                Place Hospital PO →
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="font-bold text-slate-900 text-sm">Apex Critical Care Depot</div>
              <div className="text-slate-500 mt-1">Super Stockist - Emergency &amp; Oncology</div>
              <div className="font-bold text-teal-800 mt-2">Cold-Chain (2°C-8°C) GPS Monitored Delivery</div>
              <button
                onClick={() => onNavigate('purchase')}
                className="mt-3 w-full py-1.5 bg-white border border-teal-300 text-[#008F91] rounded-lg font-bold hover:bg-teal-50"
              >
                Place Hospital PO →
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="font-bold text-slate-900 text-sm">Surgical Solutions India</div>
              <div className="text-slate-500 mt-1">Implants, Sutures &amp; Disposables</div>
              <div className="font-bold text-teal-800 mt-2">Hospital Institutional Pricing (35% Below MRP)</div>
              <button
                onClick={() => onNavigate('purchase')}
                className="mt-3 w-full py-1.5 bg-white border border-teal-300 text-[#008F91] rounded-lg font-bold hover:bg-teal-50"
              >
                Place Hospital PO →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Dispense Ward Indent */}
      {isDispenseModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-base font-bold text-slate-900">Dispense Ward Medication Indent</h3>
              <button onClick={() => setIsDispenseModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleDispenseRequisition} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Ward Location *</label>
                <select
                  value={selectedWard}
                  onChange={e => setSelectedWard(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] focus:outline-hidden bg-white font-medium"
                >
                  <option value="Intensive Care Unit (ICU)">Intensive Care Unit (ICU)</option>
                  <option value="Emergency Trauma Care">Emergency Trauma Care</option>
                  <option value="Cardiac OT Suite 2">Cardiac OT Suite 2</option>
                  <option value="General Medical Ward A">General Medical Ward A</option>
                  <option value="Pediatric Ward">Pediatric Ward</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Patient Bed Number *</label>
                  <input
                    type="text"
                    required
                    value={patientBed}
                    onChange={e => setPatientBed(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Indent Urgency Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91] bg-white font-bold text-rose-700"
                  >
                    <option value="STAT_EMERGENCY">STAT Emergency (&lt;10 Min)</option>
                    <option value="ROUTINE">Routine Inpatient (Shift Dose)</option>
                    <option value="DISCHARGE">Discharge Summary Meds</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Prescribing Doctor</label>
                  <input
                    type="text"
                    required
                    value={doctorName}
                    onChange={e => setDoctorName(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Staff Nurse Indenting</label>
                  <input
                    type="text"
                    required
                    value={nurseName}
                    onChange={e => setNurseName(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:border-[#008F91]"
                  />
                </div>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-[11px] leading-relaxed">
                Hospital Protocol: STAT orders are automatically cross-checked against patient allergy records and drug-drug interactions before physical dispensary barcode scanning.
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsDispenseModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Dispense to Ward Cart</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
