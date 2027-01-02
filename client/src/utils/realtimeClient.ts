// PHARMA SEVEN - Multi-PC Sub-Second Real-Time Sync Engine, Request Coalescer & Micro-Cache
// Ensures multi-counter / 2-PC data transfers and reads complete in milliseconds cleanly.

import { useEffect, useRef } from 'react';

export interface RealtimeSyncEventDetail {
  seq: number;
  ts: number;
  tenantKey: string;
  method: string;
  path: string;
  domains: string[];
  actorClientId: string;
  source: 'sse' | 'local' | 'tab' | 'delta';
}

export const CLIENT_SESSION_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `cli-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const DOMAIN_URL_PREFIXES: Record<string, string[]> = {
  pos: ['/api/pos', '/api/invoices', '/api/medicines', '/api/batches'],
  invoices: ['/api/invoices', '/api/pos'],
  sales: ['/api/invoices', '/api/pos'],
  purchases: ['/api/purchases', '/api/suppliers', '/api/medicines', '/api/batches'],
  inventory: ['/api/inventory', '/api/medicines', '/api/batches', '/api/pos'],
  medicines: ['/api/medicines', '/api/inventory', '/api/pos', '/api/batches'],
  batches: ['/api/batches', '/api/inventory', '/api/medicines', '/api/compliance'],
  customers: ['/api/customers', '/api/partners'],
  suppliers: ['/api/suppliers', '/api/partners', '/api/distributor'],
  partners: ['/api/partners', '/api/customers', '/api/suppliers'],
  accounts: ['/api/accounts'],
  reports: ['/api/accounts', '/api/invoices', '/api/purchases', '/api/inventory'],
  compliance: ['/api/compliance', '/api/batches'],
  branches: ['/api/branches', '/api/tenant'],
  distributor: ['/api/distributor', '/api/b2b'],
  sectors: ['/api/sectors', '/api/tenant'],
  admin: ['/api/tenant/staff', '/api/tenant/terminals', '/api/tenant/policies'],
  settings: ['/api/tenant/store-profile', '/api/tenant/profile', '/api/tenant/policies'],
  profile: ['/api/tenant/store-profile', '/api/tenant/profile'],
  subscription: ['/api/tenant/license', '/api/tenant/plans', '/api/tenant/subscription'],
  dashboard: ['/api/tenant/', '/api/invoices', '/api/inventory', '/api/medicines', '/api/batches', '/api/purchases', '/api/accounts/dashboard'],
  superadmin: ['/api/super-admin', '/api/sub-admin'],
  sync: ['/api/sync']
};

export function inferDomainsFromUrl(urlPath: string): string[] {
  const p = String(urlPath || '').toLowerCase();
  const domains = new Set<string>(['dashboard']);

  if (p.includes('/api/pos')) {
    ['pos', 'invoices', 'sales', 'inventory', 'medicines', 'batches', 'customers', 'accounts', 'reports', 'compliance'].forEach((d) =>
      domains.add(d)
    );
  } else if (p.includes('/api/invoices')) {
    ['invoices', 'sales', 'pos', 'inventory', 'customers', 'accounts', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/purchases')) {
    ['purchases', 'inventory', 'medicines', 'batches', 'suppliers', 'accounts', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/medicines') || p.includes('/import-master-medicine')) {
    ['medicines', 'inventory', 'batches', 'pos', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/batches')) {
    ['batches', 'inventory', 'medicines', 'pos', 'compliance', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/inventory')) {
    ['inventory', 'medicines', 'batches', 'pos', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/customers')) {
    ['customers', 'pos', 'accounts', 'reports'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/suppliers') || p.includes('/api/partners') || p.includes('/api/doctors')) {
    ['suppliers', 'customers', 'partners', 'purchases', 'pos', 'accounts'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/accounts')) {
    ['accounts', 'reports', 'invoices', 'purchases'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/compliance')) {
    ['compliance', 'batches'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/branches')) {
    ['branches', 'inventory', 'admin'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/distributor') || p.includes('/api/b2b')) {
    ['distributor', 'suppliers', 'purchases', 'inventory', 'medicines', 'batches', 'invoices', 'sales', 'accounts', 'reports', 'compliance'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/sectors')) {
    ['sectors', 'inventory', 'compliance', 'medicines'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/tenant')) {
    ['admin', 'settings', 'subscription', 'profile', 'branches'].forEach((d) => domains.add(d));
  } else if (p.includes('/api/sync')) {
    ['sync', 'inventory', 'medicines', 'batches', 'invoices', 'customers', 'suppliers', 'accounts', 'reports'].forEach((d) =>
      domains.add(d)
    );
  } else if (p.includes('/api/super-admin') || p.includes('/api/sub-admin')) {
    ['superadmin', 'subscription', 'medicines', 'admin', 'settings'].forEach((d) => domains.add(d));
  } else {
    domains.add('all');
  }

  return Array.from(domains);
}

interface CacheEntry {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: ArrayBuffer;
  storedAt: number;
}

const MICRO_CACHE_TTL_MS = 1200;
const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<CacheEntry>>();

function buildResponseFromEntry(entry: CacheEntry): Response {
  return new Response(entry.body.slice(0), {
    status: entry.status,
    statusText: entry.statusText,
    headers: new Headers(entry.headers)
  });
}

export function clearAllApiCache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}

export function invalidateCacheForDomains(domains: string[]): void {
  if (!Array.isArray(domains) || domains.length === 0) return;
  if (domains.includes('all') || domains.includes('ALL')) {
    responseCache.clear();
    return;
  }

  const prefixes = new Set<string>();
  for (const d of domains) {
    const mapped = DOMAIN_URL_PREFIXES[d];
    if (mapped) mapped.forEach((p) => prefixes.add(p));
  }
  if (prefixes.size === 0) return;

  for (const key of responseCache.keys()) {
    const lowerKey = key.toLowerCase();
    for (const prefix of prefixes) {
      if (lowerKey.includes(prefix)) {
        responseCache.delete(key);
        break;
      }
    }
  }
}

export function shouldUseFastGetCache(urlStr: string, init?: RequestInit): boolean {
  const method = String(init?.method || 'GET').toUpperCase();
  if (method !== 'GET') return false;
  if (!urlStr.startsWith('/api/') && !urlStr.includes('/api/')) return false;
  if (init?.cache === 'no-store' || init?.cache === 'reload') return false;
  const headers = new Headers(init?.headers || {});
  if (headers.get('x-no-cache') === '1') return false;
  if ((headers.get('accept') || '').includes('text/event-stream')) return false;

  const lower = urlStr.toLowerCase();
  if (
    lower.includes('/api/auth/') ||
    lower.includes('/api/sync/events') ||
    lower.includes('/api/sync/delta') ||
    lower.includes('/api/sync/status') ||
    lower.includes('/api/ai/') ||
    lower.includes('/api/desktop/')
  ) {
    return false;
  }
  return true;
}

export async function fastCachedGet(
  tenantKey: string,
  urlStr: string,
  performNetworkFetch: () => Promise<Response>
): Promise<Response> {
  const cacheKey = `${tenantKey}::${urlStr}`;
  const existing = responseCache.get(cacheKey);
  if (existing && Date.now() - existing.storedAt < MICRO_CACHE_TTL_MS) {
    return buildResponseFromEntry(existing);
  }

  const pending = inFlightRequests.get(cacheKey);
  if (pending) {
    const shared = await pending;
    return buildResponseFromEntry(shared);
  }

  const task = (async (): Promise<CacheEntry> => {
    const res = await performNetworkFetch();
    const buf = await res.arrayBuffer();
    const headers: Array<[string, string]> = [];
    res.headers.forEach((v, k) => headers.push([k, v]));
    const entry: CacheEntry = {
      status: res.status,
      statusText: res.statusText,
      headers,
      body: buf,
      storedAt: Date.now()
    };
    if (res.ok && buf.byteLength < 4 * 1024 * 1024) {
      responseCache.set(cacheKey, entry);
      if (responseCache.size > 250) {
        const oldestKey = responseCache.keys().next().value;
        if (oldestKey) responseCache.delete(oldestKey);
      }
    }
    return entry;
  })();

  inFlightRequests.set(cacheKey, task);
  try {
    const entry = await task;
    return buildResponseFromEntry(entry);
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

let tabChannel: BroadcastChannel | null = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    tabChannel = new BroadcastChannel('pharmaseven_realtime_bus');
  }
} catch {
  tabChannel = null;
}

export function emitRealtimeDataSync(detail: RealtimeSyncEventDetail): void {
  invalidateCacheForDomains(detail.domains);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pharmaseven:data-sync', { detail }));
  }
}

export function notifyLocalMutation(urlPath: string, method: string): void {
  const domains = inferDomainsFromUrl(urlPath);
  const detail: RealtimeSyncEventDetail = {
    seq: Date.now(),
    ts: Date.now(),
    tenantKey: localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id') || '',
    method,
    path: urlPath,
    domains,
    actorClientId: CLIENT_SESSION_ID,
    source: 'local'
  };
  emitRealtimeDataSync(detail);
  try {
    tabChannel?.postMessage({ ...detail, source: 'tab' });
  } catch {
    // ignore closed channel
  }
}

class RealtimeSyncStreamClient {
  private abortController: AbortController | null = null;
  private reconnectTimer: number | null = null;
  private activeTenantKey = '';
  private running = false;
  private lastSeq = 0;
  private retryDelayMs = 250;
  private boundListenersAttached = false;

  constructor() {
    if (tabChannel) {
      tabChannel.onmessage = (ev: MessageEvent) => {
        const data = ev?.data as RealtimeSyncEventDetail | undefined;
        if (data && data.actorClientId !== CLIENT_SESSION_ID && Array.isArray(data.domains)) {
          emitRealtimeDataSync({ ...data, source: 'tab' });
        }
      };
    }
  }

  private attachWindowListeners() {
    if (this.boundListenersAttached || typeof window === 'undefined') return;
    this.boundListenersAttached = true;

    const triggerCatchup = () => {
      if (this.running) void this.fetchDeltaCatchup();
    };
    window.addEventListener('online', () => {
      if (this.running) {
        void this.fetchDeltaCatchup();
        this.restartStreamImmediate();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') triggerCatchup();
    });
  }

  start(tenantId: string): void {
    const cleanTenant = String(tenantId || '').trim();
    if (!cleanTenant) return;
    this.attachWindowListeners();

    if (this.running && this.activeTenantKey === cleanTenant && this.abortController) {
      return;
    }

    this.stop(false);
    this.activeTenantKey = cleanTenant;
    this.running = true;
    this.lastSeq = 0;
    this.retryDelayMs = 250;
    void this.connectStreamLoop();
  }

  stop(clearTenant = true): void {
    this.running = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.abortController) {
      try {
        this.abortController.abort();
      } catch {}
      this.abortController = null;
    }
    if (clearTenant) {
      this.activeTenantKey = '';
      this.lastSeq = 0;
    }
  }

  private restartStreamImmediate(): void {
    if (!this.running) return;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.abortController) {
      try {
        this.abortController.abort();
      } catch {}
      this.abortController = null;
    }
    this.retryDelayMs = 200;
    void this.connectStreamLoop();
  }

  private async fetchDeltaCatchup(): Promise<void> {
    const token =
      localStorage.getItem('auth_token') ||
      sessionStorage.getItem('auth_token') ||
      localStorage.getItem('superadmin_token') ||
      sessionStorage.getItem('superadmin_token');
    if (!token || !this.running) return;

    try {
      const res = await fetch(`/api/sync/delta?sinceSeq=${this.lastSeq}`, {
        headers: { 'x-no-cache': '1' },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.currentSeq === 'number' && data.currentSeq > this.lastSeq) {
        this.lastSeq = data.currentSeq;
      }
      if (Array.isArray(data.events) && data.events.length > 0) {
        const domainSet = new Set<string>();
        let latestPath = '';
        for (const ev of data.events) {
          if (ev.actorClientId === CLIENT_SESSION_ID) continue;
          if (Array.isArray(ev.domains)) ev.domains.forEach((d: string) => domainSet.add(d));
          latestPath = ev.path || latestPath;
        }
        if (domainSet.size > 0) {
          emitRealtimeDataSync({
            seq: this.lastSeq,
            ts: Date.now(),
            tenantKey: this.activeTenantKey,
            method: 'DELTA',
            path: latestPath,
            domains: Array.from(domainSet),
            actorClientId: 'remote',
            source: 'delta'
          });
        }
      }
    } catch {
      // ignore offline catch-up attempt
    }
  }

  private async connectStreamLoop(): Promise<void> {
    if (!this.running) return;

    const token =
      localStorage.getItem('auth_token') ||
      sessionStorage.getItem('auth_token') ||
      localStorage.getItem('superadmin_token') ||
      sessionStorage.getItem('superadmin_token');

    if (!token) {
      this.scheduleReconnect(1000);
      return;
    }

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const res = await fetch(`/api/sync/events?sinceSeq=${this.lastSeq}`, {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          'x-no-cache': '1'
        },
        cache: 'no-store',
        signal: controller.signal
      });

      if (!res.ok || !res.body) {
        throw new Error(`SSE HTTP ${res.status}`);
      }

      this.retryDelayMs = 250;
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let currentEvent = 'message';
      let currentDataLines: string[] = [];

      while (this.running) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf('\n');
        while (newlineIdx !== -1) {
          const rawLine = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 1);
          const line = rawLine.replace(/\r$/, '');

          if (line === '') {
            if (currentDataLines.length > 0) {
              const jsonText = currentDataLines.join('\n');
              this.handleSseFrame(currentEvent, jsonText);
            }
            currentEvent = 'message';
            currentDataLines = [];
          } else if (line.startsWith(':')) {
            // heartbeat comment ping
          } else if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            currentDataLines.push(line.slice(5).trim());
          }
          newlineIdx = buffer.indexOf('\n');
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || !this.running) return;
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }

    if (this.running) {
      const delay = this.retryDelayMs;
      this.retryDelayMs = Math.min(3000, Math.round(this.retryDelayMs * 1.6));
      this.scheduleReconnect(delay);
    }
  }

  private scheduleReconnect(delayMs: number) {
    if (!this.running || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectStreamLoop();
    }, delayMs);
  }

  private handleSseFrame(eventName: string, jsonText: string) {
    try {
      const parsed = JSON.parse(jsonText);
      if (eventName === 'connected') {
        if (typeof parsed.currentSeq === 'number' && parsed.currentSeq > this.lastSeq) {
          this.lastSeq = parsed.currentSeq;
        }
        window.dispatchEvent(new CustomEvent('pharmaseven:realtime-connected', { detail: parsed }));
        return;
      }
      if (eventName === 'mutation') {
        if (typeof parsed.seq === 'number' && parsed.seq > this.lastSeq) {
          this.lastSeq = parsed.seq;
        }
        const detail: RealtimeSyncEventDetail = {
          seq: parsed.seq || 0,
          ts: parsed.ts || Date.now(),
          tenantKey: parsed.tenantKey || '',
          method: parsed.method || 'POST',
          path: parsed.path || '',
          domains: Array.isArray(parsed.domains) ? parsed.domains : ['all'],
          actorClientId: parsed.actorClientId || '',
          source: 'sse'
        };
        // Avoid redundant duplicate event if THIS tab already emitted locally on HTTP success
        if (detail.actorClientId && detail.actorClientId === CLIENT_SESSION_ID) {
          return;
        }
        emitRealtimeDataSync(detail);
      }
    } catch {
      // ignore malformed frame
    }
  }
}

export const realtimeSync = new RealtimeSyncStreamClient();

/**
 * Subscribe a module or widget to instantaneous sub-second multi-PC updates for specific data domains.
 * Runs silently in background without blocking forms or modals.
 */
export function useRealtimeRefresh(domains: string[], refreshFn: () => any, debounceMs = 45): void {
  const fnRef = useRef(refreshFn);
  fnRef.current = refreshFn;
  const domainsKey = domains.join('|');

  useEffect(() => {
    const allowed = new Set(domainsKey.split('|').filter(Boolean));
    let timer: number | null = null;

    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<RealtimeSyncEventDetail>).detail;
      if (!detail || !Array.isArray(detail.domains)) return;
      const matches =
        detail.domains.includes('all') ||
        detail.domains.includes('ALL') ||
        detail.domains.some((d) => allowed.has(d));
      if (!matches) return;

      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        try {
          fnRef.current?.();
        } catch {
          // ignore background refresh error
        }
      }, debounceMs);
    };

    window.addEventListener('pharmaseven:data-sync', handler);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('pharmaseven:data-sync', handler);
    };
  }, [domainsKey, debounceMs]);
}
