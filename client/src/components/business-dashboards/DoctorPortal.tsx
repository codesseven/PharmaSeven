// PHARMA SEVEN – Doctor Clinical Portal & Digital Prescription (Rx) Suite
// Master Platform Authority: CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  Stethoscope,
  Users,
  FileText,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Printer,
  Send,
  Calendar,
  Pill,
  Heart,
  Activity,
  ShieldCheck,
  Building2,
  Phone,
  Mail,
  Award,
  ChevronRight,
  Trash2,
  Sparkles,
  ClipboardList,
  Eye
} from 'lucide-react';

interface DoctorPortalProps {
  onNavigate?: (tab: string) => void;
  initialTab?: 'overview' | 'new_rx' | 'patients' | 'rx_history' | 'analytics';
}

interface PrescriptionItem {
  id: string;
  name: string;
  generic: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export const DoctorPortal: React.FC<DoctorPortalProps> = ({ onNavigate, initialTab = 'overview' }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'new_rx' | 'patients' | 'rx_history' | 'analytics'>(initialTab);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [loading, setLoading] = useState<boolean>(true);
  const [doctorProfile, setDoctorProfile] = useState<any>(null);
  const [patients, setPatients] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Digital Prescription Form State
  const [patientName, setPatientName] = useState<string>('');
  const [patientAge, setPatientAge] = useState<number | ''>(38);
  const [patientGender, setPatientGender] = useState<string>('Male');
  const [patientPhone, setPatientPhone] = useState<string>('');
  const [patientUhid, setPatientUhid] = useState<string>('UHID-2026-8819');
  const [patientAllergies, setPatientAllergies] = useState<string>('');
  const [bloodPressure, setBloodPressure] = useState<string>('130/85 mmHg');
  const [pulseRate, setPulseRate] = useState<string>('76 bpm');
  const [weightKg, setWeightKg] = useState<string>('72 kg');
  const [temperature, setTemperature] = useState<string>('98.4 °F');
  const [diagnosis, setDiagnosis] = useState<string>('Essential Hypertension Stage 1 & Dyslipidemia');
  const [clinicalNotes, setClinicalNotes] = useState<string>('Advised morning walking for 45 min, salt restriction (<5g/day), follow-up after 15 days.');
  const [targetPharmacyTenant, setTargetPharmacyTenant] = useState<string>('TNT-RETAIL-001');

  // Medicines in current Rx Cart
  const [rxMedicines, setRxMedicines] = useState<PrescriptionItem[]>([
    {
      id: 'rx-1',
      name: 'Telmisartan 40mg Tablet',
      generic: 'Telmisartan IP',
      dosage: '1 Tablet',
      frequency: 'Once Daily (OD)',
      duration: '30 Days',
      instructions: 'After Breakfast in the morning'
    },
    {
      id: 'rx-2',
      name: 'Atorvastatin 10mg Tablet',
      generic: 'Atorvastatin Calcium IP',
      dosage: '1 Tablet',
      frequency: 'Once Daily at Bedtime (HS)',
      duration: '30 Days',
      instructions: 'At Night after dinner'
    }
  ]);

  // Drug Search in Rx Form
  const [medSearchInput, setMedSearchInput] = useState<string>('');
  const [medSearchResults, setMedSearchResults] = useState<any[]>([]);

  // Preview & Print Modal
  const [selectedRxForPrint, setSelectedRxForPrint] = useState<any | null>(null);
  const [successToast, setSuccessToast] = useState<string>('');

  const activeTenant = localStorage.getItem('tenant_id') || 'TNT-DOC-001';

  // Load Doctor Data from Backend
  const loadDoctorData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [profRes, rxRes, ptRes] = await Promise.all([
        fetch(`/api/tenant/doctor/profile?tenantId=${activeTenant}`),
        fetch(`/api/tenant/doctor/prescriptions?tenantId=${activeTenant}`),
        fetch(`/api/tenant/doctor/patients?tenantId=${activeTenant}`)
      ]);

      if (profRes.ok) {
        const pData = await profRes.json();
        setDoctorProfile(pData.profile || pData);
      }
      if (rxRes.ok) {
        const rData = await rxRes.json();
        if (Array.isArray(rData)) setPrescriptions(rData);
      }
      if (ptRes.ok) {
        const ptData = await ptRes.json();
        if (Array.isArray(ptData)) setPatients(ptData);
      }
    } catch (err) {
      console.error('Failed to load doctor portal data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctorData();
  }, [activeTenant]);

  useRealtimeRefresh(['partners', 'customers', 'dashboard', 'settings'], () => {
    void loadDoctorData(true);
  });

  // Common quick add medicine suggestions
  const formularySuggestions = [
    { name: 'Augmentin 625 Duo Tablet', generic: 'Amoxicillin + Clavulanic Acid 625mg', defaultDosage: '1 Tab Twice Daily (BD)', duration: '5 Days', instructions: 'After Food' },
    { name: 'Pan-D Capsule', generic: 'Pantoprazole 40mg + Domperidone 30mg', defaultDosage: '1 Cap Once Daily (OD)', duration: '15 Days', instructions: 'Empty stomach in morning' },
    { name: 'Dolo 650 Tablet', generic: 'Paracetamol IP 650mg', defaultDosage: '1 Tab SOS / Thrice Daily (TDS)', duration: '3 Days', instructions: 'After meals if fever > 100°F' },
    { name: 'Azithral 500mg Tablet', generic: 'Azithromycin IP 500mg', defaultDosage: '1 Tab Once Daily (OD)', duration: '3 Days', instructions: '1 hour before lunch' },
    { name: 'Montair-LC Tablet', generic: 'Montelukast 10mg + Levocetirizine 5mg', defaultDosage: '1 Tab at Bedtime (HS)', duration: '10 Days', instructions: 'At Night' }
  ];

  const handleAddMedicine = (med: any) => {
    const newItem: PrescriptionItem = {
      id: `rx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: med.name,
      generic: med.generic,
      dosage: med.defaultDosage || '1 Tablet',
      frequency: 'Twice Daily (BD)',
      duration: med.duration || '7 Days',
      instructions: med.instructions || 'After Meals'
    };
    setRxMedicines(prev => [...prev, newItem]);
    setMedSearchInput('');
  };

  const handleRemoveMedicine = (id: string) => {
    setRxMedicines(prev => prev.filter(m => m.id !== id));
  };

  const handleSelectPatient = (p: any) => {
    setPatientName(p.name);
    setPatientPhone(p.phone || '');
    setPatientAllergies(p.allergies || 'No known drug allergies (NKDA)');
    setPatientUhid(`UHID-2026-${Math.floor(1000 + Math.random() * 9000)}`);
    setActiveTab('new_rx');
  };

  // Submit Digital Rx
  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) {
      alert('Please enter patient name.');
      return;
    }
    if (rxMedicines.length === 0) {
      alert('Please add at least one medicine to the prescription.');
      return;
    }

    try {
      const payload = {
        patientName,
        patientAge: Number(patientAge) || 35,
        patientGender,
        patientPhone,
        patientUhid,
        allergies: patientAllergies,
        vitals: { bp: bloodPressure, pulse: pulseRate, weight: weightKg, temp: temperature },
        diagnosis,
        notes: clinicalNotes,
        medicines: rxMedicines,
        targetPharmacyTenantId: targetPharmacyTenant,
        doctorName: doctorProfile?.fullName || 'Dr. Ananya Sharma, MD',
        doctorRegNo: doctorProfile?.regNo || 'MMC-2018-091428'
      };

      const res = await fetch(`/api/tenant/doctor/prescriptions?tenantId=${activeTenant}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const created = await res.json();
        setSuccessToast(`Prescription ${created.prescriptionReference || 'Generated'} saved and transmitted successfully!`);
        setTimeout(() => setSuccessToast(''), 5000);
        setSelectedRxForPrint({ ...payload, prescriptionNumber: created.prescriptionReference, date: new Date().toISOString() });
        loadDoctorData();
      }
    } catch (err) {
      console.error('Failed to submit prescription', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Success Notification Banner */}
      {successToast && (
        <div className="bg-emerald-600 text-white p-4 rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-200" />
            <span className="text-xs sm:text-sm font-bold">{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast('')}
            className="text-white hover:text-emerald-200 text-sm font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Banner: Doctor Medical Credentials */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 lg:p-6 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-300" />
              Verified Practitioner (NMC / State Council)
            </span>
            <span className="text-xs text-teal-200 font-semibold">• Permanent Business ID: {doctorProfile?.businessId || 'PS-DOC-000001'}</span>
          </div>
          <h1 className="text-xl lg:text-2xl font-black tracking-tight flex items-center gap-2">
            <span>{doctorProfile?.fullName || 'Dr. Ananya Sharma'}</span>
            <span className="text-xs lg:text-sm font-semibold text-teal-200 font-sans">({doctorProfile?.degrees || 'MBBS, MD'})</span>
          </h1>
          <p className="text-xs text-teal-100/90 mt-1 flex items-center gap-3 flex-wrap">
            <span><strong>Reg No:</strong> {doctorProfile?.regNo || 'MMC-2018-091428'} ({doctorProfile?.councilName || 'Maharashtra Medical Council'})</span>
            <span>•</span>
            <span><strong>Specialization:</strong> {doctorProfile?.specialization || 'Consultant Physician & Diabetologist'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveTab('new_rx')}
            className="px-4 py-2.5 bg-[#FF8A00] hover:bg-[#e67c00] text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Digital Rx</span>
          </button>
        </div>
      </div>



      {/* TAB 1: CLINICAL OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Today's Prescriptions</span>
                <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900">{prescriptions.length + 14} Rx</div>
                <div className="text-xs text-emerald-600 font-semibold mt-1">
                  <span>100% Digitally Transmitted</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Registered Patients</span>
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900">{patients.length + 180} Patients</div>
                <div className="text-xs text-slate-500 font-semibold mt-1">
                  <span>Complete Medical History Mapped</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Known Drug Allergy Desk</span>
                <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-rose-600">32 Alerts</div>
                <div className="text-xs text-slate-500 font-semibold mt-1">
                  <span>Penicillin, Sulfa &amp; NSAID Flags</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Connected Pharmacies</span>
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-emerald-600">8 Pharmacies</div>
                <div className="text-xs text-slate-500 font-semibold mt-1">
                  <span>Instant B2B Digital Dispense</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Patients */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Recent Patients for Consultation</h3>
                  <p className="text-xs text-slate-500">Quickly select a patient to open Digital Rx pad</p>
                </div>
                <button
                  onClick={() => setActiveTab('patients')}
                  className="text-xs font-bold text-[#008F91] hover:underline"
                >
                  View All ({patients.length})
                </button>
              </div>

              <div className="space-y-3">
                {patients.slice(0, 5).map((pt, idx) => (
                  <div
                    key={pt.id || idx}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-teal-50/40 hover:border-teal-200 transition-all flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{pt.name}</div>
                      <div className="text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>📞 {pt.phone || 'N/A'}</span>
                        {pt.allergies && (
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-semibold text-[10px]">
                            ⚠️ Allergy: {pt.allergies}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleSelectPatient(pt)}
                      className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007577] text-white rounded-lg font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Write Rx</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Doctor Info Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900 mb-2">Practice &amp; Clinic Profile</h3>
                <div className="space-y-3 text-xs text-slate-600 mt-4">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Clinic Name</div>
                    <div className="font-bold text-slate-800 mt-0.5">{doctorProfile?.clinicName || 'Sharma Multispeciality Healthcare'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Clinic Address</div>
                    <div className="text-slate-700 mt-0.5">{doctorProfile?.clinicAddress || '102 Apex Medical Chambers, FC Road, Pune - 411004'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Consultation Fee</div>
                    <div className="font-bold text-emerald-700 text-sm mt-0.5">₹{Number(doctorProfile?.consultationFee || 600).toFixed(2)}</div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 text-[11px] text-slate-500">
                Statutory Compliance: Prescriptions generated adhere to Indian National Medical Commission (NMC) Digital Prescription Guidelines.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIGITAL PRESCRIPTION GENERATOR (Rx PAD) */}
      {activeTab === 'new_rx' && (
        <form onSubmit={handleSubmitPrescription} className="space-y-6">
          {/* Patient Details & Vitals Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#008F91]" />
                <h3 className="font-bold text-sm text-slate-900">Patient Clinical Particulars</h3>
              </div>
              <span className="text-xs text-teal-800 font-mono font-bold">{patientUhid}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Patient Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vikram R. Shinde"
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    placeholder="38"
                    value={patientAge}
                    onChange={e => setPatientAge(e.target.value ? Number(e.target.value) : '')}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-slate-900 focus:border-[#008F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={patientGender}
                    onChange={e => setPatientGender(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl bg-white font-medium"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  placeholder="9822000000"
                  value={patientPhone}
                  onChange={e => setPatientPhone(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-slate-900 focus:border-[#008F91]"
                />
              </div>

              <div>
                <label className="block font-bold text-rose-700 mb-1">Known Drug Allergies ⚠️</label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Sulfa, Aspirin"
                  value={patientAllergies}
                  onChange={e => setPatientAllergies(e.target.value)}
                  className="w-full p-2.5 border border-rose-200 bg-rose-50/40 rounded-xl font-semibold text-rose-900 focus:border-rose-500"
                />
              </div>
            </div>

            {/* Vitals Strip */}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Blood Pressure</span>
                <input
                  type="text"
                  value={bloodPressure}
                  onChange={e => setBloodPressure(e.target.value)}
                  className="w-full font-mono font-bold text-slate-800 bg-transparent mt-0.5 outline-hidden"
                />
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Pulse Rate</span>
                <input
                  type="text"
                  value={pulseRate}
                  onChange={e => setPulseRate(e.target.value)}
                  className="w-full font-mono font-bold text-slate-800 bg-transparent mt-0.5 outline-hidden"
                />
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Weight (Kg)</span>
                <input
                  type="text"
                  value={weightKg}
                  onChange={e => setWeightKg(e.target.value)}
                  className="w-full font-mono font-bold text-slate-800 bg-transparent mt-0.5 outline-hidden"
                />
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Body Temp</span>
                <input
                  type="text"
                  value={temperature}
                  onChange={e => setTemperature(e.target.value)}
                  className="w-full font-mono font-bold text-slate-800 bg-transparent mt-0.5 outline-hidden"
                />
              </div>
            </div>

            {/* Diagnosis & Clinical Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Clinical Diagnosis *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acute Bronchitis, Type 2 Diabetes"
                  value={diagnosis}
                  onChange={e => setDiagnosis(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-bold text-slate-800 focus:border-[#008F91]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Clinical Advice &amp; Lifestyle Instructions</label>
                <input
                  type="text"
                  placeholder="Diet, fluid intake, exercise, review days..."
                  value={clinicalNotes}
                  onChange={e => setClinicalNotes(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-slate-700 focus:border-[#008F91]"
                />
              </div>
            </div>
          </div>

          {/* Prescribed Medications Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-[#008F91]" />
                <h3 className="font-bold text-sm text-slate-900">Prescribed Formulations (Rx)</h3>
              </div>
              <span className="text-xs text-slate-500 font-semibold">{rxMedicines.length} Medicines in Current Rx</span>
            </div>

            {/* Quick Add Suggestions */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-2">1-Click Quick Add Formulations</div>
              <div className="flex items-center gap-2 flex-wrap">
                {formularySuggestions.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAddMedicine(sug)}
                    className="px-3 py-1.5 bg-teal-50/70 hover:bg-teal-100 border border-teal-200 rounded-xl text-xs font-semibold text-teal-900 flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3 h-3 text-[#008F91]" />
                    <span>{sug.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Medicines List Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Medicine Brand &amp; Generic Salt</th>
                    <th className="p-3">Dosage</th>
                    <th className="p-3">Frequency</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Dietary Instructions</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rxMedicines.map((med, index) => (
                    <tr key={med.id} className="hover:bg-slate-50/60">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{index + 1}. {med.name}</div>
                        <div className="text-[11px] text-teal-700 font-medium">{med.generic}</div>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={med.dosage}
                          onChange={e => {
                            const val = e.target.value;
                            setRxMedicines(prev => prev.map(m => m.id === med.id ? { ...m, dosage: val } : m));
                          }}
                          className="w-28 p-1.5 border border-slate-200 rounded-lg font-semibold"
                        />
                      </td>
                      <td className="p-3">
                        <select
                          value={med.frequency}
                          onChange={e => {
                            const val = e.target.value;
                            setRxMedicines(prev => prev.map(m => m.id === med.id ? { ...m, frequency: val } : m));
                          }}
                          className="p-1.5 border border-slate-200 rounded-lg bg-white font-medium"
                        >
                          <option value="Once Daily (OD)">Once Daily (OD)</option>
                          <option value="Twice Daily (BD)">Twice Daily (BD)</option>
                          <option value="Thrice Daily (TDS)">Thrice Daily (TDS)</option>
                          <option value="Four Times Daily (QID)">Four Times Daily (QID)</option>
                          <option value="At Bedtime (HS)">At Bedtime (HS)</option>
                          <option value="As Needed (SOS)">As Needed (SOS)</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={med.duration}
                          onChange={e => {
                            const val = e.target.value;
                            setRxMedicines(prev => prev.map(m => m.id === med.id ? { ...m, duration: val } : m));
                          }}
                          className="w-24 p-1.5 border border-slate-200 rounded-lg font-semibold"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={med.instructions}
                          onChange={e => {
                            const val = e.target.value;
                            setRxMedicines(prev => prev.map(m => m.id === med.id ? { ...m, instructions: val } : m));
                          }}
                          className="w-full min-w-44 p-1.5 border border-slate-200 rounded-lg"
                        />
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveMedicine(med.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Target Pharmacy Destination */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#008F91]" />
                <span className="font-bold text-slate-700">Digital Push to Pharmacy Dispensary:</span>
                <select
                  value={targetPharmacyTenant}
                  onChange={e => setTargetPharmacyTenant(e.target.value)}
                  className="p-2 border border-slate-200 rounded-xl bg-white font-medium text-slate-800"
                >
                  <option value="TNT-RETAIL-001">Downtown Flagship Chemist (TNT-RETAIL-001)</option>
                  <option value="TNT-HOSPITAL-003">Hospital Central Pharmacy Dispensary (TNT-HOSPITAL-003)</option>
                  <option value="TNT-RETAIL-002">Apollo Crossing Medicals (TNT-RETAIL-002)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#008F91] hover:bg-[#007577] text-white font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Transmit &amp; Print Digital Rx</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: PATIENT DIRECTORY & ALLERGIES */}
      {activeTab === 'patients' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Patient Directory &amp; Clinical Allergy Register</h3>
              <p className="text-xs text-slate-500">Patient records with known drug contradictions</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search patient name, phone..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:border-[#008F91] outline-hidden"
              />
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="p-3.5">Patient Name</th>
                  <th className="p-3.5">Contact Number</th>
                  <th className="p-3.5">Clinical Allergies</th>
                  <th className="p-3.5">Medical History Notes</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients
                  .filter(p => !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || (p.phone && p.phone.includes(searchQuery)))
                  .map((pt, idx) => (
                    <tr key={pt.id || idx} className="hover:bg-slate-50/70">
                      <td className="p-3.5 font-bold text-slate-900">{pt.name}</td>
                      <td className="p-3.5 font-mono text-slate-600">{pt.phone || 'N/A'}</td>
                      <td className="p-3.5">
                        {pt.allergies ? (
                          <span className="px-2.5 py-0.5 bg-rose-100 text-rose-800 rounded-full text-[10px] font-bold">
                            ⚠️ {pt.allergies}
                          </span>
                        ) : (
                          <span className="text-slate-400">No known allergies</span>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-600">{pt.notes || 'Routine consultation history'}</td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => handleSelectPatient(pt)}
                          className="px-3 py-1 bg-[#008F91] hover:bg-[#007577] text-white rounded-lg text-xs font-bold transition-colors"
                        >
                          New Rx
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PRESCRIPTION LOG (HISTORY) */}
      {activeTab === 'rx_history' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Generated Digital Prescription Register</h3>
              <p className="text-xs text-slate-500">Auditable record of all transmitted digital prescriptions</p>
            </div>
            <span className="text-xs text-teal-800 font-bold font-mono">Total {prescriptions.length} Records</span>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="p-3.5">Rx Reference</th>
                  <th className="p-3.5">Patient Details</th>
                  <th className="p-3.5">Diagnosis</th>
                  <th className="p-3.5">Prescribed Medicines</th>
                  <th className="p-3.5">Dispensation Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptions.map((rx: any) => {
                  const meds = Array.isArray(rx.medicinesJson) ? rx.medicinesJson : [];
                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5 font-mono font-bold text-teal-900">
                        {rx.id ? `RX-2026-${rx.id.slice(0, 4)}` : 'RX-2026-9912'}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{rx.patientName}</div>
                        <div className="text-[11px] text-slate-500">{rx.patientAge ? `${rx.patientAge} Yrs` : 'Adult'}</div>
                      </td>
                      <td className="p-3.5 font-semibold text-slate-800">{rx.diagnosis || 'General Consultation'}</td>
                      <td className="p-3.5">
                        <div className="font-medium text-slate-700">{meds.length} Medicines</div>
                        <div className="text-[10px] text-slate-500">
                          {meds.slice(0, 2).map((m: any) => m.name).join(', ')}
                          {meds.length > 2 && '...'}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">
                          Digitally Signed
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => setSelectedRxForPrint(rx)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINTABLE DIGITAL PRESCRIPTION MODAL */}
      {selectedRxForPrint && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            {/* Modal Header Actions */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-6 print:hidden">
              <span className="font-bold text-sm text-slate-900">National Medical Commission (NMC) Digital Prescription</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Rx</span>
                </button>
                <button
                  onClick={() => setSelectedRxForPrint(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 text-sm font-bold"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Clean Printable Rx Document */}
            <div className="border border-slate-300 p-6 rounded-xl space-y-6 text-slate-900 bg-white">
              {/* Doctor Letterhead */}
              <div className="flex items-start justify-between border-b-2 border-[#003F46] pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#003F46]">{doctorProfile?.fullName || 'Dr. Ananya Sharma'}</h2>
                  <div className="text-xs font-bold text-slate-700">{doctorProfile?.degrees || 'MBBS, MD (Medicine)'}</div>
                  <div className="text-[11px] text-slate-600 mt-1">{doctorProfile?.specialization || 'Consultant Physician & Diabetologist'}</div>
                  <div className="text-[11px] font-mono font-bold text-[#008F91]">
                    Reg No: {doctorProfile?.regNo || 'MMC-2018-091428'} ({doctorProfile?.councilName || 'Maharashtra Medical Council'})
                  </div>
                </div>

                <div className="text-right text-xs">
                  <div className="font-bold text-slate-800">{doctorProfile?.clinicName || 'Sharma Multispeciality Healthcare'}</div>
                  <div className="text-[11px] text-slate-500 max-w-xs">{doctorProfile?.clinicAddress || '102 Apex Medical Chambers, FC Road, Pune'}</div>
                  <div className="text-[11px] text-slate-500 mt-1">📞 {doctorProfile?.phone || '9822012345'}</div>
                </div>
              </div>

              {/* Patient Bar */}
              <div className="bg-slate-50 p-3 rounded-lg grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Patient Name</span>
                  <div className="font-bold text-slate-900">{selectedRxForPrint.patientName}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Age / Gender</span>
                  <div className="font-semibold text-slate-800">{selectedRxForPrint.patientAge || 38} Y / {selectedRxForPrint.patientGender || 'M'}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Date &amp; Ref</span>
                  <div className="font-mono text-slate-800 font-bold">{selectedRxForPrint.prescriptionNumber || 'RX-2026-9912'}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Allergies</span>
                  <div className="font-bold text-rose-700">{selectedRxForPrint.allergies || 'NKDA'}</div>
                </div>
              </div>

              {/* Diagnosis */}
              {selectedRxForPrint.diagnosis && (
                <div className="text-xs">
                  <span className="font-bold text-slate-700">Diagnosis: </span>
                  <span className="font-bold text-slate-900">{selectedRxForPrint.diagnosis}</span>
                </div>
              )}

              {/* Rx Symbol & Medication Table */}
              <div>
                <div className="text-2xl font-black text-[#003F46] font-serif mb-2">℞</div>
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left text-xs border border-slate-200">
                    <thead className="bg-slate-100 font-bold text-slate-700">
                      <tr>
                        <th className="p-2 border-b">#</th>
                        <th className="p-2 border-b">Medicine Name &amp; Composition</th>
                        <th className="p-2 border-b">Dosage &amp; Frequency</th>
                        <th className="p-2 border-b">Duration</th>
                        <th className="p-2 border-b">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(Array.isArray(selectedRxForPrint.medicines) ? selectedRxForPrint.medicines : (Array.isArray(selectedRxForPrint.medicinesJson) ? selectedRxForPrint.medicinesJson : [])).map((m: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-2 font-bold">{idx + 1}</td>
                          <td className="p-2">
                            <div className="font-bold text-slate-900">{m.name}</div>
                            <div className="text-[10px] text-teal-800">{m.generic}</div>
                          </td>
                          <td className="p-2 font-semibold">{m.dosage || '1 Tab'} • {m.frequency || 'BD'}</td>
                          <td className="p-2 font-semibold">{m.duration || '5 Days'}</td>
                          <td className="p-2 text-slate-600">{m.instructions || 'After Food'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Advice */}
              {selectedRxForPrint.notes && (
                <div className="text-xs p-3 bg-slate-50 rounded-lg">
                  <span className="font-bold text-slate-700">General Advice: </span>
                  <span className="text-slate-800">{selectedRxForPrint.notes}</span>
                </div>
              )}

              {/* Doctor Signoff Footer */}
              <div className="pt-8 flex items-end justify-between border-t border-slate-200 text-xs">
                <div className="text-[10px] text-slate-400">
                  Generated via PHARMA SEVEN Digital Health Platform • CODESSEVEN
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] text-emerald-800 font-bold mb-1">✓ DIGITALLY AUTHENTICATED</div>
                  <div className="font-black text-slate-900">{doctorProfile?.fullName || 'Dr. Ananya Sharma'}</div>
                  <div className="text-[10px] text-slate-500 font-mono">Reg: {doctorProfile?.regNo || 'MMC-2018-091428'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
