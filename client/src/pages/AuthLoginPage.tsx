// PHARMA SEVEN – Full-Viewport Fixed Enterprise Healthcare ERP Login
// Developed by CODESSEVEN | Smart Pharmacy. Smarter Business.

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

const RESTRICTED_ADMIN_EMAILS = new Set([
  'admin@codesseven.com',
  'support@codesseven.com',
  'finance@codesseven.com',
  'license@codesseven.com',
  'techops@codesseven.com'
]);

function isStrongPasswordClient(pwd: string): string | null {
  if (pwd.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[a-zA-Z]/.test(pwd) || !/[0-9!@#$%^&*(),.?":{}|<>_\-+]/.test(pwd)) {
    return 'Password must include at least one letter and one number or symbol.';
  }
  return null;
}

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

  // Login Form States
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    try {
      const notice = sessionStorage.getItem('auth_session_notice');
      if (notice) {
        sessionStorage.removeItem('auth_session_notice');
        return notice;
      }
    } catch {}
    return null;
  });
  const [isTrialAppModalOpen, setIsTrialAppModalOpen] = useState(false);

  // Forgot Password / Real Reset Dialog States
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'done'>('request');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotLicenseKey, setForgotLicenseKey] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [forgotMethod, setForgotMethod] = useState<'EMAIL_OTP' | 'LICENSE_OR_ADMIN'>('LICENSE_OR_ADMIN');
  const [forgotLicenseAvailable, setForgotLicenseAvailable] = useState(true);
  const [forgotRequestRef, setForgotRequestRef] = useState('');
  const [forgotDevOtp, setForgotDevOtp] = useState('');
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
  const [regGstin, setRegGstin] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regSessionId, setRegSessionId] = useState<string | null>(null);
  const [regOtp, setRegOtp] = useState(['', '', '', '', '', '']);
  const [regDevOtp, setRegDevOtp] = useState<string | null>(null);
  const [regStep, setRegStep] = useState<'form' | 'verify'>('form');
  const [regLoading, setRegLoading] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState<string | null>(null);

  const openForgotPasswordModal = () => {
    setForgotIdentifier(identifier.trim());
    setForgotStep('request');
    setForgotOtp('');
    setForgotLicenseKey('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setForgotStatus('idle');
    setForgotFeedback('');
    setForgotRequestRef('');
    setForgotDevOtp('');
    setIsForgotModalOpen(true);
  };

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

    // Route dedicated platform admin accounts to their isolated admin portals
    if (RESTRICTED_ADMIN_EMAILS.has(trimmedId.toLowerCase())) {
      const targetPortal = trimmedId.toLowerCase() === 'admin@codesseven.com' ? '#/super-admin' : '#/sub-admin';
      setErrorMsg(`This portal is reserved for Medical Stores & Distributors. Please sign in at ${targetPortal}`);
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const result = await login(trimmedId, password, rememberMe);
      if (!result.success) {
        const msg = result.message || 'Invalid credentials. Please verify your email/mobile and password.';
        setErrorMsg(msg);
        setIsLoading(false);
      } else {
        setIsSuccess(true);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication error. Please check your network connection.');
      setIsLoading(false);
    }
  };

  // Step 1: Request Forgot Password Verification
  const handleForgotRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = forgotIdentifier.trim();
    if (!target) {
      setForgotStatus('error');
      setForgotFeedback('Please enter your registered email, mobile number, or username.');
      return;
    }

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
        setForgotMethod(data.deliveryMethod === 'EMAIL_OTP' ? 'EMAIL_OTP' : 'LICENSE_OR_ADMIN');
        setForgotLicenseAvailable(data.licenseResetAvailable !== false);
        setForgotRequestRef(data.requestRef || '');
        setForgotDevOtp(data.devOtp || '');
        setForgotStep('verify');
        setForgotStatus('idle');
        setForgotFeedback(data.message || 'Verify your identity to set a new password.');
      } else {
        setForgotStatus('error');
        setForgotFeedback(data.message || 'No matching pharmacy account was found.');
      }
    } catch {
      setForgotStatus('error');
      setForgotFeedback('Network connection error. Please try again.');
    }
  };

  // Step 2: Complete Password Reset with OTP or Store License Key
  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = forgotIdentifier.trim();
    if (!target) return;

    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotStatus('error');
      setForgotFeedback('New password and confirmation password do not match.');
      return;
    }
    const pwdIssue = isStrongPasswordClient(forgotNewPassword);
    if (pwdIssue) {
      setForgotStatus('error');
      setForgotFeedback(pwdIssue);
      return;
    }

    if (forgotMethod === 'EMAIL_OTP' && !forgotOtp.trim() && !forgotLicenseKey.trim()) {
      setForgotStatus('error');
      setForgotFeedback('Please enter the 6-digit OTP code sent to your email.');
      return;
    }
    if (forgotMethod === 'LICENSE_OR_ADMIN' && !forgotLicenseKey.trim() && !forgotOtp.trim()) {
      setForgotStatus('error');
      setForgotFeedback('Please enter your active Store License Key (e.g. PH7-RETL-...) to verify ownership.');
      return;
    }

    setForgotStatus('loading');
    setForgotFeedback('');

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: target,
          otp: forgotOtp.trim() || undefined,
          licenseKey: forgotLicenseKey.trim() || undefined,
          newPassword: forgotNewPassword
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStatus('success');
        setForgotStep('done');
        setForgotFeedback(data.message || 'Password updated cleanly! Sign in with your new password.');
        setIdentifier(target);
        setPassword('');
      } else {
        setForgotStatus('error');
        setForgotFeedback(data.message || 'Verification failed. Please check your details and try again.');
      }
    } catch {
      setForgotStatus('error');
      setForgotFeedback('Network error while updating password. Please try again.');
    }
  };

  // Handle Self-Registration Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwdIssue = isStrongPasswordClient(regPassword);
    if (pwdIssue) {
      setErrorMsg(pwdIssue);
      return;
    }

    setRegLoading(true);
    setErrorMsg(null);
    setRegSuccessMsg(null);

    try {
      const cleanEmail = regEmail.trim().toLowerCase();
      const res = await fetch('/api/tenant/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacyName: regPharmacyName.trim(),
          businessType: regBusinessType,
          ownerName: regOwnerName.trim(),
          email: cleanEmail,
          phone: regPhone.trim(),
          address: regAddress.trim(),
          city: regCity.trim() || 'Pune',
          state: regState.trim() || 'Maharashtra',
          pincode: regPincode.trim() || '411001',
          drugLicence20B: regDl20B.trim() || undefined,
          gstin: regGstin.trim() ? regGstin.trim().toUpperCase() : undefined,
          password: regPassword
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.completed || data.requiresOtp === false) {
          localStorage.setItem('tenant_business_type', data.tenant?.businessType || regBusinessType);
          localStorage.setItem('tenant_business_name', data.tenant?.businessName || regPharmacyName);
          setRegSuccessMsg(`Store registered! 14-Day Enterprise Trial activated for ${regPharmacyName}. Signing in...`);
          await refreshLicense();
          const loginRes = await login(cleanEmail, regPassword, true);
          if (!loginRes.success) {
            setErrorMsg(loginRes.message || 'Registered successfully. Please sign in with your new credentials.');
            setMode('login');
            setIdentifier(cleanEmail);
          }
        } else {
          setRegSessionId(data.registrationSessionId || data.sessionId);
          setRegDevOtp(data.demoOtp || null);
          setRegOtp(['', '', '', '', '', '']);
          setRegStep('verify');
        }
      } else {
        setErrorMsg(data.message || 'Registration failed. Please verify submitted details.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network communication failure.');
    } finally {
      setRegLoading(false);
    }
  };

  // Handle OTP Verification for Registration
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredOtp = regOtp.join('').trim();
    if (enteredOtp.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit verification OTP.');
      return;
    }

    setRegLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/tenant/register/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: regSessionId,
          otp: enteredOtp
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const cleanEmail = regEmail.trim().toLowerCase();
        localStorage.setItem('tenant_business_type', data.tenant?.businessType || regBusinessType);
        localStorage.setItem('tenant_business_name', data.tenant?.businessName || regPharmacyName);
        setRegSuccessMsg(`Verified! 14-Day Enterprise Trial activated for ${regPharmacyName}. Launching ERP...`);
        await refreshLicense();
        await login(cleanEmail, regPassword, true);
      } else {
        setErrorMsg(data.message || 'Invalid verification OTP.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification failure.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleOtpInputChange = (index: number, rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    if (!clean) {
      const next = [...regOtp];
      next[index] = '';
      setRegOtp(next);
      return;
    }
    if (clean.length > 1) {
      const digits = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      digits.forEach((d, i) => { next[i] = d; });
      setRegOtp(next);
      return;
    }
    const next = [...regOtp];
    next[index] = clean;
    setRegOtp(next);
    const parent = document.getElementById(`reg-otp-input-${index + 1}`);
    if (parent) parent.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !regOtp[index] && index > 0) {
      const prev = document.getElementById(`reg-otp-input-${index - 1}`);
      if (prev) prev.focus();
    }
  };

  const softwareFeatures = [
    { id: 1, title: 'Billing & POS', icon: Receipt },
    { id: 2, title: 'Inventory Management', icon: Boxes },
    { id: 3, title: 'Purchase & Suppliers', icon: ShoppingCart },
    { id: 4, title: 'Sales & Analytics', icon: BarChart2 },
    { id: 5, title: 'Expiry & Stock Alerts', icon: BellRing }
  ];

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden w-full grid grid-cols-1 lg:grid-cols-2 bg-white font-sans antialiased text-[#172522] relative select-none">
      {/* Desktop (.EXE ONLY) Floating Top-Right Restart to Update Pill */}
      <div className="fixed top-3 right-3 z-50">
        <DesktopRestartUpdateButton />
      </div>

      {/* Mobile Compact Header (<1024px only) */}
      <div className="lg:hidden bg-[#0a2e26] text-white px-5 py-4 flex items-center justify-between border-b border-teal-800/50">
        <div>
          <img
            src="/pharmaseven-logo-white-transparent.png"
            alt="PharmaSeven Logo"
            className="h-6 w-auto object-contain"
          />
          <p className="text-[10px] font-bold tracking-[0.18em] text-teal-200/80 uppercase font-mono mt-0.5">
            SMART PHARMACY • CODESSEVEN
          </p>
        </div>
        <button
          type="button"
          onClick={() => { window.location.hash = '#/plans'; }}
          className="px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold border border-white/20 cursor-pointer"
        >
          Plans &amp; Features
        </button>
      </div>

      {/* ================================================================= */}
      {/* LEFT PANEL: Full-Height Enterprise Healthcare Branding            */}
      {/* ================================================================= */}
      <div className="hidden lg:flex relative h-[100dvh] bg-[#0a2e26] text-white flex-col justify-between p-8 xl:p-12 overflow-hidden">
        {/* Background Artwork */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
          <img
            src="/pharmacy-branding-bg.jpg"
            alt="PharmaSeven Healthcare Facility"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#08261f]/85 via-[#0a2e26]/55 to-[#0a2e26]/25 pointer-events-none" />
          <div className="absolute top-0 left-0 right-0 h-36 bg-gradient-to-b from-[#08261f]/65 to-transparent pointer-events-none" />
        </div>

        {/* Top Logo + Vendor */}
        <div className="relative z-10 space-y-1 shrink-0">
          <img
            src="/pharmaseven-logo-white-transparent.png"
            alt="PharmaSeven Logo"
            className="h-8 xl:h-9 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
          />
          <p className="text-[11px] font-bold tracking-[0.22em] text-white/80 uppercase font-mono">
            BY CODESSEVEN
          </p>
        </div>

        {/* Middle Hero Copy & 5 Features */}
        <div className="relative z-10 my-auto py-3">
          <h1 className="text-2xl xl:text-3xl font-black tracking-tight uppercase leading-tight font-sans drop-shadow-sm">
            <span className="text-white">SMART PHARMACY. </span>
            <br />
            <span className="text-[#FF8A00]">SMARTER BUSINESS.</span>
          </h1>
          <p className="text-xs xl:text-sm text-teal-100/90 font-medium mt-1.5 mb-5">
            Next-Generation Enterprise Healthcare SaaS for Retail, Wholesale &amp; Hospitals
          </p>

          <div className="space-y-2 max-w-xs">
            {softwareFeatures.map((feat) => {
              const IconComponent = feat.icon;
              return (
                <div
                  key={feat.id}
                  className="group flex items-center gap-3 py-1 px-1.5 rounded-xl hover:translate-x-1.5 transition-all duration-200 cursor-default"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/12 backdrop-blur-md border border-white/20 flex items-center justify-center text-teal-100 shrink-0 group-hover:bg-[#FF8A00]/20 group-hover:border-[#FF8A00]/50 group-hover:text-[#FF8A00] transition-all duration-200">
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <span className="text-xs xl:text-sm font-semibold text-white tracking-wide group-hover:text-emerald-200 transition-colors">
                    {feat.title}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-5 max-w-xs">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#/plans';
              }}
              className="w-full py-2.5 px-4 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold border border-white/25 transition-all flex items-center justify-between group cursor-pointer backdrop-blur-xs"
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
        <div className="relative z-10 flex items-center gap-2 text-[11px] text-teal-100/85 font-medium shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#FF8A00]" />
          <span>256-Bit SSL Encrypted Enterprise Cloud · Hardware-Bound Desktop Security</span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* RIGHT PANEL: Fixed Full-Height Authentication Workspace           */}
      {/* ================================================================= */}
      <div className="bg-white lg:h-[100dvh] lg:overflow-hidden flex flex-col justify-between px-5 sm:px-10 lg:px-12 xl:px-16 py-5">
        <div className={`w-full ${mode === 'register' ? 'max-w-[500px]' : 'max-w-[420px]'} mx-auto my-auto`}>
          {/* Top Black Pill Badge with PharmaSeven Logo */}
          <div className={`flex justify-center ${mode === 'login' ? 'mb-4' : 'mb-3'}`}>
            <div className="bg-black py-1.5 px-5 rounded-2xl shadow-md border border-slate-900 inline-flex items-center justify-center">
              <img
                src="/pharmaseven-logo-white-transparent.png"
                alt="PharmaSeven Logo"
                className="h-5 sm:h-6 w-auto object-contain"
              />
            </div>
          </div>

          {/* Form Heading & Subtitle */}
          {mode === 'login' && (
            <div className="text-center mb-4">
              <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#111827] tracking-tight leading-tight">
                Medical Store Sign In
              </h2>
              <p className="text-xs text-slate-500 mt-1 font-normal">
                Access your pharmacy ERP billing, inventory &amp; sales dashboard
              </p>
            </div>
          )}

          {/* Global Alert */}
          {errorMsg && (
            <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-semibold leading-snug">{errorMsg}</div>
            </div>
          )}

          {regSuccessMsg && (
            <div className="mb-3 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-semibold leading-snug">{regSuccessMsg}</div>
            </div>
          )}

          {/* ============================================================= */}
          {/* VIEW 1: LOGIN FORM                                            */}
          {/* ============================================================= */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              {/* Identifier Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 tracking-wide">
                  Store Email / Mobile / Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    disabled={isLoading || isSuccess}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="pharmacy@store.com or +91XXXXXXXXXX"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#045943] focus:ring-3 focus:ring-[#045943]/10 focus:outline-hidden transition-all duration-150 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 tracking-wide">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={openForgotPasswordModal}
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
                    autoComplete="current-password"
                    disabled={isLoading || isSuccess}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#045943] focus:ring-3 focus:ring-[#045943]/10 focus:outline-hidden transition-all duration-150 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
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

              {/* Remember Device & RBAC */}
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
                <span className="text-[11px] text-slate-400 font-medium">
                  Strict RBAC Enforced
                </span>
              </div>

              {/* Primary Sign-In Button (clean solid surface, zero artifact) */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading || isSuccess}
                  className="w-full py-3 px-6 bg-[#045943] hover:bg-[#034433] text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg hover:shadow-[#045943]/20 active:scale-[0.99] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed group"
                >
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
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-150" />
                    </>
                  )}
                </button>
              </div>

              {/* Register, Trial Application & Plans Links (Compact, Always Visible Without Scroll) */}
              <div className="pt-3 text-center space-y-2.5 border-t border-slate-100">
                <p className="text-xs text-slate-600 font-medium">
                  New medical store or pharmacy?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setRegStep('form');
                      setErrorMsg(null);
                    }}
                    className="font-bold text-[#045943] hover:underline cursor-pointer"
                  >
                    Register your store
                  </button>
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsTrialAppModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold transition-colors border border-emerald-200 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Apply for Free Software Trial</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = '#/plans';
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 text-[#008766] text-[11px] font-bold transition-colors border border-teal-200/70 cursor-pointer"
                  >
                    <span>Features &amp; Pricing Plans →</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ============================================================= */}
          {/* VIEW 2: REGISTER FACILITY                                     */}
          {/* ============================================================= */}
          {mode === 'register' && regStep === 'form' && (
            <div>
              {localStorage.getItem('selected_registration_plan') && (
                <div className="mb-2.5 px-3 py-1.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Plan: {localStorage.getItem('selected_registration_plan')}</span>
                  </span>
                  <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full">14-Day Free Trial</span>
                </div>
              )}

              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Register Healthcare Facility</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Instant 14-Day Enterprise Trial</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-bold text-[#045943] hover:underline cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Sector *</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'RETAIL_PHARMACY', label: 'Retail Pharmacy', icon: '🏪' },
                      { id: 'WHOLESALE_DISTRIBUTOR', label: 'Distributor / B2B', icon: '🚚' },
                      { id: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy', icon: '🏥' },
                      { id: 'SUPER_STOCKIST', label: 'Super Stockist', icon: '🏢' },
                      { id: 'MANUFACTURING', label: 'Manufacturing', icon: '🏭' },
                      { id: 'SURGICAL_STORE', label: 'Surgical Store', icon: '🩺' }
                    ].map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setRegBusinessType(cat.id as any)}
                        className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-1.5 ${
                          regBusinessType === cat.id
                            ? 'border-[#045943] bg-teal-50 text-[#045943] font-bold'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-sm shrink-0">{cat.icon}</span>
                        <span className="text-[10px] leading-tight font-semibold truncate">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">Store / Entity Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Health & Chemist"
                      value={regPharmacyName}
                      onChange={e => setRegPharmacyName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">Owner / Pharmacist *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dr. Suresh Deshmukh"
                      value={regOwnerName}
                      onChange={e => setRegOwnerName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">Official Email *</label>
                    <input
                      type="email"
                      required
                      placeholder="owner@store.com"
                      value={regEmail}
                      onChange={e => setRegEmail(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98200 00000"
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-0.5">Store Address *</label>
                    <input
                      type="text"
                      required
                      placeholder="Shop 10, Station Road"
                      value={regAddress}
                      onChange={e => setRegAddress(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">City &amp; Pincode</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        placeholder="City"
                        value={regCity}
                        onChange={e => setRegCity(e.target.value)}
                        className="w-1/2 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                      <input
                        type="text"
                        placeholder="Pin"
                        value={regPincode}
                        onChange={e => setRegPincode(e.target.value)}
                        className="w-1/2 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">Drug Licence 20B/21B</label>
                    <input
                      type="text"
                      placeholder="Optional (e.g. MH-MZ-20B)"
                      value={regDl20B}
                      onChange={e => setRegDl20B(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">GSTIN Number</label>
                    <input
                      type="text"
                      placeholder="Optional (15-char GSTIN)"
                      value={regGstin}
                      onChange={e => setRegGstin(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] uppercase focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-0.5">Create Strong Password *</label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="Min 8 chars (letter + number/symbol)"
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      className="w-full pl-3 pr-10 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-3.5 h-3.5 text-[#045943]" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={regLoading}
                  className="w-full py-2.5 bg-[#045943] hover:bg-[#034433] text-white font-bold text-sm rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
                >
                  {regLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Verified Account...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-emerald-200" />
                      <span>Complete Registration &amp; Start 14-Day Trial</span>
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
                <h3 className="font-bold text-base text-slate-900">Verify Registration OTP</h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Enter the 6-digit security code dispatched to <strong className="text-slate-700">{regEmail}</strong>
                </p>
                {regDevOtp && (
                  <p className="text-[11px] text-[#045943] font-bold mt-1.5 bg-emerald-50 inline-block px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Dev Mode OTP: {regDevOtp}
                  </p>
                )}
              </div>

              <div className="flex justify-center gap-2 my-3">
                {regOtp.map((digit, i) => (
                  <input
                    key={i}
                    id={`reg-otp-input-${i}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpInputChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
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
                  onClick={() => {
                    setRegStep('form');
                    setErrorMsg(null);
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer block mx-auto pt-1"
                >
                  ← Back to Store Details
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Corporate Footer */}
        <div className="text-center pt-2 shrink-0">
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
            PHARMA SEVEN HEALTHCARE ERP · DEVELOPED BY CODESSEVEN
          </p>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL: REAL MULTI-STEP PASSWORD RESET                               */}
      {/* =================================================================== */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="max-w-sm w-full bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 relative max-h-[92dvh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsForgotModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center mb-4">
              <div className="w-11 h-11 bg-teal-50 text-[#045943] rounded-2xl flex items-center justify-center mx-auto mb-2.5 shadow-inner">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-slate-900">
                {forgotStep === 'done'
                  ? 'Password Updated'
                  : forgotStep === 'verify'
                  ? 'Verify & Set New Password'
                  : 'Reset Account Password'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {forgotStep === 'request'
                  ? 'Enter your registered email, mobile number, or username to verify your account.'
                  : forgotStep === 'verify'
                  ? forgotMethod === 'EMAIL_OTP'
                    ? 'Enter your 6-digit verification OTP and choose a strong new password.'
                    : 'Verify ownership with your Store License Key to set a new password immediately.'
                  : 'Your new password has been encrypted and saved cleanly.'}
              </p>
            </div>

            {forgotFeedback && (
              <div
                className={`mb-3.5 p-2.5 rounded-xl text-xs font-semibold leading-relaxed ${
                  forgotStatus === 'error'
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {forgotFeedback}
                {forgotDevOtp && forgotStep === 'verify' && (
                  <div className="mt-1 font-mono text-[11px] text-teal-800">
                    Dev Mode OTP: {forgotDevOtp}
                  </div>
                )}
              </div>
            )}

            {forgotStep === 'done' ? (
              <button
                type="button"
                onClick={() => setIsForgotModalOpen(false)}
                className="w-full py-2.5 bg-[#045943] text-white font-bold rounded-xl text-xs cursor-pointer shadow-sm hover:bg-[#034433] transition-colors"
              >
                Return to Sign In
              </button>
            ) : forgotStep === 'request' ? (
              <form onSubmit={handleForgotRequestSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registered Email / Mobile / Username
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={e => setForgotIdentifier(e.target.value)}
                    placeholder="owner@store.com or +91XXXXXXXXXX"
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
                    <span>Continue Verification</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleForgotResetSubmit} className="space-y-3 text-xs">
                {forgotMethod === 'EMAIL_OTP' ? (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">6-Digit Verification OTP *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={forgotOtp}
                      onChange={e => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold tracking-widest focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                ) : forgotLicenseAvailable ? (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Store License Key *</label>
                    <input
                      type="text"
                      required
                      value={forgotLicenseKey}
                      onChange={e => setForgotLicenseKey(e.target.value.toUpperCase())}
                      placeholder="e.g. PH7-RETL-2026-XXXX-XXXX"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase focus:bg-white focus:border-[#045943] focus:outline-hidden"
                    />
                  </div>
                ) : (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 font-medium">
                    Staff accounts must ask their Store Owner (Admin &amp; Staff Management) to reset their PIN, or contact CODESSEVEN Super Admin with Ref <strong className="font-mono">{forgotRequestRef}</strong>.
                  </div>
                )}

                {(forgotMethod === 'EMAIL_OTP' || forgotLicenseAvailable) && (
                  <>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">New Password *</label>
                      <div className="relative">
                        <input
                          type={showForgotNewPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={forgotNewPassword}
                          onChange={e => setForgotNewPassword(e.target.value)}
                          placeholder="Min 8 chars (letter + number/symbol)"
                          className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showForgotNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Confirm New Password *</label>
                      <input
                        type={showForgotNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={forgotConfirmPassword}
                        onChange={e => setForgotConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#045943] focus:outline-hidden"
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('request');
                      setForgotStatus('idle');
                      setForgotFeedback('');
                    }}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    ← Back
                  </button>
                  {(forgotMethod === 'EMAIL_OTP' || forgotLicenseAvailable) && (
                    <button
                      type="submit"
                      disabled={forgotStatus === 'loading'}
                      className="flex-1 py-2.5 bg-[#045943] hover:bg-[#034433] text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                    >
                      {forgotStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Update Password</span>
                    </button>
                  )}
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
