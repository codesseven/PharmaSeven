// PHARMA SEVEN - Super Admin Enterprise AI Governance, Knowledge Base & Analytics Controller

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards
} from '@nestjs/common';
import { SuperAdminGuard } from '../../common/guards/superadmin.guard';
import { AiProviderId } from '../support/ai-brain-config';
import { SupportService } from '../support/support.service';
import { AiRagService } from './ai-rag.service';
import { AiService } from './ai.service';

@Controller('api/super-admin/ai')
@UseGuards(SuperAdminGuard)
export class AiAdminController {
  constructor(
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(AiRagService) private readonly ragService: AiRagService,
    @Inject(SupportService) private readonly supportService: SupportService
  ) {}

  @Get('config')
  async getConfig() {
    return this.aiService.getSuperAdminAiConfig();
  }

  @Post('config')
  @HttpCode(HttpStatus.OK)
  async updateConfig(@Req() req: any, @Body() body: any) {
    return this.aiService.updateSuperAdminAiConfig(body || {}, req?.superAdmin?.email);
  }

  @Post('providers/test')
  @HttpCode(HttpStatus.OK)
  async testProvider(@Body() body: { provider: AiProviderId }) {
    return this.supportService.testAiBrainProvider(body?.provider);
  }

  @Get('analytics')
  async getAnalytics() {
    return this.aiService.getSuperAdminAnalytics();
  }

  @Get('conversations')
  async getConversations() {
    return this.aiService.listSuperAdminConversations();
  }

  @Get('knowledge')
  async listKnowledge() {
    const docs = await this.ragService.listDocuments({ includeUnapproved: true });
    return { success: true, documents: docs };
  }

  @Post('knowledge')
  @HttpCode(HttpStatus.CREATED)
  async createKnowledge(@Req() req: any, @Body() body: any) {
    const doc = await this.ragService.createDocument({
      tenantId: body?.tenantId || null,
      title: String(body?.title || 'Untitled Knowledge Document'),
      moduleTag: String(body?.moduleTag || 'GENERAL'),
      category: body?.category || 'MANUAL',
      sourceType: body?.sourceType || 'FILE_UPLOAD',
      visibility: body?.visibility || 'TENANT_SAFE',
      content: String(body?.content || ''),
      isApproved: body?.isApproved !== false,
      createdBy: req?.superAdmin?.email || 'Super Admin'
    });
    return { success: true, document: doc };
  }

  @Patch('knowledge/:id')
  @HttpCode(HttpStatus.OK)
  async updateKnowledge(@Param('id') id: string, @Body() body: any) {
    const updated = await this.ragService.updateDocument(id, body || {});
    return { success: true, document: updated };
  }

  @Delete('knowledge/:id')
  @HttpCode(HttpStatus.OK)
  async deleteKnowledge(@Param('id') id: string) {
    await this.ragService.deleteDocument(id);
    return { success: true, deletedId: id };
  }

  @Get('tickets')
  async listTickets() {
    return this.aiService.listSuperAdminTickets();
  }

  @Patch('tickets/:id')
  @HttpCode(HttpStatus.OK)
  async updateTicket(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.aiService.updateSuperAdminTicket(id, body || {}, req?.superAdmin?.email);
  }
}
