import { Controller, Get, Post, Put, Patch, Delete, Body, Param, UseGuards, Inject } from '@nestjs/common';
import { BranchesService } from './branches.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api/branches')
@UseGuards(TenantGuard)
export class BranchesController {
  constructor(@Inject(BranchesService) private readonly branchesService: BranchesService) {}

  @Get()
  async getBranches(@CurrentTenant() tenant: string) {
    return this.branchesService.getBranches(tenant);
  }

  @Post()
  async createBranch(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createBranch(tenant, body);
  }

  @Get('transfers')
  async getTransfers(@CurrentTenant() tenant: string) {
    return this.branchesService.getStockTransfers(tenant);
  }

  @Post('transfers')
  async createTransfer(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createStockTransfer(tenant, body);
  }

  @Post('transfers/:id/receive')
  async receiveTransfer(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.receiveStockTransfer(tenant, id);
  }
}

@Controller('api/tenant')
@UseGuards(TenantGuard)
export class TenantAdminController {
  constructor(@Inject(BranchesService) private readonly branchesService: BranchesService) {}

  @Get('staff')
  async getStaff(@CurrentTenant() tenant: string) {
    return this.branchesService.getStaff(tenant);
  }

  @Post('staff')
  async createStaff(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createStaff(tenant, body);
  }

  @Patch('staff/:id')
  async updateStaff(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.branchesService.updateStaff(tenant, id, body);
  }

  @Patch('staff/:id/reset-pin')
  async resetStaffPin(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.branchesService.resetStaffPin(tenant, id, body?.pin);
  }

  @Patch('staff/:id/toggle')
  async toggleStaff(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.toggleStaffStatus(tenant, id);
  }

  @Delete('staff/:id')
  async deleteStaff(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.deleteStaff(tenant, id);
  }

  @Get('terminals')
  async getTerminals(@CurrentTenant() tenant: string) {
    return this.branchesService.getTerminals(tenant);
  }

  @Post('terminals')
  async createTerminal(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createTerminal(tenant, body);
  }

  @Patch('terminals/:id/toggle')
  async toggleTerminal(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.toggleTerminalStatus(tenant, id);
  }

  @Post('terminals/:id/test-print')
  async testTerminalPrint(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.testTerminalPrint(tenant, id);
  }

  @Get('policies')
  async getPolicies(@CurrentTenant() tenant: string) {
    return this.branchesService.getSecurityPolicies(tenant);
  }

  @Put('policies')
  async savePolicies(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.saveSecurityPolicies(tenant, body);
  }

  @Get('audit-logs')
  async getAuditLogs(@CurrentTenant() tenant: string) {
    return this.branchesService.getAuditLogs(tenant);
  }
}
