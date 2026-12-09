import { Controller, Post, Get, Patch, Put, Delete, Body, Param, Query, UseGuards, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { SuperAdminService } from './superadmin.service';
import { SuperAdminGuard } from '../../common/guards/superadmin.guard';

@Controller('api/super-admin')
export class SuperAdminController {
  constructor(@Inject(SuperAdminService) private readonly saService: SuperAdminService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: { email: string; password?: string }) {
    return this.saService.superAdminLogin(body.email, body.password);
  }

  @Post('auth/impersonate/:tenantId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async impersonateTenant(@Param('tenantId') tenantId: string) {
    return this.saService.impersonateTenant(tenantId);
  }

  @Get('stats')
  @UseGuards(SuperAdminGuard)
  async getStats() {
    return this.saService.getPlatformStats();
  }

  @Get('tenants')
  @UseGuards(SuperAdminGuard)
  async getTenants(@Query('type') type?: string) {
    return this.saService.getTenants(type);
  }

  @Get('pharmacies')
  @UseGuards(SuperAdminGuard)
  async getPharmacies() {
    return this.saService.getPharmacies();
  }

  @Get('distributors')
  @UseGuards(SuperAdminGuard)
  async getDistributors() {
    return this.saService.getDistributors();
  }

  @Get('hospitals')
  @UseGuards(SuperAdminGuard)
  async getHospitals() {
    return this.saService.getHospitals();
  }

  @Get('stockists')
  @UseGuards(SuperAdminGuard)
  async getStockists() {
    return this.saService.getStockists();
  }

  @Get('manufacturing')
  @UseGuards(SuperAdminGuard)
  async getManufacturing() {
    return this.saService.getManufacturing();
  }

  @Get('surgical')
  @UseGuards(SuperAdminGuard)
  async getSurgical() {
    return this.saService.getSurgical();
  }

  // Real Software Usage Leaderboard & Client Activity Analytics
  @Get('usage-leaderboard')
  @UseGuards(SuperAdminGuard)
  async getUsageLeaderboard() {
    return this.saService.getUsageLeaderboard();
  }

  // Register New Client directly from Super Admin (Custom trial days - default 7d, plan, auto license key)
  @Post('clients/register')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async registerClient(@Body() body: any) {
    return this.saService.registerClient(body);
  }

  @Post('tenants/:id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateTenantStatus(
    @Param('id') id: string,
    @Body() body: { status: string }
  ) {
    return this.saService.updateTenantStatus(id, body.status);
  }

  @Post('pharmacies/:id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updatePharmacyStatus(
    @Param('id') id: string,
    @Body() body: { status: string }
  ) {
    return this.saService.updateTenantStatus(id, body.status);
  }

  @Post('tenants/:id/reset-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async resetTenantPassword(
    @Param('id') id: string,
    @Body() body: { newPassword?: string }
  ) {
    return this.saService.resetTenantPassword(id, body?.newPassword);
  }

  @Post('pharmacies/:id/reset-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async resetPharmacyPassword(
    @Param('id') id: string,
    @Body() body: { newPassword?: string }
  ) {
    return this.saService.resetTenantPassword(id, body?.newPassword);
  }

  @Get('licenses')
  @UseGuards(SuperAdminGuard)
  async getLicenses() {
    return this.saService.getLicenses();
  }

  @Post('licenses/generate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async generateLicense(@Body() body: any) {
    return this.saService.generateLicense(body);
  }

  @Post('licenses/activate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async activateLicense(@Body() body: any) {
    return this.saService.activateLicense(body);
  }

  @Post('licenses/:id/extend')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async extendLicense(
    @Param('id') id: string,
    @Body() body: { additionalDays: number; reason?: string }
  ) {
    return this.saService.extendLicense(id, body.additionalDays, body.reason);
  }

  @Post('licenses/:id/regenerate-key')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async regenerateLicenseKey(@Param('id') id: string) {
    return this.saService.regenerateLicenseKey(id);
  }

  @Post('licenses/:id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateLicenseStatus(@Param('id') id: string, @Body() body: { status: string }) {
    return this.saService.updateLicenseStatus(id, body.status);
  }

  @Post('plans')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async createPlan(@Body() body: any) {
    return this.saService.createPlan(body);
  }

  @Get('plans')
  @UseGuards(SuperAdminGuard)
  async getPlans() {
    return this.saService.getPlans();
  }

  @Get('devices')
  @UseGuards(SuperAdminGuard)
  async getDevices() {
    return this.saService.getDevices();
  }

  @Post('devices/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deactivateDevice(@Param('id') id: string) {
    return this.saService.deactivateDevice(id);
  }

  @Post('devices/:id/command')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async controlDevice(
    @Param('id') id: string,
    @Body() body: { command: 'APPROVE' | 'REPLACE_AND_APPROVE' | 'LOCK_SCREEN' | 'KILL_EXE' | 'UNLOCK' | 'REVOKE'; reason?: string }
  ) {
    return this.saService.controlDevice(id, body);
  }

  @Post('tenants/:id/remote-exe-control')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async remoteTenantExeControl(
    @Param('id') id: string,
    @Body() body: { action: 'KILL_ALL_EXE' | 'LOCK_ALL_EXE' | 'UNLOCK_ALL_EXE'; reason?: string }
  ) {
    return this.saService.remoteTenantExeControl(id, body);
  }

  @Get('security-alerts')
  @UseGuards(SuperAdminGuard)
  async getDeviceSecurityAlerts() {
    return this.saService.getDeviceSecurityAlerts();
  }

  @Get('payments')
  @UseGuards(SuperAdminGuard)
  async getPayments() {
    return this.saService.getPayments();
  }

  @Post('payments/approve/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async approvePayment(@Param('id') id: string, @Body() body: any) {
    return this.saService.approvePayment(id, body?.notes);
  }

  @Post('payments/offline-record')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async recordOfflinePayment(@Body() body: any) {
    return this.saService.recordOfflinePayment(body);
  }

  @Get('sub-admins')
  @UseGuards(SuperAdminGuard)
  async getSubAdmins() {
    return this.saService.getSubAdmins();
  }

  @Get('sub-admins/telemetry')
  @UseGuards(SuperAdminGuard)
  async getSubAdminTelemetry() {
    return this.saService.getSubAdminTelemetry();
  }

  @Post('sub-admins')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async createSubAdmin(@Body() body: any) {
    return this.saService.createSubAdmin(body);
  }

  @Delete('sub-admins/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteSubAdmin(@Param('id') id: string) {
    return this.saService.deleteSubAdmin(id);
  }

  @Post('sub-admins/:id/toggle-status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async toggleSubAdminStatus(@Param('id') id: string) {
    return this.saService.toggleSubAdminStatus(id);
  }

  @Get('support-tickets')
  @UseGuards(SuperAdminGuard)
  async getSupportTickets() {
    return this.saService.getSupportTickets();
  }

  @Post('support-tickets/reply/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async replyTicket(@Param('id') id: string, @Body() body: { replyText: string }) {
    return this.saService.replySupportTicket(id, body.replyText);
  }

  @Post('support-tickets/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async resolveTicket(@Param('id') id: string, @Body() body: { replyText?: string }) {
    return this.saService.replySupportTicket(id, body?.replyText || 'Issue resolved by Super Admin.');
  }

  @Get('audit-logs')
  @UseGuards(SuperAdminGuard)
  async getAuditLogs() {
    return this.saService.getAuditLogs();
  }

  @Get('broadcasts')
  @UseGuards(SuperAdminGuard)
  async getBroadcasts() {
    return this.saService.getBroadcasts();
  }

  @Post('broadcasts')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async createBroadcast(@Body() body: any) {
    return this.saService.createBroadcast(body);
  }

  @Get('master-medicines')
  @UseGuards(SuperAdminGuard)
  async getMasterMedicines(@Query('q') q?: string, @Query('cat') cat?: string) {
    return this.saService.getMasterMedicines(q, cat);
  }

  @Post('master-medicines')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async createMasterMedicine(@Body() body: any) {
    const meds = Array.isArray(body.medicines) ? body.medicines : [body];
    return this.saService.addMasterMedicinesBulk({
      medicines: meds,
      targetSectors: body.targetSectors || ['ALL'],
      autoPropagate: body.autoPropagate !== false
    });
  }

  @Post('master-medicines/add-bulk')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async addMasterMedicinesBulk(@Body() body: any) {
    return this.saService.addMasterMedicinesBulk(body);
  }

  @Post('master-medicines/sync-to-clients')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async syncMasterCatalogToClients(@Body() body: { sectorFilter?: string }) {
    return this.saService.syncMasterCatalogToClients(body?.sectorFilter || 'ALL');
  }

  @Delete('master-medicines/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteMasterMedicine(@Param('id') id: string) {
    return this.saService.deleteMasterMedicine(id);
  }

  @Get('multi-business-search')
  @UseGuards(SuperAdminGuard)
  async multiBusinessSearch(@Query('q') query: string) {
    return this.saService.searchMultiBusiness(query || '');
  }

  @Get('system-health')
  @UseGuards(SuperAdminGuard)
  async getSystemHealth() {
    return {
      status: 'Healthy',
      database: 'PHARMA SEVEN Cloud Core Connected',
      redis: 'Disabled (Local Embedded Mode)',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    };
  }

  // 1. REGULATORY COMPLIANCE
  @Get('compliance/registers')
  @UseGuards(SuperAdminGuard)
  async getComplianceRegisters() {
    return this.saService.getComplianceRegisters();
  }

  @Get('compliance/expiries')
  @UseGuards(SuperAdminGuard)
  async getComplianceExpiries() {
    return this.saService.getComplianceExpiries();
  }

  // 2. OFFLINE EDGE SYNC MONITORING
  @Get('sync/telemetry')
  @UseGuards(SuperAdminGuard)
  async getSyncTelemetry() {
    return this.saService.getSyncTelemetry();
  }

  @Post('sync/trigger/:tenantId')
  @UseGuards(SuperAdminGuard)
  async triggerTenantSync(@Param('tenantId') tenantId: string) {
    return this.saService.triggerTenantSync(tenantId);
  }

  // 3. INFRASTRUCTURE & DB MONITORING
  @Get('infrastructure/metrics')
  @UseGuards(SuperAdminGuard)
  async getInfrastructureMetrics() {
    return this.saService.getInfrastructureMetrics();
  }

  @Post('infrastructure/backup-snapshot')
  @UseGuards(SuperAdminGuard)
  async exportInfrastructureSnapshot() {
    return this.saService.exportInfrastructureSnapshot();
  }

  @Post('infrastructure/cleanup')
  @UseGuards(SuperAdminGuard)
  async runInfrastructureCleanup() {
    return this.saService.runInfrastructureCleanup();
  }

  @Get('platform/policy')
  @UseGuards(SuperAdminGuard)
  async getPlatformPolicy() {
    return this.saService.getPlatformGovernancePolicy();
  }

  @Post('platform/policy')
  @UseGuards(SuperAdminGuard)
  async updatePlatformPolicy(@Body() body: any) {
    return this.saService.updatePlatformGovernancePolicy(body);
  }

  // 4. API & WEBHOOKS INTEGRATION
  @Get('integrations/webhooks')
  @UseGuards(SuperAdminGuard)
  async getIntegrationsWebhooks() {
    return this.saService.getIntegrationsWebhooks();
  }

  @Post('integrations/webhooks')
  @UseGuards(SuperAdminGuard)
  async createWebhook(@Body() dto: any) {
    return this.saService.createWebhook(dto);
  }

  // 5. SOFTWARE RELEASES
  @Get('releases')
  @UseGuards(SuperAdminGuard)
  async getSoftwareReleases() {
    return this.saService.getSoftwareReleases();
  }

  @Post('releases')
  @UseGuards(SuperAdminGuard)
  async createSoftwareRelease(@Body() dto: any) {
    return this.saService.createSoftwareRelease(dto);
  }

  // 6. REPORTS & GST SUMMARY
  @Get('reports/gst-summary')
  @UseGuards(SuperAdminGuard)
  async getReportsAndGstSummary() {
    return this.saService.getReportsAndGstSummary();
  }

  // 7. AI SMART REORDER INSIGHTS
  @Get('ai/insights')
  @UseGuards(SuperAdminGuard)
  async getAiInsights(@Query('tenantId') tenantId?: string) {
    return this.saService.getAiInsights(tenantId);
  }

  // 8. UNIVERSAL COMMAND PALETTE OMNI-SEARCH
  @Get('search/omni')
  @UseGuards(SuperAdminGuard)
  async omniSearch(@Query('q') query: string) {
    return this.saService.omniSearch(query);
  }

  // 9. TRIAL APPLICATIONS & ONBOARDING DESK
  @Get('trial-applications')
  @UseGuards(SuperAdminGuard)
  async getTrialApplications(@Query('status') status?: string, @Query('search') search?: string) {
    return this.saService.getTrialApplications({ status, search });
  }

  @Post('trial-applications/:id/approve')
  @UseGuards(SuperAdminGuard)
  async approveTrialApplication(
    @Param('id') id: string,
    @Body() dto: { approvalType?: 'FREE' | 'PAID'; durationDays?: number; trialFee?: number; adminNotes?: string; reviewerId?: string; assignPlanId?: string }
  ) {
    return this.saService.approveTrialApplication(id, dto);
  }

  @Post('trial-applications/:id/reject')
  @UseGuards(SuperAdminGuard)
  async rejectTrialApplication(
    @Param('id') id: string,
    @Body() dto: { rejectionReason: string; adminNotes?: string; reviewerId?: string }
  ) {
    return this.saService.rejectTrialApplication(id, dto);
  }

  @Post('trial-applications/:id/hold')
  @UseGuards(SuperAdminGuard)
  async holdTrialApplication(
    @Param('id') id: string,
    @Body() dto: { adminNotes: string; reviewerId?: string }
  ) {
    return this.saService.holdTrialApplication(id, dto);
  }

  @Post('tenants/:id/trial-control')
  @UseGuards(SuperAdminGuard)
  async controlTenantTrial(
    @Param('id') id: string,
    @Body() dto: { action: 'EXTEND' | 'PAUSE' | 'REVOKE' | 'ACTIVATE'; days?: number; notes?: string }
  ) {
    return this.saService.controlTenantTrial(id, dto);
  }

  @Get('subscription-analytics')
  @UseGuards(SuperAdminGuard)
  async getSubscriptionAnalytics() {
    return this.saService.getSubscriptionAnalytics();
  }

  // =========================================================================
  // 10. UNIVERSAL ADVANCED EDIT & DELETE OPERATIONS (ALL PORTAL MODULES)
  // =========================================================================

  @Patch('tenants/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateTenant(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateTenant(id, body);
  }

  @Delete('tenants/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteTenant(@Param('id') id: string) {
    return this.saService.deleteTenant(id);
  }

  @Patch('plans/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updatePlan(@Param('id') id: string, @Body() body: any) {
    return this.saService.updatePlan(id, body);
  }

  @Delete('plans/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deletePlan(@Param('id') id: string, @Query('force') force?: string) {
    return this.saService.deletePlan(id, force === 'true');
  }

  @Patch('licenses/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateLicense(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateLicense(id, body);
  }

  @Delete('licenses/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteLicense(@Param('id') id: string) {
    return this.saService.deleteLicense(id);
  }

  @Patch('devices/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateDevice(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateDevice(id, body);
  }

  @Delete('devices/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteDevice(@Param('id') id: string) {
    return this.saService.deleteDevice(id);
  }

  @Patch('payments/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updatePayment(@Param('id') id: string, @Body() body: any) {
    return this.saService.updatePayment(id, body);
  }

  @Delete('payments/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deletePayment(@Param('id') id: string) {
    return this.saService.deletePayment(id);
  }

  @Patch('sub-admins/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateSubAdmin(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateSubAdmin(id, body);
  }

  @Patch('trial-applications/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateTrialApplication(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateTrialApplication(id, body);
  }

  @Delete('trial-applications/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteTrialApplication(@Param('id') id: string) {
    return this.saService.deleteTrialApplication(id);
  }

  @Patch('support-tickets/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateSupportTicket(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateSupportTicket(id, body);
  }

  @Delete('support-tickets/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteSupportTicket(@Param('id') id: string) {
    return this.saService.deleteSupportTicket(id);
  }

  @Patch('broadcasts/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateBroadcast(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateBroadcast(id, body);
  }

  @Delete('broadcasts/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteBroadcast(@Param('id') id: string) {
    return this.saService.deleteBroadcast(id);
  }

  @Patch('master-medicines/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateMasterMedicine(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateMasterMedicine(id, body);
  }

  @Patch('releases/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateSoftwareRelease(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateSoftwareRelease(id, body);
  }

  @Delete('releases/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteSoftwareRelease(@Param('id') id: string) {
    return this.saService.deleteSoftwareRelease(id);
  }

  @Patch('integrations/webhooks/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async updateWebhook(@Param('id') id: string, @Body() body: any) {
    return this.saService.updateWebhook(id, body);
  }

  @Delete('integrations/webhooks/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteWebhook(@Param('id') id: string) {
    return this.saService.deleteWebhook(id);
  }

  @Delete('audit-logs/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminGuard)
  async deleteAuditLog(@Param('id') id: string) {
    return this.saService.deleteAuditLog(id);
  }
}
