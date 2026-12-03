import React, { useState, useEffect } from 'react';
import { ShieldCheck, Search, CheckCircle2, AlertTriangle, ArrowLeft, QrCode, Lock, Building2 } from 'lucide-react';

export const PublicLicenseVerificationPage: React.FC = () => {
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [verificationResult, setVerificationResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Check URL query params for ?key= or ?licenseKey=
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search || window.location.hash.split('?')[1]);
    const keyFromUrl = urlParams.get('key') || urlParams.get('licenseKey');
    if (keyFromUrl) {
      setLicenseKeyInput(keyFromUrl);
      verifyKey(keyFromUrl);
    }
  }, []);

  const verifyKey = async (keyToVerify: string) => {
    if (!keyToVerify.trim()) return;
    setLoading(true);
    setErrorMessage('');
    setVerificationResult(null);

    try {
      const res = await fetch(`/api/tenant/public/verify-license?key=${encodeURIComponent(keyToVerify.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Verification check failed');
      }
      setVerificationResult(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to communicate with master licensing registry');
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyKey(licenseKeyInput);
  };

  return (
    <div className="min-h-screen bg-[#F5FAFA] flex flex-col font-sans text-slate-800">
      {/* Top Navbar */}
      <header className="bg-[#003F46] text-white py-4 px-6 border-b border-teal-500/20 shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 p-1 flex items-center justify-center border border-teal-400/30">
              <img src="/pharmaseven-icon.png" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-wider text-white">CODESSEVEN</h1>
              <span className="text-[10px] font-bold text-teal-300 uppercase tracking-widest block">
                Public License Verification Registry
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              window.location.hash = '#/login';
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Login</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#008F91] bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            Cryptographic License Verification
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Verify PHARMA SEVEN Software License
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto leading-relaxed">
            Enter the 16-character cryptographic license key printed on the pharmacy establishment certificate to verify validity, authenticity, and platform authority status.
          </p>
        </div>

        {/* Search Box */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
          <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
              <input
                type="text"
                placeholder="e.g. PH7-RETA-8LRH-RBJO"
                value={licenseKeyInput}
                onChange={e => setLicenseKeyInput(e.target.value.toUpperCase())}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-mono tracking-wider focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="py-3 px-6 bg-[#008F91] hover:bg-[#007476] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'Verifying...' : 'Verify License'}</span>
            </button>
          </form>

          {errorMessage && (
            <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Verification Result Card */}
        {verificationResult && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-lg space-y-6 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  verificationResult.isValid ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                }`}>
                  {verificationResult.isValid ? (
                    <ShieldCheck className="w-7 h-7" />
                  ) : (
                    <AlertTriangle className="w-7 h-7" />
                  )}
                </div>
                <div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    verificationResult.isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {verificationResult.status}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 mt-0.5">
                    {verificationResult.message}
                  </h3>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Authority Seal</span>
                <span className="text-[11px] font-mono font-bold text-teal-800">
                  CODESSEVEN_ROOT
                </span>
              </div>
            </div>

            {/* License Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Establishment Name</span>
                  <strong className="text-slate-900 text-sm">{verificationResult.storeName}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Proprietor / Pharmacist</span>
                  <strong className="text-slate-700">{verificationResult.ownerName}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Pharmacy Business Type</span>
                  <strong className="text-teal-800">{verificationResult.businessType}</strong>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Assigned Edition</span>
                  <strong className="text-slate-900">{verificationResult.planName}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Authorized Hardware Terminals</span>
                  <strong className="text-slate-700">{verificationResult.maxDevices} Terminals</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Validity Upto</span>
                  <strong className="text-emerald-700">
                    {verificationResult.expiryDate ? new Date(verificationResult.expiryDate).toLocaleDateString() : 'N/A'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="p-3 bg-teal-50/60 rounded-2xl border border-teal-100 flex items-center justify-between text-xs text-teal-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Verified in real-time against CODESSEVEN Platform Master Registry.</span>
              </div>
              <span className="font-mono text-[10px] text-teal-700">{verificationResult.licenseKey}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
