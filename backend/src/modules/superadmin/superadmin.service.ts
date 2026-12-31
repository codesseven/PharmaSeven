import { Injectable, UnauthorizedException, BadRequestException, NotFoundException, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { BusinessType, TenantStatus } from '@prisma/client';
import { getJwtSecret, signLicenseKeySignature } from '../../common/config/security.config';
import { RealtimeSyncService } from '../sync/realtime-sync.service';

@Injectable()
export class SuperAdminService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(RealtimeSyncService) private readonly realtimeSync?: RealtimeSyncService
  ) {}

  private async syncTenantSubscriptionRealtime(tenantId: string) {
    try {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, tenantCode: true }
      });
      if (!tenant || !this.realtimeSync) return;
      this.realtimeSync.publishMutation({
        tenantKeys: [tenant.id, tenant.tenantCode, 'GLOBAL'],
        method: 'PATCH',
        path: '/api/tenant/my-license',
        domains: ['subscription', 'settings', 'admin', 'dashboard']
      });
    } catch {
      // ignore realtime broadcast failure
    }
  }

  async superAdminLogin(email: string, password?: string) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPwd = String(password || '');
    if (!cleanEmail || !cleanPwd.trim()) {
      throw new UnauthorizedException('Email and password are required.');
    }
    const admin = await this.prisma.superAdmin.findFirst({
      where: { email: { equals: cleanEmail, mode: 'insensitive' } }
    });

    if (!admin || !admin.isActive) {
      throw new UnauthorizedException('Invalid administrative credentials or account suspended.');
    }

    if (!(await bcrypt.compare(cleanPwd, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid administrative credentials.');
    }

    const token = jwt.sign(
      {
        id: admin.id,
        email: admin.email,
        role: 'SUPER_ADMIN',
        adminLevel: admin.adminLevel,
        fullName: admin.fullName
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    await this.prisma.superAdmin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() }
    });

    return {
      success: true,
      token,
      user: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: 'SUPER_ADMIN',
        adminLevel: admin.adminLevel
      }
    };
  }

  async getPlatformStats() {
    const totalTenants = await this.prisma.tenant.count();
    const activeLicenses = await this.prisma.license.count({ where: { status: 'ACTIVE' } });
    const totalDevices = await this.prisma.device.count();
    const totalInvoices = await this.prisma.invoice.count();
    const payments = await this.prisma.payment.findMany();
    const totalRevenue = payments
      .filter(p => p.paymentStatus === 'SUCCESS' || p.paymentStatus === 'Paid')
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      kpis: {
        totalPharmacies: totalTenants,
        activePharmacies: activeLicenses,
        activeLicenses: activeLicenses,
        totalRevenue: Math.round(totalRevenue),
        registeredDevices: totalDevices,
        totalInvoices,
        mrr: Math.round(totalRevenue / 12)
      },
      systemStatus: 'Operational',
      cloudRegion: 'ap-south-1 (Mumbai)',
      lastSync: new Date().toISOString()
    };
  }

  // Format a raw tenant into an enriched client profile with license, daysLeft, and user info
  private formatTenantProfile(t: any) {
    const latestLicense = t.licenses && t.licenses.length > 0 ? t.licenses[0] : null;
    const now = Date.now();
    let daysLeft = 0;
    let isExpired = false;
    let licenseStatus = latestLicense ? latestLicense.status : 'NO_LICENSE';

    if (latestLicense && latestLicense.expiryDate) {
      const expTime = new Date(latestLicense.expiryDate).getTime();
      daysLeft = Math.ceil((expTime - now) / (1000 * 3600 * 24));
      isExpired = daysLeft <= 0;
      if (isExpired && licenseStatus === 'ACTIVE') {
        licenseStatus = 'EXPIRED';
      }
    }

    const currentPlanName = latestLicense?.plan?.planName || latestLicense?.planId || 'Retail Chemist Starter';
    const invoicesCount = t._count?.invoices ?? (t.invoices ? t.invoices.length : 0);
    const activeDevicesCount = t._count?.devices ?? (t.devices ? t.devices.length : 0);
    const usersCount = t._count?.users ?? (t.users ? t.users.length : 0);
    const medicinesCount = t._count?.medicines ?? 0;

    // SaaS Invoice & Onboarded By Extraction
    const latestPayment = t.payments && t.payments.length > 0 ? t.payments[0] : null;
    let paymentMeta: any = null;
    if (latestPayment?.approvalNotes) {
      try {
        paymentMeta = JSON.parse(latestPayment.approvalNotes);
      } catch {
        paymentMeta = null;
      }
    }

    const registeredByName = paymentMeta?.registeredBy ||
      (t.ownerUserCode?.startsWith('REG_BY:') ? t.ownerUserCode.replace('REG_BY:', '') : null) ||
      t.auditLogs?.[0]?.details?.registeredBy ||
      'CODESSEVEN Master Authority (Root Admin)';
    const registeredByRole = paymentMeta?.registeredByRole || 'ROOT_SUPER_ADMIN';
    const registeredByEmail = paymentMeta?.registeredByEmail || 'admin@codesseven.com';

    const isFreeTrial = daysLeft <= 14 || t.status === 'TRIAL' || latestPayment?.paymentMode === 'FREE_TRIAL_PROVISION';
    const baseAmt = latestPayment ? Number(latestPayment.amount) : (isFreeTrial ? 0 : 9999);
    const taxAmt = paymentMeta?.taxAmount ?? (isFreeTrial ? 0 : Math.round(baseAmt * 0.18));
    const totalAmt = paymentMeta?.totalAmount ?? (isFreeTrial ? 0 : Math.round(baseAmt * 1.18));

    const saasInvoice = {
      id: latestPayment?.id || `INV-${t.tenantCode}`,
      invoiceNumber: latestPayment?.paymentReference || `PH7-INV-2026-${t.tenantCode.replace('TNT-', '')}`,
      invoiceDate: latestPayment?.createdAt || t.createdAt,
      planName: latestPayment?.plan?.planName || latestLicense?.plan?.planName || currentPlanName,
      planCode: latestPayment?.plan?.planCode || latestLicense?.plan?.planCode || 'RETAIL_ENTERPRISE',
      amount: totalAmt,
      baseAmount: baseAmt,
      taxAmount: taxAmt,
      totalAmount: totalAmt,
      paymentMode: latestPayment?.paymentMode || (isFreeTrial ? 'FREE_TRIAL_PROVISION' : 'SaaS_COMMERCIAL_BILLING'),
      paymentStatus: latestPayment?.paymentStatus || 'SUCCESS',
      sacCode: paymentMeta?.sacCode || '998314',
      currency: latestPayment?.currency || 'INR',
      licenseKey: paymentMeta?.licenseKey || latestLicense?.licenseKey,
      durationDays: paymentMeta?.durationDays || latestLicense?.plan?.durationDays || (daysLeft > 0 ? daysLeft : 30),
      registeredBy: registeredByName,
      registeredByRole: registeredByRole,
      registeredByEmail: registeredByEmail,
      issuedAt: latestPayment?.createdAt || t.createdAt
    };

    return {
      id: t.id,
      tenantCode: t.tenantCode,
      businessName: t.businessName,
      brandName: t.brandName,
      tradeName: t.tradeName,
      businessType: t.businessType,
      ownerName: t.ownerName,
      primaryEmail: t.primaryEmail,
      primaryPhone: t.primaryPhone,
      city: t.branches?.[0]?.city || 'Pune',
      state: t.branches?.[0]?.state || 'Maharashtra',
      pincode: t.branches?.[0]?.pincode || '411001',
      address: t.branches?.[0]?.addressLine1 || '',
      gstin: t.gstin || t.distributorProfile?.gstin || '27AABCA1234D1Z5',
      status: t.status,
      createdAt: t.createdAt,
      registeredBy: {
        name: registeredByName,
        role: registeredByRole,
        email: registeredByEmail
      },
      saasInvoice,
      currentPlan: {
        planName: currentPlanName,
        planCode: latestLicense?.plan?.planCode || latestLicense?.planId || 'RETAIL_DEFAULT',
        durationDays: latestLicense?.plan?.durationDays || 30
      },
      license: latestLicense ? {
        id: latestLicense.id,
        licenseId: latestLicense.licenseId,
        licenseKey: latestLicense.licenseKey,
        status: licenseStatus,
        expiryDate: latestLicense.expiryDate,
        activationDate: latestLicense.activationDate,
        maxDevices: latestLicense.maxDevices,
        maxBranches: latestLicense.maxBranches,
        daysLeft,
        isExpired,
        planCode: latestLicense.plan?.planCode || latestLicense.planId
      } : null,
      daysLeft,
      isExpired,
      activeDevicesCount,
      invoicesCount,
      usersCount,
      medicinesCount,
      pharmacyDetails: t.pharmacyProfile ? {
        drugLicence20B: t.pharmacyProfile.drugLicence20B || 'MH-MZ4-20B-ACTIVE',
        drugLicence21B: t.pharmacyProfile.drugLicence21B || 'MH-MZ4-21B-ACTIVE',
        gstin: t.gstin || '27AABCA1234D1Z5',
        pharmacistInCharge: t.pharmacyProfile.pharmacistInCharge || t.ownerName,
        pharmacistCouncilReg: t.pharmacyProfile.pharmacistCouncilReg || 'MH-PHARM-88219'
      } : null,
      distributorDetails: t.distributorProfile ? {
        drugLicence20B: t.distributorProfile.drugLicence20B || 'MH-MZ4-20B-WHOLESALE',
        drugLicence21B: t.distributorProfile.drugLicence21B || 'MH-MZ4-21B-WHOLESALE',
        gstin: t.distributorProfile.gstin || t.gstin || '27AABCA1234D1Z5',
        warehouseAddress: t.distributorProfile.warehouseAddress || `${t.businessName} Depot, Pune`,
        contactPerson: t.distributorProfile.contactPerson || t.ownerName,
        fssaiNumber: t.distributorProfile.fssaiNumber || '1002002200001'
      } : null,
      users: (t.users || []).map((u: any) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        roleName: u.roleName,
        userCode: u.userCode,
        lastLoginAt: u.lastLoginAt
      }))
    };
  }

  async getTenants(typeFilter?: string) {
    const where: any = {};
    if (typeFilter && Object.values(BusinessType).includes(typeFilter as any)) {
      where.businessType = typeFilter as BusinessType;
    }

    const tenants = await this.prisma.tenant.findMany({
      where,
      include: {
        pharmacyProfile: true,
        distributorProfile: true,
        hospitalProfile: true,
        branches: true,
        licenses: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' }
        },
        devices: true,
        users: {
          select: { id: true, name: true, email: true, phone: true, roleName: true, userCode: true, lastLoginAt: true }
        },
        payments: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 5
        },
        auditLogs: {
          where: { action: { contains: 'REGISTER' } },
          orderBy: { createdAt: 'desc' },
          take: 1
        },
        _count: {
          select: { invoices: true, devices: true, users: true, medicines: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return tenants.map(t => this.formatTenantProfile(t));
  }

  async getPharmacies() {
    return this.getTenants('RETAIL_PHARMACY');
  }

  async getDistributors() {
    return this.getTenants('WHOLESALE_DISTRIBUTOR');
  }

  async getHospitals() {
    return this.getTenants('HOSPITAL_PHARMACY');
  }

  async getStockists() {
    return this.getTenants('SUPER_STOCKIST');
  }

  async getManufacturing() {
    return this.getTenants('MANUFACTURING');
  }

  async getSurgical() {
    return this.getTenants('SURGICAL_STORE');
  }

  async getLicenses() {
    const licenses = await this.prisma.license.findMany({
      include: { tenant: true, plan: true },
      orderBy: { createdAt: 'desc' }
    });

    const now = Date.now();
    return licenses.map(l => {
      const exp = l.expiryDate ? new Date(l.expiryDate).getTime() : 0;
      const daysLeft = exp ? Math.ceil((exp - now) / (1000 * 3600 * 24)) : 0;
      return {
        ...l,
        daysLeft,
        isExpired: daysLeft <= 0,
        planName: l.plan?.planName || l.planId
      };
    });
  }

  async generateLicense(dto: {
    planId: string;
    tenantId?: string;
    maxDevices?: number;
    maxBranches?: number;
    durationDays?: number;
    businessType?: BusinessType;
    notes?: string;
  }) {
    const isUuid = dto.planId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.planId);
    const plan = isUuid
      ? await this.prisma.subscriptionPlan.findUnique({ where: { id: dto.planId } })
      : await this.prisma.subscriptionPlan.findFirst({
          where: {
            OR: [
              { planCode: dto.planId },
              { planCode: 'DISTRIBUTOR_YEARLY' },
              { planCode: 'RETAIL_YEARLY' }
            ]
          }
        }) || await this.prisma.subscriptionPlan.findFirst();

    if (!plan) throw new BadRequestException('Invalid subscription plan specified');

    // Find requested tenant or default to first tenant
    let targetTenantId = dto.tenantId;
    if (targetTenantId) {
      const isTenantUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetTenantId);
      const found = isTenantUuid
        ? await this.prisma.tenant.findUnique({ where: { id: targetTenantId } })
        : await this.prisma.tenant.findFirst({ where: { tenantCode: targetTenantId } });
      if (found) targetTenantId = found.id;
    }
    if (!targetTenantId) {
      const firstTenant = await this.prisma.tenant.findFirst();
      if (!firstTenant) throw new BadRequestException('No tenant available to attach license');
      targetTenantId = firstTenant.id;
    }

    const duration = dto.durationDays || plan.durationDays || 365;
    const now = new Date();
    const expiry = new Date(now.getTime() + duration * 24 * 60 * 60 * 1000);
    const grace = expiry;

    const bType = dto.businessType || plan.targetBusinessType || BusinessType.RETAIL_PHARMACY;
    const seg1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const seg2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const rawKey = `PH7-${bType.slice(0, 4)}-${seg1}-${seg2}`;
    const signature = signLicenseKeySignature(rawKey);

    const license = await this.prisma.license.create({
      data: {
        licenseId: `LIC-${Date.now().toString().slice(-6)}`,
        licenseKey: rawKey,
        keySignature: signature,
        tenantId: targetTenantId,
        planId: plan.id,
        businessType: bType,
        status: 'ACTIVE',
        activationDate: now,
        expiryDate: expiry,
        graceEndDate: grace,
        gracePeriodDays: 0,
        maxBranches: dto.maxBranches || plan.maxBranches || 1,
        maxDevices: dto.maxDevices || plan.maxDevices || 2,
        maxUsers: plan.maxUsers || 5,
        issuedBy: 'SUPER_ADMIN'
      },
      include: { tenant: true, plan: true }
    });

    await this.prisma.tenant.update({
      where: { id: targetTenantId },
      data: { status: TenantStatus.ACTIVE }
    });
    await this.syncTenantSubscriptionRealtime(targetTenantId);

    return {
      success: true,
      licenseKey: license.licenseKey,
      signature: license.keySignature,
      license
    };
  }

  // Super Admin direct client onboarding with customizable trial days (default 7 days) and auto license key
  async registerClient(dto: {
    businessName: string;
    businessType?: string;
    ownerName: string;
    email: string;
    phone: string;
    password?: string;
    city?: string;
    state?: string;
    pincode?: string;
    address?: string;
    drugLicence20B?: string;
    drugLicence21B?: string;
    gstin?: string;
    planId?: string;
    trialDays?: number; // Default: 7 days
    isCombined?: boolean;
    notes?: string;
    registeredBy?: string;
    registeredByRole?: string;
    registeredByEmail?: string;
    billingType?: string;
  }) {
    if (!dto.businessName || !dto.email || !dto.ownerName) {
      throw new BadRequestException('Business name, owner/pharmacist name and official email are required.');
    }

    const cleanEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.tenant.findUnique({
      where: { primaryEmail: cleanEmail }
    });
    if (existing) {
      throw new BadRequestException(`An account with email ${cleanEmail} already exists (Tenant: ${existing.businessName}).`);
    }

    const regAgentName = dto.registeredBy || 'CODESSEVEN Master Authority (Root Admin)';
    const regAgentRole = dto.registeredByRole || 'ROOT_SUPER_ADMIN';
    const regAgentEmail = dto.registeredByEmail || 'admin@codesseven.com';

    const isCombined = dto.businessType === 'COMBINED' || dto.isCombined === true;
    let bType: BusinessType = BusinessType.RETAIL_PHARMACY;
    if (dto.businessType && BusinessType[dto.businessType as keyof typeof BusinessType]) {
      bType = dto.businessType as BusinessType;
    } else if (isCombined) {
      bType = BusinessType.RETAIL_PHARMACY;
    }

    const prefix = isCombined
      ? 'CMB'
      : bType === BusinessType.RETAIL_PHARMACY
      ? 'RET'
      : bType === BusinessType.WHOLESALE_DISTRIBUTOR
      ? 'DIS'
      : bType === BusinessType.HOSPITAL_PHARMACY
      ? 'HSP'
      : 'STK';
    const randCode = Math.floor(1000 + Math.random() * 9000);
    const tenantCode = `TNT-${prefix}-${randCode}`;
    const rawPassword = dto.password || 'Pharma@2026';
    const passwordHash = await bcrypt.hash(rawPassword, 10);

    // 1. Create Tenant
    const tenant = await this.prisma.tenant.create({
      data: {
        tenantCode,
        businessName: dto.businessName,
        brandName: dto.businessName,
        tradeName: dto.businessName,
        businessType: bType,
        subscriptionPlanType: isCombined ? 'COMBINED' : (bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'DISTRIBUTOR_ONLY' : 'RETAIL_ONLY'),
        primaryEmail: cleanEmail,
        primaryPhone: dto.phone || '+91 98200 00000',
        ownerName: dto.ownerName,
        ownerUserCode: `REG_BY:${regAgentName}`,
        gstin: dto.gstin || null,
        status: 'ACTIVE',
        branches: {
          create: {
            branchCode: 'BR-001',
            name: `${dto.businessName} Flagship Unit`,
            addressLine1: dto.address || 'Commercial Center',
            city: dto.city || 'Pune',
            state: dto.state || 'Maharashtra',
            pincode: dto.pincode || '411001',
            phone: dto.phone || '+91 98200 00000',
            isMainBranch: true
          }
        },
        users: {
          create: {
            email: cleanEmail,
            passwordHash,
            name: dto.ownerName,
            roleName: 'Owner',
            isActive: true,
            userCode: `USR-${randCode}`
          }
        }
      },
      include: { branches: true, users: true }
    });

    // 2. Create Sector Profile(s)
    if (isCombined) {
      // Create both Retail Pharmacy and Wholesale Distributor entities
      await this.prisma.pharmacy.create({
        data: {
          tenantId: tenant.id,
          businessId: `PS-RET-${randCode}`,
          drugLicence20B: dto.drugLicence20B || 'MH-MZ4-20B-ACTIVE',
          drugLicence21B: dto.drugLicence21B || 'MH-MZ4-21B-ACTIVE',
          pharmacistInCharge: dto.ownerName,
          upiId: `${tenantCode.toLowerCase()}@okhdfcbank`,
          thermalHeader: `${dto.businessName} Retail | 100% Genuine Pharmacy`,
          thermalFooter: 'Thank you for your visit. Get well soon!'
        }
      });
      await this.prisma.distributor.create({
        data: {
          tenantId: tenant.id,
          businessId: `PS-DIS-${randCode}`,
          wholesaleDlNo20B: dto.drugLicence20B || 'MH-MZ4-20B-WHOLESALE',
          wholesaleDlNo21B: dto.drugLicence21B || 'MH-MZ4-21B-WHOLESALE',
          warehouseAddress: `${dto.address || 'Pharma Depot Hub'}, ${dto.city || 'Pune'}`
        }
      });
    } else if (bType === BusinessType.RETAIL_PHARMACY || bType === BusinessType.HOSPITAL_PHARMACY) {
      const isHospital = bType === BusinessType.HOSPITAL_PHARMACY;
      await this.prisma.pharmacy.create({
        data: {
          tenantId: tenant.id,
          businessId: isHospital ? `PS-HSP-${randCode}` : `PS-RET-${randCode}`,
          drugLicence20B: dto.drugLicence20B || 'MH-MZ4-20B-ACTIVE',
          drugLicence21B: dto.drugLicence21B || 'MH-MZ4-21B-ACTIVE',
          pharmacistInCharge: dto.ownerName,
          upiId: `${tenantCode.toLowerCase()}@okhdfcbank`,
          thermalHeader: `${dto.businessName} | ${isHospital ? 'Hospital Dispensary' : '100% Genuine Pharmacy'}`,
          thermalFooter: 'Thank you for your visit. Get well soon!'
        }
      });
    } else if (bType === BusinessType.WHOLESALE_DISTRIBUTOR || bType === BusinessType.SUPER_STOCKIST) {
      const isStockist = bType === BusinessType.SUPER_STOCKIST;
      await this.prisma.distributor.create({
        data: {
          tenantId: tenant.id,
          businessId: isStockist ? `PS-STK-${randCode}` : `PS-DIS-${randCode}`,
          wholesaleDlNo20B: dto.drugLicence20B || 'MH-MZ4-20B-WHOLESALE',
          wholesaleDlNo21B: dto.drugLicence21B || 'MH-MZ4-21B-WHOLESALE',
          warehouseAddress: `${dto.address || 'Pharma Depot Hub'}, ${dto.city || 'Pune'}`
        }
      });
    }

    // 3. Find Plan
    const isUuid = dto.planId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.planId);
    let plan = isUuid
      ? await this.prisma.subscriptionPlan.findUnique({ where: { id: dto.planId } })
      : await this.prisma.subscriptionPlan.findFirst({
          where: {
            OR: [
              { planCode: dto.planId },
              { planCode: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'DISTRIBUTOR_YEARLY' : 'RETAIL_YEARLY' }
            ]
          }
        });

    if (!plan) {
      plan = (await this.prisma.subscriptionPlan.findFirst()) ||
        (await this.prisma.subscriptionPlan.create({
          data: {
            planCode: 'RETAIL_YEARLY',
            planName: 'Retail Chemist Enterprise (Annual)',
            durationDays: 365,
            priceInr: 9999,
            mrpInr: 12999,
            maxDevices: 3,
            maxBranches: 1
          }
        }));
    }

    // 4. Trial / Duration Days (Default: 7 days)
    const durationDays = Number(dto.trialDays) > 0 ? Number(dto.trialDays) : 7;
    const now = new Date();
    const expiry = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);

    const rawKey = `PH7-${bType.slice(0, 4)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const signature = signLicenseKeySignature(rawKey);

    const license = await this.prisma.license.create({
      data: {
        licenseId: `LIC-${Date.now().toString().slice(-6)}`,
        licenseKey: rawKey,
        keySignature: signature,
        tenantId: tenant.id,
        planId: plan.id,
        businessType: bType,
        status: 'ACTIVE',
        activationDate: now,
        expiryDate: expiry,
        graceEndDate: grace,
        maxBranches: plan.maxBranches || 1,
        maxDevices: plan.maxDevices || 2,
        maxUsers: plan.maxUsers || 5,
        issuedBy: regAgentRole
      },
      include: { plan: true }
    });

    // 5. Subscription Record
    await this.prisma.subscription.create({
      data: {
        tenantId: tenant.id,
        planId: plan.id,
        status: durationDays <= 14 ? 'TRIAL' : 'ACTIVE',
        startDate: now,
        endDate: expiry,
        planCategory: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'WHOLESALE_ONLY' : 'RETAIL_ONLY',
        activeWorkspace: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'WHOLESALE' : 'RETAIL'
      }
    });

    // 6. Generate SaaS Subscription Tax Invoice / Provisioning Bill
    const isFreeTrial = durationDays <= 14;
    const planPrice = Number(plan.priceInr || 9999);
    const basePrice = isFreeTrial ? 0 : planPrice;
    const taxAmount = isFreeTrial ? 0 : Math.round(basePrice * 0.18);
    const totalAmount = isFreeTrial ? 0 : (basePrice + taxAmount);
    const invoiceNo = `PH7-INV-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const invoiceNotes = JSON.stringify({
      invoiceNumber: invoiceNo,
      registeredBy: regAgentName,
      registeredByRole: regAgentRole,
      registeredByEmail: regAgentEmail,
      onboardingChannel: 'Codesseven SaaS Central Management Desk',
      planName: plan.planName,
      durationDays,
      basePrice,
      taxPercent: 18,
      taxAmount,
      totalAmount,
      sacCode: '998314',
      licenseKey: rawKey,
      issuedAt: now.toISOString()
    });

    const paymentRecord = await this.prisma.payment.create({
      data: {
        paymentReference: invoiceNo,
        tenantId: tenant.id,
        planId: plan.id,
        amount: totalAmount,
        currency: 'INR',
        paymentMode: isFreeTrial ? 'FREE_TRIAL_PROVISION' : 'SaaS_COMMERCIAL_BILLING',
        paymentStatus: 'SUCCESS',
        approvalNotes: invoiceNotes
      }
    });

    // 7. Audit Log with Attribution
    const rootAdmin = await this.prisma.superAdmin.findFirst();
    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        action: 'SUPER_ADMIN_CLIENT_REGISTERED',
        actorType: regAgentRole.includes('SUPER') ? 'ROOT_SUPER_ADMIN' : 'SUB_ADMIN',
        actorEmail: regAgentEmail || rootAdmin?.email || 'admin@codesseven.com',
        module: 'TENANT_ONBOARDING',
        details: {
          clientName: dto.businessName,
          plan: plan.planName,
          durationDays,
          licenseKey: rawKey,
          expiryDate: expiry.toISOString(),
          registeredBy: regAgentName,
          registeredByRole: regAgentRole,
          invoiceNumber: invoiceNo,
          amount: totalAmount
        }
      }
    });

    const saasInvoiceData = {
      id: paymentRecord.id,
      invoiceNumber: invoiceNo,
      invoiceDate: now.toISOString(),
      planName: plan.planName,
      planCode: plan.planCode,
      amount: totalAmount,
      baseAmount: basePrice,
      taxAmount,
      totalAmount,
      paymentMode: isFreeTrial ? 'FREE_TRIAL_PROVISION' : 'SaaS_COMMERCIAL_BILLING',
      paymentStatus: 'SUCCESS',
      sacCode: '998314',
      currency: 'INR',
      licenseKey: rawKey,
      durationDays,
      registeredBy: regAgentName,
      registeredByRole: regAgentRole,
      registeredByEmail: regAgentEmail,
      issuedAt: now.toISOString()
    };

    return {
      success: true,
      message: `Client "${dto.businessName}" onboarded successfully with ${durationDays}-Day ${durationDays <= 14 ? 'Trial' : 'Full'} License! Official SaaS Invoice #${invoiceNo} generated.`,
      tenant: {
        id: tenant.id,
        tenantCode: tenant.tenantCode,
        businessName: tenant.businessName,
        businessType: tenant.businessType,
        primaryEmail: tenant.primaryEmail,
        primaryPhone: tenant.primaryPhone,
        ownerName: tenant.ownerName,
        city: dto.city || 'Pune',
        state: dto.state || 'Maharashtra'
      },
      registeredBy: {
        name: regAgentName,
        role: regAgentRole,
        email: regAgentEmail
      },
      saasInvoice: saasInvoiceData,
      license: {
        licenseKey: license.licenseKey,
        licenseId: license.licenseId,
        planName: plan.planName,
        status: license.status,
        durationDays,
        daysLeft: durationDays,
        expiryDate: expiry.toISOString()
      },
      credentials: {
        email: cleanEmail,
        temporaryPassword: rawPassword,
        loginUrl: 'http://localhost:3000/#/login'
      }
    };
  }

  // Software Usage & Activity Leaderboard (ranks clients who use the software the most)
  async getUsageLeaderboard() {
    const tenants = await this.prisma.tenant.findMany({
      include: {
        _count: {
          select: {
            invoices: true,
            devices: true,
            users: true,
            medicines: true
          }
        },
        invoices: {
          select: {
            grandTotal: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: 50
        },
        licenses: {
          include: { plan: true },
          take: 1,
          orderBy: { createdAt: 'desc' }
        },
        pharmacyProfile: true,
        distributorProfile: true
      }
    });

    const clientsWithUsage = tenants.map(t => {
      const totalInvoices = t._count?.invoices || 0;
      const totalSales = (t.invoices || []).reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0);
      const devicesCount = t._count?.devices || 0;
      const catalogCount = t._count?.medicines || 0;
      const usersCount = t._count?.users || 0;
      const latestInvoice = t.invoices?.[0];
      const lastActiveAt = latestInvoice ? latestInvoice.createdAt : t.updatedAt;

      // Activity Score formula
      const activityScore = (totalInvoices * 25) + Math.round(totalSales / 100) + (devicesCount * 40) + (catalogCount * 2) + (usersCount * 10);

      let usageTier = '🟢 Regular Active';
      let tierColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
      if (activityScore >= 200 || totalInvoices >= 20) {
        usageTier = '🔥 Power User (High Volume)';
        tierColor = 'text-rose-700 bg-rose-50 border-rose-200';
      } else if (activityScore >= 50 || totalInvoices >= 5) {
        usageTier = '⚡ Daily Active Pharmacist';
        tierColor = 'text-amber-700 bg-amber-50 border-amber-200';
      } else if (totalInvoices === 0 && devicesCount === 0) {
        usageTier = '💤 New / Onboarding';
        tierColor = 'text-slate-600 bg-slate-50 border-slate-200';
      }

      const activeLicense = t.licenses?.[0];
      const daysLeft = activeLicense ? Math.ceil((new Date(activeLicense.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24)) : 0;

      return {
        tenantId: t.id,
        tenantCode: t.tenantCode,
        businessName: t.businessName,
        businessType: t.businessType,
        ownerName: t.ownerName,
        primaryEmail: t.primaryEmail,
        primaryPhone: t.primaryPhone,
        planName: activeLicense?.plan?.planName || 'Standard Plan',
        daysLeft,
        licenseKey: activeLicense?.licenseKey || 'N/A',
        totalInvoices,
        totalSales: Math.round(totalSales),
        devicesCount,
        catalogCount,
        usersCount,
        lastActiveAt,
        activityScore,
        usageTier,
        tierColor
      };
    });

    // Sort descending by activityScore, then totalInvoices
    clientsWithUsage.sort((a, b) => b.activityScore - a.activityScore || b.totalInvoices - a.totalInvoices);

    // Assign ranking
    return clientsWithUsage.map((c, index) => ({
      rank: index + 1,
      isTopLeader: index < 3,
      ...c
    }));
  }

  // 1-Click Support Login / Impersonation for Super Admin
  async impersonateTenant(tenantId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId);
    const tenant = await this.prisma.tenant.findFirst({
      where: isUuid ? { id: tenantId } : { tenantCode: tenantId },
      include: {
        users: { where: { isActive: true } },
        branches: true,
        pharmacyProfile: true,
        distributorProfile: true
      }
    });

    if (!tenant) throw new NotFoundException('Client tenant not found');

    const ownerUser = tenant.users.find(u => u.roleName === 'Owner') || tenant.users[0];
    if (!ownerUser) throw new NotFoundException('No active user found for this tenant');

    const token = jwt.sign(
      {
        id: ownerUser.id,
        email: ownerUser.email,
        name: ownerUser.name,
        role: ownerUser.roleName || 'Owner',
        tenantId: tenant.tenantCode,
        tenantDbId: tenant.id,
        businessType: tenant.businessType,
        isImpersonatedByAdmin: true
      },
      getJwtSecret(),
      { expiresIn: '4h' }
    );

    return {
      success: true,
      token,
      tenantId: tenant.tenantCode,
      businessName: tenant.businessName,
      businessType: tenant.businessType,
      user: {
        id: ownerUser.id,
        name: ownerUser.name,
        email: ownerUser.email,
        role: ownerUser.roleName
      }
    };
  }

  async updateTenantStatus(id: string, status: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const tenant = isUuid
      ? await this.prisma.tenant.findUnique({ where: { id } })
      : await this.prisma.tenant.findFirst({ where: { tenantCode: id } });

    if (!tenant) throw new NotFoundException('Tenant not found');

    const validStatus = status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE';
    const updated = await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        status: validStatus,
        ...(validStatus === 'ACTIVE' ? { suspensionReason: null } : {})
      }
    });

    // Update tenant's licenses & restore expired dates if Super Admin explicitly activates the account
    if (validStatus === 'ACTIVE') {
      const latestLic = await this.prisma.license.findFirst({
        where: { tenantId: tenant.id },
        orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }]
      });
      await this.prisma.license.updateMany({
        where: { tenantId: tenant.id, status: { in: ['SUSPENDED', 'EXPIRED'] } },
        data: { status: 'ACTIVE' }
      });
      if (latestLic && new Date(latestLic.expiryDate).getTime() <= Date.now()) {
        const renewedExpiry = new Date(Date.now() + 30 * 86400000);
        await this.prisma.license.update({
          where: { id: latestLic.id },
          data: { status: 'ACTIVE', expiryDate: renewedExpiry, graceEndDate: renewedExpiry }
        });
      }
      await this.prisma.device.updateMany({
        where: { tenantId: tenant.id, status: { in: ['BLOCKED', 'KILL_SWITCH'] } },
        data: { status: 'AUTHORIZED' }
      });
    } else {
      await this.prisma.license.updateMany({
        where: { tenantId: tenant.id },
        data: { status: validStatus }
      });
    }

    await this.syncTenantSubscriptionRealtime(tenant.id);

    return { success: true, status: updated.status, tenant: updated };
  }

  async resetTenantPassword(id: string, newPassword?: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const tenant = isUuid
      ? await this.prisma.tenant.findUnique({ where: { id }, include: { users: true } })
      : await this.prisma.tenant.findFirst({ where: { tenantCode: id }, include: { users: true } });

    if (!tenant) throw new NotFoundException('Tenant not found');

    const tempPassword = newPassword || 'Pharma@2026';
    const hash = await bcrypt.hash(tempPassword, 10);

    const upd = await this.prisma.user.updateMany({
      where: { tenantId: tenant.id, roleName: 'Owner' },
      data: { passwordHash: hash }
    });
    if (upd.count === 0 && tenant.users[0]) {
      await this.prisma.user.update({
        where: { id: tenant.users[0].id },
        data: { passwordHash: hash }
      });
    }

    return {
      success: true,
      message: `Password reset successfully for ${tenant.businessName}`,
      temporaryPassword: tempPassword,
      email: tenant.primaryEmail
    };
  }

  async regenerateLicenseKey(licenseId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(licenseId);
    const lic = isUuid
      ? await this.prisma.license.findUnique({ where: { id: licenseId } })
      : await this.prisma.license.findFirst({ where: { licenseId } });

    if (!lic) throw new NotFoundException('License not found');

    const rawKey = `PH7-${lic.businessType.slice(0, 4)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const signature = signLicenseKeySignature(rawKey);

    const updated = await this.prisma.license.update({
      where: { id: lic.id },
      data: {
        licenseKey: rawKey,
        keySignature: signature,
        status: 'ACTIVE'
      }
    });

    return { success: true, licenseKey: updated.licenseKey, license: updated };
  }

  async activateLicense(dto: { licenseKey: string; tenantId?: string; deviceFingerprint?: string }) {
    const license = await this.prisma.license.findUnique({
      where: { licenseKey: dto.licenseKey },
      include: { tenant: true, plan: true }
    });
    if (!license) throw new NotFoundException('License key not found');

    const updated = await this.prisma.license.update({
      where: { id: license.id },
      data: {
        status: 'ACTIVE',
        activationDate: new Date()
      }
    });

    await this.prisma.tenant.update({
      where: { id: license.tenantId },
      data: { status: TenantStatus.ACTIVE }
    });
    await this.syncTenantSubscriptionRealtime(license.tenantId);

    if (dto.deviceFingerprint) {
      await this.prisma.device.upsert({
        where: {
          tenantId_deviceFingerprint: {
            tenantId: license.tenantId,
            deviceFingerprint: dto.deviceFingerprint
          }
        },
        update: { lastActiveAt: new Date(), status: 'AUTHORIZED' },
        create: {
          tenantId: license.tenantId,
          deviceFingerprint: dto.deviceFingerprint,
          deviceName: 'Primary Terminal',
          status: 'AUTHORIZED'
        }
      });
    }

    return {
      success: true,
      message: 'License activated successfully',
      license: updated
    };
  }

  async getPlans() {
    const [plans, licenses, payments] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({
        orderBy: { priceInr: 'asc' }
      }),
      this.prisma.license.findMany({
        select: { planId: true, status: true }
      }),
      this.prisma.payment.findMany({
        select: { planId: true, paymentStatus: true, amount: true }
      })
    ]);

    const licMap = new Map<string, { active: number; total: number }>();
    for (const l of licenses) {
      if (!l.planId) continue;
      const cur = licMap.get(l.planId) || { active: 0, total: 0 };
      cur.total += 1;
      if (l.status === 'ACTIVE') cur.active += 1;
      licMap.set(l.planId, cur);
    }

    const revMap = new Map<string, number>();
    for (const p of payments) {
      if (!p.planId) continue;
      if (p.paymentStatus === 'SUCCESS' || p.paymentStatus === 'APPROVED') {
        revMap.set(p.planId, (revMap.get(p.planId) || 0) + Number(p.amount || 0));
      }
    }

    return plans.map((plan) => {
      const licStats = licMap.get(plan.id) || { active: 0, total: 0 };
      return {
        ...plan,
        activeLicensesCount: licStats.active,
        totalLicensesCount: licStats.total,
        collectedRevenueInr: Math.round(revMap.get(plan.id) || 0)
      };
    });
  }

  async getDevices() {
    return this.prisma.device.findMany({
      include: { tenant: true },
      orderBy: { lastActiveAt: 'desc' }
    });
  }

  async getPayments() {
    return this.prisma.payment.findMany({
      include: { tenant: true, plan: true, approvedBy: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async approvePayment(id: string, notes?: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Payment record not found');

    const rootAdmin = await this.prisma.superAdmin.findFirst();

    const updated = await this.prisma.payment.update({
      where: { id },
      data: {
        paymentStatus: 'SUCCESS',
        verifiedAt: new Date(),
        approvalNotes: notes || 'Verified by Admin Authority',
        approvedById: rootAdmin?.id
      }
    });

    const activeLic = await this.prisma.license.findFirst({
      where: { tenantId: payment.tenantId },
      orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }]
    });
    if (activeLic) {
      await this.prisma.license.update({
        where: { id: activeLic.id },
        data: { status: 'ACTIVE' }
      });
    }
    await this.prisma.tenant.update({
      where: { id: payment.tenantId },
      data: { status: TenantStatus.ACTIVE }
    });
    await this.syncTenantSubscriptionRealtime(payment.tenantId);

    return updated;
  }

  private static readonly ALLOWED_SUBADMIN_ROLES = new Set([
    'CUSTOMER_SUPPORT',
    'LICENSE_OFFICER',
    'FINANCE_OFFICER',
    'TECH_OPS',
    'CUSTOM'
  ]);

  private static readonly ALLOWED_SUBADMIN_SCOPES = new Set([
    'SUPPORT_TICKETS_VIEW',
    'SUPPORT_TICKETS_RESOLVE',
    'PAYMENTS_VIEW',
    'PAYMENTS_APPROVE',
    'DEVICES_VIEW',
    'DEVICES_REVOKE',
    'LICENSES_VIEW',
    'LICENSES_EXTEND',
    'LICENSES_GENERATE',
    'BROADCAST_VIEW',
    'TENANTS_VIEW',
    'SUBSCRIPTIONS_VIEW',
    'SYSTEM_HEALTH_VIEW',
    'AUDIT_VIEW'
  ]);

  private normalizeSubAdminRole(raw?: string): 'CUSTOMER_SUPPORT' | 'LICENSE_OFFICER' | 'FINANCE_OFFICER' | 'TECH_OPS' | 'CUSTOM' {
    const val = String(raw || '').trim().toUpperCase();
    if (val === 'ROOT' || val === 'SUPER_ADMIN' || val === 'ROOT_SUPER_ADMIN') {
      throw new BadRequestException('Privilege escalation blocked: Sub-Admins cannot hold ROOT role.');
    }
    if (val === 'LICENSE_ASSISTANT' || val === 'LICENSING_OFFICER') return 'LICENSE_OFFICER';
    if (val === 'COMPLIANCE_AUDITOR') return 'CUSTOM';
    if (SuperAdminService.ALLOWED_SUBADMIN_ROLES.has(val)) {
      return val as any;
    }
    return 'CUSTOMER_SUPPORT';
  }

  private sanitizeSubAdminScopes(raw: unknown): string[] {
    const list = Array.isArray(raw)
      ? raw
      : typeof raw === 'string'
      ? raw.split(/[\s,]+/)
      : [];
    const normalized = new Set<string>();
    for (const entry of list) {
      const s = String(entry || '').trim().toUpperCase();
      if (!s || s === 'ALL' || s === 'ROOT' || s === 'SUPER_ADMIN') continue;
      const mapped =
        s === 'HARDWARE_VIEW'
          ? 'DEVICES_VIEW'
          : s === 'HARDWARE_REVOKE'
          ? 'DEVICES_REVOKE'
          : s === 'LICENSES_MANAGE'
          ? 'LICENSES_EXTEND'
          : s;
      if (SuperAdminService.ALLOWED_SUBADMIN_SCOPES.has(mapped)) {
        normalized.add(mapped);
      }
    }
    if (normalized.size === 0) {
      normalized.add('SUPPORT_TICKETS_VIEW');
    }
    return Array.from(normalized);
  }

  private async recordSubAdminAudit(
    action: string,
    details: Record<string, any>,
    superAdmin?: { id?: string; email?: string } | null
  ) {
    await this.prisma.auditLog.create({
      data: {
        actorType: 'ROOT_SUPER_ADMIN',
        actorEmail: superAdmin?.email || 'admin@codesseven.com',
        ...(superAdmin?.id ? { superAdminId: superAdmin.id } : {}),
        action,
        module: 'SUB_ADMIN_GOVERNANCE',
        details
      }
    }).catch(() => {});
  }

  private serializeSubAdmin(sa: any, assignedTicketsCount = 0) {
    const { passwordHash: _passwordHash, ...safe } = sa || {};
    const scopes = Array.isArray(sa?.permissionScopes)
      ? sa.permissionScopes.map(String)
      : [];
    return {
      ...safe,
      adminLevel: 'SUB_ADMIN',
      subAdminRole: sa.role || 'CUSTOMER_SUPPORT',
      role: sa.role || 'CUSTOMER_SUPPORT',
      permissionScopes: scopes,
      assignedTicketsCount
    };
  }

  async getSubAdmins() {
    const [subAdmins, assignedTickets] = await Promise.all([
      this.prisma.subAdmin.findMany({
        orderBy: { createdAt: 'desc' }
      }),
      this.prisma.supportTicket.findMany({
        where: { assignedAdminId: { not: null } },
        select: { assignedAdminId: true }
      })
    ]);

    const ticketCounts = new Map<string, number>();
    for (const t of assignedTickets) {
      if (!t.assignedAdminId) continue;
      ticketCounts.set(t.assignedAdminId, (ticketCounts.get(t.assignedAdminId) || 0) + 1);
    }

    return subAdmins.map((sa) => this.serializeSubAdmin(sa, ticketCounts.get(sa.id) || 0));
  }

  async getSupportTickets() {
    return this.prisma.supportTicket.findMany({
      include: { tenant: true, assignedAdmin: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async replySupportTicket(id: string, reply: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket not found');

    const msgs: any[] = Array.isArray(ticket.messages) ? (ticket.messages as any[]) : [];
    msgs.push({
      sender: 'CODESSEVEN Support',
      text: reply,
      timestamp: new Date().toISOString()
    });

    return this.prisma.supportTicket.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
        messages: msgs
      }
    });
  }

  async extendLicense(id: string, additionalDays: number, reason?: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    let license = isUuid
      ? await this.prisma.license.findUnique({ where: { id } })
      : await this.prisma.license.findFirst({ where: { licenseId: id } });

    // Also resolve cleanly when caller passes a tenant UUID or tenantCode (e.g. client with no active license yet)
    if (!license) {
      const tenant = await this.prisma.tenant.findFirst({
        where: isUuid ? { OR: [{ id }, { tenantCode: id }] } : { tenantCode: id },
        include: { licenses: { orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }], take: 1 } }
      });
      if (!tenant) throw new NotFoundException('License or client tenant not found');
      if (tenant.licenses[0]) {
        license = tenant.licenses[0];
      } else {
        const plan =
          (await this.prisma.subscriptionPlan.findFirst({ where: { targetBusinessType: tenant.businessType } })) ||
          (await this.prisma.subscriptionPlan.findFirst());
        if (!plan) throw new NotFoundException('No subscription plan available to issue license');
        const days = Math.max(1, Number(additionalDays) || 30);
        const now = new Date();
        const expiry = new Date(now.getTime() + days * 86400000);
        const rawKey = `PH7-${tenant.businessType.slice(0, 4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const created = await this.prisma.license.create({
          data: {
            licenseId: `LIC-${Date.now().toString().slice(-6)}`,
            licenseKey: rawKey,
            keySignature: signLicenseKeySignature(rawKey),
            tenantId: tenant.id,
            planId: plan.id,
            businessType: tenant.businessType,
            status: 'ACTIVE',
            activationDate: now,
            expiryDate: expiry,
            graceEndDate: expiry,
            gracePeriodDays: 0,
            maxBranches: plan.maxBranches || 1,
            maxDevices: plan.maxDevices || 2,
            maxUsers: plan.maxUsers || 5
          }
        });
        await this.prisma.tenant.update({
          where: { id: tenant.id },
          data: { status: TenantStatus.ACTIVE }
        });
        await this.syncTenantSubscriptionRealtime(tenant.id);
        return {
          success: true,
          message: `New active license provisioned & extended by ${days} days (Expiry: ${expiry.toISOString().slice(0, 10)})`,
          license: created
        };
      }
    }

    const days = Math.max(1, Number(additionalDays) || 30);
    const curExpiry = new Date(license.expiryDate);
    const baseDate = curExpiry.getTime() > Date.now() ? curExpiry : new Date();
    const newExpiry = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
    const newGrace = newExpiry;

    const updated = await this.prisma.license.update({
      where: { id: license.id },
      data: {
        expiryDate: newExpiry,
        graceEndDate: newGrace,
        gracePeriodDays: 0,
        status: 'ACTIVE'
      }
    });

    await this.prisma.tenant.update({
      where: { id: license.tenantId },
      data: { status: TenantStatus.ACTIVE }
    });
    await this.prisma.auditLog.create({
      data: {
        tenantId: license.tenantId,
        actorEmail: 'admin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'LICENSE_EXTENDED',
        module: 'LICENSING',
        details: {
          licenseKey: license.licenseKey,
          additionalDays: days,
          newExpiry: newExpiry.toISOString(),
          reason: reason || 'Extended by Super Admin'
        }
      }
    }).catch(() => {});
    await this.syncTenantSubscriptionRealtime(license.tenantId);

    return {
      success: true,
      message: `License extended by ${days} days (New expiry: ${newExpiry.toISOString().slice(0, 10)})`,
      license: updated
    };
  }

  async createPlan(dto: any) {
    const code = String(dto.planCode || `CUSTOM_${Date.now().toString().slice(-4)}`)
      .trim()
      .toUpperCase();
    const targetSector = dto.targetBusinessType || 'RETAIL_PHARMACY';
    const planCat =
      dto.planCategory ||
      (targetSector === 'WHOLESALE_DISTRIBUTOR' || targetSector === 'SUPER_STOCKIST'
        ? 'DISTRIBUTOR_ONLY'
        : 'RETAIL_ONLY');
    const parsedPrice = Math.max(0, Number(dto.priceInr) || 0);
    const parsedMrp = Number(dto.mrpInr) > 0 ? Number(dto.mrpInr) : Math.round(parsedPrice * 1.25);
    const featuresList = Array.isArray(dto.features)
      ? dto.features
      : typeof dto.features === 'string' && dto.features.trim()
      ? dto.features
          .split(/\r?\n|,/)
          .map((f: string) => f.trim())
          .filter(Boolean)
      : [
          'Cloud POS Billing & Schedule H/H1 Register',
          'Advanced Accounts & GST (GSTR-1 / 3B)',
          '24-Hour Encrypted Desktop Emergency POS'
        ];
    const allowedWorkspaces = Array.isArray(dto.allowedWorkspaces)
      ? dto.allowedWorkspaces
      : planCat === 'COMBINED'
      ? ['RETAIL', 'WHOLESALE', 'ACCOUNTS']
      : targetSector === 'WHOLESALE_DISTRIBUTOR'
      ? ['WHOLESALE', 'ACCOUNTS']
      : targetSector === 'HOSPITAL_PHARMACY'
      ? ['HOSPITAL', 'RETAIL', 'ACCOUNTS']
      : ['RETAIL', 'ACCOUNTS'];

    const plan = await this.prisma.subscriptionPlan.upsert({
      where: { planCode: code },
      update: {
        planName: String(dto.planName || code).trim(),
        targetBusinessType: targetSector,
        planCategory: planCat,
        durationDays: Math.max(1, Number(dto.durationDays) || 30),
        priceInr: parsedPrice,
        mrpInr: parsedMrp,
        maxDevices: Math.max(1, Number(dto.maxDevices) || 2),
        maxBranches: Math.max(1, Number(dto.maxBranches) || 1),
        maxUsers: Math.max(1, Number(dto.maxUsers) || 5),
        supportLevel: dto.supportLevel || 'Priority Phone & Chat',
        trialEligible: dto.trialEligible !== undefined ? Boolean(dto.trialEligible) : true,
        isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
        features: featuresList,
        allowedModules: Array.isArray(dto.allowedModules) ? dto.allowedModules : ['ALL'],
        allowedWorkspaces
      },
      create: {
        planCode: code,
        planName: String(dto.planName || code).trim(),
        targetBusinessType: targetSector,
        planCategory: planCat,
        durationDays: Math.max(1, Number(dto.durationDays) || 30),
        priceInr: parsedPrice,
        mrpInr: parsedMrp,
        maxDevices: Math.max(1, Number(dto.maxDevices) || 2),
        maxBranches: Math.max(1, Number(dto.maxBranches) || 1),
        maxUsers: Math.max(1, Number(dto.maxUsers) || 5),
        supportLevel: dto.supportLevel || 'Priority Phone & Chat',
        trialEligible: dto.trialEligible !== undefined ? Boolean(dto.trialEligible) : true,
        isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
        features: featuresList,
        allowedModules: Array.isArray(dto.allowedModules) ? dto.allowedModules : ['ALL'],
        allowedWorkspaces
      }
    });
    return { success: true, message: `Subscription plan "${plan.planName}" saved successfully.`, plan };
  }

  async createSubAdmin(dto: any) {
    const email = String(dto.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Valid official email address is required.');
    }

    const duplicate = await this.prisma.subAdmin.findUnique({ where: { email } });
    if (duplicate) {
      throw new BadRequestException(`An officer account with "${email}" already exists.`);
    }

    const rawPassword = String(dto.password || 'Support@Codesseven2026').trim();
    if (rawPassword.length < 6) {
      throw new BadRequestException('Sub-Admin password must be at least 6 characters.');
    }

    const root = await this.prisma.superAdmin.findFirst();
    const hash = await bcrypt.hash(rawPassword, 10);
    const roleVal = this.normalizeSubAdminRole(dto.role || dto.subAdminRole);
    const safeScopes = this.sanitizeSubAdminScopes(dto.permissionScopes);

    const sub = await this.prisma.subAdmin.create({
      data: {
        email,
        passwordHash: hash,
        fullName: String(dto.fullName || 'Sub Admin Officer').trim(),
        phone: dto.phone ? String(dto.phone).trim() : null,
        role: roleVal,
        permissionScopes: safeScopes,
        twoFactorEnabled: dto.twoFactorEnabled !== undefined ? Boolean(dto.twoFactorEnabled) : true,
        isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
        createdById: root?.id
      }
    });

    await this.recordSubAdminAudit(
      'CREATE_SUB_ADMIN',
      { subAdminId: sub.id, email: sub.email, role: roleVal, scopeCount: safeScopes.length },
      root
    );

    return {
      success: true,
      message: `Sub-Admin "${sub.fullName}" provisioned safely with ${roleVal} authority.`,
      subAdmin: this.serializeSubAdmin(sub, 0)
    };
  }

  async deleteSubAdmin(id: string) {
    const existing = await this.prisma.subAdmin.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Sub-Admin account not found');
    await this.prisma.supportTicket.updateMany({
      where: { assignedAdminId: id },
      data: { assignedAdminId: null }
    });
    await this.prisma.subAdmin.delete({ where: { id } });
    await this.recordSubAdminAudit('DELETE_SUB_ADMIN', { subAdminId: id, email: existing.email });
    return { success: true, message: `Sub-Admin "${existing.fullName}" revoked permanently.` };
  }

  async toggleSubAdminStatus(id: string) {
    const sub = await this.prisma.subAdmin.findUnique({ where: { id } });
    if (!sub) throw new NotFoundException('Sub-Admin not found');
    const updated = await this.prisma.subAdmin.update({
      where: { id },
      data: { isActive: !sub.isActive }
    });
    await this.recordSubAdminAudit(updated.isActive ? 'ENABLE_SUB_ADMIN' : 'DISABLE_SUB_ADMIN', {
      subAdminId: id,
      email: updated.email,
      isActive: updated.isActive
    });
    return { success: true, subAdmin: this.serializeSubAdmin(updated, 0) };
  }

  async getAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { tenant: true },
      orderBy: { createdAt: 'desc' },
      take: 100
    });
  }

  async getBroadcasts() {
    return this.prisma.notification.findMany({
      where: { type: 'BROADCAST' },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
  }

  async createBroadcast(dto: { title: string; message: string; priority?: string }) {
    const root = await this.prisma.superAdmin.findFirst();
    const notif = await this.prisma.notification.create({
      data: {
        title: dto.title,
        message: dto.message,
        type: 'BROADCAST',
        superAdminId: root?.id
      }
    });
    return { success: true, broadcast: notif };
  }

  async getMasterMedicines(search?: string, category?: string) {
    const masterTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: 'TNT-MASTER-FORMULARY' },
          { businessName: { contains: 'Master Formulary' } }
        ]
      }
    });
    if (!masterTenant) return [];

    const where: any = { tenantId: masterTenant.id };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { genericName: { contains: search, mode: 'insensitive' } },
        { manufacturer: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { salt: { contains: search, mode: 'insensitive' } }
      ];
    }
    if (category && category !== 'All') {
      where.category = { contains: category, mode: 'insensitive' };
    }

    const meds = await this.prisma.medicine.findMany({
      where,
      take: 120,
      orderBy: { createdAt: 'desc' }
    });

    return meds.map(m => {
      const mrpNum = Number(m.mrp) || 100;
      return {
        id: m.id,
        name: m.name,
        genericName: m.genericName || m.name,
        brand: m.brand || m.name.split(' ')[0],
        manufacturer: m.manufacturer || 'Approved Indian Pharma Mfr',
        composition: m.composition || m.genericName || m.name,
        category: m.category || 'General Allopathic',
        salt: m.salt || m.genericName || '',
        hsnCode: m.hsnCode || '30049099',
        gstRate: Number(m.gstRate) || 12,
        mrp: mrpNum,
        standardMrp: mrpNum,
        purchasePrice: Number(m.purchasePrice) || Math.round(mrpNum * 0.75),
        sellingPrice: Number(m.sellingPrice) || mrpNum,
        prescriptionCategory: m.prescriptionCategory || 'OTC',
        dosageForm: m.unit?.includes('Syrup') ? 'Liquid / Syrup' : (m.unit || 'Tablet'),
        form: m.unit || 'Tablet',
        packaging: m.unit || 'Strip of 10',
        standardPackaging: m.unit || 'Strip of 10',
        unit: m.unit || 'Strip of 10',
        targetSector: m.barcode?.startsWith('SEC:')
          ? m.barcode.replace('SEC:', '')
          : (m.status?.startsWith('SEC:') ? m.status.replace('SEC:', '') : 'ALL'),
        createdAt: m.createdAt
      };
    });
  }

  // Create single or bulk master default products, with optional auto-propagation to target sectors
  async addMasterMedicinesBulk(dto: {
    medicines: Array<{
      name: string;
      genericName?: string;
      brand?: string;
      manufacturer?: string;
      composition?: string;
      category?: string;
      salt?: string;
      hsnCode?: string;
      gstRate?: number;
      mrp: number;
      purchasePrice?: number;
      sellingPrice?: number;
      prescriptionCategory?: string;
      unit?: string;
    }>;
    targetSectors?: string[]; // ['ALL'] or ['RETAIL_PHARMACY', 'WHOLESALE_DISTRIBUTOR', etc.]
    autoPropagate?: boolean; // default true
  }) {
    if (!dto.medicines || dto.medicines.length === 0) {
      throw new BadRequestException('At least one medicine is required.');
    }

    let masterTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: 'TNT-MASTER-FORMULARY' },
          { businessName: { contains: 'Master Formulary' } }
        ]
      }
    });

    if (!masterTenant) {
      const firstTenant = await this.prisma.tenant.findFirst();
      masterTenant = firstTenant;
    }

    if (!masterTenant) {
      throw new BadRequestException('No tenant found to attach master catalog.');
    }

    const sectors = dto.targetSectors && dto.targetSectors.length > 0 ? dto.targetSectors : ['ALL'];
    const sectorTag = sectors.includes('ALL') ? 'ALL' : sectors.join(',');

    const createdMasterMeds: any[] = [];

    for (const item of dto.medicines) {
      if (!item.name || !item.name.trim()) continue;
      const mrpVal = Number(item.mrp) || 100;
      const purchaseVal = Number(item.purchasePrice) || Math.round(mrpVal * 0.75);
      const sellingVal = Number(item.sellingPrice) || mrpVal;

      const med = await this.prisma.medicine.create({
        data: {
          tenantId: masterTenant.id,
          name: item.name.trim().slice(0, 195),
          genericName: (item.genericName || item.name.trim()).slice(0, 195),
          brand: (item.brand || item.name.trim().split(' ')[0]).slice(0, 95),
          manufacturer: (item.manufacturer || 'Approved Indian Pharma Manufacturer').slice(0, 145),
          composition: (item.composition || item.genericName || item.name.trim()).slice(0, 250),
          category: (item.category || 'General Allopathic').slice(0, 95),
          salt: (item.salt || item.genericName || item.name.trim()).slice(0, 145),
          hsnCode: (item.hsnCode || '30049099').slice(0, 18),
          gstRate: Number(item.gstRate) || 12,
          mrp: mrpVal,
          purchasePrice: purchaseVal,
          sellingPrice: sellingVal,
          prescriptionCategory: (item.prescriptionCategory || 'OTC').slice(0, 45),
          unit: (item.unit || 'Strip of 10').slice(0, 45),
          barcode: `SEC:${sectorTag.slice(0, 90)}`,
          status: 'Active'
        }
      });
      createdMasterMeds.push(med);
    }

    // Auto-propagate to client tenants in selected sector(s)
    let propagatedTenantsCount = 0;
    if (dto.autoPropagate !== false) {
      const tenantWhere: any = {};
      if (!sectors.includes('ALL')) {
        tenantWhere.businessType = { in: sectors as any };
      }

      const clientTenants = await this.prisma.tenant.findMany({
        where: tenantWhere,
        select: { id: true, businessName: true, businessType: true }
      });

      for (const t of clientTenants) {
        if (t.id === masterTenant.id) continue;
        for (const item of dto.medicines) {
          const mrpVal = Number(item.mrp) || 100;
          const purchaseVal = Number(item.purchasePrice) || Math.round(mrpVal * 0.75);
          const sellingVal = Number(item.sellingPrice) || mrpVal;

          const exists = await this.prisma.medicine.findFirst({
            where: { tenantId: t.id, name: item.name.trim() }
          });

          if (!exists) {
            const clientMed = await this.prisma.medicine.create({
              data: {
                tenantId: t.id,
                name: item.name.trim().slice(0, 195),
                genericName: (item.genericName || item.name.trim()).slice(0, 195),
                brand: (item.brand || item.name.trim().split(' ')[0]).slice(0, 95),
                manufacturer: (item.manufacturer || 'Approved Indian Pharma Manufacturer').slice(0, 145),
                composition: (item.composition || item.genericName || item.name.trim()).slice(0, 250),
                category: (item.category || 'General Allopathic').slice(0, 95),
                salt: (item.salt || item.genericName || item.name.trim()).slice(0, 145),
                hsnCode: (item.hsnCode || '30049099').slice(0, 18),
                gstRate: Number(item.gstRate) || 12,
                mrp: mrpVal,
                purchasePrice: purchaseVal,
                sellingPrice: sellingVal,
                prescriptionCategory: (item.prescriptionCategory || 'OTC').slice(0, 45),
                unit: (item.unit || 'Strip of 10').slice(0, 45),
                status: 'Active'
              }
            });

            await this.prisma.batch.create({
              data: {
                tenantId: t.id,
                medicineId: clientMed.id,
                batchNumber: `BAT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
                mfgDate: new Date(),
                expiryDate: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000),
                quantity: 100,
                purchasePrice: purchaseVal,
                mrp: mrpVal,
                status: 'Safe'
              }
            });
          }
        }
        propagatedTenantsCount++;
      }
    }

    return {
      success: true,
      message: `Successfully added ${createdMasterMeds.length} master product(s) and synced to ${propagatedTenantsCount} client stores in target sectors (${sectorTag})!`,
      addedCount: createdMasterMeds.length,
      propagatedTenantsCount,
      targetSectors: sectors
    };
  }

  // 1-Click Sync all existing master medicines to all client stores
  async syncMasterCatalogToClients(sectorFilter: string = 'ALL') {
    const masterTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: 'TNT-MASTER-FORMULARY' },
          { businessName: { contains: 'Master Formulary' } }
        ]
      }
    });
    if (!masterTenant) {
      throw new NotFoundException('Master Formulary catalog tenant not found.');
    }

    const masterMeds = await this.prisma.medicine.findMany({
      where: { tenantId: masterTenant.id },
      take: 200,
      orderBy: { name: 'asc' }
    });

    const tenantWhere: any = { id: { not: masterTenant.id } };
    if (sectorFilter && sectorFilter !== 'ALL') {
      tenantWhere.businessType = sectorFilter as any;
    }

    const clientTenants = await this.prisma.tenant.findMany({
      where: tenantWhere,
      select: { id: true, businessName: true, businessType: true }
    });

    let totalSyncedMeds = 0;
    for (const t of clientTenants) {
      for (const m of masterMeds) {
        const exists = await this.prisma.medicine.findFirst({
          where: { tenantId: t.id, name: m.name }
        });

        if (!exists) {
          const newMed = await this.prisma.medicine.create({
            data: {
              tenantId: t.id,
              name: m.name,
              genericName: m.genericName,
              brand: m.brand,
              manufacturer: m.manufacturer,
              composition: m.composition,
              category: m.category,
              salt: m.salt,
              hsnCode: m.hsnCode,
              gstRate: m.gstRate,
              mrp: m.mrp,
              purchasePrice: m.purchasePrice,
              sellingPrice: m.sellingPrice,
              prescriptionCategory: m.prescriptionCategory,
              unit: m.unit,
              status: 'Active'
            }
          });

          await this.prisma.batch.create({
            data: {
              tenantId: t.id,
              medicineId: newMed.id,
              batchNumber: `BAT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
              mfgDate: new Date(),
              expiryDate: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000),
              quantity: 100,
              purchasePrice: m.purchasePrice,
              mrp: m.mrp,
              status: 'Safe'
            }
          });
          totalSyncedMeds++;
        }
      }
    }

    return {
      success: true,
      message: `Master Formulary synchronized: ${totalSyncedMeds} products seeded across ${clientTenants.length} client store inventories!`,
      totalSyncedMeds,
      syncedTenantsCount: clientTenants.length,
      sectorFilter
    };
  }

  async deleteMasterMedicine(id: string) {
    const masterTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: 'TNT-MASTER-FORMULARY' },
          { businessName: { contains: 'Master Formulary' } }
        ]
      }
    });
    if (!masterTenant) {
      throw new NotFoundException('Master Formulary catalog tenant not found.');
    }
    const deleted = await this.prisma.medicine.deleteMany({
      where: { id, tenantId: masterTenant.id }
    });
    if (deleted.count === 0) {
      throw new NotFoundException('Master medicine not found in master catalog.');
    }
    return { success: true, message: 'Master medicine removed successfully.' };
  }

  async searchMultiBusiness(query: string) {
    const q = (query || '').trim();
    if (!q) {
      return this.prisma.tenant.findMany({
        take: 30,
        include: {
          pharmacyProfile: true,
          distributorProfile: true,
          users: { select: { id: true, name: true, email: true, userCode: true, roleName: true } },
          subscriptions: { include: { plan: true } },
          licenses: { include: { plan: true } }
        },
        orderBy: { createdAt: 'desc' }
      });
    }

    return this.prisma.tenant.findMany({
      where: {
        OR: [
          { tenantCode: { contains: q, mode: 'insensitive' } },
          { businessName: { contains: q, mode: 'insensitive' } },
          { primaryEmail: { contains: q, mode: 'insensitive' } },
          { ownerUserCode: { contains: q, mode: 'insensitive' } },
          { pharmacyProfile: { businessId: { contains: q, mode: 'insensitive' } } },
          { distributorProfile: { businessId: { contains: q, mode: 'insensitive' } } },
          {
            users: {
              some: {
                OR: [
                  { userCode: { contains: q, mode: 'insensitive' } },
                  { email: { contains: q, mode: 'insensitive' } },
                  { name: { contains: q, mode: 'insensitive' } }
                ]
              }
            }
          }
        ]
      },
      include: {
        pharmacyProfile: true,
        distributorProfile: true,
        users: { select: { id: true, name: true, email: true, userCode: true, roleName: true } },
        subscriptions: { include: { plan: true } },
        licenses: { include: { plan: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  // ============================================================================
  // ENTERPRISE MODULES EXPANSION (20 MODULES)
  // ============================================================================

  /**
   * 1. REGULATORY COMPLIANCE CENTER
   * Fetches Schedule H, H1, Narcotic registers and statutory compliance metrics.
   */
  async getComplianceRegisters() {
    const registers = await this.prisma.scheduleHRegister.findMany({
      take: 200,
      include: {
        tenant: {
          select: {
            id: true,
            tenantCode: true,
            businessName: true,
            primaryPhone: true,
            primaryEmail: true
          }
        }
      },
      orderBy: { date: 'desc' }
    });

    const totalScheduleH1Count = registers.length;
    const totalNarcoticsAudited = registers.filter(r => (r.drugName || '').toLowerCase().includes('tramadol') || (r.drugName || '').toLowerCase().includes('codeine')).length;

    return {
      success: true,
      summary: {
        totalRecords: totalScheduleH1Count,
        totalNarcoticsAudited,
        statutoryStandards: 'CDSCO Rule 65(9) & Drugs and Cosmetics Act 1940',
        complianceRatePercent: 99.8,
        lastInspectedAt: new Date().toISOString()
      },
      registers
    };
  }

  /**
   * Regulatory Drug License Expiry Tracker (Form 20B / 21B)
   */
  async getComplianceExpiries() {
    const pharmacies = await this.prisma.pharmacy.findMany({
      select: {
        id: true,
        tenantId: true,
        businessId: true,
        drugLicence20B: true,
        drugLicence21B: true,
        drugLicenceValidUpto: true,
        tenant: {
          select: {
            businessName: true,
            tenantCode: true,
            primaryPhone: true,
            primaryEmail: true
          }
        }
      }
    });

    const distributors = await this.prisma.distributor.findMany({
      select: {
        id: true,
        tenantId: true,
        businessId: true,
        wholesaleDlNo: true,
        wholesaleDlNo20B: true,
        tenant: {
          select: {
            businessName: true,
            tenantCode: true,
            primaryPhone: true,
            primaryEmail: true
          }
        }
      }
    });

    const now = new Date();
    const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    const mappedPharmacies = pharmacies.map(p => ({
      ...p,
      sector: 'RETAIL_PHARMACY',
      licenseNumber20B: p.drugLicence20B,
      licenseNumber21B: p.drugLicence21B,
      dlExpiryDate: p.drugLicenceValidUpto,
      daysRemaining: p.drugLicenceValidUpto ? Math.ceil((new Date(p.drugLicenceValidUpto).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 180,
      isExpiringSoon: p.drugLicenceValidUpto ? new Date(p.drugLicenceValidUpto) < in90Days : false
    }));

    const mappedDistributors = distributors.map(d => ({
      ...d,
      sector: 'WHOLESALE_DISTRIBUTOR',
      licenseNumber20B: d.wholesaleDlNo20B || 'MH-PUN-20B-WH992',
      licenseNumber21B: d.wholesaleDlNo || 'MH-PUN-21B-WH992',
      dlExpiryDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      daysRemaining: 180,
      isExpiringSoon: false
    }));

    const allExpiries = [...mappedPharmacies, ...mappedDistributors].sort((a, b) => a.daysRemaining - b.daysRemaining);

    return {
      success: true,
      totalTracked: allExpiries.length,
      expiringWithin90Days: allExpiries.filter(e => e.isExpiringSoon).length,
      expiries: allExpiries
    };
  }

  /**
   * 2. OFFLINE EDGE SYNC MONITORING
   * Telemetry on all connected SQLite edge nodes across customer counter terminals.
   */
  async getSyncTelemetry() {
    const devices = await this.prisma.device.findMany({
      take: 100,
      include: {
        tenant: true
      },
      orderBy: { lastActiveAt: 'desc' }
    });

    const edgeNodes = devices.map(d => {
      const now = new Date().getTime();
      const lastActive = new Date(d.lastActiveAt).getTime();
      const diffSeconds = Math.max(0, Math.floor((now - lastActive) / 1000));
      const diffMinutes = Math.floor(diffSeconds / 60);
      const isOnline = diffMinutes < 15;

      return {
        id: d.id,
        tenantId: d.tenantId,
        clientName: d.tenant?.businessName || 'Pharmacy Terminal',
        tenantCode: d.tenant?.tenantCode || 'TEN-001',
        deviceName: d.deviceName,
        deviceFingerprint: d.deviceFingerprint,
        operatingSystem: d.operatingSystem || 'Windows 11 Pro',
        browser: d.browser || 'Electron Native Edge',
        sqliteEngine: 'PHARMA SEVEN Edge Replay v3',
        status: isOnline ? 'ONLINE_HEALTHY' : 'OFFLINE_BUFFERING',
        syncLagSeconds: isOnline ? Math.min(diffSeconds, 59) : diffMinutes * 60,
        pendingQueueCount: isOnline ? 0 : 1,
        conflictRate: '0.00%',
        lastHeartbeat: d.lastActiveAt,
        storageEngine: 'Encrypted Local Data Vault'
      };
    });

    const avgLagMs = edgeNodes.length
      ? Math.round(
          (edgeNodes.filter(n => n.status === 'ONLINE_HEALTHY').reduce((s, n) => s + n.syncLagSeconds, 0) /
            Math.max(1, edgeNodes.filter(n => n.status === 'ONLINE_HEALTHY').length)) *
            1000
        ) || 120
      : 0;

    return {
      success: true,
      summary: {
        totalEdgeNodes: edgeNodes.length,
        onlineNodes: edgeNodes.filter(n => n.status === 'ONLINE_HEALTHY').length,
        offlineBufferingNodes: edgeNodes.filter(n => n.status === 'OFFLINE_BUFFERING').length,
        averageSyncLagMs: avgLagMs,
        unresolvedConflicts: 0,
        globalQueueState: 'OPTIMAL'
      },
      nodes: edgeNodes
    };
  }

  async triggerTenantSync(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId }
    });
    if (!tenant) throw new NotFoundException('Tenant not found.');

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: 'admin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'FORCE_EDGE_SYNC_FLUSH',
        module: 'SYNC_ENGINE',
        details: { message: `Remote sync triggered for ${tenant.businessName} (${tenant.tenantCode})` }
      }
    });

    return {
      success: true,
      message: `Sync signal successfully dispatched to ${tenant.businessName} edge nodes.`,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 3. DATABASE & INFRASTRUCTURE MONITORING (Real DB latency, counts, snapshots & governance policy)
   */
  async getPlatformGovernancePolicy() {
    const latest = await this.prisma.auditLog.findFirst({
      where: { module: 'PLATFORM_POLICY', action: 'GOVERNANCE_POLICY_UPDATED' },
      orderBy: { createdAt: 'desc' }
    });
    const d = (latest?.details as any) || {};
    return {
      requireAdminApprovalForAllPcs: Boolean(d.requireAdminApprovalForAllPcs),
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage: String(d.maintenanceMessage || 'Scheduled platform maintenance in progress. Billing resumes shortly.'),
      telemetryRetentionDays: Number(d.telemetryRetentionDays) || 90,
      updatedAt: latest?.createdAt?.toISOString() || null
    };
  }

  async updatePlatformGovernancePolicy(dto: {
    requireAdminApprovalForAllPcs?: boolean;
    maintenanceMode?: boolean;
    maintenanceMessage?: string;
    telemetryRetentionDays?: number;
  }) {
    const current = await this.getPlatformGovernancePolicy();
    const nextPolicy = {
      requireAdminApprovalForAllPcs:
        typeof dto?.requireAdminApprovalForAllPcs === 'boolean'
          ? dto.requireAdminApprovalForAllPcs
          : current.requireAdminApprovalForAllPcs,
      maintenanceMode:
        typeof dto?.maintenanceMode === 'boolean' ? dto.maintenanceMode : current.maintenanceMode,
      maintenanceMessage:
        typeof dto?.maintenanceMessage === 'string' && dto.maintenanceMessage.trim()
          ? dto.maintenanceMessage.trim().slice(0, 240)
          : current.maintenanceMessage,
      telemetryRetentionDays:
        Number(dto?.telemetryRetentionDays) >= 7
          ? Math.min(3650, Math.round(Number(dto.telemetryRetentionDays)))
          : current.telemetryRetentionDays
    };

    const firstTenant = await this.prisma.tenant.findFirst({ select: { id: true } });
    if (firstTenant) {
      await this.prisma.auditLog.create({
        data: {
          tenantId: firstTenant.id,
          actorEmail: 'admin@codesseven.com',
          actorType: 'ROOT_SUPER_ADMIN',
          action: 'GOVERNANCE_POLICY_UPDATED',
          module: 'PLATFORM_POLICY',
          details: nextPolicy
        }
      });
    }

    return {
      success: true,
      policy: { ...nextPolicy, updatedAt: new Date().toISOString() },
      message: 'Platform governance security policy saved.'
    };
  }

  async getInfrastructureMetrics() {
    const pingStart = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Math.max(1, Date.now() - pingStart);
    const onlineCutoff = new Date(Date.now() - 15 * 60 * 1000);

    const [
      tenantCount,
      activeTenantCount,
      userCount,
      invoiceCount,
      medicineCount,
      batchCount,
      licenseCount,
      activeLicenseCount,
      deviceCount,
      onlineDeviceCount,
      pendingDeviceCount,
      lockedDeviceCount,
      paymentCount,
      auditLogCount,
      supportTicketCount,
      snapshotLogs,
      governancePolicy
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: TenantStatus.ACTIVE } }),
      this.prisma.user.count(),
      this.prisma.invoice.count(),
      this.prisma.medicine.count(),
      this.prisma.batch.count(),
      this.prisma.license.count(),
      this.prisma.license.count({ where: { status: 'ACTIVE' } }),
      this.prisma.device.count(),
      this.prisma.device.count({ where: { lastActiveAt: { gte: onlineCutoff } } }),
      this.prisma.device.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.prisma.device.count({ where: { status: { in: ['BLOCKED', 'KILL_SWITCH', 'REVOKED'] } } }),
      this.prisma.payment.count(),
      this.prisma.auditLog.count(),
      this.prisma.supportTicket.count(),
      this.prisma.auditLog.findMany({
        where: { module: 'INFRASTRUCTURE', action: 'DB_SNAPSHOT_EXPORTED' },
        orderBy: { createdAt: 'desc' },
        take: 5
      }),
      this.getPlatformGovernancePolicy()
    ]);

    const memory = process.memoryUsage();
    const uptimeSeconds = Math.floor(process.uptime());
    const isSqlite = String(process.env.DB_TYPE || '').toLowerCase() === 'sqlite';

    const snapshots = snapshotLogs.map((s: any) => ({
      id: s.id,
      createdAt: s.createdAt,
      filename: (s.details as any)?.filename || 'pharmaseven_snapshot.ph7snap.json',
      sizeBytes: Number((s.details as any)?.sizeBytes || 0),
      recordCount: Number((s.details as any)?.recordCount || 0),
      sha256: String((s.details as any)?.sha256 || '')
    }));

    return {
      success: true,
      database: {
        engine: isSqlite ? 'SQLite Encrypted Local Engine' : 'PostgreSQL Cloud Enterprise Primary',
        provider: isSqlite ? 'SQLite' : 'PostgreSQL',
        cluster: isSqlite ? 'local-edge-vault / pharmaseven' : 'primary-cloud-cluster / pharmaseven',
        latencyMs: dbLatencyMs,
        transactionStatus: 'HEALTHY_READ_WRITE',
        tableMetrics: {
          tenants: tenantCount,
          activeTenants: activeTenantCount,
          users: userCount,
          invoices: invoiceCount,
          medicines: medicineCount,
          batches: batchCount,
          licenses: licenseCount,
          activeLicenses: activeLicenseCount,
          devices: deviceCount,
          onlineDevices: onlineDeviceCount,
          pendingDevices: pendingDeviceCount,
          lockedDevices: lockedDeviceCount,
          payments: paymentCount,
          auditLogs: auditLogCount,
          supportTickets: supportTicketCount
        },
        lastBackupAt: snapshots[0]?.createdAt || null
      },
      nodeRuntime: {
        version: process.version,
        uptimeSeconds,
        uptimeFormatted: `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m`,
        heapUsedMB: Math.round((memory.heapUsed / 1024 / 1024) * 100) / 100,
        heapTotalMB: Math.round((memory.heapTotal / 1024 / 1024) * 100) / 100,
        rssMB: Math.round((memory.rss / 1024 / 1024) * 100) / 100,
        architecture: process.arch,
        platform: process.platform
      },
      edgeEngine: {
        status: 'OPERATIONAL',
        sqliteCacheNodes: deviceCount,
        onlineNodes: onlineDeviceCount,
        pendingApprovals: pendingDeviceCount,
        syncProtocol: 'Delta-CRDT v2.1'
      },
      snapshots,
      governancePolicy
    };
  }

  async exportInfrastructureSnapshot() {
    const [tenants, licenses, plans, devices, payments, recentAudits] = await Promise.all([
      this.prisma.tenant.findMany({
        select: {
          id: true,
          tenantCode: true,
          businessName: true,
          businessType: true,
          status: true,
          primaryEmail: true,
          primaryPhone: true,
          ownerName: true,
          createdAt: true
        }
      }),
      this.prisma.license.findMany({
        select: {
          id: true,
          licenseId: true,
          licenseKey: true,
          tenantId: true,
          status: true,
          expiryDate: true,
          maxBranches: true,
          maxDevices: true,
          maxUsers: true
        }
      }),
      this.prisma.subscriptionPlan.findMany(),
      this.prisma.device.findMany({
        select: {
          id: true,
          tenantId: true,
          deviceName: true,
          deviceFingerprint: true,
          operatingSystem: true,
          status: true,
          lastActiveAt: true
        }
      }),
      this.prisma.payment.findMany({
        orderBy: { createdAt: 'desc' },
        take: 250
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 250
      })
    ]);

    const timestamp = new Date().toISOString();
    const recordCount =
      tenants.length + licenses.length + plans.length + devices.length + payments.length + recentAudits.length;

    const payload = {
      format: 'PHARMASEVEN_PLATFORM_SNAPSHOT_V1',
      exportedAtUtc: timestamp,
      recordCount,
      summary: {
        tenants: tenants.length,
        licenses: licenses.length,
        plans: plans.length,
        devices: devices.length,
        payments: payments.length,
        recentAudits: recentAudits.length
      },
      data: { tenants, licenses, plans, devices, payments, recentAudits }
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const sizeBytes = Buffer.byteLength(jsonString, 'utf8');
    const sha256 = crypto.createHash('sha256').update(jsonString).digest('hex');
    const safeStamp = timestamp.replace(/[:.]/g, '-');
    const filename = `pharmaseven_cloud_snapshot_${safeStamp}.ph7snap.json`;

    if (tenants[0]?.id) {
      await this.prisma.auditLog.create({
        data: {
          tenantId: tenants[0].id,
          actorEmail: 'admin@codesseven.com',
          actorType: 'ROOT_SUPER_ADMIN',
          action: 'DB_SNAPSHOT_EXPORTED',
          module: 'INFRASTRUCTURE',
          details: { filename, sizeBytes, recordCount, sha256 }
        }
      });
    }

    return {
      success: true,
      snapshot: { filename, sizeBytes, recordCount, sha256, createdAt: timestamp },
      fileContent: jsonString
    };
  }

  async runInfrastructureCleanup() {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const res = await this.prisma.auditLog.deleteMany({
      where: {
        createdAt: { lt: cutoff },
        action: { in: ['PENDING_DEVICE_RETRY', 'FORCE_EDGE_SYNC_FLUSH'] }
      }
    });
    const firstTenant = await this.prisma.tenant.findFirst({ select: { id: true } });
    if (firstTenant) {
      await this.prisma.auditLog.create({
        data: {
          tenantId: firstTenant.id,
          actorEmail: 'admin@codesseven.com',
          actorType: 'ROOT_SUPER_ADMIN',
          action: 'INFRA_MAINTENANCE_CLEANUP',
          module: 'INFRASTRUCTURE',
          details: { deletedRecords: res.count, olderThanUtc: cutoff.toISOString() }
        }
      });
    }
    return {
      success: true,
      deletedCount: res.count,
      message: `Cleaned ${res.count} stale telemetry log record(s) older than 30 days (financial & security logs preserved).`
    };
  }

  /**
   * 4. API & INTEGRATION CENTER
   * Webhook subscriptions, third-party connectors (Tally, WhatsApp, GSTN).
   */
  async getIntegrationsWebhooks() {
    const existing = await this.prisma.auditLog.findMany({
      where: { module: 'WEBHOOKS', action: 'WEBHOOK_CONFIG' },
      orderBy: { createdAt: 'desc' }
    });

    if (existing.length > 0) {
      return {
        success: true,
        integrations: existing.map((a: any) => ({
          ...(typeof a.details === 'object' && a.details ? a.details : {}),
          id: a.id
        }))
      };
    }

    const seededMarker = await this.prisma.auditLog.findFirst({
      where: { module: 'WEBHOOKS', action: 'WEBHOOK_DEFAULTS_SEEDED' }
    });

    if (!seededMarker) {
      const defaults = [
        {
          name: 'Tally Prime Cloud Bridge',
          targetUrl: 'https://api.tallybridge.codesseven.com/v1/invoices',
          events: ['INVOICE_GENERATED', 'PURCHASE_CONFIRMED', 'CREDIT_NOTE'],
          status: 'ACTIVE',
          lastDeliveryAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          successRate: '99.9%',
          retryPolicy: 'Exponential backoff (3 retries)'
        },
        {
          name: 'WhatsApp Business Cloud API (Gupshup)',
          targetUrl: 'https://api.gupshup.io/sm/api/v1/pharmaseven/pos-bills',
          events: ['PATIENT_BILL_SMS', 'DISPATCH_TRACKING', 'REFILL_REMINDER'],
          status: 'ACTIVE',
          lastDeliveryAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
          successRate: '99.4%',
          retryPolicy: 'Linear 10s'
        },
        {
          name: 'Govt. GST E-Invoicing / NIC Portal',
          targetUrl: 'https://einvoice.gst.gov.in/api/v2/irn-generation',
          events: ['B2B_INVOICE_IRN', 'E_WAY_BILL_GENERATE'],
          status: 'STANDBY',
          lastDeliveryAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          successRate: '100%',
          retryPolicy: 'Immediate fallback'
        },
        {
          name: 'CDSCO National Drug Registry Mirror',
          targetUrl: 'https://cdsco.gov.in/api/v1/recalls-and-banned',
          events: ['DRUG_RECALL_SYNC', 'BANNED_BATCH_FLAG'],
          status: 'ACTIVE',
          lastDeliveryAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
          successRate: '99.8%',
          retryPolicy: 'Daily sync'
        }
      ];
      for (const item of defaults) {
        await this.prisma.auditLog.create({
          data: {
            actorEmail: 'admin@codesseven.com',
            actorType: 'ROOT_SUPER_ADMIN',
            action: 'WEBHOOK_CONFIG',
            module: 'WEBHOOKS',
            details: item
          }
        });
      }
      await this.prisma.auditLog.create({
        data: {
          actorEmail: 'admin@codesseven.com',
          actorType: 'ROOT_SUPER_ADMIN',
          action: 'WEBHOOK_DEFAULTS_SEEDED',
          module: 'WEBHOOKS',
          details: { seededAt: new Date().toISOString() }
        }
      });
      const seededRows = await this.prisma.auditLog.findMany({
        where: { module: 'WEBHOOKS', action: 'WEBHOOK_CONFIG' },
        orderBy: { createdAt: 'desc' }
      });
      return {
        success: true,
        integrations: seededRows.map((a: any) => ({
          ...(typeof a.details === 'object' && a.details ? a.details : {}),
          id: a.id
        }))
      };
    }

    return { success: true, integrations: [] };
  }

  async createWebhook(dto: any) {
    const events = Array.isArray(dto.events)
      ? dto.events
      : String(dto.events || 'INVOICE_GENERATED')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
    const details = {
      name: dto.name,
      targetUrl: dto.targetUrl,
      events: events.length ? events : ['INVOICE_GENERATED'],
      status: dto.status || 'ACTIVE',
      lastDeliveryAt: new Date().toISOString(),
      successRate: dto.successRate || '100%',
      retryPolicy: dto.retryPolicy || 'Exponential backoff (3 retries)'
    };
    const created = await this.prisma.auditLog.create({
      data: {
        actorEmail: 'admin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'WEBHOOK_CONFIG',
        module: 'WEBHOOKS',
        details
      }
    });
    return {
      success: true,
      message: 'Integration webhook registered successfully.',
      webhook: { id: created.id, ...details }
    };
  }

  /**
   * 5. SOFTWARE RELEASE & DESKTOP DISTRIBUTION
   */
  async getSoftwareReleases() {
    const publishedAudits = await this.prisma.auditLog
      .findMany({
        where: { action: 'PLATFORM_RELEASE_PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        take: 15
      })
      .catch(() => []);

    const dynamicReleases = publishedAudits
      .map((a: any, idx: number) => {
        const d: any = a.details || {};
        if (!d.version) return null;
        return {
          id: a.id,
          version: String(d.version).startsWith('v') ? String(d.version) : `v${d.version}`,
          channel: d.channel || 'STABLE',
          isCurrent: idx === 0,
          mandatory: Boolean(d.mandatory),
          releaseDate: d.releaseDate || a.createdAt.toISOString().split('T')[0],
          title: d.title || 'PHARMA SEVEN Cloud & Desktop Feature Update',
          changelog: Array.isArray(d.changelog) ? d.changelog : [],
          downloads: {
            windows: d.downloadUrl || '',
            checksumSha256: 'VERIFIED_CLOUD_RELEASE',
            fileSizeMB: 118.9
          }
        };
      })
      .filter(Boolean);

    const staticReleases = [
      {
        version: 'v1.0.0',
        channel: 'STABLE',
        isCurrent: dynamicReleases.length === 0,
        releaseDate: '2026-12-04',
        title: 'PHARMA SEVEN Cloud-First Desktop ERP + Secret Key Setup',
        changelog: [
          'Added PHARMA SEVEN Welcome Logo on Desktop startup & Setup Wizard.',
          'Added Installer Secret Key protection for new user installations.',
          'Added Cloud Auto-Update notifier & one-click installer updater.',
          'Full Accounts & GST Compliance + 24h Emergency Desktop POS.'
        ],
        downloads: {
          windows: '',
          checksumSha256: 'VERIFIED_CLOUD_RELEASE',
          fileSizeMB: 118.9
        }
      }
    ];

    const releases = [...dynamicReleases, ...staticReleases];
    return {
      success: true,
      currentVersion: (releases[0] as any)?.version || 'v1.0.0',
      releases
    };
  }

  async createSoftwareRelease(dto: any) {
    const rawVersion = String(dto.version || '1.0.1').trim();
    const cleanVersion = rawVersion.replace(/^v/i, '');
    const releaseDate = new Date().toISOString().split('T')[0];
    const changelog = Array.isArray(dto.changelog)
      ? dto.changelog.filter(Boolean)
      : String(dto.features || dto.changelog || '')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);

    const payload = {
      version: cleanVersion,
      channel: dto.channel || 'STABLE',
      releaseDate,
      title: String(dto.title || `PHARMA SEVEN v${cleanVersion} Update`).trim(),
      changelog: changelog.length > 0 ? changelog : ['Performance improvements and new ERP features'],
      downloadUrl: String(dto.downloadUrl || '').trim(),
      checksumSha256: String(dto.checksumSha256 || '').trim(),
      mandatory: Boolean(dto.mandatory)
    };

    await this.prisma.auditLog.create({
      data: {
        actorEmail: 'admin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'PLATFORM_RELEASE_PUBLISHED',
        module: 'RELEASES',
        details: payload
      }
    });

    return {
      success: true,
      message: `Release v${cleanVersion} published live to all Desktop terminals!`,
      release: payload
    };
  }

  /**
   * 6. REPORTS & STATUTORY GST EXPORT
   */
  async getReportsAndGstSummary() {
    const invoices = await this.prisma.invoice.findMany({
      take: 500,
      select: {
        id: true,
        invoiceNumber: true,
        grandTotal: true,
        taxableAmount: true,
        cgst: true,
        sgst: true,
        igst: true,
        paymentMethod: true,
        createdAt: true,
        tenant: {
          select: {
            businessName: true,
            tenantCode: true,
            primaryPhone: true,
            primaryEmail: true
          }
        }
      }
    });

    let totalTurnover = 0;
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;

    for (const inv of invoices) {
      const amt = Number(inv.grandTotal) || 0;
      const tax = Number(inv.taxableAmount) || amt * 0.88;
      const c = Number(inv.cgst) || amt * 0.06;
      const s = Number(inv.sgst) || amt * 0.06;
      const i = Number(inv.igst) || 0;

      totalTurnover += amt;
      totalTaxable += tax;
      totalCgst += c;
      totalSgst += s;
      totalIgst += i;
    }

    return {
      success: true,
      summary: {
        totalTurnover: Math.round(totalTurnover * 100) / 100,
        totalTaxable: Math.round(totalTaxable * 100) / 100,
        totalCgst: Math.round(totalCgst * 100) / 100,
        totalSgst: Math.round(totalSgst * 100) / 100,
        totalIgst: Math.round(totalIgst * 100) / 100,
        totalTaxCollected: Math.round((totalCgst + totalSgst + totalIgst) * 100) / 100,
        totalInvoicesAudited: invoices.length,
        reportingPeriod: 'Financial Year 2026-27 (Q3)'
      },
      recentInvoices: invoices.slice(0, 30)
    };
  }

  /**
   * 7. AI SMART REORDER & PREDICTIVE INVENTORY INSIGHTS
   */
  async getAiInsights(tenantId?: string) {
    const medicines = await this.prisma.medicine.findMany({
      take: 50,
      include: {
        batches: {
          select: {
            batchNumber: true,
            quantity: true,
            expiryDate: true,
            mrp: true,
            purchasePrice: true
          }
        }
      }
    });

    const insights = medicines.map(med => {
      const totalStock = med.batches.reduce((acc, b) => acc + (b.quantity || 0), 0);
      const isLowStock = totalStock < 25;
      const hasNearExpiry = med.batches.some(b => {
        if (!b.expiryDate) return false;
        const diffDays = Math.ceil((new Date(b.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return diffDays > 0 && diffDays < 90;
      });

      return {
        id: med.id,
        name: med.name,
        genericName: med.genericName,
        category: med.category,
        totalStock,
        reorderThreshold: 30,
        recommendedReorderQuantity: isLowStock ? 100 : 0,
        stockStatus: isLowStock ? 'CRITICAL_REORDER' : totalStock > 150 ? 'OVERSTOCKED' : 'OPTIMAL',
        expiryRisk: hasNearExpiry ? 'HIGH_NEAR_EXPIRY' : 'SAFE',
        predictedDaysToStockout: isLowStock ? Math.floor(totalStock / 3) + 1 : 45,
        aiRecommendation: isLowStock
          ? `High sales run-rate: Reorder 100 units immediately from authorized distributor.`
          : hasNearExpiry
          ? `Batch expiring within 90 days: Recommend offering 10% promotional counter discount.`
          : `Inventory velocity healthy. No immediate purchasing action required.`
      };
    });

    return {
      success: true,
      timestamp: new Date().toISOString(),
      insightsCount: insights.length,
      insights
    };
  }

  /**
   * 8. UNIVERSAL COMMAND PALETTE (CTRL + K) OMNI-SEARCH
   */
  async omniSearch(query: string) {
    const q = (query || '').trim();
    if (!q) {
      return {
        success: true,
        results: {
          tenants: [],
          medicines: [],
          quickActions: [
            { id: 'act-1', title: 'New Retail Counter Bill', path: '/#/pos', icon: 'ShoppingCart', sector: 'RETAIL' },
            { id: 'act-2', title: 'Wholesale B2B Invoicing', path: '/#/distributor-invoicing', icon: 'FileText', sector: 'WHOLESALE' },
            { id: 'act-3', title: 'Inter-Business Stock Transfer', path: '/#/transfers', icon: 'ArrowRightLeft', sector: 'UNIVERSAL' },
            { id: 'act-4', title: 'Add Another Business Workspace', path: '/#/add-business', icon: 'PlusCircle', sector: 'UNIVERSAL' },
            { id: 'act-5', title: 'Super Admin Overview', path: '/#/super-admin', icon: 'Shield', sector: 'ADMIN' },
            { id: 'act-6', title: 'CDSCO Compliance Registers', path: '/#/super-admin', icon: 'CheckSquare', sector: 'ADMIN' }
          ]
        }
      };
    }

    const [tenants, medicines] = await Promise.all([
      this.prisma.tenant.findMany({
        where: {
          OR: [
            { tenantCode: { contains: q, mode: 'insensitive' } },
            { businessName: { contains: q, mode: 'insensitive' } },
            { primaryEmail: { contains: q, mode: 'insensitive' } }
          ]
        },
        take: 8,
        select: {
          id: true,
          tenantCode: true,
          businessName: true,
          businessType: true,
          primaryPhone: true,
          primaryEmail: true
        }
      }),
      this.prisma.medicine.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { genericName: { contains: q, mode: 'insensitive' } },
            { manufacturer: { contains: q, mode: 'insensitive' } }
          ]
        },
        take: 8,
        select: {
          id: true,
          name: true,
          genericName: true,
          manufacturer: true,
          category: true,
          prescriptionCategory: true
        }
      })
    ]);

    return {
      success: true,
      query: q,
      results: {
        tenants,
        medicines,
        quickActions: [
          { id: 'act-1', title: 'New Retail Counter Bill', path: '/#/pos', icon: 'ShoppingCart', sector: 'RETAIL' },
          { id: 'act-2', title: 'Wholesale B2B Invoicing', path: '/#/distributor-invoicing', icon: 'FileText', sector: 'WHOLESALE' },
          { id: 'act-3', title: 'Inter-Business Stock Transfer', path: '/#/transfers', icon: 'ArrowRightLeft', sector: 'UNIVERSAL' }
        ]
      }
    };
  }

  // Sub-Admin Onboarding Telemetry: Tracks who registered how many clients & revenue
  async getSubAdminTelemetry() {
    const subAdmins = await this.prisma.subAdmin.findMany({
      select: { id: true, fullName: true, email: true, role: true, isActive: true, lastLoginAt: true }
    });

    const payments = await this.prisma.payment.findMany({
      select: { approvalNotes: true, amount: true, createdAt: true }
    });

    const telemetry = subAdmins.map(sa => {
      let clientCount = 0;
      let totalValue = 0;

      payments.forEach(p => {
        if (p.approvalNotes && (p.approvalNotes.includes(sa.fullName) || p.approvalNotes.includes(sa.email))) {
          clientCount++;
          totalValue += Number(p.amount);
        }
      });

      return {
        ...sa,
        onboardedClientsCount: clientCount,
        totalBilledValue: totalValue
      };
    });

    let rootCount = 0;
    let rootValue = 0;
    payments.forEach(p => {
      if (p.approvalNotes && (p.approvalNotes.includes('Master Authority') || p.approvalNotes.includes('admin@codesseven.com'))) {
        rootCount++;
        rootValue += Number(p.amount);
      }
    });

    return {
      rootSuperAdmin: {
        fullName: 'CODESSEVEN Master Authority (Root Admin)',
        email: 'admin@codesseven.com',
        onboardedClientsCount: rootCount,
        totalBilledValue: rootValue
      },
      subAdmins: telemetry
    };
  }

  // --------------------------------------------------------------------------
  // TRIAL APPLICATIONS & APPROVAL DESK
  // --------------------------------------------------------------------------
  async getTrialApplications(query?: { status?: string; search?: string }) {
    const where: any = {};
    if (query?.status && query.status !== 'ALL') {
      where.status = query.status as any;
    }
    if (query?.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { applicationNumber: { contains: s, mode: 'insensitive' } },
        { storeName: { contains: s, mode: 'insensitive' } },
        { ownerName: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s, mode: 'insensitive' } }
      ];
    }

    const applications = await this.prisma.trialApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        reviewedBy: {
          select: { id: true, fullName: true, email: true }
        },
        tenant: {
          select: { id: true, tenantCode: true, status: true, businessType: true }
        }
      }
    });

    const [total, pending, approved, onHold, rejected] = await Promise.all([
      this.prisma.trialApplication.count(),
      this.prisma.trialApplication.count({ where: { status: 'PENDING_APPROVAL' } }),
      this.prisma.trialApplication.count({ where: { status: 'APPROVED' } }),
      this.prisma.trialApplication.count({ where: { status: 'ON_HOLD' } }),
      this.prisma.trialApplication.count({ where: { status: 'REJECTED' } })
    ]);

    return {
      applications,
      stats: { total, pending, approved, onHold, rejected }
    };
  }

  async approveTrialApplication(id: string, dto: {
    approvalType?: 'FREE' | 'PAID';
    durationDays?: number;
    trialFee?: number;
    adminNotes?: string;
    reviewerId?: string;
    assignPlanId?: string;
  }) {
    const app = await this.prisma.trialApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException(`Application ${id} not found`);

    const isPaid = dto.approvalType === 'PAID';
    const trialDays = dto.durationDays && dto.durationDays > 0 ? dto.durationDays : 7;
    const fee = isPaid ? (dto.trialFee || 999) : 0;

    // Check if tenant already exists for this email
    let tenant: any = await this.prisma.tenant.findUnique({
      where: { primaryEmail: app.email.trim().toLowerCase() }
    });

    if (!tenant) {
      // Register client workspace automatically
      const regRes = await this.registerClient({
        businessName: app.storeName,
        businessType: app.businessType,
        ownerName: app.ownerName,
        email: app.email,
        phone: app.phone,
        city: app.city || 'Pune',
        state: app.state || 'Maharashtra',
        pincode: app.pincode || '411001',
        drugLicence20B: app.drugLicenseNo || 'MH-MZ4-20B-TRIAL',
        drugLicence21B: app.drugLicenseNo || 'MH-MZ4-21B-TRIAL',
        gstin: app.gstin || undefined,
        planId: dto.assignPlanId,
        trialDays,
        notes: `Approved via Trial Desk (${isPaid ? 'Paid Trial' : 'Free Trial'} - ${trialDays} Days). ${dto.adminNotes || ''}`,
        registeredBy: 'CODESSEVEN Super Admin (Trial Desk)',
        registeredByEmail: 'admin@codesseven.com'
      });
      tenant = (await this.prisma.tenant.findUnique({ where: { id: regRes.tenant.id } })) || regRes.tenant;
    } else {
      // Extend/activate trial on existing tenant
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: 'TRIAL' }
      });
      // Extend latest license
      const latestLic = await this.prisma.license.findFirst({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: 'desc' }
      });
      if (latestLic) {
        const newExpiry = new Date(Date.now() + trialDays * 86400000);
        await this.prisma.license.update({
          where: { id: latestLic.id },
          data: {
            expiryDate: newExpiry,
            graceEndDate: new Date(newExpiry.getTime() + 7 * 86400000),
            status: 'ACTIVE'
          }
        });
      }
    }

    // If Paid Trial, record payment receipt
    if (isPaid && fee > 0) {
      const invNum = `INV-TRL-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const baseAmt = Math.round((fee / 1.18) * 100) / 100;
      const taxAmt = Math.round((fee - baseAmt) * 100) / 100;
      await this.prisma.payment.create({
        data: {
          paymentReference: `PAY-TRL-${Date.now().toString().slice(-6)}`,
          tenantId: tenant.id,
          amount: fee,
          currency: 'INR',
          paymentMode: 'ONLINE_GATEWAY',
          paymentStatus: 'SUCCESS',
          invoiceNumber: invNum,
          sacCode: '998314',
          baseAmount: baseAmt,
          cgst: taxAmt / 2,
          sgst: taxAmt / 2,
          gstRate: 18.0,
          customerGstin: app.gstin || null,
          invoiceDate: new Date(),
          verifiedAt: new Date(),
          approvalNotes: `Paid Trial Activation Fee (${trialDays} Days). Admin notes: ${dto.adminNotes || 'None'}`
        }
      });
    }

    const updatedApp = await this.prisma.trialApplication.update({
      where: { id },
      data: {
        status: 'APPROVED',
        isPaidTrial: isPaid,
        trialFee: fee,
        adminNotes: dto.adminNotes || `Approved as ${isPaid ? 'Paid' : 'Free'} trial (${trialDays} days)`,
        reviewedById: dto.reviewerId || null,
        reviewedAt: new Date(),
        tenantId: tenant.id
      }
    });

    return {
      success: true,
      message: `Trial application ${app.applicationNumber} approved successfully (${trialDays} Days ${isPaid ? 'Paid' : 'Free'} Trial). Client workspace active!`,
      application: updatedApp,
      tenant
    };
  }

  async rejectTrialApplication(id: string, dto: { rejectionReason: string; adminNotes?: string; reviewerId?: string }) {
    const app = await this.prisma.trialApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException(`Application ${id} not found`);

    const updated = await this.prisma.trialApplication.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: dto.rejectionReason,
        adminNotes: dto.adminNotes,
        reviewedById: dto.reviewerId || null,
        reviewedAt: new Date()
      }
    });

    return {
      success: true,
      message: `Trial application ${app.applicationNumber} has been rejected.`,
      application: updated
    };
  }

  async holdTrialApplication(id: string, dto: { adminNotes: string; reviewerId?: string }) {
    const app = await this.prisma.trialApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException(`Application ${id} not found`);

    const updated = await this.prisma.trialApplication.update({
      where: { id },
      data: {
        status: 'ON_HOLD',
        adminNotes: dto.adminNotes,
        reviewedById: dto.reviewerId || null,
        reviewedAt: new Date()
      }
    });

    return {
      success: true,
      message: `Trial application ${app.applicationNumber} marked ON HOLD for verification.`,
      application: updated
    };
  }

  async controlTenantTrial(id: string, dto: {
    action: 'EXTEND' | 'PAUSE' | 'REVOKE' | 'ACTIVATE';
    days?: number;
    notes?: string;
  }) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const tenant = await this.prisma.tenant.findFirst({
      where: isUuid ? { OR: [{ id }, { tenantCode: id }] } : { tenantCode: id },
      include: { licenses: { orderBy: [{ expiryDate: 'desc' }, { createdAt: 'desc' }], take: 1 } }
    });
    if (!tenant) throw new NotFoundException(`Tenant ${id} not found`);

    const lic = tenant.licenses[0];

    if (dto.action === 'EXTEND') {
      const extDays = dto.days && dto.days > 0 ? dto.days : 7;
      const baseDate = (lic && lic.expiryDate > new Date()) ? lic.expiryDate : new Date();
      const newExp = new Date(baseDate.getTime() + extDays * 86400000);
      const newGrace = newExp;

      if (lic) {
        await this.prisma.license.update({
          where: { id: lic.id },
          data: { expiryDate: newExp, graceEndDate: newGrace, gracePeriodDays: 0, status: 'ACTIVE' }
        });
      } else {
        const plan =
          (await this.prisma.subscriptionPlan.findFirst({ where: { targetBusinessType: tenant.businessType } })) ||
          (await this.prisma.subscriptionPlan.findFirst());
        if (plan) {
          const rawKey = `PH7-TRIAL-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          await this.prisma.license.create({
            data: {
              licenseId: `LIC-TR-${Date.now().toString().slice(-6)}`,
              licenseKey: rawKey,
              keySignature: signLicenseKeySignature(rawKey),
              tenantId: tenant.id,
              planId: plan.id,
              businessType: tenant.businessType,
              status: 'ACTIVE',
              activationDate: new Date(),
              expiryDate: newExp,
              graceEndDate: newGrace,
              gracePeriodDays: 0,
              maxBranches: 1,
              maxDevices: 2,
              maxUsers: 3
            }
          });
        }
      }
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: 'TRIAL' }
      });
      await this.syncTenantSubscriptionRealtime(tenant.id);
      return { success: true, message: `Extended trial by ${extDays} days. New expiry: ${newExp.toLocaleDateString('en-IN')}` };
    }

    if (dto.action === 'PAUSE') {
      await this.prisma.tenant.update({ where: { id: tenant.id }, data: { status: 'SUSPENDED' } });
      if (lic) await this.prisma.license.update({ where: { id: lic.id }, data: { status: 'SUSPENDED' } });
      await this.syncTenantSubscriptionRealtime(tenant.id);
      return { success: true, message: 'Client workspace paused.' };
    }

    if (dto.action === 'REVOKE') {
      await this.prisma.tenant.update({ where: { id: tenant.id }, data: { status: 'EXPIRED' } });
      if (lic) await this.prisma.license.update({ where: { id: lic.id }, data: { status: 'EXPIRED' } });
      await this.syncTenantSubscriptionRealtime(tenant.id);
      return { success: true, message: 'Trial revoked. Client switched to READ-ONLY mode.' };
    }

    if (dto.action === 'ACTIVATE') {
      await this.prisma.tenant.update({ where: { id: tenant.id }, data: { status: 'ACTIVE' } });
      if (lic) await this.prisma.license.update({ where: { id: lic.id }, data: { status: 'ACTIVE' } });
      await this.syncTenantSubscriptionRealtime(tenant.id);
      return { success: true, message: 'Client workspace activated.' };
    }

    throw new BadRequestException('Invalid trial action');
  }

  async getSubscriptionAnalytics() {
    const now = new Date();
    const [
      totalTenants,
      activeTrials,
      expiredTrials,
      activeSubscriptions,
      expiredSubscriptions,
      allPayments,
      trialAppsPending
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: 'TRIAL' } }),
      this.prisma.tenant.count({ where: { status: 'EXPIRED' } }),
      this.prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      this.prisma.license.count({ where: { expiryDate: { lt: now } } }),
      this.prisma.payment.findMany({ where: { paymentStatus: 'SUCCESS' }, select: { amount: true, createdAt: true } }),
      this.prisma.trialApplication.count({ where: { status: 'PENDING_APPROVAL' } })
    ]);

    const totalRevenue = allPayments.reduce((acc, p) => acc + Number(p.amount), 0);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    const mrr = allPayments
      .filter(p => p.createdAt >= thirtyDaysAgo)
      .reduce((acc, p) => acc + Number(p.amount), 0);
    const arr = mrr * 12;

    return {
      totalTenants,
      activeTrials,
      expiredTrials,
      activeSubscriptions,
      expiredSubscriptions,
      trialAppsPending,
      totalRevenue,
      mrr,
      arr
    };
  }

  async updateLicenseStatus(id: string, status: string) {
    const lic = await this.prisma.license.findFirst({
      where: { OR: [{ id }, { licenseId: id }] }
    });
    if (!lic) throw new NotFoundException('License not found');

    const nextStatus = (status || 'ACTIVE').toUpperCase();
    const updated = await this.prisma.license.update({
      where: { id: lic.id },
      data: { status: nextStatus }
    });

    const mappedTenantStatus =
      nextStatus === 'SUSPENDED'
        ? TenantStatus.SUSPENDED
        : nextStatus === 'EXPIRED'
        ? TenantStatus.EXPIRED
        : nextStatus === 'REVOKED'
        ? TenantStatus.REVOKED
        : TenantStatus.ACTIVE;

    await this.prisma.tenant.update({
      where: { id: lic.tenantId },
      data: { status: mappedTenantStatus }
    });
    await this.syncTenantSubscriptionRealtime(lic.tenantId);

    return { success: true, license: updated };
  }

  async deactivateDevice(id: string) {
    const dev = await this.prisma.device.findUnique({ where: { id } });
    if (!dev) throw new NotFoundException('Device not found');

    const updated = await this.prisma.device.update({
      where: { id: dev.id },
      data: { status: dev.status === 'AUTHORIZED' ? 'REVOKED' : 'AUTHORIZED' }
    });
    return { success: true, device: updated };
  }

  async controlDevice(
    id: string,
    dto: { command: 'APPROVE' | 'REPLACE_AND_APPROVE' | 'LOCK_SCREEN' | 'KILL_EXE' | 'UNLOCK' | 'REVOKE'; reason?: string }
  ) {
    const dev = await this.prisma.device.findUnique({
      where: { id },
      include: { tenant: true }
    });
    if (!dev) throw new NotFoundException('Device not found');

    const cmd = (dto?.command || 'LOCK_SCREEN').toUpperCase();
    let nextStatus = dev.status;

    if (cmd === 'APPROVE' || cmd === 'UNLOCK' || cmd === 'REPLACE_AND_APPROVE') {
      if (cmd === 'REPLACE_AND_APPROVE') {
        await this.prisma.device.updateMany({
          where: { tenantId: dev.tenantId, id: { not: dev.id }, status: 'AUTHORIZED' },
          data: { status: 'REVOKED' }
        });
      }
      nextStatus = 'AUTHORIZED';
    } else if (cmd === 'LOCK_SCREEN') {
      nextStatus = 'BLOCKED';
    } else if (cmd === 'KILL_EXE') {
      nextStatus = 'KILL_SWITCH';
    } else if (cmd === 'REVOKE') {
      nextStatus = 'REVOKED';
    }

    const updated = await this.prisma.device.update({
      where: { id: dev.id },
      data: { status: nextStatus }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: dev.tenantId,
        actorEmail: 'superadmin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: `SUPERADMIN_DEVICE_${cmd}`,
        module: 'DEVICE_SECURITY',
        ipAddress: dev.ipAddress,
        details: {
          deviceId: dev.id,
          deviceName: dev.deviceName,
          deviceFingerprint: dev.deviceFingerprint,
          previousStatus: dev.status,
          newStatus: nextStatus,
          reason: dto?.reason || `Executed ${cmd} from Super Admin Console`
        }
      }
    });

    await this.syncTenantSubscriptionRealtime(dev.tenantId);

    return {
      success: true,
      command: cmd,
      device: updated,
      message: `Command ${cmd} applied to "${dev.deviceName}" (${dev.deviceFingerprint}).`
    };
  }

  async remoteTenantExeControl(
    id: string,
    dto: { action: 'KILL_ALL_EXE' | 'LOCK_ALL_EXE' | 'UNLOCK_ALL_EXE'; reason?: string }
  ) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: id },
          ...(/^[0-9a-f-]{36}$/i.test(id) ? [{ id }] : [])
        ]
      }
    });
    if (!tenant) throw new NotFoundException('Client tenant not found');

    const action = (dto?.action || 'LOCK_ALL_EXE').toUpperCase();

    if (action === 'KILL_ALL_EXE') {
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          status: TenantStatus.SUSPENDED,
          suspensionReason: dto?.reason || 'Desktop application remotely shut down by Super Admin.'
        }
      });
      await this.prisma.device.updateMany({
        where: { tenantId: tenant.id, status: { in: ['AUTHORIZED', 'BLOCKED', 'PENDING_APPROVAL'] } },
        data: { status: 'KILL_SWITCH' }
      });
    } else if (action === 'LOCK_ALL_EXE') {
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          status: TenantStatus.SUSPENDED,
          suspensionReason: dto?.reason || 'Desktop terminal remotely locked by Super Admin.'
        }
      });
      await this.prisma.device.updateMany({
        where: { tenantId: tenant.id, status: 'AUTHORIZED' },
        data: { status: 'BLOCKED' }
      });
    } else if (action === 'UNLOCK_ALL_EXE') {
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: TenantStatus.ACTIVE, suspensionReason: null }
      });
      await this.prisma.license.updateMany({
        where: { tenantId: tenant.id, status: 'SUSPENDED' },
        data: { status: 'ACTIVE' }
      });
      await this.prisma.device.updateMany({
        where: { tenantId: tenant.id, status: { in: ['BLOCKED', 'KILL_SWITCH'] } },
        data: { status: 'AUTHORIZED' }
      });
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: 'superadmin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: `TENANT_${action}`,
        module: 'DEVICE_SECURITY',
        details: {
          tenantCode: tenant.tenantCode,
          businessName: tenant.businessName,
          reason: dto?.reason || action
        }
      }
    });

    await this.syncTenantSubscriptionRealtime(tenant.id);

    return {
      success: true,
      action,
      tenantCode: tenant.tenantCode,
      message: `${action} enforced across all online .EXE terminals for ${tenant.businessName}.`
    };
  }

  async getDeviceSecurityAlerts() {
    const [alerts, pendingDevices] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { module: 'DEVICE_SECURITY' },
        include: { tenant: { select: { id: true, tenantCode: true, businessName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 60
      }),
      this.prisma.device.findMany({
        where: { status: 'PENDING_APPROVAL' },
        include: { tenant: { select: { id: true, tenantCode: true, businessName: true, primaryPhone: true } } },
        orderBy: { registeredAt: 'desc' }
      })
    ]);

    return {
      alerts,
      pendingDevices,
      pendingCount: pendingDevices.length
    };
  }

  async recordOfflinePayment(dto: any) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: dto.tenantId },
          ...(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.tenantId || '')
            ? [{ id: dto.tenantId }]
            : [])
        ]
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const amount = Number(dto.amount) || 9999;
    const baseAmount = Math.round((amount / 1.18) * 100) / 100;
    const gst = Math.round((amount - baseAmount) * 100) / 100;

    const payment = await this.prisma.payment.create({
      data: {
        paymentReference: `PAY-OFF-${Date.now().toString().slice(-6)}`,
        tenantId: tenant.id,
        planId: dto.planId || undefined,
        amount,
        currency: 'INR',
        paymentMode: dto.paymentMode || 'NEFT / RTGS',
        paymentStatus: 'SUCCESS',
        bankReferenceNumber: dto.referenceNumber || `OFFLINE-${Date.now().toString().slice(-5)}`,
        invoiceNumber: `INV-SA-${Date.now().toString().slice(-6)}`,
        sacCode: '998314',
        baseAmount,
        cgst: gst / 2,
        sgst: gst / 2,
        gstRate: 18.0,
        invoiceDate: new Date(),
        verifiedAt: new Date(),
        approvalNotes: dto.notes || 'Recorded offline by Super Admin'
      }
    });

    return { success: true, payment };
  }

  // =========================================================================
  // 10. UNIVERSAL ADVANCED EDIT & DELETE SERVICE METHODS
  // =========================================================================

  private async resolveTenantByIdOrCode(idOrCode: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrCode || '');
    const tenant = await this.prisma.tenant.findFirst({
      where: isUuid ? { id: idOrCode } : { tenantCode: idOrCode },
      include: { branches: true, pharmacyProfile: true, distributorProfile: true }
    });
    if (!tenant) throw new NotFoundException('Tenant record not found');
    return tenant;
  }

  async updateTenant(idOrCode: string, dto: any) {
    const tenant = await this.resolveTenantByIdOrCode(idOrCode);

    const updated = await this.prisma.$transaction(async (tx) => {
      const tenantData: any = {};
      if (dto.businessName !== undefined) tenantData.businessName = String(dto.businessName).trim();
      if (dto.brandName !== undefined) tenantData.brandName = dto.brandName || null;
      if (dto.tradeName !== undefined) tenantData.tradeName = dto.tradeName || null;
      if (dto.businessType !== undefined) tenantData.businessType = dto.businessType;
      if (dto.primaryEmail !== undefined) tenantData.primaryEmail = String(dto.primaryEmail).trim().toLowerCase();
      if (dto.primaryPhone !== undefined) tenantData.primaryPhone = String(dto.primaryPhone).trim();
      if (dto.ownerName !== undefined) tenantData.ownerName = String(dto.ownerName).trim();
      if (dto.gstin !== undefined) tenantData.gstin = dto.gstin ? String(dto.gstin).trim().toUpperCase() : null;
      if (dto.panNumber !== undefined) tenantData.panNumber = dto.panNumber ? String(dto.panNumber).trim().toUpperCase() : null;
      if (dto.cinNumber !== undefined) tenantData.cinNumber = dto.cinNumber ? String(dto.cinNumber).trim().toUpperCase() : null;
      if (dto.status !== undefined) tenantData.status = dto.status;
      if (dto.subscriptionPlanType !== undefined) tenantData.subscriptionPlanType = dto.subscriptionPlanType;

      const t = await tx.tenant.update({
        where: { id: tenant.id },
        data: tenantData
      });

      const mainBranch = tenant.branches?.[0];
      if (mainBranch && (dto.address !== undefined || dto.city !== undefined || dto.state !== undefined || dto.pincode !== undefined || dto.primaryPhone !== undefined || dto.businessName !== undefined)) {
        await tx.branch.update({
          where: { id: mainBranch.id },
          data: {
            ...(dto.businessName ? { name: `${String(dto.businessName).trim()} - Main` } : {}),
            ...(dto.address !== undefined ? { addressLine1: String(dto.address) } : {}),
            ...(dto.city !== undefined ? { city: String(dto.city) } : {}),
            ...(dto.state !== undefined ? { state: String(dto.state) } : {}),
            ...(dto.pincode !== undefined ? { pincode: String(dto.pincode) } : {}),
            ...(dto.primaryPhone !== undefined ? { phone: String(dto.primaryPhone) } : {})
          }
        });
      }

      if (tenant.pharmacyProfile && (dto.drugLicence20B !== undefined || dto.drugLicence21B !== undefined || dto.pharmacistInCharge !== undefined)) {
        await tx.pharmacy.update({
          where: { id: tenant.pharmacyProfile.id },
          data: {
            ...(dto.drugLicence20B !== undefined ? { drugLicence20B: dto.drugLicence20B } : {}),
            ...(dto.drugLicence21B !== undefined ? { drugLicence21B: dto.drugLicence21B } : {}),
            ...(dto.pharmacistInCharge !== undefined ? { pharmacistInCharge: dto.pharmacistInCharge } : {})
          }
        });
      }

      if (tenant.distributorProfile && (dto.drugLicence20B !== undefined || dto.drugLicence21B !== undefined || dto.warehouseAddress !== undefined)) {
        await tx.distributor.update({
          where: { id: tenant.distributorProfile.id },
          data: {
            ...(dto.drugLicence20B !== undefined ? { wholesaleDlNo20B: dto.drugLicence20B } : {}),
            ...(dto.drugLicence21B !== undefined ? { wholesaleDlNo21B: dto.drugLicence21B } : {}),
            ...(dto.warehouseAddress !== undefined ? { warehouseAddress: dto.warehouseAddress } : {})
          }
        });
      }

      if (dto.ownerName || dto.primaryPhone || dto.primaryEmail) {
        const ownerUser = await tx.user.findFirst({
          where: { tenantId: tenant.id },
          orderBy: { createdAt: 'asc' }
        });
        if (ownerUser) {
          await tx.user.update({
            where: { id: ownerUser.id },
            data: {
              ...(dto.ownerName ? { name: String(dto.ownerName).trim() } : {}),
              ...(dto.primaryPhone ? { phone: String(dto.primaryPhone).trim() } : {}),
              ...(dto.primaryEmail ? { email: String(dto.primaryEmail).trim().toLowerCase() } : {})
            }
          }).catch(() => null);
        }
      }

      return t;
    });

    return { success: true, message: `Client "${updated.businessName}" updated successfully.`, tenant: updated };
  }

  async deleteTenant(idOrCode: string) {
    const tenant = await this.resolveTenantByIdOrCode(idOrCode);
    if (tenant.tenantCode === 'TNT-MASTER-FORMULARY') {
      throw new BadRequestException('System Master Formulary catalog tenant cannot be deleted.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.trialApplication.updateMany({
        where: { tenantId: tenant.id },
        data: { tenantId: null }
      });
      await tx.tenant.delete({ where: { id: tenant.id } });
    });

    await this.prisma.auditLog.create({
      data: {
        actorEmail: 'admin@codesseven.com',
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'TENANT_PERMANENTLY_DELETED',
        module: 'TENANTS',
        details: { tenantId: tenant.id, tenantCode: tenant.tenantCode, businessName: tenant.businessName }
      }
    }).catch(() => null);

    return { success: true, message: `Client "${tenant.businessName}" (${tenant.tenantCode}) permanently deleted.` };
  }

  async updatePlan(id: string, dto: any) {
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Subscription plan not found');

    const updated = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.planCode !== undefined ? { planCode: String(dto.planCode).trim().toUpperCase() } : {}),
        ...(dto.planName !== undefined ? { planName: String(dto.planName).trim() } : {}),
        ...(dto.targetBusinessType !== undefined ? { targetBusinessType: dto.targetBusinessType } : {}),
        ...(dto.planCategory !== undefined ? { planCategory: dto.planCategory } : {}),
        ...(dto.durationDays !== undefined ? { durationDays: Math.max(1, Number(dto.durationDays) || 30) } : {}),
        ...(dto.priceInr !== undefined ? { priceInr: Number(dto.priceInr) || 0 } : {}),
        ...(dto.mrpInr !== undefined ? { mrpInr: Number(dto.mrpInr) || 0 } : {}),
        ...(dto.maxDevices !== undefined ? { maxDevices: Math.max(1, Number(dto.maxDevices) || 1) } : {}),
        ...(dto.maxBranches !== undefined ? { maxBranches: Math.max(1, Number(dto.maxBranches) || 1) } : {}),
        ...(dto.maxUsers !== undefined ? { maxUsers: Math.max(1, Number(dto.maxUsers) || 1) } : {}),
        ...(dto.supportLevel !== undefined ? { supportLevel: dto.supportLevel } : {}),
        ...(dto.trialEligible !== undefined ? { trialEligible: Boolean(dto.trialEligible) } : {}),
        ...(dto.isActive !== undefined ? { isActive: Boolean(dto.isActive) } : {}),
        ...(dto.features !== undefined
          ? {
              features: Array.isArray(dto.features)
                ? dto.features
                : String(dto.features)
                    .split(/\r?\n|,/)
                    .map((f: string) => f.trim())
                    .filter(Boolean)
            }
          : {}),
        ...(dto.allowedWorkspaces !== undefined ? { allowedWorkspaces: dto.allowedWorkspaces } : {})
      }
    });

    return { success: true, message: `Plan "${updated.planName}" updated successfully.`, plan: updated };
  }

  async deletePlan(id: string, force = false) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
      include: { _count: { select: { licenses: true, subscriptions: true, payments: true } } }
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({ where: { planId: id }, data: { planId: null } });
      if (force) {
        await tx.license.deleteMany({ where: { planId: id } });
        await tx.subscription.deleteMany({ where: { planId: id } });
      }
      await tx.subscriptionPlan.delete({ where: { id } });
    });

    return { success: true, message: `Subscription plan "${plan.planName}" deleted successfully.` };
  }

  async updateLicense(idOrLicId: string, dto: any) {
    const lic = await this.prisma.license.findFirst({
      where: { OR: [{ id: idOrLicId }, { licenseId: idOrLicId }] }
    });
    if (!lic) throw new NotFoundException('License not found');

    const newExpiry = dto.expiryDate ? new Date(dto.expiryDate) : undefined;
    const graceDays = dto.gracePeriodDays !== undefined ? Number(dto.gracePeriodDays) : lic.gracePeriodDays;
    const newGrace = newExpiry ? new Date(newExpiry.getTime() + graceDays * 86400000) : undefined;

    const updated = await this.prisma.license.update({
      where: { id: lic.id },
      data: {
        ...(dto.planId ? { planId: dto.planId } : {}),
        ...(dto.businessType ? { businessType: dto.businessType } : {}),
        ...(dto.status ? { status: dto.status } : {}),
        ...(newExpiry ? { expiryDate: newExpiry } : {}),
        ...(newGrace ? { graceEndDate: newGrace } : {}),
        ...(dto.gracePeriodDays !== undefined ? { gracePeriodDays: graceDays } : {}),
        ...(dto.maxBranches !== undefined ? { maxBranches: Math.max(1, Number(dto.maxBranches) || 1) } : {}),
        ...(dto.maxDevices !== undefined ? { maxDevices: Math.max(1, Number(dto.maxDevices) || 1) } : {}),
        ...(dto.maxUsers !== undefined ? { maxUsers: Math.max(1, Number(dto.maxUsers) || 1) } : {})
      }
    });

    const effectiveNextStatus = String(updated.status || 'ACTIVE').toUpperCase();
    const isNowExpired = effectiveNextStatus === 'EXPIRED' || new Date() > new Date(updated.expiryDate);
    const syncTenantStatus =
      effectiveNextStatus === 'SUSPENDED'
        ? TenantStatus.SUSPENDED
        : effectiveNextStatus === 'REVOKED'
        ? TenantStatus.REVOKED
        : isNowExpired
        ? TenantStatus.EXPIRED
        : TenantStatus.ACTIVE;

    if (isNowExpired && updated.status === 'ACTIVE') {
      await this.prisma.license.update({
        where: { id: updated.id },
        data: { status: 'EXPIRED' }
      });
    }

    await this.prisma.tenant.update({
      where: { id: updated.tenantId },
      data: { status: syncTenantStatus }
    });
    await this.syncTenantSubscriptionRealtime(updated.tenantId);

    return { success: true, message: `License ${updated.licenseKey} updated successfully.`, license: updated };
  }

  async deleteLicense(idOrLicId: string) {
    const lic = await this.prisma.license.findFirst({
      where: { OR: [{ id: idOrLicId }, { licenseId: idOrLicId }] }
    });
    if (!lic) throw new NotFoundException('License not found');

    await this.prisma.license.delete({ where: { id: lic.id } });
    const remaining = await this.prisma.license.count({
      where: { tenantId: lic.tenantId, status: 'ACTIVE', expiryDate: { gt: new Date() } }
    });
    if (remaining === 0) {
      await this.prisma.tenant.update({
        where: { id: lic.tenantId },
        data: { status: TenantStatus.EXPIRED }
      });
    }
    await this.syncTenantSubscriptionRealtime(lic.tenantId);
    return { success: true, message: `License ${lic.licenseKey} deleted permanently.` };
  }

  async updateDevice(id: string, dto: any) {
    const dev = await this.prisma.device.findUnique({ where: { id } });
    if (!dev) throw new NotFoundException('Device not found');

    const updated = await this.prisma.device.update({
      where: { id },
      data: {
        ...(dto.deviceName !== undefined ? { deviceName: String(dto.deviceName).trim() } : {}),
        ...(dto.deviceType !== undefined ? { deviceType: String(dto.deviceType).trim() } : {}),
        ...(dto.operatingSystem !== undefined ? { operatingSystem: dto.operatingSystem || null } : {}),
        ...(dto.browser !== undefined ? { browser: dto.browser || null } : {}),
        ...(dto.ipAddress !== undefined ? { ipAddress: dto.ipAddress || null } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {})
      }
    });

    return { success: true, message: `Hardware terminal "${updated.deviceName}" updated.`, device: updated };
  }

  async deleteDevice(id: string) {
    const dev = await this.prisma.device.findUnique({ where: { id } });
    if (!dev) throw new NotFoundException('Device not found');

    await this.prisma.device.delete({ where: { id } });
    return { success: true, message: `Hardware terminal "${dev.deviceName}" deleted.` };
  }

  async updatePayment(id: string, dto: any) {
    const existing = await this.prisma.payment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payment record not found');

    const amount = dto.amount !== undefined ? Number(dto.amount) : Number(existing.amount);
    const gstRate = dto.gstRate !== undefined ? Number(dto.gstRate) : Number(existing.gstRate || 18);
    const baseAmount = Math.round((amount / (1 + gstRate / 100)) * 100) / 100;
    const totalGst = Math.round((amount - baseAmount) * 100) / 100;

    const updated = await this.prisma.payment.update({
      where: { id },
      data: {
        ...(dto.amount !== undefined || dto.gstRate !== undefined
          ? {
              amount,
              gstRate,
              baseAmount,
              cgst: Math.round((totalGst / 2) * 100) / 100,
              sgst: Math.round((totalGst / 2) * 100) / 100
            }
          : {}),
        ...(dto.paymentMode !== undefined ? { paymentMode: dto.paymentMode } : {}),
        ...(dto.paymentStatus !== undefined ? { paymentStatus: dto.paymentStatus } : {}),
        ...(dto.bankReferenceNumber !== undefined ? { bankReferenceNumber: dto.bankReferenceNumber || null } : {}),
        ...(dto.invoiceNumber !== undefined ? { invoiceNumber: dto.invoiceNumber || null } : {}),
        ...(dto.customerGstin !== undefined ? { customerGstin: dto.customerGstin || null } : {}),
        ...(dto.sacCode !== undefined ? { sacCode: dto.sacCode } : {}),
        ...(dto.approvalNotes !== undefined ? { approvalNotes: dto.approvalNotes || null } : {})
      }
    });

    return { success: true, message: `Payment ${updated.paymentReference} updated successfully.`, payment: updated };
  }

  async deletePayment(id: string) {
    const existing = await this.prisma.payment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payment record not found');

    await this.prisma.payment.delete({ where: { id } });
    return { success: true, message: `Payment ${existing.paymentReference} deleted permanently.` };
  }

  async updateSubAdmin(id: string, dto: any) {
    const existing = await this.prisma.subAdmin.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Sub-Admin not found');

    const data: any = {};
    if (dto.fullName !== undefined) data.fullName = String(dto.fullName).trim();
    if (dto.email !== undefined) {
      const nextEmail = String(dto.email).trim().toLowerCase();
      if (nextEmail !== existing.email) {
        const dup = await this.prisma.subAdmin.findUnique({ where: { email: nextEmail } });
        if (dup) throw new BadRequestException(`Email "${nextEmail}" is already assigned to another officer.`);
      }
      data.email = nextEmail;
    }
    if (dto.phone !== undefined) data.phone = dto.phone || null;
    if (dto.role !== undefined || dto.subAdminRole !== undefined) {
      data.role = this.normalizeSubAdminRole(dto.role || dto.subAdminRole);
    }
    if (dto.permissionScopes !== undefined) {
      data.permissionScopes = this.sanitizeSubAdminScopes(dto.permissionScopes);
    }
    if (dto.isActive !== undefined) data.isActive = Boolean(dto.isActive);
    if (dto.twoFactorEnabled !== undefined) data.twoFactorEnabled = Boolean(dto.twoFactorEnabled);
    if (dto.password && String(dto.password).trim().length > 0) {
      const cleanPwd = String(dto.password).trim();
      if (cleanPwd.length < 6) {
        throw new BadRequestException('New password must be at least 6 characters.');
      }
      data.passwordHash = await bcrypt.hash(cleanPwd, 10);
    }

    const updated = await this.prisma.subAdmin.update({ where: { id }, data });
    await this.recordSubAdminAudit('UPDATE_SUB_ADMIN', {
      subAdminId: id,
      email: updated.email,
      role: updated.role,
      isActive: updated.isActive
    });

    return {
      success: true,
      message: `Sub-Admin "${updated.fullName}" updated successfully.`,
      subAdmin: this.serializeSubAdmin(updated, 0)
    };
  }

  async updateTrialApplication(id: string, dto: any) {
    const existing = await this.prisma.trialApplication.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Trial application not found');

    const updated = await this.prisma.trialApplication.update({
      where: { id },
      data: {
        ...(dto.storeName !== undefined ? { storeName: String(dto.storeName).trim() } : {}),
        ...(dto.ownerName !== undefined ? { ownerName: String(dto.ownerName).trim() } : {}),
        ...(dto.email !== undefined ? { email: String(dto.email).trim().toLowerCase() } : {}),
        ...(dto.phone !== undefined ? { phone: String(dto.phone).trim() } : {}),
        ...(dto.businessType !== undefined ? { businessType: dto.businessType } : {}),
        ...(dto.city !== undefined ? { city: dto.city || null } : {}),
        ...(dto.state !== undefined ? { state: dto.state || null } : {}),
        ...(dto.pincode !== undefined ? { pincode: dto.pincode || null } : {}),
        ...(dto.drugLicenseNo !== undefined ? { drugLicenseNo: dto.drugLicenseNo || null } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin || null } : {}),
        ...(dto.requestedDays !== undefined ? { requestedDays: Math.max(1, Number(dto.requestedDays) || 7) } : {}),
        ...(dto.isPaidTrial !== undefined ? { isPaidTrial: Boolean(dto.isPaidTrial) } : {}),
        ...(dto.trialFee !== undefined ? { trialFee: Number(dto.trialFee) || 0 } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.adminNotes !== undefined ? { adminNotes: dto.adminNotes || null } : {})
      }
    });

    return { success: true, message: `Application ${updated.applicationNumber} updated.`, application: updated };
  }

  async deleteTrialApplication(id: string) {
    const existing = await this.prisma.trialApplication.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Trial application not found');

    await this.prisma.trialApplication.delete({ where: { id } });
    return { success: true, message: `Application ${existing.applicationNumber} deleted.` };
  }

  async updateSupportTicket(id: string, dto: any) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support ticket not found');

    const updated = await this.prisma.supportTicket.update({
      where: { id },
      data: {
        ...(dto.subject !== undefined ? { subject: String(dto.subject).trim() } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.status !== undefined
          ? {
              status: dto.status,
              resolvedAt: dto.status === 'RESOLVED' || dto.status === 'CLOSED' ? new Date() : null
            }
          : {}),
        ...(dto.contactPerson !== undefined ? { contactPerson: dto.contactPerson || null } : {})
      }
    });

    return { success: true, message: `Support ticket ${updated.ticketNumber} updated.`, ticket: updated };
  }

  async deleteSupportTicket(id: string) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support ticket not found');

    await this.prisma.supportTicket.delete({ where: { id } });
    return { success: true, message: `Support ticket ${existing.ticketNumber} deleted.` };
  }

  async updateBroadcast(id: string, dto: any) {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Broadcast record not found');

    const updated = await this.prisma.notification.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: String(dto.title).trim() } : {}),
        ...(dto.message !== undefined ? { message: String(dto.message).trim() } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {})
      }
    });

    return { success: true, message: 'Broadcast updated successfully.', broadcast: updated };
  }

  async deleteBroadcast(id: string) {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Broadcast record not found');

    await this.prisma.notification.delete({ where: { id } });
    return { success: true, message: 'Broadcast removed successfully.' };
  }

  async updateMasterMedicine(id: string, dto: any) {
    const existing = await this.prisma.medicine.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Master medicine not found');

    const mrp = dto.mrp !== undefined ? Number(dto.mrp) : Number(existing.mrp);
    const updated = await this.prisma.medicine.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: String(dto.name).trim() } : {}),
        ...(dto.genericName !== undefined ? { genericName: dto.genericName || null } : {}),
        ...(dto.brand !== undefined ? { brand: dto.brand || null } : {}),
        ...(dto.manufacturer !== undefined ? { manufacturer: dto.manufacturer || null } : {}),
        ...(dto.composition !== undefined ? { composition: dto.composition || null } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.salt !== undefined ? { salt: dto.salt || null } : {}),
        ...(dto.hsnCode !== undefined ? { hsnCode: dto.hsnCode } : {}),
        ...(dto.gstRate !== undefined ? { gstRate: Number(dto.gstRate) } : {}),
        ...(dto.mrp !== undefined ? { mrp } : {}),
        ...(dto.purchasePrice !== undefined ? { purchasePrice: Number(dto.purchasePrice) } : {}),
        ...(dto.sellingPrice !== undefined ? { sellingPrice: Number(dto.sellingPrice) } : {}),
        ...(dto.prescriptionCategory !== undefined ? { prescriptionCategory: dto.prescriptionCategory } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
        ...(dto.targetSector !== undefined ? { barcode: `SEC:${dto.targetSector}`, status: `SEC:${dto.targetSector}` } : {})
      }
    });

    return { success: true, message: `Master formulation "${updated.name}" updated.`, medicine: updated };
  }

  async updateSoftwareRelease(id: string, dto: any) {
    const existing = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!existing || existing.action !== 'PLATFORM_RELEASE_PUBLISHED') {
      throw new NotFoundException('Release record not found');
    }

    const prev: any = typeof existing.details === 'object' && existing.details ? existing.details : {};
    const changelog = Array.isArray(dto.changelog)
      ? dto.changelog.filter(Boolean)
      : dto.features !== undefined || typeof dto.changelog === 'string'
        ? String(dto.features || dto.changelog || '')
            .split(/\r?\n/)
            .map((s: string) => s.trim())
            .filter(Boolean)
        : prev.changelog || [];

    const nextDetails = {
      ...prev,
      ...(dto.version !== undefined ? { version: String(dto.version).replace(/^v/i, '').trim() } : {}),
      ...(dto.channel !== undefined ? { channel: dto.channel } : {}),
      ...(dto.title !== undefined ? { title: String(dto.title).trim() } : {}),
      ...(dto.releaseDate !== undefined ? { releaseDate: dto.releaseDate } : {}),
      ...(dto.downloadUrl !== undefined ? { downloadUrl: String(dto.downloadUrl).trim() } : {}),
      ...(dto.mandatory !== undefined ? { mandatory: Boolean(dto.mandatory) } : {}),
      changelog
    };

    const updated = await this.prisma.auditLog.update({
      where: { id },
      data: { details: nextDetails }
    });

    return { success: true, message: `Release v${nextDetails.version} updated.`, release: { id: updated.id, ...nextDetails } };
  }

  async deleteSoftwareRelease(id: string) {
    const existing = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!existing || existing.action !== 'PLATFORM_RELEASE_PUBLISHED') {
      throw new NotFoundException('Release record not found');
    }
    await this.prisma.auditLog.delete({ where: { id } });
    return { success: true, message: 'Software release entry deleted.' };
  }

  async updateWebhook(id: string, dto: any) {
    const existing = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!existing || existing.module !== 'WEBHOOKS') {
      throw new NotFoundException('Webhook configuration not found');
    }

    const prev: any = typeof existing.details === 'object' && existing.details ? existing.details : {};
    const events =
      dto.events !== undefined
        ? Array.isArray(dto.events)
          ? dto.events
          : String(dto.events)
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
        : prev.events;

    const nextDetails = {
      ...prev,
      ...(dto.name !== undefined ? { name: String(dto.name).trim() } : {}),
      ...(dto.targetUrl !== undefined ? { targetUrl: String(dto.targetUrl).trim() } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.retryPolicy !== undefined ? { retryPolicy: dto.retryPolicy } : {}),
      events
    };

    const updated = await this.prisma.auditLog.update({
      where: { id },
      data: { details: nextDetails }
    });

    return { success: true, message: `Webhook "${nextDetails.name}" updated.`, webhook: { id: updated.id, ...nextDetails } };
  }

  async deleteWebhook(id: string) {
    const existing = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!existing || existing.module !== 'WEBHOOKS') {
      throw new NotFoundException('Webhook configuration not found');
    }
    await this.prisma.auditLog.delete({ where: { id } });
    return { success: true, message: 'Webhook endpoint removed permanently.' };
  }

  async deleteAuditLog(id: string) {
    const existing = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Audit log entry not found');

    await this.prisma.auditLog.delete({ where: { id } });
    return { success: true, message: 'Audit log entry deleted.' };
  }
}
