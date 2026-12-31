import { Controller, Get, Post, Put, Patch, Delete, Body, Param, Req, UseGuards, Inject } from '@nestjs/common';
import { BranchesService } from './branches.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';

@Controller('api/branches')
@UseGuards(TenantGuard, RolesGuard)
export class BranchesController {
  constructor(@Inject(BranchesService) private readonly branchesService: BranchesService) {}

  @Get()
  async getBranches(@CurrentTenant() tenant: string) {
    return this.branchesService.getBranches(tenant);
  }

  @Post()
  @Roles('Owner', 'Branch Manager')
  async createBranch(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createBranch(tenant, body);
  }

  @Get('transfers')
  async getTransfers(@CurrentTenant() tenant: string) {
    return this.branchesService.getStockTransfers(tenant);
  }

  @Post('transfers')
  @Roles('Owner', 'Branch Manager', 'Inventory Manager', 'Pharmacist')
  async createTransfer(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createStockTransfer(tenant, body);
  }

  @Post('transfers/:id/receive')
  @Roles('Owner', 'Branch Manager', 'Inventory Manager', 'Pharmacist')
  async receiveTransfer(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.receiveStockTransfer(tenant, id);
  }
}

@Controller('api/tenant')
@UseGuards(TenantGuard, RolesGuard)
export class TenantAdminController {
  constructor(@Inject(BranchesService) private readonly branchesService: BranchesService) {}

  @Get('staff')
  async getStaff(@CurrentTenant() tenant: string) {
    return this.branchesService.getStaff(tenant);
  }

  @Post('staff')
  @Roles('Owner', 'Branch Manager')
  async createStaff(@CurrentTenant() tenant: string, @Body() body: any, @Req() req: any) {
    return this.branchesService.createStaff(tenant, body, req?.user);
  }

  @Patch('staff/:id')
  @Roles('Owner', 'Branch Manager')
  async updateStaff(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.branchesService.updateStaff(tenant, id, body, req?.user);
  }

  @Patch('staff/:id/reset-pin')
  @Roles('Owner', 'Branch Manager')
  async resetStaffPin(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.branchesService.resetStaffPin(tenant, id, body?.pin, req?.user);
  }

  @Patch('staff/:id/toggle')
  @Roles('Owner', 'Branch Manager')
  async toggleStaff(@CurrentTenant() tenant: string, @Param('id') id: string, @Req() req: any) {
    return this.branchesService.toggleStaffStatus(tenant, id, req?.user);
  }

  @Delete('staff/:id')
  @Roles('Owner')
  async deleteStaff(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.branchesService.deleteStaff(tenant, id);
  }

  @Get('terminals')
  async getTerminals(@CurrentTenant() tenant: string) {
    return this.branchesService.getTerminals(tenant);
  }

  @Post('terminals')
  @Roles('Owner', 'Branch Manager')
  async createTerminal(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.createTerminal(tenant, body);
  }

  @Patch('terminals/:id/toggle')
  @Roles('Owner', 'Branch Manager')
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
  @Roles('Owner')
  async savePolicies(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.branchesService.saveSecurityPolicies(tenant, body);
  }

  @Get('audit-logs')
  @Roles('Owner', 'Branch Manager', 'Accountant')
  async getAuditLogs(@CurrentTenant() tenant: string) {
    return this.branchesService.getAuditLogs(tenant);
  }
}
