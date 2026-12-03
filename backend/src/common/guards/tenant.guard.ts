import { CanActivate, ExecutionContext, Injectable, BadRequestException, ForbiddenException, UnauthorizedException, Inject, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaClient } from '@prisma/client';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const JWT_SECRET = process.env.JWT_SECRET || 'CODESSEVEN_SUPER_ADMIN_JWT_SECRET_8819';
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

    const rawTenant =
      request.headers['x-tenant-id'] ||
      request.query.tenantId ||
      request.body?.tenantId;

    const authHeader = request.headers.authorization;
    let decodedToken: any = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        decodedToken = jwt.verify(token, JWT_SECRET);
        request.user = decodedToken;
      } catch (err) {
        if (!isPublicFallback) {
          throw new UnauthorizedException('INVALID_TOKEN: Session expired or invalid signature');
        }
      }
    }

    const tenantId = rawTenant || decodedToken?.tenantId;

    if (!tenantId) {
      if (isPublicFallback) {
        return true;
      }
      throw new BadRequestException('MISSING_TENANT_CONTEXT: Request must provide x-tenant-id');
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

    // If authenticated as regular tenant user, verify tenant authorization
    if (decodedToken) {
      const isSuper = decodedToken.role === 'SUPER_ADMIN' || decodedToken.role === 'SUB_ADMIN';
      if (!isSuper) {
        const tokenTenantId = decodedToken.tenantId;
        const tokenTenantDbId = decodedToken.tenantDbId;

        const isDirectMatch =
          tenant.tenantCode === tokenTenantId ||
          tenant.id === tokenTenantDbId ||
          tenant.id === tokenTenantId;

        if (!isDirectMatch) {
          // Check if user is a member of this tenant via BusinessMember
          const membership = await this.db.businessMember.findFirst({
            where: {
              userId: decodedToken.userId,
              tenantId: tenant.id,
              isActive: true
            }
          });

          if (!membership) {
            // Check if user belongs to same Organization
            const userInDb = await this.db.user.findUnique({
              where: { id: decodedToken.userId }
            });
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
      }
    }

    // Enforce Server-Side Read-Only Mode for Expired Trials and Subscriptions
    const isSuper = decodedToken?.role === 'SUPER_ADMIN' || decodedToken?.role === 'SUB_ADMIN';
    if (!isSuper) {
      let isExpired = tenant.status === 'EXPIRED' || tenant.status === 'SUSPENDED';
      if (!isExpired) {
        const latestLicense = await this.db.license.findFirst({
          where: { tenantId: tenant.id },
          orderBy: { createdAt: 'desc' }
        });
        if (latestLicense) {
          const now = new Date();
          const expiryWithGrace = latestLicense.graceEndDate
            ? new Date(latestLicense.graceEndDate)
            : new Date(latestLicense.expiryDate.getTime() + (latestLicense.gracePeriodDays || 7) * 86400000);
          if (latestLicense.status === 'EXPIRED' || latestLicense.status === 'SUSPENDED' || now > expiryWithGrace) {
            isExpired = true;
          }
        }
      }

      if (isExpired) {
        request.isReadOnlyMode = true;
        const method = (request.method || '').toUpperCase();
        if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
          const url = (request.originalUrl || request.url || '').toLowerCase();
          const isExempt =
            url.includes('/purchase-plan') ||
            url.includes('/payments/') ||
            url.includes('/activate-license') ||
            url.includes('/activate-trial') ||
            url.includes('/switch-workspace') ||
            url.includes('/switch-business') ||
            url.includes('/auth/logout') ||
            url.includes('/auth/login') ||
            url.includes('/trial-application');

          if (!isExempt) {
            throw new ForbiddenException({
              statusCode: 403,
              error: 'SUBSCRIPTION_EXPIRED_READ_ONLY',
              message: 'Your Free Trial Has Expired! Your data is safe and available for viewing. To continue adding, editing, or billing, please choose a subscription plan.'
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
