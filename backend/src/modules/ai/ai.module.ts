import { Module } from '@nestjs/common';
import { SyncModule } from '../sync/sync.module';
import { SupportModule } from '../support/support.module';
import { AiAdminController } from './ai-admin.controller';
import { AiAttachmentsService } from './ai-attachments.service';
import { AiController } from './ai.controller';
import { AiRagService } from './ai-rag.service';
import { AiService } from './ai.service';
import { AiToolsService } from './ai-tools.service';

@Module({
  imports: [SyncModule, SupportModule],
  controllers: [AiController, AiAdminController],
  providers: [AiService, AiRagService, AiToolsService, AiAttachmentsService],
  exports: [AiService, AiRagService, AiToolsService]
})
export class AiModule {}
