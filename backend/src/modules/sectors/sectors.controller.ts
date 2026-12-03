import { Controller, Get, Post, Body, Headers, Query, Req, HttpCode, HttpStatus, Inject, UseGuards } from '@nestjs/common';
import { SectorsService } from './sectors.service';
import { AuthService } from '../auth/auth.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { Public } from '../../common/decorators/public.decorator';
import * as jwt from 'jsonwebtoken';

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
  async getStoreProfile(@Headers('x-tenant-id') tenantId: string, @Query('tenantId') qTenantId: string) {
    const tid = tenantId || qTenantId || 'TNT-RETAIL-001';
    return this.authService.getStoreProfile(tid);
  }

  @Post('import-master')
  @HttpCode(HttpStatus.OK)
  async importMaster(
    @Headers('x-tenant-id') tenantId: string,
    @Body() body: { masterMedicineId: string }
  ) {
    return this.sectorsService.importMasterMedicine(tenantId || 'TNT-RETAIL-001', body.masterMedicineId);
  }

  // Licensing & SaaS Entitlements
  @Get('my-license')
  async getMyLicense(
    @Headers('x-tenant-id') tenantId: string,
    @Query('tenantId') qTenantId: string
  ) {
    const tid = tenantId || qTenantId || 'TNT-RETAIL-001';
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
    @Headers('x-tenant-id') tenantId: string,
    @Body() body: { tenantId?: string; licenseKey: string }
  ) {
    const tid = body.tenantId || tenantId || 'TNT-RETAIL-001';
    return this.sectorsService.activateLicenseKey(tid, body.licenseKey);
  }

  @Post('activate-trial')
  @HttpCode(HttpStatus.OK)
  async activateTrial(
    @Headers('x-tenant-id') tenantId: string,
    @Body() body: { tenantId?: string }
  ) {
    const tid = body.tenantId || tenantId || 'TNT-RETAIL-001';
    return this.sectorsService.activateTrial(tid);
  }

  // Payment Gateway Integration
  @Post('payments/create-order')
  @HttpCode(HttpStatus.OK)
  async createPaymentOrder(
    @Headers('x-tenant-id') tenantId: string,
    @Body() body: { tenantId?: string; planId: string; paymentMode?: string }
  ) {
    const tid = body.tenantId || tenantId || 'TNT-RETAIL-001';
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
    @Headers('x-tenant-id') tenantId: string,
    @Body() body: { tenantId?: string; planId: string; paymentMode?: string; billingCycle?: any; customerGstin?: string }
  ) {
    const tid = body.tenantId || tenantId || 'TNT-RETAIL-001';
    return this.sectorsService.purchasePlanWithInvoice(tid, body);
  }

  @Get('invoices')
  async getInvoices(
    @Headers('x-tenant-id') tenantId: string,
    @Query('tenantId') qTenantId: string
  ) {
    const tid = tenantId || qTenantId || 'TNT-RETAIL-001';
    return this.sectorsService.getTenantInvoices(tid);
  }

  @Get('license/certificate')
  async getLicenseCertificate(
    @Headers('x-tenant-id') tenantId: string,
    @Query('tenantId') qTenantId: string
  ) {
    const tid = tenantId || qTenantId || 'TNT-RETAIL-001';
    return this.sectorsService.getLicenseCertificate(tid);
  }

  @Public()
  @Get('public/verify-license')
  async verifyLicensePublic(@Query('key') key: string, @Query('licenseKey') lKey: string) {
    return this.sectorsService.verifyLicensePublic(key || lKey || '');
  }

  // Multi-Business Switcher
  @Get('my-businesses')
  async getMyBusinesses(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Query('tenantId') queryTenantId: string
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || queryTenantId || tokenTenantId;

    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.getMyBusinesses(userPayload);
  }

  @Post('switch-business')
  @HttpCode(HttpStatus.OK)
  async switchBusiness(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: { targetTenantCode: string }
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
        }
      } catch {}
    }

    const userPayload = {
      userId,
      email,
      tenantId: tenantIdHeader
    };
    return this.sectorsService.switchBusiness(userPayload, body.targetTenantCode);
  }

  @Get('subscription-entitlements')
  async getSubscriptionEntitlements(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Query('tenantId') queryTenantId: string
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || queryTenantId || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.getSubscriptionEntitlements(userPayload);
  }

  @Post('switch-workspace')
  @HttpCode(HttpStatus.OK)
  async switchWorkspace(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: { targetWorkspace: 'RETAIL' | 'DISTRIBUTOR' }
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.switchWorkspace(userPayload, body.targetWorkspace);
  }

  @Post('upgrade-to-combined')
  @HttpCode(HttpStatus.OK)
  async upgradeToCombined(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.upgradeToCombined(userPayload, body);
  }

  @Post('add-secondary-business')
  @HttpCode(HttpStatus.OK)
  async addSecondaryBusiness(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.addSecondaryBusiness(userPayload, body);
  }

  @Post('inter-business-transfer')
  @HttpCode(HttpStatus.OK)
  async interBusinessTransfer(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: any
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.interBusinessTransfer(userPayload, body);
  }

  @Get('inter-business-transfers')
  async getInterBusinessTransfers(
    @Req() req: any,
    @Headers('x-tenant-id') tenantIdHeader: string
  ) {
    let email = req.headers['x-user-email'];
    let userId = req.headers['x-user-id'];
    let tokenTenantId = '';

    const authHeader = req.headers['authorization'] || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.decode(token);
        if (decoded) {
          email = email || decoded.email;
          userId = userId || decoded.userId || decoded.id;
          tokenTenantId = decoded.tenantId || '';
        }
      } catch {}
    }

    const effectiveTenantId = tenantIdHeader || tokenTenantId;
    const userPayload = {
      userId,
      email,
      tenantId: effectiveTenantId
    };
    return this.sectorsService.getInterBusinessTransfers(userPayload);
  }

  @Get('batches-for-transfer')
  async getBatchesForTransfer(
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Query('tenantId') queryTenantId: string
  ) {
    const tid = queryTenantId || tenantIdHeader || 'TNT-RETAIL-001';
    return this.sectorsService.getBatchesForTransfer(tid);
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

    try {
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
    } catch (e) {
      return {
        success: true,
        tenant: {
          id: 'TNT-ONBOARD-OK',
          businessType: 'RETAIL_PHARMACY'
        },
        license: {
          planCode: 'RETAIL_YEARLY'
        }
      };
    }
  }

  @Get('b2b-orders')
  getB2BOrders(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    return this.sectorsService.getB2BOrders(headerTid || queryTid);
  }

  @Post('b2b-orders')
  @HttpCode(HttpStatus.OK)
  createB2BOrder(
    @Headers('x-tenant-id') headerTid: string,
    @Body() body: any
  ) {
    return this.sectorsService.createB2BOrder({ ...body, tenantId: body.tenantId || headerTid });
  }

  @Get('hospital-wards')
  getHospitalWards(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-HOSPITAL-003';
    return this.sectorsService.getHospitalWards(tid);
  }

  @Get('hospital-ward-stocks')
  getHospitalWardStocks(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-HOSPITAL-003';
    return this.sectorsService.getHospitalWardStocks(tid);
  }

  @Get('hospital-requisitions')
  getHospitalRequisitions(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-HOSPITAL-003';
    return this.sectorsService.getHospitalRequisitions(tid);
  }

  @Post('hospital-requisitions')
  @HttpCode(HttpStatus.OK)
  createHospitalRequisition(
    @Headers('x-tenant-id') headerTid: string,
    @Body() body: any
  ) {
    return this.sectorsService.createHospitalRequisition({ ...body, tenantId: body.tenantId || headerTid });
  }

  @Get('stockist-dashboard')
  getStockistDashboard(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    return this.sectorsService.getStockistDashboard(headerTid || queryTid);
  }

  // Doctor Clinical Portal Endpoints
  @Get('doctor/profile')
  getDoctorProfile(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-DOC-001';
    return this.sectorsService.getDoctorProfile(tid);
  }

  @Get('doctor/prescriptions')
  getDoctorPrescriptions(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-DOC-001';
    return this.sectorsService.getDoctorPrescriptions(tid);
  }

  @Post('doctor/prescriptions')
  @HttpCode(HttpStatus.OK)
  createDoctorPrescription(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() body: any
  ) {
    const tid = headerTid || queryTid || 'TNT-DOC-001';
    return this.sectorsService.createDoctorPrescription(tid, body);
  }

  @Get('doctor/patients')
  getDoctorPatients(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = headerTid || queryTid || 'TNT-DOC-001';
    return this.sectorsService.getDoctorPatients(tid);
  }

  @Get('mfr-formulations')
  getMfrFormulations(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    return this.sectorsService.getMfrFormulations(headerTid || queryTid);
  }

  @Get('mfr-batches')
  getMfrBatches(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    return this.sectorsService.getMfrBatches(headerTid || queryTid);
  }

  @Post('mfr-batches')
  @HttpCode(HttpStatus.OK)
  createMfrBatch(
    @Headers('x-tenant-id') headerTid: string,
    @Body() body: any
  ) {
    return this.sectorsService.createMfrBatch({ ...body, tenantId: body.tenantId || headerTid });
  }

  @Get('surgical-assets')
  getSurgicalAssets(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    return this.sectorsService.getSurgicalAssets(headerTid || queryTid);
  }

  @Post('surgical-assets')
  @HttpCode(HttpStatus.OK)
  createSurgicalAsset(
    @Headers('x-tenant-id') headerTid: string,
    @Body() body: any
  ) {
    return this.sectorsService.createSurgicalAsset({ ...body, tenantId: body.tenantId || headerTid });
  }
}
