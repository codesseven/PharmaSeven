// PHARMA SEVEN - Cloud-First Synchronization Engine + 24h Desktop Emergency Offline POS State
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type { SyncRecord } from '../types';
import { posSound } from '../utils/audioAlerts';

export interface SyncReportItem {
  txId?: string;
  idempotencyKey: string;
  invoiceNumber: string;
  status: 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT' | 'FAILED';
  message: string;
  warnings?: string[];
}

export interface SyncBatchReport {
  success: boolean;
  summary: {
    total: number;
    synced: number;
    duplicateSkipped: number;
    conflicts: number;
    failed: number;
  };
  reportItems: SyncReportItem[];
  serverTimestamp?: string;
  remainingUnresolvedCount?: number;
}

export interface SyncContextType {
  isOnline: boolean;
  simulatedOffline: boolean;
  isWakingCloud: boolean;
  isSyncing: boolean;
  isDesktopElectron: boolean;
  isMobileClient: boolean;
  requiresCloudLockScreen: boolean;
  requiresRecoveryLock: boolean;
  pendingRecords: SyncRecord[];
  failedRecords: SyncRecord[];
  emergencyBills: any[];
  lastSyncTime: string;
  offlineSince: string | null;
  maxOfflineHours: number;
  graceTimeRemainingFormatted: string;
  isGraceExpired: boolean;
  warningLevel: 'OK' | 'WARNING' | 'CRITICAL' | 'EXPIRED';
  clockTamperDetected: boolean;
  snapshotTimeUtc: string | null;
  lastSyncReport: SyncBatchReport | null;
  clearSyncReport: () => void;
  enqueueOfflineTransaction: (type: SyncRecord['type'], payload: any) => string;
  triggerManualSync: (forceAcceptStockConflict?: boolean) => Promise<boolean>;
  resolveEmergencyConflict: (idempotencyKey: string, action: 'RETRY' | 'DISCARD_CLOUD_WINS') => Promise<void>;
  refreshEmergencyState: () => Promise<void>;
  retryFailedRecord: (id: string) => Promise<void>;
  toggleOnline: () => void;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

const MAX_OFFLINE_HOURS = 24; // Mandatory 24 continuous hours ceiling on Desktop Emergency POS
const MAX_OFFLINE_MS = MAX_OFFLINE_HOURS * 60 * 60 * 1000;

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const desktopApi = (window as any).pharmaDesktop;
  const isDesktopElectron = Boolean(desktopApi?.isElectron);
  const isMobileClient = Boolean(
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window as any).Capacitor?.isNativePlatform?.() ||
      (window as any).ReactNativeWebView
  );

  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [simulatedOfflineState, setSimulatedOfflineState] = useState<boolean>(false);
  const [isWakingCloud, setIsWakingCloud] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('pharmaseven_last_sync') || new Date().toISOString();
  });
  const [offlineSince, setOfflineSince] = useState<string | null>(() => {
    return localStorage.getItem('pharmaseven_offline_since');
  });

  const [pendingRecords, setPendingRecords] = useState<SyncRecord[]>([]);
  const [failedRecords, setFailedRecords] = useState<SyncRecord[]>([]);
  const [emergencyBills, setEmergencyBills] = useState<any[]>([]);
  const [snapshotTimeUtc, setSnapshotTimeUtc] = useState<string | null>(null);
  const [lastSyncReport, setLastSyncReport] = useState<SyncBatchReport | null>(null);

  const [timerState, setTimerState] = useState<{
    formatted: string;
    isExpired: boolean;
    warningLevel: 'OK' | 'WARNING' | 'CRITICAL' | 'EXPIRED';
    clockTamperDetected: boolean;
    recoveryPending: boolean;
  }>({
    formatted: '24h 00m',
    isExpired: false,
    warningLevel: 'OK',
    clockTamperDetected: false,
    recoveryPending: false
  });

  const isSyncingRef = useRef(false);
  useEffect(() => {
    isSyncingRef.current = isSyncing;
  }, [isSyncing]);

  const isOnlineRef = useRef(isOnline);
  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  const simulatedOfflineRef = useRef(simulatedOfflineState);
  useEffect(() => {
    simulatedOfflineRef.current = simulatedOfflineState;
  }, [simulatedOfflineState]);

  const probeInFlightRef = useRef<Promise<boolean> | null>(null);
  const consecutiveFailuresRef = useRef(0);
  const fastRecheckTimerRef = useRef<number | null>(null);

  const getActiveTenantId = () => {
    const explicit = localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id');
    if (explicit) return explicit;
    try {
      const rawUser = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
      const parsed = rawUser ? JSON.parse(rawUser) : null;
      if (parsed?.tenantId) return String(parsed.tenantId);
    } catch {}
    return '';
  };
  const getAuthToken = () =>
    localStorage.getItem('auth_token') ||
    sessionStorage.getItem('auth_token') ||
    localStorage.getItem('pharmaseven_token') ||
    sessionStorage.getItem('pharmaseven_token') ||
    '';

  const refreshEmergencySnapshotFromCloud = async () => {
    if (!isDesktopElectron || simulatedOfflineState) return;
    const tid = getActiveTenantId();
    if (!tid) return;
    try {
      const headers: Record<string, string> = { 'x-tenant-id': tid };
      const tok = getAuthToken();
      if (tok) headers['Authorization'] = `Bearer ${tok}`;
      const res = await fetch('/api/sync/emergency-snapshot', { headers });
      if (res.ok) {
        const snap = await res.json();
        await desktopApi.cacheEmergencySnapshot(tid, snap);
        setSnapshotTimeUtc(snap.serverTimeUtc || new Date().toISOString());
      }
    } catch {
      // Cloud unreachable
    }
  };

  const refreshEmergencyState = async () => {
    if (!isDesktopElectron) return;
    const tid = getActiveTenantId();
    try {
      const st = await desktopApi.getEmergencyStatus(tid || null);
      if (st?.timer) {
        setTimerState({
          formatted: st.timer.remainingFormatted || '24h 00m',
          isExpired: Boolean(st.timer.isExpired),
          warningLevel: st.timer.warningLevel || 'OK',
          clockTamperDetected: Boolean(st.timer.clockTamperDetected),
          recoveryPending: Boolean(st.timer.recoveryPending)
        });
      }
      if (st?.snapshotTimeUtc) setSnapshotTimeUtc(st.snapshotTimeUtc);
      const bills = Array.isArray(st?.pendingBills) ? st.pendingBills : [];
      setEmergencyBills(bills);

      const mappedPending: SyncRecord[] = bills
        .filter((b: any) => b.status === 'PENDING')
        .map((b: any) => ({
          id: b.txId,
          timestamp: b.createdTrustedUtc,
          type: 'INVOICE',
          payload: b.payload,
          status: 'Pending',
          idempotencyKey: b.idempotencyKey,
          retryCount: b.retryCount || 0
        }));

      const mappedFailed: SyncRecord[] = bills
        .filter((b: any) => b.status === 'CONFLICT' || b.status === 'FAILED' || b.status === 'TAMPERED')
        .map((b: any) => ({
          id: b.txId,
          timestamp: b.createdTrustedUtc,
          type: 'INVOICE',
          payload: { ...(b.payload || {}), conflictReason: b.lastError, rawStatus: b.status },
          status: 'Failed',
          idempotencyKey: b.idempotencyKey,
          retryCount: b.retryCount || 0
        }));

      setPendingRecords(mappedPending);
      setFailedRecords(mappedFailed);
    } catch (err) {
      console.error('Emergency vault status read failed:', err);
    }
  };

  const executeSync = async (forceAcceptStockConflict = false): Promise<boolean> => {
    if (isSyncingRef.current || !isDesktopElectron || simulatedOfflineState) return false;
    setIsSyncing(true);
    try {
      const tid = getActiveTenantId();
      const tok = getAuthToken();
      const report: SyncBatchReport = await desktopApi.syncEmergencyBills({
        tenantCode: tid || null,
        authToken: tok || null,
        forceAcceptStockConflict
      });

      if (report && report.summary && report.summary.total > 0) {
        setLastSyncReport(report);
      }

      if (report?.success && (!report?.summary || ((report.summary.conflicts || 0) === 0 && (report.summary.failed || 0) === 0))) {
        const now = report.serverTimestamp || new Date().toISOString();
        setLastSyncTime(now);
        localStorage.setItem('pharmaseven_last_sync', now);
        setOfflineSince(null);
        localStorage.removeItem('pharmaseven_offline_since');
        posSound.playCheckoutSuccess();
      }

      await refreshEmergencyState();
      if (report?.success) {
        await refreshEmergencySnapshotFromCloud();
      }
      return Boolean(report?.success);
    } catch (err: any) {
      const msg = err?.message || 'Cloud recovery sync deferred cleanly';
      console.warn('[SYNC ENGINE] Cloud recovery sync deferred:', msg);
      setLastSyncReport({
        success: false,
        summary: { total: 1, synced: 0, duplicateSkipped: 0, conflicts: 0, failed: 1 },
        reportItems: [
          {
            idempotencyKey: `SYNC-ERR-${Date.now()}`,
            invoiceNumber: 'BATCH-SYNC',
            status: 'FAILED',
            message: msg
          }
        ]
      });
      return false;
    } finally {
      setIsSyncing(false);
    }
  };

  const probeConnectivityAndSync = async (): Promise<boolean> => {
    if (probeInFlightRef.current) {
      return probeInFlightRef.current;
    }

    const runProbe = async (): Promise<boolean> => {
      if (simulatedOfflineRef.current) {
        consecutiveFailuresRef.current = 0;
        setIsWakingCloud(false);
        setIsOnline(false);
        await refreshEmergencyState();
        return false;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        consecutiveFailuresRef.current = 2;
        setIsWakingCloud(false);
        setIsOnline(false);
        if (isDesktopElectron) await refreshEmergencyState();
        return false;
      }

      const probeOnce = async (timeoutMs = 25000): Promise<{ ok: boolean; waking: boolean }> => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const res = await fetch('/api/sync/status', { method: 'GET', cache: 'no-store', signal: ctrl.signal });
          if (res.ok) {
            return { ok: true, waking: false };
          }
          const waking = res.status === 502 || res.status === 503 || res.status === 504;
          return { ok: false, waking };
        } catch {
          return { ok: false, waking: false };
        } finally {
          clearTimeout(timer);
        }
      };

      // First attempt waits up to 25s (handles Render cold starts cleanly without dropping online session)
      let probe = await probeOnce(25000);
      if (!probe.ok && !simulatedOfflineRef.current && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        if (probe.waking) {
          setIsWakingCloud(true);
        }
        await new Promise((r) => setTimeout(r, probe.waking ? 2000 : 1200));
        probe = await probeOnce(25000);
      }

      if (simulatedOfflineRef.current) {
        setIsWakingCloud(false);
        setIsOnline(false);
        await refreshEmergencyState();
        return false;
      }

      if (probe.ok) {
        consecutiveFailuresRef.current = 0;
        setIsWakingCloud(false);
        setIsOnline(true);
        if (isDesktopElectron) {
          await refreshEmergencyState();
          const st = await desktopApi.getEmergencyStatus(getActiveTenantId() || null);
          const hasPending = (st?.pendingBills || []).some((b: any) => b.status === 'PENDING');
          if (hasPending && !isSyncingRef.current) {
            await executeSync(false);
          }
        }
        return true;
      }

      // Require 2 consecutive probe cycles to fail before flipping an active online session to offline
      // when browser still reports network active (prevents single-blip / Render warmup false offline).
      consecutiveFailuresRef.current += 1;
      if (isOnlineRef.current && consecutiveFailuresRef.current < 2) {
        if (probe.waking) setIsWakingCloud(true);
        if (fastRecheckTimerRef.current !== null) window.clearTimeout(fastRecheckTimerRef.current);
        fastRecheckTimerRef.current = window.setTimeout(() => {
          fastRecheckTimerRef.current = null;
          void probeConnectivityAndSync();
        }, 2500);
        return true;
      }

      setIsWakingCloud(false);
      setIsOnline(false);
      if (isDesktopElectron) await refreshEmergencyState();
      return false;
    };

    const p = runProbe().finally(() => {
      if (probeInFlightRef.current === p) {
        probeInFlightRef.current = null;
      }
    });
    probeInFlightRef.current = p;
    return p;
  };

  // Initial sync, instant browser network listeners & adaptive heartbeat (15s online, 5s recovering)
  useEffect(() => {
    void probeConnectivityAndSync();
    const pollMs = isOnline ? 15000 : 5000;
    const heartbeat = setInterval(() => void probeConnectivityAndSync(), pollMs);
    const onBrowserOnline = () => {
      consecutiveFailuresRef.current = 0;
      void probeConnectivityAndSync();
    };
    const onBrowserOffline = () => {
      if (!simulatedOfflineRef.current) {
        setIsWakingCloud(false);
        setIsOnline(false);
        if (isDesktopElectron) void refreshEmergencyState();
      }
    };
    window.addEventListener('online', onBrowserOnline);
    window.addEventListener('offline', onBrowserOffline);
    return () => {
      clearInterval(heartbeat);
      if (fastRecheckTimerRef.current !== null) {
        window.clearTimeout(fastRecheckTimerRef.current);
        fastRecheckTimerRef.current = null;
      }
      window.removeEventListener('online', onBrowserOnline);
      window.removeEventListener('offline', onBrowserOffline);
    };
  }, [simulatedOfflineState, isDesktopElectron, isOnline]);

  // Cache encrypted POS snapshot every 3 minutes when online in Desktop Electron
  useEffect(() => {
    if (!isDesktopElectron || !isOnline || simulatedOfflineState) return;
    refreshEmergencySnapshotFromCloud();
    const snapTimer = setInterval(refreshEmergencySnapshotFromCloud, 3 * 60 * 1000);
    return () => clearInterval(snapTimer);
  }, [isDesktopElectron, isOnline, simulatedOfflineState]);

  // Fallback timer warning updates for non-Electron
  useEffect(() => {
    if (isDesktopElectron) return;
    if (!isOnline) {
      const nowIso = offlineSince || new Date().toISOString();
      if (!offlineSince) {
        setOfflineSince(nowIso);
        localStorage.setItem('pharmaseven_offline_since', nowIso);
      }
      const elapsed = Date.now() - new Date(nowIso).getTime();
      const rem = Math.max(0, MAX_OFFLINE_MS - elapsed);
      const h = Math.floor(rem / 3600000);
      const m = Math.floor((rem % 3600000) / 60000);
      setTimerState({
        formatted: rem <= 0 ? '0h 00m (Expired)' : `${h}h ${String(m).padStart(2, '0')}m`,
        isExpired: rem <= 0,
        warningLevel: rem <= 0 ? 'EXPIRED' : 'CRITICAL',
        clockTamperDetected: false,
        recoveryPending: false
      });
    }
  }, [isOnline, isDesktopElectron, offlineSince]);

  const toggleOnline = async () => {
    const nextOffline = !simulatedOfflineRef.current;
    simulatedOfflineRef.current = nextOffline;
    setSimulatedOfflineState(nextOffline);
    consecutiveFailuresRef.current = 0;
    setIsOnline(!nextOffline);
    if (isDesktopElectron) {
      await desktopApi.setSimulatedOffline(nextOffline);
      await refreshEmergencyState();
      if (!nextOffline) {
        await probeConnectivityAndSync();
      }
    } else if (!nextOffline) {
      await probeConnectivityAndSync();
    }
  };

  const enqueueOfflineTransaction = (type: SyncRecord['type'], payload: any): string => {
    const key = payload?.idempotencyKey || `IDEMP-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    if (isDesktopElectron) {
      refreshEmergencyState();
      return key;
    }
    const newRecord: SyncRecord = {
      id: `SYNC-${Date.now()}`,
      timestamp: new Date().toISOString(),
      type,
      payload,
      status: 'Pending',
      idempotencyKey: key,
      retryCount: 0
    };
    setPendingRecords((prev) => [...prev, newRecord]);
    return key;
  };

  const triggerManualSync = async (forceAcceptStockConflict = false): Promise<boolean> => {
    if (simulatedOfflineRef.current) {
      return false;
    }
    const reachable = await probeConnectivityAndSync();
    if (!isDesktopElectron) {
      return reachable;
    }
    if (!reachable) return false;
    return executeSync(forceAcceptStockConflict);
  };

  const resolveEmergencyConflict = async (idempotencyKey: string, action: 'RETRY' | 'DISCARD_CLOUD_WINS') => {
    if (!isDesktopElectron) return;
    await desktopApi.resolveEmergencyConflict(idempotencyKey, action);
    await refreshEmergencyState();
    if (action === 'RETRY') {
      await executeSync(true);
    }
  };

  const retryFailedRecord = async (id: string) => {
    const rec = failedRecords.find((r) => r.id === id);
    if (!rec) return;
    await resolveEmergencyConflict(rec.idempotencyKey, 'RETRY');
  };

  // Mobile (Android / iOS) & Non-Desktop web browsers CANNOT operate offline
  const requiresCloudLockScreen = !isOnline && !isDesktopElectron;
  // On Desktop, full ERP resumes ONLY when pending & conflict bills are completely cleared
  const requiresRecoveryLock =
    isDesktopElectron &&
    isOnline &&
    (pendingRecords.length > 0 || failedRecords.length > 0 || timerState.recoveryPending);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        simulatedOffline: simulatedOfflineState,
        isWakingCloud,
        isSyncing,
        isDesktopElectron,
        isMobileClient,
        requiresCloudLockScreen,
        requiresRecoveryLock,
        pendingRecords,
        failedRecords,
        emergencyBills,
        lastSyncTime,
        offlineSince,
        maxOfflineHours: MAX_OFFLINE_HOURS,
        graceTimeRemainingFormatted: timerState.formatted,
        isGraceExpired: timerState.isExpired,
        warningLevel: timerState.warningLevel,
        clockTamperDetected: timerState.clockTamperDetected,
        snapshotTimeUtc,
        lastSyncReport,
        clearSyncReport: () => setLastSyncReport(null),
        enqueueOfflineTransaction,
        triggerManualSync,
        resolveEmergencyConflict,
        refreshEmergencyState,
        retryFailedRecord,
        toggleOnline
      }}
    >
      {children}
    </SyncContext.Provider>
  );
};

export const useSync = () => {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used within a SyncProvider');
  return context;
};
