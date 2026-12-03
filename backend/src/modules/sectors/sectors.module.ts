import { Module } from '@nestjs/common';
import { SectorsController } from './sectors.controller';
import { SectorsService } from './sectors.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [SectorsController],
  providers: [SectorsService],
  exports: [SectorsService]
})
export class SectorsModule {}
