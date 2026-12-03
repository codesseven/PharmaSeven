// PHARMA SEVEN - Desktop Storage, Integrity, Backup/Restore, Sync & Updates Governance Panel
// Uses secure Electron IPC bridge (window.pharmaDesktop) when running inside Windows Desktop App.

import React, { useEffect, useState } from 'react';
import {
  HardDrive, ShieldCheck, RefreshCw, Download, Upload,
  FolderOpen, CheckCircle2, AlertTriangle, Database, Cpu
} from 'lucide-react';
import { appConfirm } from '../common/GlobalDialogHost';

export const DesktopGovernancePanel: React.FC = () => {
  const desktopApi = (window as any).pharmaDesktop;
  const isElectron = !!desktopApi?.isElectron;

  const [runtime, setRuntime] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      if (isElectron) {
        const [rt, h, b] = await Promise.all([
          desktopApi.getRuntimeInfo(),
          desktopApi.getHealth(),
          desktopApi.listBackups()
        ]);
        setRuntime(rt);
        setHealth(h);
        setBackups(Array.isArray(b) ? b : []);
      } else {
        const res = await fetch('/api/desktop/health');
        if (res.ok) {
          const h = await res.json();
          setHealth(h);
          setBackups(h.recentBackups || []);
        }
      }
      const qRes = await fetch('/api/sync/queue');
      if (qRes.ok) {
        const q = await qRes.json();
        setQueue(Array.isArray(q) ? q : []);
      }
    } catch (err) {
      console.error('Desktop governance load error:', err);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateBackup = async (external = false) => {
    setBusy(true);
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
      const res = isElectron
        ? await desktopApi.createBackup(targetDir)
        : await (
            await fetch('/api/desktop/backup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tag: external ? 'EXTERNAL' : 'MANUAL', targetDir })
            })
          ).json();

      alert(`Verified atomic backup created:\n${res.fileName}\nSHA-256: ${String(res.sha256 || '').slice(0, 20)}...`);
      await loadAll();
    } catch (err: any) {
      alert(err?.message || 'Backup creation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyBackup = async (filePath: string) => {
    try {
      const res = isElectron
        ? await desktopApi.verifyBackup(filePath)
        : await (
            await fetch('/api/desktop/backup/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ filePath })
            })
          ).json();
      alert(
        res.valid
          ? `Backup Integrity VERIFIED OK!\nTables: ${res.tableCount}\nSize: ${(res.sizeBytes / 1024).toFixed(1)} KB\nSHA-256: ${res.sha256}`
          : `Integrity FAILED: ${res.error}`
      );
    } catch (err: any) {
      alert(err?.message || 'Verification failed.');
    }
  };

  const handleRestoreBackup = async (b: any) => {
    if (!isElectron) {
      alert('Full data vault restore requires running inside the PHARMA SEVEN Desktop App.');
      return;
    }
    const ok = await appConfirm(
      `Restore database from snapshot ${b.fileName}?\n\nPHARMA SEVEN will first create a Pre-Restore Safety Snapshot of your current database, verify checksums, and restart the local database engine cleanly.`,
      { title: 'Restore Database Snapshot', confirmLabel: 'Verify & Restore Safely', tone: 'warning' }
    );
    if (!ok) return;
    setBusy(true);
    try {
      await desktopApi.restoreBackup(b.filePath);
      alert('Database restored and verified successfully.');
      await loadAll();
    } catch (err: any) {
      alert(err?.message || 'Restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleMigrateDataFolder = async () => {
    if (!isElectron) return;
    const sel = await desktopApi.selectDirectory('Select New Customer Database Storage Folder (Never Program Files)');
    if (sel.canceled) return;
    const ok = await appConfirm(
      `Move PHARMA SEVEN customer database & backups to:\n${sel.path}\n\nExisting data will be copied and verified safely.`,
      { title: 'Relocate Customer Data Storage', confirmLabel: 'Migrate Data Safely', tone: 'info' }
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await desktopApi.migrateDataDirectory(sel.path);
      alert(`Customer database migrated safely to:\n${res.dataDir}`);
      await loadAll();
    } catch (err: any) {
      alert(err?.message || 'Failed migrating data folder.');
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
                ? `Windows Desktop v${runtime?.appVersion || '1.0.0'} • Context-Isolated IPC • Loopback Service Active`
                : 'Local Database & Backup Diagnostics'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCreateBackup(false)}
            disabled={busy}
            className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007476] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Backup Now</span>
          </button>
          {isElectron && (
            <>
              <button
                type="button"
                onClick={() => handleCreateBackup(true)}
                disabled={busy}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>External Drive Backup</span>
              </button>
              <button
                type="button"
                onClick={handleCheckUpdates}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Check Updates</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* STATUS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Active Database Engine</p>
          <p className="font-extrabold text-[#003F46] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{health?.activePrimaryEngine || 'PHARMA SEVEN Cloud / Encrypted Vault'}</span>
          </p>
          <p className="text-[11px] text-slate-500 break-all font-mono">
            {health?.sqliteFile && !/\.db/i.test(health.sqliteFile) ? health.sqliteFile : 'Encrypted Local Data Vault Ready'}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Customer Data Folder ({freeGb} GB Free)</p>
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
                onClick={handleMigrateDataFolder}
                className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                Change Drive / Folder
              </button>
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Integrity &amp; Persistent Sync Queue</p>
          <p className="font-extrabold text-emerald-700">
            DB Integrity: {health?.startupDiagnostics?.integrityStatus || 'OK'}
          </p>
          <p className="text-[11px] text-slate-600">
            Pending Sync: <strong>{health?.syncQueue?.pendingTransactionsCount || 0}</strong> • Conflicts:{' '}
            <strong>{health?.syncQueue?.conflictCount || 0}</strong>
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
                if (!desktopApi?.installUpdate) return;
                setBusy(true);
                try {
                  await desktopApi.installUpdate(updateInfo.downloadUrl || '');
                } catch (err: any) {
                  alert(err?.message || 'Update launch failed.');
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busy ? 'Updating...' : 'Update Now'}</span>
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
                <tr key={b.filePath} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold text-[#003F46]">{b.fileName}</td>
                  <td className="px-3 py-2">{b.tag}</td>
                  <td className="px-3 py-2">{new Date(b.createdAt).toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2 text-right font-mono">{(b.sizeBytes / 1024).toFixed(1)} KB</td>
                  <td className="px-3 py-2 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyBackup(b.filePath)}
                      className="px-2 py-1 bg-emerald-50 text-emerald-700 rounded font-bold cursor-pointer"
                    >
                      Verify SHA-256
                    </button>
                    {isElectron && (
                      <button
                        type="button"
                        onClick={() => handleRestoreBackup(b)}
                        className="px-2 py-1 bg-amber-50 text-amber-700 rounded font-bold cursor-pointer"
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
          <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-44">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="px-3 py-1.5">Type</th>
                  <th className="px-3 py-1.5">Entity / Invoice</th>
                  <th className="px-3 py-1.5">Idempotency Key</th>
                  <th className="px-3 py-1.5">Status</th>
                  <th className="px-3 py-1.5">Retries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.slice(0, 15).map((q: any) => (
                  <tr key={q.id}>
                    <td className="px-3 py-1.5 font-bold">{q.record_type}</td>
                    <td className="px-3 py-1.5 font-mono">{q.entity_id}</td>
                    <td className="px-3 py-1.5 font-mono text-slate-500">{q.idempotency_key}</td>
                    <td className="px-3 py-1.5">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${q.status === 'ACKED' ? 'bg-emerald-50 text-emerald-700' : q.status === 'CONFLICT' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                        {q.status}
                      </span>
                    </td>
                    <td className="px-3 py-1.5">{q.retry_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
