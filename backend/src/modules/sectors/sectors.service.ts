import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { masterMedicinesCatalog } from '../../data/masterMedicines';
import { BusinessType, TenantStatus } from '@prisma/client';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import {
  getJwtSecret,
  getLicenseSecret,
  signLicenseKeySignature,
  verifyLicenseKeySignature,
  generateSecureRandomToken,
  isProductionRuntime
} from '../../common/config/security.config';
import { RealtimeSyncService } from '../sync/realtime-sync.service';

@Injectable()
export class SectorsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeSyncService) private readonly realtimeSync?: RealtimeSyncService
  ) {}

  private notifySubscriptionUpdated(tenant: { id?: string; tenantCode?: string } | null | undefined, path = '/api/tenant/my-license') {
    if (!this.realtimeSync) return;
    const keys = [tenant?.id, tenant?.tenantCode, 'GLOBAL'].filter(Boolean) as string[];
    this.realtimeSync.publishMutation({
      tenantKeys: keys,
      method: 'PATCH',
      path,
      domains: ['subscription', 'settings', 'admin', 'dashboard']
    });
  }

  private generateSafeLicenseKey(prefix = 'RETA'): string {
    const seg1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const seg2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `PH7-${prefix.slice(0, 4).toUpperCase()}-${seg1}-${seg2}`;
  }

  getMasterMedicines() {
    return masterMedicinesCatalog;
  }

  generateOfflineToken(license: any, tenant: any, pharmacy?: any) {
    const expiryIso = license.expiryDate
      ? new Date(license.expiryDate).toISOString()
      : new Date(Date.now() + 365 * 86400000).toISOString();
    const now = new Date();
    const rawStatus = String(license.status || 'ACTIVE').toUpperCase();
    const tenantStatus = String(tenant?.status || 'ACTIVE').toUpperCase();
    let effectiveStatus = rawStatus;
    if (tenantStatus === 'SUSPENDED') effectiveStatus = 'SUSPENDED';
    else if (tenantStatus === 'REVOKED' || tenantStatus === 'TERMINATED') effectiveStatus = 'REVOKED';
    else if (tenantStatus === 'EXPIRED' || (license.expiryDate && now > new Date(license.expiryDate))) {
      effectiveStatus = 'EXPIRED';
    }

    const entitlementData = {
      v: 1,
      iss: 'CODESSEVEN_PHARMASEVEN_AUTHORITY',
      licId: license.licenseId || license.id,
      licKey: license.licenseKey,
      tenantId: tenant.tenantCode || tenant.id,
      tenantName: tenant.businessName,
      pharmacyId: pharmacy?.id || 'PH-001',
      pharmacyName: pharmacy?.pharmacistInCharge || tenant.businessName,
      planCode: license.plan?.planCode || 'RETAIL_YEARLY',
      status: effectiveStatus,
      issuedAt: new Date().toISOString(),
      validUntil: expiryIso,
      graceUntil: expiryIso,
      graceDays: 0,
      maxDevices: license.maxDevices || 2,
      maxBranches: license.maxBranches || 1,
      features: ['pos', 'inventory', 'sales', 'reports', 'gst', 'compliance', 'sync']
    };

    const payloadString = Buffer.from(JSON.stringify(entitlementData)).toString('base64url');
    const signature = crypto.createHmac('sha256', getLicenseSecret()).update(payloadString).digest('hex');

    return {
      token: `${payloadString}.${signature}`,
      entitlement: entitlementData,
      signature
    };
  }

  private tenantWhere(codeOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codeOrId);
    return isUuid ? { OR: [{ id: codeOrId }, { tenantCode: codeOrId }] } : { tenantCode: codeOrId };
  }

  async getMyLicense(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        pharmacyProfile: true,
        licenses: {
          include: { plan: true },
          orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }]
        }
      }
    });
    if (!tenant) throw new NotFoundException(`Tenant ${tenantCode} not found`);

    const license = tenant.licenses[0];

    if (!license) {
      const lockStatus =
        tenant.status === 'SUSPENDED'
          ? 'SUSPENDED'
          : tenant.status === 'REVOKED' || tenant.status === 'TERMINATED'
          ? 'REVOKED'
          : 'UNLICENSED';
      return {
        hasLicense: false,
        license: null,
        planCode: null,
        licenseStatus: lockStatus,
        isReadOnlyMode: true,
        canOperateBilling: false,
        daysRemaining: 0,
        graceDaysRemaining: 0,
        isGracePeriod: false,
        offlineEntitlement: null
      };
    }

    const now = new Date();
    const expiry = new Date(license.expiryDate);
    const msRemaining = expiry.getTime() - now.getTime();
    const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
    const isDateExpired = now > expiry;

    let effectiveStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'REVOKED' = 'ACTIVE';
    if (tenant.status === 'SUSPENDED' || license.status === 'SUSPENDED') {
      effectiveStatus = 'SUSPENDED';
    } else if (tenant.status === 'REVOKED' || tenant.status === 'TERMINATED' || license.status === 'REVOKED') {
      effectiveStatus = 'REVOKED';
    } else if (tenant.status === 'EXPIRED' || license.status === 'EXPIRED' || isDateExpired) {
      effectiveStatus = 'EXPIRED';
    }

    if (effectiveStatus === 'EXPIRED' && license.status === 'ACTIVE') {
      await this.prisma.license.update({
        where: { id: license.id },
        data: { status: 'EXPIRED' }
      });
      if (tenant.status === 'ACTIVE' || tenant.status === 'TRIAL') {
        await this.prisma.tenant.update({
          where: { id: tenant.id },
          data: { status: TenantStatus.EXPIRED }
        });
      }
    }

    const effectiveLicense = {
      ...license,
      status: effectiveStatus
    };
    const isReadOnlyMode = effectiveStatus !== 'ACTIVE';
    const offlineEntitlement = this.generateOfflineToken(
      effectiveLicense,
      { ...tenant, status: effectiveStatus === 'ACTIVE' ? TenantStatus.ACTIVE : effectiveStatus },
      tenant.pharmacyProfile
    );

    return {
      hasLicense: true,
      license: {
        id: license.licenseId,
        licenseKey: license.licenseKey,
        businessType: license.businessType,
        status: effectiveStatus,
        planCode: license.plan?.planCode || 'RETAIL_YEARLY',
        activationDate: license.activationDate?.toISOString(),
        expiryDate: license.expiryDate.toISOString(),
        maxBranches: license.maxBranches,
        maxDevices: license.maxDevices,
        maxUsers: license.maxUsers
      },
      planCode: license.plan?.planCode || 'RETAIL_YEARLY',
      licenseStatus: effectiveStatus,
      isReadOnlyMode,
      canOperateBilling: !isReadOnlyMode,
      daysRemaining: effectiveStatus === 'ACTIVE' ? daysRemaining : 0,
      graceDaysRemaining: 0,
      isGracePeriod: false,
      offlineEntitlement
    };
  }

  async getPlans() {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { priceInr: 'asc' }
    });
    return plans.map(p => ({
      id: p.id,
      planCode: p.planCode,
      name: p.planName,
      targetBusinessType: p.targetBusinessType,
      durationDays: p.durationDays,
      price: Number(p.priceInr),
      mrp: Number(p.mrpInr),
      maxBranches: p.maxBranches,
      maxDevices: p.maxDevices,
      maxUsers: p.maxUsers,
      features: p.features,
      supportLevel: p.supportLevel,
      trialEligible: p.trialEligible
    }));
  }

  async activateLicenseKey(tenantCode: string, licenseKey: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: { pharmacyProfile: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const cleanKey = (licenseKey || '').trim().toUpperCase();
    if (!cleanKey.startsWith('PH7-')) {
      throw new BadRequestException('Invalid license key format. Keys must start with PH7-');
    }

    const registeredLicense = await this.prisma.license.findUnique({
      where: { licenseKey: cleanKey },
      include: { plan: true }
    });
    if (!registeredLicense) {
      throw new ForbiddenException('INVALID_LICENSE_KEY: License key was not issued by CODESSEVEN Licensing Authority.');
    }
    if (registeredLicense.tenantId !== tenant.id) {
      throw new ForbiddenException('LICENSE_KEY_TENANT_MISMATCH: This license key is registered to a different business account.');
    }
    if (registeredLicense.status === 'REVOKED' || registeredLicense.status === 'SUSPENDED') {
      throw new ForbiddenException(`LICENSE_${registeredLicense.status}: This license key has been ${registeredLicense.status.toLowerCase()} by administration.`);
    }
    if (new Date() > new Date(registeredLicense.expiryDate)) {
      throw new ForbiddenException('LICENSE_EXPIRED: This license key has expired. Please renew your subscription plan.');
    }
    const isLegacySeedPlaceholder =
      (registeredLicense.licenseId === 'LIC-RETAIL-001' &&
        registeredLicense.keySignature === 'd41d8cd98f00b204e9800998ecf8427e') ||
      (registeredLicense.licenseId === 'LIC-WHOLESALE-002' &&
        registeredLicense.keySignature === 'd41d8cd98f00b204e9800998ecf8427f');

    if (
      registeredLicense.keySignature &&
      !isLegacySeedPlaceholder &&
      !verifyLicenseKeySignature(cleanKey, registeredLicense.keySignature)
    ) {
      throw new ForbiddenException('LICENSE_TAMPERED: Cryptographic license signature check failed.');
    }

    const updatedSignature =
      !registeredLicense.keySignature || isLegacySeedPlaceholder
        ? signLicenseKeySignature(cleanKey)
        : registeredLicense.keySignature;

    const updatedLicense = await this.prisma.license.update({
      where: { id: registeredLicense.id },
      data: {
        status: 'ACTIVE',
        activationDate: registeredLicense.activationDate || new Date(),
        keySignature: updatedSignature
      },
      include: { plan: true }
    });

    const activeTenant = await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: TenantStatus.ACTIVE }
    });

    const offlineEntitlement = this.generateOfflineToken(updatedLicense, activeTenant, tenant.pharmacyProfile);
    this.notifySubscriptionUpdated(activeTenant, '/api/tenant/activate-license');

    return {
      success: true,
      message: 'Verified license key activated successfully!',
      license: updatedLicense,
      offlineEntitlement
    };
  }

  async activateTrial(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: { pharmacyProfile: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const priorLicenseCount = await this.prisma.license.count({
      where: { tenantId: tenant.id }
    });
    if (priorLicenseCount > 0) {
      throw new ForbiddenException('TRIAL_ALREADY_CONSUMED: An evaluation trial or license was already issued for this store.');
    }

    const defaultPlan = (await this.prisma.subscriptionPlan.findFirst({
      where: { targetBusinessType: tenant.businessType }
    })) || (await this.prisma.subscriptionPlan.findFirst());
    if (!defaultPlan) {
      throw new BadRequestException('No subscription plan is configured yet. Please contact support.');
    }

    const trialKey = `PH7-TRIAL-${generateSecureRandomToken(3)}`;
    const signature = signLicenseKeySignature(trialKey);

    const trialExpiry = new Date(Date.now() + 14 * 86400000);
    const license = await this.prisma.license.create({
      data: {
        licenseId: `LIC-TR-${generateSecureRandomToken(2)}`,
        licenseKey: trialKey,
        keySignature: signature,
        tenantId: tenant.id,
        planId: defaultPlan!.id,
        businessType: tenant.businessType,
        status: 'ACTIVE',
        activationDate: new Date(),
        expiryDate: trialExpiry,
        graceEndDate: trialExpiry,
        gracePeriodDays: 0,
        maxBranches: 1,
        maxDevices: 2,
        maxUsers: 3
      },
      include: { plan: true }
    });

    const activeTenant = await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: TenantStatus.ACTIVE }
    });

    const offlineEntitlement = this.generateOfflineToken(license, activeTenant, tenant.pharmacyProfile);
    this.notifySubscriptionUpdated(activeTenant, '/api/tenant/activate-trial');

    return {
      success: true,
      message: '14-day free trial activated!',
      license,
      offlineEntitlement
    };
  }

  async createPaymentOrder(tenantCode: string, planId: string, paymentMode = 'UPI') {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode)
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId }
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const orderId = `order_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const payRef = `PAY-${Date.now().toString().slice(-6)}`;

    const payment = await this.prisma.payment.create({
      data: {
        paymentReference: payRef,
        tenantId: tenant.id,
        planId: plan.id,
        amount: plan.priceInr,
        currency: 'INR',
        paymentMode,
        paymentStatus: 'PENDING'
      }
    });

    const rawPayload = JSON.stringify({
      orderId,
      amount: Number(plan.priceInr),
      currency: 'INR',
      tenantId: tenant.tenantCode
    });
    const gatewaySignature = crypto.createHmac('sha256', getLicenseSecret()).update(rawPayload).digest('hex');

    return {
      success: true,
      order: {
        id: payment.id,
        gatewayOrderId: orderId,
        paymentReference: payRef,
        amount: Number(plan.priceInr),
        currency: 'INR'
      },
      gatewayParams: {
        orderId,
        amount: Number(plan.priceInr),
        currency: 'INR',
        signature: gatewaySignature,
        keyId: process.env.PAYMENT_GATEWAY_KEY_ID || 'rzp_live_CODESSEVEN_PHARMASEVEN'
      }
    };
  }

  async handlePaymentWebhook(body: any, incomingSignature?: string) {
    const { orderId, tenantId, planId, paymentMode = 'UPI', bankRef, isSimulatedVerified } = body || {};
    if (!tenantId || !orderId) {
      throw new BadRequestException('MISSING_FIELDS: orderId and tenantId are required.');
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantId),
      include: { pharmacyProfile: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const isPlanUuid = planId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(planId);
    const plan = (await this.prisma.subscriptionPlan.findFirst({
      where: isPlanUuid ? { id: planId } : { planCode: planId }
    })) || (await this.prisma.subscriptionPlan.findFirst());
    if (!plan) {
      throw new BadRequestException('No subscription plan found for payment fulfillment.');
    }

    const rawPayload = JSON.stringify({
      orderId,
      amount: plan ? Number(plan.priceInr) : 12999,
      currency: 'INR',
      tenantId
    });
    const expected = crypto.createHmac('sha256', getLicenseSecret()).update(rawPayload).digest('hex');
    const provided = String(incomingSignature || '').trim();
    const validSig =
      provided.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));

    if (!validSig && (isProductionRuntime() || isSimulatedVerified !== true)) {
      throw new ForbiddenException('INVALID_WEBHOOK_SIGNATURE: Webhook HMAC signature verification failed.');
    }

    // Record success payment
    const payment = await this.prisma.payment.create({
      data: {
        paymentReference: `PAY-WH-${generateSecureRandomToken(3)}`,
        tenantId: tenant.id,
        planId: plan?.id,
        amount: plan?.priceInr || 12999,
        currency: 'INR',
        paymentMode,
        paymentStatus: 'SUCCESS',
        bankReferenceNumber: bankRef || `BANK-${generateSecureRandomToken(3)}`,
        verifiedAt: new Date()
      }
    });

    // Extend or provision active license
    const newLicKey = `PH7-${(plan?.targetBusinessType || tenant.businessType).slice(0, 3)}-${generateSecureRandomToken(2)}-${generateSecureRandomToken(2)}`;
    const sig = signLicenseKeySignature(newLicKey);

    const paidExpiry = new Date(Date.now() + (plan?.durationDays || 365) * 86400000);
    const license = await this.prisma.license.create({
      data: {
        licenseId: `LIC-${Date.now().toString().slice(-6)}`,
        licenseKey: newLicKey,
        keySignature: sig,
        tenantId: tenant.id,
        planId: plan!.id,
        businessType: plan?.targetBusinessType || tenant.businessType,
        status: 'ACTIVE',
        activationDate: new Date(),
        expiryDate: paidExpiry,
        graceEndDate: paidExpiry,
        gracePeriodDays: 0,
        maxBranches: plan?.maxBranches || 3,
        maxDevices: plan?.maxDevices || 5,
        maxUsers: plan?.maxUsers || 10
      },
      include: { plan: true }
    });

    const activeTenant = await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: TenantStatus.ACTIVE }
    });

    const offlineEntitlement = this.generateOfflineToken(license, activeTenant, tenant.pharmacyProfile);
    this.notifySubscriptionUpdated(activeTenant, '/api/tenant/payments/webhook');

    return {
      success: true,
      message: 'Payment verified and license activated!',
      payment,
      license,
      offlineEntitlement
    };
  }

  // --------------------------------------------------------------------------
  // TRIAL APPLICATIONS (PUBLIC / CLIENT SELF-SERVE)
  // --------------------------------------------------------------------------
  async submitTrialApplication(dto: {
    storeName: string;
    ownerName: string;
    email: string;
    phone: string;
    businessType?: string;
    city?: string;
    state?: string;
    pincode?: string;
    drugLicenseNo?: string;
    gstin?: string;
    requestedDays?: number;
    isPaidTrial?: boolean;
    trialFee?: number;
  }) {
    if (!dto.storeName || !dto.ownerName || !dto.email || !dto.phone) {
      throw new BadRequestException('Store name, owner name, email, and phone number are required.');
    }

    const appNumber = `APP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const bType = dto.businessType && (BusinessType as any)[dto.businessType]
      ? (dto.businessType as BusinessType)
      : BusinessType.RETAIL_PHARMACY;

    const application = await this.prisma.trialApplication.create({
      data: {
        applicationNumber: appNumber,
        storeName: dto.storeName.trim(),
        ownerName: dto.ownerName.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone.trim(),
        businessType: bType,
        city: dto.city || 'Pune',
        state: dto.state || 'Maharashtra',
        pincode: dto.pincode || '411001',
        drugLicenseNo: dto.drugLicenseNo || null,
        gstin: dto.gstin || null,
        requestedDays: dto.requestedDays || 7,
        isPaidTrial: Boolean(dto.isPaidTrial),
        trialFee: dto.trialFee || 0,
        status: 'PENDING_APPROVAL'
      }
    });

    // Notify Super Admin
    try {
      await this.prisma.notification.create({
        data: {
          title: 'New Client Trial Application',
          message: `${dto.storeName} (${dto.ownerName}) applied for a ${dto.isPaidTrial ? 'Paid' : 'Free'} Trial (${dto.requestedDays || 7} days). App No: ${appNumber}`,
          type: 'ALERT'
        }
      });
    } catch {}

    return {
      success: true,
      applicationNumber: appNumber,
      status: 'PENDING_APPROVAL',
      message: 'Your trial application has been received and is pending CODESSEVEN administrative review. Once approved, your login credentials and cryptographic license will be activated.'
    };
  }

  async getTrialApplicationStatus(appNumberOrEmail: string) {
    const clean = appNumberOrEmail.trim();
    const app = await this.prisma.trialApplication.findFirst({
      where: {
        OR: [
          { applicationNumber: clean },
          { email: clean.toLowerCase() }
        ]
      },
      include: {
        tenant: {
          select: { tenantCode: true, businessName: true, status: true, primaryEmail: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!app) {
      throw new NotFoundException(`Trial application '${appNumberOrEmail}' not found.`);
    }

    return {
      success: true,
      application: {
        id: app.id,
        applicationNumber: app.applicationNumber,
        storeName: app.storeName,
        ownerName: app.ownerName,
        email: app.email,
        businessType: app.businessType,
        status: app.status,
        requestedDays: app.requestedDays,
        isPaidTrial: app.isPaidTrial,
        trialFee: app.trialFee,
        adminNotes: app.adminNotes,
        rejectionReason: app.rejectionReason,
        reviewedAt: app.reviewedAt,
        tenantCode: app.tenant?.tenantCode,
        createdAt: app.createdAt
      }
    };
  }

  // --------------------------------------------------------------------------
  // SAAS PLAN PURCHASE & CORPORATE TAX INVOICE
  // --------------------------------------------------------------------------
  async purchasePlanWithInvoice(tenantCode: string, dto: {
    planId: string;
    paymentMode?: string;
    billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';
    customerGstin?: string;
  }) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: { pharmacyProfile: true, distributorProfile: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const isPlanUuid = dto.planId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.planId);
    const plan = (await this.prisma.subscriptionPlan.findFirst({
      where: isPlanUuid ? { id: dto.planId } : { planCode: dto.planId }
    })) || (await this.prisma.subscriptionPlan.findFirst());

    if (!plan) throw new NotFoundException('Plan not found');

    const cycle = dto.billingCycle || 'ANNUAL';
    const baseAnnualPrice = Number(plan.priceInr);
    let amount = baseAnnualPrice;
    let durationDays = 365;

    if (cycle === 'MONTHLY') {
      amount = Math.round(baseAnnualPrice / 10);
      durationDays = 30;
    } else if (cycle === 'QUARTERLY') {
      amount = Math.round(baseAnnualPrice * 0.28);
      durationDays = 90;
    } else if (cycle === 'HALF_YEARLY') {
      amount = Math.round(baseAnnualPrice * 0.54);
      durationDays = 180;
    } else {
      amount = baseAnnualPrice;
      durationDays = 365;
    }

    // 18% GST Calculation (SAC Code 998314)
    const baseAmount = Math.round((amount / 1.18) * 100) / 100;
    const totalGst = Math.round((amount - baseAmount) * 100) / 100;
    const cgst = Math.round((totalGst / 2) * 100) / 100;
    const sgst = Math.round((totalGst / 2) * 100) / 100;
    const invoiceNumber = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const payRef = `PAY-SaaS-${Date.now().toString().slice(-6)}`;

    // Create Payment Record with Corporate SaaS Tax Invoice
    const payment = await this.prisma.payment.create({
      data: {
        paymentReference: payRef,
        tenantId: tenant.id,
        planId: plan.id,
        amount,
        currency: 'INR',
        paymentMode: dto.paymentMode || 'ONLINE_GATEWAY',
        paymentStatus: 'SUCCESS',
        bankReferenceNumber: `UPI/${Date.now().toString().slice(-8)}/HDFC`,
        invoiceNumber,
        sacCode: '998314',
        baseAmount,
        cgst,
        sgst,
        gstRate: 18.00,
        customerGstin: dto.customerGstin || tenant.gstin || null,
        invoiceDate: new Date(),
        verifiedAt: new Date(),
        approvalNotes: `Self-Service SaaS Renewal (${cycle} cycle - ${durationDays} Days). SAC 998314 Software Subscription.`
      }
    });

    // Deterministic Cryptographic License
    const sectorPrefix = (plan.targetBusinessType || tenant.businessType).slice(0, 4);
    const licenseKey = this.generateSafeLicenseKey(sectorPrefix);
    const sig = signLicenseKeySignature(licenseKey);

    const now = new Date();
    const expiryDate = new Date(now.getTime() + durationDays * 86400000);
    const graceEndDate = expiryDate;

    const license = await this.prisma.license.create({
      data: {
        licenseId: `LIC-${Date.now().toString().slice(-6)}`,
        licenseKey,
        keySignature: sig,
        tenantId: tenant.id,
        planId: plan.id,
        businessType: plan.targetBusinessType || tenant.businessType,
        status: 'ACTIVE',
        activationDate: now,
        expiryDate,
        graceEndDate,
        gracePeriodDays: 0,
        maxBranches: plan.maxBranches || 1,
        maxDevices: plan.maxDevices || 2,
        maxUsers: plan.maxUsers || 5
      },
      include: { plan: true }
    });

    // Set Tenant to ACTIVE (Removes Read-Only restriction!)
    const activeTenant = await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: TenantStatus.ACTIVE }
    });

    const offlineEntitlement = this.generateOfflineToken(license, activeTenant, tenant.pharmacyProfile || tenant.distributorProfile);
    this.notifySubscriptionUpdated(activeTenant, '/api/tenant/purchase-plan');

    return {
      success: true,
      message: `Successfully purchased ${plan.planName} (${cycle})! Your account is now fully ACTIVE.`,
      invoice: {
        invoiceNumber,
        sacCode: '998314',
        description: `PHARMA SEVEN Cloud ERP SaaS Subscription - ${plan.planName} (${cycle} - ${durationDays} Days)`,
        invoiceDate: payment.invoiceDate,
        baseAmount,
        cgst,
        sgst,
        totalAmount: amount,
        paymentMode: payment.paymentMode,
        paymentReference: payRef,
        customerName: tenant.businessName,
        customerGstin: payment.customerGstin,
        seller: {
          companyName: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
          gstin: '27AACCC8819Q1ZT',
          cin: 'U72900PN2024PTC202688',
          sacCode: '998314',
          officeAddress: 'CODESSEVEN Master HQ, Infotech Park, Hinjawadi Phase 1, Pune, Maharashtra 411057',
          supportEmail: 'support@codesseven.com'
        }
      },
      license: {
        licenseKey,
        planName: plan.planName,
        expiryDate: expiryDate.toISOString(),
        durationDays
      },
      offlineEntitlement
    };
  }

  // --------------------------------------------------------------------------
  // TENANT INVOICES & CERTIFICATE
  // --------------------------------------------------------------------------
  async getTenantInvoices(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        payments: {
          orderBy: { createdAt: 'desc' },
          include: { plan: true }
        }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    return tenant.payments.map(p => {
      const amt = Number(p.amount);
      const baseAmt = p.baseAmount ? Number(p.baseAmount) : Math.round((amt / 1.18) * 100) / 100;
      const cgstAmt = p.cgst ? Number(p.cgst) : Math.round(((amt - baseAmt) / 2) * 100) / 100;
      const sgstAmt = p.sgst ? Number(p.sgst) : Math.round(((amt - baseAmt) / 2) * 100) / 100;

      return {
        id: p.id,
        invoiceNumber: p.invoiceNumber || `INV-2026-${p.paymentReference.slice(-4)}`,
        paymentReference: p.paymentReference,
        planName: p.plan?.planName || 'Enterprise Subscription',
        sacCode: p.sacCode || '998314',
        invoiceDate: p.invoiceDate || p.createdAt,
        baseAmount: baseAmt,
        cgst: cgstAmt,
        sgst: sgstAmt,
        igst: p.igst ? Number(p.igst) : 0,
        gstRate: p.gstRate ? Number(p.gstRate) : 18.00,
        totalAmount: amt,
        paymentMode: p.paymentMode,
        paymentStatus: p.paymentStatus,
        customerGstin: p.customerGstin || tenant.gstin || '27AAECP4455K1Z1',
        storeName: tenant.businessName,
        seller: {
          companyName: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
          gstin: '27AACCC8819Q1ZT',
          cin: 'U72900PN2024PTC202688',
          sacCode: '998314',
          officeAddress: 'CODESSEVEN Master HQ, Hinjawadi Phase 1, Pune, MH 411057',
          supportEmail: 'billing@codesseven.com'
        }
      };
    });
  }

  async getLicenseCertificate(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        pharmacyProfile: true,
        distributorProfile: true,
        licenses: {
          orderBy: { createdAt: 'desc' },
          include: { plan: true },
          take: 1
        }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const license = tenant.licenses[0];
    if (!license) throw new NotFoundException('No license found for this store');

    const businessId = tenant.pharmacyProfile?.businessId || tenant.distributorProfile?.businessId || `PS-${tenant.businessType.slice(0, 3)}-${tenant.tenantCode.slice(-4)}`;
    const drugLic20B = tenant.pharmacyProfile?.drugLicence20B || tenant.distributorProfile?.wholesaleDlNo20B || 'MH-MZ4-20B-18820';
    const drugLic21B = tenant.pharmacyProfile?.drugLicence21B || tenant.distributorProfile?.wholesaleDlNo21B || 'MH-MZ4-21B-18821';

    return {
      certificateNumber: `CERT-${license.licenseId}`,
      licenseKey: license.licenseKey,
      keySignature: license.keySignature,
      storeName: tenant.businessName,
      ownerName: tenant.ownerName,
      businessType: tenant.businessType,
      businessId,
      drugLicence20B: drugLic20B,
      drugLicence21B: drugLic21B,
      gstin: tenant.gstin || '27AAECP4455K1Z1',
      planName: license.plan?.planName || 'Enterprise Plan',
      planCode: license.plan?.planCode || 'ENTERPRISE_ANNUAL',
      maxBranches: license.maxBranches,
      maxDevices: license.maxDevices,
      maxUsers: license.maxUsers,
      issuedAt: license.createdAt,
      activationDate: license.activationDate || license.createdAt,
      expiryDate: license.expiryDate,
      graceEndDate: license.graceEndDate,
      status: license.status,
      issuer: {
        authority: 'CODESSEVEN ROOT LICENSING AUTHORITY',
        signatory: 'Dr. Anand Joshi, Chief Technology Officer',
        cryptographicStandard: 'RSA-SHA256 & HMAC-SHA256 Authenticated',
        verificationUrl: `/#/verify-license?key=${encodeURIComponent(license.licenseKey)}`
      }
    };
  }

  async verifyLicensePublic(licenseKey: string) {
    if (!licenseKey || !licenseKey.trim()) {
      throw new BadRequestException('License key is required.');
    }
    const cleanKey = licenseKey.trim();
    const license = await this.prisma.license.findFirst({
      where: { licenseKey: cleanKey },
      include: {
        tenant: {
          select: { businessName: true, businessType: true, ownerName: true, status: true, gstin: true }
        },
        plan: {
          select: { planName: true, planCode: true }
        }
      }
    });

    if (!license) {
      return {
        isValid: false,
        status: 'INVALID',
        message: 'Cryptographic license key not recognized in CODESSEVEN master registry.'
      };
    }

    const now = new Date();
    const isExpired = now > license.graceEndDate;
    const tenantBlocked =
      license.tenant.status === 'SUSPENDED' ||
      license.tenant.status === 'REVOKED' ||
      license.tenant.status === 'TERMINATED';
    const isLegacySeedPlaceholder =
      (license.licenseId === 'LIC-RETAIL-001' && license.keySignature === 'd41d8cd98f00b204e9800998ecf8427e') ||
      (license.licenseId === 'LIC-WHOLESALE-002' && license.keySignature === 'd41d8cd98f00b204e9800998ecf8427f');
    const isSignatureValid =
      !license.keySignature || isLegacySeedPlaceholder || verifyLicenseKeySignature(license.licenseKey, license.keySignature);
    const isValid = !isExpired && !tenantBlocked && isSignatureValid && license.status === 'ACTIVE';

    return {
      isValid,
      status: tenantBlocked ? license.tenant.status : (isExpired ? 'EXPIRED' : (!isSignatureValid ? 'TAMPERED' : license.status)),
      licenseKey: license.licenseKey,
      storeName: license.tenant.businessName,
      ownerName: license.tenant.ownerName,
      businessType: license.tenant.businessType,
      planName: license.plan?.planName || 'Enterprise Plan',
      maxDevices: license.maxDevices,
      maxUsers: license.maxUsers,
      activationDate: license.activationDate,
      expiryDate: license.expiryDate,
      graceEndDate: license.graceEndDate,
      authoritySeal: 'VERIFIED_BY_CODESSEVEN_PLATFORM_AUTHORITY',
      message: isValid
        ? 'Official Authorized PHARMA SEVEN Cloud License'
        : tenantBlocked
          ? `Account is currently ${license.tenant.status.toLowerCase()}`
          : 'License validity has expired or is inactive'
    };
  }

  async getMyBusinesses(userPayload: any) {
    const userId = userPayload.userId || userPayload.id;
    const userEmail = (userPayload.email || '').toLowerCase();

    // 1. Direct tenant where user belongs
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: userId }, { email: userEmail }] },
      include: {
        tenant: { include: { branches: true, pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, genericProfile: true } },
        businessMemberships: {
          include: {
            tenant: { include: { branches: true, pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, genericProfile: true } }
          }
        }
      }
    });

    // 2. Tenants owned by same email
    const ownedTenants = await this.prisma.tenant.findMany({
      where: { primaryEmail: userEmail },
      include: { branches: true, pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, genericProfile: true }
    });

    // Deduplicate tenants
    const tenantMap = new Map<string, any>();

    if (user?.tenant) {
      tenantMap.set(user.tenant.id, {
        tenant: user.tenant,
        role: user.roleName,
        isPrimary: true
      });
    }

    if (user?.businessMemberships) {
      for (const m of user.businessMemberships) {
        if (!tenantMap.has(m.tenant.id)) {
          tenantMap.set(m.tenant.id, {
            tenant: m.tenant,
            role: m.roleName,
            isPrimary: false
          });
        }
      }
    }

    for (const t of ownedTenants) {
      if (!tenantMap.has(t.id)) {
        tenantMap.set(t.id, {
          tenant: t,
          role: 'Owner',
          isPrimary: false
        });
      }
    }

    // 3. Fallback to active tenant by tenantCode/ID
    if (tenantMap.size === 0 && userPayload.tenantId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userPayload.tenantId);
      const tenant = await this.prisma.tenant.findFirst({
        where: isUuid
          ? { OR: [{ id: userPayload.tenantId }, { tenantCode: userPayload.tenantId }] }
          : { tenantCode: userPayload.tenantId },
        include: { branches: true, pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, genericProfile: true }
      });
      if (tenant) {
        tenantMap.set(tenant.id, {
          tenant,
          role: 'Owner',
          isPrimary: true
        });
      }
    }

    const businesses = Array.from(tenantMap.values()).map(item => ({
      tenantId: item.tenant.tenantCode,
      id: item.tenant.tenantCode,
      dbId: item.tenant.id,
      businessName: item.tenant.businessName,
      businessType: item.tenant.businessType,
      role: item.role,
      status: item.tenant.status,
      isPrimary: item.isPrimary,
      branchesCount: item.tenant.branches?.length || 1,
      branches: (item.tenant.branches || []).map((b: any) => ({
        id: b.id,
        branchCode: b.branchCode,
        name: b.name,
        isMainBranch: b.isMainBranch
      })),
      profile: item.tenant.pharmacyProfile || item.tenant.distributorProfile || item.tenant.hospitalProfile || item.tenant.genericProfile
    }));

    return {
      success: true,
      totalBusinesses: businesses.length,
      businesses
    };
  }

  async switchBusiness(userPayload: any, targetTenantCode: string) {
    const targetTenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(targetTenantCode),
      include: { branches: true, pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, genericProfile: true }
    });
    if (!targetTenant) throw new NotFoundException(`Target business ${targetTenantCode} not found`);

    // Verify user authorization on targetTenant (unless SUPER_ADMIN)
    const userId = userPayload.userId || userPayload.id;
    const isSuper = userPayload.role === 'SUPER_ADMIN' || userPayload.role === 'SUB_ADMIN';
    if (!isSuper) {
      const userInDb = userId
        ? await this.prisma.user.findUnique({ where: { id: userId } })
        : await this.prisma.user.findFirst({ where: { email: String(userPayload.email || '').toLowerCase() } });
      if (!userInDb || !userInDb.isActive) {
        throw new ForbiddenException('User session is inactive.');
      }
      const isDirect = userInDb.tenantId === targetTenant.id;
      const isSameOrg = Boolean(userInDb.organizationId && targetTenant.organizationId && userInDb.organizationId === targetTenant.organizationId);
      const membership = isDirect || isSameOrg
        ? true
        : Boolean(await this.prisma.businessMember.findFirst({
            where: { userId: userInDb.id, tenantId: targetTenant.id, isActive: true }
          }));
      if (!membership) {
        throw new ForbiddenException(`FORBIDDEN_BUSINESS_SWITCH: You do not belong to business ${targetTenantCode}.`);
      }
    }

    // Generate fresh JWT token with target tenant context
    const token = jwt.sign(
      {
        userId,
        email: userPayload.email,
        role: userPayload.role || 'Owner',
        tenantId: targetTenant.tenantCode,
        tenantDbId: targetTenant.id,
        businessType: targetTenant.businessType
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return {
      success: true,
      token,
      tenantId: targetTenant.tenantCode,
      tenant: {
        id: targetTenant.tenantCode,
        businessName: targetTenant.businessName,
        businessType: targetTenant.businessType,
        profile: targetTenant.pharmacyProfile || targetTenant.distributorProfile || targetTenant.hospitalProfile || targetTenant.genericProfile
      }
    };
  }

  async getSubscriptionEntitlements(userPayload: any) {
    const userId = userPayload.userId || userPayload.id;
    const userEmail = (userPayload.email || '').toLowerCase();
    const currentTenantCode = userPayload.tenantId || '';

    // 1. Fetch user record
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: userId }, { email: userEmail }] },
      include: {
        tenant: {
          include: {
            pharmacyProfile: true,
            distributorProfile: true,
            hospitalProfile: true,
            genericProfile: true,
            subscriptions: { include: { plan: true }, where: { status: 'ACTIVE' } }
          }
        },
        businessMemberships: {
          include: {
            tenant: {
              include: {
                pharmacyProfile: true,
                distributorProfile: true,
                hospitalProfile: true,
                genericProfile: true,
                subscriptions: { include: { plan: true }, where: { status: 'ACTIVE' } }
              }
            }
          }
        }
      }
    });

    const userCode = user?.userCode || 'USR-000125';

    // 2. Fetch all tenants owned by or associated with this user
    const ownedTenants = await this.prisma.tenant.findMany({
      where: {
        OR: [
          { primaryEmail: userEmail },
          { ownerUserCode: userCode },
          ...(user?.tenantId ? [{ id: user.tenantId }] : []),
          ...(currentTenantCode ? [{ tenantCode: currentTenantCode }] : [])
        ]
      },
      include: {
        pharmacyProfile: true,
        distributorProfile: true,
        hospitalProfile: true,
        genericProfile: true,
        subscriptions: { include: { plan: true }, where: { status: 'ACTIVE' } }
      }
    });

    // Deduplicate
    const tenantMap = new Map<string, any>();
    if (user?.tenant) tenantMap.set(user.tenant.id, user.tenant);
    if (user?.businessMemberships) {
      for (const m of user.businessMemberships) {
        if (m.tenant) tenantMap.set(m.tenant.id, m.tenant);
      }
    }
    for (const t of ownedTenants) {
      tenantMap.set(t.id, t);
    }

    const allTenants = Array.from(tenantMap.values());

    const getWorkspace = (bType: string): string => {
      switch (bType) {
        case 'RETAIL_PHARMACY': return 'RETAIL';
        case 'WHOLESALE_DISTRIBUTOR': return 'DISTRIBUTOR';
        case 'HOSPITAL_PHARMACY': return 'HOSPITAL';
        case 'SUPER_STOCKIST': return 'STOCKIST';
        case 'MANUFACTURING': return 'MANUFACTURING';
        case 'SURGICAL_STORE': return 'SURGICAL';
        case 'GENERIC_PHARMACY': return 'GENERIC';
        default: return 'RETAIL';
      }
    };

    const businesses = allTenants.map(t => {
      const codeSuffix = t.tenantCode.slice(-6);
      let bId = `PS-RET-${codeSuffix}`;
      if (t.businessType === 'WHOLESALE_DISTRIBUTOR') {
        bId = t.distributorProfile?.businessId || `PS-DIS-${codeSuffix}`;
      } else if (t.businessType === 'RETAIL_PHARMACY') {
        bId = t.pharmacyProfile?.businessId || `PS-RET-${codeSuffix}`;
      } else if (t.businessType === 'HOSPITAL_PHARMACY') {
        bId = `PS-HSP-${codeSuffix}`;
      } else if (t.businessType === 'SUPER_STOCKIST') {
        bId = `PS-STK-${codeSuffix}`;
      } else if (t.businessType === 'MANUFACTURING') {
        bId = `PS-MFG-${codeSuffix}`;
      } else if (t.businessType === 'SURGICAL_STORE') {
        bId = `PS-SUR-${codeSuffix}`;
      } else {
        bId = `PS-GEN-${codeSuffix}`;
      }

      return {
        tenantId: t.tenantCode,
        dbId: t.id,
        businessName: t.businessName,
        businessType: t.businessType,
        workspace: getWorkspace(t.businessType),
        businessId: bId,
        status: t.status,
        isPrimary: t.tenantCode === (user?.tenant?.tenantCode || allTenants[0]?.tenantCode),
        gstin: t.gstin || '',
        drugLicence: t.pharmacyProfile?.drugLicence20B || t.distributorProfile?.wholesaleDlNo20B || t.hospitalProfile?.hospitalRegNo || 'DL-PENDING-REG'
      };
    });

    const ownedBusinessTypes = allTenants.map(t => t.businessType);
    const allowedWorkspaces = Array.from(new Set(businesses.map(b => b.workspace)));

    // 3. Find retail tenant and distributor tenant for legacy dual compatibility
    const retailTenant = allTenants.find(t => t.businessType === 'RETAIL_PHARMACY') || null;
    const distributorTenant = allTenants.find(t => t.businessType === 'WHOLESALE_DISTRIBUTOR') || null;

    // Determine current active tenant
    const activeTenant = allTenants.find(t => t.tenantCode === currentTenantCode) || user?.tenant || allTenants[0];

    // Determine plan category
    let planCategory = activeTenant?.subscriptionPlanType || 'RETAIL_ONLY';
    if (retailTenant && distributorTenant) {
      planCategory = 'COMBINED';
    } else if (distributorTenant && !retailTenant) {
      planCategory = 'DISTRIBUTOR_ONLY';
    } else if (retailTenant && !distributorTenant) {
      planCategory = 'RETAIL_ONLY';
    }

    const activeWorkspace = activeTenant ? getWorkspace(activeTenant.businessType) : 'RETAIL';
    const activeBusiness = businesses.find(b => b.tenantId === activeTenant?.tenantCode) || businesses[0];
    const activeBusinessId = activeBusiness?.businessId || 'PS-RET-000001';

    // Catalog of available editions for dynamic multi-business add-on purchase
    const catalogEditions = [
      {
        type: 'RETAIL_PHARMACY',
        workspace: 'RETAIL',
        name: 'Retail Chemist & Pharmacy POS',
        description: 'Counter POS billing, Schedule H/H1 registers, Barcode scanning, Chronic refill CRM, Patient Khata.',
        badge: 'Top Seller',
        monthlyPrice: 1499,
        quarterlyPrice: 3999,
        annualPrice: 12999,
        features: ['Lightning Fast POS Billing', 'Schedule H & H1 Registers', 'Color-coded Expiry Shield', 'Patient Khata & Refills', 'Dynamic UPI QR Codes']
      },
      {
        type: 'WHOLESALE_DISTRIBUTOR',
        workspace: 'DISTRIBUTOR',
        name: 'Wholesale B2B Distributor ERP',
        description: 'Bulk case invoicing, PTR/PTS pricing rules, E-Way bills, Salesman route tracking, B2B digital indents.',
        badge: 'High Volume',
        monthlyPrice: 2999,
        quarterlyPrice: 7999,
        annualPrice: 24999,
        features: ['PTR / PTS Multi-tier Pricing', 'E-Way Bill & E-Invoice API', 'Wholesale Schemes & Bonuses', 'Route Dispatch Sheets', 'Chemist Credit Ledger']
      },
      {
        type: 'COMBINED',
        workspace: 'RETAIL',
        name: 'Combined Dual Edition (Retail + Wholesale)',
        description: 'Unified retail counter + wholesale distribution with seamless 1-click workspace switching.',
        badge: 'Best Value Bundle',
        monthlyPrice: 3999,
        quarterlyPrice: 9999,
        annualPrice: 32999,
        features: ['Includes Full Retail & Wholesale', '1-Click Instant Switcher', 'Inter-Business Stock Transfer', 'Integrated Financials', 'Unified Multi-Workspace']
      },
      {
        type: 'HOSPITAL_PHARMACY',
        workspace: 'HOSPITAL',
        name: 'Hospital Multi-Ward Clinical Edition',
        description: 'IPD/OPD dispensary, Ward indents, Crash cart emergency audits, Bedside dispensing, NABH compliance.',
        badge: 'Clinical Grade',
        monthlyPrice: 4499,
        quarterlyPrice: 11999,
        annualPrice: 39999,
        features: ['Ward Requisition Indents', 'Bed-side Crash Cart Watch', 'IPD & OPD Dispensary', 'NABH Compliance Ready', 'Doctor Indent Routing']
      },
      {
        type: 'SUPER_STOCKIST',
        workspace: 'STOCKIST',
        name: 'Super Stockist Depot ERP',
        description: 'Depot racks, Primary inward logistics, Company scheme claims, Secondary allocations, Multi-distributor settlement.',
        badge: 'Enterprise Depot',
        monthlyPrice: 5999,
        quarterlyPrice: 15999,
        annualPrice: 49999,
        features: ['Depot Primary Inward Freight', 'Company Scheme Claims', 'Sub-Stockist Credit Matrix', 'Pallet & Bin Management', 'Secondary Allocation Rules']
      },
      {
        type: 'MANUFACTURING',
        workspace: 'MANUFACTURING',
        name: 'Formulation & Manufacturing Plant ERP',
        description: 'Master Formulation Records (MFR), Batch Manufacturing Records (BMR), Raw Material QC quarantine, COA printing.',
        badge: 'GMP / FDA Compliant',
        monthlyPrice: 8999,
        quarterlyPrice: 23999,
        annualPrice: 79999,
        features: ['MFR & BMR Digital Records', 'Raw Material QC Quarantine', 'Certificate of Analysis (COA)', 'Yield Variance Analytics', 'Batch Release Approval']
      },
      {
        type: 'SURGICAL_STORE',
        workspace: 'SURGICAL',
        name: 'Surgical & Medical Equipment Suite',
        description: 'UDI serial number tracking, CDSCO Medical Device Rules 2017 Class A-D, Sterility watch, Calibration logs.',
        badge: 'MDR 2017 Ready',
        monthlyPrice: 2499,
        quarterlyPrice: 6499,
        annualPrice: 19999,
        features: ['UDI Serial & Lot Tracking', 'CDSCO MDR 2017 Class A-D', 'Sterility Expiry Monitor', 'Equipment Calibration Logs', 'Hospital Indent Fulfillment']
      }
    ];

    const eligibleAdditions = catalogEditions.map(ed => {
      const isOwned = ed.type === 'COMBINED'
        ? (ownedBusinessTypes.includes('RETAIL_PHARMACY') && ownedBusinessTypes.includes('WHOLESALE_DISTRIBUTOR'))
        : ownedBusinessTypes.includes(ed.type);

      // Multi-business 20% discount on additional workspaces
      const discountPct = isOwned ? 0 : 20;
      const discountedAnnual = Math.round(ed.annualPrice * (1 - discountPct / 100));
      const discountedMonthly = Math.round(ed.monthlyPrice * (1 - discountPct / 100));
      const discountedQuarterly = Math.round(ed.quarterlyPrice * (1 - discountPct / 100));

      return {
        ...ed,
        isOwned,
        discountPct,
        discountedAnnual,
        discountedMonthly,
        discountedQuarterly
      };
    });

    return {
      success: true,
      userCode,
      planCategory,
      allowedWorkspaces,
      activeWorkspace,
      activeBusinessId,
      ownedBusinessTypes,
      currentTenant: {
        id: activeTenant?.tenantCode || 'TNT-RETAIL-001',
        businessName: activeTenant?.businessName || 'PharmaSeven Store',
        businessType: activeTenant?.businessType || 'RETAIL_PHARMACY',
        businessId: activeBusinessId
      },
      retailBusiness: retailTenant ? {
        tenantId: retailTenant.tenantCode,
        businessName: retailTenant.businessName,
        businessType: retailTenant.businessType,
        businessId: retailTenant.pharmacyProfile?.businessId || 'PS-RET-000001',
        drugLicence20B: retailTenant.pharmacyProfile?.drugLicence20B || 'MH-MZ4-20B-29841'
      } : null,
      distributorBusiness: distributorTenant ? {
        tenantId: distributorTenant.tenantCode,
        businessName: distributorTenant.businessName,
        businessType: distributorTenant.businessType,
        businessId: distributorTenant.distributorProfile?.businessId || 'PS-DIS-000001',
        wholesaleDlNo20B: distributorTenant.distributorProfile?.wholesaleDlNo20B || '20B-MH-PUN-99201',
        wholesaleDlNo21B: distributorTenant.distributorProfile?.wholesaleDlNo21B || '21B-MH-PUN-99202'
      } : null,
      businesses,
      eligibleAdditions
    };
  }

  async switchWorkspace(userPayload: any, targetWorkspace: string) {
    const entitlements = await this.getSubscriptionEntitlements(userPayload);
    const targetBusiness = entitlements.businesses.find(b => b.workspace === targetWorkspace);

    if (!targetBusiness) {
      throw new BadRequestException(`Workspace '${targetWorkspace}' is not associated with your account. Available workspaces: ${entitlements.allowedWorkspaces.join(', ')}`);
    }

    return this.switchBusiness(userPayload, targetBusiness.tenantId);
  }

  async upgradeToCombined(userPayload: any, upgradeDto: any) {
    const userEmail = (userPayload.email || '').toLowerCase();
    const userId = userPayload.userId || userPayload.id;

    // Find current retail tenant
    const retailTenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(userPayload.tenantId || 'TNT-RETAIL-001'),
      include: { pharmacyProfile: true }
    });

    if (!retailTenant) throw new NotFoundException('Current retail pharmacy tenant not found.');

    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: userId }, { email: userEmail }] }
    });

    const userCode = user?.userCode || 'USR-000125';

    // Count existing distributors to generate permanent Business ID PS-DIS-000xxx
    const countDist = await this.prisma.distributor.count();
    const nextSeq = String(countDist + 1).padStart(6, '0');
    const newBusinessId = `PS-DIS-${nextSeq}`;
    const newTenantCode = `TNT-DIS-${Date.now().toString().slice(-6)}`;

    // Create new distributor tenant
    const distTenant = await this.prisma.tenant.create({
      data: {
        tenantCode: newTenantCode,
        businessName: upgradeDto.businessName || `${retailTenant.businessName} Wholesale Logistics`,
        businessType: 'WHOLESALE_DISTRIBUTOR',
        primaryEmail: upgradeDto.email || `wholesale.${userEmail.split('@')[0]}@pharmaseven.com`,
        primaryPhone: upgradeDto.phone || retailTenant.primaryPhone,
        ownerName: upgradeDto.ownerName || retailTenant.ownerName,
        subscriptionPlanType: 'COMBINED',
        ownerUserCode: userCode,
        status: 'ACTIVE',
        gstin: upgradeDto.gstin || '27AABCJ4455K1Z1'
      }
    });

    // Create distributor profile
    await this.prisma.distributor.create({
      data: {
        tenantId: distTenant.id,
        businessId: newBusinessId,
        wholesaleDlNo20B: upgradeDto.wholesaleDlNo20B || '20B-MH-PUN-99201',
        wholesaleDlNo21B: upgradeDto.wholesaleDlNo21B || '21B-MH-PUN-99202',
        fssaiNumber: upgradeDto.fssaiNumber || '11521034000888',
        warehouseAddress: upgradeDto.warehouseAddress || 'Hadapsar Pharma Depot, Hadapsar Industrial Area',
        warehouseCity: upgradeDto.warehouseCity || 'Pune',
        warehouseCapacitySqFt: Number(upgradeDto.warehouseCapacitySqFt) || 12000,
        verificationStatus: 'APPROVED'
      }
    });

    // Update retail tenant to COMBINED plan
    await this.prisma.tenant.update({
      where: { id: retailTenant.id },
      data: { subscriptionPlanType: 'COMBINED', ownerUserCode: userCode }
    });

    // Link BusinessMember
    if (user) {
      await this.prisma.businessMember.upsert({
        where: { userId_tenantId: { userId: user.id, tenantId: distTenant.id } },
        create: {
          userId: user.id,
          tenantId: distTenant.id,
          roleName: 'Owner',
          assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
        },
        update: {
          roleName: 'Owner',
          assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
        }
      });
    }

    // Attach COMBINED subscription plan
    const combPlan = await this.prisma.subscriptionPlan.findUnique({ where: { planCode: 'COMBINED_MAX_YEARLY' } });
    if (combPlan) {
      await this.prisma.subscription.create({
        data: {
          tenantId: distTenant.id,
          planId: combPlan.id,
          planCategory: 'COMBINED',
          activeWorkspace: 'DISTRIBUTOR',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 3600 * 1000),
          status: 'ACTIVE'
        }
      });
    }

    return {
      success: true,
      message: `Account upgraded successfully to Combined Plan! Permanent Distributor Business ID: ${newBusinessId}`,
      planCategory: 'COMBINED',
      allocatedBusinessId: newBusinessId,
      distributorTenantId: newTenantCode
    };
  }

  async addSecondaryBusiness(userPayload: any, dto: any) {
    const userEmail = (userPayload.email || '').toLowerCase();
    const userId = userPayload.userId || userPayload.id;

    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: userId }, { email: userEmail }] },
      include: { tenant: true }
    });

    const userCode = user?.userCode || 'USR-000125';
    const targetType = dto.businessType || 'WHOLESALE_DISTRIBUTOR';

    // If COMBINED is requested, handle both or the missing one
    if (targetType === 'COMBINED') {
      return this.upgradeToCombined(userPayload, dto);
    }

    // Check if user already owns this business type
    const existingSame = await this.prisma.tenant.findFirst({
      where: {
        businessType: targetType,
        OR: [
          { primaryEmail: userEmail },
          { ownerUserCode: userCode },
          ...(user?.tenantId ? [{ id: user.tenantId }] : [])
        ]
      }
    });

    if (existingSame) {
      throw new BadRequestException(`You already have an active ${targetType} workspace (${existingSame.businessName}). You can switch to it from the workspace switcher.`);
    }

    // Determine prefix
    let typePrefix = 'BIZ';
    switch (targetType) {
      case 'RETAIL_PHARMACY': typePrefix = 'RET'; break;
      case 'WHOLESALE_DISTRIBUTOR': typePrefix = 'DIS'; break;
      case 'HOSPITAL_PHARMACY': typePrefix = 'HSP'; break;
      case 'SUPER_STOCKIST': typePrefix = 'STK'; break;
      case 'MANUFACTURING': typePrefix = 'MFG'; break;
      case 'SURGICAL_STORE': typePrefix = 'SUR'; break;
      case 'GENERIC_PHARMACY': typePrefix = 'GEN'; break;
    }

    const count = await this.prisma.tenant.count({ where: { businessType: targetType } });
    const nextSeq = String(count + 1).padStart(6, '0');
    const businessId = `PS-${typePrefix}-${nextSeq}`;
    const tenantCode = `TNT-${typePrefix}-${Date.now().toString().slice(-6)}`;

    const primaryEmail = `${userEmail.split('@')[0]}.${typePrefix.toLowerCase()}.${Date.now().toString().slice(-4)}@${userEmail.split('@')[1] || 'pharmaseven.com'}`;

    // Create Tenant
    const newTenant = await this.prisma.tenant.create({
      data: {
        tenantCode,
        businessName: dto.businessName || `PharmaSeven ${typePrefix} Enterprise`,
        businessType: targetType,
        primaryEmail,
        primaryPhone: dto.phone || user?.tenant?.primaryPhone || '9876543210',
        ownerName: dto.ownerName || user?.tenant?.ownerName || 'Business Owner',
        subscriptionPlanType: targetType,
        ownerUserCode: userCode,
        status: 'ACTIVE',
        gstin: dto.gstin || '27AABCJ4455K1Z1'
      }
    });

    // Create Main Branch
    const mainBranch = await this.prisma.branch.create({
      data: {
        tenantId: newTenant.id,
        branchCode: `${tenantCode}-BR-01`,
        name: `${newTenant.businessName} (Main Branch)`,
        isMainBranch: true,
        addressLine1: dto.address || 'Commercial Center, Sector 7',
        phone: dto.phone || '9876543210',
        city: dto.city || 'Pune',
        state: 'Maharashtra',
        pincode: dto.pincode || '411001'
      }
    });

    // Create Sector Profile
    if (targetType === 'RETAIL_PHARMACY') {
      await this.prisma.pharmacy.create({
        data: {
          tenantId: newTenant.id,
          businessId,
          drugLicence20B: dto.drugLicence20B || 'MH-MZ4-20B-30912',
          drugLicence21B: dto.drugLicence21B || 'MH-MZ4-21B-30913',
          fssaiNumber: dto.fssaiNumber || '11521034000999',
          pharmacistInCharge: dto.ownerName || 'Chief Pharmacist'
        }
      });
    } else if (targetType === 'WHOLESALE_DISTRIBUTOR') {
      await this.prisma.distributor.create({
        data: {
          tenantId: newTenant.id,
          businessId,
          wholesaleDlNo20B: dto.drugLicence20B || '20B-MH-PUN-99401',
          wholesaleDlNo21B: dto.drugLicence21B || '21B-MH-PUN-99402',
          fssaiNumber: dto.fssaiNumber || '11521034000999',
          warehouseAddress: dto.address || 'Hadapsar Logistics Depot',
          warehouseCity: dto.city || 'Pune',
          warehouseCapacitySqFt: 15000,
          verificationStatus: 'APPROVED'
        }
      });
    } else if (targetType === 'HOSPITAL_PHARMACY') {
      await this.prisma.hospital.create({
        data: {
          tenantId: newTenant.id,
          hospitalRegNo: dto.drugLicence20B || 'HSP-REG-2026-90',
          totalBeds: 50,
          nabhAccredited: true,
          hasIcuDispensary: true,
          hasOtsDispensary: true
        }
      });
    } else if (targetType === 'GENERIC_PHARMACY') {
      await this.prisma.genericPharmacy.create({
        data: {
          tenantId: newTenant.id,
          drugLicence20B: dto.drugLicence20B || 'GEN-20B-MH-8812',
          drugLicence21B: dto.drugLicence21B || 'GEN-21B-MH-8813',
          pharmacistInCharge: dto.ownerName || 'Lead Pharmacist',
          genericSubstitutionsEnabled: true,
          defaultDiscountPct: 20.0
        }
      });
    }

    const getWs = (bType: string): string => {
      switch (bType) {
        case 'RETAIL_PHARMACY': return 'RETAIL';
        case 'WHOLESALE_DISTRIBUTOR': return 'DISTRIBUTOR';
        case 'HOSPITAL_PHARMACY': return 'HOSPITAL';
        case 'SUPER_STOCKIST': return 'STOCKIST';
        case 'MANUFACTURING': return 'MANUFACTURING';
        case 'SURGICAL_STORE': return 'SURGICAL';
        default: return 'RETAIL';
      }
    };

    // Link BusinessMember
    if (user) {
      await this.prisma.businessMember.create({
        data: {
          userId: user.id,
          tenantId: newTenant.id,
          roleName: 'Owner',
          assignedWorkspaces: [getWs(targetType)]
        }
      });
    }

    // Provision License and Subscription
    const defaultPlan = await this.prisma.subscriptionPlan.findFirst({
      where: { targetBusinessType: targetType }
    });

    const isTrial = dto.isTrial ?? false;
    const durationDays = isTrial ? 7 : (dto.billingCycle === 'MONTHLY' ? 30 : dto.billingCycle === 'QUARTERLY' ? 90 : 365);
    const licKey = `PH7-${typePrefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const signature = signLicenseKeySignature(licKey);

    if (defaultPlan) {
      await this.prisma.license.create({
        data: {
          licenseId: `LIC-${Date.now().toString().slice(-6)}`,
          tenantId: newTenant.id,
          planId: defaultPlan.id,
          licenseKey: licKey,
          keySignature: signature,
          businessType: targetType,
          status: 'ACTIVE',
          activationDate: new Date(),
          expiryDate: new Date(Date.now() + durationDays * 86400000),
          graceEndDate: new Date(Date.now() + (durationDays + 7) * 86400000),
          gracePeriodDays: 7,
          maxBranches: defaultPlan.maxBranches || 1,
          maxDevices: defaultPlan.maxDevices || 2,
          maxUsers: defaultPlan.maxUsers || 5
        }
      });

      await this.prisma.subscription.create({
        data: {
          tenantId: newTenant.id,
          planId: defaultPlan.id,
          planCategory: targetType,
          activeWorkspace: getWs(targetType),
          status: 'ACTIVE',
          startDate: new Date(),
          endDate: new Date(Date.now() + durationDays * 24 * 3600 * 1000)
        }
      });
    }

    // Seed sample initial inventory stock for new workspace
    try {
      const sampleMeds = [
        { name: 'Dolo 650mg Tablets', generic: 'Paracetamol 650mg', mrp: 33.50, cost: 24.00, batch: 'DL-2026-A1', qty: 250 },
        { name: 'Augmentin 625 Duo', generic: 'Amoxicillin + Clavulanic Acid', mrp: 201.71, cost: 155.00, batch: 'AUG-991', qty: 100 },
        { name: 'Pantocid 40mg', generic: 'Pantoprazole 40mg', mrp: 162.00, cost: 110.00, batch: 'PAN-440', qty: 150 },
        { name: 'Azithral 500mg', generic: 'Azithromycin 500mg', mrp: 119.50, cost: 85.00, batch: 'AZ-812', qty: 80 }
      ];

      for (const sm of sampleMeds) {
        await this.prisma.medicine.create({
          data: {
            tenantId: newTenant.id,
            name: sm.name,
            genericName: sm.generic,
            brand: 'PharmaSeven Standard',
            manufacturer: 'Apex Pharma',
            category: 'Prescription',
            hsnCode: '3004',
            gstRate: 12.0,
            mrp: sm.mrp,
            purchasePrice: sm.cost,
            sellingPrice: sm.mrp,
            batches: {
              create: {
                tenantId: newTenant.id,
                branchId: mainBranch.id,
                batchNumber: sm.batch,
                mfgDate: new Date(),
                expiryDate: new Date('2028-12-31'),
                quantity: sm.qty,
                purchasePrice: sm.cost,
                mrp: sm.mrp,
                status: 'Safe'
              }
            }
          }
        });
      }
    } catch (e) {
      console.warn('Initial stock seed error:', e);
    }

    // Generate switch token
    const token = jwt.sign(
      {
        userId: user?.id || userId,
        email: userEmail,
        role: 'Owner',
        tenantId: newTenant.tenantCode,
        tenantDbId: newTenant.id,
        businessType: newTenant.businessType
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return {
      success: true,
      message: `Secondary workspace '${newTenant.businessName}' successfully created and activated!`,
      tenantId: newTenant.tenantCode,
      businessId,
      licenseKey: licKey,
      token,
      tenant: {
        id: newTenant.tenantCode,
        businessName: newTenant.businessName,
        businessType: newTenant.businessType,
        businessId
      }
    };
  }

  async interBusinessTransfer(userPayload: any, dto: any) {
    const userEmail = (userPayload.email || '').toLowerCase();
    const userId = userPayload.userId || userPayload.id;
    const { sourceTenantCode, targetTenantCode, batchNumber, medicineName, quantity, notes } = dto;

    if (!sourceTenantCode || !targetTenantCode) {
      throw new BadRequestException('Both source and target business codes are required.');
    }
    if (sourceTenantCode === targetTenantCode) {
      throw new BadRequestException('Source and destination businesses cannot be identical.');
    }
    const transferQty = Number(quantity);
    if (!transferQty || transferQty <= 0) {
      throw new BadRequestException('Transfer quantity must be greater than zero.');
    }

    const sourceTenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(sourceTenantCode),
      include: { branches: true }
    });
    const targetTenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(targetTenantCode),
      include: { branches: true }
    });

    if (!sourceTenant || !targetTenant) {
      throw new NotFoundException('Source or destination business workspace not found.');
    }

    // Verify caller owns or is member of BOTH source and target workspaces
    if (userPayload.role !== 'SUPER_ADMIN') {
      const callerUser = userId
        ? await this.prisma.user.findUnique({ where: { id: userId } })
        : await this.prisma.user.findFirst({ where: { email: userEmail } });
      if (!callerUser || !callerUser.isActive) {
        throw new ForbiddenException('Inactive or unverified user.');
      }
      const checkOwnership = async (t: any) => {
        if (callerUser.tenantId === t.id) return true;
        if (callerUser.organizationId && t.organizationId && callerUser.organizationId === t.organizationId) return true;
        const m = await this.prisma.businessMember.findFirst({ where: { userId: callerUser.id, tenantId: t.id, isActive: true } });
        return Boolean(m);
      };
      if (!(await checkOwnership(sourceTenant)) || !(await checkOwnership(targetTenant))) {
        throw new ForbiddenException('FORBIDDEN_INTER_TENANT_TRANSFER: Caller must belong to both source and destination workspaces.');
      }
    }

    // Execute full stock transfer atomically inside a Prisma $transaction
    const stnNumber = `STN-${new Date().getFullYear()}-${generateSecureRandomToken(3)}`;
    const txResult = await this.prisma.$transaction(async (tx) => {
      let sourceBatch = await tx.batch.findFirst({
        where: { tenantId: sourceTenant.id, batchNumber },
        include: { medicine: true }
      });

      if (!sourceBatch && medicineName) {
        const med = await tx.medicine.findFirst({
          where: { tenantId: sourceTenant.id, name: { contains: medicineName, mode: 'insensitive' } },
          include: { batches: true }
        });
        if (med && med.batches.length > 0) {
          sourceBatch = med.batches[0] as any;
          (sourceBatch as any).medicine = med;
        }
      }

      if (!sourceBatch) {
        throw new NotFoundException(`Batch '${batchNumber}' or medicine '${medicineName}' not found in source workspace.`);
      }

      // Atomic conditional stock decrement prevents negative inventory under concurrency
      const decRes = await tx.batch.updateMany({
        where: { id: sourceBatch.id, quantity: { gte: transferQty } },
        data: { quantity: { decrement: transferQty } }
      });
      if (decRes.count === 0) {
        throw new BadRequestException(`Insufficient stock in ${sourceTenant.businessName}. Available: ${sourceBatch.quantity}, Requested: ${transferQty}`);
      }

      const medName = sourceBatch.medicine?.name || medicineName || 'Transferred Medicine';
      let targetMed = await tx.medicine.findFirst({
        where: { tenantId: targetTenant.id, name: { equals: medName, mode: 'insensitive' } }
      });

      if (!targetMed) {
        targetMed = await tx.medicine.create({
          data: {
            tenantId: targetTenant.id,
            name: medName,
            genericName: sourceBatch.medicine?.genericName || '',
            brand: sourceBatch.medicine?.brand || 'Transferred',
            manufacturer: sourceBatch.medicine?.manufacturer || 'PharmaSeven Supply',
            composition: sourceBatch.medicine?.composition || '',
            category: sourceBatch.medicine?.category || 'General',
            hsnCode: sourceBatch.medicine?.hsnCode || '3004',
            gstRate: sourceBatch.medicine?.gstRate || 12.0,
            mrp: sourceBatch.medicine?.mrp || sourceBatch.mrp || 100,
            purchasePrice: sourceBatch.medicine?.purchasePrice || sourceBatch.purchasePrice || 80,
            sellingPrice: sourceBatch.medicine?.sellingPrice || sourceBatch.mrp || 100
          }
        });
      }

      const targetBranch = targetTenant.branches[0];
      const existingTargetBatch = await tx.batch.findFirst({
        where: { tenantId: targetTenant.id, medicineId: targetMed.id, batchNumber: sourceBatch.batchNumber }
      });

      if (existingTargetBatch) {
        await tx.batch.update({
          where: { id: existingTargetBatch.id },
          data: { quantity: { increment: transferQty } }
        });
      } else {
        await tx.batch.create({
          data: {
            tenantId: targetTenant.id,
            branchId: targetBranch?.id,
            medicineId: targetMed.id,
            batchNumber: sourceBatch.batchNumber,
            mfgDate: sourceBatch.mfgDate || new Date(),
            expiryDate: sourceBatch.expiryDate || new Date(Date.now() + 365 * 24 * 3600 * 1000),
            quantity: transferQty,
            purchasePrice: sourceBatch.purchasePrice || 80,
            mrp: sourceBatch.mrp || 100,
            status: 'Safe'
          }
        });
      }

      const remainingSourceStock = Math.max(0, sourceBatch.quantity - transferQty);
      await tx.stockLedger.create({
        data: {
          tenantId: sourceTenant.id,
          medicineId: sourceBatch.medicineId,
          movementType: 'TRANSFER_OUT',
          medicineName: medName,
          batchNumber: sourceBatch.batchNumber,
          quantity: -transferQty,
          balanceAfter: remainingSourceStock,
          referenceType: 'INTER_BUSINESS_TRANSFER',
          referenceNumber: stnNumber,
          performedBy: userEmail || 'Owner',
          notes: `Inter-business transfer to ${targetTenant.tenantCode}`
        }
      });
      await tx.stockLedger.create({
        data: {
          tenantId: targetTenant.id,
          medicineId: targetMed.id,
          movementType: 'TRANSFER_IN',
          medicineName: medName,
          batchNumber: sourceBatch.batchNumber,
          quantity: transferQty,
          balanceAfter: (existingTargetBatch?.quantity || 0) + transferQty,
          referenceType: 'INTER_BUSINESS_TRANSFER',
          referenceNumber: stnNumber,
          performedBy: userEmail || 'Owner',
          notes: `Inter-business receipt from ${sourceTenant.tenantCode}`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: sourceTenant.id,
          actorEmail: userEmail || 'owner@pharmaseven.com',
          actorType: 'OWNER',
          action: 'INTER_BUSINESS_STOCK_TRANSFER',
          module: 'INTER_BUSINESS_LOGISTICS',
          details: {
            transferNumber: stnNumber,
            sourceTenantCode: sourceTenant.tenantCode,
            sourceBusinessName: sourceTenant.businessName,
            targetTenantCode: targetTenant.tenantCode,
            targetBusinessName: targetTenant.businessName,
            medicineName: medName,
            batchNumber: sourceBatch.batchNumber,
            quantity: transferQty,
            remainingSourceStock,
            notes: notes || 'Direct Inter-Business Stock Transfer',
            transferDate: new Date().toISOString()
          }
        }
      });

      return { medName, batchNumber: sourceBatch.batchNumber, remainingSourceStock };
    });

    return {
      success: true,
      message: `Successfully transferred ${transferQty} units of ${txResult.medName} (${txResult.batchNumber}) from ${sourceTenant.businessName} to ${targetTenant.businessName}.`,
      stnNumber,
      transferDetails: {
        stnNumber,
        sourceBusiness: sourceTenant.businessName,
        sourceTenantCode: sourceTenant.tenantCode,
        targetBusiness: targetTenant.businessName,
        targetTenantCode: targetTenant.tenantCode,
        medicineName: txResult.medName,
        batchNumber: txResult.batchNumber,
        quantity: transferQty,
        remainingSourceStock: txResult.remainingSourceStock,
        transferDate: new Date().toISOString()
      }
    };
  }

  async getInterBusinessTransfers(userPayload: any) {
    const tenantCode = userPayload.tenantId;
    const tenantDbId = userPayload.tenantDbId;
    const logs = await this.prisma.auditLog.findMany({
      where: {
        action: 'INTER_BUSINESS_STOCK_TRANSFER',
        ...(tenantDbId ? { tenantId: tenantDbId } : {})
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    return logs
      .filter((l: any) => {
        if (!tenantCode) return true;
        const d = l.details || {};
        return l.tenantId === tenantDbId || d.sourceTenantCode === tenantCode || d.targetTenantCode === tenantCode;
      })
      .map(l => ({
        id: l.id,
        createdAt: l.createdAt,
        actorEmail: l.actorEmail,
        details: l.details
      }));
  }

  async getBatchesForTransfer(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        medicines: {
          include: {
            batches: {
              where: { quantity: { gt: 0 } }
            }
          }
        }
      }
    });

    if (!tenant) return [];

    const result: any[] = [];
    for (const med of tenant.medicines) {
      for (const b of med.batches) {
        result.push({
          medicineId: med.id,
          medicineName: med.name,
          batchId: b.id,
          batchNumber: b.batchNumber,
          quantity: b.quantity,
          mrp: Number(b.mrp),
          purchasePrice: Number(b.purchasePrice),
          expiryDate: b.expiryDate
        });
      }
    }
    return result;
  }

  async importMasterMedicine(tenantCode: string, masterId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const master = masterMedicinesCatalog.find(m => m.id === masterId);
    if (!master) throw new NotFoundException('Master medicine not found');

    const existing = await this.prisma.medicine.findFirst({
      where: { tenantId: tenant.id, name: master.name }
    });
    if (existing) {
      return { success: false, alreadyExists: true, message: `${master.name} is already in your inventory.` };
    }

    const branch = tenant.branches[0];
    const created = await this.prisma.medicine.create({
      data: {
        tenantId: tenant.id,
        name: master.name,
        genericName: master.genericName,
        brand: master.brand,
        manufacturer: master.manufacturer,
        composition: master.composition,
        category: master.category,
        hsnCode: master.hsnCode,
        gstRate: master.gstRate || 12.0,
        mrp: master.standardMrp,
        purchasePrice: Math.round(master.standardMrp * 0.75),
        sellingPrice: master.standardMrp,
        prescriptionCategory: master.prescriptionCategory || 'OTC',
        unit: master.standardPackaging || 'Strip of 10',
        batches: {
          create: {
            tenantId: tenant.id,
            branchId: branch?.id,
            batchNumber: `IMP-${Date.now().toString().slice(-4)}`,
            mfgDate: new Date(),
            expiryDate: new Date('2028-12-31'),
            quantity: 50,
            purchasePrice: Math.round(master.standardMrp * 0.75),
            mrp: master.standardMrp,
            status: 'Safe'
          }
        }
      }
    });

    return { success: true, medicine: created, message: `${master.name} imported into store inventory.` };
  }

  async getGenericSubstitutions(query: string) {
    const q = (query || '').toLowerCase().trim();
    if (!q) return [];

    // Find medicines matching by name, genericName, or composition
    const matches = masterMedicinesCatalog.filter(
      m =>
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.composition.toLowerCase().includes(q)
    );

    if (matches.length === 0) return [];

    const targetComposition = matches[0].composition.toLowerCase();
    const substitutes = masterMedicinesCatalog
      .filter(m => m.composition.toLowerCase() === targetComposition)
      .map(sub => {
        const savingsPct = Math.round(((matches[0].standardMrp - sub.standardMrp) / matches[0].standardMrp) * 100);
        return {
          id: sub.id,
          name: sub.name,
          brand: sub.brand,
          manufacturer: sub.manufacturer,
          composition: sub.composition,
          mrp: sub.standardMrp,
          savingsPct: Math.max(0, savingsPct),
          isGenericSubstitute: sub.standardMrp < matches[0].standardMrp
        };
      })
      .sort((a, b) => a.mrp - b.mrp);

    return substitutes;
  }

  async getB2BOrders(tenantCodeOrId?: string) {
    let tenant = tenantCodeOrId
      ? await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) })
      : null;
    const where: any = tenant
      ? { OR: [{ distributorTenantId: tenant.id }, { retailerTenantId: tenant.id }] }
      : {};
    const orders = await this.prisma.b2BOrder.findMany({
      where,
      orderBy: { orderDate: 'desc' },
      take: 50
    });
    return orders.map(o => ({
      id: o.id,
      orderNumber: o.orderNumber,
      retailerName: o.retailerName,
      totalAmount: Number(o.totalAmount),
      status: o.status,
      orderDate: o.orderDate.toISOString(),
      items: o.itemsJson
    }));
  }

  async createB2BOrder(dto: any) {
    const dist = (dto.distributorTenantId && (await this.prisma.tenant.findFirst({ where: this.tenantWhere(dto.distributorTenantId) }))) ||
      (await this.prisma.tenant.findFirst({ where: { businessType: 'WHOLESALE_DISTRIBUTOR' } }));
    const ret = (dto.tenantId && (await this.prisma.tenant.findFirst({ where: this.tenantWhere(dto.tenantId) }))) ||
      (await this.prisma.tenant.findFirst({ where: { businessType: 'RETAIL_PHARMACY' } }));

    if (!dist || !ret) {
      throw new NotFoundException('Distributor or Retailer tenant not found');
    }

    const orderNumber = `B2B/${new Date().getFullYear().toString().slice(-2)}/${Math.floor(1000 + Math.random() * 9000)}`;
    const order = await this.prisma.b2BOrder.create({
      data: {
        orderNumber,
        distributorTenantId: dist.id,
        retailerTenantId: ret.id,
        retailerName: ret.businessName,
        retailerGstin: ret.gstin || '',
        retailerPhone: ret.primaryPhone,
        status: 'PLACED',
        subTotal: Number(dto.subTotal) || 0,
        taxAmount: Number(dto.taxAmount) || 0,
        totalAmount: Number(dto.totalAmount) || 0,
        itemsJson: dto.items || []
      }
    });

    return { success: true, order };
  }

  async getHospitalWardStocks(tenantCodeOrId = 'TNT-HOSPITAL-003') {
    const wards = await this.getHospitalWards(tenantCodeOrId);
    if (!wards || wards.length === 0) return [];

    const tenantId = wards[0].tenantId;
    let stocks = await this.prisma.wardStock.findMany({
      where: { tenantId },
      include: { ward: true },
      orderBy: { createdAt: 'asc' }
    });

    if (stocks.length === 0) {
      const meds = await this.prisma.medicine.findMany({ where: { tenantId }, take: 5 });
      let dummyMedId = meds[0]?.id;
      if (!dummyMedId) {
        const createdMed = await this.prisma.medicine.create({
          data: {
            tenantId,
            name: 'Adrenaline (Epinephrine) 1mg/ml Ampoule',
            category: 'Emergency / ICU',
            hsnCode: '30049099',
            mrp: 45,
            purchasePrice: 28,
            sellingPrice: 42
          }
        });
        dummyMedId = createdMed.id;
      }

      const icu = wards.find(w => w.wardType === 'ICU') || wards[0];
      const er = wards.find(w => w.wardType === 'EMERGENCY') || wards[0];
      const ot = wards.find(w => w.wardType === 'OT') || wards[0];

      const seedRows = [
        { wardId: icu.id, medicineId: dummyMedId, medicineName: 'Adrenaline (Epinephrine) 1mg/ml Ampoule', batchNumber: 'ADR26J', expiryDate: new Date('2027-09-30'), quantity: 45, minStockLevel: 20, isLasa: true, isEmergency: true, shelf: 'Crash Cart Tray 1' },
        { wardId: icu.id, medicineId: dummyMedId, medicineName: 'Noradrenaline Injection 4mg/2ml', batchNumber: 'NOR26A', expiryDate: new Date('2027-08-31'), quantity: 28, minStockLevel: 15, isLasa: false, isEmergency: true, shelf: 'High-Alert Locker A' },
        { wardId: er.id, medicineId: dummyMedId, medicineName: 'Tranexamic Acid 500mg Inj', batchNumber: 'TXA26C', expiryDate: new Date('2027-11-30'), quantity: 60, minStockLevel: 25, isLasa: false, isEmergency: true, shelf: 'Trauma Bay 1' },
        { wardId: ot.id, medicineId: dummyMedId, medicineName: 'Heparin Sodium 25,000 IU/5ml', batchNumber: 'HEP26E', expiryDate: new Date('2027-10-31'), quantity: 22, minStockLevel: 12, isLasa: false, isEmergency: true, shelf: 'Perfusion Refrigerator' }
      ];

      for (const s of seedRows) {
        await this.prisma.wardStock.upsert({
          where: { wardId_medicineId_batchNumber: { wardId: s.wardId, medicineId: s.medicineId, batchNumber: s.batchNumber } },
          update: {},
          create: { tenantId, ...s }
        });
      }

      stocks = await this.prisma.wardStock.findMany({
        where: { tenantId },
        include: { ward: true },
        orderBy: { createdAt: 'asc' }
      });
    }

    return stocks.map(s => ({
      id: s.id,
      ward: s.ward?.name || 'Hospital Ward',
      wardId: s.wardId,
      medicine: s.medicineName,
      batch: s.batchNumber,
      qty: s.quantity,
      minStock: s.minStockLevel,
      isLasa: s.isLasa,
      isEmergency: s.isEmergency,
      shelf: s.shelf || 'Central Shelf',
      expiryDate: s.expiryDate.toISOString().slice(0, 10)
    }));
  }

  async getStockistDashboard(tenantCodeOrId?: string) {
    let tenant = tenantCodeOrId
      ? await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) })
      : null;
    if (!tenant || tenant.businessType !== 'SUPER_STOCKIST') {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'SUPER_STOCKIST' } });
    }
    if (!tenant) return { kpis: {}, medicines: [], purchases: [], schemes: [], invoices: [] };

    const [medicines, purchases, schemes, invoices] = await Promise.all([
      this.prisma.medicine.findMany({ where: { tenantId: tenant.id }, include: { batches: true } }),
      this.prisma.purchase.findMany({ where: { tenantId: tenant.id }, include: { supplier: true }, orderBy: { createdAt: 'desc' } }),
      this.prisma.wholesaleScheme.findMany({ where: { tenantId: tenant.id, isActive: true } }),
      this.prisma.invoice.findMany({ where: { tenantId: tenant.id }, orderBy: { date: 'desc' } })
    ]);

    const stockValuation = medicines.reduce(
      (sum, m) => sum + m.batches.reduce((bs, b) => bs + b.quantity * Number(b.purchasePrice), 0),
      0
    );
    const totalSales = invoices.reduce((s, i) => s + Number(i.grandTotal), 0);

    return {
      tenant: { id: tenant.id, tenantCode: tenant.tenantCode, businessName: tenant.businessName },
      kpis: {
        stockValuation: Math.round(stockValuation),
        totalProducts: medicines.length,
        totalPurchasesCount: purchases.length,
        activeSchemesCount: schemes.length,
        monthlyInvoiced: Math.round(totalSales)
      },
      medicines: medicines.map(m => ({
        id: m.id,
        name: m.name,
        manufacturer: m.manufacturer || 'Principal Pharma',
        totalStock: m.batches.reduce((s, b) => s + b.quantity, 0),
        valuation: Math.round(m.batches.reduce((s, b) => s + b.quantity * Number(b.purchasePrice), 0))
      })),
      schemes: schemes.map(s => ({
        id: s.id,
        product: s.medicineName,
        scheme: `${s.schemeName} (${s.buyQuantity}+${s.freeQuantity})`,
        validTill: s.endDate.toISOString().slice(0, 10)
      })),
      purchasesCount: purchases.length
    };
  }

  async getHospitalWards(tenantCodeOrId = 'TNT-HOSPITAL-003') {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'HOSPITAL_PHARMACY' } });
    }
    if (!tenant) return [];

    let wards = await this.prisma.hospitalWard.findMany({
      where: { tenantId: tenant.id },
      include: { wardStocks: true }
    });

    if (wards.length === 0) {
      const defaultWards = [
        { wardCode: 'W-ICU', name: 'Intensive Care Unit (ICU)', wardType: 'ICU', totalBeds: 24, occupiedBeds: 22, inChargeName: 'Sister Superior Mary' },
        { wardCode: 'W-ER', name: 'Emergency & Trauma Care', wardType: 'EMERGENCY', totalBeds: 30, occupiedBeds: 26, inChargeName: 'Dr. Sameer Joshi (ER Head)' },
        { wardCode: 'W-OT2', name: 'Cardiac Operation Theatre 2', wardType: 'OT', totalBeds: 6, occupiedBeds: 4, inChargeName: 'OT In-Charge Deshpande' },
        { wardCode: 'W-GEN-A', name: 'General Medical Ward A', wardType: 'GENERAL', totalBeds: 40, occupiedBeds: 35, inChargeName: 'Staff Nurse Kulkarni' },
        { wardCode: 'W-PED', name: 'Pediatric & Neonatal Ward', wardType: 'PEDIATRIC', totalBeds: 20, occupiedBeds: 16, inChargeName: 'Sister Sneha Nair' }
      ];

      for (const dw of defaultWards) {
        await this.prisma.hospitalWard.upsert({
          where: { tenantId_wardCode: { tenantId: tenant.id, wardCode: dw.wardCode } },
          update: {},
          create: {
            tenantId: tenant.id,
            wardCode: dw.wardCode,
            name: dw.name,
            wardType: dw.wardType,
            totalBeds: dw.totalBeds,
            occupiedBeds: dw.occupiedBeds,
            inChargeName: dw.inChargeName
          }
        });
      }

      wards = await this.prisma.hospitalWard.findMany({
        where: { tenantId: tenant.id },
        include: { wardStocks: true }
      });
    }

    return wards;
  }

  async getHospitalRequisitions(tenantCodeOrId = 'TNT-HOSPITAL-003') {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'HOSPITAL_PHARMACY' } });
    }
    if (!tenant) return [];

    let reqs = await this.prisma.wardRequisition.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' }
    });

    if (reqs.length === 0) {
      const seeds = [
        {
          requisitionNumber: 'REQ/26/891',
          wardName: 'Intensive Care Unit (ICU)',
          patientBedNumber: 'Bed-104 (ICU)',
          patientUhid: 'UHID-2026-8819',
          patientName: 'Rameshwar Patil',
          doctorInCharge: 'Dr. S. K. Kulkarni, MD, DM',
          requestedBy: 'Staff Nurse Patil',
          priority: 'STAT_EMERGENCY',
          status: 'DISPENSED',
          itemsCount: 3,
          itemsJson: [
            { name: 'Noradrenaline Injection 4mg/2ml', qty: 2, batch: 'NOR26A', status: 'Dispensed' },
            { name: 'Furosemide 20mg Ampoule', qty: 4, batch: 'FUR26B', status: 'Dispensed' },
            { name: 'Normal Saline 500ml IV', qty: 2, batch: 'NS26K', status: 'Dispensed' }
          ]
        },
        {
          requisitionNumber: 'REQ/26/892',
          wardName: 'Emergency Trauma Care',
          patientBedNumber: 'Bed-012 (Trauma)',
          patientUhid: 'UHID-2026-9041',
          patientName: 'Sunita Deshmukh',
          doctorInCharge: 'Dr. Anjali Rao (Trauma Specialist)',
          requestedBy: 'Charge Nurse Pawar',
          priority: 'STAT_EMERGENCY',
          status: 'DISPENSED',
          itemsCount: 2,
          itemsJson: [
            { name: 'Tranexamic Acid 500mg Inj', qty: 2, batch: 'TXA26C', status: 'Dispensed' },
            { name: 'Ringer Lactate 500ml IV', qty: 3, batch: 'RL26D', status: 'Dispensed' }
          ]
        }
      ];

      for (const s of seeds) {
        await this.prisma.wardRequisition.create({
          data: {
            tenantId: tenant.id,
            requisitionNumber: s.requisitionNumber,
            wardName: s.wardName,
            patientBedNumber: s.patientBedNumber,
            patientUhid: s.patientUhid,
            patientName: s.patientName,
            doctorInCharge: s.doctorInCharge,
            requestedBy: s.requestedBy,
            priority: s.priority,
            status: s.status,
            itemsCount: s.itemsCount,
            itemsJson: s.itemsJson
          }
        });
      }

      reqs = await this.prisma.wardRequisition.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: 'desc' }
      });
    }

    return reqs;
  }

  async createHospitalRequisition(dto: any) {
    let tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(dto.tenantId || 'TNT-HOSPITAL-003')
    });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'HOSPITAL_PHARMACY' } });
    }
    if (!tenant) throw new NotFoundException('Hospital tenant not found');

    const reqNum = `REQ/HOSP/26/${Math.floor(1000 + Math.random() * 9000)}`;

    const requisition = await this.prisma.wardRequisition.create({
      data: {
        tenantId: tenant.id,
        requisitionNumber: reqNum,
        wardName: dto.wardName || 'Intensive Care Unit (ICU)',
        patientBedNumber: dto.patientBedNumber || 'Bed-101',
        patientUhid: dto.patientUhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
        patientName: dto.patientName || 'Inpatient Bedside Indent',
        doctorInCharge: dto.doctorInCharge || 'Dr. Attending Physician',
        requestedBy: dto.requestedBy || 'Staff Nurse',
        priority: dto.priority || 'ROUTINE',
        status: 'DISPENSED',
        itemsCount: dto.itemsCount || 1,
        itemsJson: dto.items || [
          { name: 'Emergency Ampoule STAT', qty: 1, batch: 'STAT26', status: 'Dispensed' }
        ],
        dispensedAt: new Date(),
        dispensedBy: 'Hospital Central Pharmacist'
      }
    });

    await this.prisma.stockLedger.create({
      data: {
        tenantId: tenant.id,
        movementType: 'SALE',
        medicineName: 'Hospital Ward Medication Indent',
        batchNumber: 'WARD-INDENT',
        quantity: -Number(dto.itemsCount || 1),
        balanceAfter: 250,
        referenceType: 'WARD_REQUISITION',
        referenceNumber: reqNum,
        performedBy: dto.requestedBy || 'Staff Nurse',
        notes: `Bedside Dispense for ${dto.wardName} (${dto.patientBedNumber}) - Priority: ${dto.priority}`
      }
    });

    return {
      success: true,
      requisition
    };
  }

  // Doctor Domain: Profile, Patients, Digital Prescriptions
  async getDoctorProfile(tenantCodeOrId: string) {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'DOCTOR' } });
    }
    if (!tenant) {
      // Auto-provision a doctor tenant if none exists
      const count = await this.prisma.tenant.count();
      const code = `TNT-DOC-${Math.floor(1000 + Math.random() * 9000)}`;
      tenant = await this.prisma.tenant.create({
        data: {
          tenantCode: code,
          businessName: 'Dr. Ananya Sharma Clinic',
          businessType: 'DOCTOR',
          primaryEmail: 'dr.sharma@pharmaseven.com',
          primaryPhone: '9822012345',
          ownerName: 'Dr. Ananya Sharma, MD',
          status: 'ACTIVE'
        }
      });
    }

    let profile = await this.prisma.doctorProfile.findUnique({ where: { tenantId: tenant.id } });
    if (!profile) {
      const count = await this.prisma.doctorProfile.count();
      const businessId = `PS-DOC-${String(count + 1).padStart(6, '0')}`;
      profile = await this.prisma.doctorProfile.create({
        data: {
          tenantId: tenant.id,
          businessId,
          fullName: tenant.ownerName || 'Dr. Ananya Sharma',
          regNo: 'MMC-2018-091428',
          councilName: 'Maharashtra Medical Council, Mumbai',
          specialization: 'Consultant Physician & Diabetologist',
          degrees: 'MBBS, MD (Internal Medicine)',
          clinicName: 'Sharma Multispeciality Healthcare & Clinic',
          clinicAddress: '102 Apex Medical Chambers, FC Road, Pune - 411004',
          phone: tenant.primaryPhone || '9822012345',
          email: tenant.primaryEmail || 'dr.sharma@pharmaseven.com',
          verificationStatus: 'APPROVED',
          consultationFee: 600.00
        }
      });
    }

    return {
      tenant: {
        id: tenant.id,
        tenantCode: tenant.tenantCode,
        businessName: tenant.businessName,
        businessType: tenant.businessType,
        primaryEmail: tenant.primaryEmail,
        primaryPhone: tenant.primaryPhone,
        status: tenant.status
      },
      profile
    };
  }

  async getDoctorPrescriptions(tenantCodeOrId: string) {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'DOCTOR' } });
    }
    if (!tenant) return [];

    let rxs = await this.prisma.prescription.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' }
    });

    if (rxs.length === 0) {
      const samplePrescription = await this.prisma.prescription.create({
        data: {
          tenantId: tenant.id,
          patientName: 'Vikram R. Shinde',
          patientAge: 48,
          doctorName: 'Dr. Ananya Sharma, MD',
          doctorRegNo: 'MMC-2018-091428',
          diagnosis: 'Essential Hypertension (Stage 2) & Type 2 Diabetes Mellitus',
          notes: 'Regular morning BP monitoring advised. Low salt diet. Review in 15 days.',
          medicinesJson: [
            { name: 'Telmisartan 40mg Tablet', generic: 'Telmisartan IP', dosage: '1 Tab', frequency: 'Once Daily (Morning)', duration: '30 Days', instructions: 'After Breakfast' },
            { name: 'Metformin 500mg SR', generic: 'Metformin Hydrochloride IP', dosage: '1 Tab', frequency: 'Twice Daily', duration: '30 Days', instructions: 'After Meals' }
          ]
        }
      });
      rxs = [samplePrescription];
    }

    return rxs;
  }

  async createDoctorPrescription(tenantCodeOrId: string, dto: any) {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'DOCTOR' } });
    }
    if (!tenant) throw new NotFoundException('Doctor tenant not found');

    const rxRef = `RX-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const prescription = await this.prisma.prescription.create({
      data: {
        tenantId: tenant.id,
        patientName: dto.patientName,
        patientAge: Number(dto.patientAge) || 35,
        doctorName: dto.doctorName || 'Dr. Ananya Sharma, MD',
        doctorRegNo: dto.doctorRegNo || 'MMC-2018-091428',
        diagnosis: dto.diagnosis || 'General Clinical Consultation',
        notes: dto.notes || 'Follow prescribed dosage and dietary guidelines.',
        medicinesJson: dto.medicines || []
      }
    });

    if (dto.targetPharmacyTenantId) {
      await this.prisma.notification.create({
        data: {
          tenantId: dto.targetPharmacyTenantId,
          title: `Incoming Digital Prescription ${rxRef}`,
          message: `Digital Rx received from ${dto.doctorName} for patient ${dto.patientName}. Ready for dispensary billing.`,
          type: 'INFO'
        }
      });
    }

    return {
      success: true,
      prescriptionReference: rxRef,
      prescription
    };
  }

  async getDoctorPatients(tenantCodeOrId: string) {
    let tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({ where: { businessType: 'DOCTOR' } });
    }
    if (!tenant) return [];

    let customers = await this.prisma.customer.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' }
    });

    if (customers.length === 0) {
      const samplePatients = [
        { name: 'Vikram R. Shinde', phone: '9822194810', customerType: 'Patient', allergies: 'Penicillin (Severe Rash), Sulfa Drugs', notes: 'Hypertensive patient under regular review' },
        { name: 'Meena K. Joshi', phone: '9766481920', customerType: 'Patient', allergies: 'Aspirin / NSAID Gastric Sensitivity', notes: 'Asthma history' },
        { name: 'Abhishek G. Kadam', phone: '9890123488', customerType: 'Patient', allergies: 'No known drug allergies (NKDA)', notes: 'Annual health checkup' }
      ];

      for (const sp of samplePatients) {
        await this.prisma.customer.create({
          data: {
            tenantId: tenant.id,
            name: sp.name,
            phone: sp.phone,
            customerType: sp.customerType,
            allergies: sp.allergies,
            notes: sp.notes
          }
        });
      }

      customers = await this.prisma.customer.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: 'desc' }
      });
    }

    return customers;
  }

  private async resolveMfrTenant(tenantCodeOrId?: string) {
    if (tenantCodeOrId) {
      const t = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
      if (t) return t;
    }
    return this.prisma.tenant.findFirst({ where: { businessType: 'MANUFACTURING' } });
  }

  async getMfrFormulations(tenantCodeOrId?: string) {
    const tenant = await this.resolveMfrTenant(tenantCodeOrId);
    if (!tenant) return [];

    let logs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, module: 'MFR_FORMULATION' },
      orderBy: { createdAt: 'asc' }
    });

    if (logs.length === 0) {
      const defaults = [
        {
          id: 'FORM-AMOX-625',
          formulationCode: 'MFR-AMX-625',
          productName: 'Amoxicillin & Potassium Clavulanate 625mg Tablet',
          dosageForm: 'Film Coated Tablet',
          standardBatchSize: 100000,
          billOfMaterials: [
            { materialName: 'Amoxicillin Trihydrate IP', type: 'API', qtyPerBatchKg: 57.5 },
            { materialName: 'Potassium Clavulanate Diluted', type: 'API', qtyPerBatchKg: 15.2 },
            { materialName: 'Microcrystalline Cellulose PH-102', type: 'Excipient', qtyPerBatchKg: 28.0 }
          ]
        },
        {
          id: 'FORM-PARA-650',
          formulationCode: 'MFR-PCM-650',
          productName: 'Paracetamol 650mg Tablets BP',
          dosageForm: 'Uncoated Tablet',
          standardBatchSize: 100000,
          billOfMaterials: [
            { materialName: 'Paracetamol IP Granular', type: 'API', qtyPerBatchKg: 65.0 },
            { materialName: 'Maize Starch & Povidone K30', type: 'Excipient', qtyPerBatchKg: 12.5 }
          ]
        }
      ];
      for (const d of defaults) {
        await this.prisma.auditLog.create({
          data: {
            tenantId: tenant.id,
            actorEmail: tenant.primaryEmail,
            actorType: 'OWNER',
            action: 'MFR_CREATED',
            module: 'MFR_FORMULATION',
            details: d
          }
        });
      }
      logs = await this.prisma.auditLog.findMany({
        where: { tenantId: tenant.id, module: 'MFR_FORMULATION' },
        orderBy: { createdAt: 'asc' }
      });
    }

    return logs.map(l => ({ id: l.id, ...(l.details as any) }));
  }

  async getMfrBatches(tenantCodeOrId?: string) {
    const tenant = await this.resolveMfrTenant(tenantCodeOrId);
    if (!tenant) return [];

    const batches = await this.prisma.batch.findMany({
      where: { tenantId: tenant.id },
      include: { medicine: true },
      orderBy: { createdAt: 'desc' }
    });

    return batches.map(b => ({
      id: b.id,
      batchNumber: b.batchNumber,
      productName: b.medicine?.name || 'Pharmaceutical Batch',
      plannedUnits: b.quantity,
      mfgDate: b.mfgDate.toISOString().slice(0, 10),
      expiryDate: b.expiryDate.toISOString().slice(0, 10),
      coaNumber: `COA-${b.batchNumber}`,
      qcStatus: b.isQuarantined ? 'QUARANTINE_HOLD' : 'PASSED_RELEASED'
    }));
  }

  async createMfrBatch(dto: any) {
    const tenant = await this.resolveMfrTenant(dto.tenantId);
    if (!tenant) throw new NotFoundException('Manufacturing tenant not found');

    const productName = dto.productName || 'Paracetamol 650mg Tablets BP';
    let med = await this.prisma.medicine.findFirst({
      where: { tenantId: tenant.id, name: { equals: productName, mode: 'insensitive' } }
    });
    if (!med) {
      med = await this.prisma.medicine.create({
        data: {
          tenantId: tenant.id,
          name: productName,
          category: 'Manufacturing Batch',
          hsnCode: '30049099',
          mrp: 35,
          purchasePrice: 18,
          sellingPrice: 28
        }
      });
    }

    const batchNum = `MFR26B-${Math.floor(100 + Math.random() * 900)}`;
    const coaNum = `COA-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const mfgDate = new Date();
    const expiryDate = new Date(Date.now() + 730 * 86400000);
    const units = Number(dto.plannedUnits) || 100000;

    const batch = await this.prisma.batch.create({
      data: {
        tenantId: tenant.id,
        medicineId: med.id,
        batchNumber: batchNum,
        mfgDate,
        expiryDate,
        quantity: units,
        purchasePrice: med.purchasePrice,
        mrp: med.mrp,
        status: 'Safe'
      }
    });

    await this.prisma.stockLedger.create({
      data: {
        tenantId: tenant.id,
        movementType: 'PRODUCTION',
        medicineId: med.id,
        medicineName: productName,
        batchNumber: batchNum,
        quantity: units,
        balanceAfter: units,
        referenceType: 'BPR',
        referenceNumber: coaNum,
        performedBy: 'Plant QA Officer',
        notes: `Batch Production Run ${batchNum} (${dto.formulationId || 'MFR'})`
      }
    });

    return {
      success: true,
      batch: {
        id: batch.id,
        batchNumber: batchNum,
        productName,
        plannedUnits: units,
        mfgDate: mfgDate.toISOString().slice(0, 10),
        expiryDate: expiryDate.toISOString().slice(0, 10),
        coaNumber: coaNum,
        qcStatus: 'PASSED_RELEASED'
      }
    };
  }

  private async resolveSurgicalTenant(tenantCodeOrId?: string) {
    if (tenantCodeOrId) {
      const t = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCodeOrId) });
      if (t) return t;
    }
    return this.prisma.tenant.findFirst({ where: { businessType: 'SURGICAL_STORE' } });
  }

  async getSurgicalAssets(tenantCodeOrId?: string) {
    const tenant = await this.resolveSurgicalTenant(tenantCodeOrId);
    if (!tenant) return [];

    const batches = await this.prisma.batch.findMany({
      where: { tenantId: tenant.id },
      include: { medicine: true },
      orderBy: { createdAt: 'desc' }
    });

    return batches.map(b => ({
      id: b.id,
      serialNumber: b.batchNumber,
      productName: b.medicine?.name || 'Surgical Implant',
      brand: b.medicine?.brand || 'Orthofix',
      cdscoClass: b.medicine?.prescriptionCategory || 'Class C',
      calibrationDueDate: b.expiryDate.toISOString().slice(0, 10),
      mrp: Number(b.mrp),
      hospitalRate: Number(b.medicine?.sellingPrice || b.purchasePrice),
      location: b.medicine?.rackNumber || 'Tray Station A-01',
      maintenanceStatus: b.isQuarantined ? 'QUARANTINED' : 'STERILIZED_READY'
    }));
  }

  async createSurgicalAsset(dto: any) {
    const tenant = await this.resolveSurgicalTenant(dto.tenantId);
    if (!tenant) throw new NotFoundException('Surgical store tenant not found');

    const udi = `SN-SURG-${Math.floor(10000 + Math.random() * 90000)}`;
    const productName = dto.productName || 'Surgical Implant Device';
    const mrp = Number(dto.mrp) || 48500;
    const hospitalRate = Number(dto.hospitalRate) || 38000;

    const med = await this.prisma.medicine.create({
      data: {
        tenantId: tenant.id,
        name: productName,
        brand: dto.brand || 'Orthofix',
        category: dto.category || 'Surgical Implants',
        hsnCode: '90211000',
        gstRate: 5.0,
        mrp,
        purchasePrice: Math.round(hospitalRate * 0.8),
        sellingPrice: hospitalRate,
        rackNumber: dto.location || 'Tray Station C-04',
        prescriptionCategory: dto.cdscoClass || 'Class C',
        unit: 'Serialized Unit'
      }
    });

    const expiry = new Date(Date.now() + 365 * 86400000);
    const batch = await this.prisma.batch.create({
      data: {
        tenantId: tenant.id,
        medicineId: med.id,
        batchNumber: udi,
        mfgDate: new Date(),
        expiryDate: expiry,
        quantity: 1,
        purchasePrice: med.purchasePrice,
        mrp,
        status: 'Safe'
      }
    });

    return {
      success: true,
      asset: {
        id: batch.id,
        serialNumber: udi,
        productName,
        brand: med.brand,
        cdscoClass: med.prescriptionCategory,
        calibrationDueDate: expiry.toISOString().slice(0, 10),
        mrp,
        hospitalRate,
        location: med.rackNumber,
        maintenanceStatus: 'STERILIZED_READY'
      }
    };
  }
}
