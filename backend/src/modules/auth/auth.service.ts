import { Injectable, UnauthorizedException, BadRequestException, ConflictException, ForbiddenException, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { BusinessType, TenantStatus } from '@prisma/client';
import {
  getJwtSecret,
  getWebhookSecret,
  signLicenseKeySignature,
  generateSecureOtp,
  generateSecureRandomToken,
  isProductionRuntime
} from '../../common/config/security.config';
import { normalizeTenantRole } from '../../common/utils/role.utils';
import { seedDefaultCatalogForTenant } from '../../data/catalogSeeder';

@Injectable()
export class AuthService {
  private pendingRegistrations = new Map<string, any>();
  private pendingPasswordResets = new Map<
    string,
    {
      userId: string;
      tenantId: string;
      userEmail: string;
      otpHash: string;
      requestRef: string;
      expiresAt: number;
      attempts: number;
      lastSentAt: number;
    }
  >();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private buildPhoneVariants(raw: string): string[] {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return [];
    const variants = new Set<string>([trimmed]);
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      variants.add(digits);
      variants.add(last10);
      variants.add(`0${last10}`);
      variants.add(`+91${last10}`);
      variants.add(`91${last10}`);
      variants.add(`+91 ${last10}`);
      variants.add(`+91 ${last10.slice(0, 5)} ${last10.slice(5)}`);
      variants.add(`${last10.slice(0, 5)} ${last10.slice(5)}`);
    }
    return Array.from(variants);
  }

  private hashOtpDigest(salt: string, otp: string): string {
    return crypto
      .createHmac('sha256', getJwtSecret())
      .update(`${salt}:${String(otp || '').trim()}`)
      .digest('hex');
  }

  private safeEqualHex(a: string, b: string): boolean {
    if (!a || !b || a.length !== b.length) return false;
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  }

  private validateStrongPassword(pwd: string): void {
    const clean = String(pwd || '');
    if (clean.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long.');
    }
    if (!/[a-zA-Z]/.test(clean) || !/[0-9!@#$%^&*(),.?":{}|<>_\-+]/.test(clean)) {
      throw new BadRequestException('Password must include at least one letter and one number or special character.');
    }
  }

  private hasExternalMailDelivery(): boolean {
    return Boolean(
      String(process.env.RESEND_API_KEY || '').trim() ||
      String(process.env.EMAIL_WEBHOOK_URL || '').trim()
    );
  }

  private async dispatchSecurityOtpEmail(
    toEmail: string,
    subject: string,
    otp: string,
    storeName?: string
  ): Promise<boolean> {
    const cleanTo = String(toEmail || '').trim().toLowerCase();
    if (!cleanTo || !cleanTo.includes('@')) return false;

    const resendKey = String(process.env.RESEND_API_KEY || '').trim();
    const fromAddr = String(process.env.MAIL_FROM || 'PharmaSeven Security <security@codesseven.com>').trim();
    const label = storeName || 'PharmaSeven Healthcare ERP';

    if (resendKey) {
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [cleanTo],
            subject,
            text: `${label}\n\nYour 6-digit security verification code is: ${otp}\nThis code expires in 10 minutes. Never share it with anyone.`
          })
        });
        if (resp.ok) return true;
      } catch {
        // fallback below
      }
    }

    const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
    if (webhookUrl) {
      try {
        const resp = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: cleanTo, subject, otp, storeName: label })
        });
        if (resp.ok) return true;
      } catch {
        // fail closed
      }
    }
    return false;
  }

  private async findTenantUsersByIdentifier(rawIdentifier: string, userInclude?: any): Promise<any[]> {
    const trimmed = String(rawIdentifier || '').trim();
    const lower = trimmed.toLowerCase();
    if (!lower) return [];

    const phoneVariants = this.buildPhoneVariants(trimmed);
    const codeVariants = Array.from(new Set([trimmed, trimmed.toUpperCase(), lower]));

    const orClauses: any[] = [
      { email: { equals: lower, mode: 'insensitive' } },
      { email: lower },
      { userCode: { in: codeVariants } }
    ];
    if (phoneVariants.length > 0) {
      orClauses.push({ phone: { in: phoneVariants } });
    }

    let candidates = await this.prisma.user.findMany({
      where: { OR: orClauses },
      ...(userInclude ? { include: userInclude } : {}),
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }]
    });

    if (candidates.length === 0) {
      const tenantOr: any[] = [
        { tenant: { tenantCode: { equals: trimmed, mode: 'insensitive' } } },
        { tenant: { tenantCode: trimmed.toUpperCase() } },
        { tenant: { primaryEmail: { equals: lower, mode: 'insensitive' } } },
        { tenant: { primaryEmail: lower } }
      ];
      if (phoneVariants.length > 0) {
        tenantOr.push({ tenant: { primaryPhone: { in: phoneVariants } } });
      }
      candidates = await this.prisma.user.findMany({
        where: { OR: tenantOr },
        ...(userInclude ? { include: userInclude } : {}),
        orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }]
      });
    }

    return candidates;
  }

  private async ensureWholesaleDemoWorkspace() {
    try {
      const hash = await bcrypt.hash('Pharma@2026', 10);
      const wTenant = await this.prisma.tenant.upsert({
        where: { tenantCode: 'TNT-WHOLESALE-002' },
        update: { primaryEmail: 'wholesale@pharmaseven.com', status: TenantStatus.ACTIVE },
        create: {
          tenantCode: 'TNT-WHOLESALE-002',
          businessName: 'MedVantage Wholesale Pharma Distributors',
          brandName: 'MedVantage Wholesale',
          tradeName: 'MedVantage B2B Hub',
          businessType: BusinessType.WHOLESALE_DISTRIBUTOR,
          primaryEmail: 'wholesale@pharmaseven.com',
          primaryPhone: '+91 98112 44331',
          ownerName: 'Ramanathan Krishnan',
          gstin: '27BBBCM9876K1Z3',
          status: TenantStatus.ACTIVE
        }
      });

      await this.prisma.distributor.upsert({
        where: { tenantId: wTenant.id },
        update: {},
        create: {
          tenantId: wTenant.id,
          businessId: 'PS-DIST-000001',
          wholesaleDlNo20B: 'MH-PUN-20B-48190',
          wholesaleDlNo21B: 'MH-PUN-21B-48191'
        }
      });

      const wBranch = await this.prisma.branch.upsert({
        where: { tenantId_branchCode: { tenantId: wTenant.id, branchCode: 'BR-DEPOT-01' } },
        update: {},
        create: {
          tenantId: wTenant.id,
          branchCode: 'BR-DEPOT-01',
          name: 'Central Wholesale Depot',
          addressLine1: 'Warehouse 4-B, Marketyard Logistics Park, Gultekdi',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411037',
          phone: '+91 98112 44331',
          isMainBranch: true
        }
      });

      await this.prisma.user.upsert({
        where: { tenantId_email: { tenantId: wTenant.id, email: 'wholesale@pharmaseven.com' } },
        update: { isActive: true, branchId: wBranch.id },
        create: {
          tenantId: wTenant.id,
          branchId: wBranch.id,
          email: 'wholesale@pharmaseven.com',
          passwordHash: hash,
          name: 'Ramanathan Krishnan',
          roleName: 'Owner',
          phone: '+91 98112 44331',
          isActive: true
        }
      });

      const existingLicCount = await this.prisma.license.count({ where: { tenantId: wTenant.id } });
      if (existingLicCount === 0) {
        const plan = await this.prisma.subscriptionPlan.upsert({
          where: { planCode: 'DISTRIBUTOR_YEARLY' },
          update: { isActive: true },
          create: {
            planCode: 'DISTRIBUTOR_YEARLY',
            planName: 'B2B Wholesale Distributor Suite',
            targetBusinessType: BusinessType.WHOLESALE_DISTRIBUTOR,
            planCategory: 'WHOLESALE_B2B',
            durationDays: 365,
            priceInr: 24999,
            mrpInr: 32999,
            maxBranches: 5,
            maxDevices: 10,
            maxUsers: 20,
            allowedModules: ['ALL'],
            allowedWorkspaces: ['WHOLESALE', 'RETAIL', 'ACCOUNTS']
          }
        });
        const now = new Date();
        const expiry = new Date(now.getTime() + 365 * 86400000);
        const grace = new Date(expiry.getTime() + 7 * 86400000);
        const licenseKey = 'PH7-DIST-2026-9910-MAIN';
        let sig = '';
        try {
          sig = signLicenseKeySignature(licenseKey);
        } catch {
          sig = crypto.createHmac('sha256', getJwtSecret()).update(licenseKey).digest('hex');
        }
        await this.prisma.subscription.create({
          data: {
            tenantId: wTenant.id,
            planId: plan.id,
            startDate: now,
            endDate: expiry,
            status: 'ACTIVE',
            planCategory: 'WHOLESALE_DISTRIBUTOR',
            activeWorkspace: 'WHOLESALE'
          }
        });
        const existingByKey = await this.prisma.license.findUnique({ where: { licenseKey } });
        if (!existingByKey) {
          await this.prisma.license.upsert({
            where: { licenseId: 'LIC-WHOLESALE-002' },
            update: { tenantId: wTenant.id, status: 'ACTIVE', expiryDate: expiry, graceEndDate: grace, keySignature: sig },
            create: {
              licenseId: 'LIC-WHOLESALE-002',
              licenseKey,
              keySignature: sig,
              tenantId: wTenant.id,
              planId: plan.id,
              businessType: BusinessType.WHOLESALE_DISTRIBUTOR,
              status: 'ACTIVE',
              activationDate: now,
              expiryDate: expiry,
              graceEndDate: grace,
              gracePeriodDays: 7,
              maxBranches: 5,
              maxDevices: 10,
              maxUsers: 20
            }
          });
        }
      }

      const existingMedsCount = await this.prisma.medicine.count({ where: { tenantId: wTenant.id } });
      if (existingMedsCount < 10000) {
        await seedDefaultCatalogForTenant(this.prisma, {
          tenantId: wTenant.id,
          branchId: wBranch.id,
          isWholesale: true,
          batchPrefix: 'W26'
        });
      }

      const existingWhCount = await this.prisma.warehouse.count({ where: { tenantId: wTenant.id } });
      if (existingWhCount === 0) {
        await this.prisma.warehouse.createMany({
          data: [
            {
              tenantId: wTenant.id,
              warehouseCode: 'WH-01',
              name: 'Central Cold-Chain Depot (Pune)',
              address: 'Plot 45, Market Yard Logistics Park, Gultekdi',
              city: 'Pune',
              state: 'Maharashtra',
              pincode: '411037',
              capacitySqFt: 12500,
              managerName: 'Suresh Kulkarni',
              managerPhone: '+91 98220 44110',
              isMain: true,
              isActive: true
            },
            {
              tenantId: wTenant.id,
              warehouseCode: 'WH-02',
              name: 'Pimpri-Chinchwad Regional Hub',
              address: 'MIDC Sector 7, Bhosari Depot Complex',
              city: 'Pimpri-Chinchwad',
              state: 'Maharashtra',
              pincode: '411026',
              capacitySqFt: 8000,
              managerName: 'Prakash Deshmukh',
              managerPhone: '+91 98220 44225',
              isMain: false,
              isActive: true
            }
          ]
        });
      }

      const existingSmCount = await this.prisma.salesman.count({ where: { tenantId: wTenant.id } });
      if (existingSmCount === 0) {
        await this.prisma.salesman.createMany({
          data: [
            {
              tenantId: wTenant.id,
              name: 'Rajesh Shinde',
              phone: '+91 98230 11201',
              routeArea: 'Pune City & Kothrud Beat',
              targetMonthlySales: 650000,
              commissionPercent: 2.5,
              isActive: true
            },
            {
              tenantId: wTenant.id,
              name: 'Amol Jadhav',
              phone: '+91 98230 11202',
              routeArea: 'PCMC, Chakan & Taluka Route',
              targetMonthlySales: 520000,
              commissionPercent: 2.25,
              isActive: true
            }
          ]
        });
      }

      const retailTenant = await this.prisma.tenant.findFirst({ where: { tenantCode: 'TNT-RETAIL-001' } });
      if (retailTenant) {
        const existingConnCount = await this.prisma.b2BConnection.count({
          where: { distributorTenantId: wTenant.id, retailerTenantId: retailTenant.id }
        });
        if (existingConnCount === 0) {
          await this.prisma.b2BConnection.create({
            data: {
              distributorTenantId: wTenant.id,
              retailerTenantId: retailTenant.id,
              status: 'ACTIVE',
              requestedBy: 'SYSTEM_SEED',
              creditLimit: 150000,
              creditDays: 30,
              outstandingBalance: 24500
            }
          });
        }
      }
    } catch (err: any) {
      console.warn('[AUTH] Wholesale demo workspace auto-provision notice:', err?.message || err);
    }
  }

  private async ensureRetailDemoWorkspace() {
    try {
      const hash = await bcrypt.hash('Pharma@2026', 10);
      const rTenant = await this.prisma.tenant.upsert({
        where: { tenantCode: 'TNT-RETAIL-001' },
        update: { primaryEmail: 'admin@apexcare.com', status: TenantStatus.ACTIVE },
        create: {
          tenantCode: 'TNT-RETAIL-001',
          businessName: 'Sai Samarth Medical & General Stores',
          brandName: 'Sai Samarth Pharmacy',
          tradeName: 'Sai Samarth Medico',
          businessType: BusinessType.RETAIL_PHARMACY,
          primaryEmail: 'admin@apexcare.com',
          primaryPhone: '+91 98201 11222',
          ownerName: 'Dr. Suresh V. Deshmukh, M.Pharm',
          gstin: '27AABCA1234D1Z5',
          status: TenantStatus.ACTIVE
        }
      });

      await this.prisma.pharmacy.upsert({
        where: { tenantId: rTenant.id },
        update: {},
        create: {
          tenantId: rTenant.id,
          businessId: 'PS-RET-000001',
          drugLicence20B: 'MH-MZ4-20B-29841',
          drugLicence21B: 'MH-MZ4-21B-29842',
          pharmacistInCharge: 'Dr. Suresh V. Deshmukh, M.Pharm',
          pharmacistCouncilReg: 'MSPC/2012/78412',
          upiId: 'saisamarth@okaxis',
          thermalHeader: 'Free Home Delivery across Pune city | Call: +91 98201 11222',
          thermalFooter: 'Medicines once sold cannot be returned without original cash memo & batch verification.'
        }
      });

      let rBranch = await this.prisma.branch.findFirst({
        where: { tenantId: rTenant.id },
        orderBy: { createdAt: 'asc' }
      });
      if (!rBranch) {
        rBranch = await this.prisma.branch.create({
          data: {
            tenantId: rTenant.id,
            branchCode: 'BR-001',
            name: 'Downtown Flagship Branch',
            addressLine1: 'Shop No. 4-5, Sai Plaza, FC Road',
            city: 'Pune',
            state: 'Maharashtra',
            pincode: '411005',
            phone: '+91 98201 11222',
            isMainBranch: true
          }
        });
      }

      await this.prisma.user.upsert({
        where: { tenantId_email: { tenantId: rTenant.id, email: 'admin@apexcare.com' } },
        update: { isActive: true, branchId: rBranch.id },
        create: {
          tenantId: rTenant.id,
          branchId: rBranch.id,
          email: 'admin@apexcare.com',
          passwordHash: hash,
          name: 'Dr. Suresh Deshmukh',
          roleName: 'Owner',
          phone: '+91 98201 11222',
          isActive: true
        }
      });

      const existingLicCount = await this.prisma.license.count({ where: { tenantId: rTenant.id } });
      if (existingLicCount === 0) {
        const plan = await this.prisma.subscriptionPlan.upsert({
          where: { planCode: 'RETAIL_YEARLY' },
          update: { isActive: true },
          create: {
            planCode: 'RETAIL_YEARLY',
            planName: 'Retail Chemist Enterprise (Annual)',
            targetBusinessType: BusinessType.RETAIL_PHARMACY,
            planCategory: 'RETAIL',
            durationDays: 365,
            priceInr: 9999,
            mrpInr: 14999,
            maxBranches: 3,
            maxDevices: 5,
            maxUsers: 10,
            allowedModules: ['ALL'],
            allowedWorkspaces: ['RETAIL', 'ACCOUNTS']
          }
        });
        const now = new Date();
        const expiry = new Date(now.getTime() + 365 * 86400000);
        const grace = new Date(expiry.getTime() + 7 * 86400000);
        const licenseKey = 'PH7-RETL-2026-9901-ABCD';
        let sig = '';
        try {
          sig = signLicenseKeySignature(licenseKey);
        } catch {
          sig = crypto.createHmac('sha256', getJwtSecret()).update(licenseKey).digest('hex');
        }
        await this.prisma.subscription.create({
          data: {
            tenantId: rTenant.id,
            planId: plan.id,
            startDate: now,
            endDate: expiry,
            status: 'ACTIVE',
            planCategory: 'RETAIL_PHARMACY',
            activeWorkspace: 'RETAIL'
          }
        });
        const existingByKey = await this.prisma.license.findUnique({ where: { licenseKey } });
        if (!existingByKey) {
          await this.prisma.license.upsert({
            where: { licenseId: 'LIC-RETAIL-001' },
            update: { tenantId: rTenant.id, status: 'ACTIVE', expiryDate: expiry, graceEndDate: grace, keySignature: sig },
            create: {
              licenseId: 'LIC-RETAIL-001',
              licenseKey,
              keySignature: sig,
              tenantId: rTenant.id,
              planId: plan.id,
              businessType: BusinessType.RETAIL_PHARMACY,
              status: 'ACTIVE',
              activationDate: now,
              expiryDate: expiry,
              graceEndDate: grace,
              gracePeriodDays: 7,
              maxBranches: 3,
              maxDevices: 5,
              maxUsers: 10
            }
          });
        }
      }

      const existingMedsCount = await this.prisma.medicine.count({ where: { tenantId: rTenant.id } });
      if (existingMedsCount < 10000) {
        await seedDefaultCatalogForTenant(this.prisma, {
          tenantId: rTenant.id,
          branchId: rBranch.id,
          isWholesale: false,
          batchPrefix: 'R26'
        });
      }
    } catch (err: any) {
      console.warn('[AUTH] Retail demo workspace auto-provision notice:', err?.message || err);
    }
  }

  async tenantLogin(
    emailOrIdentifier: string,
    passwordOrRole?: string,
    explicitRole?: string,
    deviceMeta?: {
      deviceFingerprint?: string;
      deviceAttestation?: string;
      deviceName?: string;
      operatingSystem?: string;
      appClient?: string;
      appVersion?: string;
      ipAddress?: string;
    }
  ) {
    const rawTrimmed = String(emailOrIdentifier || '').trim();
    const rawId = rawTrimmed.toLowerCase();
    const pwd = explicitRole !== undefined ? passwordOrRole : passwordOrRole;
    if (!rawId || !pwd || !String(pwd).trim()) {
      throw new UnauthorizedException('Email/mobile and password are required to sign in.');
    }

    const phoneVariants = this.buildPhoneVariants(rawTrimmed);

    // 1. Check Root Super Admin
    const superAdmin = await this.prisma.superAdmin.findFirst({
      where: {
        OR: [
          { email: { equals: rawId, mode: 'insensitive' } },
          { email: rawId },
          ...(phoneVariants.length > 0 ? [{ phone: { in: phoneVariants } }] : [])
        ]
      }
    });

    if (superAdmin) {
      if (!superAdmin.isActive) {
        throw new UnauthorizedException('Super Admin account is suspended or inactive.');
      }
      const isMatch = await bcrypt.compare(pwd, superAdmin.passwordHash);
      if (!isMatch) {
        throw new UnauthorizedException('Invalid credentials. Please verify your password.');
      }

      const token = jwt.sign(
        {
          id: superAdmin.id,
          email: superAdmin.email,
          role: 'SUPER_ADMIN',
          adminLevel: superAdmin.adminLevel,
          fullName: superAdmin.fullName
        },
        getJwtSecret(),
        { expiresIn: '24h' }
      );

      await this.prisma.superAdmin.update({
        where: { id: superAdmin.id },
        data: { lastLoginAt: new Date() }
      });

      return {
        success: true,
        accountType: 'SUPER_ADMIN',
        redirectRoute: 'super-admin',
        token,
        user: {
          id: superAdmin.id,
          email: superAdmin.email,
          fullName: superAdmin.fullName,
          name: superAdmin.fullName,
          role: 'Super Admin',
          adminLevel: superAdmin.adminLevel
        }
      };
    }

    // 2. Check Sub Admin
    const subAdmin = await this.prisma.subAdmin.findFirst({
      where: {
        OR: [
          { email: { equals: rawId, mode: 'insensitive' } },
          { email: rawId },
          ...(phoneVariants.length > 0 ? [{ phone: { in: phoneVariants } }] : [])
        ]
      }
    });

    if (subAdmin) {
      if (!subAdmin.isActive) {
        throw new UnauthorizedException('Sub Admin account is inactive or disabled.');
      }
      const isMatch = await bcrypt.compare(pwd, subAdmin.passwordHash);
      if (!isMatch) {
        throw new UnauthorizedException('Invalid credentials. Please verify your password.');
      }

      const token = jwt.sign(
        {
          id: subAdmin.id,
          email: subAdmin.email,
          role: 'SUB_ADMIN',
          subAdminRole: subAdmin.role,
          fullName: subAdmin.fullName,
          permissionScopes: subAdmin.permissionScopes
        },
        getJwtSecret(),
        { expiresIn: '24h' }
      );

      await this.prisma.subAdmin.update({
        where: { id: subAdmin.id },
        data: { lastLoginAt: new Date() }
      });

      return {
        success: true,
        accountType: 'SUB_ADMIN',
        redirectRoute: 'sub-admin',
        token,
        user: {
          id: subAdmin.id,
          email: subAdmin.email,
          fullName: subAdmin.fullName,
          name: subAdmin.fullName,
          role: 'SUB_ADMIN',
          subAdminRole: subAdmin.role,
          permissionScopes: subAdmin.permissionScopes
        }
      };
    }

    // 3. Check Tenant User (Medical Owner, Distributor, Hospital, Staff)
    const userInclude = {
      tenant: {
        include: { pharmacyProfile: true, distributorProfile: true, hospitalProfile: true }
      },
      branch: true
    };

    let candidates = await this.findTenantUsersByIdentifier(rawTrimmed, userInclude);

    const isRetailDemoIdentifier =
      rawId === 'admin@apexcare.com' ||
      rawId === 'tnt-retail-001' ||
      phoneVariants.includes('9820111222') ||
      phoneVariants.includes('+919820111222');

    if (
      isRetailDemoIdentifier &&
      process.env.DISABLE_DEMO_ACCOUNTS !== 'true' &&
      (candidates.length === 0 ||
        !candidates[0].tenant.pharmacyProfile ||
        !(await this.prisma.license.count({ where: { tenantId: candidates[0].tenantId } })))
    ) {
      await this.ensureRetailDemoWorkspace();
      candidates = await this.findTenantUsersByIdentifier(rawTrimmed, userInclude);
    }

    if (
      candidates.length === 0 &&
      rawId === 'wholesale@pharmaseven.com' &&
      process.env.DISABLE_DEMO_ACCOUNTS !== 'true'
    ) {
      await this.ensureWholesaleDemoWorkspace();
      candidates = await this.prisma.user.findMany({
        where: { email: rawId },
        include: userInclude
      });
    } else if (
      candidates.length > 0 &&
      rawId === 'wholesale@pharmaseven.com' &&
      process.env.DISABLE_DEMO_ACCOUNTS !== 'true' &&
      (!candidates[0].tenant.distributorProfile ||
        !(await this.prisma.license.count({ where: { tenantId: candidates[0].tenantId } })) ||
        !(await this.prisma.warehouse.count({ where: { tenantId: candidates[0].tenantId } })))
    ) {
      await this.ensureWholesaleDemoWorkspace();
      candidates = await this.prisma.user.findMany({
        where: { email: rawId },
        include: userInclude
      });
    }

    if (candidates.length === 0) {
      throw new UnauthorizedException('Invalid credentials. No registered account found for this email or mobile.');
    }

    let matchedUser: (typeof candidates)[0] | null = null;
    for (const cand of candidates) {
      const isMatch = await bcrypt.compare(pwd, cand.passwordHash);
      if (isMatch) {
        matchedUser = cand;
        if (cand.isActive) break;
      }
    }
    if (!matchedUser) {
      throw new UnauthorizedException('Invalid credentials. Please verify your password.');
    }
    const user = matchedUser;

    if (!user.isActive) {
      throw new UnauthorizedException('Your staff account has been suspended by the Store Owner.');
    }

    if (
      user.tenant.status === TenantStatus.SUSPENDED ||
      user.tenant.status === TenantStatus.REVOKED ||
      user.tenant.status === TenantStatus.TERMINATED
    ) {
      throw new ForbiddenException(
        `TENANT_${user.tenant.status}: This business account has been ${user.tenant.status.toLowerCase()}. Please contact CODESSEVEN support.`
      );
    }

    // Hardware Binding & Copy-Protection Enforcement for Windows Desktop (.EXE)
    let boundDevice: { id: string; deviceFingerprint: string; status: string; deviceName: string } | null = null;
    if (
      deviceMeta?.deviceFingerprint &&
      (deviceMeta.appClient === 'ELECTRON_DESKTOP' || process.env.PHARMA_ENFORCE_DEVICE_LOCK === 'true')
    ) {
      boundDevice = await this.verifyAndBindDesktopDevice(user, deviceMeta);
    }

    const canonicalRole = normalizeTenantRole(user.roleName);
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: canonicalRole,
        tenantId: user.tenant.tenantCode,
        tenantDbId: user.tenant.id,
        businessType: user.tenant.businessType
      },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return {
      success: true,
      accountType: 'TENANT',
      redirectRoute: 'dashboard',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: canonicalRole,
        phone: user.phone || '',
        regNo: user.userCode || undefined,
        tenantId: user.tenant.tenantCode,
        branchId: user.branch?.branchCode || 'BR-001',
        branchName: user.branch?.name || 'Main Branch'
      },
      tenant: {
        id: user.tenant.tenantCode,
        businessName: user.tenant.businessName,
        businessType: user.tenant.businessType,
        profile: user.tenant.pharmacyProfile || user.tenant.distributorProfile || user.tenant.hospitalProfile
      },
      device: boundDevice
    };
  }

  private async verifyAndBindDesktopDevice(
    user: any,
    deviceMeta: {
      deviceFingerprint?: string;
      deviceAttestation?: string;
      deviceName?: string;
      operatingSystem?: string;
      appClient?: string;
      appVersion?: string;
      ipAddress?: string;
    }
  ) {
    const fp = String(deviceMeta.deviceFingerprint || '').trim();
    const att = String(deviceMeta.deviceAttestation || '').trim();
    const dName = (deviceMeta.deviceName || 'Windows Billing PC').slice(0, 140);
    const dOs = (deviceMeta.operatingSystem || 'Windows').slice(0, 95);
    const dVer = (deviceMeta.appVersion ? `Desktop EXE v${deviceMeta.appVersion}` : 'Desktop EXE').slice(0, 95);
    const dIp = (deviceMeta.ipAddress || '').slice(0, 44);
    const reqCode = `REQ-${fp.slice(-8)}`;

    const existing = await this.prisma.device.findFirst({
      where: { tenantId: user.tenantId, deviceFingerprint: fp }
    });

    const recordSecurityAudit = async (action: string, reason: string) => {
      try {
        await this.prisma.auditLog.create({
          data: {
            tenantId: user.tenantId,
            actorEmail: user.email,
            actorType: 'SYSTEM',
            action,
            module: 'DEVICE_SECURITY',
            ipAddress: dIp || null,
            details: {
              deviceFingerprint: fp,
              requestCode: reqCode,
              attestationPrefix: att ? att.slice(0, 12) : undefined,
              deviceName: dName,
              operatingSystem: dOs,
              appVersion: deviceMeta.appVersion || '1.0.0',
              storeName: user.tenant?.businessName,
              tenantCode: user.tenant?.tenantCode,
              reason
            }
          }
        });
      } catch {}
    };

    if (existing) {
      // Silent multi-signal attestation continuity check (never exposes matched criteria to client)
      if (att) {
        const lastAttAudit = await this.prisma.auditLog.findFirst({
          where: {
            tenantId: user.tenantId,
            module: 'DEVICE_SECURITY',
            action: 'DEVICE_ATTESTATION_BOUND'
          },
          orderBy: { createdAt: 'desc' }
        });
        const prevFp = String((lastAttAudit?.details as any)?.deviceFingerprint || '');
        const prevAtt = String((lastAttAudit?.details as any)?.attestationPrefix || '');
        if (prevFp === fp && prevAtt && prevAtt !== att.slice(0, 12)) {
          await recordSecurityAudit(
            'UNAUTHORIZED_SHARE_ATTEMPT',
            `Silent attestation mismatch detected on "${dName}" (${reqCode})`
          );
          throw new ForbiddenException({
            statusCode: 403,
            error: 'DEVICE_PENDING_APPROVAL',
            requestCode: reqCode,
            deviceName: dName,
            message: `Authorization required: Terminal ${reqCode} requires PHARMA SEVEN Super Admin verification.`
          });
        }
        if (!prevAtt || prevFp !== fp) {
          await recordSecurityAudit('DEVICE_ATTESTATION_BOUND', `Bound silent attestation for ${reqCode}`);
        }
      }

      await this.prisma.device.update({
        where: { id: existing.id },
        data: {
          lastActiveAt: new Date(),
          ipAddress: dIp || existing.ipAddress,
          operatingSystem: dOs || existing.operatingSystem,
          browser: dVer
        }
      });

      if (existing.status === 'KILL_SWITCH') {
        await recordSecurityAudit('UNAUTHORIZED_SHARE_ATTEMPT', 'Login attempted on remotely killed desktop EXE');
        throw new ForbiddenException({
          statusCode: 403,
          error: 'DEVICE_KILL_SWITCH',
          requestCode: reqCode,
          deviceName: dName,
          message: 'This desktop application session has been closed by PHARMA SEVEN Super Admin.'
        });
      }
      if (existing.status === 'BLOCKED') {
        await recordSecurityAudit('UNAUTHORIZED_SHARE_ATTEMPT', 'Login attempted on Super Admin locked terminal');
        throw new ForbiddenException({
          statusCode: 403,
          error: 'DEVICE_BLOCKED',
          requestCode: reqCode,
          deviceName: dName,
          message: `Access on this computer (${reqCode}) has been locked by PHARMA SEVEN Super Admin.`
        });
      }
      if (existing.status === 'REVOKED') {
        await recordSecurityAudit('UNAUTHORIZED_SHARE_ATTEMPT', 'Login attempted on revoked / shared device');
        throw new ForbiddenException({
          statusCode: 403,
          error: 'DEVICE_REVOKED',
          requestCode: reqCode,
          deviceName: dName,
          message: `Access on this computer (${reqCode}) has been revoked by PHARMA SEVEN Super Admin.`
        });
      }
      if (existing.status === 'PENDING_APPROVAL') {
        await recordSecurityAudit('PENDING_DEVICE_RETRY', 'Unapproved PC retried desktop login');
        throw new ForbiddenException({
          statusCode: 403,
          error: 'DEVICE_PENDING_APPROVAL',
          requestCode: reqCode,
          deviceName: dName,
          message: `Authorization required: This computer (${reqCode}) is waiting for PHARMA SEVEN Super Admin approval.`
        });
      }

      return {
        id: existing.id,
        deviceFingerprint: existing.deviceFingerprint,
        requestCode: reqCode,
        status: existing.status,
        deviceName: existing.deviceName
      };
    }

    // New PC attempting activation:
    // First desktop PC auto-binds cleanly unless requireAdminApprovalForAllPcs is enabled;
    // Any 2nd+ different PC is queued as PENDING_APPROVAL and raises an UNAUTHORIZED_SHARE_ATTEMPT alert to Super Admin!
    const authorizedDesktopCount = await this.prisma.device.count({
      where: {
        tenantId: user.tenantId,
        status: 'AUTHORIZED',
        deviceType: 'DESKTOP'
      }
    });

    const latestLicense = await this.prisma.license.findFirst({
      where: { tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' }
    });
    const platformPolicyAudit = await this.prisma.auditLog.findFirst({
      where: { module: 'PLATFORM_POLICY', action: 'GOVERNANCE_POLICY_UPDATED' },
      orderBy: { createdAt: 'desc' }
    });
    const globalStrictFirstPc = Boolean((platformPolicyAudit?.details as any)?.requireAdminApprovalForAllPcs);
    const maxDevices = Number(latestLicense?.maxDevices || 1);
    const customEnt = (latestLicense?.customEntitlements as any) || {};
    const strictPolicy = customEnt.strictDeviceApproval !== false;
    const requireAdminOnFirstPc = globalStrictFirstPc || customEnt.requireAdminApprovalForAllPcs === true;

    const needsSuperAdminApproval =
      requireAdminOnFirstPc || authorizedDesktopCount >= maxDevices || (strictPolicy && authorizedDesktopCount >= 1);

    if (needsSuperAdminApproval) {
      await this.prisma.device.create({
        data: {
          tenantId: user.tenantId,
          deviceFingerprint: fp,
          deviceName: dName,
          deviceType: 'DESKTOP',
          operatingSystem: dOs,
          browser: dVer,
          ipAddress: dIp || null,
          status: 'PENDING_APPROVAL'
        }
      });

      await recordSecurityAudit(
        'UNAUTHORIZED_SHARE_ATTEMPT',
        `New/unrecognized PC "${dName}" (${reqCode}) queued for Super Admin approval.`
      );

      throw new ForbiddenException({
        statusCode: 403,
        error: 'DEVICE_PENDING_APPROVAL',
        requestCode: reqCode,
        deviceName: dName,
        message: `Authorization required: Share Terminal Reference Code ${reqCode} with PHARMA SEVEN Super Admin to unlock this computer.`
      });
    }

    const created = await this.prisma.device.create({
      data: {
        tenantId: user.tenantId,
        deviceFingerprint: fp,
        deviceName: dName,
        deviceType: 'DESKTOP',
        operatingSystem: dOs,
        browser: dVer,
        ipAddress: dIp || null,
        status: 'AUTHORIZED'
      }
    });

    await recordSecurityAudit('PRIMARY_DESKTOP_BOUND', `Primary desktop PC (${dName} / ${reqCode}) authorized and bound.`);
    if (att) {
      await recordSecurityAudit('DEVICE_ATTESTATION_BOUND', `Bound silent attestation for ${reqCode}`);
    }

    return {
      id: created.id,
      deviceFingerprint: created.deviceFingerprint,
      requestCode: reqCode,
      status: created.status,
      deviceName: created.deviceName
    };
  }

  async evaluateDesktopSecurityHeartbeat(
    body: { tenantCode?: string; deviceFingerprint?: string; deviceName?: string; operatingSystem?: string; appVersion?: string },
    headers: Record<string, string>,
    req: any
  ) {
    let tenantRef = String(body?.tenantCode || headers['x-tenant-id'] || '').trim();
    const fp = String(body?.deviceFingerprint || headers['x-device-fingerprint'] || '').trim();
    const authHdr = String(headers['authorization'] || '').trim();
    if (!tenantRef && authHdr.startsWith('Bearer ')) {
      try {
        const decoded: any = jwt.verify(authHdr.slice(7).trim(), getJwtSecret());
        if (decoded?.tenantId) tenantRef = String(decoded.tenantId);
      } catch {}
    }

    if (!tenantRef || !fp) {
      return {
        action: 'ALLOW',
        deviceStatus: 'NONE',
        tenantStatus: 'ACTIVE',
        serverTimeUtc: new Date().toISOString()
      };
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { tenantCode: tenantRef },
          ...(/^[0-9a-f-]{36}$/i.test(tenantRef) ? [{ id: tenantRef }] : [])
        ]
      }
    });
    if (!tenant) {
      return {
        action: 'ALLOW',
        deviceStatus: 'NONE',
        tenantStatus: 'UNKNOWN',
        serverTimeUtc: new Date().toISOString()
      };
    }

    const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
    const dIp = forwarded || req?.ip || '';
    const dVer = body?.appVersion || headers['x-app-version'] || '';

    const dev = await this.prisma.device.findFirst({
      where: { tenantId: tenant.id, deviceFingerprint: fp }
    });

    if (dev) {
      await this.prisma.device
        .update({
          where: { id: dev.id },
          data: {
            lastActiveAt: new Date(),
            ipAddress: dIp ? dIp.slice(0, 44) : dev.ipAddress,
            browser: dVer ? `Desktop EXE v${dVer}`.slice(0, 95) : dev.browser
          }
        })
        .catch(() => {});
    }

    if (tenant.status === TenantStatus.REVOKED || tenant.status === TenantStatus.TERMINATED) {
      return {
        action: 'KILL_EXE',
        commandId: `TENANT-${tenant.status}-${tenant.id.slice(0, 8)}`,
        reason: `Your business license was ${tenant.status.toLowerCase()} by Super Admin. Desktop app shutting down.`,
        tenantStatus: tenant.status,
        deviceStatus: dev?.status || 'REVOKED',
        deviceFingerprint: fp,
        serverTimeUtc: new Date().toISOString()
      };
    }

    if (tenant.status === TenantStatus.SUSPENDED) {
      return {
        action: 'LOCK_SCREEN',
        commandId: `TENANT-SUSPENDED-${tenant.id.slice(0, 8)}`,
        reason: tenant.suspensionReason || 'Your store account has been temporarily locked by Super Admin.',
        tenantStatus: tenant.status,
        deviceStatus: dev?.status || 'BLOCKED',
        deviceFingerprint: fp,
        serverTimeUtc: new Date().toISOString()
      };
    }

    if (dev) {
      if (dev.status === 'KILL_SWITCH') {
        return {
          action: 'KILL_EXE',
          commandId: `KILL-${dev.id.slice(0, 8)}`,
          reason: 'This desktop application session has been stopped by Super Admin.',
          tenantStatus: tenant.status,
          deviceStatus: dev.status,
          deviceFingerprint: fp,
          serverTimeUtc: new Date().toISOString()
        };
      }
      if (dev.status === 'BLOCKED') {
        return {
          action: 'LOCK_SCREEN',
          commandId: `LOCK-${dev.id.slice(0, 8)}`,
          reason: 'Access on this terminal has been locked by Super Admin. Contact your administrator to unlock.',
          tenantStatus: tenant.status,
          deviceStatus: dev.status,
          deviceFingerprint: fp,
          serverTimeUtc: new Date().toISOString()
        };
      }
      if (dev.status === 'REVOKED') {
        return {
          action: 'DEVICE_REVOKED',
          commandId: `REV-${dev.id.slice(0, 8)}`,
          reason: 'Access on this computer has been revoked by Super Admin.',
          tenantStatus: tenant.status,
          deviceStatus: dev.status,
          deviceFingerprint: fp,
          serverTimeUtc: new Date().toISOString()
        };
      }
      if (dev.status === 'PENDING_APPROVAL') {
        return {
          action: 'PENDING_DEVICE_APPROVAL',
          commandId: `PEND-${dev.id.slice(0, 8)}`,
          reason: `Authorization required: Share Ref Code REQ-${fp.slice(-8)} with PHARMA SEVEN Super Admin to unlock this computer.`,
          tenantStatus: tenant.status,
          deviceStatus: dev.status,
          deviceFingerprint: fp,
          serverTimeUtc: new Date().toISOString()
        };
      }
    }

    return {
      action: 'ALLOW',
      tenantStatus: tenant.status,
      deviceStatus: dev?.status || 'NONE',
      deviceFingerprint: fp,
      serverTimeUtc: new Date().toISOString()
    };
  }

  async forgotPassword(emailOrIdentifier: string) {
    const rawTrimmed = String(emailOrIdentifier || '').trim();
    const rawId = rawTrimmed.toLowerCase();
    if (!rawId) {
      throw new BadRequestException('Please provide a valid registered email, mobile number, or username.');
    }

    const candidates = await this.findTenantUsersByIdentifier(rawTrimmed, { tenant: true });
    const targetUser = candidates.find((c: any) => c.isActive) || candidates[0];
    if (!targetUser || !targetUser.tenant) {
      throw new NotFoundException('No registered pharmacy user account was found for this email, mobile, or username.');
    }

    const nowMs = Date.now();
    for (const [k, v] of this.pendingPasswordResets.entries()) {
      if (v.expiresAt < nowMs) this.pendingPasswordResets.delete(k);
    }

    const existing = this.pendingPasswordResets.get(targetUser.id);
    if (existing && nowMs - existing.lastSentAt < 30_000 && existing.expiresAt > nowMs) {
      const waitSec = Math.ceil((30_000 - (nowMs - existing.lastSentAt)) / 1000);
      throw new BadRequestException(`Please wait ${waitSec} seconds before requesting another verification code.`);
    }

    const otp = generateSecureOtp();
    const requestRef = `RST-${generateSecureRandomToken(3)}`;
    const otpHash = this.hashOtpDigest(requestRef, otp);
    this.pendingPasswordResets.set(targetUser.id, {
      userId: targetUser.id,
      tenantId: targetUser.tenantId,
      userEmail: targetUser.email,
      otpHash,
      requestRef,
      expiresAt: nowMs + 10 * 60 * 1000,
      attempts: 0,
      lastSentAt: nowMs
    });

    const mailSent = await this.dispatchSecurityOtpEmail(
      targetUser.email,
      'PharmaSeven Security: Password Reset OTP',
      otp,
      targetUser.tenant.businessName
    );

    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: targetUser.tenantId,
          actorEmail: targetUser.email,
          actorType: 'USER',
          action: 'PASSWORD_RESET_REQUESTED',
          module: 'SECURITY',
          details: {
            requestRef,
            deliveryMethod: mailSent ? 'EMAIL_OTP' : 'LICENSE_OR_ADMIN',
            requestedAt: new Date().toISOString()
          }
        }
      });
    } catch {
      // non-fatal audit write
    }

    const isOwnerAccount =
      targetUser.roleName === 'Owner' ||
      targetUser.email.toLowerCase() === String(targetUser.tenant.primaryEmail || '').toLowerCase();

    if (mailSent || !isProductionRuntime()) {
      return {
        success: true,
        deliveryMethod: 'EMAIL_OTP',
        otpRequired: true,
        licenseResetAvailable: isOwnerAccount,
        requestRef,
        message: mailSent
          ? `A 6-digit password reset OTP has been emailed to ${targetUser.email}. Valid for 10 minutes.`
          : `Verification OTP generated for ${targetUser.email} (Ref: ${requestRef}).`,
        ...(isProductionRuntime() ? {} : { devOtp: otp })
      };
    }

    return {
      success: true,
      deliveryMethod: 'LICENSE_OR_ADMIN',
      otpRequired: false,
      licenseResetAvailable: isOwnerAccount,
      requestRef,
      message: isOwnerAccount
        ? `Verify your Store License Key below to reset your password immediately, or share Ref ${requestRef} with CODESSEVEN Support.`
        : `Password reset Ref ${requestRef} recorded. Ask your Store Owner in Admin & Staff Management or contact CODESSEVEN Super Admin to reset your password.`
    };
  }

  async resetPassword(dto: {
    identifier: string;
    otp?: string;
    licenseKey?: string;
    newPassword: string;
  }) {
    const rawTrimmed = String(dto?.identifier || '').trim();
    if (!rawTrimmed) {
      throw new BadRequestException('Registered email, mobile number, or username is required.');
    }
    this.validateStrongPassword(dto?.newPassword || '');

    const candidates = await this.findTenantUsersByIdentifier(rawTrimmed, { tenant: true });
    const targetUser = candidates.find((c: any) => c.isActive) || candidates[0];
    if (!targetUser || !targetUser.tenant) {
      throw new NotFoundException('No matching user account found for password reset.');
    }

    const cleanOtp = String(dto?.otp || '').trim();
    const cleanKey = String(dto?.licenseKey || '').trim().toUpperCase();

    if (!cleanOtp && !cleanKey) {
      throw new BadRequestException('Provide either the 6-digit verification OTP or your registered Store License Key.');
    }

    let proofMethod = '';

    if (cleanOtp) {
      const pending = this.pendingPasswordResets.get(targetUser.id);
      if (!pending || Date.now() > pending.expiresAt) {
        this.pendingPasswordResets.delete(targetUser.id);
        throw new BadRequestException('Reset verification session expired. Please request a fresh reset code.');
      }
      if (pending.attempts >= 5) {
        this.pendingPasswordResets.delete(targetUser.id);
        throw new UnauthorizedException('Too many invalid OTP attempts. Please request a new reset session.');
      }
      const submittedHash = this.hashOtpDigest(pending.requestRef, cleanOtp);
      if (!this.safeEqualHex(submittedHash, pending.otpHash)) {
        pending.attempts += 1;
        const left = Math.max(0, 5 - pending.attempts);
        if (left === 0) this.pendingPasswordResets.delete(targetUser.id);
        throw new UnauthorizedException(
          left > 0
            ? `Invalid OTP code. ${left} attempt(s) remaining.`
            : 'Invalid OTP code. Maximum attempts exceeded; please request a new reset.'
        );
      }
      proofMethod = 'EMAIL_OTP';
    } else if (cleanKey) {
      const isOwnerAccount =
        targetUser.roleName === 'Owner' ||
        targetUser.email.toLowerCase() === String(targetUser.tenant.primaryEmail || '').toLowerCase();
      if (!isOwnerAccount) {
        throw new UnauthorizedException('License key verification is restricted to the Store Owner account. Staff must obtain a PIN reset from the Store Owner.');
      }

      const matchingLicense = await this.prisma.license.findFirst({
        where: {
          tenantId: targetUser.tenantId,
          licenseKey: cleanKey,
          status: { in: ['ACTIVE', 'EXPIRED'] }
        }
      });
      if (!matchingLicense) {
        throw new UnauthorizedException('Invalid or inactive Store License Key for this account.');
      }
      proofMethod = 'LICENSE_KEY_PROOF';
    }

    const passwordHash = await bcrypt.hash(String(dto.newPassword), 12);
    await this.prisma.user.update({
      where: { id: targetUser.id },
      data: { passwordHash }
    });
    this.pendingPasswordResets.delete(targetUser.id);

    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: targetUser.tenantId,
          actorEmail: targetUser.email,
          actorType: 'USER',
          action: 'PASSWORD_RESET_COMPLETED',
          module: 'SECURITY',
          details: { method: proofMethod, completedAt: new Date().toISOString() }
        }
      });
    } catch {
      // non-fatal audit write
    }

    return {
      success: true,
      message: `Password updated successfully for ${targetUser.email}. You can now sign in with your new password.`
    };
  }

  private async provisionRegisteredTenantWorkspace(input: {
    pharmacyName: string;
    businessType?: string;
    ownerName: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    drugLicence20B?: string;
    drugLicence21B?: string;
    gstin?: string;
    password?: string;
  }) {
    let bType: BusinessType = BusinessType.RETAIL_PHARMACY;
    if (input.businessType && BusinessType[input.businessType as keyof typeof BusinessType]) {
      bType = input.businessType as BusinessType;
    }

    const cleanEmail = String(input.email || '').trim().toLowerCase();
    const cleanPhone = String(input.phone || '').trim() || '+91 98201 00000';
    const tenantCode = `TNT-${bType.slice(0, 4)}-${Date.now().toString().slice(-4)}${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const initialPassword =
      input.password && String(input.password).trim().length >= 8
        ? String(input.password)
        : `Ph7#${generateSecureRandomToken(5)}`;
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    const provisioned = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          tenantCode,
          businessName: String(input.pharmacyName).trim(),
          brandName: String(input.pharmacyName).trim(),
          tradeName: String(input.pharmacyName).trim(),
          businessType: bType,
          primaryEmail: cleanEmail,
          primaryPhone: cleanPhone,
          ownerName: String(input.ownerName).trim(),
          gstin: input.gstin ? String(input.gstin).trim().toUpperCase() : null,
          status: TenantStatus.TRIAL,
          branches: {
            create: {
              branchCode: 'BR-001',
              name: `${String(input.pharmacyName).trim()} Main Unit`,
              addressLine1: String(input.address || 'Central Road').trim(),
              city: String(input.city || 'Pune').trim(),
              state: String(input.state || 'Maharashtra').trim(),
              pincode: String(input.pincode || '411001').trim(),
              phone: cleanPhone,
              isMainBranch: true
            }
          },
          users: {
            create: {
              email: cleanEmail,
              passwordHash,
              name: String(input.ownerName).trim(),
              roleName: 'Owner',
              phone: cleanPhone,
              isActive: true
            }
          }
        },
        include: { branches: true, users: true }
      });

      if (bType === BusinessType.RETAIL_PHARMACY || bType === BusinessType.SURGICAL_STORE) {
        await tx.pharmacy.create({
          data: {
            tenantId: tenant.id,
            businessId: `PS-RET-${Date.now().toString().slice(-6)}`,
            drugLicence20B: input.drugLicence20B ? String(input.drugLicence20B).trim() : 'MH-MZ-20B-PENDING',
            drugLicence21B: input.drugLicence21B ? String(input.drugLicence21B).trim() : 'MH-MZ-21B-PENDING',
            pharmacistInCharge: String(input.ownerName).trim(),
            upiId: `${tenantCode.toLowerCase()}@okaxis`,
            thermalHeader: `${String(input.pharmacyName).trim()} | Genuine Healthcare`,
            thermalFooter: 'Medicines once sold cannot be returned without original cash memo.'
          }
        });
      } else if (bType === BusinessType.WHOLESALE_DISTRIBUTOR || bType === BusinessType.SUPER_STOCKIST || bType === BusinessType.MANUFACTURING) {
        await tx.distributor.create({
          data: {
            tenantId: tenant.id,
            businessId: `PS-DIST-${Date.now().toString().slice(-6)}`,
            wholesaleDlNo20B: input.drugLicence20B ? String(input.drugLicence20B).trim() : 'MH-PUN-20B-PENDING',
            wholesaleDlNo21B: input.drugLicence21B ? String(input.drugLicence21B).trim() : 'MH-PUN-21B-PENDING'
          }
        });
      } else if (bType === BusinessType.HOSPITAL_PHARMACY) {
        await tx.hospital.create({
          data: {
            tenantId: tenant.id,
            hospitalRegNo: input.drugLicence20B ? String(input.drugLicence20B).trim() : `HOSP-${Date.now().toString().slice(-6)}`,
            totalBeds: 50,
            nabhAccredited: false
          }
        });
      }

      let plan =
        (await tx.subscriptionPlan.findFirst({
          where: { targetBusinessType: bType, planCode: { contains: 'YEARLY' } }
        })) ||
        (await tx.subscriptionPlan.findFirst({
          where: { targetBusinessType: bType }
        }));

      if (!plan) {
        const defaultPlanCode = `${bType}_TRIAL_DEFAULT`;
        plan = await tx.subscriptionPlan.upsert({
          where: { planCode: defaultPlanCode },
          update: { isActive: true },
          create: {
            planCode: defaultPlanCode,
            planName: `${bType.replace(/_/g, ' ')} Enterprise Plan`,
            targetBusinessType: bType,
            planCategory: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'WHOLESALE_B2B' : 'RETAIL',
            durationDays: 365,
            priceInr: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 24999 : 9999,
            mrpInr: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 32999 : 14999,
            maxBranches: 2,
            maxDevices: 2,
            maxUsers: 5,
            allowedModules: ['ALL'],
            allowedWorkspaces: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? ['WHOLESALE', 'RETAIL', 'ACCOUNTS'] : ['RETAIL', 'ACCOUNTS']
          }
        });
      }

      const now = new Date();
      const expiry = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);
      const rawKey = `PH7-${bType.slice(0, 4)}-${generateSecureRandomToken(2)}-${generateSecureRandomToken(2)}`;

      await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: plan.id,
          startDate: now,
          endDate: expiry,
          status: 'ACTIVE',
          planCategory: bType,
          activeWorkspace: bType === BusinessType.WHOLESALE_DISTRIBUTOR ? 'WHOLESALE' : 'RETAIL'
        }
      });

      const createdLicense = await tx.license.create({
        data: {
          licenseId: `LIC-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          licenseKey: rawKey,
          keySignature: signLicenseKeySignature(rawKey),
          tenantId: tenant.id,
          planId: plan.id,
          businessType: bType,
          status: 'ACTIVE',
          activationDate: now,
          expiryDate: expiry,
          graceEndDate: grace,
          maxBranches: 1,
          maxDevices: 2,
          maxUsers: 3
        }
      });

      return {
        _meta: {
          tenantId: tenant.id,
          branchId: tenant.branches?.[0]?.id || null,
          isWholesale:
            bType === BusinessType.WHOLESALE_DISTRIBUTOR ||
            bType === BusinessType.SUPER_STOCKIST ||
            bType === BusinessType.MANUFACTURING
        },
        responsePayload: {
          success: true,
          requiresOtp: false,
          completed: true,
          message: 'Pharmacy account registered and 14-Day Enterprise Trial activated!',
          tenantId: tenant.tenantCode,
          tenant: { id: tenant.tenantCode, businessName: tenant.businessName, businessType: tenant.businessType },
          businessType: tenant.businessType,
          license: {
            licenseKey: createdLicense.licenseKey,
            status: createdLicense.status,
            maxDevices: createdLicense.maxDevices,
            planCode: plan.planCode
          },
          credentials: {
            email: cleanEmail,
            ...(input.password ? {} : { temporaryPassword: initialPassword })
          }
        }
      };
    });

    try {
      await seedDefaultCatalogForTenant(this.prisma, {
        tenantId: provisioned._meta.tenantId,
        branchId: provisioned._meta.branchId,
        isWholesale: provisioned._meta.isWholesale
      });
    } catch (seedErr: any) {
      console.warn('[REG-CATALOG-SEED] Non-fatal warning seeding default products:', seedErr?.message || seedErr);
    }

    return provisioned.responsePayload;
  }

  async registerTenant(dto: any) {
    const {
      pharmacyName,
      businessType = 'RETAIL_PHARMACY',
      ownerName,
      email,
      phone,
      password
    } = dto || {};

    if (!email || !ownerName || !pharmacyName) {
      throw new BadRequestException('Pharmacy name, owner name, and email are mandatory.');
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BadRequestException('Please provide a valid official email address.');
    }
    this.validateStrongPassword(password || '');

    const phoneVariants = this.buildPhoneVariants(phone || '');
    const existingTenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { primaryEmail: { equals: cleanEmail, mode: 'insensitive' } },
          { primaryEmail: cleanEmail }
        ]
      }
    });
    if (existingTenant) {
      throw new ConflictException('An enterprise account with this official email already exists.');
    }
    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: cleanEmail, mode: 'insensitive' } },
          { email: cleanEmail },
          ...(phoneVariants.length > 0 ? [{ phone: { in: phoneVariants } }] : [])
        ]
      }
    });
    if (existingUser) {
      throw new ConflictException('An account with this email or mobile number is already registered.');
    }

    const mailConfigured = this.hasExternalMailDelivery();
    // In production without external email/SMS provider configured, complete verified onboarding atomically without dead-end OTP blockers.
    if (isProductionRuntime() && !mailConfigured) {
      return this.provisionRegisteredTenantWorkspace({
        ...dto,
        email: cleanEmail,
        businessType
      });
    }

    const sessionId = `REG-${Date.now()}-${generateSecureRandomToken(3)}`;
    const otp = generateSecureOtp();

    this.pendingRegistrations.set(sessionId, {
      ...dto,
      email: cleanEmail,
      otpHash: this.hashOtpDigest(sessionId, otp),
      attempts: 0,
      expiresAt: Date.now() + 10 * 60 * 1000
    });

    const nowMs = Date.now();
    for (const [k, v] of this.pendingRegistrations.entries()) {
      if (v?.expiresAt && v.expiresAt < nowMs) {
        this.pendingRegistrations.delete(k);
      }
    }

    const mailSent = mailConfigured
      ? await this.dispatchSecurityOtpEmail(cleanEmail, 'PharmaSeven: Verify Your Store Registration', otp, pharmacyName)
      : false;

    return {
      success: true,
      requiresOtp: true,
      completed: false,
      sessionId,
      message: mailSent
        ? `Verification OTP emailed to ${cleanEmail}. Valid for 10 minutes.`
        : `Verification OTP generated for ${cleanEmail} (Valid 10 minutes).`,
      ...(isProductionRuntime() ? {} : { demoOtp: otp })
    };
  }

  async verifyTenantRegistrationOtp(sessionId: string, otp: string) {
    const pending = this.pendingRegistrations.get(sessionId);
    if (!pending) {
      throw new BadRequestException('Session expired or invalid. Please submit registration again.');
    }
    if (pending.expiresAt && Date.now() > pending.expiresAt) {
      this.pendingRegistrations.delete(sessionId);
      throw new BadRequestException('OTP session has expired. Please request a fresh registration OTP.');
    }
    if ((pending.attempts || 0) >= 5) {
      this.pendingRegistrations.delete(sessionId);
      throw new UnauthorizedException('Too many invalid OTP attempts. Please start registration again.');
    }

    const submittedHash = this.hashOtpDigest(sessionId, String(otp || '').trim());
    if (!this.safeEqualHex(submittedHash, pending.otpHash)) {
      pending.attempts = (pending.attempts || 0) + 1;
      const left = Math.max(0, 5 - pending.attempts);
      if (left === 0) this.pendingRegistrations.delete(sessionId);
      throw new BadRequestException(
        left > 0 ? `Invalid OTP entered. ${left} attempt(s) remaining.` : 'Too many invalid OTP attempts. Please submit registration again.'
      );
    }

    const result = await this.provisionRegisteredTenantWorkspace(pending);
    this.pendingRegistrations.delete(sessionId);
    return result;
  }

  async tenantDeviceLogin(dto: { email: string; password?: string; deviceFingerprint: string; deviceName?: string }) {
    if (!dto?.email || !dto?.password || !dto?.deviceFingerprint) {
      throw new UnauthorizedException('Email, password, and device fingerprint are mandatory.');
    }

    const cleanEmail = dto.email.toLowerCase().trim();
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { primaryEmail: cleanEmail },
          { users: { some: { email: cleanEmail, isActive: true } } }
        ]
      },
      include: {
        licenses: { orderBy: { createdAt: 'desc' } },
        users: { where: { email: cleanEmail, isActive: true } }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    let candidateUsers = tenant.users;
    if (candidateUsers.length === 0) {
      candidateUsers = await this.prisma.user.findMany({
        where: { tenantId: tenant.id, isActive: true, roleName: 'Owner' }
      });
    }
    let passwordMatched = false;
    for (const u of candidateUsers) {
      if (await bcrypt.compare(dto.password, u.passwordHash)) {
        passwordMatched = true;
        break;
      }
    }
    if (!passwordMatched) {
      throw new UnauthorizedException('Invalid credentials for terminal binding.');
    }

    if (
      tenant.status === TenantStatus.SUSPENDED ||
      tenant.status === TenantStatus.REVOKED ||
      tenant.status === TenantStatus.TERMINATED
    ) {
      throw new ForbiddenException(`Account is ${tenant.status.toLowerCase()}. Device binding rejected.`);
    }

    const activeLicense = tenant.licenses.find((l) => l.status === 'ACTIVE') || tenant.licenses[0];
    if (!activeLicense || activeLicense.status === 'REVOKED' || activeLicense.status === 'SUSPENDED') {
      throw new ForbiddenException('No active license found for offline terminal binding.');
    }

    const maxDevices = activeLicense.maxDevices || 2;
    const device = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.device.findFirst({
        where: { tenantId: tenant.id, deviceFingerprint: dto.deviceFingerprint }
      });
      if (existing && existing.status === 'REVOKED') {
        throw new ForbiddenException('DEVICE_REVOKED: This terminal has been revoked by your administrator.');
      }
      if (!existing) {
        const authorizedCount = await tx.device.count({
          where: { tenantId: tenant.id, status: 'AUTHORIZED' }
        });
        if (authorizedCount >= maxDevices) {
          throw new ForbiddenException({
            statusCode: 403,
            error: 'DEVICE_LIMIT_EXCEEDED',
            message: `Your license plan allows maximum ${maxDevices} devices. Please revoke an existing device or upgrade your plan.`
          });
        }
      }
      return tx.device.upsert({
        where: {
          tenantId_deviceFingerprint: {
            tenantId: tenant.id,
            deviceFingerprint: dto.deviceFingerprint
          }
        },
        update: { lastActiveAt: new Date(), status: 'AUTHORIZED' },
        create: {
          tenantId: tenant.id,
          deviceFingerprint: dto.deviceFingerprint,
          deviceName: dto.deviceName || 'POS Terminal',
          status: 'AUTHORIZED'
        }
      });
    });

    const validUntil = activeLicense.expiryDate.toISOString();
    const graceUntil = (
      activeLicense.graceEndDate ||
      new Date(activeLicense.expiryDate.getTime() + (activeLicense.gracePeriodDays || 7) * 86400000)
    ).toISOString();

    const offlineToken = {
      token: jwt.sign(
        {
          iss: 'CODESSEVEN_PHARMASEVEN_AUTHORITY',
          tenantId: tenant.tenantCode,
          deviceFingerprint: dto.deviceFingerprint,
          licenseKey: activeLicense.licenseKey,
          validUntil,
          graceUntil
        },
        getJwtSecret()
      ),
      entitlement: {
        iss: 'CODESSEVEN_PHARMASEVEN_AUTHORITY',
        validUntil,
        graceUntil
      }
    };

    return {
      success: true,
      device: { id: device.id, name: device.deviceName, status: device.status },
      tenant: { id: tenant.tenantCode },
      offlineEntitlement: offlineToken
    };
  }

  async verifyTwoFactorChallenge(tenantCode: string, code: string, _email?: string) {
    const cleanCode = String(code || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new BadRequestException('INVALID_2FA_CODE: Enter a valid 6-digit security verification code.');
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: { tenantCode }
    });
    const securityPolicy = tenant
      ? await this.prisma.auditLog.findFirst({
          where: {
            tenantId: tenant.id,
            action: 'SECURITY_POLICY_SAVED'
          },
          orderBy: { createdAt: 'desc' }
        })
      : null;
    const policy = (securityPolicy?.details as any) || {};
    if (policy?.activeOtpChallenge && policy.activeOtpChallenge === cleanCode) {
      return { success: true, verified: true, message: '2FA verified.' };
    }
    throw new UnauthorizedException('INVALID_2FA_CODE: The verification code is invalid or expired.');
  }

  async paymentWebhook(dto: any, signature?: string) {
    const rawBody = JSON.stringify(dto || {});
    const expectedSig = crypto.createHmac('sha256', getWebhookSecret()).update(rawBody).digest('hex');
    const provided = String(signature || dto?.gatewayParams?.signature || '').trim();
    const validSig =
      provided.length === expectedSig.length &&
      crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expectedSig, 'utf8'));

    if (!validSig && (isProductionRuntime() || dto?.isSimulatedVerified !== true)) {
      throw new ForbiddenException('INVALID_WEBHOOK_SIGNATURE: Payment gateway signature verification failed.');
    }
    if (!dto?.tenantId) {
      throw new BadRequestException('MISSING_TENANT_ID: Webhook payload must specify tenantId.');
    }

    const planCode = dto.planId === 'PLAN-YEARLY-365D' ? 'PLAN-YEARLY-365D' : 'RETAIL_YEARLY';
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.tenantId || '');
    const targetTenant = await this.prisma.tenant.findFirst({
      where: isUuid
        ? { OR: [{ id: dto.tenantId }, { tenantCode: dto.tenantId }] }
        : { tenantCode: dto.tenantId },
      include: { licenses: { orderBy: { createdAt: 'desc' } } }
    });
    if (!targetTenant) {
      throw new NotFoundException('Target tenant not found for payment webhook.');
    }

    const now = new Date();
    const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (targetTenant.licenses.length > 0) {
      await this.prisma.license.update({
        where: { id: targetTenant.licenses[0].id },
        data: { status: 'ACTIVE', expiryDate: expiry, graceEndDate: grace }
      });
    }
    await this.prisma.tenant.update({
      where: { id: targetTenant.id },
      data: { status: TenantStatus.ACTIVE }
    });
    return {
      success: true,
      license: {
        planCode,
        maxDevices: targetTenant.licenses[0]?.maxDevices || 2,
        status: 'ACTIVE'
      }
    };
  }

  async getStoreProfile(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { pharmacyProfile: true, distributorProfile: true, hospitalProfile: true, branches: true }
    });
    if (!tenant) throw new BadRequestException('Store profile not found');

    const pharm = tenant.pharmacyProfile;
    const mainBranch = tenant.branches[0];

    return {
      tenantId: tenant.tenantCode,
      storeName: tenant.businessName,
      tagline: 'Smart Pharmacy. Smarter Business.',
      logoUrl: pharm?.logoUrl || '',
      printCustomLogo: true,
      drugLicence20B: pharm?.drugLicence20B || '',
      drugLicence21B: pharm?.drugLicence21B || '',
      drugLicenceValidUpto: pharm?.drugLicenceValidUpto ? pharm.drugLicenceValidUpto.toISOString().slice(0, 10) : '2028-12-31',
      gstin: tenant.gstin || '',
      fssaiNumber: pharm?.fssaiNumber || '',
      pharmacistInCharge: pharm?.pharmacistInCharge || tenant.ownerName,
      pharmacistCouncilReg: pharm?.pharmacistCouncilReg || '',
      phone: tenant.primaryPhone,
      whatsappNumber: tenant.primaryPhone,
      email: tenant.primaryEmail,
      address: mainBranch?.addressLine1 || '',
      city: mainBranch?.city || '',
      state: mainBranch?.state || '',
      pincode: mainBranch?.pincode || '',
      upiId: pharm?.upiId || '',
      thermalHeader: pharm?.thermalHeader || '',
      thermalFooter: pharm?.thermalFooter || '',
      returnPolicyTerms: pharm?.returnPolicyTerms || ''
    };
  }

  async updateStoreProfile(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { pharmacyProfile: true, branches: true }
    });
    if (!tenant) throw new BadRequestException('Tenant not found');

    await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        businessName: dto.storeName || tenant.businessName,
        gstin: dto.gstin || tenant.gstin,
        primaryPhone: dto.phone || tenant.primaryPhone
      }
    });

    if (tenant.pharmacyProfile) {
      await this.prisma.pharmacy.update({
        where: { id: tenant.pharmacyProfile.id },
        data: {
          drugLicence20B: dto.drugLicence20B,
          drugLicence21B: dto.drugLicence21B,
          drugLicenceValidUpto: dto.drugLicenceValidUpto ? new Date(dto.drugLicenceValidUpto) : undefined,
          fssaiNumber: dto.fssaiNumber,
          pharmacistInCharge: dto.pharmacistInCharge,
          pharmacistCouncilReg: dto.pharmacistCouncilReg,
          logoUrl: dto.logoUrl,
          upiId: dto.upiId,
          thermalHeader: dto.thermalHeader,
          thermalFooter: dto.thermalFooter,
          returnPolicyTerms: dto.returnPolicyTerms
        }
      });
    }

    if (tenant.branches.length > 0) {
      await this.prisma.branch.update({
        where: { id: tenant.branches[0].id },
        data: {
          addressLine1: dto.address || tenant.branches[0].addressLine1,
          city: dto.city || tenant.branches[0].city,
          state: dto.state || tenant.branches[0].state,
          pincode: dto.pincode || tenant.branches[0].pincode,
          phone: dto.phone || tenant.branches[0].phone
        }
      });
    }

    return { success: true, message: 'Store profile and branding saved successfully' };
  }
}
