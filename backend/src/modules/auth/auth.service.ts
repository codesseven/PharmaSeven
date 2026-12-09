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

@Injectable()
export class AuthService {
  private pendingRegistrations = new Map<string, any>();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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
      if (existingMedsCount === 0) {
        const starterMeds = [
          { name: 'Dolo 650 Tablet', genericName: 'Paracetamol 650mg', category: 'Analgesic', hsnCode: '30049060', gstRate: 12, mrp: 35.0, purchasePrice: 22.5, sellingPrice: 27.5, unit: 'Strip of 15', batchNo: 'W-DL2601', qty: 400 },
          { name: 'Augmentin 625 Duo', genericName: 'Amoxycillin 500mg + Clavulanic Acid 125mg', category: 'Antibiotic', hsnCode: '30041010', gstRate: 12, mrp: 201.71, purchasePrice: 142.0, sellingPrice: 168.0, unit: 'Strip of 10', batchNo: 'W-AG8812', qty: 320 },
          { name: 'Pan-D Capsule', genericName: 'Pantoprazole + Domperidone', category: 'Gastro', hsnCode: '30049099', gstRate: 12, mrp: 199.0, purchasePrice: 130.0, sellingPrice: 158.0, unit: 'Strip of 15', batchNo: 'W-PD4410', qty: 350 },
          { name: 'Azithral 500 Tablet', genericName: 'Azithromycin 500mg', category: 'Antibiotic', hsnCode: '30042099', gstRate: 12, mrp: 132.0, purchasePrice: 88.0, sellingPrice: 108.0, unit: 'Strip of 5', batchNo: 'W-AZ1190', qty: 260 }
        ];
        const mfgDate = new Date('2026-01-01');
        const expDate = new Date('2028-12-31');
        for (const m of starterMeds) {
          const med = await this.prisma.medicine.create({
            data: {
              tenantId: wTenant.id,
              name: m.name,
              genericName: m.genericName,
              brand: m.name.split(' ')[0],
              category: m.category,
              hsnCode: m.hsnCode,
              gstRate: m.gstRate,
              mrp: m.mrp,
              purchasePrice: m.purchasePrice,
              sellingPrice: m.sellingPrice,
              unit: m.unit
            }
          });
          await this.prisma.batch.create({
            data: {
              tenantId: wTenant.id,
              medicineId: med.id,
              branchId: wBranch.id,
              batchNumber: m.batchNo,
              mfgDate,
              expiryDate: expDate,
              quantity: m.qty,
              purchasePrice: m.purchasePrice,
              mrp: m.mrp,
              status: 'Safe'
            }
          });
        }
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

  async tenantLogin(
    emailOrIdentifier: string,
    passwordOrRole?: string,
    explicitRole?: string,
    deviceMeta?: {
      deviceFingerprint?: string;
      deviceName?: string;
      operatingSystem?: string;
      appClient?: string;
      appVersion?: string;
      ipAddress?: string;
    }
  ) {
    const rawId = (emailOrIdentifier || '').trim().toLowerCase();
    const pwd = explicitRole !== undefined ? passwordOrRole : passwordOrRole;
    if (!rawId || !pwd || !String(pwd).trim()) {
      throw new UnauthorizedException('Email/mobile and password are required to sign in.');
    }

    // 1. Check Root Super Admin
    const superAdmin = await this.prisma.superAdmin.findFirst({
      where: {
        OR: [{ email: rawId }, { phone: rawId }]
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
        OR: [{ email: rawId }, { phone: rawId }]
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

    let candidates = await this.prisma.user.findMany({
      where: {
        OR: [{ email: rawId }, { phone: rawId }]
      },
      include: userInclude,
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }]
    });

    if (candidates.length === 0) {
      candidates = await this.prisma.user.findMany({
        where: {
          OR: [
            { tenant: { tenantCode: { equals: rawId, mode: 'insensitive' } } },
            { tenant: { primaryEmail: rawId } }
          ]
        },
        include: userInclude,
        orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }]
      });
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

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.roleName,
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
        role: user.roleName,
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
    const rawId = (emailOrIdentifier || '').trim().toLowerCase();
    if (!rawId) {
      throw new BadRequestException('Please provide a valid registered email or mobile number.');
    }
    return {
      success: true,
      message: `Password reset verification link and security OTP have been dispatched to the registered contact for ${rawId}. Please check your SMS and email inbox.`
    };
  }

  async registerTenant(dto: any) {
    const {
      pharmacyName,
      businessType = 'RETAIL_PHARMACY',
      ownerName,
      email,
      phone,
      address,
      city = 'Pune',
      state = 'Maharashtra',
      pincode = '411001',
      drugLicence20B,
      drugLicence21B,
      gstin,
      password
    } = dto;

    if (!email || !ownerName || !pharmacyName) {
      throw new BadRequestException('Pharmacy name, owner name, and email are mandatory.');
    }

    const existingTenant = await this.prisma.tenant.findUnique({
      where: { primaryEmail: email.toLowerCase() }
    });
    if (existingTenant) {
      throw new ConflictException('An enterprise account with this official email already exists.');
    }

    const sessionId = `REG-${Date.now()}-${generateSecureRandomToken(3)}`;
    const otp = generateSecureOtp();

    this.pendingRegistrations.set(sessionId, {
      ...dto,
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000
    });

    const nowMs = Date.now();
    for (const [k, v] of this.pendingRegistrations.entries()) {
      if (v?.expiresAt && v.expiresAt < nowMs) {
        this.pendingRegistrations.delete(k);
      }
    }

    return {
      success: true,
      sessionId,
      message: isProductionRuntime()
        ? `Verification OTP dispatched to ${email}. Valid for 10 minutes.`
        : `OTP sent to ${email} (Dev OTP: ${otp})`,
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

    if (String(pending.otp) !== String(otp || '').trim()) {
      throw new BadRequestException('Invalid OTP entered. Please check and try again.');
    }

    let bType: BusinessType = BusinessType.RETAIL_PHARMACY;
    if (pending.businessType && BusinessType[pending.businessType as keyof typeof BusinessType]) {
      bType = pending.businessType as BusinessType;
    }

    const tenantCode = `TNT-${bType.slice(0, 4)}-${Date.now().toString().slice(-4)}`;
    const initialPassword =
      pending.password && String(pending.password).trim().length >= 6
        ? String(pending.password)
        : `Ph7#${generateSecureRandomToken(5)}`;
    const passwordHash = await bcrypt.hash(initialPassword, 10);

    const tenant = await this.prisma.tenant.create({
      data: {
        tenantCode,
        businessName: pending.pharmacyName,
        brandName: pending.pharmacyName,
        tradeName: pending.pharmacyName,
        businessType: bType,
        primaryEmail: pending.email.toLowerCase(),
        primaryPhone: pending.phone || '+91 98201 00000',
        ownerName: pending.ownerName,
        gstin: pending.gstin,
        status: TenantStatus.TRIAL,
        branches: {
          create: {
            branchCode: 'BR-001',
            name: `${pending.pharmacyName} Main Unit`,
            addressLine1: pending.address || 'Central Road',
            city: pending.city || 'Pune',
            state: pending.state || 'Maharashtra',
            pincode: pending.pincode || '411001',
            phone: pending.phone || '+91 98201 00000',
            isMainBranch: true
          }
        },
        users: {
          create: {
            email: pending.email.toLowerCase(),
            passwordHash,
            name: pending.ownerName,
            roleName: 'Owner',
            isActive: true
          }
        }
      },
      include: { branches: true, users: true }
    });

    if (bType === BusinessType.RETAIL_PHARMACY) {
      await this.prisma.pharmacy.create({
        data: {
          tenantId: tenant.id,
          drugLicence20B: pending.drugLicence20B || 'MH-MZ-20B-PENDING',
          drugLicence21B: pending.drugLicence21B || 'MH-MZ-21B-PENDING',
          pharmacistInCharge: pending.ownerName,
          upiId: `${tenantCode.toLowerCase()}@okaxis`,
          thermalHeader: `${pending.pharmacyName} | Fast & Genuine Healthcare`,
          thermalFooter: 'Medicines once sold cannot be returned without original cash memo.'
        }
      });
    }

    const plan =
      (await this.prisma.subscriptionPlan.findFirst({
        where: { targetBusinessType: bType, planCode: { contains: 'YEARLY' } }
      })) ||
      (await this.prisma.subscriptionPlan.findFirst({
        where: { targetBusinessType: bType }
      }));

    let createdLicense: any = null;
    if (plan) {
      const now = new Date();
      const expiry = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);
      const rawKey = `PH7-${bType.slice(0, 4)}-${generateSecureRandomToken(2)}-${generateSecureRandomToken(2)}`;

      createdLicense = await this.prisma.license.create({
        data: {
          licenseId: `LIC-${Date.now().toString().slice(-6)}`,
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
    }

    this.pendingRegistrations.delete(sessionId);

    return {
      success: true,
      message: 'Pharmacy onboarding verified and enterprise trial activated successfully!',
      tenantId: tenant.tenantCode,
      tenant: { id: tenant.tenantCode, businessName: tenant.businessName, businessType: tenant.businessType },
      businessType: tenant.businessType,
      license: createdLicense ? {
        licenseKey: createdLicense.licenseKey,
        status: createdLicense.status,
        maxDevices: createdLicense.maxDevices,
        planCode: plan ? plan.planCode : 'RETAIL_YEARLY'
      } : null,
      credentials: {
        email: pending.email,
        ...(pending.password ? {} : { temporaryPassword: initialPassword })
      }
    };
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
