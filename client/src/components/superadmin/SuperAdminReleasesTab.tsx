import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud
} from 'lucide-react';

interface SuperAdminReleasesTabProps {
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  legacyReleases: any[];
  onRefreshLegacy: () => Promise<void>;
  AdvRowActionsComponent?: React.FC<any>;
  openAdvEdit?: (entity: string, row: any) => void;
  openAdvDelete?: (entity: string, id: string, label: string) => void;
}

export const SuperAdminReleasesTab: React.FC<SuperAdminReleasesTabProps> = ({
  fetchWithAuth,
  legacyReleases,
  onRefreshLegacy,
  AdvRowActionsComponent,
  openAdvEdit,
  openAdvDelete
}) => {
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionMsg, setActionMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Release Publish / Staging Form State
  const [version, setVersion] = useState('1.0.1');
  const [channel, setChannel] = useState<'STABLE' | 'BETA'>('STABLE');
  const [minSupportedVersion, setMinSupportedVersion] = useState('1.0.0');
  const [title, setTitle] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [checksumSha256, setChecksumSha256] = useState('');
  const [mandatory, setMandatory] = useState(false);
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [featuresText, setFeaturesText] = useState('');
  const [fixesText, setFixesText] = useState('');
  const [performanceText, setPerformanceText] = useState('');
  const [securityText, setSecurityText] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth('/api/updates/admin/overview');
      if (res.ok) {
        const data = await res.json();
        setOverview(data);
      }
    } catch {
      // Fallback safely to legacy releases
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const releases = overview?.releases && overview.releases.length > 0 ? overview.releases : legacyReleases;
  const stats = overview?.stats || { totalReports: 0, installed: 0, failed: 0, rolledBack: 0, blockedSecurity: 0 };
  const telemetry = overview?.telemetry || [];
  const currentProd = overview?.currentProductionVersion || releases[0]?.versionLabel || releases[0]?.version || 'v1.0.0';
  const latestAvail = overview?.latestAvailableVersion || releases[0]?.versionLabel || releases[0]?.version || 'v1.0.0';
  const minSupp = overview?.minSupportedVersion || '1.0.0';

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim()) return;
    setSubmitting(true);
    setActionMsg(null);
    try {
      const res = await fetchWithAuth('/api/updates/admin/releases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: version.trim(),
          channel,
          minSupportedVersion: minSupportedVersion.trim() || '1.0.0',
          title: title.trim() || `PHARMA SEVEN v${version.trim()} Enterprise Release`,
          downloadUrl: downloadUrl.trim(),
          checksumSha256: checksumSha256.trim(),
          mandatory,
          requiresApproval,
          releaseNotes: {
            features: featuresText,
            fixes: fixesText,
            performance: performanceText,
            security: securityText
          }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Release publish failed');
      setTitle('');
      setFeaturesText('');
      setFixesText('');
      setPerformanceText('');
      setSecurityText('');
      setChecksumSha256('');
      setActionMsg({ tone: 'success', text: data.message || 'Release published successfully!' });
      await Promise.all([loadOverview(), onRefreshLegacy()]);
    } catch (err: any) {
      setActionMsg({ tone: 'error', text: err?.message || 'Failed to publish release.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRelease = async (id: string, ver: string) => {
    setActionMsg(null);
    try {
      const res = await fetchWithAuth(`/api/updates/admin/releases/${id}/approve`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Approval failed');
      setActionMsg({ tone: 'success', text: data.message || `Approved & promoted v${ver} to production.` });
      await Promise.all([loadOverview(), onRefreshLegacy()]);
    } catch (err: any) {
      setActionMsg({ tone: 'error', text: err?.message || 'Approval failed.' });
    }
  };

  const handleRollback = async (id: string, ver: string) => {
    setActionMsg(null);
    try {
      const res = await fetchWithAuth(`/api/updates/admin/releases/${id}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: `Super Admin rollback to stable v${ver}` })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Rollback failed');
      setActionMsg({ tone: 'success', text: data.message || `Rolled back production to v${ver}.` });
      await Promise.all([loadOverview(), onRefreshLegacy()]);
    } catch (err: any) {
      setActionMsg({ tone: 'error', text: err?.message || 'Rollback failed.' });
    }
  };

  const handleToggleMandatory = async (rel: any) => {
    if (!rel.id) return;
    try {
      const res = await fetchWithAuth(`/api/updates/admin/releases/${rel.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mandatory: !rel.mandatory })
      });
      if (res.ok) await loadOverview();
    } catch {
      // ignore
    }
  };

  const handleDeleteAppRelease = async (rel: any) => {
    if (!rel.id) return;
    try {
      const res = await fetchWithAuth(`/api/updates/admin/releases/${rel.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Delete failed');
      setActionMsg({ tone: 'success', text: data.message || 'Release removed.' });
      await loadOverview();
    } catch (err: any) {
      setActionMsg({ tone: 'error', text: err?.message || 'Could not remove release.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">Enterprise Release &amp; Auto-Update Center</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-300">
              Production {currentProd}
            </span>
            {overview?.pendingApprovalCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                {overview.pendingApprovalCount} Pending Approval
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Signed Ed25519 manifests, release approval workflow, STABLE/BETA channels, mandatory policy &amp; instant rollback.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5 shadow-2xs cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#008F91] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">Active Production</p>
          <p className="text-xl font-black text-[#003F46] mt-1">{currentProd}</p>
          <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">Signed Manifest Active</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">Latest Version</p>
          <p className="text-xl font-black text-[#008F91] mt-1">{latestAvail}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Min Supported: v{minSupp}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">Successful Installs</p>
          <p className="text-xl font-black text-emerald-700 mt-1">{stats.installed}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{stats.totalReports} total client reports</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase text-slate-400">Failed / Rollbacks</p>
          <p className="text-xl font-black text-[#FF8A00] mt-1">
            {stats.failed} / {stats.rolledBack}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Crash-guard &amp; SQLite safe</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs col-span-2 lg:col-span-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Security Blocks</p>
          <p className="text-xl font-black text-rose-600 mt-1">{stats.blockedSecurity}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Bad signature / SHA blocks</p>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            actionMsg.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {actionMsg.tone === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* Publish / Stage New Release Form */}
      <form onSubmit={handlePublishRelease} className="bg-white p-5 rounded-2xl border border-teal-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-sm text-[#003F46] flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-[#008F91]" />
              <span>Publish or Stage Desktop Release</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Signs manifest via server Ed25519 private key and pushes update notification to connected stores.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} className="rounded text-[#008F91]" />
              <span>Mandatory Security Update</span>
            </label>
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
                className="rounded text-[#FF8A00]"
              />
              <span>Stage for Approval First</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Version (SemVer)</label>
            <input
              type="text"
              required
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.1.0"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-[#008F91]"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Release Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as 'STABLE' | 'BETA')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold focus:outline-none focus:border-[#008F91]"
            >
              <option value="STABLE">STABLE (Production Stores)</option>
              <option value="BETA">BETA (Pilot Testing)</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Min Supported Version</label>
            <input
              type="text"
              value={minSupportedVersion}
              onChange={(e) => setMinSupportedVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-[#008F91]"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Release Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Fast POS & Auto-Update Security Release"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">EXE Download URL (HTTPS or /api/updates/windows/download/...)</label>
            <input
              type="text"
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="https://github.com/codesseven/PharmaSeven/releases/download/v1.1.0/PharmaSeven_Setup_v1.1.0.exe"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-[#008F91]"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Package SHA-256 Checksum (64-hex)</label>
            <input
              type="text"
              value={checksumSha256}
              onChange={(e) => setChecksumSha256(e.target.value)}
              placeholder="Optional SHA-256 hex digest"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-[#008F91]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <textarea
            rows={2}
            value={featuresText}
            onChange={(e) => setFeaturesText(e.target.value)}
            placeholder="New Features (one per line)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91]"
          />
          <textarea
            rows={2}
            value={fixesText}
            onChange={(e) => setFixesText(e.target.value)}
            placeholder="Bug Fixes (one per line)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91]"
          />
          <textarea
            rows={2}
            value={performanceText}
            onChange={(e) => setPerformanceText(e.target.value)}
            placeholder="Performance Improvements (one per line)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91]"
          />
          <textarea
            rows={2}
            value={securityText}
            onChange={(e) => setSecurityText(e.target.value)}
            placeholder="Security Enhancements (one per line)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-[#008F91] hover:bg-[#003F46] text-white text-xs font-extrabold flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{submitting ? 'Signing & Publishing...' : requiresApproval ? 'Stage for Approval' : 'Sign & Publish Release Live'}</span>
          </button>
        </div>
      </form>

      {/* Release History, Approval & Rollback Table */}
      <div className="space-y-3">
        <h3 className="font-bold text-sm text-slate-800">Release Versions, Approval Workflow &amp; Rollback Control</h3>
        {releases.map((rel: any) => {
          const verLabel = rel.versionLabel || (String(rel.version || '').startsWith('v') ? rel.version : `v${rel.version}`);
          const isProd = Boolean(rel.isActiveProduction || rel.isCurrent);
          const isPending = rel.status === 'PENDING_APPROVAL' || rel.status === 'DRAFT';
          return (
            <div key={rel.id || verLabel} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-sm text-[#003F46] font-mono">{verLabel}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${rel.channel === 'BETA' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {rel.channel || 'STABLE'}
                  </span>
                  {isProd && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                      Active Production
                    </span>
                  )}
                  {isPending && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800">
                      {rel.status}
                    </span>
                  )}
                  {rel.status === 'ROLLED_BACK' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-800">
                      Rolled Back
                    </span>
                  )}
                  {rel.mandatory && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      Mandatory
                    </span>
                  )}
                  {rel.signerKeyId && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-slate-100 text-slate-600 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-[#008F91]" /> {rel.signerKeyId}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">
                    {rel.releaseDate} • Min: v{rel.minSupportedVersion || '1.0.0'}
                  </span>
                  {rel.id && isPending && (
                    <button
                      type="button"
                      onClick={() => void handleApproveRelease(rel.id, verLabel)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Approve &amp; Go Live
                    </button>
                  )}
                  {rel.id && !isProd && (
                    <button
                      type="button"
                      onClick={() => void handleRollback(rel.id, verLabel)}
                      className="px-2.5 py-1 rounded-lg bg-[#FF8A00] hover:bg-amber-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Rollback Here
                    </button>
                  )}
                  {rel.id && (
                    <button
                      type="button"
                      onClick={() => void handleToggleMandatory(rel)}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                    >
                      {rel.mandatory ? 'Make Optional' : 'Make Mandatory'}
                    </button>
                  )}
                  {rel.id && !isProd && overview?.releases?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteAppRelease(rel)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete archived release"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!overview?.releases?.length && rel.id && AdvRowActionsComponent && openAdvEdit && openAdvDelete && (
                    <AdvRowActionsComponent
                      compact
                      onEdit={() => openAdvEdit('release', rel)}
                      onDelete={() => openAdvDelete('release', rel.id, `${verLabel} (${rel.title})`)}
                    />
                  )}
                </div>
              </div>

              <h4 className="text-xs font-bold text-[#003F46]">{rel.title}</h4>
              {Array.isArray(rel.changelog) && rel.changelog.length > 0 && (
                <ul className="space-y-0.5 text-xs text-slate-600 list-disc list-inside">
                  {rel.changelog.slice(0, 6).map((c: string, idx: number) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Client Update Telemetry & Reports Table */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-[#003F46] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#008F91]" />
            <span>Client Desktop Update Telemetry &amp; Health Reports</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-400">{telemetry.length} recent events</span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
              <tr>
                <th className="px-3 py-2">Device / Host</th>
                <th className="px-3 py-2">Upgrade Path</th>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Resumed</th>
                <th className="px-3 py-2">Details</th>
                <th className="px-3 py-2 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {telemetry.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                    No desktop update telemetry recorded yet. Connected clients automatically report install/rollback outcomes.
                  </td>
                </tr>
              ) : (
                telemetry.slice(0, 30).map((t: any) => (
                  <tr key={t.id}>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      <div className="font-bold text-slate-800">{t.hostname || t.deviceId}</div>
                      <div className="text-[10px] text-slate-400">{t.osVersion || 'Windows'}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      v{t.fromVersion} -&gt; <strong>v{t.toVersion}</strong>
                    </td>
                    <td className="px-3 py-2 text-[10px] font-bold">{t.channel}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'INSTALLED' || t.status === 'VERIFIED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : t.status === 'ROLLED_BACK' || t.status === 'FAILED' || String(t.status).startsWith('BLOCKED')
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[11px]">{t.downloadResumed ? 'Yes (Range)' : 'No'}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-600 max-w-xs truncate" title={t.errorMessage || ''}>
                      {t.errorMessage || `${t.progressPercent || 100}% complete`}
                    </td>
                    <td className="px-3 py-2 text-right text-[10px] text-slate-400 font-mono">
                      {new Date(t.reportedAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
