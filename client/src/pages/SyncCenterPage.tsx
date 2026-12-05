// PHARMA SEVEN - Cloud Synchronization & Desktop 24h Emergency POS Recovery Center
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React from 'react';
import {
  RefreshCw,
  Wifi,
  WifiOff,
  Database,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Cloud,
  Lock,
  Clock
} from 'lucide-react';
import { useSync } from '../context/SyncContext';

export const SyncCenterPage: React.FC = () => {
  const {
    isOnline,
    isDesktopElectron,
    toggleOnline,
    pendingRecords,
    failedRecords,
    lastSyncTime,
    isSyncing,
    triggerManualSync,
    resolveEmergencyConflict,
    graceTimeRemainingFormatted,
    isGraceExpired,
    clockTamperDetected,
    snapshotTimeUtc,
    lastSyncReport,
    clearSyncReport
  } = useSync();

  const formattedLastSync = new Date(lastSyncTime).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Cloud Sync &amp; 24h Emergency POS Recovery</h1>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1.5 ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-ping'}`} />
              {isOnline ? 'Cloud Central Online' : `Desktop 24h Emergency Offline • ${graceTimeRemainingFormatted}`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Cloud-First ERP with encrypted AES-256-GCM Emergency POS fallback (max 24 continuous hours, Desktop Windows EXE only).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isDesktopElectron && (
            <button
              onClick={toggleOnline}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl border flex items-center gap-1.5 cursor-pointer ${
                isOnline
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}
            >
              {isOnline ? <WifiOff className="w-4 h-4 text-amber-600" /> : <Wifi className="w-4 h-4 text-emerald-600" />}
              <span>{isOnline ? 'Test Offline Mode' : 'Reconnect Cloud'}</span>
            </button>
          )}

          <button
            onClick={() => triggerManualSync(false)}
            disabled={!isOnline || isSyncing}
            className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Validating & Syncing...' : 'Sync & Verify Cloud'}</span>
          </button>
        </div>
      </div>

      {clockTamperDetected && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
          <span>
            SYSTEM CLOCK ROLLBACK DETECTED: Backward system time modification cannot extend or reset the 24-hour Emergency Offline POS limit. Connect online for trusted server validation.
          </span>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Encrypted Pending Bills</span>
            <Database className="w-4 h-4 text-[#008F91]" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{pendingRecords.length}</div>
          <span className="text-[11px] text-slate-400">Stored in AES-256-GCM Encrypted Vault</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">24h Offline Timer</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className={`text-xl font-black mt-2 ${isGraceExpired ? 'text-rose-600' : 'text-[#003F46]'}`}>
            {isOnline && !isGraceExpired ? 'Standby (Online)' : graceTimeRemainingFormatted}
          </div>
          <span className="text-[11px] text-slate-400">Persists across restarts &amp; reboots</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Conflicts / Failed</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-700 mt-2">{failedRecords.length}</div>
          <span className="text-[11px] text-slate-400">Never silently overwritten</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Cached POS Snapshot</span>
            <Cloud className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-sm font-black text-slate-900 mt-2 truncate">
            {snapshotTimeUtc ? new Date(snapshotTimeUtc).toLocaleTimeString('en-IN') : formattedLastSync}
          </div>
          <span className="text-[11px] text-emerald-700">Stock &amp; Tax Snapshot</span>
        </div>
      </div>

      {/* SYNCHRONIZATION REPORT */}
      {lastSyncReport && (
        <div className="bg-white rounded-2xl border border-teal-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-teal-50 border-b border-teal-100 flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-sm text-[#003F46]">Latest Cloud Synchronization Report</h3>
              <p className="text-xs text-slate-600">
                Total: {lastSyncReport.summary.total} • Synced: <strong>{lastSyncReport.summary.synced}</strong> • Duplicate Skipped:{' '}
                <strong>{lastSyncReport.summary.duplicateSkipped}</strong> • Conflicts: <strong className="text-rose-700">{lastSyncReport.summary.conflicts}</strong> • Failed:{' '}
                <strong className="text-rose-700">{lastSyncReport.summary.failed}</strong>
              </p>
            </div>
            <button onClick={clearSyncReport} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
              Dismiss
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {lastSyncReport.reportItems.map((it) => (
              <div key={it.idempotencyKey} className="px-5 py-2.5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-bold text-[#003F46]">{it.invoiceNumber} ({it.txId || it.idempotencyKey})</p>
                  <p className="text-slate-600">{it.message}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${it.status === 'SYNCED' || it.status === 'DUPLICATE_SKIPPED' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {it.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONFLICTS & FAILED RECORDS REVIEW */}
      {failedRecords.length > 0 && (
        <div className="bg-white rounded-2xl border border-rose-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-sm text-rose-900">Stock / Invoice Conflicts Requiring Review</h3>
              <p className="text-xs text-rose-700">Preserved safely in encrypted local vault. Resolve each item before resuming full ERP.</p>
            </div>
            {isOnline && (
              <button
                onClick={() => triggerManualSync(true)}
                className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Force Reconcile All Stock Conflicts
              </button>
            )}
          </div>
          <div className="divide-y divide-rose-100 text-xs">
            {failedRecords.map((rec) => (
              <div key={rec.idempotencyKey} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono font-bold text-slate-900">
                    {rec.payload?.invoiceNumber || rec.id} • Total ₹{Number(rec.payload?.grandTotal || 0).toFixed(2)}
                  </p>
                  <p className="text-rose-700 font-semibold mt-0.5">{rec.payload?.conflictReason || 'Sync failed validation'}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => resolveEmergencyConflict(rec.idempotencyKey, 'RETRY')}
                    disabled={!isOnline}
                    className="px-3 py-1.5 bg-[#008F91] text-white rounded-lg font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Accept Stock Variance &amp; Retry
                  </button>
                  <button
                    onClick={() => resolveEmergencyConflict(rec.idempotencyKey, 'DISCARD_CLOUD_WINS')}
                    className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-bold cursor-pointer"
                  >
                    Keep Cloud &amp; Archive
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PENDING ENCRYPTED QUEUE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">Pending Encrypted Emergency Bills</h3>
          <span className="text-xs font-bold text-slate-500">{pendingRecords.length} queued</span>
        </div>
        {pendingRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="font-bold text-slate-700">No Pending Offline Transactions</p>
            <p className="mt-1">All Desktop POS bills are synchronized with the central PHARMA SEVEN Cloud server.</p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-2.5 px-4">Tx ID</th>
                  <th className="py-2.5 px-4">Invoice #</th>
                  <th className="py-2.5 px-4">Committed UTC</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingRecords.map((r) => (
                  <tr key={r.idempotencyKey}>
                    <td className="py-2.5 px-4 font-mono font-bold text-[#003F46]">{r.id}</td>
                    <td className="py-2.5 px-4 font-mono">{r.payload?.invoiceNumber || '—'}</td>
                    <td className="py-2.5 px-4">{new Date(r.timestamp).toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-bold">₹{Number(r.payload?.grandTotal || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">ENCRYPTED PENDING</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
