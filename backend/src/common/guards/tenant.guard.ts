import { CanActivate, ExecutionContext, Injectable, BadRequestException, ForbiddenException, UnauthorizedException, Inject, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaClient } from '@prisma/client';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { getJwtSecret } from '../config/security.config';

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
      url.includes('/api/tenant/register') ||
      url.includes('/api/tenant/verify-otp') ||
      url.includes('/api/tenant/plans') ||
      url.includes('/api/tenant/public/') ||
      url.includes('/api/tenant/payments/webhook') ||
      url.includes('/api/tenant/trial-application') ||
      url.includes('/api/distributor/register') ||
      url.includes('/api/health') ||
      url.includes('/health');

    const authHeader = request.headers.authorization;
    let decodedToken: any = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        decodedToken = jwt.verify(token, getJwtSecret());
        request.user = decodedToken;
      } catch {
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
    const tenant = await this.db.tenant.findFirst({
      where: isUuid
        ? { OR: [{ id: tenantId }, { tenantCode: tenantId }] }
        : { tenantCode: tenantId }
    });

    if (!tenant) {
      throw new BadRequestException(`TENANT_NOT_FOUND: Business tenant '${tenantId}' does not exist`);
    }

    // Verify tenant ownership & active status for regular tenant users
    const isSuper = decodedToken?.role === 'SUPER_ADMIN' || decodedToken?.role === 'SUB_ADMIN';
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

      // Enforce device revocation if x-device-fingerprint is present
      const deviceFp = String(request.headers['x-device-fingerprint'] || '').trim();
      if (deviceFp) {
        const dev = await this.db.device.findFirst({
          where: { tenantId: tenant.id, deviceFingerprint: deviceFp }
        });
        if (dev && dev.status === 'REVOKED') {
          throw new ForbiddenException('DEVICE_REVOKED: This terminal has been revoked by administration.');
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
      let isExpired =
        tenant.status === 'EXPIRED' ||
        tenant.status === 'SUSPENDED' ||
        tenant.status === 'REVOKED' ||
        tenant.status === 'TERMINATED';

      if (!isExpired) {
        const latestLicense = await this.db.license.findFirst({
          where: { tenantId: tenant.id },
          orderBy: { createdAt: 'desc' }
        });
        if (!latestLicense) {
          isExpired = true;
        } else {
          const now = new Date();
          const expiryWithGrace = latestLicense.graceEndDate
            ? new Date(latestLicense.graceEndDate)
            : new Date(latestLicense.expiryDate.getTime() + (latestLicense.gracePeriodDays || 7) * 86400000);
          if (
            latestLicense.status === 'EXPIRED' ||
            latestLicense.status === 'SUSPENDED' ||
            latestLicense.status === 'REVOKED' ||
            now > expiryWithGrace
          ) {
            isExpired = true;
          }
        }
      }

      if (isExpired) {
        request.isReadOnlyMode = true;
        const method = (request.method || '').toUpperCase();
        if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
          const isExempt =
            url.includes('/purchase-plan') ||
            url.includes('/payments/') ||
            url.includes('/activate-license') ||
            url.includes('/switch-workspace') ||
            url.includes('/switch-business') ||
            url.includes('/auth/logout') ||
            url.includes('/auth/login') ||
            url.includes('/trial-application');

          if (!isExempt) {
            throw new ForbiddenException({
              statusCode: 403,
              error: 'SUBSCRIPTION_EXPIRED_READ_ONLY',
              message: 'Your subscription or trial is not active! Your data is safely preserved in read-only mode. Please activate a valid license key or subscription plan to resume billing and edits.'
            });
          }
        }
      }
    }

    request.tenantId = tenant.tenantCode;
    request.tenantDbId = tenant.id;
    request.branchId = request.headers['x-branch-id'] || request.user?.branchId;
    return true;
  }
}
