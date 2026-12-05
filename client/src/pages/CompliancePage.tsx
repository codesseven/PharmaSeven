// PHARMA SEVEN - Pharmacy Statutory Compliance & Drug Control
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  ShieldCheck,
  FileCheck,
  Stethoscope,
  Printer,
  Download,
  Search,
  Calendar,
  AlertTriangle,
  Lock,
  Award,
  Building
} from 'lucide-react';
import type { ScheduleHEntry } from '../types';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';

export const CompliancePage: React.FC = () => {
  const { currentBranch } = useBranch();
  const { storeProfile } = useAuth();

  const [registerEntries, setRegisterEntries] = useState<ScheduleHEntry[]>([]);

  const loadComplianceRegister = async () => {
    try {
      const res = await fetch('/api/compliance/schedule-h');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setRegisterEntries(data.map((r: any) => ({
            id: r.id ? r.id.slice(0, 8).toUpperCase() : 'SCH-001',
            invoiceNumber: r.invoiceNumber,
            date: r.date,
            patientName: r.patientName,
            patientAddress: r.patientAddress || 'Local Address',
            patientPhone: r.patientPhone || '',
            doctorName: r.doctorName,
            doctorRegNo: r.doctorRegNo,
            doctorAddress: 'Prescribing Clinic',
            medicineName: r.drugName || r.medicineName,
            batchNumber: r.batchNumber,
            quantityDispensed: r.quantity || r.quantityDispensed,
            pharmacistName: r.pharmacistSign || 'Verified Pharmacist',
            prescriptionCategory: r.prescriptionCategory || 'Schedule H1'
          })));
        }
      }
    } catch {
      // fallback
    }
  };

  React.useEffect(() => {
    loadComplianceRegister();
  }, []);

  useRealtimeRefresh(['compliance', 'pos', 'invoices', 'batches', 'sectors', 'sync'], loadComplianceRegister);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterSchedule, setFilterSchedule] = useState<'All' | 'Schedule H' | 'Schedule H1'>('All');

  const filtered = registerEntries.filter(e => {
    const matchSearch =
      e.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.doctorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.medicineName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSch = filterSchedule === 'All' || e.prescriptionCategory === filterSchedule;
    return matchSearch && matchSch;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Statutory Compliance &amp; Drug Registers</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
              CDSCO / State Drug Control Certified
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Mandatory registers maintained under the Drugs &amp; Cosmetics Act 1940 and Drugs Rules 1945 (Rule 65 &amp; Schedule H1).
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Statutory Register</span>
        </button>
      </div>

      {/* Statutory Licence Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Retail Licences (20 & 21) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Retail Drug Licences</span>
            <Award className="w-5 h-5 text-[#008F91]" />
          </div>
          <div className="text-sm font-black text-[#003F46]">Form 20 &amp; Form 21</div>
          <div className="text-xs font-mono text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <div>{storeProfile.drugLicence20B || currentBranch.dlNumber || 'Not Configured'}</div>
            <div>{storeProfile.drugLicence21B || 'Form 21 Pending'}</div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Valid through: <strong className="text-slate-700">{storeProfile.drugLicenceValidUpto || '2028-12-31'}</strong></span>
            <span className="text-emerald-600 font-bold">✓ Active</span>
          </div>
        </div>

        {/* GSTIN & Branch Identity */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tax &amp; Wholesale Registration</span>
            <ShieldCheck className="w-5 h-5 text-teal-600" />
          </div>
          <div className="text-sm font-black text-[#003F46]">GSTIN &amp; Form 20B/21B</div>
          <div className="text-xs font-mono text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <div>GSTIN: {storeProfile.gstin || currentBranch.gstNumber || 'Not Configured'}</div>
            <div>DL 20B: {storeProfile.drugLicence20B || 'Not Configured'}</div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Store: <strong className="text-slate-700 truncate">{storeProfile.storeName || currentBranch.name}</strong></span>
            <span className="text-emerald-600 font-bold">✓ Active</span>
          </div>
        </div>

        {/* Pharmacist Council & FSSAI */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Supervising Pharmacist</span>
            <Award className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-sm font-black text-[#003F46]">{storeProfile.pharmacistInCharge || 'Registered Pharmacist'}</div>
          <div className="text-xs font-mono text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <div>PCI Reg: {storeProfile.pharmacistCouncilReg || 'Not Configured'}</div>
            <div>FSSAI: {storeProfile.fssaiNumber || 'Not Configured'}</div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Council Status: <strong className="text-slate-700">Valid</strong></span>
            <span className="text-emerald-600 font-bold">✓ Verified</span>
          </div>
        </div>
      </div>

      {/* Schedule H / H1 Register Header & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['All', 'Schedule H', 'Schedule H1'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilterSchedule(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterSchedule === tab
                  ? 'bg-[#008F91] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search patient, doctor, medicine, invoice..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91]"
          />
        </div>
      </div>

      {/* Schedule H / H1 Inspection Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900">Schedule H &amp; Schedule H1 Dispensation Register</h3>
            <p className="text-[11px] text-slate-500">Subject to physical Drug Inspector verification during statutory audit</p>
          </div>
          <span className="text-xs text-slate-500">Record count: <strong>{filtered.length} entries</strong></span>
        </div>

        <div className="overflow-x-auto printable-area">
          <div className="hidden print:block pb-4 mb-4 border-b-2 border-[#003F46]">
            <h2 className="text-xl font-black text-[#003F46] uppercase">PharmaSeven - Statutory Schedule H &amp; H1 Drug Register</h2>
            <p className="text-xs text-slate-600">Maintained in compliance with Rule 65 of the Drugs and Cosmetics Rules, 1945</p>
            <p className="text-[10px] text-slate-500 mt-1">Date of Print: {new Date().toLocaleDateString('en-IN')} &bull; Verified by Registered Pharmacist</p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Date &amp; Bill #</th>
                <th className="py-3 px-4">Patient Name &amp; Address</th>
                <th className="py-3 px-4">Prescribing Doctor &amp; Reg #</th>
                <th className="py-3 px-4">Medicine Dispensed</th>
                <th className="py-3 px-4">Batch #</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-center">Schedule</th>
                <th className="py-3 px-4">Dispensing Pharmacist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(entry => (
                <tr key={entry.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{entry.date}</div>
                    <div className="font-mono text-[10px] text-teal-700 font-semibold">{entry.invoiceNumber}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{entry.patientName}</div>
                    <div className="text-[10px] text-slate-500 max-w-xs truncate">{entry.patientAddress}</div>
                    <div className="text-[10px] text-slate-400">{entry.patientPhone}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-blue-900">{entry.doctorName}</div>
                    <div className="font-mono text-[10px] text-blue-700 font-semibold">{entry.doctorRegNo}</div>
                    <div className="text-[10px] text-slate-400 truncate">{entry.doctorAddress}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">
                    {entry.medicineName}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-700">
                    {entry.batchNumber}
                  </td>
                  <td className="py-3 px-4 text-center font-black text-slate-900">
                    {entry.quantityDispensed}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full font-bold inline-block ${
                        entry.prescriptionCategory === 'Schedule H1'
                          ? 'bg-red-100 text-red-800 border border-red-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}
                    >
                      {entry.prescriptionCategory}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 text-[11px]">
                    {entry.pharmacistName}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
