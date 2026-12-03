import { Controller, Get, Post, Patch, Body, Query, Param, UseGuards, Inject } from '@nestjs/common';
import { AccountsService } from './accounts.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api/accounts')
@UseGuards(TenantGuard)
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly accountsService: AccountsService) {}

  @Get('dashboard')
  async getDashboard(
    @CurrentTenant() tenant: string,
    @Query('fy') fy?: string,
    @Query('branchId') branchId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.accountsService.getAccountsDashboard(tenant, { fy, branchId, from, to });
  }

  @Get('coa')
  async getChartOfAccounts(@CurrentTenant() tenant: string) {
    return this.accountsService.getChartOfAccounts(tenant);
  }

  @Post('coa')
  async createLedgerAccount(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.createLedgerAccount(tenant, body);
  }

  @Get('vouchers')
  async getVouchers(
    @CurrentTenant() tenant: string,
    @Query('voucherType') voucherType?: string,
    @Query('fy') fy?: string,
    @Query('branchId') branchId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string
  ) {
    return this.accountsService.getVouchers(tenant, { voucherType, fy, branchId, from, to, search });
  }

  @Post('vouchers')
  async createVoucher(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.createManualVoucher(tenant, body);
  }

  @Post('vouchers/:id/reverse')
  async reverseVoucher(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.accountsService.reverseVoucher(tenant, id, body?.actorEmail);
  }

  @Get('ledgers')
  async getLedgers(
    @CurrentTenant() tenant: string,
    @Query('mode') mode?: string,
    @Query('accountId') accountId?: string,
    @Query('partyName') partyName?: string,
    @Query('fy') fy?: string,
    @Query('branchId') branchId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string
  ) {
    return this.accountsService.getLedgers(tenant, { mode, accountId, partyName, fy, branchId, from, to, search });
  }

  @Get('banking')
  async getBanking(@CurrentTenant() tenant: string) {
    return this.accountsService.getBankingOverview(tenant);
  }

  @Post('bank-accounts')
  async createBankAccount(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.createBankAccount(tenant, body);
  }

  @Patch('bank-reconcile/:entryId')
  async reconcileBankEntry(@CurrentTenant() tenant: string, @Param('entryId') entryId: string, @Body() body: any) {
    return this.accountsService.reconcileBankEntry(tenant, entryId, body);
  }

  @Get('gst-dashboard')
  async getGstDashboard(
    @CurrentTenant() tenant: string,
    @Query('fy') fy?: string,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.accountsService.getGstComplianceSuite(tenant, { fy, from, to });
  }

  @Post('gst-configs')
  async saveGstConfig(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.saveGstConfig(tenant, body);
  }

  @Post('gst-filings')
  async recordGstFiling(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.recordGstFilingOrEway(tenant, body);
  }

  @Get('financial-reports')
  async getFinancialReports(
    @CurrentTenant() tenant: string,
    @Query('fy') fy?: string,
    @Query('branchId') branchId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string
  ) {
    return this.accountsService.getFinancialReports(tenant, { fy, branchId, from, to });
  }

  @Get('governance')
  async getGovernance(@CurrentTenant() tenant: string) {
    return this.accountsService.getSettingsAndGovernance(tenant);
  }

  @Post('cost-centres')
  async createCostCentre(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.createCostCentreOrBudget(tenant, body);
  }

  @Post('financial-years/:id/toggle-close')
  async toggleFinancialYear(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.accountsService.toggleFinancialYearStatus(tenant, id, body);
  }

  @Get('audit-trail')
  async getAuditTrail(@CurrentTenant() tenant: string) {
    return this.accountsService.getAccountingAuditTrail(tenant);
  }

  // Backward-compatible existing endpoints
  @Get('summary')
  async getSummary(@CurrentTenant() tenant: string) {
    return this.accountsService.getAccountsSummary(tenant);
  }

  @Post('expenses')
  async addExpense(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.accountsService.addExpense(tenant, body);
  }

  @Get('ca-audit')
  async getCaAudit(@CurrentTenant() tenant: string, @Query('fy') fy?: string) {
    return this.accountsService.getCaAudit(tenant, fy);
  }

  @Get('gst-tax')
  async getGstTax(@CurrentTenant() tenant: string) {
    return this.accountsService.getGstTax(tenant);
  }
}
