import { Module } from '@nestjs/common';
import { SubAdminController } from './subadmin.controller';
import { SubAdminService } from './subadmin.service';

@Module({
  controllers: [SubAdminController],
  providers: [SubAdminService],
  exports: [SubAdminService]
})
export class SubAdminModule {}
