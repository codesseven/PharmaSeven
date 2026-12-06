import { Module } from '@nestjs/common';
import { UpdatesController } from './updates.controller';
import { UpdatesService } from './updates.service';
import { SyncModule } from '../sync/sync.module';

@Module({
  imports: [SyncModule],
  controllers: [UpdatesController],
  providers: [UpdatesService],
  exports: [UpdatesService]
})
export class UpdatesModule {}
