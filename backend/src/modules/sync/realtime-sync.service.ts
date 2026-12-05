import { Injectable, OnModuleDestroy } from '@nestjs/common';

export interface RealtimeMutationEvent {
  seq: number;
  ts: number;
  tenantKey: string;
  method: string;
  path: string;
  domains: string[];
  actorClientId: string;
}

interface SseSubscriber {
  id: string;
  tenantKeys: Set<string>;
  res: any;
  heartbeatTimer: NodeJS.Timeout;
}

@Injectable()
export class RealtimeSyncService implements OnModuleDestroy {
  private readonly subscribersByTenant = new Map<string, Set<SseSubscriber>>();
  private readonly allSubscribers = new Set<SseSubscriber>();
  private readonly seqByTenant = new Map<string, number>();
  private readonly historyByTenant = new Map<string, RealtimeMutationEvent[]>();
  private subCounter = 0;

  onModuleDestroy() {
    for (const sub of this.allSubscribers) {
      clearInterval(sub.heartbeatTimer);
      try {
        sub.res.end();
      } catch {
        // ignore closed sockets
      }
    }
    this.allSubscribers.clear();
    this.subscribersByTenant.clear();
  }

  inferDomainsFromPath(urlPath: string): string[] {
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
      ['distributor', 'suppliers', 'purchases', 'inventory', 'batches', 'accounts', 'reports'].forEach((d) => domains.add(d));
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

  getCurrentSeq(tenantKeys: string[]): number {
    let max = 0;
    for (const k of tenantKeys) {
      const val = this.seqByTenant.get(k) || 0;
      if (val > max) max = val;
    }
    return max;
  }

  getDeltaSince(tenantKeys: string[], sinceSeq: number): { currentSeq: number; events: RealtimeMutationEvent[] } {
    const cleanKeys = Array.from(new Set(tenantKeys.filter(Boolean).map((k) => k.trim())));
    if (!cleanKeys.includes('GLOBAL')) cleanKeys.push('GLOBAL');

    const currentSeq = this.getCurrentSeq(cleanKeys);
    const seen = new Set<string>();
    const events: RealtimeMutationEvent[] = [];

    for (const k of cleanKeys) {
      const list = this.historyByTenant.get(k) || [];
      for (const ev of list) {
        if (ev.seq > sinceSeq) {
          const dedupeKey = `${ev.seq}:${ev.ts}:${ev.path}`;
          if (!seen.has(dedupeKey)) {
            seen.add(dedupeKey);
            events.push(ev);
          }
        }
      }
    }

    events.sort((a, b) => a.ts - b.ts || a.seq - b.seq);
    return { currentSeq, events };
  }

  subscribe(req: any, res: any, rawTenantKeys: string[], sinceSeq?: number): void {
    const keys = Array.from(
      new Set(
        rawTenantKeys
          .filter(Boolean)
          .map((k) => String(k).trim())
          .concat(['GLOBAL'])
      )
    );

    try {
      req.socket?.setNoDelay?.(true);
      req.socket?.setKeepAlive?.(true, 15000);
    } catch {
      // ignore non-TCP transports
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const currentSeq = this.getCurrentSeq(keys);
    const id = `sub-${++this.subCounter}`;
    const heartbeatTimer = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        cleanup();
      }
    }, 18000);

    const subscriber: SseSubscriber = {
      id,
      tenantKeys: new Set(keys),
      res,
      heartbeatTimer
    };

    this.allSubscribers.add(subscriber);
    for (const k of keys) {
      let set = this.subscribersByTenant.get(k);
      if (!set) {
        set = new Set();
        this.subscribersByTenant.set(k, set);
      }
      set.add(subscriber);
    }

    const cleanup = () => {
      clearInterval(heartbeatTimer);
      this.allSubscribers.delete(subscriber);
      for (const k of subscriber.tenantKeys) {
        const set = this.subscribersByTenant.get(k);
        if (set) {
          set.delete(subscriber);
          if (set.size === 0) this.subscribersByTenant.delete(k);
        }
      }
      try {
        res.end();
      } catch {
        // ignore
      }
    };

    req.on('close', cleanup);
    res.on('close', cleanup);

    // Send initial connection ack + any missed deltas synchronously
    try {
      res.write(`event: connected\ndata: ${JSON.stringify({ id, currentSeq, ts: Date.now() })}\n\n`);
      if (typeof sinceSeq === 'number' && !Number.isNaN(sinceSeq) && sinceSeq >= 0 && sinceSeq < currentSeq) {
        const { events } = this.getDeltaSince(keys, sinceSeq);
        for (const ev of events) {
          res.write(`event: mutation\ndata: ${JSON.stringify(ev)}\n\n`);
        }
      }
    } catch {
      cleanup();
    }
  }

  publishMutation(input: {
    tenantKeys: string[];
    method: string;
    path: string;
    domains?: string[];
    actorClientId?: string;
  }): RealtimeMutationEvent {
    const keys = Array.from(new Set(input.tenantKeys.filter(Boolean).map((k) => String(k).trim())));
    if (keys.length === 0) keys.push('GLOBAL');

    const primaryKey = keys[0];
    const nextSeq = (this.seqByTenant.get(primaryKey) || 0) + 1;
    for (const k of keys) {
      this.seqByTenant.set(k, Math.max(this.seqByTenant.get(k) || 0, nextSeq));
    }

    const event: RealtimeMutationEvent = {
      seq: nextSeq,
      ts: Date.now(),
      tenantKey: primaryKey,
      method: input.method,
      path: input.path,
      domains: input.domains && input.domains.length > 0 ? input.domains : this.inferDomainsFromPath(input.path),
      actorClientId: input.actorClientId || ''
    };

    for (const k of keys) {
      let hist = this.historyByTenant.get(k);
      if (!hist) {
        hist = [];
        this.historyByTenant.set(k, hist);
      }
      hist.push(event);
      if (hist.length > 200) hist.splice(0, hist.length - 200);
    }

    // Fan-out instantaneously across all matching connected PCs / browser tabs
    const delivered = new Set<SseSubscriber>();
    const payload = `event: mutation\ndata: ${JSON.stringify(event)}\n\n`;
    for (const k of keys) {
      const subs = this.subscribersByTenant.get(k);
      if (!subs) continue;
      for (const sub of subs) {
        if (delivered.has(sub)) continue;
        delivered.add(sub);
        try {
          sub.res.write(payload);
        } catch {
          // cleaned up asynchronously on socket close
        }
      }
    }

    return event;
  }

  getActiveSubscriberCount(): number {
    return this.allSubscribers.size;
  }
}
