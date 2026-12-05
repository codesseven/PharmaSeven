import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';

export const CurrentTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    if (request.tenantId) {
      return request.tenantId;
    }
    const candidate =
      request.user?.tenantId ||
      request.headers['x-tenant-id'] ||
      request.query.tenantId;
    if (!candidate) {
      throw new UnauthorizedException('MISSING_TENANT_CONTEXT: Authenticated tenant context is required.');
    }
    return candidate;
  },
);
