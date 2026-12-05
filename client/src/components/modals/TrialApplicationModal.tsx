import React, { useState } from 'react';
import { Sparkles, Building2, User, Mail, Phone, MapPin, FileText, CheckCircle2, X, Search, ShieldCheck, ArrowRight } from 'lucide-react';

interface TrialApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (appNumber: string) => void;
}

export const TrialApplicationModal: React.FC<TrialApplicationModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'apply' | 'status'>('apply');

  // Form State
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('RETAIL_PHARMACY');
  const [city, setCity] = useState('Pune');
  const [state, setState] = useState('Maharashtra');
  const [pincode, setPincode] = useState('411001');
  const [drugLicenseNo, setDrugLicenseNo] = useState('');
  const [gstin, setGstin] = useState('');
  const [requestedDays, setRequestedDays] = useState<number>(14);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedData, setSubmittedData] = useState<any | null>(null);

  // Status Search State
  const [statusQuery, setStatusQuery] = useState('');
  const [searchedApp, setSearchedApp] = useState<any | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/tenant/trial-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName,
          ownerName,
          email,
          phone,
          businessType,
          city,
          state,
          pincode,
          drugLicenseNo,
          gstin,
          requestedDays,
          isPaidTrial: false,
          trialFee: 0
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit trial application');
      }

      setSubmittedData(data);
      if (onSuccess) onSuccess(data.applicationNumber);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred during submission');
    } finally {
      setLoading(false);
    }
  };

  const handleTrackStatus = async () => {
    if (!statusQuery.trim()) return;
    setSearchError('');
    setSearchedApp(null);
    setSearchLoading(true);

    try {
      const res = await fetch(`/api/tenant/trial-application/status?applicationNumber=${encodeURIComponent(statusQuery.trim())}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Application not found');
      }
      setSearchedApp(data.application);
    } catch (err: any) {
      setSearchError(err.message || 'Could not find trial application');
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-teal-100 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-[#003F46] via-[#008F91] to-[#00515A] p-6 text-white shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/20 flex items-center justify-center text-teal-200">
                <Sparkles className="w-5 h-5 text-teal-300" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-teal-200 bg-white/10 px-2 py-0.5 rounded-full">
                  CODESSEVEN Onboarding Desk
                </span>
                <h2 className="text-xl font-black text-white mt-0.5">
                  PHARMA SEVEN Client Trial Application
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-2 mt-4">
            <button
              onClick={() => setActiveTab('apply')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-white text-teal-900 shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              + Apply for Trial
            </button>
            <button
              onClick={() => setActiveTab('status')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'status'
                  ? 'bg-white text-teal-900 shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              🔍 Track Application Status
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'apply' && !submittedData && (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-medium">
                  {errorMsg}
                </div>
              )}

              {/* 100% Free Software Trial Guarantee */}
              <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/90 rounded-2xl flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-emerald-950 text-xs">100% Free Software Trial</div>
                    <div className="text-[11px] text-emerald-700">Full access to billing, inventory &amp; reporting. No upfront payment required.</div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-200 text-emerald-900 shrink-0 font-mono">
                  ₹0 Free
                </span>
              </div>

              {/* Business & Owner Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Store / Enterprise Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sanjeevani Medical Chemist"
                      value={storeName}
                      onChange={e => setStoreName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Owner / Pharmacist Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dr. Ramesh Kulkarni, B.Pharm"
                      value={ownerName}
                      onChange={e => setOwnerName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Official Email (Login ID) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      placeholder="e.g. owner@sanjeevani.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Mobile Number (WhatsApp) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="+91 98220 00000"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Business Sector & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pharmacy / Business Type</label>
                  <select
                    value={businessType}
                    onChange={e => setBusinessType(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="RETAIL_PHARMACY">Retail Chemist &amp; Druggist (Single/Multi-POS)</option>
                    <option value="WHOLESALE_DISTRIBUTOR">Wholesale Pharma Distributor (B2B Hub)</option>
                    <option value="HOSPITAL_PHARMACY">Hospital Pharmacy (IPD / OPD Dispensary)</option>
                    <option value="SUPER_STOCKIST">Super Stockist &amp; C&amp;F Agency</option>
                    <option value="MANUFACTURING">Pharma Manufacturing Plant</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Requested Trial Duration</label>
                  <select
                    value={requestedDays}
                    onChange={e => setRequestedDays(Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value={7}>7 Days (Default Evaluation)</option>
                    <option value={14}>14 Days (Extended Setup)</option>
                    <option value={30}>30 Days (Comprehensive Audit)</option>
                    <option value={45}>45 Days (Multi-Counter Enterprise)</option>
                  </select>
                </div>
              </div>

              {/* Location & Statutory DL */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    value={state}
                    onChange={e => setState(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={e => setPincode(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Drug License 20B/21B <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MH-MZ4-20B-98765"
                    value={drugLicenseNo}
                    onChange={e => setDrugLicenseNo(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    GSTIN <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 27AABCS9988P1Z5"
                    value={gstin}
                    onChange={e => setGstin(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-[#008F91] hover:bg-[#007476] text-white font-extrabold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{loading ? 'Submitting Application...' : 'Submit Trial Application'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Success Submission Screen */}
          {submittedData && (
            <div className="p-6 bg-teal-50/50 rounded-2xl border border-teal-200 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-widest text-[#008F91]">
                  Application Successfully Registered
                </span>
                <h3 className="text-xl font-black text-slate-900">
                  Application Number: <span className="text-[#008F91]">{submittedData.applicationNumber}</span>
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Your application has been delivered to CODESSEVEN platform administrators. Once verified, your cryptographic license and credentials will be activated.
                </p>
              </div>

              <div className="p-3 bg-white rounded-xl border border-teal-100 text-xs text-slate-700 flex items-center justify-between max-w-sm mx-auto">
                <span>Current Status:</span>
                <span className="font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  PENDING_APPROVAL
                </span>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => {
                    setSubmittedData(null);
                    onClose();
                  }}
                  className="px-6 py-2.5 bg-[#008F91] text-white font-bold rounded-xl text-xs hover:bg-[#007476] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Track Status Tab */}
          {activeTab === 'status' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Enter Application No (e.g. APP-2026-1723) or Email"
                    value={statusQuery}
                    onChange={e => setStatusQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden text-xs"
                  />
                </div>
                <button
                  onClick={handleTrackStatus}
                  disabled={searchLoading}
                  className="px-5 py-2.5 bg-[#008F91] hover:bg-[#007476] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shrink-0"
                >
                  {searchLoading ? 'Searching...' : 'Track'}
                </button>
              </div>

              {searchError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium">
                  {searchError}
                </div>
              )}

              {searchedApp && (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div>
                      <span className="font-extrabold text-slate-900 text-sm">{searchedApp.storeName}</span>
                      <div className="text-[11px] text-slate-500">Owner: {searchedApp.ownerName} ({searchedApp.email})</div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      searchedApp.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                      searchedApp.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' :
                      searchedApp.status === 'ON_HOLD' ? 'bg-amber-100 text-amber-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {searchedApp.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
                    <div><strong>App Number:</strong> {searchedApp.applicationNumber}</div>
                    <div><strong>Duration:</strong> {searchedApp.requestedDays} Days</div>
                    <div><strong>Trial Type:</strong> {searchedApp.isPaidTrial ? 'Paid Trial' : 'Free Trial'}</div>
                    <div><strong>Submitted:</strong> {new Date(searchedApp.createdAt).toLocaleDateString()}</div>
                  </div>

                  {searchedApp.adminNotes && (
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200 text-[11px]">
                      <strong>Administrative Notes:</strong> {searchedApp.adminNotes}
                    </div>
                  )}

                  {searchedApp.status === 'APPROVED' && searchedApp.tenantCode && (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 flex items-center justify-between">
                      <div>
                        <strong>Approved Tenant ID:</strong> {searchedApp.tenantCode}
                      </div>
                      <button
                        onClick={() => {
                          window.location.hash = '#/login';
                          onClose();
                        }}
                        className="px-3 py-1 bg-[#008F91] text-white rounded-lg text-xs font-bold hover:bg-[#007476]"
                      >
                        Login to Store
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
