import { Module } from '@nestjs/common';
import { BranchesController, TenantAdminController } from './branches.controller';
import { BranchesService } from './branches.service';

@Module({
  controllers: [BranchesController, TenantAdminController],
  providers: [BranchesService],
  exports: [BranchesService]
})
export class BranchesModule {}
