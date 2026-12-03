import { Controller, Get, Post, Body, UseGuards, Inject } from '@nestjs/common';
import { ComplianceService } from './compliance.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api/compliance')
@UseGuards(TenantGuard)
export class ComplianceController {
  constructor(@Inject(ComplianceService) private readonly complianceService: ComplianceService) {}

  @Get('schedule-h')
  async getScheduleH(@CurrentTenant() tenant: string) {
    return this.complianceService.getScheduleHRegister(tenant);
  }

  @Get('schedule-x')
  async getScheduleX(@CurrentTenant() tenant: string) {
    return this.complianceService.getScheduleXRegister(tenant);
  }

  @Get('expired-medicines')
  async getExpiredMedicines(@CurrentTenant() tenant: string) {
    return this.complianceService.getExpiredMedicines(tenant);
  }

  @Get('notices')
  async getNotices(@CurrentTenant() tenant: string) {
    return this.complianceService.getNotices(tenant);
  }

  @Get('documents')
  async getDocuments(@CurrentTenant() tenant: string) {
    return this.complianceService.getDocuments(tenant);
  }

  @Post('documents')
  async addDocument(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.complianceService.addDocument(tenant, body);
  }

  @Get('fda-checklist')
  async getFdaChecklist(@CurrentTenant() tenant: string) {
    return this.complianceService.getFdaChecklist(tenant);
  }

  @Post('fda-checklist')
  async toggleFdaChecklist(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.complianceService.toggleFdaChecklist(tenant, body);
  }
}
