import { Controller, Get, Post, Body, Headers, Query, Req, HttpCode, HttpStatus, Inject, UseGuards, ForbiddenException } from '@nestjs/common';
import { SectorsService } from './sectors.service';
import { AuthService } from '../auth/auth.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('api/tenant')
@UseGuards(TenantGuard)
export class SectorsController {
  constructor(
    @Inject(SectorsService) private readonly sectorsService: SectorsService,
    @Inject(AuthService) private readonly authService: AuthService
  ) {}

  @Public()
  @Get('master-medicines')
  getMasterMedicines() {
    return this.sectorsService.getMasterMedicines();
  }

  @Get('store-profile')
  async getStoreProfile(@CurrentTenant() tid: string) {
    return this.authService.getStoreProfile(tid);
  }

  @Post('import-master')
  @HttpCode(HttpStatus.OK)
  async importMaster(
    @CurrentTenant() tenantId: string,
    @Body() body: { masterMedicineId: string }
  ) {
    return this.sectorsService.importMasterMedicine(tenantId, body.masterMedicineId);
  }

  // Licensing & SaaS Entitlements
  @Get('my-license')
  async getMyLicense(@CurrentTenant() tid: string) {
    return this.sectorsService.getMyLicense(tid);
  }

  @Public()
  @Get('plans')
  async getPlans() {
    return this.sectorsService.getPlans();
  }

  @Post('activate-license')
  @HttpCode(HttpStatus.OK)
  async activateLicense(
    @CurrentTenant() tid: string,
    @Body() body: { licenseKey: string }
  ) {
    return this.sectorsService.activateLicenseKey(tid, body.licenseKey);
  }

  @Post('activate-trial')
  @HttpCode(HttpStatus.OK)
  async activateTrial(@CurrentTenant() tid: string) {
    return this.sectorsService.activateTrial(tid);
  }

  // Payment Gateway Integration
  @Post('payments/create-order')
  @HttpCode(HttpStatus.OK)
  async createPaymentOrder(
    @CurrentTenant() tid: string,
    @Body() body: { planId: string; paymentMode?: string }
  ) {
    return this.sectorsService.createPaymentOrder(tid, body.planId, body.paymentMode);
  }

  @Public()
  @Post('payments/webhook')
  @HttpCode(HttpStatus.OK)
  async handlePaymentWebhook(
    @Headers('x-codesseven-signature') signature: string,
    @Body() body: any
  ) {
    return this.sectorsService.handlePaymentWebhook(body, signature);
  }

  // Client Free / Paid Trial Application
  @Public()
  @Post('trial-application')
  @HttpCode(HttpStatus.CREATED)
  async submitTrialApplication(@Body() body: any) {
    return this.sectorsService.submitTrialApplication(body);
  }

  @Public()
  @Get('trial-application/status')
  async getTrialApplicationStatus(@Query('applicationNumber') appNum: string, @Query('email') email: string) {
    return this.sectorsService.getTrialApplicationStatus(appNum || email || '');
  }

  // Plan Purchase & Corporate SaaS Tax Invoice
  @Post('purchase-plan')
  @HttpCode(HttpStatus.OK)
  async purchasePlan(
    @CurrentTenant() tid: string,
    @Body() body: { planId: string; paymentMode?: string; billingCycle?: any; customerGstin?: string; gatewaySignature?: string; gatewayOrderId?: string }
  ) {
    return this.sectorsService.purchasePlanWithInvoice(tid, body);
  }

  @Get('invoices')
  async getInvoices(@CurrentTenant() tid: string) {
    return this.sectorsService.getTenantInvoices(tid);
  }

  @Get('license/certificate')
  async getLicenseCertificate(@CurrentTenant() tid: string) {
    return this.sectorsService.getLicenseCertificate(tid);
  }

  @Public()
  @Get('public/verify-license')
  async verifyLicensePublic(@Query('key') key: string, @Query('licenseKey') lKey: string) {
    return this.sectorsService.verifyLicensePublic(key || lKey || '');
  }

  private extractVerifiedActor(req: any, headerTenant?: string) {
    const u = req?.user;
    if (!u || (!u.userId && !u.id && !u.email)) {
      throw new ForbiddenException('AUTH_REQUIRED: Valid authenticated user token is required.');
    }
    return {
      userId: u.userId || u.id,
      email: u.email,
      role: u.role,
      tenantId: req?.tenantId || u.tenantId || headerTenant || '',
      tenantDbId: req?.tenantDbId || u.tenantDbId || ''
    };
  }

  // Multi-Business Switcher
  @Get('my-businesses')
  async getMyBusinesses(@Req() req: any, @Headers('x-tenant-id') tenantIdHeader: string) {
    return this.sectorsService.getMyBusinesses(this.extractVerifiedActor(req, tenantIdHeader));
  }

  @Post('switch-business')
  @HttpCode(HttpStatus.OK)
  async switchBusiness(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: { targetTenantCode: string }
  ) {
    return this.sectorsService.switchBusiness(this.extractVerifiedActor(req, tenantIdHeader), body.targetTenantCode);
  }

  @Get('subscription-entitlements')
  async getSubscriptionEntitlements(@Req() req: any, @Headers('x-tenant-id') tenantIdHeader: string) {
    return this.sectorsService.getSubscriptionEntitlements(this.extractVerifiedActor(req, tenantIdHeader));
  }

  @Post('switch-workspace')
  @HttpCode(HttpStatus.OK)
  async switchWorkspace(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: { targetWorkspace: 'RETAIL' | 'DISTRIBUTOR' }
  ) {
    return this.sectorsService.switchWorkspace(this.extractVerifiedActor(req, tenantIdHeader), body.targetWorkspace);
  }

  @Post('upgrade-to-combined')
  @HttpCode(HttpStatus.OK)
  async upgradeToCombined(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    return this.sectorsService.upgradeToCombined(this.extractVerifiedActor(req, tenantIdHeader), body);
  }

  @Post('add-secondary-business')
  @HttpCode(HttpStatus.OK)
  async addSecondaryBusiness(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    return this.sectorsService.addSecondaryBusiness(this.extractVerifiedActor(req, tenantIdHeader), body);
  }

  @Post('inter-business-transfer')
  @HttpCode(HttpStatus.OK)
  async interBusinessTransfer(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    return this.sectorsService.interBusinessTransfer(this.extractVerifiedActor(req, tenantIdHeader), body);
  }

  @Get('inter-business-transfers')
  async getInterBusinessTransfers(@Req() req: any, @Headers('x-tenant-id') tenantIdHeader: string) {
    return this.sectorsService.getInterBusinessTransfers(this.extractVerifiedActor(req, tenantIdHeader));
  }

  @Get('batches-for-transfer')
  async getBatchesForTransfer(@Req() req: any, @CurrentTenant() tenantCode: string) {
    return this.sectorsService.getBatchesForTransfer(req?.tenantId || tenantCode);
  }

  // Generic Substitutions
  @Get('generic/substitutions')
  async getGenericSubstitutions(@Query('q') q: string) {
    return this.sectorsService.getGenericSubstitutions(q);
  }

  // Verification & Sector Operations
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() body: { registrationSessionId: string; otp: string }) {
    const planMap: Record<string, string> = {
      RETAIL_PHARMACY: 'RETAIL_YEARLY',
      WHOLESALE_DISTRIBUTOR: 'DISTRIBUTOR_YEARLY',
      HOSPITAL_PHARMACY: 'HOSPITAL_YEARLY',
      SUPER_STOCKIST: 'STOCKIST_YEARLY',
      MANUFACTURING: 'MANUFACTURING_YEARLY',
      SURGICAL_STORE: 'SURGICAL_YEARLY',
      GENERIC_PHARMACY: 'GENERIC_YEARLY'
    };

    const res = await this.authService.verifyTenantRegistrationOtp(body.registrationSessionId, body.otp);
    return {
      success: true,
      tenant: {
        id: res.tenantId,
        businessType: res.businessType
      },
      license: {
        planCode: planMap[res.businessType] || 'RETAIL_YEARLY'
      }
    };
  }

  @Get('b2b-orders')
  getB2BOrders(@CurrentTenant() tid: string) {
    return this.sectorsService.getB2BOrders(tid);
  }

  @Post('b2b-orders')
  @HttpCode(HttpStatus.OK)
  createB2BOrder(@CurrentTenant() tid: string, @Body() body: any) {
    return this.sectorsService.createB2BOrder({ ...body, tenantId: tid });
  }

  @Get('hospital-wards')
  getHospitalWards(@CurrentTenant() tid: string) {
    return this.sectorsService.getHospitalWards(tid);
  }

  @Get('hospital-ward-stocks')
  getHospitalWardStocks(@CurrentTenant() tid: string) {
    return this.sectorsService.getHospitalWardStocks(tid);
  }

  @Get('hospital-requisitions')
  getHospitalRequisitions(@CurrentTenant() tid: string) {
    return this.sectorsService.getHospitalRequisitions(tid);
  }

  @Post('hospital-requisitions')
  @HttpCode(HttpStatus.OK)
  createHospitalRequisition(@CurrentTenant() tid: string, @Body() body: any) {
    return this.sectorsService.createHospitalRequisition({ ...body, tenantId: tid });
  }

  @Get('stockist-dashboard')
  getStockistDashboard(@CurrentTenant() tid: string) {
    return this.sectorsService.getStockistDashboard(tid);
  }

  // Doctor Clinical Portal Endpoints
  @Get('doctor/profile')
  getDoctorProfile(@CurrentTenant() tid: string) {
    return this.sectorsService.getDoctorProfile(tid);
  }

  @Get('doctor/prescriptions')
  getDoctorPrescriptions(@CurrentTenant() tid: string) {
    return this.sectorsService.getDoctorPrescriptions(tid);
  }

  @Post('doctor/prescriptions')
  @HttpCode(HttpStatus.OK)
  createDoctorPrescription(@CurrentTenant() tid: string, @Body() body: any) {
    return this.sectorsService.createDoctorPrescription(tid, body);
  }

  @Get('doctor/patients')
  getDoctorPatients(@CurrentTenant() tid: string) {
    return this.sectorsService.getDoctorPatients(tid);
  }

  @Get('mfr-formulations')
  getMfrFormulations(@CurrentTenant() tid: string) {
    return this.sectorsService.getMfrFormulations(tid);
  }

  @Get('mfr-batches')
  getMfrBatches(@CurrentTenant() tid: string) {
    return this.sectorsService.getMfrBatches(tid);
  }

  @Post('mfr-batches')
  @HttpCode(HttpStatus.OK)
  createMfrBatch(@CurrentTenant() tid: string, @Body() body: any) {
    return this.sectorsService.createMfrBatch({ ...body, tenantId: tid });
  }

  @Get('surgical-assets')
  getSurgicalAssets(@CurrentTenant() tid: string) {
    return this.sectorsService.getSurgicalAssets(tid);
  }

  @Post('surgical-assets')
  @HttpCode(HttpStatus.OK)
  createSurgicalAsset(@CurrentTenant() tid: string, @Body() body: any) {
    return this.sectorsService.createSurgicalAsset({ ...body, tenantId: tid });
  }
}
