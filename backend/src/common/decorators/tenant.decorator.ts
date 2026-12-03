import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return (
      request.tenantId ||
      request.headers['x-tenant-id'] ||
      request.query.tenantId ||
      request.body?.tenantId ||
      'TNT-RETAIL-001'
    );
  },
);
