import * as crypto from 'crypto';
import { getDefaultMedicalCatalog } from './defaultMedicalCatalog';

const tenantSeedLocks = new Map<string, Promise<{ skipped: boolean; existingCount: number; addedCount: number }>>();

async function createManyChunked(
  delegate: { createMany: (args: any) => Promise<any> },
  rows: any[],
  chunkSize = 500
): Promise<void> {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    if (chunk.length === 0) continue;
    await delegate.createMany({ data: chunk });
  }
}

export async function seedDefaultCatalogForTenant(
  prisma: any,
  options: {
    tenantId: string;
    branchId?: string | null;
    isWholesale?: boolean;
    batchPrefix?: string;
    minExpectedCount?: number;
  }
): Promise<{ skipped: boolean; existingCount: number; addedCount: number }> {
  const { tenantId, isWholesale = false, minExpectedCount = 10000 } = options;
  if (!tenantId) {
    return { skipped: true, existingCount: 0, addedCount: 0 };
  }

  const inflight = tenantSeedLocks.get(tenantId);
  if (inflight) {
    return inflight;
  }

  const job = (async () => {
    const existingCount = await prisma.medicine.count({ where: { tenantId } });
    if (existingCount >= minExpectedCount) {
      return { skipped: true, existingCount, addedCount: 0 };
    }

    const catalog = getDefaultMedicalCatalog();
    const existingMeds = await prisma.medicine.findMany({
      where: { tenantId },
      select: { name: true }
    });
    const seenNames = new Set<string>(
      existingMeds.map((m: { name: string }) => String(m.name || '').trim().toLowerCase())
    );

    let branchId = options.branchId || null;
    if (!branchId) {
      const branch = await prisma.branch.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'asc' },
        select: { id: true }
      });
      branchId = branch?.id || null;
    }

    const prefix = options.batchPrefix || (isWholesale ? 'WB' : 'PH');
    const mfgDate = new Date('2026-01-01');
    const expDates = [
      new Date('2028-06-30'),
      new Date('2028-12-31'),
      new Date('2029-06-30'),
      new Date('2029-12-31')
    ];

    const medRows: any[] = [];
    const batchRows: any[] = [];

    for (let i = 0; i < catalog.length; i++) {
      const item = catalog[i];
      const normName = item.name.trim().toLowerCase();
      if (!normName || seenNames.has(normName)) continue;
      seenNames.add(normName);

      const medId = crypto.randomUUID();
      const mrp = Number(item.standardMrp) || 100;
      const purchasePrice = Number(item.purchasePrice) || Math.round(mrp * 0.72 * 100) / 100;
      const sellingPrice = isWholesale
        ? Math.round(mrp * 0.8 * 100) / 100
        : Number(item.sellingPrice) || Math.round(mrp * 0.91 * 100) / 100;

      medRows.push({
        id: medId,
        tenantId,
        name: item.name,
        genericName: item.genericName,
        brand: item.brand,
        manufacturer: item.manufacturer,
        composition: item.composition,
        category: item.category,
        salt: item.salt,
        hsnCode: item.hsnCode,
        gstRate: item.gstRate,
        mrp,
        purchasePrice,
        sellingPrice,
        barcode: item.barcode,
        rackNumber: item.rackNumber,
        prescriptionCategory: item.prescriptionCategory,
        status: 'Active',
        minStockLevel: 10,
        unit: item.standardPackaging
      });

      const openingQty = isWholesale ? 140 + ((i * 7) % 180) : 45 + ((i * 5) % 95);
      batchRows.push({
        id: crypto.randomUUID(),
        tenantId,
        medicineId: medId,
        branchId,
        batchNumber: `${prefix}-${String(i + 1).padStart(5, '0')}`,
        mfgDate,
        expiryDate: expDates[i % expDates.length],
        quantity: openingQty,
        purchasePrice,
        mrp,
        status: 'Safe',
        isQuarantined: false
      });
    }

    if (medRows.length > 0) {
      const insertBatches = async (client: any) => {
        await createManyChunked(client.medicine, medRows, 800);
        await createManyChunked(client.batch, batchRows, 800);
      };
      if (typeof prisma.$transaction === 'function') {
        await prisma.$transaction(insertBatches, { timeout: 60000 });
      } else {
        await insertBatches(prisma);
      }
    }

    return {
      skipped: false,
      existingCount,
      addedCount: medRows.length
    };
  })().finally(() => {
    tenantSeedLocks.delete(tenantId);
  });

  tenantSeedLocks.set(tenantId, job);
  return job;
}

export async function ensureDefaultCatalogForActiveTenants(prisma: any): Promise<void> {
  const tenants = await prisma.tenant.findMany({
    where: {
      status: 'ACTIVE',
      tenantCode: { not: 'TNT-MASTER-FORMULARY' }
    },
    include: {
      branches: {
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { id: true }
      }
    }
  });

  for (const t of tenants) {
    const isWholesale =
      t.businessType === 'WHOLESALE_DISTRIBUTOR' ||
      t.businessType === 'SUPER_STOCKIST' ||
      t.businessType === 'MANUFACTURING';
    const res = await seedDefaultCatalogForTenant(prisma, {
      tenantId: t.id,
      branchId: t.branches[0]?.id || null,
      isWholesale,
      batchPrefix: isWholesale ? 'W26' : 'R26'
    });
    if (!res.skipped && res.addedCount > 0) {
      console.log(
        `[CATALOG-SEED] Loaded ${res.addedCount} default products (total >= ${res.existingCount + res.addedCount}) for ${t.tenantCode}`
      );
    }
  }
}
