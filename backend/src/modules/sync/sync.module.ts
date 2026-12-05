import { Module } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { MedvisionMigrationService } from './medvision-migration.service';

@Module({
  controllers: [SyncController],
  providers: [SyncService, MedvisionMigrationService],
  exports: [SyncService, MedvisionMigrationService]
})
export class SyncModule {}
