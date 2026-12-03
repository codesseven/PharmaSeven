const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('[MIGRATION] Starting safe table migrations...');

  try {
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        BEGIN
          ALTER TYPE "BusinessType" ADD VALUE 'DOCTOR';
        EXCEPTION
          WHEN duplicate_object THEN null;
        END;
      END
      $$;
    `);
    console.log('[MIGRATION] Added DOCTOR to BusinessType enum.');
  } catch (err) {
    console.log('[MIGRATION] Enum check note:', err.message);
  }

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "DoctorProfile" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID UNIQUE NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "businessId" VARCHAR(50),
      "fullName" VARCHAR(150) NOT NULL,
      "regNo" VARCHAR(100) NOT NULL,
      "councilName" VARCHAR(150) DEFAULT 'State Medical Council',
      "specialization" VARCHAR(150) DEFAULT 'General Physician',
      "degrees" VARCHAR(150) DEFAULT 'MBBS, MD',
      "clinicName" VARCHAR(200),
      "clinicAddress" TEXT,
      "phone" VARCHAR(20) NOT NULL,
      "email" VARCHAR(150),
      "verificationStatus" VARCHAR(30) DEFAULT 'APPROVED',
      "digitalSignatureUrl" TEXT,
      "consultationFee" DECIMAL(10, 2) DEFAULT 500.00,
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('[MIGRATION] Checked DoctorProfile table.');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "HospitalWard" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "wardCode" VARCHAR(30) NOT NULL,
      "name" VARCHAR(150) NOT NULL,
      "wardType" VARCHAR(50) DEFAULT 'GENERAL',
      "totalBeds" INT DEFAULT 20,
      "occupiedBeds" INT DEFAULT 0,
      "inChargeName" VARCHAR(150) NOT NULL,
      "inChargePhone" VARCHAR(20),
      "isActive" BOOLEAN DEFAULT TRUE,
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT "HospitalWard_tenantId_wardCode_key" UNIQUE ("tenantId", "wardCode")
    );
  `);
  console.log('[MIGRATION] Checked HospitalWard table.');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "WardStock" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "wardId" UUID NOT NULL REFERENCES "HospitalWard"("id") ON DELETE CASCADE,
      "medicineId" UUID NOT NULL,
      "medicineName" VARCHAR(200) NOT NULL,
      "batchNumber" VARCHAR(100) NOT NULL,
      "expiryDate" DATE NOT NULL,
      "quantity" INT DEFAULT 0,
      "minStockLevel" INT DEFAULT 5,
      "isLasa" BOOLEAN DEFAULT FALSE,
      "isEmergency" BOOLEAN DEFAULT FALSE,
      "shelf" VARCHAR(50),
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT "WardStock_wardId_medicineId_batchNumber_key" UNIQUE ("wardId", "medicineId", "batchNumber")
    );
  `);
  console.log('[MIGRATION] Checked WardStock table.');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "WardRequisition" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "requisitionNumber" VARCHAR(50) UNIQUE NOT NULL,
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "wardId" UUID REFERENCES "HospitalWard"("id"),
      "wardName" VARCHAR(150) NOT NULL,
      "patientBedNumber" VARCHAR(50) NOT NULL,
      "patientUhid" VARCHAR(50),
      "patientName" VARCHAR(150),
      "doctorInCharge" VARCHAR(150) NOT NULL,
      "requestedBy" VARCHAR(150) NOT NULL,
      "priority" VARCHAR(30) DEFAULT 'ROUTINE',
      "status" VARCHAR(30) DEFAULT 'DISPENSED',
      "itemsCount" INT DEFAULT 1,
      "itemsJson" JSONB DEFAULT '[]',
      "dispensedAt" TIMESTAMPTZ,
      "dispensedBy" VARCHAR(150),
      "createdAt" TIMESTAMPTZ DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('[MIGRATION] Checked WardRequisition table.');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "StockLedger" (
      "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
      "movementType" VARCHAR(50) NOT NULL,
      "warehouseId" UUID,
      "wardId" UUID,
      "medicineId" UUID,
      "medicineName" VARCHAR(200) NOT NULL,
      "batchNumber" VARCHAR(100) NOT NULL,
      "quantity" INT NOT NULL,
      "balanceAfter" INT NOT NULL,
      "referenceType" VARCHAR(50),
      "referenceNumber" VARCHAR(100),
      "performedBy" VARCHAR(150),
      "notes" TEXT,
      "createdAt" TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('[MIGRATION] Checked StockLedger table.');

  console.log('✅ ALL NEW TABLES AND CONSTRAINTS SAFELY APPLIED TO POSTGRES!');
}

main()
  .catch((e) => {
    console.error('Migration failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
