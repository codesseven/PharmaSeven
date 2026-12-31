import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException, Inject, Optional } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { getJwtSecret } from '../config/security.config';

let guardPrisma: PrismaClient | null = null;
function getPrisma(injected?: PrismaService): PrismaClient {
  if (injected) return injected;
  if (PrismaService.activeInstance) return PrismaService.activeInstance;
  if (!guardPrisma) guardPrisma = new PrismaClient();
  return guardPrisma;
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(@Optional() @Inject(PrismaService) private readonly prisma?: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('SUPER_ADMIN_UNAUTHORIZED: Valid Super Admin Bearer token required');
    }

    const token = authHeader.split(' ')[1];
    let decoded: any;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      throw new UnauthorizedException('INVALID_TOKEN: Session expired or invalid signature');
    }

    if (decoded.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('FORBIDDEN_PHARMACY_ACCOUNT: Super Admin authority required');
    }

    if (decoded.id) {
      const db = getPrisma(this.prisma);
      const admin = await db.superAdmin.findUnique({ where: { id: decoded.id }, select: { id: true, isActive: true, email: true, adminLevel: true } });
      if (!admin || !admin.isActive) {
        throw new UnauthorizedException('SUPER_ADMIN_REVOKED: Super Admin account is inactive or no longer exists.');
      }
    }

    request.superAdmin = decoded;
    request.user = decoded;
    return true;
  }
}

const SCOPE_ALIASES: Record<string, string[]> = {
  DEVICES_VIEW: ['HARDWARE_VIEW'],
  HARDWARE_VIEW: ['DEVICES_VIEW'],
  DEVICES_REVOKE: ['HARDWARE_REVOKE'],
  HARDWARE_REVOKE: ['DEVICES_REVOKE'],
  LICENSES_EXTEND: ['LICENSES_MANAGE'],
  LICENSES_MANAGE: ['LICENSES_EXTEND']
};

function hasEffectiveSubAdminScope(liveScopes: string[], requiredScope: string): boolean {
  if (liveScopes.includes(requiredScope)) return true;
  const aliases = SCOPE_ALIASES[requiredScope] || [];
  return aliases.some((alias) => liveScopes.includes(alias));
}

@Injectable()
export class SubAdminGuard implements CanActivate {
  constructor(
    private readonly requiredScope?: string,
    @Optional() @Inject(PrismaService) private readonly prisma?: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('SUB_ADMIN_UNAUTHORIZED: Administrative Bearer token required');
    }

    const token = authHeader.split(' ')[1];
    let decoded: any;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      throw new UnauthorizedException('INVALID_TOKEN: Administrative session expired or invalid');
    }

    if (decoded.role !== 'SUB_ADMIN' && decoded.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('ACCESS_DENIED: Administrative authority required');
    }

    const db = getPrisma(this.prisma);
    if (decoded.role === 'SUPER_ADMIN') {
      if (decoded.id) {
        const admin = await db.superAdmin.findUnique({ where: { id: decoded.id }, select: { isActive: true } });
        if (!admin || !admin.isActive) {
          throw new UnauthorizedException('SUPER_ADMIN_REVOKED: Administrative session revoked.');
        }
      }
      request.subAdmin = decoded;
      return true;
    }

    // Dynamically check active status and live permission scopes from DB for SUB_ADMIN
    let liveScopes: string[] = Array.isArray(decoded.permissionScopes) ? decoded.permissionScopes : [];
    if (decoded.id) {
      const subAdmin = await db.subAdmin.findUnique({
        where: { id: decoded.id },
        select: { isActive: true, permissionScopes: true }
      });
      if (!subAdmin || !subAdmin.isActive) {
        throw new UnauthorizedException('SUB_ADMIN_SUSPENDED: Sub-admin account is inactive or disabled.');
      }
      if (Array.isArray(subAdmin.permissionScopes)) {
        liveScopes = subAdmin.permissionScopes.map(String);
      }
    }

    if (liveScopes.includes('ALL')) {
      request.subAdmin = { ...decoded, permissionScopes: liveScopes };
      return true;
    }

    if (this.requiredScope && !hasEffectiveSubAdminScope(liveScopes, this.requiredScope)) {
      throw new ForbiddenException(`PRIVILEGE_RESTRICTED: Missing required scope: ${this.requiredScope}`);
    }

    request.subAdmin = { ...decoded, permissionScopes: liveScopes };
    return true;
  }
}
