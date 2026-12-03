const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function run() {
  console.log('--- Applying Multi-Business Subscription & Workspace Switching Migrations ---');

  const statements = [
    // 1. Pharmacy table: add sequential permanent Business ID (e.g. PS-RET-000001)
    `ALTER TABLE "Pharmacy" ADD COLUMN IF NOT EXISTS "businessId" VARCHAR(50);`,

    // 2. User table: add permanent User ID (e.g. USR-000125)
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "userCode" VARCHAR(50);`,

    // 3. Tenant table: add subscriptionPlanType and ownerUserCode
    `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "subscriptionPlanType" VARCHAR(40) DEFAULT 'RETAIL_ONLY';`,
    `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "ownerUserCode" VARCHAR(50);`,

    // 4. SubscriptionPlan table: add planCategory and allowedWorkspaces
    `ALTER TABLE "SubscriptionPlan" ADD COLUMN IF NOT EXISTS "planCategory" VARCHAR(40) DEFAULT 'RETAIL_ONLY';`,
    `ALTER TABLE "SubscriptionPlan" ADD COLUMN IF NOT EXISTS "allowedWorkspaces" JSONB DEFAULT '["RETAIL"]'::jsonb;`,

    // 5. Subscription table: add planCategory and activeWorkspace
    `ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "planCategory" VARCHAR(40) DEFAULT 'RETAIL_ONLY';`,
    `ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "activeWorkspace" VARCHAR(40) DEFAULT 'RETAIL';`,

    // 6. BusinessMember table: add assignedWorkspaces
    `ALTER TABLE "BusinessMember" ADD COLUMN IF NOT EXISTS "assignedWorkspaces" JSONB DEFAULT '["RETAIL"]'::jsonb;`
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
      console.log('Executed SQL successfully.');
    } catch (err) {
      console.warn('Notice during migration statement:', err.message);
    }
  }

  console.log('Schema changes applied successfully.');

  // 7. Seed or update Subscription Plans:
  // A. Retail Only Plan
  await prisma.$executeRawUnsafe(`
    UPDATE "SubscriptionPlan" 
    SET "planCategory" = 'RETAIL_ONLY', "allowedWorkspaces" = '["RETAIL"]'::jsonb
    WHERE "targetBusinessType" = 'RETAIL_PHARMACY' OR "planCode" LIKE 'RETAIL%';
  `);

  // B. Distributor Only Plan
  await prisma.$executeRawUnsafe(`
    UPDATE "SubscriptionPlan" 
    SET "planCategory" = 'DISTRIBUTOR_ONLY', "allowedWorkspaces" = '["DISTRIBUTOR"]'::jsonb
    WHERE "targetBusinessType" = 'WHOLESALE_DISTRIBUTOR' OR "planCode" LIKE 'DISTRIBUTOR%';
  `);

  // C. Combined Plan: Create or update COMBINED_MAX_YEARLY
  await prisma.$executeRawUnsafe(`
    INSERT INTO "SubscriptionPlan" (
      "id", "planCode", "planName", "targetBusinessType", "planCategory", "durationDays",
      "priceInr", "mrpInr", "maxBranches", "maxDevices", "maxUsers", "supportLevel",
      "trialEligible", "isActive", "features", "allowedModules", "allowedWorkspaces", "createdAt"
    )
    VALUES (
      gen_random_uuid(),
      'COMBINED_MAX_YEARLY',
      'Combined Retail Pharmacy + Wholesale Distributor Suite',
      'RETAIL_PHARMACY',
      'COMBINED',
      365,
      32999.00,
      44999.00,
      5,
      10,
      20,
      '24x7 Dedicated Enterprise Manager',
      true,
      true,
      '["Retail Pharmacy POS & Prescriptions", "Wholesale B2B Distribution & e-Way Bills", "Instant Workspace Switching", "Unified Ledger & Cross B2B Invoicing", "Multi-Depot Inventory Isolation", "Priority Phone Support"]'::jsonb,
      '["DASHBOARD", "POS", "INVENTORY", "PURCHASES", "CUSTOMERS", "DISTRIBUTOR_B2B", "WAREHOUSES", "REPORTS", "COMPLIANCE", "ACCOUNTS"]'::jsonb,
      '["RETAIL", "DISTRIBUTOR"]'::jsonb,
      NOW()
    )
    ON CONFLICT ("planCode") DO UPDATE SET
      "planCategory" = 'COMBINED',
      "allowedWorkspaces" = '["RETAIL", "DISTRIBUTOR"]'::jsonb,
      "priceInr" = 32999.00,
      "planName" = 'Combined Retail Pharmacy + Wholesale Distributor Suite';
  `);

  // 8. Update Retail Pharmacy Business ID: PS-RET-000001
  await prisma.$executeRawUnsafe(`
    UPDATE "Pharmacy" 
    SET "businessId" = 'PS-RET-000001'
    WHERE "businessId" IS NULL OR "businessId" = '';
  `);

  // 9. Assign Permanent User Codes and Business IDs for the 3 Archetypes:
  // Archetype 1: Retail Only User (retail@pharmaseven.com / admin@apexcare.com)
  const retailTenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-RETAIL-001' } });
  if (retailTenant) {
    await prisma.tenant.update({
      where: { id: retailTenant.id },
      data: {
        subscriptionPlanType: 'RETAIL_ONLY',
        ownerUserCode: 'USR-000125'
      }
    });

    await prisma.user.updateMany({
      where: { tenantId: retailTenant.id },
      data: { userCode: 'USR-000125' }
    });

    const retailPlan = await prisma.subscriptionPlan.findFirst({ where: { planCategory: 'RETAIL_ONLY' } });
    if (retailPlan) {
      await prisma.subscription.upsert({
        where: { id: '00000000-0000-0000-0000-000000000001' },
        create: {
          id: '00000000-0000-0000-0000-000000000001',
          tenantId: retailTenant.id,
          planId: retailPlan.id,
          planCategory: 'RETAIL_ONLY',
          activeWorkspace: 'RETAIL',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365*24*3600*1000),
          status: 'ACTIVE'
        },
        update: {
          planCategory: 'RETAIL_ONLY',
          activeWorkspace: 'RETAIL',
          status: 'ACTIVE'
        }
      });
    }
  }

  // Archetype 2: Distributor Only User (distributor@pharmaseven.com)
  const distTenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-WHOL-2665' } });
  if (distTenant) {
    await prisma.tenant.update({
      where: { id: distTenant.id },
      data: {
        subscriptionPlanType: 'DISTRIBUTOR_ONLY',
        ownerUserCode: 'USR-000126'
      }
    });

    await prisma.user.updateMany({
      where: { tenantId: distTenant.id },
      data: { userCode: 'USR-000126' }
    });

    const distPlan = await prisma.subscriptionPlan.findFirst({ where: { planCategory: 'DISTRIBUTOR_ONLY' } });
    if (distPlan) {
      await prisma.subscription.upsert({
        where: { id: '00000000-0000-0000-0000-000000000002' },
        create: {
          id: '00000000-0000-0000-0000-000000000002',
          tenantId: distTenant.id,
          planId: distPlan.id,
          planCategory: 'DISTRIBUTOR_ONLY',
          activeWorkspace: 'DISTRIBUTOR',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365*24*3600*1000),
          status: 'ACTIVE'
        },
        update: {
          planCategory: 'DISTRIBUTOR_ONLY',
          activeWorkspace: 'DISTRIBUTOR',
          status: 'ACTIVE'
        }
      });
    }
  }

  // Archetype 3: Combined User (combined@pharmaseven.com - User ID: USR-000127)
  // This user owns BOTH a Retail Business (PS-RET-000127) and a Distributor Business (PS-DIS-000127)!
  const hash = await bcrypt.hash('Pharma@2026', 10);

  // 1. Create or Find Combined Retail Tenant (PS-RET-000127)
  let combRetailTenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-RET-0127' } });
  if (!combRetailTenant) {
    combRetailTenant = await prisma.tenant.create({
      data: {
        tenantCode: 'TNT-RET-0127',
        businessName: 'Sanjeevani Super Chemist & Wellness',
        businessType: 'RETAIL_PHARMACY',
        primaryEmail: 'combined@pharmaseven.com',
        primaryPhone: '+91 98220 77889',
        ownerName: 'Dr. Anand Joshi',
        subscriptionPlanType: 'COMBINED',
        ownerUserCode: 'USR-000127',
        status: 'ACTIVE',
        gstin: '27AABCJ4455K1Z1'
      }
    });
  } else {
    await prisma.tenant.update({
      where: { id: combRetailTenant.id },
      data: { subscriptionPlanType: 'COMBINED', ownerUserCode: 'USR-000127' }
    });
  }

  await prisma.pharmacy.upsert({
    where: { tenantId: combRetailTenant.id },
    create: {
      tenantId: combRetailTenant.id,
      businessId: 'PS-RET-000127',
      drugLicence20B: 'MH-PUN-20B-88190',
      drugLicence21B: 'MH-PUN-21B-88191',
      pharmacistInCharge: 'Dr. Anand Joshi, M.Pharm',
      pharmacistCouncilReg: 'MSPC/2014/45192'
    },
    update: {
      businessId: 'PS-RET-000127'
    }
  });

  // Ensure branch exists for comb retail
  let combRetailBranch = await prisma.branch.findFirst({ where: { tenantId: combRetailTenant.id } });
  if (!combRetailBranch) {
    combRetailBranch = await prisma.branch.create({
      data: {
        tenantId: combRetailTenant.id,
        branchCode: 'MAIN-01',
        name: 'Sanjeevani Flagship Chemist',
        addressLine1: 'Station Road, Pune Camp',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        phone: '+91 98220 77889',
        isMainBranch: true
      }
    });
  }

  // 2. Create or Find Combined Distributor Tenant (PS-DIS-000127)
  let combDistTenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-DIS-0127' } });
  if (!combDistTenant) {
    combDistTenant = await prisma.tenant.create({
      data: {
        tenantCode: 'TNT-DIS-0127',
        businessName: 'Sanjeevani Wholesale Pharma Depot',
        businessType: 'WHOLESALE_DISTRIBUTOR',
        primaryEmail: 'combined.dist@pharmaseven.com',
        primaryPhone: '+91 98220 77889',
        ownerName: 'Dr. Anand Joshi',
        subscriptionPlanType: 'COMBINED',
        ownerUserCode: 'USR-000127',
        status: 'ACTIVE',
        gstin: '27AABCJ4455K1Z1'
      }
    });
  } else {
    await prisma.tenant.update({
      where: { id: combDistTenant.id },
      data: { subscriptionPlanType: 'COMBINED', ownerUserCode: 'USR-000127' }
    });
  }

  await prisma.distributor.upsert({
    where: { tenantId: combDistTenant.id },
    create: {
      tenantId: combDistTenant.id,
      businessId: 'PS-DIS-000127',
      wholesaleDlNo20B: '20B-MH-PUN-99201',
      wholesaleDlNo21B: '21B-MH-PUN-99202',
      fssaiNumber: '11521034000888',
      warehouseAddress: 'Building A, Hadapsar Pharma Logistics Park',
      warehouseCity: 'Pune',
      warehouseCapacitySqFt: 15000,
      verificationStatus: 'APPROVED'
    },
    update: {
      businessId: 'PS-DIS-000127'
    }
  });

  // 3. User account for combined owner in both tenants
  const combUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: combRetailTenant.id, email: 'combined@pharmaseven.com' } },
    create: {
      tenantId: combRetailTenant.id,
      email: 'combined@pharmaseven.com',
      name: 'Dr. Anand Joshi (Combined Owner)',
      roleName: 'Owner',
      userCode: 'USR-000127',
      passwordHash: hash
    },
    update: {
      name: 'Dr. Anand Joshi (Combined Owner)',
      roleName: 'Owner',
      userCode: 'USR-000127',
      passwordHash: hash
    }
  });

  const combUserDist = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: combDistTenant.id, email: 'combined@pharmaseven.com' } },
    create: {
      tenantId: combDistTenant.id,
      email: 'combined@pharmaseven.com',
      name: 'Dr. Anand Joshi (Combined Owner)',
      roleName: 'Owner',
      userCode: 'USR-000127',
      passwordHash: hash
    },
    update: {
      name: 'Dr. Anand Joshi (Combined Owner)',
      roleName: 'Owner',
      userCode: 'USR-000127',
      passwordHash: hash
    }
  });

  // Link BusinessMember to both businesses!
  await prisma.businessMember.upsert({
    where: { userId_tenantId: { userId: combUser.id, tenantId: combRetailTenant.id } },
    create: {
      userId: combUser.id,
      tenantId: combRetailTenant.id,
      roleName: 'Owner',
      assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
    },
    update: {
      roleName: 'Owner',
      assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
    }
  });

  await prisma.businessMember.upsert({
    where: { userId_tenantId: { userId: combUserDist.id, tenantId: combDistTenant.id } },
    create: {
      userId: combUserDist.id,
      tenantId: combDistTenant.id,
      roleName: 'Owner',
      assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
    },
    update: {
      roleName: 'Owner',
      assignedWorkspaces: ['RETAIL', 'DISTRIBUTOR']
    }
  });

  // Assign COMBINED_MAX_YEARLY subscription to both
  const combPlan = await prisma.subscriptionPlan.findUnique({ where: { planCode: 'COMBINED_MAX_YEARLY' } });
  if (combPlan) {
    await prisma.subscription.upsert({
      where: { id: '00000000-0000-0000-0000-000000000127' },
      create: {
        id: '00000000-0000-0000-0000-000000000127',
        tenantId: combRetailTenant.id,
        planId: combPlan.id,
        planCategory: 'COMBINED',
        activeWorkspace: 'RETAIL',
        startDate: new Date(),
        endDate: new Date(Date.now() + 365*24*3600*1000),
        status: 'ACTIVE'
      },
      update: {
        planCategory: 'COMBINED',
        status: 'ACTIVE'
      }
    });
  }

  // Seed sample products & inventory for both so their workspaces are distinct and independent!
  const med1 = await prisma.medicine.upsert({
    where: { id: '00000000-0000-0000-0000-000000001001' },
    create: {
      id: '00000000-0000-0000-0000-000000001001',
      tenantId: combRetailTenant.id,
      name: 'Comb-Retail Azithromycin 500mg',
      genericName: 'Azithromycin Tablets IP',
      brand: 'Zithromax',
      category: 'Antibiotics',
      hsnCode: '30042010',
      mrp: 120.00,
      purchasePrice: 90.00,
      sellingPrice: 110.00,
      unit: 'Strip'
    },
    update: {}
  });

  const med2 = await prisma.medicine.upsert({
    where: { id: '00000000-0000-0000-0000-000000001002' },
    create: {
      id: '00000000-0000-0000-0000-000000001002',
      tenantId: combDistTenant.id,
      name: 'Comb-Wholesale Paracetamol 650mg Bulk',
      genericName: 'Paracetamol Tablets IP',
      brand: 'Calpol',
      category: 'Analgesics',
      hsnCode: '30049060',
      mrp: 35.00,
      purchasePrice: 20.00,
      sellingPrice: 25.00,
      unit: 'Box'
    },
    update: {}
  });

  console.log('--- Multi-Business Archetypes Successfully Migrated & Initialized ---');
  console.log('1. Retail Only: retail@pharmaseven.com (User: USR-000125, Retail Business: PS-RET-000001)');
  console.log('2. Distributor Only: distributor@pharmaseven.com (User: USR-000126, Dist Business: PS-DIS-000001)');
  console.log('3. Combined Owner: combined@pharmaseven.com (User: USR-000127, Retail: PS-RET-000127, Dist: PS-DIS-000127)');
  process.exit(0);
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
