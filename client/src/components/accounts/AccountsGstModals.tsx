// PHARMA SEVEN - Accounts & GST Interactive Double-Entry & Governance Modals
// A Product by CODESSEVEN | Theme: #003F46 Dark Teal, #008F91 Primary Teal

import React, { useState } from 'react';
import { X, Plus, Trash2, CheckCircle2, AlertTriangle, Save } from 'lucide-react';

export const formatInr = (val: number | string | undefined): string => {
  const n = Number(val) || 0;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const exportTableToCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// 1. NEW LEDGER ACCOUNT MODAL
export const NewLedgerAccountModal: React.FC<{
  isOpen: boolean;
  groups: any[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ isOpen, groups, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [groupId, setGroupId] = useState('');
  const [openingBalance, setOpeningBalance] = useState(0);
  const [openingType, setOpeningType] = useState<'DR' | 'CR'>('DR');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const selectedGroup = groups.find((g) => g.id === (groupId || groups[0]?.id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/accounts/coa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          code: code || undefined,
          groupId: groupId || groups[0]?.id,
          nature: selectedGroup?.nature || 'EXPENSE',
          openingBalance: Number(openingBalance) || 0,
          openingType
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.message || 'Unable to create ledger account.');
        setSaving(false);
        return;
      }
      setName('');
      setCode('');
      setOpeningBalance(0);
      onCreated();
      onClose();
    } catch {
      alert('Network error while creating ledger account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
        <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
          <h3 className="font-bold text-sm">Create Chart of Accounts Head</h3>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Account Group *</label>
            <select
              value={groupId || groups[0]?.id || ''}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.nature})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Account Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. HDFC Sweep Deposit"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Code</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Auto"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={openingBalance}
                onChange={(e) => setOpeningBalance(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Balance Type</label>
              <select
                value={openingType}
                onChange={(e) => setOpeningType(e.target.value as 'DR' | 'CR')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                <option value="DR">Debit (Dr)</option>
                <option value="CR">Credit (Cr)</option>
              </select>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-semibold text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Create Account'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 2. NEW DOUBLE-ENTRY VOUCHER MODAL (JOURNAL / PAYMENT / RECEIPT / CONTRA / DN / CN)
export const NewVoucherModal: React.FC<{
  isOpen: boolean;
  accounts: any[];
  branches: any[];
  costCentres: any[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ isOpen, accounts, branches, costCentres, onClose, onCreated }) => {
  const [voucherType, setVoucherType] = useState<'JOURNAL' | 'PAYMENT' | 'RECEIPT' | 'CONTRA' | 'DEBIT_NOTE' | 'CREDIT_NOTE'>('JOURNAL');
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [branchId, setBranchId] = useState('');
  const [costCentre, setCostCentre] = useState('');
  const [narration, setNarration] = useState('');
  const [tdsAmount, setTdsAmount] = useState(0);
  const [tdsSection, setTdsSection] = useState('');
  const [lines, setLines] = useState<{ accountCode: string; debit: number; credit: number; partyName: string }[]>([
    { accountCode: '1002', debit: 0, credit: 0, partyName: '' },
    { accountCode: '1001', debit: 0, credit: 0, partyName: '' }
  ]);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const totalDr = Math.round(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0) * 100) / 100;
  const totalCr = Math.round(lines.reduce((s, l) => s + (Number(l.credit) || 0), 0) * 100) / 100;
  const isBalanced = totalDr > 0 && Math.abs(totalDr - totalCr) <= 0.01;

  const updateLine = (idx: number, patch: Partial<(typeof lines)[0]>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) {
      alert(`Double-entry rule violated: Total Debit (${formatInr(totalDr)}) must equal Total Credit (${formatInr(totalCr)}).`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/accounts/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voucherType,
          voucherDate,
          branchId: branchId || branches[0]?.id,
          costCentre: costCentre || undefined,
          narration: narration || `${voucherType} Double-Entry Voucher`,
          tdsAmount: Number(tdsAmount) || 0,
          tdsSection: tdsSection || undefined,
          lines
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.message || 'Failed to post voucher.');
        setSaving(false);
        return;
      }
      onCreated();
      onClose();
    } catch {
      alert('Network error while posting voucher.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-sm">Post Double-Entry Accounting Voucher</h3>
            <p className="text-[11px] text-teal-200">Enforces strict Debit = Credit balance &amp; immutable audit logging</p>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Voucher Type</label>
              <select
                value={voucherType}
                onChange={(e) => setVoucherType(e.target.value as any)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-[#003F46]"
              >
                <option value="JOURNAL">Journal Voucher (JV)</option>
                <option value="PAYMENT">Payment Voucher (PAY)</option>
                <option value="RECEIPT">Receipt Voucher (REC)</option>
                <option value="CONTRA">Contra Voucher (Cash ↔ Bank)</option>
                <option value="DEBIT_NOTE">Debit Note (Purchase Return)</option>
                <option value="CREDIT_NOTE">Credit Note (Sales Return)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Voucher Date</label>
              <input
                type="date"
                value={voucherDate}
                onChange={(e) => setVoucherDate(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Branch / Store Unit</label>
              <select
                value={branchId || branches[0]?.id || ''}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Cost Centre (Optional)</label>
              <select
                value={costCentre}
                onChange={(e) => setCostCentre(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="">None</option>
                {costCentres.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} - {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Voucher Lines */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-700 uppercase text-[10px]">Debit &amp; Credit Ledger Entries</span>
              <button
                type="button"
                onClick={() => setLines([...lines, { accountCode: accounts[0]?.code || '1001', debit: 0, credit: 0, partyName: '' }])}
                className="text-[11px] font-bold text-[#008F91] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Line
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {lines.map((line, idx) => (
                <div key={idx} className="p-2.5 grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <select
                      value={line.accountCode}
                      onChange={(e) => updateLine(idx, { accountCode: e.target.value })}
                      className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-medium"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.code}>
                          {a.code} • {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="text"
                      placeholder="Party / Ref"
                      value={line.partyName}
                      onChange={(e) => updateLine(idx, { partyName: e.target.value })}
                      className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Debit"
                      value={line.debit || ''}
                      onChange={(e) => updateLine(idx, { debit: Number(e.target.value) || 0, credit: 0 })}
                      className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-right"
                    />
                  </div>
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Credit"
                      value={line.credit || ''}
                      onChange={(e) => updateLine(idx, { credit: Number(e.target.value) || 0, debit: 0 })}
                      className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-right"
                    />
                    {lines.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-50 px-3 py-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                {isBalanced ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Balanced Entry (Dr = Cr)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="w-3.5 h-3.5" /> Difference: {formatInr(Math.abs(totalDr - totalCr))}
                  </span>
                )}
              </div>
              <div className="flex gap-4 font-mono">
                <span>Dr: {formatInr(totalDr)}</span>
                <span>Cr: {formatInr(totalCr)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Narration / Audit Remarks *</label>
              <input
                type="text"
                required
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="e.g. Monthly bank transfer or rent adjustment"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">TDS/TCS Amt</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={tdsAmount || ''}
                  onChange={(e) => setTdsAmount(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  value={tdsSection}
                  onChange={(e) => setTdsSection(e.target.value)}
                  placeholder="194C/194J"
                  className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-semibold text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isBalanced || saving}
              className="px-5 py-2 bg-[#008F91] hover:bg-[#007476] disabled:opacity-50 text-white rounded-xl font-bold cursor-pointer"
            >
              {saving ? 'Posting...' : 'Post Balanced Voucher'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 3. ADD BANK ACCOUNT MODAL
export const NewBankAccountModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}> = ({ isOpen, onClose, onCreated }) => {
  const [form, setForm] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
    accountType: 'CURRENT',
    openingBalance: 0,
    upiId: ''
  });
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/accounts/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d?.message || 'Failed to add bank account.');
        return;
      }
      onCreated();
      onClose();
    } catch {
      alert('Network error adding bank account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
        <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
          <h3 className="font-bold text-sm">Add Store Bank Account</h3>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Bank Name *</label>
              <input
                type="text"
                required
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="e.g. ICICI Bank"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Account Type</label>
              <select
                value={form.accountType}
                onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
              >
                <option value="CURRENT">Current A/c</option>
                <option value="SAVINGS">Savings A/c</option>
                <option value="OD">Cash Credit / OD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Account Holder Name *</label>
            <input
              type="text"
              required
              value={form.accountName}
              onChange={(e) => setForm({ ...form, accountName: e.target.value })}
              placeholder="Medical Store / Enterprise Name"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Account Number *</label>
              <input
                type="text"
                required
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">IFSC Code *</label>
              <input
                type="text"
                required
                value={form.ifscCode}
                onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.openingBalance}
                onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Linked UPI ID</label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="optional@okicici"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-semibold text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-[#008F91] text-white rounded-xl font-bold cursor-pointer">
              {saving ? 'Saving...' : 'Save Bank Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 4. GSTIN CONFIGURATION MODAL
export const GstConfigModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}> = ({ isOpen, onClose, onSaved }) => {
  const [form, setForm] = useState({
    gstin: '',
    legalName: '',
    stateName: 'Maharashtra',
    registrationType: 'REGULAR',
    filingFrequency: 'MONTHLY',
    eInvoiceEnabled: false,
    eWayThreshold: 50000,
    isPrimary: false
  });
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/accounts/gst-configs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.message || 'Failed to save GSTIN config.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      alert('Network error saving GSTIN profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
        <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
          <h3 className="font-bold text-sm">Configure GSTIN &amp; Registration</h3>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">15-Digit GSTIN *</label>
            <input
              type="text"
              required
              maxLength={15}
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              placeholder="27AABCA1234D1Z5"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold uppercase"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Legal Name *</label>
              <input
                type="text"
                required
                value={form.legalName}
                onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">State</label>
              <input
                type="text"
                value={form.stateName}
                onChange={(e) => setForm({ ...form, stateName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Registration Scheme</label>
              <select
                value={form.registrationType}
                onChange={(e) => setForm({ ...form, registrationType: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
              >
                <option value="REGULAR">Regular (ITC Eligible)</option>
                <option value="COMPOSITION">Composition Scheme</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">E-Way Bill Threshold (₹)</label>
              <input
                type="number"
                value={form.eWayThreshold}
                onChange={(e) => setForm({ ...form, eWayThreshold: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>
          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.eInvoiceEnabled}
                onChange={(e) => setForm({ ...form, eInvoiceEnabled: e.target.checked })}
                className="rounded text-[#008F91]"
              />
              <span>E-Invoice (IRN) Applicable</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
                className="rounded text-[#008F91]"
              />
              <span>Set Primary GSTIN</span>
            </label>
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 rounded-xl font-semibold text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-[#008F91] text-white rounded-xl font-bold cursor-pointer">
              {saving ? 'Saving...' : 'Save GSTIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
