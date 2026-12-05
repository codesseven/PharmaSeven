import { Module } from '@nestjs/common';
import { SyncModule } from '../sync/sync.module';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [SyncModule],
  controllers: [SupportController],
  providers: [SupportService],
  exports: [SupportService]
})
export class SupportModule {}
