import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'CODESSEVEN_SUPER_ADMIN_JWT_SECRET_8819';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('SUPER_ADMIN_UNAUTHORIZED: Valid Super Admin Bearer token required');
    }

    const token = authHeader.split(' ')[1];
    try {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      if (decoded.role !== 'SUPER_ADMIN') {
        throw new ForbiddenException('FORBIDDEN_PHARMACY_ACCOUNT: Super Admin authority required');
      }
      request.superAdmin = decoded;
      return true;
    } catch (err) {
      throw new UnauthorizedException('INVALID_TOKEN: Session expired or invalid signature');
    }
  }
}

@Injectable()
export class SubAdminGuard implements CanActivate {
  constructor(private readonly requiredScope?: string) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('SUB_ADMIN_UNAUTHORIZED: Administrative Bearer token required');
    }

    const token = authHeader.split(' ')[1];
    try {
      const decoded: any = jwt.verify(token, JWT_SECRET);
      if (decoded.role !== 'SUB_ADMIN' && decoded.role !== 'SUPER_ADMIN') {
        throw new ForbiddenException('ACCESS_DENIED: Administrative authority required');
      }

      if (decoded.role === 'SUPER_ADMIN' || (decoded.permissionScopes && decoded.permissionScopes.includes('ALL'))) {
        request.subAdmin = decoded;
        return true;
      }

      if (this.requiredScope && (!decoded.permissionScopes || !decoded.permissionScopes.includes(this.requiredScope))) {
        throw new ForbiddenException(`PRIVILEGE_RESTRICTED: Missing required scope: ${this.requiredScope}`);
      }

      request.subAdmin = decoded;
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      throw new UnauthorizedException('INVALID_TOKEN: Administrative session expired or invalid');
    }
  }
}
