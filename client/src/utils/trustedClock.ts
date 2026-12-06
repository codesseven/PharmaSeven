// PHARMA SEVEN - Frontend Trusted Network & Monotonic Clock Engine
// Keeps 100% accurate live IST date & time even when PC Windows date/clock or timezone is wrong.
import { useEffect, useState } from 'react';

export const TRUSTED_CLOCK_EVENT = 'pharmaseven:trusted-clock-synced';
const DEFAULT_TIMEZONE = 'Asia/Kolkata';

let anchoredBaseEpochMs: number | null = null;
let anchoredMonoPerfMs = 0;
let clockSource = 'LOCAL_FALLBACK';
let lastDriftMs = 0;
let syncPromise: Promise<boolean> | null = null;
let backgroundStarted = false;

export function anchorClientClock(serverEpochMs: number, source = 'SERVER_SYNC'): void {
  if (!Number.isFinite(serverEpochMs) || serverEpochMs < 1577836800000) return;
  const wallNow = Date.now();
  anchoredBaseEpochMs = serverEpochMs;
  anchoredMonoPerfMs = typeof performance !== 'undefined' ? performance.now() : 0;
  clockSource = source;
  lastDriftMs = Math.round(serverEpochMs - wallNow);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TRUSTED_CLOCK_EVENT, {
        detail: { epochMs: serverEpochMs, source: clockSource, driftMs: lastDriftMs }
      })
    );
  }
}

export function ingestTrustedServerResponse(res: Response, rttMs = 0): void {
  try {
    const epochHdr = res.headers.get('x-trusted-server-epoch');
    if (epochHdr) {
      const parsedEpoch = Number(epochHdr);
      if (Number.isFinite(parsedEpoch) && parsedEpoch > 1577836800000) {
        anchorClientClock(Math.round(parsedEpoch + Math.max(0, rttMs) / 2), 'API_TRUSTED_HEADER');
        return;
      }
    }
    const utcHdr = res.headers.get('x-trusted-server-time-utc') || res.headers.get('date');
    if (utcHdr) {
      const parsedMs = Date.parse(utcHdr);
      if (Number.isFinite(parsedMs) && parsedMs > 1577836800000) {
        anchorClientClock(Math.round(parsedMs + Math.max(0, rttMs) / 2), 'HTTP_DATE_HEADER');
      }
    }
  } catch {
    // ignore unexposed header
  }
}

export function getTrustedNowMs(): number {
  if (anchoredBaseEpochMs !== null && typeof performance !== 'undefined') {
    return Math.round(anchoredBaseEpochMs + (performance.now() - anchoredMonoPerfMs));
  }
  return Date.now();
}

export function getTrustedDate(): Date {
  return new Date(getTrustedNowMs());
}

export function getTrustedIsoString(): string {
  return new Date(getTrustedNowMs()).toISOString();
}

export function getTrustedIsoDate(timeZone = DEFAULT_TIMEZONE): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(getTrustedDate());
  } catch {
    return getTrustedDate().toISOString().slice(0, 10);
  }
}

export function formatTrustedDate(
  input?: Date | string | number,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  locale = 'en-IN'
): string {
  const dt = input !== undefined ? new Date(input) : getTrustedDate();
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleDateString(locale, { timeZone: DEFAULT_TIMEZONE, ...options });
  } catch {
    return dt.toLocaleDateString(locale, options);
  }
}

export function formatTrustedTime(
  input?: Date | string | number,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true },
  locale = 'en-IN'
): string {
  const dt = input !== undefined ? new Date(input) : getTrustedDate();
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleTimeString(locale, { timeZone: DEFAULT_TIMEZONE, ...options });
  } catch {
    return dt.toLocaleTimeString(locale, options);
  }
}

export function getTrustedClockMeta() {
  return {
    synced: anchoredBaseEpochMs !== null,
    source: clockSource,
    driftMs: lastDriftMs,
    nowMs: getTrustedNowMs()
  };
}

export async function syncTrustedClockNow(forceProbe = false): Promise<boolean> {
  if (syncPromise) return syncPromise;

  syncPromise = (async () => {
    try {
      const fetchFn = typeof window !== 'undefined' && (window as any).__pharmasevenOriginalFetch
        ? (window as any).__pharmasevenOriginalFetch
        : fetch;
      const t0 = performance.now();
      const query = forceProbe ? '?refresh=1' : '';
      const res = await fetchFn(`/api/time/now${query}`, { cache: 'no-store' });
      const rtt = performance.now() - t0;
      if (res.ok) {
        const data = await res.json();
        if (data?.serverEpochMs) {
          anchorClientClock(Math.round(Number(data.serverEpochMs) + rtt / 2), data.source || 'SERVER_TIME_API');
          return true;
        }
        if (data?.serverTimeUtc) {
          const parsed = Date.parse(data.serverTimeUtc);
          if (Number.isFinite(parsed)) {
            anchorClientClock(Math.round(parsed + rtt / 2), data.source || 'SERVER_TIME_API');
            return true;
          }
        }
      }
    } catch {
      // offline/unreachable: retain last monotonic trusted anchor cleanly
    } finally {
      syncPromise = null;
    }
    return false;
  })();

  return syncPromise;
}

export function startTrustedClockBackgroundSync(): void {
  if (typeof window === 'undefined' || backgroundStarted) return;
  backgroundStarted = true;
  void syncTrustedClockNow(true);
  window.setInterval(() => {
    void syncTrustedClockNow(true);
  }, 3 * 60 * 1000);
  window.addEventListener('online', () => void syncTrustedClockNow(true));
  window.addEventListener('focus', () => void syncTrustedClockNow(false));
}

export function useTrustedClock(intervalMs = 1000) {
  const [tickNow, setTickNow] = useState<Date>(() => getTrustedDate());
  const [meta, setMeta] = useState(() => getTrustedClockMeta());

  useEffect(() => {
    startTrustedClockBackgroundSync();
    const update = () => {
      setTickNow(getTrustedDate());
      setMeta(getTrustedClockMeta());
    };
    const timer = window.setInterval(update, intervalMs);
    window.addEventListener(TRUSTED_CLOCK_EVENT, update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(TRUSTED_CLOCK_EVENT, update);
    };
  }, [intervalMs]);

  return {
    now: tickNow,
    epochMs: tickNow.getTime(),
    dateFormatted: formatTrustedDate(tickNow),
    timeFormatted: formatTrustedTime(tickNow),
    synced: meta.synced,
    source: meta.source,
    driftMs: meta.driftMs
  };
}
