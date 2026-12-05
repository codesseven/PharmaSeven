// PHARMA SEVEN - Authenticated Multi-Tenant Enterprise AI Assistant Controller
// Enforces JWT authentication + TenantGuard + User RBAC + SSE Streaming + Abort Cancellation.

import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards
} from '@nestjs/common';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { AiAttachmentsService, IncomingAttachmentDto } from './ai-attachments.service';
import { AiRequestActor, AiService, StreamTurnPayload } from './ai.service';
import { AiToolsService } from './ai-tools.service';

@Controller('api/ai')
@UseGuards(TenantGuard)
export class AiController {
  constructor(
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(AiToolsService) private readonly toolsService: AiToolsService,
    @Inject(AiAttachmentsService) private readonly attachmentsService: AiAttachmentsService
  ) {}

  private extractActor(req: any): AiRequestActor {
    const jwtUser = req?.user;
    if (!jwtUser || (!jwtUser.userId && !jwtUser.id && jwtUser.role !== 'SUPER_ADMIN')) {
      throw new UnauthorizedException('AUTH_REQUIRED: Signed-in session token is required for Enterprise AI.');
    }

    const jwtRole = String(jwtUser.role || 'Billing Staff');
    const requestedPreviewRole = String(req?.headers?.['x-active-role'] || '').trim();
    const canPreviewLowerRole = jwtRole === 'Owner' || jwtRole === 'Super Admin' || jwtRole === 'SUPER_ADMIN';
    const effectiveRole =
      canPreviewLowerRole && requestedPreviewRole && requestedPreviewRole !== 'Super Admin'
        ? requestedPreviewRole
        : jwtRole;

    return {
      tenantDbId: String(req.tenantDbId || jwtUser.tenantDbId || ''),
      tenantCode: String(req.tenantId || jwtUser.tenantId || ''),
      userId: jwtUser.userId || jwtUser.id || null,
      userName: jwtUser.fullName || jwtUser.name || jwtUser.email || 'User',
      userEmail: jwtUser.email || null,
      userRole: effectiveRole,
      businessType: jwtUser.businessType || null
    };
  }

  @Get('status')
  async status(@Req() req: any) {
    const actor = this.extractActor(req);
    return this.aiService.getPublicStatus(actor);
  }

  @Get('conversations')
  async listConversations(
    @Req() req: any,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const actor = this.extractActor(req);
    return this.aiService.listConversations(actor, q, Number(limit || 40), Number(offset || 0));
  }

  @Post('conversations')
  @HttpCode(HttpStatus.CREATED)
  async createConversation(@Req() req: any, @Body() body: { title?: string }) {
    const actor = this.extractActor(req);
    return this.aiService.createConversation(actor, body?.title);
  }

  @Patch('conversations/:id')
  @HttpCode(HttpStatus.OK)
  async updateConversation(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { title?: string; isPinned?: boolean; isArchived?: boolean }
  ) {
    const actor = this.extractActor(req);
    return this.aiService.updateConversation(id, actor, body || {});
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.OK)
  async deleteConversation(@Req() req: any, @Param('id') id: string) {
    const actor = this.extractActor(req);
    return this.aiService.deleteConversation(id, actor);
  }

  @Get('conversations/:id/messages')
  async getMessages(
    @Req() req: any,
    @Param('id') id: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const actor = this.extractActor(req);
    return this.aiService.getMessages(id, actor, Number(limit || 60), Number(offset || 0));
  }

  @Post('conversations/:id/stream')
  async streamTurn(
    @Req() req: any,
    @Res() res: any,
    @Param('id') id: string,
    @Body() body: StreamTurnPayload
  ) {
    const actor = this.extractActor(req);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const abortController = new AbortController();
    req.on('close', () => {
      abortController.abort();
    });

    const emit = (event: string, data: any) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await this.aiService.streamConversationTurn(id, actor, body, emit, abortController.signal);
    } catch (err: any) {
      emit('error', {
        statusCode: err?.status || 400,
        message: err?.message || 'Unable to process AI request right now.'
      });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Post('conversations/:id/regenerate')
  async regenerateTurn(@Req() req: any, @Res() res: any, @Param('id') id: string) {
    const actor = this.extractActor(req);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    const emit = (event: string, data: any) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await this.aiService.regenerateLastResponse(id, actor, emit, abortController.signal);
    } catch (err: any) {
      emit('error', { statusCode: err?.status || 400, message: err?.message || 'Regenerate failed.' });
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Post('messages/:id/feedback')
  @HttpCode(HttpStatus.OK)
  async feedback(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { rating: 'THUMBS_UP' | 'THUMBS_DOWN'; comment?: string; topic?: string }
  ) {
    const actor = this.extractActor(req);
    return this.aiService.submitFeedback(id, actor, body);
  }

  @Post('attachments/analyze')
  @HttpCode(HttpStatus.OK)
  async analyzeAttachments(@Req() req: any, @Body() body: { files: IncomingAttachmentDto[] }) {
    this.extractActor(req);
    const parsed = this.attachmentsService.parseAndValidateAttachments(body?.files || []);
    return {
      success: true,
      files: parsed.map((p) => ({
        id: p.id,
        name: p.name,
        mimeType: p.mimeType,
        kind: p.kind,
        sizeBytes: p.sizeBytes,
        extractedPreview: p.extractedText.slice(0, 1500),
        warnings: p.warnings
      }))
    };
  }

  @Post('tools/:toolName')
  @HttpCode(HttpStatus.OK)
  async runAuthorizedTool(@Req() req: any, @Param('toolName') toolName: string, @Body() body: any) {
    const actor = this.extractActor(req);
    const res = await this.toolsService.executeTool(toolName, body || {}, {
      tenantDbId: actor.tenantDbId,
      tenantCode: actor.tenantCode,
      userId: actor.userId,
      userRole: actor.userRole,
      userName: actor.userName,
      userEmail: actor.userEmail,
      businessType: actor.businessType
    });
    if (res.status === 'DENIED') {
      throw new ForbiddenException(res.summary);
    }
    return { success: res.status === 'SUCCESS', toolResult: res };
  }

  @Get('tickets')
  async listTickets(@Req() req: any) {
    const actor = this.extractActor(req);
    return this.aiService.listTenantTickets(actor);
  }

  @Post('tickets')
  @HttpCode(HttpStatus.CREATED)
  async createTicket(@Req() req: any, @Body() body: any) {
    const actor = this.extractActor(req);
    return this.aiService.createEscalatedTicket(actor, body);
  }
}
