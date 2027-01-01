import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { masterMedicinesCatalog } from '../../data/masterMedicines';
import { seedDefaultCatalogForTenant } from '../../data/catalogSeeder';

@Injectable()
export class InventoryService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getMasterMedicines() {
    return masterMedicinesCatalog;
  }

  private async resolveTenantWithBranch(identifier: string) {
    const clean = String(identifier || '').trim();
    if (!clean) return null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
    return this.prisma.tenant.findFirst({
      where: isUuid ? { OR: [{ id: clean }, { tenantCode: clean }] } : { tenantCode: clean },
      include: { branches: { orderBy: { createdAt: 'asc' }, take: 1 } }
    });
  }

  async importMasterMedicine(tenantCode: string, dto: any) {
    const tenant = await this.resolveTenantWithBranch(tenantCode);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const masterMed = (masterMedicinesCatalog || []).find((m: any) => m.id === dto.masterMedicineId);
    if (!masterMed) {
      throw new NotFoundException('Master medicine not found in global directory');
    }

    // Check if already in this store
    const existing = await this.prisma.medicine.findFirst({
      where: {
        tenantId: tenant.id,
        OR: [
          { name: { equals: masterMed.name, mode: 'insensitive' } },
          { barcode: masterMed.id }
        ]
      }
    });

    if (existing) {
      throw new BadRequestException({
        error: 'ALREADY_EXISTS',
        message: `${masterMed.name} is already in your store inventory.`
      });
    }

    const branch = tenant.branches[0];

    const medicine = await this.prisma.medicine.create({
      data: {
        tenantId: tenant.id,
        name: masterMed.name,
        genericName: masterMed.genericName,
        brand: masterMed.brand || masterMed.name.split(' ')[0],
        manufacturer: masterMed.manufacturer,
        composition: masterMed.composition,
        category: masterMed.category || 'General',
        hsnCode: masterMed.hsnCode || '30049099',
        gstRate: masterMed.gstRate !== undefined && masterMed.gstRate !== null ? Number(masterMed.gstRate) : 12.0,
        mrp: Number(masterMed.standardMrp) || Number(dto.sellingPrice) || 100.0,
        purchasePrice: Number(dto.purchasePrice) || Number(masterMed.standardMrp) * 0.75,
        sellingPrice: Number(dto.sellingPrice) || Number(masterMed.standardMrp) || 100.0,
        barcode: masterMed.barcode || masterMed.id,
        rackNumber: dto.rackNumber || 'Rack A-1',
        prescriptionCategory: masterMed.prescriptionCategory || 'OTC',
        unit: masterMed.standardPackaging || 'Strip of 10',
        minStockLevel: Number(dto.minStock) || 10
      }
    });

    const openingQty = Number(dto.openingQty) || 50;
    if (openingQty > 0 && branch) {
      await this.prisma.batch.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          medicineId: medicine.id,
          batchNumber: dto.batchNumber || `BAT-${Date.now().toString().slice(-5)}`,
          mfgDate: new Date(),
          expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : new Date(Date.now() + 365 * 24 * 3600 * 1000 * 2),
          quantity: openingQty,
          purchasePrice: Number(medicine.purchasePrice),
          mrp: Number(medicine.mrp),
          status: 'Safe'
        }
      });
    }

    return {
      success: true,
      medicine
    };
  }

  async importMasterMedicinesBulk(
    tenantCode: string,
    dto: { masterMedicineIds?: string[]; openingQty?: number }
  ) {
    const tenant = await this.resolveTenantWithBranch(tenantCode);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const ids = Array.isArray(dto?.masterMedicineIds) ? dto.masterMedicineIds.filter(Boolean) : [];
    if (ids.length === 0) {
      throw new BadRequestException('Please select at least one product to import.');
    }

    const isWholesale =
      tenant.businessType === 'WHOLESALE_DISTRIBUTOR' ||
      tenant.businessType === 'SUPER_STOCKIST' ||
      tenant.businessType === 'MANUFACTURING';

    const res = await seedDefaultCatalogForTenant(this.prisma, {
      tenantId: tenant.id,
      branchId: tenant.branches[0]?.id || null,
      isWholesale,
      explicitIds: ids,
      openingQtyOverride: Number.isFinite(Number(dto.openingQty)) ? Number(dto.openingQty) : 50
    });

    return {
      success: true,
      addedCount: res.addedCount,
      message: `Imported ${res.addedCount} product(s) into ${tenant.businessName}.`
    };
  }

  async syncDefaultCatalogForTenant(
    tenantCode: string,
    dto: { productType?: string; openingQty?: number }
  ) {
    const tenant = await this.resolveTenantWithBranch(tenantCode);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const isWholesale =
      tenant.businessType === 'WHOLESALE_DISTRIBUTOR' ||
      tenant.businessType === 'SUPER_STOCKIST' ||
      tenant.businessType === 'MANUFACTURING';

    const typeFilter = dto?.productType && dto.productType !== 'ALL' ? [dto.productType] : undefined;
    const res = await seedDefaultCatalogForTenant(this.prisma, {
      tenantId: tenant.id,
      branchId: tenant.branches[0]?.id || null,
      isWholesale,
      minExpectedCount: 15000,
      productTypes: typeFilter,
      openingQtyOverride: Number.isFinite(Number(dto?.openingQty)) ? Number(dto.openingQty) : undefined
    });

    const totalCount = await this.prisma.medicine.count({ where: { tenantId: tenant.id } });
    return {
      success: true,
      addedCount: res.addedCount,
      totalCount,
      message:
        res.addedCount > 0
          ? `Added ${res.addedCount.toLocaleString('en-IN')} default product(s) — store now has ${totalCount.toLocaleString('en-IN')} total products.`
          : `All ${totalCount.toLocaleString('en-IN')} default products are already synced in your store.`
    };
  }

  async getMedicines(tenantCode: string) {
    const tenant = await this.resolveTenantWithBranch(tenantCode);
    if (!tenant) return [];

    let medicines = await this.prisma.medicine.findMany({
      where: { tenantId: tenant.id },
      include: { batches: true },
      orderBy: { name: 'asc' }
    });

    if (medicines.length === 0) {
      const isWholesale =
        tenant.businessType === 'WHOLESALE_DISTRIBUTOR' ||
        tenant.businessType === 'SUPER_STOCKIST' ||
        tenant.businessType === 'MANUFACTURING';
      await seedDefaultCatalogForTenant(this.prisma, {
        tenantId: tenant.id,
        branchId: tenant.branches[0]?.id || null,
        isWholesale
      });
      medicines = await this.prisma.medicine.findMany({
        where: { tenantId: tenant.id },
        include: { batches: true },
        orderBy: { name: 'asc' }
      });
    }

    return medicines.map(m => {
      const stockTotal = m.batches.reduce((sum, b) => sum + (b.isQuarantined ? 0 : b.quantity), 0);
      return {
        id: m.id,
        name: m.name,
        genericName: m.genericName,
        brand: m.brand,
        manufacturer: m.manufacturer,
        composition: m.composition,
        category: m.category,
        salt: m.salt,
        hsnCode: m.hsnCode,
        gstRate: Number(m.gstRate),
        mrp: Number(m.mrp),
        purchasePrice: Number(m.purchasePrice),
        sellingPrice: Number(m.sellingPrice),
        barcode: m.barcode,
        rackNumber: m.rackNumber,
        prescriptionCategory: m.prescriptionCategory,
        status: m.status,
        minStockLevel: m.minStockLevel,
        unit: m.unit,
        currentStock: stockTotal,
        totalStock: stockTotal,
        batches: m.batches.map(b => ({
          id: b.id,
          batchNumber: b.batchNumber,
          mfgDate: b.mfgDate.toISOString().slice(0, 10),
          expiryDate: b.expiryDate.toISOString().slice(0, 10),
          quantity: b.quantity,
          purchasePrice: Number(b.purchasePrice),
          mrp: Number(b.mrp),
          status: b.status,
          isQuarantined: b.isQuarantined
        }))
      };
    });
  }

  async createMedicine(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const parsedGst =
      dto.gstRate !== undefined && dto.gstRate !== null && dto.gstRate !== ''
        ? Number(dto.gstRate)
        : 12.0;

    const medicine = await this.prisma.medicine.create({
      data: {
        tenantId: tenant.id,
        name: dto.name,
        genericName: dto.genericName?.trim() || dto.category || 'General Product',
        brand: dto.brand || '',
        manufacturer: dto.manufacturer || '',
        composition: dto.composition || dto.genericName?.trim() || '',
        category: dto.category || 'General Store & FMCG',
        salt: dto.salt || '',
        hsnCode: dto.hsnCode || '30049099',
        gstRate: Number.isFinite(parsedGst) ? parsedGst : 12.0,
        mrp: Number(dto.mrp) || 0,
        purchasePrice: Number(dto.purchasePrice) || 0,
        sellingPrice: Number(dto.sellingPrice) || Number(dto.mrp) || 0,
        barcode: dto.barcode || `${Date.now().toString().slice(-8)}`,
        rackNumber: dto.rackNumber || 'A1',
        prescriptionCategory: dto.prescriptionCategory || 'OTC',
        minStockLevel: Number(dto.minStockLevel) || 10,
        unit: dto.unit || 'Strip of 10'
      }
    });

    const openingQty = Number(dto.openingQty) || 0;
    let createdBatchCount = 0;
    if (dto.addOpeningStock && openingQty > 0) {
      const expDate = dto.expiryDate ? new Date(dto.expiryDate) : new Date(Date.now() + 730 * 24 * 3600 * 1000);
      await this.prisma.batch.create({
        data: {
          tenantId: tenant.id,
          branchId: tenant.branches[0]?.id,
          medicineId: medicine.id,
          batchNumber: dto.batchNumber?.trim() || `BAT${Date.now().toString().slice(-4)}`,
          mfgDate: new Date(),
          expiryDate: Number.isNaN(expDate.getTime()) ? new Date(Date.now() + 730 * 24 * 3600 * 1000) : expDate,
          quantity: openingQty,
          purchasePrice: Number(dto.purchasePrice) || 0,
          mrp: Number(dto.mrp) || 0,
          status: 'Safe'
        }
      });
      createdBatchCount = 1;
    }

    return {
      ...medicine,
      mrp: Number(medicine.mrp),
      purchasePrice: Number(medicine.purchasePrice),
      sellingPrice: Number(medicine.sellingPrice),
      gstRate: Number(medicine.gstRate),
      currentStock: createdBatchCount > 0 ? openingQty : 0,
      batchCount: createdBatchCount
    };
  }

  async getBatches(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    const batches = await this.prisma.batch.findMany({
      where: { tenantId: tenant.id },
      include: { medicine: true },
      orderBy: { expiryDate: 'asc' }
    });

    return batches.map(b => ({
      id: b.id,
      medicineId: b.medicineId,
      medicineName: b.medicine.name,
      rackNumber: b.medicine.rackNumber || 'A1-01',
      batchNumber: b.batchNumber,
      mfgDate: b.mfgDate.toISOString().slice(0, 10),
      expiryDate: b.expiryDate.toISOString().slice(0, 10),
      quantity: b.quantity,
      purchasePrice: Number(b.purchasePrice),
      mrp: Number(b.mrp),
      sellingPrice: Number(b.medicine.sellingPrice),
      status: b.status,
      isQuarantined: b.isQuarantined
    }));
  }

  async toggleQuarantine(tenantCode: string, batchId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const batch = await this.prisma.batch.findFirst({
      where: { id: batchId, tenantId: tenant.id }
    });
    if (!batch) throw new NotFoundException('Batch not found');

    const updated = await this.prisma.batch.update({
      where: { id: batchId },
      data: {
        isQuarantined: !batch.isQuarantined,
        status: !batch.isQuarantined ? 'Quarantined' : 'Safe'
      }
    });

    return {
      success: true,
      batchId: updated.id,
      isQuarantined: updated.isQuarantined,
      status: updated.status,
      message: updated.isQuarantined
        ? `Batch ${updated.batchNumber} has been locked in Quarantine. It cannot be billed at POS.`
        : `Batch ${updated.batchNumber} has been released from Quarantine.`
    };
  }

  async adjustStock(tenantCode: string, dto: { medicineId?: string; batchId?: string; adjustmentQty: number; reason: string }) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const { updated, previous, current, totalStock } = await this.prisma.$transaction(async (tx) => {
      let batch = dto.batchId
        ? await tx.batch.findFirst({ where: { id: dto.batchId, tenantId: tenant.id } })
        : null;

      if (!batch && dto.medicineId) {
        batch = await tx.batch.findFirst({
          where: { medicineId: dto.medicineId, tenantId: tenant.id }
        });
        if (!batch) {
          const med = await tx.medicine.findFirst({ where: { id: dto.medicineId, tenantId: tenant.id } });
          if (med) {
            batch = await tx.batch.create({
              data: {
                tenantId: tenant.id,
                branchId: tenant.branches[0]?.id,
                medicineId: med.id,
                batchNumber: `ADJ-${Date.now().toString().slice(-4)}`,
                mfgDate: new Date(),
                expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000),
                quantity: 0,
                purchasePrice: med.purchasePrice,
                mrp: med.mrp,
                status: 'Safe'
              }
            });
          }
        }
      }

      if (!batch) throw new NotFoundException('Batch or Medicine record not found');

      const prev = batch.quantity;
      const cur = Math.max(0, batch.quantity + Number(dto.adjustmentQty));

      const upd = await tx.batch.update({
        where: { id: batch.id },
        data: { quantity: cur }
      });

      const med = await tx.medicine.findUnique({ where: { id: batch.medicineId } });
      await tx.stockLedger.create({
        data: {
          tenantId: tenant.id,
          movementType: 'ADJUSTMENT',
          medicineId: batch.medicineId,
          medicineName: med?.name || 'Medicine',
          batchNumber: batch.batchNumber,
          quantity: Number(dto.adjustmentQty) || 0,
          balanceAfter: cur,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceNumber: `ADJ-${Date.now().toString().slice(-6)}`,
          performedBy: 'Inventory Manager',
          notes: dto.reason || 'Manual stock adjustment'
        }
      });

      const allMedBatches = await tx.batch.findMany({
        where: { tenantId: tenant.id, medicineId: batch.medicineId, isQuarantined: false }
      });
      return {
        updated: upd,
        previous: prev,
        current: cur,
        totalStock: allMedBatches.reduce((sum, b) => sum + b.quantity, 0)
      };
    });

    return {
      success: true,
      batch: updated,
      previous,
      current,
      totalStock
    };
  }

  async transferStock(tenantCode: string, dto: { medicineId: string; targetBranchId: string; quantity: number }) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const qty = Math.max(1, Number(dto.quantity) || 1);
    const med = await this.prisma.medicine.findFirst({
      where: { id: dto.medicineId, tenantId: tenant.id },
      include: { batches: { where: { isQuarantined: false, quantity: { gt: 0 } }, orderBy: { expiryDate: 'asc' } } }
    });
    if (!med) throw new NotFoundException('Medicine not found');

    const sourceBatch = med.batches[0];
    if (!sourceBatch || sourceBatch.quantity < qty) {
      throw new BadRequestException(`Insufficient stock in source batch. Available: ${sourceBatch?.quantity || 0}`);
    }

    const targetBranch =
      tenant.branches.find(b => b.id === dto.targetBranchId || b.branchCode === dto.targetBranchId) ||
      tenant.branches.find(b => b.id !== sourceBatch.branchId) ||
      tenant.branches[0];

    const sourceBranchId = sourceBatch.branchId || tenant.branches[0]?.id;

    await this.prisma.$transaction(async (tx) => {
      const newSrcQty = sourceBatch.quantity - qty;
      await tx.batch.update({
        where: { id: sourceBatch.id },
        data: { quantity: newSrcQty }
      });

      if (targetBranch && targetBranch.id !== sourceBranchId) {
        const destBatch = await tx.batch.findFirst({
          where: {
            tenantId: tenant.id,
            branchId: targetBranch.id,
            medicineId: med.id,
            batchNumber: sourceBatch.batchNumber
          }
        });
        if (destBatch) {
          await tx.batch.update({
            where: { id: destBatch.id },
            data: { quantity: destBatch.quantity + qty }
          });
        } else {
          await tx.batch.create({
            data: {
              tenantId: tenant.id,
              branchId: targetBranch.id,
              medicineId: med.id,
              batchNumber: `${sourceBatch.batchNumber}-${targetBranch.branchCode}`,
              mfgDate: sourceBatch.mfgDate,
              expiryDate: sourceBatch.expiryDate,
              quantity: qty,
              purchasePrice: sourceBatch.purchasePrice,
              mrp: sourceBatch.mrp,
              status: sourceBatch.status
            }
          });
        }

        if (sourceBranchId) {
          await tx.stockTransfer.create({
            data: {
              tenantId: tenant.id,
              transferNumber: `TRF/${new Date().getFullYear().toString().slice(-2)}/${Math.floor(1000 + Math.random() * 9000)}`,
              sourceBranchId,
              targetBranchId: targetBranch.id,
              status: 'COMPLETED',
              receiveDate: new Date(),
              notes: `Direct stock transfer of ${med.name}`,
              itemsJson: [{ medicineId: med.id, name: med.name, batchNumber: sourceBatch.batchNumber, quantity: qty }]
            }
          });
        }
      }

      await tx.stockLedger.create({
        data: {
          tenantId: tenant.id,
          movementType: 'TRANSFER_OUT',
          medicineId: med.id,
          medicineName: med.name,
          batchNumber: sourceBatch.batchNumber,
          quantity: -qty,
          balanceAfter: newSrcQty,
          referenceType: 'BRANCH_TRANSFER',
          referenceNumber: targetBranch?.branchCode || dto.targetBranchId,
          performedBy: 'Inventory Manager',
          notes: `Transferred ${qty} units to ${targetBranch?.name || dto.targetBranchId}`
        }
      });
    });

    return {
      success: true,
      message: `Transferred ${qty} units of ${med.name} to ${targetBranch?.name || dto.targetBranchId}`
    };
  }

  async updateMedicine(tenantCode: string, medicineId: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const updateData: any = {};
    if (dto.name) updateData.name = dto.name;
    if (dto.genericName) updateData.genericName = dto.genericName;
    if (dto.brand) updateData.brand = dto.brand;
    if (dto.manufacturer) updateData.manufacturer = dto.manufacturer;
    if (dto.composition) updateData.composition = dto.composition;
    if (dto.category) updateData.category = dto.category;
    if (dto.hsnCode) updateData.hsnCode = dto.hsnCode;
    if (dto.gstRate !== undefined) updateData.gstRate = Number(dto.gstRate);
    if (dto.mrp !== undefined) updateData.mrp = Number(dto.mrp);
    if (dto.purchasePrice !== undefined) updateData.purchasePrice = Number(dto.purchasePrice);
    if (dto.sellingPrice !== undefined) updateData.sellingPrice = Number(dto.sellingPrice);
    if (dto.rackNumber) updateData.rackNumber = dto.rackNumber;
    if (dto.prescriptionCategory) updateData.prescriptionCategory = dto.prescriptionCategory;
    if (dto.unit) updateData.unit = dto.unit;
    if (dto.minStockLevel !== undefined) updateData.minStockLevel = Number(dto.minStockLevel);

    const res = await this.prisma.medicine.updateMany({
      where: { id: medicineId, tenantId: tenant.id },
      data: updateData
    });

    return {
      success: true,
      message: 'Medicine updated successfully in store inventory',
      count: res.count
    };
  }

  async deleteMedicine(tenantCode: string, medicineId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const res = await this.prisma.$transaction(async (tx) => {
      await tx.batch.deleteMany({
        where: { medicineId, tenantId: tenant.id }
      });

      return tx.medicine.deleteMany({
        where: { id: medicineId, tenantId: tenant.id }
      });
    });

    return {
      success: true,
      message: 'Medicine removed from store inventory',
      count: res.count
    };
  }
}
