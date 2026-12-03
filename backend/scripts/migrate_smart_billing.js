const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  console.log('--- Applying Smart Billing & ERP Database Migrations ---');

  const statements = [
    // Customer table upgrades
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "alternatePhone" VARCHAR(20);`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "dob" DATE;`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "gender" VARCHAR(15);`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "customerType" VARCHAR(50) DEFAULT 'Regular';`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditLimit" DECIMAL(12, 2) DEFAULT 5000.00;`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "allergies" TEXT;`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "gstin" VARCHAR(15);`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "notes" TEXT;`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "doctorName" VARCHAR(150);`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "doctorRegNo" VARCHAR(50);`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "discountPercent" DECIMAL(5, 2) DEFAULT 0.00;`,
    `ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isWalkinConverted" BOOLEAN DEFAULT false;`,

    // Doctor table
    `CREATE TABLE IF NOT EXISTS "Doctor" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "name" VARCHAR(150) NOT NULL,
      "phone" VARCHAR(20),
      "email" VARCHAR(150),
      "regNo" VARCHAR(50),
      "specialization" VARCHAR(100),
      "clinicAddress" TEXT,
      "commissionPercent" DECIMAL(5, 2) DEFAULT 0.00,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "Doctor_tenantId_name_idx" ON "Doctor"("tenantId", "name");`,
    `CREATE INDEX IF NOT EXISTS "Doctor_tenantId_regNo_idx" ON "Doctor"("tenantId", "regNo");`,

    // Prescription table
    `CREATE TABLE IF NOT EXISTS "Prescription" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "customerId" UUID REFERENCES "Customer"("id") ON DELETE SET NULL,
      "doctorId" UUID REFERENCES "Doctor"("id") ON DELETE SET NULL,
      "doctorName" VARCHAR(150),
      "doctorRegNo" VARCHAR(50),
      "patientName" VARCHAR(150) NOT NULL,
      "patientAge" INT,
      "diagnosis" TEXT,
      "medicinesJson" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "prescriptionDate" DATE NOT NULL DEFAULT CURRENT_DATE,
      "imageUrl" TEXT,
      "notes" TEXT,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "Prescription_tenantId_patientName_idx" ON "Prescription"("tenantId", "patientName");`,

    // SalesReturn table
    `CREATE TABLE IF NOT EXISTS "SalesReturn" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "branchId" UUID REFERENCES "Branch"("id") ON DELETE SET NULL,
      "invoiceId" UUID REFERENCES "Invoice"("id") ON DELETE SET NULL,
      "invoiceNumber" VARCHAR(50) NOT NULL,
      "returnNumber" VARCHAR(50) NOT NULL,
      "customerId" UUID REFERENCES "Customer"("id") ON DELETE SET NULL,
      "customerName" VARCHAR(150),
      "returnDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "reason" TEXT NOT NULL,
      "condition" VARCHAR(30) NOT NULL DEFAULT 'Saleable',
      "refundMode" VARCHAR(30) NOT NULL DEFAULT 'Cash',
      "itemsJson" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "refundAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "restocked" BOOLEAN NOT NULL DEFAULT true,
      "processedBy" VARCHAR(100),
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "SalesReturn_tenantId_returnNumber_idx" ON "SalesReturn"("tenantId", "returnNumber");`,
    `CREATE INDEX IF NOT EXISTS "SalesReturn_tenantId_invoiceNumber_idx" ON "SalesReturn"("tenantId", "invoiceNumber");`,

    // CustomerPayment table
    `CREATE TABLE IF NOT EXISTS "CustomerPayment" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
      "paymentNumber" VARCHAR(50) NOT NULL,
      "amount" DECIMAL(12, 2) NOT NULL,
      "paymentMethod" VARCHAR(30) NOT NULL,
      "referenceNo" VARCHAR(100),
      "date" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "previousBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "newBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      "notes" TEXT,
      "receivedBy" VARCHAR(100),
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
    `CREATE INDEX IF NOT EXISTS "CustomerPayment_tenantId_customerId_idx" ON "CustomerPayment"("tenantId", "customerId");`
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (e) {
      console.error('SQL Execution Warning:', e.message);
    }
  }

  // Seed sample doctors for TNT-RETAIL-001
  const tenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-RETAIL-001' } });
  if (tenant) {
    const existingDocs = await prisma.$queryRawUnsafe(`SELECT count(*) FROM "Doctor" WHERE "tenantId" = '${tenant.id}'`);
    const count = Number(existingDocs[0].count);
    if (count === 0) {
      console.log('Seeding initial clinical doctors for TNT-RETAIL-001...');
      const doctors = [
        {
          name: 'Dr. S. K. Gupta, MD',
          phone: '+91 98220 44551',
          email: 'dr.skgupta@punemedical.org',
          regNo: 'KMC-41290',
          specialization: 'General Physician & Cardiologist',
          clinicAddress: 'Clinic #4, Apollo Health Park, FC Road, Pune',
          commissionPercent: 5.0
        },
        {
          name: 'Dr. Priya Venkatraman, MBBS, DGO',
          phone: '+91 98401 23456',
          email: 'dr.priya.v@healthclinic.org',
          regNo: 'MMC-2014-998',
          specialization: 'Gynecologist & Obstetrician',
          clinicAddress: '12, Apollo Clinic Complex, FC Road, Pune',
          commissionPercent: 5.0
        },
        {
          name: 'Dr. Anand Joshi, MD (Pediatrics)',
          phone: '+91 98901 77665',
          email: 'dr.anand.joshi@childcare.in',
          regNo: 'MMC-88421',
          specialization: 'Pediatrician & Child Health Specialist',
          clinicAddress: '8A, Model Colony, Pune',
          commissionPercent: 4.0
        },
        {
          name: 'Dr. Ramesh Kale, MS (Ortho)',
          phone: '+91 98555 12344',
          email: 'dr.kale@orthocare.com',
          regNo: 'MMC-65432',
          specialization: 'Orthopedic Surgeon',
          clinicAddress: 'Shivajinagar Bone & Joint Clinic, Pune',
          commissionPercent: 5.0
        }
      ];

      for (const d of doctors) {
        await prisma.$executeRawUnsafe(`
          INSERT INTO "Doctor" ("id", "tenantId", "name", "phone", "email", "regNo", "specialization", "clinicAddress", "commissionPercent", "createdAt", "updatedAt")
          VALUES (gen_random_uuid(), '${tenant.id}', '${d.name}', '${d.phone}', '${d.email}', '${d.regNo}', '${d.specialization}', '${d.clinicAddress}', ${d.commissionPercent}, NOW(), NOW())
        `);
      }
      console.log('Seeded 4 doctors successfully.');
    }
  }

  console.log('--- Migration Finished Successfully ---');
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
