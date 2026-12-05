import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Inject, Optional } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { RealtimeSyncService } from './realtime-sync.service';

@Injectable()
export class RealtimeMutationInterceptor implements NestInterceptor {
  constructor(@Optional() @Inject(RealtimeSyncService) private readonly realtimeSync?: RealtimeSyncService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (!this.realtimeSync || context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const method = String(req?.method || 'GET').toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    const rawPath = String(req?.originalUrl || req?.url || '').split('?')[0];
    const lower = rawPath.toLowerCase();

    // Skip auth handshakes, stateless AI chat turns, and backup verification reads
    if (
      lower.startsWith('/api/auth/') ||
      lower.includes('/api/ai/conversations') ||
      lower.includes('/api/ai/messages') ||
      lower.includes('/api/ai/attachments') ||
      lower.includes('/api/desktop/backup/verify')
    ) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        const tenantKeys: string[] = [];
        if (req.tenantDbId) tenantKeys.push(String(req.tenantDbId));
        if (req.tenantId) tenantKeys.push(String(req.tenantId));
        const hdrTenant = req.headers?.['x-tenant-id'];
        if (hdrTenant) tenantKeys.push(String(hdrTenant));
        if (lower.startsWith('/api/super-admin') || lower.startsWith('/api/sub-admin') || tenantKeys.length === 0) {
          tenantKeys.push('GLOBAL');
        }

        const actorClientId = String(req.headers?.['x-client-session-id'] || '');
        this.realtimeSync!.publishMutation({
          tenantKeys,
          method,
          path: rawPath,
          actorClientId
        });
      })
    );
  }
}
