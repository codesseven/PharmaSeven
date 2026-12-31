import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, Optional, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizeTenantRole } from '../utils/role.utils';

export const ROLES_METADATA_KEY = 'pharmaseven_allowed_roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_METADATA_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Optional() @Inject(Reflector) private readonly reflector?: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.reflector) return true;
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_METADATA_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const rawUserRole = request?.user?.role || request?.user?.subAdminRole;
    if (!rawUserRole) {
      throw new ForbiddenException('ROLE_FORBIDDEN: Authenticated role is required for this operation.');
    }

    const userRole = normalizeTenantRole(rawUserRole);
    if (userRole === 'Super Admin' || userRole === 'SUB_ADMIN' || request?.user?.isImpersonatedByAdmin) {
      return true;
    }

    const allowedNormalized = requiredRoles.map((r) => normalizeTenantRole(r));
    if (!allowedNormalized.includes(userRole)) {
      throw new ForbiddenException(
        `ROLE_FORBIDDEN: Role '${userRole}' is not authorized for this action. Required: ${allowedNormalized.join(' or ')}.`
      );
    }

    return true;
  }
}
