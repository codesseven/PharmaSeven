// PHARMA SEVEN - Enterprise Administration & Staff Control Center
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Users,
  ShieldCheck,
  Plus,
  CheckCircle2,
  FileText,
  Lock,
  X,
  Search,
  Laptop,
  Printer,
  UserPlus,
  Sliders,
  Download,
  Edit2,
  KeyRound,
  Power,
  Save,
  RotateCcw,
  Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { escapeHtml, sanitizeCsvCell } from '../utils/securityHelpers';
import type { User, Role } from '../types';

const DEFAULT_RBAC_MATRIX: { key: string; module: string; roles: string[] }[] = [
  { key: 'pos', module: 'Fast POS Counter Billing (F2)', roles: ['Owner', 'Branch Manager', 'Pharmacist', 'Billing Staff'] },
  { key: 'compliance', module: 'Schedule H / H1 Narcotic Dispensing', roles: ['Owner', 'Branch Manager', 'Pharmacist'] },
  { key: 'purchases', module: 'Stock Inward & Purchase Entry', roles: ['Owner', 'Branch Manager', 'Inventory Manager', 'Accountant'] },
  { key: 'medicines', module: 'Medicine & Master Formulation Edit', roles: ['Owner', 'Branch Manager', 'Pharmacist', 'Inventory Manager'] },
  { key: 'batches', module: 'Batch Expiry Quarantine & Write-off', roles: ['Owner', 'Branch Manager', 'Pharmacist', 'Inventory Manager'] },
  { key: 'accounts', module: 'GSTR-1 Tax Ledger & Balance Sheet', roles: ['Owner', 'Branch Manager', 'Accountant'] },
  { key: 'discount_override', module: 'Manual Price Discount Override (>10%)', roles: ['Owner', 'Branch Manager'] },
  { key: 'admin', module: 'Staff Enrollment, Settings & Policies', roles: ['Owner'] }
];

export const AdminManagementPage: React.FC = () => {
  const { refreshPolicies } = useAuth();
  const [activeTab, setActiveTab] = useState<'staff' | 'rbac' | 'terminals' | 'security' | 'logs'>('staff');

  // Staff, Terminal, Security Policies & Audit Logs State (Loaded from PostgreSQL)
  const [staffList, setStaffList] = useState<User[]>([]);
  const [terminals, setTerminals] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingPolicies, setIsSavingPolicies] = useState(false);
  const [policiesUpdatedAt, setPoliciesUpdatedAt] = useState<string | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => {
      setStatusBanner(prev => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // RBAC Matrix State (persisted via /api/tenant/policies)
  const [rbacRows, setRbacRows] = useState<{ key: string; module: string; roles: string[] }[]>(DEFAULT_RBAC_MATRIX);

  // Policy States (loaded & saved via /api/tenant/policies)
  const [policy2FA, setPolicy2FA] = useState(true);
  const [policyAutoLock, setPolicyAutoLock] = useState('15');
  const [policyMandatoryH1Doc, setPolicyMandatoryH1Doc] = useState(true);
  const [policyBlindCashClosing, setPolicyBlindCashClosing] = useState(true);
  const [policyManagerDiscountOverride, setPolicyManagerDiscountOverride] = useState(true);

  const loadAdminData = async () => {
    try {
      const [sRes, tRes, lRes, pRes] = await Promise.all([
        fetch('/api/tenant/staff'),
        fetch('/api/tenant/terminals'),
        fetch('/api/tenant/audit-logs'),
        fetch('/api/tenant/policies')
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (Array.isArray(sData)) setStaffList(sData);
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        if (Array.isArray(tData)) setTerminals(tData);
      }
      if (lRes.ok) {
        const lData = await lRes.json();
        if (Array.isArray(lData)) setActivityLogs(lData);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setPolicy2FA(Boolean(pData.policy2FA ?? true));
        setPolicyAutoLock(String(pData.policyAutoLock ?? '15'));
        setPolicyMandatoryH1Doc(Boolean(pData.policyMandatoryH1Doc ?? true));
        setPolicyBlindCashClosing(Boolean(pData.policyBlindCashClosing ?? true));
        setPolicyManagerDiscountOverride(Boolean(pData.policyManagerDiscountOverride ?? true));
        if (pData.updatedAt) setPoliciesUpdatedAt(pData.updatedAt);
        if (pData.rbacOverrides && typeof pData.rbacOverrides === 'object') {
          setRbacRows(
            DEFAULT_RBAC_MATRIX.map(row => ({
              ...row,
              roles: Array.isArray(pData.rbacOverrides[row.key])
                ? Array.from(new Set(['Owner', ...pData.rbacOverrides[row.key]]))
                : row.roles
            }))
          );
        }
      }
    } catch (err) {
      console.error('Failed to load admin management data:', err);
    }
  };

  React.useEffect(() => {
    loadAdminData();
  }, []);

  useRealtimeRefresh(['admin', 'settings', 'branches', 'superadmin'], loadAdminData);

  // Modals & Forms
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<User | null>(null);
  const [resetPinTarget, setResetPinTarget] = useState<User | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [isPairTerminalOpen, setIsPairTerminalOpen] = useState(false);

  // Search & Filter
  const [staffSearch, setStaffSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [logCategoryFilter, setLogCategoryFilter] = useState('ALL');

  // Form States: New Staff Member
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<Role>('Pharmacist');
  const [newStaffRegNo, setNewStaffRegNo] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('1234');

  // Form States: Edit Staff Member
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffPhone, setEditStaffPhone] = useState('');
  const [editStaffRole, setEditStaffRole] = useState<Role>('Pharmacist');
  const [editStaffRegNo, setEditStaffRegNo] = useState('');

  // Form States: New Terminal
  const [newTermName, setNewTermName] = useState('');
  const [newTermType, setNewTermType] = useState('DESKTOP_POS');
  const [newTermPrinter, setNewTermPrinter] = useState('EPSON TM-T82X (80mm USB)');

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName || !newStaffEmail) return;

    try {
      const res = await fetch('/api/tenant/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newStaffName,
          email: newStaffEmail,
          phone: newStaffPhone,
          role: newStaffRole,
          branchId: 'BR-001',
          regNo: newStaffRegNo || undefined,
          pin: newStaffPin
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showToast('error', err?.message || 'Failed to enroll staff member.');
        return;
      }
      setIsAddStaffOpen(false);
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPhone('');
      setNewStaffRegNo('');
      setNewStaffPin('1234');
      showToast('success', 'Staff member enrolled and saved to PHARMA SEVEN Cloud.');
      await loadAdminData();
    } catch {
      showToast('error', 'Network error while creating staff member.');
    }
  };

  const openEditStaffModal = (u: User) => {
    setEditingStaff(u);
    setEditStaffName(u.name);
    setEditStaffPhone(u.phone || '');
    setEditStaffRole(u.role);
    setEditStaffRegNo(u.regNo || '');
  };

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    try {
      const res = await fetch(`/api/tenant/staff/${editingStaff.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editStaffName,
          phone: editStaffPhone,
          role: editStaffRole,
          regNo: editStaffRegNo
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showToast('error', err?.message || 'Failed to update staff member.');
        return;
      }
      setEditingStaff(null);
      showToast('success', 'Staff profile and role updated in database.');
      await loadAdminData();
    } catch {
      showToast('error', 'Network error while updating staff profile.');
    }
  };

  const handleResetPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPinTarget || resetPinValue.trim().length < 4) {
      showToast('error', 'PIN / Password must be at least 4 characters.');
      return;
    }
    try {
      const res = await fetch(`/api/tenant/staff/${resetPinTarget.id}/reset-pin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: resetPinValue.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', data?.message || 'Failed to reset PIN.');
        return;
      }
      setResetPinTarget(null);
      setResetPinValue('');
      showToast('success', data?.message || 'Staff POS PIN / Password updated.');
      await loadAdminData();
    } catch {
      showToast('error', 'Network error while resetting staff PIN.');
    }
  };

  const handleToggleStaffStatus = async (id: string) => {
    try {
      const res = await fetch(`/api/tenant/staff/${id}/toggle`, { method: 'PATCH' });
      if (res.ok) {
        showToast('success', 'Staff account status updated.');
        await loadAdminData();
      }
    } catch {
      showToast('error', 'Failed to toggle staff status.');
    }
  };

  const handlePairTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermName) return;

    try {
      const res = await fetch('/api/tenant/terminals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTermName,
          deviceType: newTermType,
          printerStatus: newTermPrinter
        })
      });
      if (res.ok) {
        setIsPairTerminalOpen(false);
        setNewTermName('');
        showToast('success', 'POS billing station paired & authorized.');
        await loadAdminData();
      } else {
        const err = await res.json().catch(() => null);
        showToast('error', err?.message || 'Failed to pair terminal.');
      }
    } catch {
      showToast('error', 'Network error while pairing terminal.');
    }
  };

  const handleToggleTerminalStatus = async (termId: string) => {
    try {
      const res = await fetch(`/api/tenant/terminals/${termId}/toggle`, { method: 'PATCH' });
      if (res.ok) {
        showToast('success', 'Terminal station status updated.');
        await loadAdminData();
      }
    } catch {
      showToast('error', 'Failed to toggle terminal status.');
    }
  };

  const handleTestTerminalPrint = async (term: any) => {
    try {
      const res = await fetch(`/api/tenant/terminals/${term.id}/test-print`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const win = window.open('', '_blank', 'width=360,height=480');
        if (win) {
          win.document.write(`
            <html><head><title>80mm Test Slip - ${escapeHtml(term.name)}</title>
            <style>body{font-family:monospace;padding:16px;font-size:12px;max-width:300px;margin:auto;}h2{text-align:center;margin:0 0 6px;}hr{border:none;border-top:1px dashed #333;margin:10px 0;}</style>
            </head><body>
            <h2>PHARMA SEVEN</h2>
            <div style="text-align:center;font-weight:bold;">${escapeHtml(data.storeName || 'Pharmacy Counter')}</div>
            <hr/>
            <div><b>Station:</b> ${escapeHtml(term.name)}</div>
            <div><b>Terminal ID:</b> ${escapeHtml(term.id)}</div>
            <div><b>Printer:</b> ${escapeHtml(term.printerStatus)}</div>
            <div><b>Status:</b> ${escapeHtml(term.status)}</div>
            <div><b>Timestamp:</b> ${escapeHtml(data.printedAt || new Date().toLocaleString('en-IN'))}</div>
            <hr/>
            <div style="text-align:center;">80mm Thermal Alignment Verified OK</div>
            </body></html>
          `);
          win.document.close();
          win.focus();
          win.print();
        }
        showToast('success', `Test print dispatched for ${term.name} & logged in Audit Trail.`);
        await loadAdminData();
      }
    } catch {
      showToast('error', 'Failed to trigger test print.');
    }
  };

  const toggleRbacPermission = (moduleKey: string, roleName: string) => {
    if (roleName === 'Owner') return;
    setRbacRows(prev =>
      prev.map(row => {
        if (row.key !== moduleKey) return row;
        const exists = row.roles.includes(roleName);
        return {
          ...row,
          roles: exists ? row.roles.filter(r => r !== roleName) : [...row.roles, roleName]
        };
      })
    );
  };

  const handleSaveAllPolicies = async (customRbacRows?: typeof rbacRows) => {
    setIsSavingPolicies(true);
    try {
      const targetRows = customRbacRows || rbacRows;
      const rbacOverrides: Record<string, string[]> = {};
      targetRows.forEach(r => {
        rbacOverrides[r.key] = r.roles;
      });

      const res = await fetch('/api/tenant/policies', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          policy2FA,
          policyAutoLock,
          policyMandatoryH1Doc,
          policyBlindCashClosing,
          policyManagerDiscountOverride,
          rbacOverrides
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', data?.message || 'Failed to save security policies.');
        return;
      }
      if (data.updatedAt) setPoliciesUpdatedAt(data.updatedAt);
      localStorage.setItem('tenant_security_policies', JSON.stringify({
        policy2FA,
        policyAutoLock,
        policyMandatoryH1Doc,
        policyBlindCashClosing,
        policyManagerDiscountOverride
      }));
      showToast('success', 'Security policies & RBAC permissions saved to PHARMA SEVEN Cloud.');
      await refreshPolicies();
      await loadAdminData();
    } catch {
      showToast('error', 'Network error while saving policies.');
    } finally {
      setIsSavingPolicies(false);
    }
  };

  const handleDeleteStaff = async (u: User) => {
    try {
      const res = await fetch(`/api/tenant/staff/${u.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', data?.message || 'Failed to delete staff member.');
        return;
      }
      showToast('success', data?.message || 'Staff account removed.');
      await loadAdminData();
    } catch {
      showToast('error', 'Network error while removing staff member.');
    }
  };

  const handleExportAuditCsv = () => {
    const headers = ['Log ID', 'Timestamp', 'Action', 'Category', 'Severity', 'Actor', 'IP Address', 'Details'];
    const rows = filteredLogs.map(l =>
      [l.id, l.time, l.action, l.category, l.severity, l.user, l.ip, l.details].map(sanitizeCsvCell).join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmaseven-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', `Exported ${filteredLogs.length} audit log records to CSV.`);
  };

  // Filtered Staff
  const filteredStaff = staffList.filter(s => {
    const q = (staffSearch || '').toLowerCase();
    const name = (s.name || '').toLowerCase();
    const email = (s.email || '').toLowerCase();
    const regNo = (s.regNo || '').toLowerCase();
    const matchesSearch = name.includes(q) || email.includes(q) || regNo.includes(q);
    const matchesRole = roleFilter === 'ALL' || s.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  // Filtered Audit Logs
  const filteredLogs = activityLogs.filter(log => {
    const q = (logSearch || '').toLowerCase();
    const matchesSearch =
      !q ||
      (log.action || '').toLowerCase().includes(q) ||
      (log.user || '').toLowerCase().includes(q) ||
      (log.details || '').toLowerCase().includes(q) ||
      (log.id || '').toLowerCase().includes(q);
    const matchesCategory = logCategoryFilter === 'ALL' || (log.category || '').toUpperCase() === logCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 font-sans">
      {/* Top Organization Header */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-6 rounded-3xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-3 py-0.5 rounded-full bg-teal-500/20 text-teal-200 border border-teal-400/30 text-[10px] font-bold uppercase tracking-wider">
              Store Administration Hub
            </span>
            <span className="text-xs text-teal-200">• Enterprise RBAC Control</span>
          </div>
          <h1 className="text-xl font-bold">Store Administration &amp; Staff Control</h1>
          <p className="text-xs text-teal-100/80 mt-1 max-w-2xl">
            Assign statutory pharmacy roles (KSPC/MMC), enforce security policies, pair POS hardware, and inspect real-time audit logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 relative z-10">
          <button
            onClick={() => setIsAddStaffOpen(true)}
            className="px-4 py-2.5 bg-white hover:bg-slate-50 text-[#003F46] rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4 text-[#008F91]" />
            <span>Enroll Staff Member</span>
          </button>
        </div>
      </div>

      {/* Status Notification Toast */}
      {statusBanner && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center justify-between shadow-xs ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button onClick={() => setStatusBanner(null)} className="p-1 hover:opacity-75">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Enrolled Staff</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900">{staffList.filter(s => s.active !== false).length} Active</div>
            <div className="text-[11px] text-blue-700 font-semibold mt-0.5">
              {staffList.filter(s => s.role === 'Pharmacist').length} Registered Pharmacists
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>POS Billing Stations</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Laptop className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-emerald-600">{terminals.length} Terminals</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {terminals.filter(t => t.status === 'ONLINE').length} Online Stations
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Security Compliance</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900">100% Policy</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">2FA &amp; Schedule H1 Active</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Audit Trail Events</span>
            <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900">{activityLogs.length} Logs</div>
            <div className="text-[11px] text-teal-700 font-semibold mt-0.5">Immutable Activity Record</div>
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-1.5 flex items-center gap-1 overflow-x-auto text-xs font-semibold scrollbar-thin">
        {[
          { id: 'staff', label: 'Staff & Pharmacists', icon: Users, count: staffList.length },
          { id: 'rbac', label: 'RBAC Permission Matrix', icon: Sliders },
          { id: 'terminals', label: 'Counter Stations & Hardware', icon: Laptop, count: terminals.length },
          { id: 'security', label: 'Security & Session Policies', icon: Lock },
          { id: 'logs', label: 'Audit & Activity Trail', icon: FileText, count: activityLogs.length }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#008F91] text-white shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={`px-2 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-teal-900/40 text-white' : 'bg-slate-100 text-slate-700 font-bold'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================================================================== */}
      {/* 1. STAFF & PHARMACISTS TAB */}
      {/* ==================================================================== */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff by name, email, or reg #..."
                value={staffSearch}
                onChange={e => setStaffSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-slate-500 font-semibold shrink-0">Filter by Role:</span>
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 focus:outline-hidden bg-white"
              >
                <option value="ALL">All Roles ({staffList.length})</option>
                <option value="Owner">Store Owner</option>
                <option value="Pharmacist">Registered Pharmacist</option>
                <option value="Billing Staff">Billing Cashier</option>
                <option value="Branch Manager">Store Manager</option>
                <option value="Inventory Manager">Inventory Manager</option>
                <option value="Accountant">Accountant / Finance</option>
              </select>
            </div>
          </div>

          {/* Staff Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3.5">Staff Member</th>
                  <th className="p-3.5">Designated Role</th>
                  <th className="p-3.5">Pharmacy Council Reg #</th>
                  <th className="p-3.5">Contact Phone</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-teal-100 text-[#008F91] font-bold flex items-center justify-center text-xs">
                          {(u.name || 'U').split(' ').filter(Boolean).map(n => n[0]).slice(0, 2).join('') || 'U'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        u.role === 'Pharmacist'
                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                          : u.role === 'Billing Staff'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : u.role === 'Branch Manager'
                          ? 'bg-purple-50 text-purple-800 border-purple-200'
                          : 'bg-teal-50 text-teal-800 border-teal-200'
                      }`}>
                        {u.role === 'Branch Manager' ? 'Store Manager' : u.role}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono">
                      {u.regNo ? (
                        <div className="flex items-center gap-1 text-teal-800 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                          <span>{u.regNo}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-3.5 text-slate-600">{u.phone}</td>
                    <td className="p-3.5">
                      <button
                        onClick={() => handleToggleStaffStatus(u.id)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                          u.active
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {u.active ? '● Active' : '○ Suspended'}
                      </button>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditStaffModal(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetPinTarget(u);
                            setResetPinValue('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Reset PIN</span>
                        </button>
                        {u.role !== 'Owner' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                            title="Remove staff account"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. RBAC PERMISSION MATRIX TAB */}
      {/* ==================================================================== */}
      {activeTab === 'rbac' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Enterprise Role-Based Access Control (RBAC) Matrix</h3>
              <p className="text-xs text-slate-500">Toggle role permissions below and save to persist statutory access policies in PHARMA SEVEN Cloud.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRbacRows(DEFAULT_RBAC_MATRIX)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                disabled={isSavingPolicies}
                onClick={() => handleSaveAllPolicies(rbacRows)}
                className="px-3.5 py-1.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingPolicies ? 'Saving...' : 'Save RBAC Matrix'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3.5">ERP Module / Capability</th>
                  <th className="p-3.5 text-center">Owner</th>
                  <th className="p-3.5 text-center">Store Manager</th>
                  <th className="p-3.5 text-center">Pharmacist</th>
                  <th className="p-3.5 text-center">Billing Cashier</th>
                  <th className="p-3.5 text-center">Inventory Manager</th>
                  <th className="p-3.5 text-center">Accountant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {rbacRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/70">
                    <td className="p-3.5 font-bold text-slate-900">{row.module}</td>
                    <td className="p-3.5 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                        ✓ Full
                      </span>
                    </td>
                    {(['Branch Manager', 'Pharmacist', 'Billing Staff', 'Inventory Manager', 'Accountant'] as const).map(roleCol => {
                      const granted = row.roles.includes(roleCol);
                      return (
                        <td key={roleCol} className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => toggleRbacPermission(row.key, roleCol)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                              granted
                                ? 'bg-teal-50 text-[#008F91] border-teal-200 hover:bg-teal-100'
                                : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {granted ? '✓ Granted' : '— Blocked'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. COUNTER TERMINALS & HARDWARE TAB */}
      {/* ==================================================================== */}
      {activeTab === 'terminals' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Authorized Billing Stations &amp; Hardware</h3>
              <p className="text-xs text-slate-500">Manage paired POS desktop clients, receipt printers, and barcode scanners</p>
            </div>
            <button
              onClick={() => setIsPairTerminalOpen(true)}
              className="px-3.5 py-2 bg-[#008F91] hover:bg-[#16B8B0] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Pair New Counter Station</span>
            </button>
          </div>

          {terminals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#008F91] flex items-center justify-center mx-auto">
                <Laptop className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900">No Billing Terminals Paired Yet</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Pair your counter PC, 80mm thermal receipt printer, and barcode scanner to track station status and test printing.
                </p>
              </div>
              <button
                onClick={() => setIsPairTerminalOpen(true)}
                className="px-4 py-2 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Pair First Counter Station</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {terminals.map(term => (
                <div key={term.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                          {term.id.slice(0, 8).toUpperCase()}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900 mt-1">{term.name}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleTerminalStatus(term.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                          term.status === 'ONLINE'
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                        title="Click to toggle Online / Offline status"
                      >
                        <Power className="w-2.5 h-2.5" />
                        <span>{term.status}</span>
                      </button>
                    </div>

                    <div className="space-y-2 text-xs text-slate-600 mb-4">
                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-slate-500">IP Address:</span>
                          <span className="font-bold text-slate-800">{term.ip}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Operating System:</span>
                          <span className="text-slate-700 truncate max-w-[140px]">{term.os}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1 text-slate-700 font-medium">
                        <Printer className="w-4 h-4 text-[#008F91] shrink-0" />
                        <span className="truncate">{term.printerStatus}</span>
                      </div>

                      <div className="flex items-center gap-2 text-slate-700 font-medium">
                        <Laptop className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="truncate">{term.scannerStatus}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-400 font-mono text-[10px] truncate">Active: {term.lastActive}</span>
                    <button
                      type="button"
                      onClick={() => handleTestTerminalPrint(term)}
                      className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-[#008F91] rounded-lg font-bold text-[11px] transition-colors shrink-0 cursor-pointer"
                    >
                      Test 80mm Print
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. SECURITY & SESSION POLICIES TAB */}
      {/* ==================================================================== */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-2xl mx-auto space-y-5 text-xs">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 flex-wrap">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#008F91]" />
              <div>
                <h3 className="font-bold text-base text-slate-900">Security &amp; Statutory Compliance Policies</h3>
                <p className="text-slate-500 text-[11px]">
                  Enforce authentication, inactivity timeouts and price override controls
                  {policiesUpdatedAt ? ` • Last saved: ${policiesUpdatedAt}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSavingPolicies}
              onClick={() => handleSaveAllPolicies()}
              className="px-4 py-2 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingPolicies ? 'Saving...' : 'Save Policies'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold text-slate-800">Two-Factor Authentication (2FA)</p>
                <p className="text-[11px] text-slate-500">Require 6-digit OTP code on email/SMS for all Pharmacist &amp; Admin logins</p>
              </div>
              <button
                onClick={() => setPolicy2FA(!policy2FA)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${policy2FA ? 'bg-[#008F91] justify-end' : 'bg-slate-300 justify-start'}`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold text-slate-800">POS Counter Inactivity Auto-Lock</p>
                <p className="text-[11px] text-slate-500">Lock cashier terminal to prevent unauthorized counter transactions</p>
              </div>
              <select
                value={policyAutoLock}
                onChange={e => setPolicyAutoLock(e.target.value)}
                className="p-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
              >
                <option value="5">5 Minutes</option>
                <option value="15">15 Minutes (Default)</option>
                <option value="30">30 Minutes</option>
                <option value="0">Disabled</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold text-slate-800">Mandatory Doctor Registration for Schedule H/H1</p>
                <p className="text-[11px] text-slate-500">Blocks checkout if doctor registration number is missing for scheduled drugs</p>
              </div>
              <button
                onClick={() => setPolicyMandatoryH1Doc(!policyMandatoryH1Doc)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${policyMandatoryH1Doc ? 'bg-[#008F91] justify-end' : 'bg-slate-300 justify-start'}`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold text-slate-800">Blind Cash Register Closing</p>
                <p className="text-[11px] text-slate-500">Cashiers must input physical notes counted without seeing system totals</p>
              </div>
              <button
                onClick={() => setPolicyBlindCashClosing(!policyBlindCashClosing)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${policyBlindCashClosing ? 'bg-[#008F91] justify-end' : 'bg-slate-300 justify-start'}`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="font-bold text-slate-800">Manager Passcode for Discounts &gt; 10%</p>
                <p className="text-[11px] text-slate-500">Requires supervisor PIN prompt during checkout for custom discount rates</p>
              </div>
              <button
                onClick={() => setPolicyManagerDiscountOverride(!policyManagerDiscountOverride)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${policyManagerDiscountOverride ? 'bg-[#008F91] justify-end' : 'bg-slate-300 justify-start'}`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. AUDIT & ACTIVITY TRAIL TAB */}
      {/* ==================================================================== */}
      {activeTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Immutable System Audit Trail</h3>
              <p className="text-xs text-slate-500">Live PHARMA SEVEN Cloud stream of staff, security, hardware, and inventory events</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={e => setLogSearch(e.target.value)}
                  placeholder="Filter logs..."
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-[#008F91] focus:outline-hidden w-44"
                />
              </div>
              <select
                value={logCategoryFilter}
                onChange={e => setLogCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Categories</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SECURITY">SECURITY</option>
                <option value="HARDWARE">HARDWARE</option>
                <option value="POS">POS</option>
                <option value="INVENTORY">INVENTORY</option>
              </select>
              <button
                type="button"
                onClick={handleExportAuditCsv}
                className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-[#008F91] font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No audit records match your filter.</div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="p-4 flex items-start justify-between hover:bg-slate-50/70 transition-colors gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">{log.action}</span>
                      <span className="font-mono text-[10px] text-slate-400">({log.id})</span>
                      <span className={`px-2 py-0.2 rounded text-[9px] font-bold ${
                        log.severity === 'WARNING' ? 'bg-amber-100 text-amber-800' : 'bg-teal-50 text-teal-800'
                      }`}>
                        {log.category}
                      </span>
                    </div>
                    <p className="text-slate-600 break-all">{log.details}</p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span>Actor: <strong className="text-teal-800">{log.user}</strong></span>
                      <span>IP: <code className="font-mono">{log.ip}</code></span>
                    </div>
                  </div>

                  <span className="text-[11px] text-slate-400 font-mono shrink-0">{log.time}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: ENROLL STAFF MEMBER */}
      {/* ==================================================================== */}
      {isAddStaffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Enroll Staff &amp; Assign Role</h3>
                <p className="text-[11px] text-teal-200/80">Configure statutory pharmacist license &amp; credentials</p>
              </div>
              <button onClick={() => setIsAddStaffOpen(false)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Staff Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh S. Patil, B.Pharm"
                  value={newStaffName}
                  onChange={e => setNewStaffName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="ramesh@pharmacy.com"
                    value={newStaffEmail}
                    onChange={e => setNewStaffEmail(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    placeholder="+91 98..."
                    value={newStaffPhone}
                    onChange={e => setNewStaffPhone(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Role</label>
                  <select
                    value={newStaffRole}
                    onChange={e => setNewStaffRole(e.target.value as Role)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] bg-white font-bold text-slate-800"
                  >
                    <option value="Pharmacist">Registered Pharmacist</option>
                    <option value="Billing Staff">Billing Cashier</option>
                    <option value="Branch Manager">Store Manager</option>
                    <option value="Inventory Manager">Inventory Manager</option>
                    <option value="Accountant">Accountant / Finance</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Initial Login PIN / Password *</label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    placeholder="e.g. 1234 or Pharma@123"
                    value={newStaffPin}
                    onChange={e => setNewStaffPin(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold focus:border-[#008F91] focus:bg-white"
                  />
                </div>
              </div>

              {newStaffRole === 'Pharmacist' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State Pharmacy Council Reg # (Mandatory for Rx)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KSPC/2021/88910 or MMC-44912"
                    value={newStaffRegNo}
                    onChange={e => setNewStaffRegNo(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold focus:border-[#008F91] focus:bg-white"
                  />
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddStaffOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#16B8B0] rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Enroll Staff</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 3: PAIR NEW POS COUNTER STATION */}
      {/* ==================================================================== */}
      {isPairTerminalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Pair POS Counter Station</h3>
                <p className="text-[11px] text-teal-200/80">Authorize billing terminal with thermal printer link</p>
              </div>
              <button onClick={() => setIsPairTerminalOpen(false)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePairTerminal} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Station Counter Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Counter 3 - OTC Express Billing"
                  value={newTermName}
                  onChange={e => setNewTermName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Terminal Hardware Type</label>
                  <select
                    value={newTermType}
                    onChange={e => setNewTermType(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl bg-white font-medium"
                  >
                    <option value="DESKTOP_POS">Desktop Counter (Windows / Mac)</option>
                    <option value="TABLET_POS">Touchscreen Tablet (Android / iPad)</option>
                    <option value="HANDHELD">Warehouse Handheld Imager</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Receipt Printer Model</label>
                  <select
                    value={newTermPrinter}
                    onChange={e => setNewTermPrinter(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl bg-white font-medium"
                  >
                    <option value="EPSON TM-T82X (80mm USB)">EPSON TM-T82X (80mm USB)</option>
                    <option value="TVS RP-3200 Star (80mm LAN)">TVS RP-3200 Star (80mm LAN)</option>
                    <option value="Bluetooth Thermal 58mm">Bluetooth Thermal 58mm</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-800 text-[11px] leading-relaxed">
                After pairing, this station will receive an offline HMAC token to allow uninterrupted POS checkout even during internet outages.
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPairTerminalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#16B8B0] rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <Laptop className="w-4 h-4" />
                  <span>Authorize Station</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 4: EDIT STAFF MEMBER */}
      {/* ==================================================================== */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Edit Staff Profile &amp; Role</h3>
                <p className="text-[11px] text-teal-200/80 truncate max-w-[260px]">{editingStaff.email}</p>
              </div>
              <button onClick={() => setEditingStaff(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStaff} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editStaffName}
                  onChange={e => setEditStaffName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={editStaffRole}
                    onChange={e => setEditStaffRole(e.target.value as Role)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl bg-white font-bold text-slate-800"
                  >
                    <option value="Owner">Store Owner</option>
                    <option value="Pharmacist">Registered Pharmacist</option>
                    <option value="Billing Staff">Billing Cashier</option>
                    <option value="Branch Manager">Store Manager</option>
                    <option value="Inventory Manager">Inventory Manager</option>
                    <option value="Accountant">Accountant / Finance</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={editStaffPhone}
                    onChange={e => setEditStaffPhone(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#008F91] focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Council / Staff Reg #</label>
                <input
                  type="text"
                  value={editStaffRegNo}
                  onChange={e => setEditStaffRegNo(e.target.value)}
                  placeholder="e.g. MSPC/2021/88910"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:border-[#008F91] focus:bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#16B8B0] rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 5: RESET STAFF PIN / PASSWORD */}
      {/* ==================================================================== */}
      {resetPinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Reset POS PIN / Password</h3>
                <p className="text-[11px] text-teal-200/80">{resetPinTarget.name}</p>
              </div>
              <button onClick={() => setResetPinTarget(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPinSubmit} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New POS PIN / Login Password *</label>
                <input
                  type="text"
                  required
                  minLength={4}
                  autoFocus
                  value={resetPinValue}
                  onChange={e => setResetPinValue(e.target.value)}
                  placeholder="Enter min 4 characters (e.g. 5678)"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold focus:border-[#008F91] focus:bg-white"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  This updates the live login credential for <span className="font-semibold">{resetPinTarget.email}</span> immediately.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetPinTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#16B8B0] rounded-xl shadow-md transition-all flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Update PIN</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
