import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
  X
} from 'lucide-react';

export interface StructuredReleaseNotes {
  features?: string[];
  fixes?: string[];
  performance?: string[];
  security?: string[];
}

export interface DesktopUpdateNoticeInfo {
  reachable?: boolean;
  currentVersion: string;
  latestVersion: string;
  previousSupportedVersion?: string;
  minSupportedVersion?: string;
  channel?: string;
  updateAvailable: boolean;
  updateMode?: string;
  updateKey?: string;
  readyToInstall?: boolean;
  fileSizeBytes?: number;
  checksumSha256?: string;
  signatureVerified?: boolean;
  signerKeyId?: string;
  releaseDate?: string;
  title?: string;
  features?: string[];
  releaseNotes?: StructuredReleaseNotes;
  downloadUrl?: string;
  webBundleHash?: string;
  webBundleFileCount?: number;
  mandatory?: boolean;
  forceUpgradeRequired?: boolean;
  isRollback?: boolean;
}

export interface DesktopUpdateProgressInfo {
  phase: string;
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  resumed?: boolean;
  message: string;
}

interface DesktopUpdateModalProps {
  notice: DesktopUpdateNoticeInfo;
  progress: DesktopUpdateProgressInfo | null;
  isInstalling: boolean;
  billingBusy: boolean;
  billingBusyReason?: string;
  error: string | null;
  onUpdateNow: () => void;
  onRemindLater: () => void;
}

export const DesktopUpdateModal: React.FC<DesktopUpdateModalProps> = ({
  notice,
  progress,
  isInstalling,
  billingBusy,
  billingBusyReason,
  error,
  onUpdateNow,
  onRemindLater
}) => {
  const [showReleaseNotes, setShowReleaseNotes] = useState<boolean>(true);
  const rn = notice.releaseNotes || {};
  const features = (rn.features && rn.features.length > 0 ? rn.features : notice.features) || [];
  const fixes = rn.fixes || [];
  const performance = rn.performance || [];
  const security = rn.security || [];

  const isMandatory = Boolean(notice.mandatory || notice.forceUpgradeRequired);
  const percent = Math.min(100, Math.max(0, progress?.percent || 0));

  return (
    <div className="fixed inset-0 z-120 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-teal-200 max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Enterprise Branded Header (#003F46 -> #008F91) */}
        <div className="bg-[#003F46] bg-gradient-to-r from-[#003F46] to-[#008F91] p-5 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-black tracking-wider uppercase text-teal-100">
                  PHARMA SEVEN UPDATE AVAILABLE
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-[#FF8A00] text-white">
                  {notice.channel || 'STABLE'}
                </span>
                {isMandatory && (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-500 text-white">
                    Mandatory
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs font-mono">
                <span className="text-teal-100">
                  Current Version: <strong className="text-white">v{notice.currentVersion}</strong>
                </span>
                <span className="text-teal-300">-&gt;</span>
                <span className="text-emerald-200">
                  New Version: <strong className="text-white">v{notice.latestVersion}</strong>
                </span>
              </div>
            </div>
          </div>

          {!isMandatory && !isInstalling && (
            <button
              type="button"
              onClick={onRemindLater}
              className="text-teal-100 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Remind Me Later"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-900 text-sm">
                {notice.title || `PHARMA SEVEN v${notice.latestVersion} Enterprise Release`}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {notice.releaseDate ? `Released ${notice.releaseDate}` : 'Latest verified build'}
                {notice.fileSizeBytes ? ` • ${(notice.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB` : ''}
                {notice.isRollback ? ' • Rollback Recovery Target' : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowReleaseNotes((v) => !v)}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#008F91]" />
              <span>View Release Notes</span>
              {showReleaseNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Categorized What's New Section */}
          {showReleaseNotes && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5 max-h-56 overflow-y-auto">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#003F46]">What&apos;s New:</p>

              {features.length > 0 && (
                <div>
                  <p className="text-[10px] font-extrabold text-[#008F91] uppercase flex items-center gap-1 mb-1">
                    <Sparkles className="w-3 h-3" /> New Features
                  </p>
                  <ul className="space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                    {features.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {fixes.length > 0 && (
                <div>
                  <p className="text-[10px] font-extrabold text-[#FF8A00] uppercase flex items-center gap-1 mb-1">
                    <Wrench className="w-3 h-3" /> Bug Fixes
                  </p>
                  <ul className="space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                    {fixes.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {performance.length > 0 && (
                <div>
                  <p className="text-[10px] font-extrabold text-emerald-700 uppercase flex items-center gap-1 mb-1">
                    <Zap className="w-3 h-3" /> Performance Improvements
                  </p>
                  <ul className="space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                    {performance.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {security.length > 0 && (
                <div>
                  <p className="text-[10px] font-extrabold text-[#003F46] uppercase flex items-center gap-1 mb-1">
                    <ShieldCheck className="w-3 h-3" /> Security Enhancements
                  </p>
                  <ul className="space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                    {security.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(notice.checksumSha256 || notice.signatureVerified) && (
                <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500">
                  {notice.signatureVerified && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                      Ed25519 Signed ({notice.signerKeyId || 'Verified'})
                    </span>
                  )}
                  {notice.checksumSha256 && (
                    <span className="truncate max-w-full" title={notice.checksumSha256}>
                      SHA-256: {notice.checksumSha256.slice(0, 18)}...
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Progress Bar */}
          {(isInstalling || (progress && percent > 0)) && progress && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#003F46]">
                <span className="truncate pr-2 flex items-center gap-1.5">
                  <RefreshCw className={`w-3.5 h-3.5 text-[#008F91] ${percent < 100 ? 'animate-spin' : ''}`} />
                  <span>{progress.message || 'Downloading & verifying update...'}</span>
                </span>
                <span className="font-mono text-[#008F91] shrink-0">{percent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#008F91] bg-gradient-to-r from-[#008F91] to-[#FF8A00] transition-all duration-200 rounded-full"
                  style={{ width: `${Math.max(4, percent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>{progress.resumed ? 'Resumed interrupted download cleanly' : 'Encrypted HTTPS verified stream'}</span>
                {progress.totalBytes > 0 && (
                  <span>
                    {(progress.downloadedBytes / (1024 * 1024)).toFixed(2)} / {(progress.totalBytes / (1024 * 1024)).toFixed(2)} MB
                  </span>
                )}
              </div>
            </div>
          )}

          {notice.readyToInstall && !isInstalling && !progress && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>v{notice.latestVersion} Downloaded &amp; SHA-256 Verified</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black">READY</span>
            </div>
          )}

          {/* Billing Busy Guard Warning */}
          {billingBusy && (
            <div className="bg-amber-50 border border-[#FF8A00]/60 text-amber-950 rounded-xl p-3 text-xs font-semibold flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF8A00] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Active POS Transaction Protected</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  {billingBusyReason || 'An active bill is currently open. Complete or hold the bill before restarting to install this update.'}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs font-semibold">
              {error}
            </div>
          )}

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
            <span>Your local Encrypted SQLite database &amp; offline pending bills remain 100% preserved and backed up.</span>
          </p>

          {/* Footer Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {!isMandatory && !isInstalling && (
              <button
                type="button"
                onClick={onRemindLater}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Remind Me Later
              </button>
            )}
            <button
              type="button"
              disabled={isInstalling || billingBusy}
              onClick={onUpdateNow}
              className="px-5 py-2.5 rounded-xl bg-[#008F91] hover:bg-[#003F46] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {isInstalling
                  ? `Updating (${percent}%)...`
                  : billingBusy
                  ? 'Finish Active Bill First'
                  : 'Update Now'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
