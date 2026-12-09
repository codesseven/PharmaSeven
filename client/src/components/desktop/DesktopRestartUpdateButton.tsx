// PHARMA SEVEN - Desktop (.EXE ONLY) In-App "Restart to Update ->" Pill Button
// Automatically lights up once a pushed Cloud update has finished downloading & SHA-256 verification.

import React, { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';

interface DesktopUpdateState {
  status: 'idle' | 'downloading' | 'ready' | 'restarting' | 'error';
  percent?: number;
  latestVersion?: string;
  currentVersion?: string;
  title?: string;
  features?: string[];
  readyToApply?: boolean;
  message?: string;
}

export const DesktopRestartUpdateButton: React.FC = () => {
  const desktopApi = typeof window !== 'undefined' ? (window as any).pharmaDesktop : null;
  const isElectron = Boolean(desktopApi?.isElectron);

  const [updateState, setUpdateState] = useState<DesktopUpdateState>({ status: 'idle', percent: 0 });
  const [clicking, setClicking] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!isElectron || !desktopApi) return;
    let mounted = true;

    if (typeof desktopApi.getUpdateState === 'function') {
      desktopApi
        .getUpdateState()
        .then((st: any) => {
          if (mounted && st && st.status) {
            setUpdateState(st);
          }
        })
        .catch(() => {});
    }

    let unsubState: (() => void) | undefined;
    if (typeof desktopApi.onUpdateState === 'function') {
      unsubState = desktopApi.onUpdateState((st: any) => {
        if (mounted && st && st.status) {
          setUpdateState(st);
          if (st.status !== 'restarting') setClicking(false);
        }
      });
    }

    return () => {
      mounted = false;
      if (unsubState) unsubState();
    };
  }, [isElectron]);

  if (!isElectron) return null;

  if (updateState.status === 'downloading') {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold whitespace-nowrap shrink-0"
        title={updateState.message || 'Downloading new software update in background...'}
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
        <span className="hidden sm:inline">Downloading Update</span>
        <span className="font-mono">{Math.min(99, Math.max(1, updateState.percent || 1))}%</span>
      </div>
    );
  }

  if (updateState.status === 'restarting' || clicking) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold shadow-sm opacity-90 whitespace-nowrap shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>Restarting...</span>
      </button>
    );
  }

  if (updateState.status === 'error' && typeof desktopApi?.checkUpdates === 'function') {
    const handleRetryUpdate = async () => {
      if (retrying) return;
      setRetrying(true);
      try {
        await desktopApi.checkUpdates();
      } catch {
        // Ignore transient failure; main process emits updated status
      } finally {
        setRetrying(false);
      }
    };

    return (
      <button
        type="button"
        onClick={() => void handleRetryUpdate()}
        disabled={retrying}
        title={updateState.message || 'Update download paused or failed — click to retry'}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <RefreshCw className={`w-3.5 h-3.5 text-amber-700 shrink-0 ${retrying ? 'animate-spin' : ''}`} />
        <span>{retrying ? 'Checking...' : 'Retry Update'}</span>
      </button>
    );
  }

  if (updateState.status !== 'ready' && !updateState.readyToApply) {
    return null;
  }

  const tooltipLines = [
    `New PHARMA SEVEN Update Ready${updateState.latestVersion ? ` (v${updateState.latestVersion})` : ''}`,
    updateState.title || '',
    ...(Array.isArray(updateState.features) ? updateState.features.slice(0, 3).map((f) => `• ${f}`) : []),
    'Click to restart & apply new features instantly (data preserved).'
  ]
    .filter(Boolean)
    .join('\n');

  const handleRestartToUpdate = async () => {
    if (!desktopApi?.applyReadyUpdate) return;
    setClicking(true);
    try {
      const res = await desktopApi.applyReadyUpdate();
      if (res?.blockedByActiveTransaction) {
        setClicking(false);
        alert(res.message || 'Active POS transaction running — complete or hold your bill before restarting to update.');
      }
    } catch {
      setClicking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleRestartToUpdate()}
      title={tooltipLines}
      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-md hover:shadow-blue-600/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 animate-in fade-in"
    >
      <span>Restart to Update</span>
      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
    </button>
  );
};
