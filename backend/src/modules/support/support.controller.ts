import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { SuperAdminGuard } from '../../common/guards/superadmin.guard';
import { EscalateIssueDto, SupportService } from './support.service';
import type { SupportChatTurn, SupportClientContext } from './support-knowledge';
import type { AiProviderId } from './ai-brain-config';

@Controller('api/support')
@UseGuards(TenantGuard)
export class SupportController {
  constructor(@Inject(SupportService) private readonly supportService: SupportService) {}

  @Public()
  @Get('brain-status')
  async brainStatus() {
    return this.supportService.getPublicBrainStatus();
  }

  @Public()
  @UseGuards(SuperAdminGuard)
  @Get('admin/brain-config')
  async getAdminBrainConfig() {
    return this.supportService.getAdminBrainConfig();
  }

  @Public()
  @UseGuards(SuperAdminGuard)
  @Post('admin/brain-config')
  @HttpCode(HttpStatus.OK)
  async updateAdminBrainConfig(@Body() body: any) {
    return this.supportService.updateAdminBrainConfig(body);
  }

  @Public()
  @UseGuards(SuperAdminGuard)
  @Post('admin/brain-test')
  @HttpCode(HttpStatus.OK)
  async testAdminBrain(@Body() body: { provider: AiProviderId }) {
    return this.supportService.testAiBrainProvider(body?.provider);
  }

  @Public()
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(
    @Req() req: any,
    @Body()
    body: {
      message?: string;
      history?: SupportChatTurn[];
      context?: SupportClientContext;
    }
  ) {
    return this.supportService.chat(
      body,
      req?.headers?.authorization,
      req?.headers?.['x-tenant-id']
    );
  }

  @Public()
  @Get('diagnostics')
  async diagnostics(@Req() req: any) {
    return this.supportService.getDiagnostics(
      req?.headers?.['x-tenant-id'],
      req?.headers?.authorization
    );
  }

  @Public()
  @Post('escalate')
  @HttpCode(HttpStatus.CREATED)
  async escalate(@Req() req: any, @Body() body: EscalateIssueDto) {
    return this.supportService.escalateIssue(
      body,
      req?.headers?.authorization,
      req?.headers?.['x-tenant-id']
    );
  }

  @Public()
  @Get('my-tickets')
  async myTickets(@Req() req: any, @Query('ticketNumber') ticketNumber?: string) {
    return this.supportService.listTickets(
      req?.headers?.['x-tenant-id'],
      req?.headers?.authorization,
      ticketNumber
    );
  }
}
