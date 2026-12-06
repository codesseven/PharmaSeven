// PHARMA SEVEN - Server & Internet Consensus Trusted Clock (Immune to Wrong PC Clock)
import * as https from 'https';

type TrustedTimeSource = 'CLOUD_SYNC' | 'HTTPS_CONSENSUS' | 'LOCAL_SYSTEM';

let baseEpochMs = Date.now();
let baseMonoNs = process.hrtime.bigint();
let activeSource: TrustedTimeSource = 'LOCAL_SYSTEM';
let lastSyncedAtMonoMs = 0;
let lastDriftMs = 0;
let syncInFlight: Promise<{ epochMs: number; source: TrustedTimeSource; driftMs: number }> | null = null;
let bgTimer: NodeJS.Timeout | null = null;

function monoNowMs(): number {
  return Number(process.hrtime.bigint() - baseMonoNs) / 1e6;
}

export function anchorTrustedTime(epochMs: number, source: TrustedTimeSource): void {
  if (!Number.isFinite(epochMs) || epochMs < 1577836800000) return; // sanity >= 2020-01-01
  const wallNow = Date.now();
  baseEpochMs = epochMs;
  baseMonoNs = process.hrtime.bigint();
  activeSource = source;
  lastSyncedAtMonoMs = Date.now();
  lastDriftMs = Math.round(epochMs - wallNow);
}

export function getTrustedNowMs(): number {
  if (activeSource === 'LOCAL_SYSTEM') {
    return Date.now();
  }
  return Math.round(baseEpochMs + monoNowMs());
}

export function getTrustedDate(): Date {
  return new Date(getTrustedNowMs());
}

export function getTrustedIsoString(): string {
  return new Date(getTrustedNowMs()).toISOString();
}

export function getTrustedTimeStatus() {
  return {
    serverTimeUtc: getTrustedIsoString(),
    serverEpochMs: getTrustedNowMs(),
    source: activeSource,
    driftMs: lastDriftMs,
    synced: activeSource !== 'LOCAL_SYSTEM',
    ageMs: lastSyncedAtMonoMs ? Math.max(0, Date.now() - lastSyncedAtMonoMs) : null
  };
}

function probeHttpHeadDate(targetUrl: string, timeoutMs = 1800): Promise<number> {
  return new Promise((resolve, reject) => {
    const startNs = process.hrtime.bigint();
    try {
      const req = https.request(
        targetUrl,
        { method: 'HEAD', timeout: timeoutMs },
        (res) => {
          const rttMs = Number(process.hrtime.bigint() - startNs) / 1e6;
          const dateHdr = res.headers?.date;
          res.resume();
          if (!dateHdr) {
            reject(new Error('No Date header'));
            return;
          }
          const parsed = Date.parse(dateHdr);
          if (!Number.isFinite(parsed)) {
            reject(new Error('Invalid Date header'));
            return;
          }
          // Compensate half round-trip latency + ~500ms HTTP 1-sec truncation midpoint
          resolve(Math.round(parsed + rttMs / 2));
        }
      );
      req.on('timeout', () => {
        req.destroy(new Error('Timeout'));
      });
      req.on('error', reject);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

export async function syncTrustedNetworkTime(): Promise<{
  epochMs: number;
  source: TrustedTimeSource;
  driftMs: number;
}> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const candidates: string[] = [];
      const customCloud = String(process.env.CLOUD_API_URL || process.env.PHARMA_CLOUD_URL || '').trim();
      if (customCloud && customCloud.startsWith('https://')) {
        candidates.push(`${customCloud.replace(/\/+$/, '')}/api/health`);
      }
      candidates.push(
        'https://www.google.com/generate_204',
        'https://cloudflare.com',
        'https://1.1.1.1'
      );

      const settled = await Promise.allSettled(candidates.map((url) => probeHttpHeadDate(url, 1800)));
      const samples = settled
        .filter((r): r is PromiseFulfilledResult<number> => r.status === 'fulfilled' && Number.isFinite(r.value))
        .map((r) => r.value)
        .sort((a, b) => a - b);

      if (samples.length > 0) {
        const median = samples[Math.floor(samples.length / 2)];
        const isCloud = Boolean(customCloud && settled[0]?.status === 'fulfilled');
        anchorTrustedTime(median, isCloud ? 'CLOUD_SYNC' : 'HTTPS_CONSENSUS');
      }
    } catch {
      // keep existing anchor or fallback cleanly
    } finally {
      syncInFlight = null;
    }

    return {
      epochMs: getTrustedNowMs(),
      source: activeSource,
      driftMs: lastDriftMs
    };
  })();

  return syncInFlight;
}

export function startTrustedTimeBackgroundSync(): void {
  if (process.env.NODE_ENV === 'test') return;
  if (bgTimer) return;
  void syncTrustedNetworkTime();
  bgTimer = setInterval(() => {
    void syncTrustedNetworkTime();
  }, 5 * 60 * 1000);
  bgTimer.unref();
}
