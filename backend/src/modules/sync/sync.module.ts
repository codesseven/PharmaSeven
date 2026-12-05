import { Module } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { MedvisionMigrationService } from './medvision-migration.service';
import { RealtimeSyncService } from './realtime-sync.service';
import { RealtimeMutationInterceptor } from './realtime-sync.interceptor';

@Module({
  controllers: [SyncController],
  providers: [SyncService, MedvisionMigrationService, RealtimeSyncService, RealtimeMutationInterceptor],
  exports: [SyncService, MedvisionMigrationService, RealtimeSyncService, RealtimeMutationInterceptor]
})
export class SyncModule {}
