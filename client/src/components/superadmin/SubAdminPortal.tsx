// PHARMA SEVEN - Delegated Sub-Admin Authority Platform (Level 2)
// Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Dedicated administrative portal for Customer Support, Finance, and Tech Ops

import React, { useState, useEffect } from 'react';
import { getValidStoredToken } from '../../utils/tokenHelpers';
import {
  ShieldCheck,
  LifeBuoy,
  CreditCard,
  Laptop,
  KeyRound,
  Radio,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Send,
  Lock,
  Building2,
  Check,
  RefreshCw,
  LogOut,
  Shield,
  Layers,
  ArrowRight,
  FileText
} from 'lucide-react';

interface SubAdminUser {
  id: string;
  email: string;
  fullName: string;
  subAdminRole: string;
  permissionScopes: string[];
  lastLoginAt?: string;
}

export const SubAdminPortal: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => getValidStoredToken(['subadmin_token'], ['SUB_ADMIN', 'SUPER_ADMIN']));
  const [subAdminUser, setSubAdminUser] = useState<SubAdminUser | null>(() => {
    const validTok = getValidStoredToken(['subadmin_token'], ['SUB_ADMIN', 'SUPER_ADMIN']);
    if (!validTok) {
      try { localStorage.removeItem('subadmin_user'); } catch {}
      return null;
    }
    const saved = localStorage.getItem('subadmin_user');
    try { return saved ? JSON.parse(saved) : null; } catch { return null; }
  });

  // Login States (never pre-fill credentials in client bundle)
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showSubPassword, setShowSubPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'support' | 'payments' | 'devices' | 'licenses' | 'broadcasts'>('support');

  // Data States
  const [tickets, setTickets] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [licenses, setLicenses] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal / Action States
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [ticketReplyText, setTicketReplyText] = useState<string>('');
  const [selectedPaymentForApproval, setSelectedPaymentForApproval] = useState<any | null>(null);
  const [paymentApprovalNotes, setPaymentApprovalNotes] = useState<string>('Bank statement verified by Finance officer.');

  const SCOPE_ALIAS_MAP: Record<string, string[]> = {
    DEVICES_VIEW: ['HARDWARE_VIEW'],
    HARDWARE_VIEW: ['DEVICES_VIEW'],
    DEVICES_REVOKE: ['HARDWARE_REVOKE'],
    HARDWARE_REVOKE: ['DEVICES_REVOKE'],
    LICENSES_EXTEND: ['LICENSES_MANAGE'],
    LICENSES_MANAGE: ['LICENSES_EXTEND']
  };

  const hasScope = (scope: string): boolean => {
    if (!subAdminUser) return false;
    if (subAdminUser.permissionScopes.includes('ALL')) return true;
    if (subAdminUser.permissionScopes.includes(scope)) return true;
    return (SCOPE_ALIAS_MAP[scope] || []).some((alias) => subAdminUser.permissionScopes.includes(alias));
  };

  const showNotification = (type: 'success' | 'error', text: string) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !passwordInput) {
      setLoginError('Administrative email and password are required.');
      return;
    }
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/sub-admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: passwordInput })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token) {
        throw new Error(data.message || 'Login failed');
      }
      localStorage.removeItem('auth_token');
      sessionStorage.removeItem('auth_token');
      localStorage.removeItem('superadmin_token');
      sessionStorage.removeItem('superadmin_token');
      localStorage.setItem('subadmin_token', data.token);
      localStorage.setItem('subadmin_user', JSON.stringify(data.user));
      setToken(data.token);
      setSubAdminUser(data.user);

      // Auto-switch to first available authorized tab
      if (data.user.permissionScopes.includes('PAYMENTS_VIEW')) setActiveTab('payments');
      else if (data.user.permissionScopes.includes('DEVICES_VIEW') || data.user.permissionScopes.includes('HARDWARE_VIEW')) setActiveTab('devices');
      else if (data.user.permissionScopes.includes('LICENSES_VIEW')) setActiveTab('licenses');
      else setActiveTab('support');
    } catch (err: any) {
      setLoginError(err.message || 'Invalid administrative credentials');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('subadmin_token');
    localStorage.removeItem('subadmin_user');
    setToken(null);
    setSubAdminUser(null);
  };

  const expireSubAdminSession = (reason?: string) => {
    try { localStorage.removeItem('subadmin_token'); } catch {}
    try { sessionStorage.removeItem('subadmin_token'); } catch {}
    try { localStorage.removeItem('subadmin_user'); } catch {}
    setToken(null);
    setSubAdminUser(null);
    setLoginError(reason || 'Your Sub-Admin session expired or is invalid. Please sign in again.');
  };

  useEffect(() => {
    const onExpired = () => expireSubAdminSession();
    window.addEventListener('pharmaseven:subadmin-session-expired', onExpired);
    return () => window.removeEventListener('pharmaseven:subadmin-session-expired', onExpired);
  }, []);

  const fetchSubAdmin = async (url: string, options: RequestInit = {}) => {
    const activeToken = token || getValidStoredToken(['subadmin_token'], ['SUB_ADMIN', 'SUPER_ADMIN']);
    if (!activeToken) {
      expireSubAdminSession();
      return new Response(
        JSON.stringify({ success: false, sessionExpired: true, message: 'Sub-Admin session expired. Please sign in again.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${activeToken}`
      }
    });
    if (res.status === 401) {
      expireSubAdminSession('Your Sub-Admin session expired or server security key updated. Please sign in again.');
      return new Response(
        JSON.stringify({ success: false, sessionExpired: true, message: 'Sub-Admin session expired. Please sign in again.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return res;
  };

  // Data Loaders
  const loadScopedData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      if (hasScope('SUPPORT_TICKETS_VIEW')) {
        const res = await fetchSubAdmin('/api/sub-admin/tickets');
        if (res.ok) setTickets(await res.json());
      }
      if (hasScope('PAYMENTS_VIEW')) {
        const res = await fetchSubAdmin('/api/sub-admin/payments');
        if (res.ok) setPayments(await res.json());
      }
      if (hasScope('HARDWARE_VIEW') || hasScope('DEVICES_VIEW')) {
        const res = await fetchSubAdmin('/api/sub-admin/devices');
        if (res.ok) setDevices(await res.json());
      }
      if (hasScope('LICENSES_VIEW')) {
        const res = await fetchSubAdmin('/api/sub-admin/licenses');
        if (res.ok) setLicenses(await res.json());
      }
    } catch (err) {
      console.error('Failed to load sub-admin data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadScopedData();
    }
  }, [token]);

  // Actions
  const handleResolveTicket = async (ticketId: string) => {
    if (!ticketReplyText.trim()) return;
    try {
      const res = await fetch(`/api/sub-admin/tickets/${ticketId}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ replyText: ticketReplyText, status: 'RESOLVED' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update ticket');
      showNotification('success', 'Ticket updated and customer notified.');
      setTicketReplyText('');
      setSelectedTicket(null);
      loadScopedData();
    } catch (err: any) {
      showNotification('error', err.message);
    }
  };

  const handleApprovePayment = async (paymentId: string) => {
    try {
      const res = await fetch(`/api/sub-admin/payments/${paymentId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ notes: paymentApprovalNotes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to approve payment');
      showNotification('success', 'Offline payment approved & customer license extended!');
      setSelectedPaymentForApproval(null);
      loadScopedData();
    } catch (err: any) {
      showNotification('error', err.message);
    }
  };

  const handleToggleDevice = async (deviceId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'AUTHORIZED' ? 'REVOKED' : 'AUTHORIZED';
    try {
      const res = await fetch(`/api/sub-admin/devices/${deviceId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to change device status');
      showNotification('success', `Terminal marked as ${newStatus}.`);
      loadScopedData();
    } catch (err: any) {
      showNotification('error', err.message);
    }
  };

  const handleExtendTrial = async (licenseId: string) => {
    try {
      const res = await fetch(`/api/sub-admin/licenses/${licenseId}/extend-trial`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ days: 7 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to extend trial');
      showNotification('success', 'Customer trial successfully extended by 7 days.');
      loadScopedData();
    } catch (err: any) {
      showNotification('error', err.message);
    }
  };

  // If Not Logged In, Render Dedicated Sub-Admin Login
  if (!token || !subAdminUser) {
    return (
      <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-[#001F23] flex flex-col justify-center items-center p-4 sm:p-6 text-white font-sans relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-md w-full bg-[#002D32] border border-[#004850] rounded-3xl shadow-2xl p-6 sm:p-7 relative z-10">
          {/* Logo & Brand */}
          <div className="text-center mb-5">
            <div className="w-44 h-11 mx-auto mb-2.5 bg-black/40 rounded-xl px-3 py-1 flex items-center justify-center border border-teal-500/30">
              <img
                src="/pharmaseven-logo-white-transparent.png"
                alt="PHARMA SEVEN Logo"
                className="max-h-7 max-w-full object-contain"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-amber-300 text-xs font-bold uppercase tracking-wider mb-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Delegated Sub-Admin (Level 2)</span>
            </div>
            <p className="text-xs text-teal-200/70">
              Authorized operations portal for Customer Support, Finance, and Tech Operations.
            </p>
          </div>

          {loginError && (
            <div className="mb-3.5 p-2.5 bg-rose-500/20 border border-rose-500/40 rounded-xl text-rose-300 text-xs flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-teal-200 mb-1">Administrative Email</label>
              <input
                type="email"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                placeholder="Enter sub-admin email"
                autoComplete="username"
                required
                className="w-full px-4 py-2.5 bg-[#001F23] border border-[#004850] rounded-xl text-sm text-white placeholder:text-teal-200/40 focus:outline-hidden focus:border-[#16B8B0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-teal-200 mb-1">Administrative Password</label>
              <div className="relative">
                <input
                  type={showSubPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  className="w-full pl-4 pr-12 py-2.5 bg-[#001F23] border border-[#004850] rounded-xl text-sm text-white placeholder:text-teal-200/40 focus:outline-hidden focus:border-[#16B8B0]"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowSubPassword(!showSubPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-teal-300 hover:text-white cursor-pointer"
                >
                  {showSubPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 bg-[#008F91] hover:bg-[#16B8B0] text-white font-bold rounded-xl text-sm shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loginLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Authenticate Sub-Admin Portal</span>
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-[#004850] flex items-center justify-between text-[11px] text-teal-200/60">
            <button
              type="button"
              onClick={() => { window.location.hash = '#/login'; }}
              className="text-teal-300 hover:text-white underline cursor-pointer"
            >
              ← Store Login
            </button>
            <span>PHARMA SEVEN • CODESSEVEN</span>
          </div>
        </div>
      </div>
    );
  }

  // Logged-in Sub-Admin Dashboard View
  return (
    <div className="min-h-screen bg-[#F5FAFA] flex flex-col font-sans text-slate-900">
      {/* Top Administrative Bar */}
      <header className="bg-[#003F46] text-white px-3 sm:px-6 py-3 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-wrap">
          <div className="w-32 sm:w-40 h-9 sm:h-10 bg-black/30 rounded-xl px-2.5 py-1 flex items-center justify-center border border-teal-500/30 shrink-0">
            <img
              src="/pharmaseven-logo-white.jpg"
              alt="PHARMA SEVEN"
              className="max-h-7 sm:max-h-8 max-w-full object-contain"
            />
          </div>
          <div className="h-6 w-px bg-teal-600/40 hidden sm:block" />
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
              Sub-Admin Level 2
            </span>
            <span className="text-xs font-semibold text-teal-100">
              Role: <span className="text-white font-bold">{subAdminUser.subAdminRole}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 ml-auto">
          <div className="text-right hidden sm:block">
            <div className="text-xs font-bold text-white">{subAdminUser.fullName}</div>
            <div className="text-[10px] text-teal-200/70">{subAdminUser.email}</div>
          </div>
          <button
            onClick={loadScopedData}
            title="Refresh Data"
            className="p-2 bg-[#002D32] hover:bg-[#004850] rounded-lg text-teal-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Scopes Banner */}
      <div className="bg-[#002D32] text-teal-200 px-3 sm:px-6 py-2 border-b border-[#001F23] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Shield className="w-3.5 h-3.5 text-teal-400" />
          <span className="font-semibold text-teal-100">Cryptographically Enforced Scopes:</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {subAdminUser.permissionScopes.map(scope => (
              <span key={scope} className="px-2 py-0.5 bg-[#004850] text-teal-200 rounded text-[10px] font-mono">
                {scope}
              </span>
            ))}
          </div>
        </div>
        <span className="text-[11px] text-teal-300/80">Privilege Escalation Protection Active</span>
      </div>

      {/* Notification Toast */}
      {actionMsg && (
        <div
          className={`px-6 py-2.5 text-xs font-bold text-white shadow-md flex items-center justify-between ${
            actionMsg.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          <span>{actionMsg.text}</span>
          <button onClick={() => setActionMsg(null)} className="text-white hover:opacity-80">
            ×
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-slate-200 px-6 flex items-center gap-2 overflow-x-auto text-xs font-medium">
        {[
          { id: 'support', label: 'Support Desk', icon: LifeBuoy, scope: 'SUPPORT_TICKETS_VIEW', count: tickets.length },
          { id: 'payments', label: 'Finance & Payments', icon: CreditCard, scope: 'PAYMENTS_VIEW', count: payments.length },
          { id: 'devices', label: 'Hardware Terminals', icon: Laptop, scope: 'DEVICES_VIEW', count: devices.length },
          { id: 'licenses', label: 'License Desk', icon: KeyRound, scope: 'LICENSES_VIEW', count: licenses.length },
          { id: 'broadcasts', label: 'System Broadcasts', icon: Radio, scope: 'BROADCAST_VIEW' }
        ].map(tab => {
          const Icon = tab.icon;
          const isAllowed = hasScope(tab.scope);
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3.5 px-4 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                isActive
                  ? 'border-[#008F91] text-[#008F91] font-bold bg-teal-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              } ${!isAllowed ? 'opacity-50' : ''}`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {!isAllowed ? (
                <span className="px-1.5 py-0.2 bg-slate-200 text-slate-500 rounded text-[9px] font-mono">
                  Locked
                </span>
              ) : tab.count !== undefined ? (
                <span className="px-1.5 py-0.2 bg-teal-100 text-[#008F91] rounded-full text-[10px] font-bold">
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Workspace Body */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {/* Scope Barrier Guard: If user navigated to a tab they lack scope for */}
        {((activeTab === 'support' && !hasScope('SUPPORT_TICKETS_VIEW')) ||
          (activeTab === 'payments' && !hasScope('PAYMENTS_VIEW')) ||
          (activeTab === 'devices' && !hasScope('DEVICES_VIEW')) ||
          (activeTab === 'licenses' && !hasScope('LICENSES_VIEW')) ||
          (activeTab === 'broadcasts' && !hasScope('SUPPORT_TICKETS_VIEW') && !hasScope('BROADCAST_VIEW'))) ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center max-w-lg mx-auto mt-12 shadow-sm">
            <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-600">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Access Boundary Enforced</h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Your Sub-Admin account ({subAdminUser.subAdminRole}) has not been granted scope for this module by CODESSEVEN Root Super Admin.
              Privilege escalation is strictly forbidden.
            </p>
            <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-600 text-left">
              Current Scopes: {subAdminUser.permissionScopes.join(', ')}
            </div>
          </div>
        ) : (
          <>
            {/* 1. SUPPORT DESK */}
            {activeTab === 'support' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Customer Support Ticket Desk</h2>
                    <p className="text-xs text-slate-500">Triage issues across Retail, Wholesale, Hospital, and Manufacturing tenants</p>
                  </div>
                  <span className="px-3 py-1 bg-teal-50 border border-teal-200 rounded-lg text-xs font-semibold text-[#008F91]">
                    Open Tickets: {tickets.filter(t => t.status === 'OPEN').length}
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="p-3.5">Ticket ID</th>
                        <th className="p-3.5">Pharmacy / Business</th>
                        <th className="p-3.5">Sector</th>
                        <th className="p-3.5">Subject</th>
                        <th className="p-3.5">Priority</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tickets.map(ticket => (
                        <tr key={ticket.id} className="hover:bg-slate-50/70">
                          <td className="p-3.5 font-mono font-bold text-slate-900">{ticket.id}</td>
                          <td className="p-3.5">
                            <div className="font-semibold text-slate-900">{ticket.pharmacyName}</div>
                            <div className="text-[10px] text-slate-500">{ticket.contactPerson}</div>
                          </td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-mono text-slate-700">
                              {ticket.businessType}
                            </span>
                          </td>
                          <td className="p-3.5 max-w-xs truncate font-medium text-slate-800">{ticket.subject}</td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              ticket.priority === 'HIGH' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {ticket.priority}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              ticket.status === 'OPEN' ? 'bg-amber-500 text-white' : 'bg-emerald-600 text-white'
                            }`}>
                              {ticket.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => setSelectedTicket(ticket)}
                              className="px-3 py-1 bg-[#008F91] hover:bg-[#16B8B0] text-white rounded-lg font-bold text-[11px] transition-colors"
                            >
                              View / Reply
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Ticket Reply Modal */}
                {selectedTicket && (
                  <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                        <div>
                          <div className="text-xs font-bold text-teal-700">{selectedTicket.id} - {selectedTicket.businessType}</div>
                          <h3 className="text-base font-bold text-slate-900">{selectedTicket.subject}</h3>
                        </div>
                        <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-slate-700 text-lg">
                          ✕
                        </button>
                      </div>

                      <div className="space-y-3 mb-4 max-h-60 overflow-y-auto pr-1">
                        {selectedTicket.messages?.map((m: any, idx: number) => (
                          <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                            <div className="font-bold text-slate-800 mb-1">{m.sender}</div>
                            <div className="text-slate-600">{m.text}</div>
                            <div className="text-[10px] text-slate-400 mt-1">{new Date(m.time).toLocaleString()}</div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-700">Official Support Resolution / Reply</label>
                        <textarea
                          rows={3}
                          value={ticketReplyText}
                          onChange={e => setTicketReplyText(e.target.value)}
                          placeholder="Type your official CODESSEVEN support response..."
                          className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#008F91]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-slate-200">
                        <button
                          onClick={() => setSelectedTicket(null)}
                          className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleResolveTicket(selectedTicket.id)}
                          disabled={!hasScope('SUPPORT_TICKETS_RESOLVE')}
                          className="px-4 py-2 bg-[#008F91] hover:bg-[#16B8B0] text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Reply & Resolve Ticket</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. FINANCE & PAYMENTS */}
            {activeTab === 'payments' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Finance & Offline Payment Ledger</h2>
                    <p className="text-xs text-slate-500">Verify customer NEFT/Cheque transfers and unlock subscription licenses</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="p-3.5">Reference ID</th>
                        <th className="p-3.5">Tenant ID</th>
                        <th className="p-3.5">Plan</th>
                        <th className="p-3.5">Amount</th>
                        <th className="p-3.5">Mode</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5">Bank Ref</th>
                        <th className="p-3.5 text-right">Approval</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map(payment => (
                        <tr key={payment.id} className="hover:bg-slate-50/70">
                          <td className="p-3.5 font-mono font-bold text-slate-900">{payment.paymentReference}</td>
                          <td className="p-3.5 font-mono text-slate-600">{payment.tenantId}</td>
                          <td className="p-3.5 font-semibold text-slate-800">{payment.planId}</td>
                          <td className="p-3.5 font-bold text-slate-900">₹{Number(payment.amount).toLocaleString('en-IN')}</td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-mono">{payment.paymentMode}</span>
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              payment.paymentStatus === 'SUCCESS' || payment.paymentStatus === 'VERIFIED_OFFLINE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {payment.paymentStatus}
                            </span>
                          </td>
                          <td className="p-3.5 font-mono text-slate-500">{payment.bankReferenceNumber || '—'}</td>
                          <td className="p-3.5 text-right">
                            {payment.paymentStatus === 'PENDING' ? (
                              <button
                                onClick={() => setSelectedPaymentForApproval(payment)}
                                disabled={!hasScope('PAYMENTS_APPROVE')}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] transition-colors disabled:opacity-50"
                              >
                                Approve
                              </button>
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-semibold flex items-center justify-end gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Payment Approval Modal */}
                {selectedPaymentForApproval && (
                  <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
                      <h3 className="text-base font-bold text-slate-900 mb-2">Verify Offline Payment</h3>
                      <p className="text-xs text-slate-600 mb-4">
                        Confirming this offline payment will automatically extend the customer's subscription license by 365 days.
                      </p>

                      <div className="space-y-3 mb-4 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Order Ref:</span>
                          <span className="font-mono font-bold text-slate-900">{selectedPaymentForApproval.paymentReference}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Amount:</span>
                          <span className="font-bold text-slate-900">₹{selectedPaymentForApproval.amount}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Tenant:</span>
                          <span className="font-mono">{selectedPaymentForApproval.tenantId}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-700">Verification Notes</label>
                        <input
                          type="text"
                          value={paymentApprovalNotes}
                          onChange={e => setPaymentApprovalNotes(e.target.value)}
                          className="w-full p-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#008F91]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 mt-5">
                        <button
                          onClick={() => setSelectedPaymentForApproval(null)}
                          className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleApprovePayment(selectedPaymentForApproval.id)}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all"
                        >
                          Confirm & Extend License
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. HARDWARE TERMINALS */}
            {activeTab === 'devices' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Hardware Terminal Control</h2>
                    <p className="text-xs text-slate-500">Monitor active desktop & POS terminals across pharmacies</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="p-3.5">Device Fingerprint</th>
                        <th className="p-3.5">Device Name</th>
                        <th className="p-3.5">Tenant ID</th>
                        <th className="p-3.5">OS / Browser</th>
                        <th className="p-3.5">IP Address</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {devices.map(device => (
                        <tr key={device.id} className="hover:bg-slate-50/70">
                          <td className="p-3.5 font-mono font-bold text-slate-900">{device.deviceFingerprint}</td>
                          <td className="p-3.5 font-semibold text-slate-800">{device.deviceName}</td>
                          <td className="p-3.5 font-mono text-slate-600">{device.tenantId}</td>
                          <td className="p-3.5 text-slate-600">{device.operatingSystem} ({device.browser})</td>
                          <td className="p-3.5 font-mono text-slate-500">{device.ipAddress}</td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              device.status === 'AUTHORIZED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}>
                              {device.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => handleToggleDevice(device.id, device.status)}
                              disabled={!hasScope('DEVICES_REVOKE')}
                              className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors disabled:opacity-50 ${
                                device.status === 'AUTHORIZED'
                                  ? 'bg-rose-100 hover:bg-rose-200 text-rose-700'
                                  : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-700'
                              }`}
                            >
                              {device.status === 'AUTHORIZED' ? 'Revoke Device' : 'Re-Authorize'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4. LICENSE DESK */}
            {activeTab === 'licenses' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">License Support Desk</h2>
                    <p className="text-xs text-slate-500">Provide 7-day trial extensions for customer accounts</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="p-3.5">License ID</th>
                        <th className="p-3.5">Tenant ID</th>
                        <th className="p-3.5">Plan Code</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5">Expiry Date</th>
                        <th className="p-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {licenses.map(lic => (
                        <tr key={lic.id} className="hover:bg-slate-50/70">
                          <td className="p-3.5 font-mono font-bold text-slate-900">{lic.licenseId}</td>
                          <td className="p-3.5 font-mono text-slate-600">{lic.tenantId}</td>
                          <td className="p-3.5 font-semibold text-slate-800">{lic.planCode}</td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">
                              {lic.status}
                            </span>
                          </td>
                          <td className="p-3.5 font-mono text-slate-600">
                            {new Date(lic.expiryDate).toLocaleDateString()}
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => handleExtendTrial(lic.id)}
                              className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold text-[11px] transition-colors"
                            >
                              +7 Days Trial Extension
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 5. SYSTEM BROADCASTS */}
            {activeTab === 'broadcasts' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Platform Emergency Broadcasts</h2>
                  <p className="text-xs text-slate-500">Live regulatory and system notifications sent by CODESSEVEN Root Super Admin</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                      <Radio className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold rounded text-[10px]">CRITICAL</span>
                        <span className="text-xs font-bold text-slate-800">CDSCO Good Distribution & Manufacturing Practices 2026</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Mandatory serial lot verification active for all Manufacturers, Super Stockists, and Wholesale Distributors.
                        Please ensure tenant verification desks guide callers to refresh their local offline snapshot cache.
                      </p>
                      <div className="text-[10px] text-slate-400 mt-2 font-mono">Dispatched by CODESSEVEN Root Super Admin</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
