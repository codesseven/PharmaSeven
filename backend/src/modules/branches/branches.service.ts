import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { CANONICAL_TENANT_ROLES, isStrictOwnerOrSuperAdmin, normalizeTenantRole } from '../../common/utils/role.utils';

@Injectable()
export class BranchesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private tenantWhere(codeOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codeOrId);
    return isUuid ? { OR: [{ id: codeOrId }, { tenantCode: codeOrId }] } : { tenantCode: codeOrId };
  }

  async getBranches(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        branches: {
          orderBy: { createdAt: 'asc' },
          include: { _count: { select: { users: true, batches: true, invoices: true } } }
        },
        licenses: { where: { status: 'ACTIVE' }, take: 1 }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const license = tenant.licenses[0];
    const maxBranches = license?.maxBranches || 3;

    return {
      success: true,
      maxAllowed: maxBranches,
      currentCount: tenant.branches.length,
      canAddMore: tenant.branches.length < maxBranches,
      branches: tenant.branches.map(b => ({
        id: b.id,
        branchCode: b.branchCode,
        name: b.name,
        addressLine1: b.addressLine1,
        city: b.city,
        state: b.state,
        pincode: b.pincode,
        phone: b.phone,
        isMainBranch: b.isMainBranch,
        isActive: b.isActive,
        staffCount: b._count.users,
        inventoryCount: b._count.batches,
        salesCount: b._count.invoices
      }))
    };
  }

  async createBranch(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        branches: true,
        licenses: { where: { status: 'ACTIVE' }, take: 1 }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const license = tenant.licenses[0];
    const maxBranches = license?.maxBranches ?? 1;

    if (tenant.branches.length >= maxBranches) {
      throw new BadRequestException(
        `BRANCH_LIMIT_REACHED: Your current plan allows a maximum of ${maxBranches} branches. Please upgrade your package to activate multi-branch operations.`
      );
    }

    const branchCount = tenant.branches.length + 1;
    const branchCode = dto.branchCode || `BR-${String(branchCount).padStart(3, '0')}`;

    const newBranch = await this.prisma.branch.create({
      data: {
        tenantId: tenant.id,
        branchCode,
        name: dto.name,
        addressLine1: dto.addressLine1 || 'Main Road',
        city: dto.city || 'Pune',
        state: dto.state || 'Maharashtra',
        pincode: dto.pincode || '411001',
        phone: dto.phone || tenant.primaryPhone,
        isMainBranch: dto.isMainBranch || false,
        isActive: true
      }
    });

    return {
      success: true,
      message: `Branch '${newBranch.name}' created successfully.`,
      branch: newBranch
    };
  }

  async getStockTransfers(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode)
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const transfers = await this.prisma.stockTransfer.findMany({
      where: { tenantId: tenant.id },
      include: { sourceBranch: true, targetBranch: true },
      orderBy: { createdAt: 'desc' }
    });

    return transfers.map(t => ({
      id: t.id,
      transferNumber: t.transferNumber,
      status: t.status,
      dispatchDate: t.dispatchDate.toISOString(),
      receiveDate: t.receiveDate?.toISOString() || null,
      notes: t.notes,
      items: t.itemsJson,
      sourceBranch: { id: t.sourceBranch.id, code: t.sourceBranch.branchCode, name: t.sourceBranch.name },
      targetBranch: { id: t.targetBranch.id, code: t.targetBranch.branchCode, name: t.targetBranch.name }
    }));
  }

  async createStockTransfer(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const { sourceBranchId, targetBranchId, items = [], notes = '' } = dto;

    if (!sourceBranchId || !targetBranchId) {
      throw new BadRequestException('Source and Target branches are mandatory for inter-branch transfer.');
    }
    if (sourceBranchId === targetBranchId) {
      throw new BadRequestException('Source and Target branch cannot be identical.');
    }
    if (!items || items.length === 0) {
      throw new BadRequestException('Transfer must contain at least one medicine batch item.');
    }

    const transferNum = `TRF/${new Date().getFullYear().toString().slice(-2)}/${Math.floor(1000 + Math.random() * 9000)}`;

    const transfer = await this.prisma.stockTransfer.create({
      data: {
        tenantId: tenant.id,
        transferNumber: transferNum,
        sourceBranchId,
        targetBranchId,
        status: 'IN_TRANSIT',
        notes,
        itemsJson: items
      },
      include: { sourceBranch: true, targetBranch: true }
    });

    return {
      success: true,
      message: `Stock transfer ${transferNum} dispatched in transit.`,
      transfer
    };
  }

  async receiveStockTransfer(tenantCode: string, transferId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode)
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const transfer = await this.prisma.stockTransfer.findFirst({
      where: { id: transferId, tenantId: tenant.id }
    });
    if (!transfer) throw new NotFoundException('Stock transfer not found');
    if (transfer.status === 'COMPLETED') {
      throw new BadRequestException('Transfer is already completed and received.');
    }

    const items = transfer.itemsJson as any[];

    // Execute atomic branch movement inside transaction with idempotent status guard
    await this.prisma.$transaction(async (tx) => {
      const claim = await tx.stockTransfer.updateMany({
        where: { id: transfer.id, tenantId: tenant.id, status: { not: 'COMPLETED' } },
        data: { status: 'COMPLETED', receiveDate: new Date() }
      });
      if (claim.count === 0) {
        throw new BadRequestException('Transfer is already completed and received.');
      }

      for (const item of items) {
        const qty = Number(item.quantity) || 0;
        if (qty <= 0) continue;

        const sourceBatch = await tx.batch.findFirst({
          where: {
            tenantId: tenant.id,
            branchId: transfer.sourceBranchId,
            batchNumber: item.batchNumber
          }
        });
        if (!sourceBatch) {
          throw new NotFoundException(`Source batch '${item.batchNumber}' not found.`);
        }

        const decRes = await tx.batch.updateMany({
          where: { id: sourceBatch.id, quantity: { gte: qty } },
          data: { quantity: { decrement: qty } }
        });
        if (decRes.count === 0) {
          throw new BadRequestException(`Insufficient source batch stock for '${item.batchNumber}'.`);
        }

        // Batch uniqueness is [tenantId, medicineId, batchNumber], so check existing across tenant/branch cleanly
        const targetBatch = await tx.batch.findFirst({
          where: {
            tenantId: tenant.id,
            medicineId: sourceBatch.medicineId,
            batchNumber: item.batchNumber
          }
        });

        if (targetBatch && targetBatch.id !== sourceBatch.id) {
          await tx.batch.update({
            where: { id: targetBatch.id },
            data: { quantity: { increment: qty }, branchId: transfer.targetBranchId }
          });
        } else if (!targetBatch) {
          await tx.batch.create({
            data: {
              tenantId: tenant.id,
              branchId: transfer.targetBranchId,
              medicineId: sourceBatch.medicineId,
              batchNumber: sourceBatch.batchNumber,
              mfgDate: sourceBatch.mfgDate,
              expiryDate: sourceBatch.expiryDate,
              quantity: qty,
              purchasePrice: sourceBatch.purchasePrice,
              mrp: sourceBatch.mrp,
              status: sourceBatch.status
            }
          });
        }

        await tx.stockLedger.create({
          data: {
            tenantId: tenant.id,
            medicineId: sourceBatch.medicineId,
            movementType: 'TRANSFER_OUT',
            medicineName: item.medicineName || item.name || 'Medicine',
            batchNumber: sourceBatch.batchNumber,
            quantity: -qty,
            balanceAfter: Math.max(0, sourceBatch.quantity - qty),
            referenceType: 'BRANCH_TRANSFER',
            referenceNumber: transfer.transferNumber,
            performedBy: 'Branch Logistics',
            notes: `Branch transfer out to ${transfer.targetBranchId}`
          }
        });
      }
    });

    return {
      success: true,
      message: `Stock transfer ${transfer.transferNumber} received successfully. Target branch inventory updated.`
    };
  }

  async getStaff(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) return [];

    const users = await this.prisma.user.findMany({
      where: { tenantId: tenant.id },
      include: { branch: true },
      orderBy: { createdAt: 'asc' }
    });

    return users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: normalizeTenantRole(u.roleName),
      branchId: u.branchId || u.branch?.branchCode || 'BR-001',
      branchName: u.branch?.name || 'Main Branch',
      phone: u.phone || tenant.primaryPhone,
      active: u.isActive,
      regNo: u.userCode || undefined
    }));
  }

  async createStaff(
    tenantCode: string,
    dto: any,
    actor?: { role?: string; email?: string; isImpersonatedByAdmin?: boolean }
  ) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        branches: true,
        licenses: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const requestedRole = normalizeTenantRole(dto.role || 'Pharmacist');
    if (!(CANONICAL_TENANT_ROLES as readonly string[]).includes(requestedRole)) {
      throw new BadRequestException(`Invalid staff role '${dto.role}'.`);
    }
    const actorIsOwner = Boolean(actor?.isImpersonatedByAdmin) || isStrictOwnerOrSuperAdmin(actor?.role);
    if (requestedRole === 'Owner' && !actorIsOwner) {
      throw new ForbiddenException('Only Store Owner can create an Owner account.');
    }

    const maxUsers = tenant.licenses[0]?.maxUsers || 3;
    const activeUserCount = await this.prisma.user.count({
      where: { tenantId: tenant.id, isActive: true }
    });
    if (activeUserCount >= maxUsers) {
      throw new BadRequestException(
        `USER_LIMIT_REACHED: Your current plan allows maximum ${maxUsers} active staff users. Please upgrade your subscription plan.`
      );
    }

    const emailLower = (dto.email || '').trim().toLowerCase();
    if (!emailLower || !dto.name?.trim()) {
      throw new BadRequestException('Staff Name and Official Email are required.');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: { tenantId: tenant.id, email: emailLower }
    });
    if (existingUser) {
      throw new BadRequestException(`Staff member with email '${emailLower}' already exists.`);
    }

    const branch = tenant.branches.find(b => b.id === dto.branchId || b.branchCode === dto.branchId) || tenant.branches[0];
    const passwordHash = await bcrypt.hash(dto.password || dto.pin || 'Pharma@2026', 10);

    const user = await this.prisma.user.create({
      data: {
        tenantId: tenant.id,
        branchId: branch?.id,
        organizationId: tenant.organizationId,
        name: dto.name.trim(),
        email: emailLower,
        passwordHash,
        roleName: requestedRole,
        phone: dto.phone || '',
        userCode: dto.regNo || null,
        isActive: true
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: actor?.email || tenant.primaryEmail,
        actorType: actorIsOwner ? 'OWNER' : 'MANAGER',
        action: 'STAFF_CREATED',
        module: 'ADMIN',
        details: { staffName: user.name, email: user.email, role: requestedRole }
      }
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: normalizeTenantRole(user.roleName),
      branchId: user.branchId || 'BR-001',
      phone: user.phone || '',
      active: user.isActive,
      regNo: user.userCode || undefined
    };
  }

  async toggleStaffStatus(
    tenantCode: string,
    userId: string,
    actor?: { role?: string; email?: string; userId?: string; isImpersonatedByAdmin?: boolean }
  ) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId: tenant.id } });
    if (!user) throw new NotFoundException('Staff member not found');

    const actorIsOwner = Boolean(actor?.isImpersonatedByAdmin) || isStrictOwnerOrSuperAdmin(actor?.role);
    const targetNormRole = normalizeTenantRole(user.roleName);
    if (targetNormRole === 'Owner' && !actorIsOwner) {
      throw new ForbiddenException('Only Store Owner can change status of an Owner account.');
    }
    if (user.isActive && (user.email === tenant.primaryEmail || (actor?.userId && actor.userId === user.id))) {
      throw new BadRequestException('Cannot deactivate the primary Store Owner or your own active session.');
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { isActive: !user.isActive }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: actor?.email || tenant.primaryEmail,
        actorType: actorIsOwner ? 'OWNER' : 'MANAGER',
        action: updated.isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
        module: 'SECURITY',
        details: { staffName: updated.name, email: updated.email, role: targetNormRole }
      }
    });

    return { success: true, id: updated.id, active: updated.isActive };
  }

  async deleteStaff(tenantCode: string, userId: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId: tenant.id } });
    if (!user) throw new NotFoundException('Staff member not found');
    if (normalizeTenantRole(user.roleName) === 'Owner' || user.email === tenant.primaryEmail) {
      throw new BadRequestException('Cannot delete the primary Store Owner account.');
    }

    await this.prisma.user.delete({ where: { id: user.id } });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'STAFF_DELETED',
        module: 'ADMIN',
        details: { staffName: user.name, email: user.email, role: normalizeTenantRole(user.roleName) }
      }
    });

    return { success: true, message: `Staff member '${user.name}' removed.` };
  }

  async updateStaff(
    tenantCode: string,
    userId: string,
    dto: any,
    actor?: { role?: string; email?: string; isImpersonatedByAdmin?: boolean }
  ) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId: tenant.id } });
    if (!user) throw new NotFoundException('Staff member not found');

    const actorIsOwner = Boolean(actor?.isImpersonatedByAdmin) || isStrictOwnerOrSuperAdmin(actor?.role);
    const currentNormRole = normalizeTenantRole(user.roleName);
    if (currentNormRole === 'Owner' && !actorIsOwner) {
      throw new ForbiddenException('Only Store Owner can modify an Owner account.');
    }

    let nextRole = currentNormRole;
    if (dto.role !== undefined) {
      const normalizedNext = normalizeTenantRole(dto.role);
      if (!(CANONICAL_TENANT_ROLES as readonly string[]).includes(normalizedNext)) {
        throw new BadRequestException(`Invalid staff role '${dto.role}'.`);
      }
      if (normalizedNext === 'Owner' && !actorIsOwner) {
        throw new ForbiddenException('Only Store Owner can assign the Owner role.');
      }
      if (user.email === tenant.primaryEmail && normalizedNext !== 'Owner') {
        throw new BadRequestException('Cannot downgrade the primary Store Owner role.');
      }
      nextRole = normalizedNext;
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        name: dto.name !== undefined ? String(dto.name).trim() : user.name,
        roleName: dto.role !== undefined ? nextRole : currentNormRole,
        phone: dto.phone !== undefined ? dto.phone : user.phone,
        userCode: dto.regNo !== undefined ? (dto.regNo || null) : user.userCode
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: actor?.email || tenant.primaryEmail,
        actorType: actorIsOwner ? 'OWNER' : 'MANAGER',
        action: 'STAFF_UPDATED',
        module: 'ADMIN',
        details: { staffName: updated.name, email: updated.email, role: normalizeTenantRole(updated.roleName) }
      }
    });

    return {
      success: true,
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: normalizeTenantRole(updated.roleName),
      phone: updated.phone || '',
      regNo: updated.userCode || undefined,
      active: updated.isActive
    };
  }

  async resetStaffPin(
    tenantCode: string,
    userId: string,
    newPin?: string,
    actor?: { role?: string; email?: string; isImpersonatedByAdmin?: boolean }
  ) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId: tenant.id } });
    if (!user) throw new NotFoundException('Staff member not found');

    const actorIsOwner = Boolean(actor?.isImpersonatedByAdmin) || isStrictOwnerOrSuperAdmin(actor?.role);
    if (normalizeTenantRole(user.roleName) === 'Owner' && !actorIsOwner) {
      throw new ForbiddenException('Only Store Owner can reset an Owner PIN or password.');
    }

    const cleanPin = (newPin || '').trim();
    if (cleanPin.length < 4) {
      throw new BadRequestException('POS PIN / Password must be at least 4 characters.');
    }

    const passwordHash = await bcrypt.hash(cleanPin, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: actor?.email || tenant.primaryEmail,
        actorType: actorIsOwner ? 'OWNER' : 'MANAGER',
        action: 'STAFF_PIN_RESET',
        module: 'SECURITY',
        details: { staffName: user.name, email: user.email, role: normalizeTenantRole(user.roleName) }
      }
    });

    return { success: true, message: `POS PIN / Password updated for ${user.name}.` };
  }

  async getTerminals(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: { branches: true }
    });
    if (!tenant) return [];

    const devices = await this.prisma.device.findMany({
      where: { tenantId: tenant.id },
      orderBy: { lastActiveAt: 'desc' }
    });

    const mainBranch = tenant.branches[0];
    return devices.map(d => ({
      id: d.id,
      name: d.deviceName,
      branchId: mainBranch?.id || 'BR-001',
      branchName: mainBranch?.name || 'Main Branch',
      deviceType: d.deviceType || 'DESKTOP_POS',
      os: d.operatingSystem || 'Windows 11',
      ip: d.ipAddress || '127.0.0.1',
      printerStatus: d.browser || 'Connected (80mm Thermal)',
      scannerStatus: 'USB HID Barcode Scanner',
      status: d.status === 'AUTHORIZED' ? 'ONLINE' : 'OFFLINE',
      lastActive: d.lastActiveAt ? new Date(d.lastActiveAt).toLocaleString('en-IN') : 'Active'
    }));
  }

  async createTerminal(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findFirst({
      where: this.tenantWhere(tenantCode),
      include: {
        branches: true,
        licenses: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const maxDevices = tenant.licenses[0]?.maxDevices || 2;
    const authorizedDeviceCount = await this.prisma.device.count({
      where: { tenantId: tenant.id, status: 'AUTHORIZED' }
    });
    if (authorizedDeviceCount >= maxDevices) {
      throw new BadRequestException(
        `DEVICE_LIMIT_REACHED: Your license plan permits up to ${maxDevices} authorized POS terminals. Revoke an unused terminal or upgrade your plan.`
      );
    }

    const device = await this.prisma.device.create({
      data: {
        tenantId: tenant.id,
        deviceFingerprint: `DEV-${Date.now().toString().slice(-6)}`,
        deviceName: dto.name || 'Counter Terminal',
        deviceType: dto.deviceType || 'DESKTOP_POS',
        operatingSystem: dto.os || 'Windows 11 / Web Terminal',
        browser: dto.printerStatus || '80mm Thermal Printer',
        ipAddress: dto.ip || '127.0.0.1',
        status: 'AUTHORIZED'
      }
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'TERMINAL_PAIRED',
        module: 'HARDWARE',
        details: { deviceName: device.deviceName, deviceType: device.deviceType }
      }
    });

    const mainBranch = tenant.branches[0];
    return {
      id: device.id,
      name: device.deviceName,
      branchId: mainBranch?.id || 'BR-001',
      branchName: mainBranch?.name || 'Main Branch',
      deviceType: device.deviceType,
      os: device.operatingSystem || 'Windows 11',
      ip: device.ipAddress || '127.0.0.1',
      printerStatus: device.browser || '80mm Thermal',
      scannerStatus: 'USB HID Barcode Scanner',
      status: 'ONLINE',
      lastActive: 'Just now'
    };
  }

  async toggleTerminalStatus(tenantCode: string, deviceId: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const dev = await this.prisma.device.findFirst({ where: { id: deviceId, tenantId: tenant.id } });
    if (!dev) throw new NotFoundException('Terminal not found');

    const newStatus = dev.status === 'AUTHORIZED' ? 'REVOKED' : 'AUTHORIZED';
    await this.prisma.device.update({ where: { id: dev.id }, data: { status: newStatus, lastActiveAt: new Date() } });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: newStatus === 'AUTHORIZED' ? 'TERMINAL_ONLINE' : 'TERMINAL_SUSPENDED',
        module: 'HARDWARE',
        details: { deviceName: dev.deviceName, status: newStatus }
      }
    });

    return { success: true, id: dev.id, status: newStatus === 'AUTHORIZED' ? 'ONLINE' : 'OFFLINE' };
  }

  async testTerminalPrint(tenantCode: string, deviceId: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const dev = await this.prisma.device.findFirst({ where: { id: deviceId, tenantId: tenant.id } });
    if (!dev) throw new NotFoundException('Terminal not found');

    await this.prisma.device.update({ where: { id: dev.id }, data: { lastActiveAt: new Date() } });

    await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'TERMINAL_TEST_PRINT',
        module: 'HARDWARE',
        details: { deviceName: dev.deviceName, printer: dev.browser || '80mm Thermal Printer' }
      }
    });

    return {
      success: true,
      terminalId: dev.id,
      terminalName: dev.deviceName,
      printer: dev.browser || '80mm Thermal Printer',
      storeName: tenant.businessName,
      printedAt: new Date().toLocaleString('en-IN')
    };
  }

  async getSecurityPolicies(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const latestConfig = await this.prisma.auditLog.findFirst({
      where: { tenantId: tenant.id, action: 'SECURITY_POLICY_SAVED' },
      orderBy: { createdAt: 'desc' }
    });

    const defaults = {
      policy2FA: true,
      policyAutoLock: '15',
      policyMandatoryH1Doc: true,
      policyBlindCashClosing: true,
      policyManagerDiscountOverride: true,
      rbacOverrides: null as Record<string, string[]> | null
    };

    const details = (latestConfig?.details as Record<string, any>) || {};
    return {
      policy2FA: details.policy2FA ?? defaults.policy2FA,
      policyAutoLock: String(details.policyAutoLock ?? defaults.policyAutoLock),
      policyMandatoryH1Doc: details.policyMandatoryH1Doc ?? defaults.policyMandatoryH1Doc,
      policyBlindCashClosing: details.policyBlindCashClosing ?? defaults.policyBlindCashClosing,
      policyManagerDiscountOverride: details.policyManagerDiscountOverride ?? defaults.policyManagerDiscountOverride,
      rbacOverrides: details.rbacOverrides ?? defaults.rbacOverrides,
      updatedAt: latestConfig?.createdAt ? latestConfig.createdAt.toLocaleString('en-IN') : null
    };
  }

  async saveSecurityPolicies(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) throw new NotFoundException('Tenant not found');

    let sanitizedOverrides: Record<string, string[]> | null = null;
    if (dto.rbacOverrides && typeof dto.rbacOverrides === 'object' && !Array.isArray(dto.rbacOverrides)) {
      sanitizedOverrides = {};
      for (const [key, rawRoles] of Object.entries(dto.rbacOverrides)) {
        if (!Array.isArray(rawRoles)) continue;
        const normalizedSet = new Set<string>(['Owner']);
        for (const roleItem of rawRoles) {
          const norm = normalizeTenantRole(String(roleItem || ''));
          if ((CANONICAL_TENANT_ROLES as readonly string[]).includes(norm)) {
            normalizedSet.add(norm);
          }
        }
        sanitizedOverrides[key] = Array.from(normalizedSet);
      }
    }

    const payload = {
      policy2FA: Boolean(dto.policy2FA),
      policyAutoLock: String(dto.policyAutoLock || '15'),
      policyMandatoryH1Doc: Boolean(dto.policyMandatoryH1Doc),
      policyBlindCashClosing: Boolean(dto.policyBlindCashClosing),
      policyManagerDiscountOverride: Boolean(dto.policyManagerDiscountOverride),
      rbacOverrides: sanitizedOverrides
    };

    const log = await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'SECURITY_POLICY_SAVED',
        module: 'SECURITY',
        details: payload
      }
    });

    return {
      success: true,
      ...payload,
      updatedAt: log.createdAt.toLocaleString('en-IN')
    };
  }

  async getAuditLogs(tenantCode: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: this.tenantWhere(tenantCode) });
    if (!tenant) return [];

    const logs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return logs.map(l => ({
      id: l.id.slice(0, 8).toUpperCase(),
      time: l.createdAt.toLocaleString('en-IN'),
      user: l.actorEmail,
      action: l.action,
      category: l.module,
      severity: l.action.includes('SUSPEND') || l.action.includes('QUARANTINE') ? 'WARNING' : 'INFO',
      details: typeof l.details === 'string' ? l.details : JSON.stringify(l.details || {}),
      ip: l.ipAddress || '127.0.0.1'
    }));
  }
}
