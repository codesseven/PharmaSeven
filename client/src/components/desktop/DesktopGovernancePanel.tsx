// PHARMA SEVEN - Desktop Storage, Integrity, Backup/Restore, Sync & Updates Governance Panel
// Uses secure Electron IPC bridge (window.pharmaDesktop) when running inside Windows Desktop App,
// with full NestJS cloud/local SQLite governance fallback in browser mode.

import React, { useCallback, useEffect, useState } from 'react';
import {
  HardDrive, ShieldCheck, RefreshCw, Download, Upload, Lock,
  FolderOpen, CheckCircle2, AlertTriangle, Database, Cpu, CloudUpload
} from 'lucide-react';
import { appConfirm } from '../common/GlobalDialogHost';
import { getStoredValue } from '../../utils/securityHelpers';

type StatusBanner = {
  tone: 'success' | 'error' | 'info' | 'warning';
  title: string;
  detail: string;
} | null;

export const DesktopGovernancePanel: React.FC = () => {
  const desktopApi = (window as any).pharmaDesktop;
  const isElectron = !!desktopApi?.isElectron;

  const [runtime, setRuntime] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [updateHistoryData, setUpdateHistoryData] = useState<any>({ channel: 'STABLE', history: [] });
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<StatusBanner>(null);

  const loadAll = useCallback(async () => {
    try {
      const tenantCode = getStoredValue('tenant_id') || '';
      if (isElectron) {
        const [rt, h, b, eq, uh] = await Promise.all([
          desktopApi.getRuntimeInfo(),
          desktopApi.getHealth(),
          desktopApi.listBackups(),
          desktopApi.getSyncQueue ? desktopApi.getSyncQueue(tenantCode) : Promise.resolve([]),
          desktopApi.getUpdateHistory ? desktopApi.getUpdateHistory() : Promise.resolve({ channel: 'STABLE', history: [] })
        ]);
        setRuntime(rt);
        setHealth(h);
        setBackups(Array.isArray(b) ? b : []);
        setQueue(Array.isArray(eq) ? eq : []);
        if (uh) setUpdateHistoryData(uh);
      } else {
        const res = await fetch('/api/desktop/health');
        if (res.ok) {
          const h = await res.json();
          setHealth(h);
          setBackups(Array.isArray(h.recentBackups) ? h.recentBackups : []);
        } else {
          const errBody = await res.json().catch(() => ({}));
          setBanner({
            tone: 'warning',
            title: 'Desktop Health Endpoint Notice',
            detail: errBody?.message || `Status check returned HTTP ${res.status}`
          });
        }
        const qRes = await fetch('/api/sync/queue');
        if (qRes.ok) {
          const q = await qRes.json();
          setQueue(Array.isArray(q) ? q : []);
        }
      }
    } catch (err: any) {
      console.error('Desktop governance load error:', err);
      setBanner({
        tone: 'error',
        title: 'Failed Loading Storage & Sync Governance',
        detail: err?.message || 'Unable to communicate with local storage engine.'
      });
    }
  }, [desktopApi, isElectron]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateBackup = async (external = false) => {
    setBusy(true);
    setBanner(null);
    try {
      let targetDir: string | undefined;
      if (external && isElectron) {
        const sel = await desktopApi.selectDirectory('Select External Drive / Backup Folder');
        if (sel.canceled) {
          setBusy(false);
          return;
        }
        targetDir = sel.path;
      }

      let res: any;
      if (isElectron) {
        res = await desktopApi.createBackup(targetDir);
      } else {
        const raw = await fetch('/api/desktop/backup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tag: external ? 'EXTERNAL' : 'MANUAL', targetDir })
        });
        const body = await raw.json().catch(() => ({}));
        if (!raw.ok) {
          throw new Error(body?.message || `Backup creation failed (HTTP ${raw.status})`);
        }
        res = body;
      }

      setBanner({
        tone: 'success',
        title: `Verified Atomic Backup Created: ${res.fileName}`,
        detail: `Size: ${(Number(res.sizeBytes || 0) / 1024).toFixed(1)} KB • SHA-256: ${String(res.sha256 || '').slice(0, 24)}...`
      });
      await loadAll();
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Backup Creation Failed',
        detail: err?.message || 'Unable to create verified database snapshot.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyBackup = async (filePath: string) => {
    setBusy(true);
    try {
      let res: any;
      if (isElectron) {
        res = await desktopApi.verifyBackup(filePath);
      } else {
        const raw = await fetch('/api/desktop/backup/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filePath })
        });
        const body = await raw.json().catch(() => ({}));
        if (!raw.ok) {
          throw new Error(body?.message || `Backup verification failed (HTTP ${raw.status})`);
        }
        res = body;
      }

      if (res.valid) {
        setBanner({
          tone: 'success',
          title: 'Backup Integrity VERIFIED OK',
          detail: `Tables: ${res.tableCount} • Size: ${(Number(res.sizeBytes || 0) / 1024).toFixed(1)} KB • SHA-256: ${String(res.sha256 || '').slice(0, 24)}...`
        });
      } else {
        setBanner({
          tone: 'error',
          title: 'Backup Integrity Check FAILED',
          detail: res.error || 'Checksum mismatch or corrupt SQLite file.'
        });
      }
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Backup Verification Error',
        detail: err?.message || 'Verification failed.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBackup = async (b: any) => {
    try {
      const raw = await fetch(`/api/desktop/backup/download?fileName=${encodeURIComponent(b.fileName)}`);
      if (!raw.ok) {
        const errBody = await raw.json().catch(() => ({}));
        throw new Error(errBody?.message || `Download failed (HTTP ${raw.status})`);
      }
      const blob = await raw.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = b.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBanner({
        tone: 'info',
        title: 'Backup Snapshot Downloaded',
        detail: `Saved ${b.fileName} (${(Number(b.sizeBytes || 0) / 1024).toFixed(1)} KB) to your browser downloads.`
      });
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Backup Download Failed',
        detail: err?.message || 'Unable to download backup snapshot.'
      });
    }
  };

  const handleRestoreBackup = async (b: any) => {
    if (!isElectron) {
      setBanner({
        tone: 'warning',
        title: 'Desktop App Required for Vault Restore',
        detail: 'Full local database restore runs inside the Windows Desktop (.exe) application to prevent data loss.'
      });
      return;
    }
    const ok = await appConfirm(
      `Restore database from snapshot ${b.fileName}?\n\nPHARMA SEVEN will:\n1. Verify SHA-256 checksum & SQLite PRAGMA integrity\n2. Create a Pre-Restore Safety Snapshot of your current database\n3. Preserve any unsynced pending offline bills\n4. Restart the local vault cleanly`,
      { title: 'Restore Database Snapshot', confirmLabel: 'Verify & Restore Safely', tone: 'warning' }
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await desktopApi.restoreBackup(b.filePath);
      setBanner({
        tone: 'success',
        title: `Database Restored Safely from ${res?.restoredFileName || b.fileName}`,
        detail: `Pre-Restore Snapshot: ${res?.preRestoreBackup || 'Created'} • Pending Offline Bills Preserved: ${res?.preservedPendingCount ?? 0} • Integrity: ${res?.integrityStatus || 'OK'}`
      });
      await loadAll();
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Atomic Restore Failed (Rolled Back Safely)',
        detail: err?.message || 'Restore failed; pre-restore database state remained intact.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreExternalFile = async () => {
    if (!isElectron || !desktopApi?.selectBackupFile) return;
    const sel = await desktopApi.selectBackupFile();
    if (sel?.canceled || !sel?.path) return;
    await handleRestoreBackup({ fileName: sel.fileName || sel.path, filePath: sel.path });
  };

  const handleMigrateDataFolder = async () => {
    if (!isElectron) return;
    const sel = await desktopApi.selectDirectory('Select New Customer Database Storage Folder (Never Program Files)');
    if (sel.canceled) return;
    const ok = await appConfirm(
      `Move PHARMA SEVEN customer database & backups to:\n${sel.path}\n\nSQLite WAL will be checkpointed cleanly, files copied, and integrity verified before switching.`,
      { title: 'Relocate Customer Data Storage', confirmLabel: 'Migrate Data Safely', tone: 'info' }
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await desktopApi.migrateDataDirectory(sel.path);
      setBanner({
        tone: 'success',
        title: 'Customer Storage Relocated Successfully',
        detail: `Active Data Folder is now: ${res.dataDir}`
      });
      await loadAll();
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Data Folder Relocation Failed',
        detail: err?.message || 'Failed migrating customer data folder.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async (forceAcceptStockConflict = false) => {
    setSyncing(true);
    setBanner(null);
    try {
      const tenantCode = getStoredValue('tenant_id') || '';
      const authToken = getStoredValue('auth_token') || '';

      if (isElectron && desktopApi.syncEmergencyBills) {
        const res = await desktopApi.syncEmergencyBills({ tenantCode, authToken, forceAcceptStockConflict });
        if (res?.success === false) {
          throw new Error(res?.message || 'Cloud sync failed or cloud server unreachable.');
        }
        const sum = res?.summary || {};
        setBanner({
          tone: Number(sum.conflicts || 0) > 0 || Number(sum.failed || 0) > 0 ? 'warning' : 'success',
          title: 'Desktop Cloud Sync Completed',
          detail: `Synced: ${sum.synced || 0} • Already Synced: ${sum.duplicateSkipped || 0} • Conflicts: ${sum.conflicts || 0} • Failed: ${sum.failed || 0}`
        });
      } else {
        const raw = await fetch('/api/sync/flush-queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forceAcceptStockConflict })
        });
        const body = await raw.json().catch(() => ({}));
        if (!raw.ok) {
          throw new Error(body?.message || `Cloud sync failed (HTTP ${raw.status})`);
        }
        const sum = body?.summary || {};
        setBanner({
          tone: Number(sum.conflicts || 0) > 0 || Number(sum.failed || 0) > 0 ? 'warning' : 'success',
          title: body?.message || 'Cloud Sync Queue Processed',
          detail: `Processed: ${sum.total || 0} • Synced: ${sum.synced || 0} • Duplicates: ${sum.duplicateSkipped || 0} • Conflicts: ${sum.conflicts || 0}`
        });
      }
      await loadAll();
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Cloud Synchronization Error',
        detail: err?.message || 'Unable to synchronize local records with cloud server.'
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleResolveConflict = async (item: any, resolution: 'RETRY' | 'KEEP_CLOUD') => {
    setBusy(true);
    try {
      if (isElectron && desktopApi.resolveEmergencyConflict) {
        await desktopApi.resolveEmergencyConflict(
          item.idempotency_key,
          resolution === 'KEEP_CLOUD' ? 'DISCARD_CLOUD_WINS' : 'RETRY'
        );
      } else {
        const raw = await fetch('/api/sync/resolve-conflict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idempotencyKey: item.idempotency_key, resolution })
        });
        if (!raw.ok) {
          const errBody = await raw.json().catch(() => ({}));
          throw new Error(errBody?.message || `Resolution failed (HTTP ${raw.status})`);
        }
      }
      setBanner({
        tone: 'info',
        title: `Queue Item Updated (${resolution === 'KEEP_CLOUD' ? 'Accepted Cloud State' : 'Queued for Retry'})`,
        detail: `Invoice / Entity: ${item.entity_id}`
      });
      await loadAll();
    } catch (err: any) {
      setBanner({
        tone: 'error',
        title: 'Conflict Resolution Failed',
        detail: err?.message || 'Could not update sync queue item.'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCheckUpdates = async () => {
    if (!isElectron) {
      setUpdateInfo({ currentVersion: '1.0.0', latestVersion: '1.0.0', notice: 'Browser Session — v1.0.0 Current' });
      return;
    }
    const info = await desktopApi.checkUpdates();
    setUpdateInfo(info);
  };

  const freeGb = health?.diskInfo?.freeBytes ? (health.diskInfo.freeBytes / 1024 / 1024 / 1024).toFixed(1) : '—';
  const totalGb = health?.diskInfo?.totalBytes ? (health.diskInfo.totalBytes / 1024 / 1024 / 1024).toFixed(0) : null;
  const pendingCount = health?.syncQueue?.pendingTransactionsCount ?? queue.filter((q) => q.status === 'PENDING' || q.status === 'FAILED').length;
  const conflictCount = health?.syncQueue?.conflictCount ?? queue.filter((q) => q.status === 'CONFLICT').length;
  const integrityStatus = health?.startupDiagnostics?.integrityStatus || (health?.databaseHealthy ? 'OK' : 'CHECKING');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 text-xs mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#003F46] text-white">
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-[#003F46]">
              Desktop Database Storage, Atomic Backup &amp; Cloud Sync Governance
            </h3>
            <p className="text-[11px] text-slate-500">
              {isElectron
                ? `Windows Desktop v${runtime?.appVersion || '1.0.0'} • Context-Isolated IPC • Loopback Vault Active`
                : 'Cloud PostgreSQL Core • Local SQLite Redundancy Queue & Atomic Backup Verification'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={busy || syncing}
            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSyncNow(false)}
            disabled={busy || syncing}
            className="px-3 py-1.5 bg-[#003F46] hover:bg-[#002f35] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{syncing ? 'Syncing...' : 'Sync Cloud Now'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCreateBackup(false)}
            disabled={busy || syncing}
            className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Backup Now</span>
          </button>
          {isElectron && (
            <>
              <button
                type="button"
                onClick={() => void handleCreateBackup(true)}
                disabled={busy || syncing}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>External .ph7bak Backup</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRestoreExternalFile()}
                disabled={busy || syncing}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore .ph7bak File</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCheckUpdates()}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Check Updates</span>
              </button>
            </>
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
            banner.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : banner.tone === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : banner.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {banner.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="font-bold">{banner.title}</p>
              <p className="text-[11px] opacity-90 font-mono break-all">{banner.detail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-[11px] font-bold opacity-70 hover:opacity-100 px-1.5 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* STATUS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Active Database Engine</p>
          <p className="font-extrabold text-[#003F46] flex items-center gap-1.5">
            <CheckCircle2 className={`w-4 h-4 ${health?.databaseHealthy === false ? 'text-amber-500' : 'text-emerald-600'}`} />
            <span>{health?.activePrimaryEngine || 'PHARMA SEVEN Cloud / Encrypted Vault'}</span>
          </p>
          <p className="text-[11px] text-slate-500 break-all font-mono">
            {health?.syncQueue?.online ? 'Cloud Reachable (Sync Active)' : 'Local Fallback Active'} • WAL Atomic Mode
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Customer Data Folder ({freeGb} GB Free{totalGb ? ` / ${totalGb} GB` : ''})
          </p>
          <p className="font-bold text-slate-800 break-all font-mono">{health?.dataRoot || runtime?.dataDir || '—'}</p>
          {isElectron && (
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => desktopApi.openDataFolder()}
                className="text-[11px] font-bold text-[#008F91] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" /> Open Folder
              </button>
              <button
                type="button"
                onClick={() => void handleMigrateDataFolder()}
                className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                Change Drive / Folder
              </button>
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Integrity &amp; Persistent Sync Queue</p>
          <p className={`font-extrabold ${integrityStatus === 'OK' ? 'text-emerald-700' : 'text-rose-700'}`}>
            DB Integrity: {integrityStatus}
          </p>
          <p className="text-[11px] text-slate-600">
            Pending Sync: <strong>{pendingCount}</strong> • Conflicts:{' '}
            <strong className={conflictCount > 0 ? 'text-rose-600' : ''}>{conflictCount}</strong>
          </p>
        </div>
      </div>

      {updateInfo && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold">
              Version Check: Running v{updateInfo.currentVersion} (Latest: v{updateInfo.latestVersion})
            </p>
            <p className="text-[11px]">{updateInfo.notice || (updateInfo.updateAvailable ? 'Update available for download' : 'Up to date')}</p>
            {updateInfo.updateAvailable && Array.isArray(updateInfo.features) && updateInfo.features.length > 0 && (
              <ul className="mt-1.5 list-disc list-inside text-[11px] text-teal-800 space-y-0.5">
                {updateInfo.features.map((f: string, idx: number) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
            )}
          </div>
          {updateInfo.updateAvailable ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  if (updateInfo.updateMode === 'OTA_CLOUD_BUNDLE' && typeof desktopApi?.applyReadyUpdate === 'function') {
                    await desktopApi.applyReadyUpdate();
                  } else if (desktopApi?.installUpdate) {
                    await desktopApi.installUpdate({
                      downloadUrl: updateInfo.downloadUrl || '',
                      updateMode: updateInfo.updateMode || '',
                      webBundleHash: updateInfo.webBundleHash || '',
                      latestVersion: updateInfo.latestVersion || '',
                      checksumSha256: updateInfo.checksumSha256 || ''
                    });
                  }
                } catch (err: any) {
                  setBanner({ tone: 'error', title: 'Update Launch Failed', detail: err?.message || 'Error launching update.' });
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {busy
                  ? 'Restarting...'
                  : updateInfo.updateMode === 'OTA_CLOUD_BUNDLE' || updateInfo.readyToInstall
                  ? 'Restart to Update →'
                  : `Download & Update v${updateInfo.latestVersion}`}
              </span>
            </button>
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#008F91]" />
          )}
        </div>
      )}

      {/* BACKUP SNAPSHOTS TABLE */}
      <div>
        <h4 className="font-bold text-slate-700 mb-2">Verified Database Backups ({backups.length})</h4>
        <div className="border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
              <tr>
                <th className="px-3 py-2">Backup Snapshot File</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Created At</th>
                <th className="px-3 py-2 text-right">Size</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backups.map((b) => (
                <tr key={b.filePath || b.fileName} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold text-[#003F46]">
                    <div className="flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>{b.fileName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                      {b.tag} • AES-256
                    </span>
                  </td>
                  <td className="px-3 py-2">{new Date(b.createdAt).toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2 text-right font-mono">{(Number(b.sizeBytes || 0) / 1024).toFixed(1)} KB</td>
                  <td className="px-3 py-2 text-right space-x-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleVerifyBackup(b.filePath)}
                      className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-bold cursor-pointer"
                    >
                      Verify SHA-256
                    </button>
                    {!isElectron && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDownloadBackup(b)}
                        className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded font-bold cursor-pointer"
                      >
                        Download .ph7bak
                      </button>
                    )}
                    {isElectron && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRestoreBackup(b)}
                        className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded font-bold cursor-pointer"
                      >
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {backups.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                    No backup snapshots created yet. Click &ldquo;Backup Now&rdquo; above to create an atomic verified snapshot.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PERSISTENT SYNC QUEUE PREVIEW */}
      {queue.length > 0 && (
        <div>
          <h4 className="font-bold text-slate-700 mb-2">Local Encrypted Sync Transaction Queue ({queue.length})</h4>
          <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-52">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="px-3 py-1.5">Type</th>
                  <th className="px-3 py-1.5">Entity / Invoice</th>
                  <th className="px-3 py-1.5">Idempotency Key</th>
                  <th className="px-3 py-1.5">Status</th>
                  <th className="px-3 py-1.5">Retries</th>
                  <th className="px-3 py-1.5 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.slice(0, 20).map((q: any) => (
                  <tr key={q.id || q.idempotency_key}>
                    <td className="px-3 py-1.5 font-bold">{q.record_type}</td>
                    <td className="px-3 py-1.5 font-mono">{q.entity_id}</td>
                    <td className="px-3 py-1.5 font-mono text-slate-500">{q.idempotency_key}</td>
                    <td className="px-3 py-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          q.status === 'ACKED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : q.status === 'CONFLICT' || q.status === 'FAILED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {q.status}
                      </span>
                    </td>
                    <td className="px-3 py-1.5">{q.retry_count || 0}</td>
                    <td className="px-3 py-1.5 text-right space-x-1.5">
                      {q.status !== 'ACKED' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleResolveConflict(q, 'RETRY')}
                            className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-bold cursor-pointer"
                          >
                            Retry
                          </button>
                          {q.status === 'CONFLICT' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleResolveConflict(q, 'KEEP_CLOUD')}
                              className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded font-bold cursor-pointer"
                            >
                              Keep Cloud
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUTO-UPDATE CHANNEL, HISTORY & ROLLBACK GOVERNANCE */}
      {isElectron && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-slate-700">
              Desktop Auto-Update History &amp; Rollback Recovery ({updateHistoryData?.history?.length || 0})
            </h4>
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                <span>Channel:</span>
                <select
                  value={updateHistoryData?.channel || 'STABLE'}
                  onChange={async (e) => {
                    const ch = e.target.value;
                    await desktopApi.setUpdateChannel?.(ch);
                    await loadAll();
                    void handleCheckUpdates();
                  }}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-800 text-[11px]"
                >
                  <option value="STABLE">STABLE</option>
                  <option value="BETA">BETA</option>
                </select>
              </label>
              <button
                type="button"
                onClick={async () => {
                  const res = await desktopApi.rollbackLastUpdate?.();
                  if (!res?.success) {
                    setBanner({
                      tone: res?.blockedByActiveTransaction ? 'warning' : 'info',
                      title: 'Rollback Status',
                      detail: res?.message || 'No rollback checkpoint needed.'
                    });
                  }
                }}
                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-bold text-[11px] cursor-pointer"
              >
                Rollback Previous Build
              </button>
            </div>
          </div>

          {Array.isArray(updateHistoryData?.history) && updateHistoryData.history.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-44">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="px-3 py-1.5">Status</th>
                    <th className="px-3 py-1.5">Transition</th>
                    <th className="px-3 py-1.5">Details</th>
                    <th className="px-3 py-1.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {updateHistoryData.history.slice(0, 15).map((h: any) => (
                    <tr key={h.id}>
                      <td className="px-3 py-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            h.status === 'INSTALLED' || h.status === 'VERIFIED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : h.status === 'ROLLED_BACK' || String(h.status).startsWith('BLOCKED')
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {h.status}
                        </span>
                      </td>
                      <td className="px-3 py-1.5 font-mono">
                        v{h.fromVersion} -&gt; v{h.toVersion}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600">{h.message}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-slate-400">
                        {new Date(h.timestamp).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
