// PHARMA SEVEN – Premium Floating Split-Screen Enterprise Healthcare ERP Login
// Developed by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Clean background with ZERO duplicate text behind features.

import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Smartphone,
  AlertCircle,
  Loader2,
  X,
  Receipt,
  Boxes,
  ShoppingCart,
  BarChart2,
  BellRing
} from 'lucide-react';
import { TrialApplicationModal } from '../components/modals/TrialApplicationModal';
import { DesktopRestartUpdateButton } from '../components/desktop/DesktopRestartUpdateButton';
import { useAuth } from '../context/AuthContext';
import { useLicense } from '../context/LicenseContext';

export const AuthLoginPage: React.FC = () => {
  const { login } = useAuth();
  const { refreshLicense } = useLicense();

  // Mode: Primary Login vs New Pharmacy Registration
  const [mode, setMode] = useState<'login' | 'register'>(() => {
    return window.location.hash.includes('register') ? 'register' : 'login';
  });

  React.useEffect(() => {
    const handleHash = () => {
      if (window.location.hash.includes('register')) {
        setMode('register');
      } else {
        setMode('login');
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Form States
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isTrialAppModalOpen, setIsTrialAppModalOpen] = useState(false);

  // Forgot Password Dialog
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStatus, setForgotStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [forgotFeedback, setForgotFeedback] = useState('');

  // Pharmacy Self-Registration States
  const [regPharmacyName, setRegPharmacyName] = useState('');
  const [regBusinessType, setRegBusinessType] = useState<
    'RETAIL_PHARMACY' | 'WHOLESALE_DISTRIBUTOR' | 'HOSPITAL_PHARMACY' | 'SUPER_STOCKIST' | 'MANUFACTURING' | 'SURGICAL_STORE'
  >('RETAIL_PHARMACY');
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Pune');
  const [regState, setRegState] = useState('Maharashtra');
  const [regPincode, setRegPincode] = useState('411001');
  const [regDl20B, setRegDl20B] = useState('');
  const [regDl21B, setRegDl21B] = useState('');
  const [regGstin, setRegGstin] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSessionId, setRegSessionId] = useState<string | null>(null);
  const [regOtp, setRegOtp] = useState(['', '', '', '', '', '']);
  const [regStep, setRegStep] = useState<'form' | 'verify'>('form');
  const [regLoading, setRegLoading] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState<string | null>(null);

  // Handle Primary Login Submission
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedId = identifier.trim();
    if (!trimmedId) {
      setErrorMsg('Please enter your registered email, mobile number or username.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your account password.');
      return;
    }

    // Direct Super Admin accounts to the restricted Administrative Authority URL
    if (trimmedId.toLowerCase().includes('codesseven') || trimmedId.toLowerCase() === 'admin@codesseven.com') {
      setErrorMsg('This portal is reserved for Client Medical Stores only. Super Admin must login via the dedicated URL (/#/super-admin).');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const result = await login(trimmedId, password, rememberMe);
      if (!result.success) {
        const msg = result.message || 'Invalid credentials. Please verify your email/phone and password.';
        if (
          trimmedId.toLowerCase() === 'wholesale@pharmaseven.com' &&
          /no registered account found/i.test(msg)
        ) {
          setErrorMsg(
            'Wholesale demo account (wholesale@pharmaseven.com) is not seeded on this remote server yet. Use Retail Chemist (admin@apexcare.com / Pharma@2026) or Create New Store.'
          );
        } else {
          setErrorMsg(msg);
        }
        setIsLoading(false);
      } else {
        setIsSuccess(true);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error. Please check your network connection.');
      setIsLoading(false);
    }
  };

  // Handle Forgot Password Request
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = forgotIdentifier.trim();
    if (!target) return;

    setForgotStatus('loading');
    setForgotFeedback('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: target })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStatus('success');
        setForgotFeedback(data.message || 'Password reset link has been dispatched to your registered contact.');
      } else {
        setForgotStatus('error');
        setForgotFeedback(data.message || 'No account matching this identifier was found.');
      }
    } catch {
      setForgotStatus('error');
      setForgotFeedback('Network connection error. Please try again.');
    }
  };

  // Handle Self-Registration Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/tenant/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacyName: regPharmacyName,
          businessType: regBusinessType,
          ownerName: regOwnerName,
          email: regEmail,
          phone: regPhone,
          address: regAddress,
          city: regCity,
          state: regState,
          pincode: regPincode,
          drugLicence20B: regDl20B || 'MH-MZ4-20B-PENDING',
          drugLicence21B: regDl21B || 'MH-MZ4-21B-PENDING',
          gstin: regGstin || '27AABCA9999Z1Z5',
          password: regPassword
        })
      });
      const data = await res.json();
      if (data.success) {
        setRegSessionId(data.registrationSessionId);
        setRegStep('verify');
      } else {
        setErrorMsg(data.message || 'Registration failed. Please verify submitted details.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network communication failure.');
    } finally {
      setRegLoading(false);
    }
  };

  // Handle OTP Verification for Registration
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegLoading(true);
    setErrorMsg(null);

    try {
      const enteredOtp = regOtp.join('');
      const res = await fetch('/api/tenant/register/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: regSessionId,
          otp: enteredOtp
        })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('tenant_business_type', data.tenant?.businessType || regBusinessType);
        localStorage.setItem('tenant_business_name', data.tenant?.businessName || regPharmacyName);
        setRegSuccessMsg(`Registration verified! 7-Day Enterprise Trial activated for ${regPharmacyName}. Launching ERP...`);
        await refreshLicense();
        setTimeout(async () => {
          await login(regEmail, regPassword);
        }, 1200);
      } else {
        setErrorMsg(data.message || 'Invalid verification OTP.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Verification failure.');
    } finally {
      setRegLoading(false);
    }
  };

  // 5 Software Features matching the supplied reference UI
  const softwareFeatures = [
    { id: 1, title: 'Billing & POS', icon: Receipt },
    { id: 2, title: 'Inventory Management', icon: Boxes },
    { id: 3, title: 'Purchase & Suppliers', icon: ShoppingCart },
    { id: 4, title: 'Sales & Analytics', icon: BarChart2 },
    { id: 5, title: 'Expiry & Stock Alerts', icon: BellRing }
  ];

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#ebf5f3] via-[#e2efec] to-[#d8eae6] flex items-center justify-center p-3 sm:p-6 lg:p-8 font-sans antialiased text-[#172522] relative overflow-hidden select-none">
      {/* Desktop (.EXE ONLY) Floating Top-Right Restart to Update Pill */}
      <div className="fixed top-4 right-4 z-50">
        <DesktopRestartUpdateButton />
      </div>
      {/* Ambient Animated Glow Spheres */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none animate-ambient-float-1" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-teal-600/20 rounded-full blur-3xl pointer-events-none animate-ambient-float-2" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-emerald-300/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Elevated Floating Split-Screen Card */}
      <div className="w-full max-w-[1040px] bg-white rounded-[32px] sm:rounded-[38px] shadow-2xl shadow-teal-950/20 border border-white/90 overflow-hidden grid grid-cols-1 lg:grid-cols-2 relative z-10 animate-in fade-in zoom-in-[0.98] duration-500">
        
        {/* ================================================================= */}
        {/* LEFT PANEL: 50% Visual & Branding Section                         */}
        {/* ================================================================= */}
        <div className="relative min-h-[480px] sm:min-h-[540px] lg:min-h-[640px] bg-[#0d382f] text-white flex flex-col justify-between p-7 sm:p-9 lg:p-10 overflow-hidden">
          
          {/* User's High-Res Pharmacy Background Artwork */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
            <img
              src="/pharmacy-branding-bg.jpg"
              alt="PharmaSeven Healthcare Facility"
              className="w-full h-full object-cover object-center scale-100"
            />

            {/* Subtle Contrast Gradient Overlays for Crystal-Clear Text Readability */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a2e26]/70 via-[#0a2e26]/30 to-transparent pointer-events-none" />
            <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-[#0a2e26]/50 to-transparent pointer-events-none" />
          </div>

          {/* Top Section: PharmaSeven Logo + BY CODESSEVEN */}
          <div className="relative z-10 space-y-1.5">
            <div className="inline-block transition-transform hover:scale-[1.02] duration-300">
              <img
                src="/pharmaseven-logo-white-transparent.png"
                alt="PharmaSeven Logo"
                className="h-7 sm:h-8 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
              />
            </div>
            <p className="text-[10px] sm:text-[11px] font-bold tracking-[0.22em] text-white/80 uppercase font-mono">
              BY CODESSEVEN
            </p>
          </div>

          {/* Middle Section: Heading, Subtitle & 5 Features */}
          <div className="relative z-10 my-auto py-2">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase leading-snug font-sans drop-shadow-sm">
              <span className="text-white">SMART PHARMACY. </span>
              <span className="text-[#FF8A00]">SMARTER BUSINESS.</span>
            </h1>
            <p className="text-xs sm:text-sm text-teal-100/90 font-medium mt-1 mb-5">
              Next-Generation Enterprise Healthcare SaaS
            </p>

            {/* 5 Software Features Stack (Clean, crisp, no double background text) */}
            <div className="space-y-2 max-w-xs">
              {softwareFeatures.map((feat) => {
                const IconComponent = feat.icon;
                return (
                  <div
                    key={feat.id}
                    className="group flex items-center gap-3 p-1 rounded-xl hover:translate-x-2 transition-all duration-200 cursor-default"
                  >
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center text-teal-100 shrink-0 group-hover:bg-[#FF8A00]/20 group-hover:border-[#FF8A00]/50 group-hover:text-[#FF8A00] group-hover:scale-105 transition-all duration-200 shadow-xs">
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-white tracking-wide group-hover:text-emerald-200 transition-colors">
                      {feat.title}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Explore All Features & Subscription Plans CTA */}
            <div className="pt-4 max-w-xs">
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '#/plans';
                }}
                className="w-full py-2.5 px-3.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold border border-white/25 transition-all flex items-center justify-between group cursor-pointer backdrop-blur-xs shadow-xs"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FF8A00]" />
                  <span>Explore Features &amp; Plans</span>
                </span>
                <ArrowRight className="w-4 h-4 text-teal-200 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          {/* Bottom Security Assurance Tag */}
          <div className="relative z-10 pt-2 flex items-center gap-1.5 text-[10px] text-teal-200/80 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-[#FF8A00]" />
            <span>256-Bit SSL Encrypted Enterprise Cloud</span>
          </div>
        </div>

        {/* ================================================================= */}
        {/* RIGHT PANEL: 50% Clean White Login Form                           */}
        {/* ================================================================= */}
        <div className="bg-white p-7 sm:p-9 lg:p-12 flex flex-col justify-between overflow-y-auto">
          
          <div className="my-auto">
            {/* Top Black Pill Badge with PharmaSeven Logo */}
            <div className="flex justify-center mb-5">
              <div className="bg-black py-2 px-5 sm:py-2.5 sm:px-6 rounded-2xl shadow-lg border border-slate-900 inline-flex items-center justify-center hover:scale-[1.03] transition-transform duration-200">
                <img
                  src="/pharmaseven-logo-white-transparent.png"
                  alt="PharmaSeven Logo"
                  className="h-6 sm:h-7 w-auto object-contain"
                />
              </div>
            </div>

            {/* Form Heading & Subtitle */}
            {mode === 'login' && (
              <div className="text-center mb-6">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
                  Medical Store Sign In
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 font-normal leading-relaxed">
                  Access your pharmacy ERP billing, inventory &amp; sales dashboard
                </p>
              </div>
            )}

            {/* Global Error Alert */}
            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2 animate-in fade-in duration-200 shadow-xs">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 font-semibold leading-relaxed">{errorMsg}</div>
              </div>
            )}

            {regSuccessMsg && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2 animate-in fade-in duration-200 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-semibold leading-relaxed">{regSuccessMsg}</div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 1: LOGIN FORM                                            */}
            {/* ============================================================= */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Identifier Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 tracking-wide">
                    Store Email / Mobile / Username
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoFocus
                      disabled={isLoading || isSuccess}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="pharmacy@store.com or +91XXXXXXXXXX"
                      className="w-full pl-10 pr-3.5 py-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#045943] focus:ring-4 focus:ring-[#045943]/10 focus:outline-hidden transition-all duration-200 disabled:opacity-60 shadow-xs"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 tracking-wide">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotIdentifier(identifier);
                        setForgotStatus('idle');
                        setForgotFeedback('');
                        setIsForgotModalOpen(true);
                      }}
                      className="text-xs font-bold text-[#008766] hover:text-[#045943] hover:underline cursor-pointer transition-colors"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      disabled={isLoading || isSuccess}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#045943] focus:ring-4 focus:ring-[#045943]/10 focus:outline-hidden transition-all duration-200 disabled:opacity-60 shadow-xs"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1.5 cursor-pointer transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4 text-[#045943]" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Checkbox & RBAC */}
                <div className="flex items-center justify-between pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 text-[#045943] bg-slate-100 border-slate-300 rounded-md focus:ring-[#045943] accent-[#045943] cursor-pointer"
                    />
                    <span className="text-xs font-medium text-slate-600">
                      Remember this device
                    </span>
                  </label>
                  <span className="text-xs text-slate-400 font-medium">
                    Strict RBAC Enforced
                  </span>
                </div>

                {/* Quick Demo Credentials Switcher — shown strictly in local dev/sandbox mode */}
                {(import.meta.env.DEV || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200/90 rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <span>Quick Demo Logins</span>
                      <span className="text-[10px] text-teal-700 font-semibold">1-Click Auto Fill</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('admin@apexcare.com');
                          setPassword('Pharma@2026');
                          setErrorMsg(null);
                        }}
                        className="p-2 rounded-lg bg-white border border-slate-200 hover:border-[#045943] text-left transition-all cursor-pointer shadow-2xs group"
                      >
                        <div className="text-[11px] font-bold text-slate-800 group-hover:text-[#045943] flex items-center gap-1">
                          <span>🏪 Retail Chemist</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                          admin@apexcare.com
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('wholesale@pharmaseven.com');
                          setPassword('Pharma@2026');
                          setErrorMsg(null);
                        }}
                        className="p-2 rounded-lg bg-white border border-slate-200 hover:border-[#FF8A00] text-left transition-all cursor-pointer shadow-2xs group"
                      >
                        <div className="text-[11px] font-bold text-slate-800 group-hover:text-[#FF8A00] flex items-center gap-1">
                          <span>🚚 Wholesale B2B</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                          wholesale@pharmaseven.com
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Primary Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLoading || isSuccess}
                    className="w-full py-3.5 px-6 bg-[#045943] hover:bg-[#034433] text-white font-bold text-sm rounded-xl sm:rounded-2xl shadow-md hover:shadow-lg hover:shadow-[#045943]/25 active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed group relative overflow-hidden"
                  >
                    {/* Subtle Button Shine Animation */}
                    <div className="absolute inset-0 w-1/2 h-full bg-white/10 skew-x-12 animate-shimmer pointer-events-none" />

                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-teal-200" />
                        <span>Verifying Credentials...</span>
                      </>
                    ) : isSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        <span>Authenticated! Launching ERP...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Pharmacy ERP</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-200" />
                      </>
                    )}
                  </button>
                </div>

                {/* Register Link & Trial Application */}
                <div className="pt-4 text-center space-y-2">
                  <p className="text-xs text-slate-600 font-medium">
                    New medical store or pharmacy?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setErrorMsg(null);
                      }}
                      className="font-bold text-[#045943] hover:underline cursor-pointer"
                    >
                      Register your store
                    </button>
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsTrialAppModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold transition-all border border-emerald-200 cursor-pointer shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Apply for Free Software Trial</span>
                  </button>
                </div>

                {/* Explore Features & Pricing Plans Showcase */}
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = '#/plans';
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 text-[#008766] text-xs font-bold transition-all border border-teal-200/60 cursor-pointer shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Explore Software Features &amp; Pricing Plans →</span>
                  </button>
                </div>
              </form>
            )}

            {/* ============================================================= */}
            {/* VIEW 2: REGISTER FACILITY                                      */}
            {/* ============================================================= */}
            {mode === 'register' && regStep === 'form' && (
              <div>
                {localStorage.getItem('selected_registration_plan') && (
                  <div className="mb-3 p-2.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Sparkles className="w-3.5 h-3.5 text-[#FF8A00]" />
                      <span>Plan: {localStorage.getItem('selected_registration_plan')}</span>
                    </span>
                    <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full">14-Day Free Trial</span>
                  </div>
                )}
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-[#111827]">Register Healthcare Facility</h3>
                    <p className="text-xs text-slate-500 font-medium">14-Day Free Enterprise Trial</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                    }}
                    className="text-xs font-bold text-[#045943] hover:underline cursor-pointer"
                  >
                    ← Sign In
                  </button>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs max-h-[50vh] overflow-y-auto pr-1">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Select Sector *</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-2">
                      {[
                        { id: 'RETAIL_PHARMACY', label: 'Retail Pharmacy', icon: '🏪' },
                        { id: 'WHOLESALE_DISTRIBUTOR', label: 'Distributor / B2B', icon: '🚚' },
                        { id: 'HOSPITAL_PHARMACY', label: 'Hospital Multi-Ward', icon: '🏥' },
                        { id: 'SUPER_STOCKIST', label: 'Super Stockist', icon: '🏢' },
                        { id: 'MANUFACTURING', label: 'Pharma Formulation', icon: '🏭' },
                        { id: 'SURGICAL_STORE', label: 'Surgical & Implants', icon: '🩺' }
                      ].map(cat => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setRegBusinessType(cat.id as any)}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            regBusinessType === cat.id
                              ? 'border-[#045943] bg-teal-50 text-[#045943] font-bold shadow-xs'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-base mb-0.5">{cat.icon}</div>
                          <div className="text-[10px] leading-tight font-semibold">{cat.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Store / Entity Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Apex Health & Chemist"
                        value={regPharmacyName}
                        onChange={e => setRegPharmacyName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Owner / Pharmacist *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Suresh Deshmukh"
                        value={regOwnerName}
                        onChange={e => setRegOwnerName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Official Email *</label>
                      <input
                        type="email"
                        required
                        placeholder="owner@store.com"
                        value={regEmail}
                        onChange={e => setRegEmail(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 98200 00000"
                        value={regPhone}
                        onChange={e => setRegPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Store Address *</label>
                    <input
                      type="text"
                      required
                      placeholder="Shop 10, Station Road"
                      value={regAddress}
                      onChange={e => setRegAddress(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Drug Licence 20B/21B</label>
                      <input
                        type="text"
                        placeholder="MH-MZ-20B-XXXXX"
                        value={regDl20B}
                        onChange={e => setRegDl20B(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">GSTIN Number</label>
                      <input
                        type="text"
                        placeholder="27AABCA1234D1Z5"
                        value={regGstin}
                        onChange={e => setRegGstin(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Create Password *</label>
                    <input
                      type="password"
                      required
                      placeholder="Create secure password"
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={regLoading}
                    className="w-full py-3 bg-[#045943] hover:bg-[#034433] text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {regLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-emerald-200" />
                        <span>Complete Registration &amp; Get Trial</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 3: OTP VERIFICATION                                      */}
            {/* ============================================================= */}
            {mode === 'register' && regStep === 'verify' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs text-center py-2">
                <div className="w-12 h-12 bg-teal-50 text-[#045943] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                  <Smartphone className="w-6 h-6" />
                </div>

                <div>
                  <h3 className="font-bold text-base text-slate-900">Verify Mobile &amp; Email OTP</h3>
                  <p className="text-[11px] text-slate-500 mt-1">
                    OTP sent to <strong className="text-slate-700">{regEmail}</strong> &amp; <strong className="text-slate-700">{regPhone}</strong>
                  </p>
                  <p className="text-[10px] text-[#045943] font-bold mt-1">
                    Demo Simulation OTP: 789012
                  </p>
                </div>

                <div className="flex justify-center gap-2 my-3">
                  {regOtp.map((digit, i) => (
                    <input
                      key={i}
                      type="text"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => {
                        const newOtp = [...regOtp];
                        newOtp[i] = e.target.value;
                        setRegOtp(newOtp);
                        if (e.target.value && e.target.nextElementSibling) {
                          (e.target.nextElementSibling as HTMLInputElement).focus();
                        }
                      }}
                      className="w-10 h-11 text-center text-lg font-mono font-bold bg-slate-50 border-2 border-teal-200 rounded-xl focus:border-[#045943] focus:bg-white focus:outline-hidden"
                    />
                  ))}
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="submit"
                    disabled={regLoading}
                    className="w-full py-3 bg-[#045943] hover:bg-[#034433] text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {regLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Verify OTP &amp; Launch ERP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegStep('form')}
                    className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer block mx-auto pt-1"
                  >
                    ← Back to Details
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Corporate Footer */}
          <div className="text-center pt-6">
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider uppercase">
              PHARMA SEVEN HEALTHCARE ERP · DEVELOPED BY CODESSEVEN
            </p>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL: FORGOT PASSWORD RESET                                        */}
      {/* =================================================================== */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="max-w-sm w-full bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 relative max-h-[92dvh] overflow-y-auto modal-responsive-panel animate-in zoom-in-95 duration-200">
            <button
              onClick={() => setIsForgotModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center mb-4">
              <div className="w-11 h-11 bg-teal-50 text-[#045943] rounded-2xl flex items-center justify-center mx-auto mb-2.5 shadow-inner">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-slate-900">Reset Account Password</h3>
              <p className="text-xs text-slate-500 mt-1">
                Enter your registered email address or mobile number. We will dispatch secure reset instructions.
              </p>
            </div>

            {forgotFeedback && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs font-semibold leading-relaxed ${
                  forgotStatus === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {forgotFeedback}
              </div>
            )}

            {forgotStatus === 'success' ? (
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(false)}
                className="w-full py-2.5 bg-[#045943] text-white font-bold rounded-xl text-xs cursor-pointer shadow-sm hover:bg-[#034433] transition-colors"
              >
                Return to Login
              </button>
            ) : (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registered Email / Mobile
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={e => setForgotIdentifier(e.target.value)}
                    placeholder="Enter email or mobile..."
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#045943] focus:outline-hidden"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotStatus === 'loading'}
                    className="flex-1 py-2.5 bg-[#045943] hover:bg-[#034433] text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {forgotStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Send Reset Link</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Client Trial Application Modal */}
      <TrialApplicationModal
        isOpen={isTrialAppModalOpen}
        onClose={() => setIsTrialAppModalOpen(false)}
      />
    </div>
  );
};