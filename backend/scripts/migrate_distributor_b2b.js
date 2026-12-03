const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  console.log('--- Applying B2B & Distributor Wholesale ERP Migrations ---');

  const statements = [
    // 1. Distributor table upgrades
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "businessId" VARCHAR(50);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "wholesaleDlNo20B" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "wholesaleDlNo21B" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "fssaiNumber" VARCHAR(50);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "panNumber" VARCHAR(20);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "bankName" VARCHAR(150);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "bankAccountNumber" VARCHAR(50);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "bankIfsc" VARCHAR(20);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "bankBranch" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "warehouseAddress" TEXT;`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "warehouseCity" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "warehouseState" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "warehousePincode" VARCHAR(10);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "warehouseCapacitySqFt" INT DEFAULT 5000;`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "verificationStatus" VARCHAR(30) DEFAULT 'APPROVED';`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMPTZ;`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "verifiedBy" VARCHAR(100);`,
    `ALTER TABLE "Distributor" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;`,

    // 2. B2BConnection table (Distributor <-> Retailer Network)
    `CREATE TABLE IF NOT EXISTS "B2BConnection" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "distributorTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "retailerTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
      "requestedBy" VARCHAR(30) NOT NULL DEFAULT 'DISTRIBUTOR',
      "creditLimit" DECIMAL(12, 2) NOT NULL DEFAULT 100000.00,
      "creditDays" INT NOT NULL DEFAULT 30,
      "pricingCategory" VARCHAR(50) NOT NULL DEFAULT 'Standard B2B',
      "outstandingBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "B2BConnection_dist_ret_unique" UNIQUE ("distributorTenantId", "retailerTenantId")
    );`,
    `CREATE INDEX IF NOT EXISTS "B2BConnection_dist_idx" ON "B2BConnection"("distributorTenantId");`,
    `CREATE INDEX IF NOT EXISTS "B2BConnection_ret_idx" ON "B2BConnection"("retailerTenantId");`,
    `CREATE INDEX IF NOT EXISTS "B2BConnection_status_idx" ON "B2BConnection"("status");`,

    // 3. B2BOrder table (Complete B2B Order Lifecycle)
    `CREATE TABLE IF NOT EXISTS "B2BOrder" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "orderNumber" VARCHAR(50) NOT NULL UNIQUE,
      "distributorTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "retailerTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "retailerName" VARCHAR(200) NOT NULL,
      "retailerGstin" VARCHAR(20),
      "retailerAddress" TEXT,
      "retailerPhone" VARCHAR(25),
      "orderDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "status" VARCHAR(40) NOT NULL DEFAULT 'PLACED',
      "subTotal" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "taxAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "discountAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "totalAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "rejectionReason" TEXT,
      "transporterName" VARCHAR(150),
      "vehicleNumber" VARCHAR(50),
      "lrNumber" VARCHAR(50),
      "dispatchedAt" TIMESTAMPTZ,
      "deliveredAt" TIMESTAMPTZ,
      "itemsJson" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "invoiceNumber" VARCHAR(50),
      "grnNumber" VARCHAR(50),
      "salesmanName" VARCHAR(100),
      "notes" TEXT,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "B2BOrder_dist_status_idx" ON "B2BOrder"("distributorTenantId", "status");`,
    `CREATE INDEX IF NOT EXISTS "B2BOrder_ret_status_idx" ON "B2BOrder"("retailerTenantId", "status");`,
    `CREATE INDEX IF NOT EXISTS "B2BOrder_orderNum_idx" ON "B2BOrder"("orderNumber");`,

    // 4. B2BGRN table (Goods Received Note & Inwarding)
    `CREATE TABLE IF NOT EXISTS "B2BGRN" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "grnNumber" VARCHAR(50) NOT NULL UNIQUE,
      "orderId" UUID,
      "orderNumber" VARCHAR(50) NOT NULL,
      "invoiceNumber" VARCHAR(50),
      "distributorTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "retailerTenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "distributorName" VARCHAR(200) NOT NULL,
      "receivedDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "verifiedBy" VARCHAR(100) NOT NULL DEFAULT 'Store Pharmacist',
      "status" VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
      "itemsJson" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "totalAcceptedAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "totalDiscrepancyAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "discrepancyReason" TEXT,
      "retailerNotes" TEXT,
      "inwardedToStock" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "B2BGRN_ret_idx" ON "B2BGRN"("retailerTenantId");`,
    `CREATE INDEX IF NOT EXISTS "B2BGRN_dist_idx" ON "B2BGRN"("distributorTenantId");`,

    // 5. WholesaleScheme table
    `CREATE TABLE IF NOT EXISTS "WholesaleScheme" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "schemeName" VARCHAR(150) NOT NULL,
      "medicineName" VARCHAR(150) NOT NULL,
      "schemeType" VARCHAR(40) NOT NULL DEFAULT 'BUY_X_GET_Y_FREE',
      "buyQuantity" INT NOT NULL DEFAULT 10,
      "freeQuantity" INT NOT NULL DEFAULT 1,
      "discountPercent" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
      "minOrderValue" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "startDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "endDate" TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 days',
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "WholesaleScheme_tenant_active_idx" ON "WholesaleScheme"("tenantId", "isActive");`,

    // 6. Warehouse table
    `CREATE TABLE IF NOT EXISTS "Warehouse" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "warehouseCode" VARCHAR(30) NOT NULL,
      "name" VARCHAR(150) NOT NULL,
      "address" TEXT NOT NULL,
      "city" VARCHAR(100) NOT NULL,
      "state" VARCHAR(100) NOT NULL,
      "pincode" VARCHAR(10) NOT NULL,
      "capacitySqFt" INT NOT NULL DEFAULT 5000,
      "managerName" VARCHAR(100) NOT NULL,
      "managerPhone" VARCHAR(20) NOT NULL,
      "isMain" BOOLEAN NOT NULL DEFAULT false,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "Warehouse_tenant_code_unique" UNIQUE ("tenantId", "warehouseCode")
    );`,

    // 7. Salesman table
    `CREATE TABLE IF NOT EXISTS "Salesman" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "name" VARCHAR(150) NOT NULL,
      "phone" VARCHAR(20) NOT NULL,
      "email" VARCHAR(150),
      "routeArea" VARCHAR(100),
      "targetMonthlySales" DECIMAL(12, 2) NOT NULL DEFAULT 500000.00,
      "commissionPercent" DECIMAL(5, 2) NOT NULL DEFAULT 2.50,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (e) {
      console.log('SQL note:', e.message);
    }
  }

  // Seed sample distributor profiles & B2B Connections
  const distTenants = await prisma.tenant.findMany({
    where: { businessType: { in: ['WHOLESALE_DISTRIBUTOR', 'SUPER_STOCKIST'] } }
  });

  const retailTenant = await prisma.tenant.findUnique({
    where: { tenantCode: 'TNT-RETAIL-001' }
  });

  let seq = 1;
  for (const d of distTenants) {
    const businessId = `PS-DIS-${String(seq).padStart(6, '0')}`;
    seq++;

    // Ensure Distributor profile exists with permanent businessId
    const existing = await prisma.distributor.findUnique({ where: { tenantId: d.id } });
    if (!existing) {
      await prisma.distributor.create({
        data: {
          tenantId: d.id,
          wholesaleDlNo: `MH-PUN-W-${2024 + (seq % 3)}-${1000 + seq}`,
          defaultCreditDays: 30,
          defaultRoute: 'Zone 1 - Pune & Pimpri-Chinchwad'
        }
      });
    }

    await prisma.$executeRawUnsafe(`
      UPDATE "Distributor" 
      SET "businessId" = COALESCE("businessId", '${businessId}'),
          "wholesaleDlNo20B" = COALESCE("wholesaleDlNo20B", '20B-MH-PUN-${10000 + seq}'),
          "wholesaleDlNo21B" = COALESCE("wholesaleDlNo21B", '21B-MH-PUN-${10000 + seq}'),
          "fssaiNumber" = COALESCE("fssaiNumber", '11521034000${seq}'),
          "panNumber" = COALESCE("panNumber", 'AAACD${1000 + seq}K'),
          "bankName" = COALESCE("bankName", 'HDFC Bank Ltd'),
          "bankAccountNumber" = COALESCE("bankAccountNumber", '502000${123456 + seq}'),
          "bankIfsc" = COALESCE("bankIfsc", 'HDFC0001234'),
          "bankBranch" = COALESCE("bankBranch", 'FC Road Branch, Pune'),
          "warehouseAddress" = COALESCE("warehouseAddress", 'Plot 12-14, Marketyard Pharma Hub, Gultekdi'),
          "warehouseCity" = COALESCE("warehouseCity", 'Pune'),
          "warehouseState" = COALESCE("warehouseState", 'Maharashtra'),
          "warehousePincode" = COALESCE("warehousePincode", '411037'),
          "verificationStatus" = 'APPROVED'
      WHERE "tenantId" = '${d.id}';
    `);

    // Create B2B Connection with TNT-RETAIL-001 if retailTenant exists
    if (retailTenant) {
      await prisma.$executeRawUnsafe(`
        INSERT INTO "B2BConnection" ("id", "distributorTenantId", "retailerTenantId", "status", "requestedBy", "creditLimit", "creditDays", "pricingCategory", "outstandingBalance", "createdAt", "updatedAt")
        VALUES (gen_random_uuid(), '${d.id}', '${retailTenant.id}', 'ACTIVE', 'DISTRIBUTOR', 150000.00, 30, 'Tier 1 Preferred Retailer', 0.00, NOW(), NOW())
        ON CONFLICT ("distributorTenantId", "retailerTenantId") DO NOTHING;
      `);
    }

    // Seed sample B2B Orders for primary distributor
    if (seq === 2 && retailTenant) {
      const orderCount = await prisma.$queryRawUnsafe(`SELECT count(*) FROM "B2BOrder" WHERE "distributorTenantId" = '${d.id}'`);
      if (Number(orderCount[0].count) === 0) {
        console.log('Seeding initial B2B wholesale orders for distributor:', d.businessName);
        const sampleOrders = [
          {
            orderNumber: 'B2B-ORD-2026-1001',
            status: 'DELIVERED',
            subTotal: 38400.00,
            taxAmount: 4608.00,
            discountAmount: 1920.00,
            totalAmount: 41088.00,
            items: [
              { name: 'Augmentin 625 Duo Tablet', quantity: 100, freeQty: 10, rate: 195.00, mrp: 223.50, batchNumber: 'AUG24B10', expiryDate: '2026-10-31', gst: 12 },
              { name: 'Pan-D Capsule', quantity: 50, freeQty: 5, rate: 165.00, mrp: 199.00, batchNumber: 'PND24A02', expiryDate: '2027-03-31', gst: 12 },
              { name: 'Dolo 650 Tablet', quantity: 200, freeQty: 20, rate: 28.00, mrp: 33.60, batchNumber: 'DLO24F18', expiryDate: '2027-06-30', gst: 12 }
            ],
            invoiceNumber: 'WS-INV-2026-501',
            grnNumber: 'GRN-2026-001',
            transporter: 'Apex Pharma Logistics',
            vehicle: 'MH-12-RN-8812'
          },
          {
            orderNumber: 'B2B-ORD-2026-1002',
            status: 'DISPATCHED',
            subTotal: 24500.00,
            taxAmount: 2940.00,
            discountAmount: 1225.00,
            totalAmount: 26215.00,
            items: [
              { name: 'Azithral 500 Tablet', quantity: 80, freeQty: 8, rate: 110.00, mrp: 132.00, batchNumber: 'AZT24C05', expiryDate: '2026-08-31', gst: 12 },
              { name: 'Shelcal 500 Tablet', quantity: 120, freeQty: 12, rate: 105.00, mrp: 131.00, batchNumber: 'SHL24J12', expiryDate: '2026-12-31', gst: 12 }
            ],
            invoiceNumber: 'WS-INV-2026-502',
            transporter: 'SpeedLine Pharma Express',
            vehicle: 'MH-12-PQ-4510'
          },
          {
            orderNumber: 'B2B-ORD-2026-1003',
            status: 'PLACED',
            subTotal: 15200.00,
            taxAmount: 1824.00,
            discountAmount: 760.00,
            totalAmount: 16264.00,
            items: [
              { name: 'Telma-H Tablet', quantity: 40, freeQty: 4, rate: 240.00, mrp: 285.00, batchNumber: 'TEL23H04', expiryDate: '2026-11-30', gst: 12 },
              { name: 'Glycomet-GP 2 Tablet', quantity: 50, freeQty: 5, rate: 120.00, mrp: 145.00, batchNumber: 'GLY24A1', expiryDate: '2027-12-31', gst: 12 }
            ]
          }
        ];

        for (const ord of sampleOrders) {
          await prisma.$executeRawUnsafe(`
            INSERT INTO "B2BOrder" (
              "id", "orderNumber", "distributorTenantId", "retailerTenantId", "retailerName", "retailerGstin", "retailerAddress", "retailerPhone",
              "orderDate", "status", "subTotal", "taxAmount", "discountAmount", "totalAmount", "transporterName", "vehicleNumber",
              "itemsJson", "invoiceNumber", "grnNumber", "createdAt", "updatedAt"
            ) VALUES (
              gen_random_uuid(), '${ord.orderNumber}', '${d.id}', '${retailTenant.id}', '${retailTenant.businessName}', '${retailTenant.gstin || '27AABCS1429K1Z5'}',
              '12, Apollo Clinic Complex, FC Road, Pune', '${retailTenant.primaryPhone}', NOW(), '${ord.status}',
              ${ord.subTotal}, ${ord.taxAmount}, ${ord.discountAmount}, ${ord.totalAmount}, '${ord.transporter || ''}', '${ord.vehicle || ''}',
              '${JSON.stringify(ord.items)}'::jsonb, '${ord.invoiceNumber || ''}', '${ord.grnNumber || ''}', NOW(), NOW()
            );
          `);
        }

        // Seed sample GRN for the delivered order
        await prisma.$executeRawUnsafe(`
          INSERT INTO "B2BGRN" (
            "id", "grnNumber", "orderNumber", "invoiceNumber", "distributorTenantId", "retailerTenantId", "distributorName",
            "receivedDate", "verifiedBy", "status", "itemsJson", "totalAcceptedAmount", "totalDiscrepancyAmount", "inwardedToStock", "createdAt", "updatedAt"
          ) VALUES (
            gen_random_uuid(), 'GRN-2026-001', 'B2B-ORD-2026-1001', 'WS-INV-2026-501', '${d.id}', '${retailTenant.id}', '${d.businessName}',
            NOW() - INTERVAL '2 days', 'Dr. Priya Venkatraman (Pharmacist In-charge)', 'APPROVED',
            '${JSON.stringify(sampleOrders[0].items)}'::jsonb, 41088.00, 0.00, true, NOW(), NOW()
          ) ON CONFLICT ("grnNumber") DO NOTHING;
        `);

        // Seed Warehouses
        await prisma.$executeRawUnsafe(`
          INSERT INTO "Warehouse" ("id", "tenantId", "warehouseCode", "name", "address", "city", "state", "pincode", "capacitySqFt", "managerName", "managerPhone", "isMain", "isActive", "createdAt", "updatedAt")
          VALUES 
          (gen_random_uuid(), '${d.id}', 'WH-01', 'Central Marketyard Depot', 'Gala 101-105, Marketyard Gate 4', 'Pune', 'Maharashtra', '411037', 12000, 'Mahesh Deshmukh', '+91 98221 44556', true, true, NOW(), NOW()),
          (gen_random_uuid(), '${d.id}', 'WH-02', 'PCMC Industrial Warehouse', 'Plot 88, Bhosari MIDC', 'Pimpri-Chinchwad', 'Maharashtra', '411026', 8000, 'Santosh Kadam', '+91 98222 55667', false, true, NOW(), NOW())
          ON CONFLICT ("tenantId", "warehouseCode") DO NOTHING;
        `);

        // Seed Salesmen
        await prisma.$executeRawUnsafe(`
          INSERT INTO "Salesman" ("id", "tenantId", "name", "phone", "email", "routeArea", "targetMonthlySales", "commissionPercent", "isActive", "createdAt", "updatedAt")
          VALUES
          (gen_random_uuid(), '${d.id}', 'Sachin More', '+91 98601 22334', 'sachin.more@distributor.in', 'Route 1 - FC Road & Shivajinagar', 600000.00, 2.50, true, NOW(), NOW()),
          (gen_random_uuid(), '${d.id}', 'Vikas Gaikwad', '+91 98602 33445', 'vikas.gaikwad@distributor.in', 'Route 2 - Kothrud & Karve Nagar', 500000.00, 2.50, true, NOW(), NOW()),
          (gen_random_uuid(), '${d.id}', 'Rahul Jagtap', '+91 98603 44556', 'rahul.jagtap@distributor.in', 'Route 3 - Hadapsar & Magarpatta', 450000.00, 2.50, true, NOW(), NOW());
        `);

        // Seed Schemes
        await prisma.$executeRawUnsafe(`
          INSERT INTO "WholesaleScheme" ("id", "tenantId", "schemeName", "medicineName", "schemeType", "buyQuantity", "freeQuantity", "discountPercent", "minOrderValue", "startDate", "endDate", "isActive", "createdAt", "updatedAt")
          VALUES
          (gen_random_uuid(), '${d.id}', 'Antibiotic Super Bonanza (10+1)', 'Augmentin 625 Duo Tablet', 'BUY_X_GET_Y_FREE', 10, 1, 0.00, 5000.00, NOW(), NOW() + INTERVAL '30 days', true, NOW(), NOW()),
          (gen_random_uuid(), '${d.id}', 'Gastric Care Monsoon Offer (10+1)', 'Pan-D Capsule', 'BUY_X_GET_Y_FREE', 10, 1, 2.00, 3000.00, NOW(), NOW() + INTERVAL '30 days', true, NOW(), NOW()),
          (gen_random_uuid(), '${d.id}', 'Analgesic Bulk Tier (20+2)', 'Dolo 650 Tablet', 'BUY_X_GET_Y_FREE', 20, 2, 3.00, 2000.00, NOW(), NOW() + INTERVAL '30 days', true, NOW(), NOW());
        `);
      }
    }
  }

  console.log('--- B2B Distributor Migration & Seeding Completed Successfully ---');
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
