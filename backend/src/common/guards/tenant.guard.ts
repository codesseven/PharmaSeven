import { CanActivate, ExecutionContext, Injectable, BadRequestException, ForbiddenException, UnauthorizedException, Inject, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaClient } from '@prisma/client';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { getJwtSecret } from '../config/security.config';
import { normalizeTenantRole } from '../utils/role.utils';

let fallbackPrisma: PrismaClient | null = null;

@Injectable()
export class TenantGuard implements CanActivate {
  private readonly db: PrismaClient;

  constructor(
    @Optional() @Inject(PrismaService) private readonly prisma?: PrismaService,
    @Optional() @Inject(Reflector) private readonly reflector?: Reflector
  ) {
    if (this.prisma) {
      this.db = this.prisma;
    } else if (PrismaService.activeInstance) {
      this.db = PrismaService.activeInstance;
    } else {
      if (!fallbackPrisma) fallbackPrisma = new PrismaClient();
      this.db = fallbackPrisma;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Check if handler or controller has @Public() decorator
    if (this.reflector) {
      const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (isPublic) {
        return true;
      }
    }

    const url = (request.originalUrl || request.url || '').toLowerCase();
    const isPublicFallback =
      url.includes('/api/auth/login') ||
      url.includes('/api/auth/register') ||
      url.includes('/api/auth/forgot-password') ||
      url.includes('/api/auth/reset-password') ||
      url.includes('/api/tenant/register') ||
      url.includes('/api/tenant/verify-otp') ||
      url.includes('/api/tenant/plans') ||
      url.includes('/api/tenant/public/') ||
      url.includes('/api/tenant/payments/webhook') ||
      url.includes('/api/tenant/trial-application') ||
      url.includes('/api/distributor/register') ||
      url.includes('/api/livez') ||
      url.includes('/api/health') ||
      url.includes('/health');

    const authHeader = request.headers.authorization;
    let decodedToken: any = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        decodedToken = jwt.verify(token, getJwtSecret());
        const tokenRole = String(decodedToken?.role || '');
        const tokenUserId = decodedToken?.userId || decodedToken?.id;
        if (
          tokenUserId &&
          tokenRole !== 'SUPER_ADMIN' &&
          tokenRole !== 'SUB_ADMIN' &&
          !decodedToken?.isImpersonatedByAdmin
        ) {
          const liveUser = await this.db.user.findUnique({
            where: { id: String(tokenUserId) },
            select: { isActive: true, roleName: true }
          });
          if (!liveUser || !liveUser.isActive) {
            throw new UnauthorizedException('USER_SUSPENDED: Your user account is inactive or removed. Please contact your Store Owner.');
          }
          decodedToken.role = normalizeTenantRole(liveUser.roleName);
        } else if (tokenRole && tokenRole !== 'SUPER_ADMIN' && tokenRole !== 'SUB_ADMIN') {
          decodedToken.role = normalizeTenantRole(tokenRole);
        }
        request.user = decodedToken;
      } catch (err: any) {
        if (err instanceof UnauthorizedException) {
          throw err;
        }
        if (!isPublicFallback) {
          throw new UnauthorizedException('INVALID_TOKEN: Session expired or invalid signature');
        }
      }
    }

    if (!decodedToken && !isPublicFallback) {
      throw new UnauthorizedException('AUTH_REQUIRED: Signed-in Bearer session token is required.');
    }

    const rawTenant =
      request.headers['x-tenant-id'] ||
      request.query.tenantId ||
      request.body?.tenantId ||
      decodedToken?.tenantId;

    const tenantId = rawTenant;

    if (!tenantId) {
      if (isPublicFallback) {
        return true;
      }
      throw new BadRequestException('MISSING_TENANT_CONTEXT: Request must provide valid tenant context.');
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId);

    // Verify tenant exists in database
    let tenant = await this.db.tenant.findFirst({
      where: isUuid
        ? { OR: [{ id: tenantId }, { tenantCode: tenantId }] }
        : { tenantCode: tenantId }
    });

    const isSuper = decodedToken?.role === 'SUPER_ADMIN' || decodedToken?.role === 'SUB_ADMIN';

    // Recover cleanly when client only sent the unconfigured default 'TNT-RETAIL-001' fallback:
    // 1) Authenticated tenant users bind to their verified JWT store if their store uses another code.
    // 2) Super Admin / Sub Admin inspecting ERP falls back to the first active non-formulary store.
    if (!tenant && tenantId === 'TNT-RETAIL-001') {
      if (!isSuper && (decodedToken?.tenantDbId || (decodedToken?.tenantId && decodedToken.tenantId !== 'TNT-RETAIL-001'))) {
        tenant = await this.db.tenant.findFirst({
          where: decodedToken.tenantDbId
            ? { id: decodedToken.tenantDbId }
            : { tenantCode: decodedToken.tenantId }
        });
      } else if (isSuper) {
        tenant =
          (await this.db.tenant.findFirst({
            where: {
              tenantCode: { not: 'TNT-MASTER-FORMULARY' },
              businessType: 'RETAIL_PHARMACY',
              status: 'ACTIVE'
            },
            orderBy: { createdAt: 'asc' }
          })) ||
          (await this.db.tenant.findFirst({
            where: { tenantCode: { not: 'TNT-MASTER-FORMULARY' } },
            orderBy: { createdAt: 'asc' }
          }));
      }
    }

    if (!tenant) {
      if (
        decodedToken &&
        !isSuper &&
        (tenantId === decodedToken.tenantId || tenantId === decodedToken.tenantDbId || decodedToken.isImpersonatedByAdmin)
      ) {
        throw new UnauthorizedException('INVALID_TOKEN: Your store session is out of sync with the database. Please sign in again.');
      }
      throw new BadRequestException(`TENANT_NOT_FOUND: Business tenant '${tenantId}' does not exist`);
    }

    // Verify tenant ownership & active status for regular tenant users
    if (decodedToken && !isSuper) {
      // Verify active user status in DB if userId exists
      let userInDb: any = null;
      if (decodedToken.userId) {
        userInDb = await this.db.user.findUnique({ where: { id: decodedToken.userId } });
        if (!userInDb || !userInDb.isActive) {
          throw new UnauthorizedException('USER_DISABLED: User account is disabled or removed.');
        }
      }

      if (tenant.status === 'SUSPENDED' || tenant.status === 'REVOKED' || tenant.status === 'TERMINATED') {
        throw new ForbiddenException(
          `TENANT_${tenant.status}: Access restricted because this business account is ${tenant.status.toLowerCase()}.`
        );
      }

      const tokenTenantId = decodedToken.tenantId;
      const tokenTenantDbId = decodedToken.tenantDbId;

      const isDirectMatch =
        tenant.tenantCode === tokenTenantId ||
        tenant.id === tokenTenantDbId ||
        tenant.id === tokenTenantId;

      if (!isDirectMatch) {
        const membership = await this.db.businessMember.findFirst({
          where: {
            userId: decodedToken.userId,
            tenantId: tenant.id,
            isActive: true
          }
        });

        if (!membership) {
          const isOrgOwner =
            userInDb?.organizationId &&
            tenant.organizationId &&
            userInDb.organizationId === tenant.organizationId;

          if (!isOrgOwner) {
            throw new ForbiddenException(
              `FORBIDDEN_TENANT_ACCESS: You are not authorized to access business tenant '${tenantId}'`
            );
          }
        }
      }

      // Enforce hardware device lock / remote kill / revocation if x-device-fingerprint is present
      const deviceFp = String(request.headers['x-device-fingerprint'] || '').trim();
      if (deviceFp) {
        const dev = await this.db.device.findFirst({
          where: { tenantId: tenant.id, deviceFingerprint: deviceFp }
        });
        if (dev) {
          if (dev.status === 'KILL_SWITCH') {
            throw new ForbiddenException('DEVICE_KILL_SWITCH: This desktop application session has been stopped by Super Admin.');
          }
          if (dev.status === 'BLOCKED') {
            throw new ForbiddenException('DEVICE_BLOCKED: Access on this terminal has been locked by Super Admin. Contact support.');
          }
          if (dev.status === 'REVOKED') {
            throw new ForbiddenException('DEVICE_REVOKED: Access on this terminal has been revoked by Super Admin.');
          }
          if (dev.status === 'PENDING_APPROVAL') {
            throw new ForbiddenException('DEVICE_PENDING_APPROVAL: This computer is awaiting Super Admin authorization.');
          }
        }
      }

      // Intra-Tenant RBAC on sensitive governance & financial period routes
      const effectiveRole = String(userInDb?.roleName || decodedToken.role || 'Billing Staff');
      const isPrivilegedRole = effectiveRole === 'Owner' || effectiveRole === 'Branch Manager';
      if (!isPrivilegedRole) {
        const methodUpper = (request.method || '').toUpperCase();
        const isSensitiveAdminPath =
          url.includes('/api/tenant/staff') ||
          url.includes('/api/tenant/policies') ||
          url.includes('/api/tenant/terminals') ||
          url.includes('/api/accounts/financial-years/') ||
          (url.includes('/api/tenant/profile') && methodUpper === 'PUT');

        if (isSensitiveAdminPath) {
          const policyLog = await this.db.auditLog.findFirst({
            where: { tenantId: tenant.id, action: 'SECURITY_POLICY_SAVED' },
            orderBy: { createdAt: 'desc' }
          });
          const rbacOverrides = ((policyLog?.details as any)?.rbacOverrides || {}) as Record<string, string[]>;
          const perms: string[] = Array.isArray(rbacOverrides[effectiveRole]) ? rbacOverrides[effectiveRole] : [];
          const hasAdminRight = perms.includes('*') || perms.includes('admin') || (url.includes('/financial-years/') && perms.includes('accounts'));
          if (!hasAdminRight) {
            throw new ForbiddenException(`RBAC_DENIED: Role '${effectiveRole}' is not authorized to perform administrative changes.`);
          }
        }
      }
    }

    // Enforce Server-Side Read-Only Mode for Expired/Suspended/Revoked Licenses (fail-closed when unlicensed)
    if (!isSuper) {
      let lockStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'REVOKED' | 'UNLICENSED' = 'ACTIVE';
      if (tenant.status === 'SUSPENDED') {
        lockStatus = 'SUSPENDED';
      } else if (tenant.status === 'REVOKED' || tenant.status === 'TERMINATED') {
        lockStatus = 'REVOKED';
      } else if (tenant.status === 'EXPIRED') {
        lockStatus = 'EXPIRED';
      }

      if (lockStatus === 'ACTIVE') {
        const latestLicense = await this.db.license.findFirst({
          where: { tenantId: tenant.id },
          orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }]
        });
        if (!latestLicense) {
          lockStatus = 'UNLICENSED';
        } else {
          const now = new Date();
          const expiry = new Date(latestLicense.expiryDate);
          if (latestLicense.status === 'SUSPENDED') {
            lockStatus = 'SUSPENDED';
          } else if (latestLicense.status === 'REVOKED') {
            lockStatus = 'REVOKED';
          } else if (latestLicense.status === 'EXPIRED' || now > expiry) {
            lockStatus = 'EXPIRED';
          }
        }
      }

      const isLocked = lockStatus !== 'ACTIVE';
      request.isReadOnlyMode = isLocked;
      request.licenseLockStatus = lockStatus;

      if (isLocked) {
        const method = (request.method || '').toUpperCase();
        if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
          const isExempt =
            url.includes('/purchase-plan') ||
            url.includes('/payments/') ||
            url.includes('/activate-license') ||
            url.includes('/activate-trial') ||
            url.includes('/switch-workspace') ||
            url.includes('/switch-business') ||
            url.includes('/auth/logout') ||
            url.includes('/auth/login') ||
            url.includes('/desktop-updates/') ||
            url.includes('/trial-application');

          if (!isExempt) {
            const lockMessage =
              lockStatus === 'SUSPENDED'
                ? 'Your subscription has been suspended by administration. Your data is safely preserved in view-only mode.'
                : lockStatus === 'REVOKED'
                ? 'Your license key has been revoked. Your data is safely preserved in view-only mode until a valid license key is activated.'
                : lockStatus === 'UNLICENSED'
                ? 'No active subscription or license key found. Your data is preserved in view-only mode until you activate a plan or key.'
                : 'Your PHARMA SEVEN subscription has expired! Editing and new billing are locked in view-only mode until you renew your subscription or activate a license key.';

            throw new ForbiddenException({
              statusCode: 403,
              error: 'SUBSCRIPTION_EXPIRED_READ_ONLY',
              licenseStatus: lockStatus,
              message: lockMessage
            });
          }
        }
      }
    } else {
      request.isReadOnlyMode = false;
      request.licenseLockStatus = 'ACTIVE';
    }

    request.tenantId = tenant.tenantCode;
    request.tenantDbId = tenant.id;
    request.branchId = request.headers['x-branch-id'] || request.user?.branchId;
    return true;
  }
}
