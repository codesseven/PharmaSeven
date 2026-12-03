import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { TenantGuard } from '../common/guards/tenant.guard';

@Global()
@Module({
  providers: [PrismaService, TenantGuard],
  exports: [PrismaService, TenantGuard],
})
export class PrismaModule {}
