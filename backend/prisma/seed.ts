// ============================================================================
// PHARMA SEVEN - PRISMA DATABASE SEED SCRIPT
// Master Platform Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.
// ============================================================================

import { PrismaClient, BusinessType, AdminLevel, SubAdminRole, TenantStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { signLicenseKeySignature } from '../src/common/config/security.config';
import { ensureDefaultCatalogForActiveTenants } from '../src/data/catalogSeeder';

const prisma = new PrismaClient();

async function main() {
  console.log('[SEED] Starting Pharma Seven PostgreSQL database seeding...');

  // 1. Password Hashing
  const defaultPasswordHash = await bcrypt.hash('Codesseven@2026', 10);
  const tenantPasswordHash = await bcrypt.hash('Pharma@2026', 10);

  // 2. ROOT SUPER ADMIN (LEVEL 1)
  const rootAdmin = await prisma.superAdmin.upsert({
    where: { email: 'admin@codesseven.com' },
    update: {
      fullName: 'CODESSEVEN Master Authority',
      phone: '+91 98201 00000',
      adminLevel: AdminLevel.ROOT_SUPER_ADMIN,
      subAdminRole: SubAdminRole.ROOT,
      isActive: true,
      twoFactorEnabled: true
    },
    create: {
      email: 'admin@codesseven.com',
      passwordHash: defaultPasswordHash,
      fullName: 'CODESSEVEN Master Authority',
      phone: '+91 98201 00000',
      adminLevel: AdminLevel.ROOT_SUPER_ADMIN,
      subAdminRole: SubAdminRole.ROOT,
      isActive: true,
      twoFactorEnabled: true
    }
  });
  console.log('✔ Root Super Admin configured:', rootAdmin.email);

  // 3. SUB ADMINS (LEVEL 2)
  const subAdminProfiles = [
    {
      email: 'support@codesseven.com',
      fullName: 'Pooja Kulkarni (Customer Support)',
      role: SubAdminRole.CUSTOMER_SUPPORT,
      phone: '+91 98201 88101',
      permissionScopes: ['SUPPORT_TICKETS_VIEW', 'SUPPORT_TICKETS_RESOLVE', 'BROADCAST_VIEW', 'TENANTS_VIEW']
    },
    {
      email: 'finance@codesseven.com',
      fullName: 'Vikas Agarwal (Finance Officer)',
      role: SubAdminRole.FINANCE_OFFICER,
      phone: '+91 98201 88102',
      permissionScopes: ['PAYMENTS_VIEW', 'PAYMENTS_APPROVE', 'SUBSCRIPTIONS_VIEW', 'AUDIT_VIEW']
    },
    {
      email: 'license@codesseven.com',
      fullName: 'Suresh Patil (Licensing Officer)',
      role: SubAdminRole.LICENSE_OFFICER,
      phone: '+91 98201 88103',
      permissionScopes: ['LICENSES_VIEW', 'LICENSES_EXTEND', 'LICENSES_GENERATE', 'DEVICES_VIEW']
    },
    {
      email: 'techops@codesseven.com',
      fullName: 'Sameer Sen (Tech Ops & Hardware)',
      role: SubAdminRole.TECH_OPS,
      phone: '+91 98201 88104',
      permissionScopes: ['DEVICES_VIEW', 'DEVICES_REVOKE', 'SYSTEM_HEALTH_VIEW', 'AUDIT_VIEW']
    }
  ];

  for (const sa of subAdminProfiles) {
    await prisma.subAdmin.upsert({
      where: { email: sa.email },
      update: {
        fullName: sa.fullName,
        role: sa.role,
        phone: sa.phone,
        permissionScopes: sa.permissionScopes,
        isActive: true,
        createdById: rootAdmin.id
      },
      create: {
        email: sa.email,
        passwordHash: defaultPasswordHash,
        fullName: sa.fullName,
        role: sa.role,
        phone: sa.phone,
        permissionScopes: sa.permissionScopes,
        isActive: true,
        createdById: rootAdmin.id
      }
    });
  }
  console.log(`✔ Seeded ${subAdminProfiles.length} Sub Admin accounts with delegated authority.`);

  // 4. SUBSCRIPTION PLANS ACROSS ALL 6 SECTORS
  const plansData = [
    // 1. Retail Pharmacy Plans
    {
      planCode: 'RETAIL_MONTHLY',
      planName: 'Retail Chemist Starter (Monthly)',
      targetBusinessType: BusinessType.RETAIL_PHARMACY,
      durationDays: 30,
      priceInr: 999.0,
      mrpInr: 1499.0,
      maxBranches: 1,
      maxDevices: 2,
      maxUsers: 3,
      features: ['POS Billing', 'Schedule H Register', 'GST Returns GSTR-1', 'WhatsApp Invoices']
    },
    {
      planCode: 'RETAIL_YEARLY',
      planName: 'Retail Chemist Enterprise (Annual)',
      targetBusinessType: BusinessType.RETAIL_PHARMACY,
      durationDays: 365,
      priceInr: 9999.0,
      mrpInr: 14999.0,
      maxBranches: 3,
      maxDevices: 5,
      maxUsers: 10,
      features: ['All Starter Features', 'Multi-Branch Sync', 'Offline SQLite Continuity', 'Automated UPI QR', 'Priority Support']
    },
    // 2. Wholesale Distributor Plans
    {
      planCode: 'DISTRIBUTOR_YEARLY',
      planName: 'B2B Wholesale Distributor Suite',
      targetBusinessType: BusinessType.WHOLESALE_DISTRIBUTOR,
      durationDays: 365,
      priceInr: 24999.0,
      mrpInr: 32999.0,
      maxBranches: 5,
      maxDevices: 10,
      maxUsers: 20,
      features: ['Bulk B2B Orders', 'e-Way Bill Automation', 'Route Dispatch Planning', 'Chemist Credit Limits']
    },
    // 3. Hospital Pharmacy Plans
    {
      planCode: 'HOSPITAL_YEARLY',
      planName: 'Hospital Multi-Ward Clinical Edition',
      targetBusinessType: BusinessType.HOSPITAL_PHARMACY,
      durationDays: 365,
      priceInr: 39999.0,
      mrpInr: 49999.0,
      maxBranches: 10,
      maxDevices: 25,
      maxUsers: 50,
      features: ['Ward Requisitions', 'Crash Cart Audit', 'Bedside Drug Dispensing', 'NABH Compliance']
    },
    // 4. Super Stockist Plans
    {
      planCode: 'STOCKIST_YEARLY',
      planName: 'Super Stockist Depot ERP',
      targetBusinessType: BusinessType.SUPER_STOCKIST,
      durationDays: 365,
      priceInr: 49999.0,
      mrpInr: 65999.0,
      maxBranches: 8,
      maxDevices: 20,
      maxUsers: 30,
      features: ['Company Inward Logistics', 'Scheme Management', 'Sub-Stockist Settlement', 'Depot Ledger']
    },
    // 5. Pharma Manufacturing Plans
    {
      planCode: 'MANUFACTURING_YEARLY',
      planName: 'Formulation & Manufacturing Plant ERP',
      targetBusinessType: BusinessType.MANUFACTURING,
      durationDays: 365,
      priceInr: 79999.0,
      mrpInr: 99999.0,
      maxBranches: 5,
      maxDevices: 30,
      maxUsers: 50,
      features: ['Master Formulation Record (MFR)', 'Batch Manufacturing Record (BMR)', 'QC Quarantine Release', 'COA Printing']
    },
    // 6. Surgical & General Store Plans
    {
      planCode: 'SURGICAL_YEARLY',
      planName: 'Surgical & Medical Equipment Suite',
      targetBusinessType: BusinessType.SURGICAL_STORE,
      durationDays: 365,
      priceInr: 19999.0,
      mrpInr: 27999.0,
      maxBranches: 2,
      maxDevices: 5,
      maxUsers: 8,
      features: ['UDI Serial Tracking', 'CDSCO MDR 2017 Class A-D', 'Sterility Expiry Watch', 'Calibration Schedule']
    }
  ];

  for (const p of plansData) {
    await prisma.subscriptionPlan.upsert({
      where: { planCode: p.planCode },
      update: {
        planName: p.planName,
        targetBusinessType: p.targetBusinessType,
        durationDays: p.durationDays,
        priceInr: p.priceInr,
        mrpInr: p.mrpInr,
        maxBranches: p.maxBranches,
        maxDevices: p.maxDevices,
        maxUsers: p.maxUsers,
        features: p.features,
        isActive: true
      },
      create: {
        planCode: p.planCode,
        planName: p.planName,
        targetBusinessType: p.targetBusinessType,
        durationDays: p.durationDays,
        priceInr: p.priceInr,
        mrpInr: p.mrpInr,
        maxBranches: p.maxBranches,
        maxDevices: p.maxDevices,
        maxUsers: p.maxUsers,
        features: p.features,
        isActive: true
      }
    });
  }
  console.log(`✔ Seeded ${plansData.length} Subscription Plans across all 6 sectors.`);

  // 5. DEMO TENANT 1: SAI SAMARTH MEDICAL (RETAIL PHARMACY)
  const retailPlan = await prisma.subscriptionPlan.findUnique({ where: { planCode: 'RETAIL_YEARLY' } });
  
  const retailTenant = await prisma.tenant.upsert({
    where: { tenantCode: 'TNT-RETAIL-001' },
    update: {
      businessName: 'Sai Samarth Medical & General Stores',
      brandName: 'Sai Samarth Pharmacy',
      tradeName: 'Sai Samarth Medico',
      businessType: BusinessType.RETAIL_PHARMACY,
      primaryEmail: 'admin@apexcare.com',
      primaryPhone: '+91 98201 11222',
      ownerName: 'Dr. Suresh V. Deshmukh, M.Pharm',
      gstin: '27AABCA1234D1Z5',
      status: TenantStatus.ACTIVE
    },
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

  // Pharmacy Profile
  await prisma.pharmacy.upsert({
    where: { tenantId: retailTenant.id },
    update: {
      drugLicence20B: 'MH-MZ4-20B-29841',
      drugLicence21B: 'MH-MZ4-21B-29842',
      drugLicenceValidUpto: new Date('2028-12-31'),
      fssaiNumber: '11521034000189',
      pharmacistInCharge: 'Dr. Suresh V. Deshmukh, M.Pharm',
      pharmacistCouncilReg: 'MSPC/2012/78412',
      upiId: 'saisamarth@okaxis',
      thermalHeader: 'Free Home Delivery across Pune city | Call: +91 98201 11222',
      thermalFooter: 'Medicines once sold cannot be returned without original cash memo & batch verification.'
    },
    create: {
      tenantId: retailTenant.id,
      drugLicence20B: 'MH-MZ4-20B-29841',
      drugLicence21B: 'MH-MZ4-21B-29842',
      drugLicenceValidUpto: new Date('2028-12-31'),
      fssaiNumber: '11521034000189',
      pharmacistInCharge: 'Dr. Suresh V. Deshmukh, M.Pharm',
      pharmacistCouncilReg: 'MSPC/2012/78412',
      upiId: 'saisamarth@okaxis',
      thermalHeader: 'Free Home Delivery across Pune city | Call: +91 98201 11222',
      thermalFooter: 'Medicines once sold cannot be returned without original cash memo & batch verification.'
    }
  });

  // Main Branch
  const mainBranch = await prisma.branch.upsert({
    where: { tenantId_branchCode: { tenantId: retailTenant.id, branchCode: 'BR-001' } },
    update: {
      name: 'Downtown Flagship Branch',
      addressLine1: 'Shop No. 4-5, Sai Plaza, FC Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411005',
      phone: '+91 98201 11222',
      isMainBranch: true
    },
    create: {
      tenantId: retailTenant.id,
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

  // Owner User
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: retailTenant.id, email: 'admin@apexcare.com' } },
    update: {
      name: 'Dr. Suresh Deshmukh',
      roleName: 'Owner',
      branchId: mainBranch.id,
      isActive: true
    },
    create: {
      tenantId: retailTenant.id,
      email: 'admin@apexcare.com',
      passwordHash: tenantPasswordHash,
      name: 'Dr. Suresh Deshmukh',
      roleName: 'Owner',
      branchId: mainBranch.id,
      isActive: true
    }
  });

  // Active License
  if (retailPlan) {
    const now = new Date();
    const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);
    const retailKeySig = signLicenseKeySignature('PH7-RETL-2026-9901-ABCD');

    await prisma.license.upsert({
      where: { licenseId: 'LIC-RETAIL-001' },
      update: {
        status: 'ACTIVE',
        expiryDate: expiry,
        graceEndDate: grace,
        keySignature: retailKeySig
      },
      create: {
        licenseId: 'LIC-RETAIL-001',
        licenseKey: 'PH7-RETL-2026-9901-ABCD',
        keySignature: retailKeySig,
        tenantId: retailTenant.id,
        planId: retailPlan.id,
        businessType: BusinessType.RETAIL_PHARMACY,
        status: 'ACTIVE',
        activationDate: now,
        expiryDate: expiry,
        graceEndDate: grace,
        maxBranches: 3,
        maxDevices: 5,
        maxUsers: 10
      }
    });
  }

  // 6. DEFAULT ESSENTIAL MEDICINES & BATCHES FOR RETAIL PHARMACY (10 Medicines)
  await prisma.batch.deleteMany({
    where: { tenantId: retailTenant.id }
  });
  await prisma.medicine.deleteMany({
    where: { tenantId: retailTenant.id }
  });

  const sampleMeds = [
    {
      name: 'Augmentin 625 Duo Tablet',
      genericName: 'Amoxycillin and Potassium Clavulanate Tablets IP',
      brand: 'Augmentin',
      manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
      composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
      category: 'Antibiotics & Anti-Infectives',
      hsnCode: '30041010',
      gstRate: 12.0,
      mrp: 223.50,
      purchasePrice: 172.00,
      sellingPrice: 205.00,
      barcode: '8901117002013',
      rackNumber: 'A1-04',
      prescriptionCategory: 'Schedule H1',
      unit: 'Strip of 10',
      batch: { batchNumber: 'AUG24B10', qty: 85, expiry: new Date('2026-10-31') }
    },
    {
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole Gastro-resistant and Domperidone Prolonged-release',
      brand: 'Pan-D',
      manufacturer: 'Alkem Laboratories Ltd',
      composition: 'Pantoprazole 40mg + Domperidone 30mg SR',
      category: 'Gastrointestinal & Antacids',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 199.00,
      purchasePrice: 148.00,
      sellingPrice: 180.00,
      barcode: '8901117002020',
      rackNumber: 'B2-01',
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15',
      batch: { batchNumber: 'PND24A02', qty: 120, expiry: new Date('2027-03-31') }
    },
    {
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol Tablets IP 650mg',
      brand: 'Dolo',
      manufacturer: 'Micro Labs Limited',
      composition: 'Paracetamol 650mg',
      category: 'Analgesics & Antipyretics',
      hsnCode: '30049060',
      gstRate: 12.0,
      mrp: 33.60,
      purchasePrice: 24.00,
      sellingPrice: 31.00,
      barcode: '8901117001429',
      rackNumber: 'C1-01',
      prescriptionCategory: 'OTC',
      unit: 'Strip of 15',
      batch: { batchNumber: 'DLO24F18', qty: 350, expiry: new Date('2027-06-30') }
    },
    {
      name: 'Azithral 500 Tablet',
      genericName: 'Azithromycin Tablets IP 500mg',
      brand: 'Azithral',
      manufacturer: 'Alembic Pharmaceuticals Ltd',
      composition: 'Azithromycin 500mg',
      category: 'Antibiotics & Anti-Infectives',
      hsnCode: '30042099',
      gstRate: 12.0,
      mrp: 132.50,
      purchasePrice: 98.00,
      sellingPrice: 122.00,
      barcode: '8901117002037',
      rackNumber: 'A1-08',
      prescriptionCategory: 'Schedule H1',
      unit: 'Strip of 5',
      batch: { batchNumber: 'AZT24C05', qty: 95, expiry: new Date('2026-12-31') }
    },
    {
      name: 'Telma-H Tablet',
      genericName: 'Telmisartan and Hydrochlorothiazide Tablets IP',
      brand: 'Telma-H',
      manufacturer: 'Glenmark Pharmaceuticals Ltd',
      composition: 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg',
      category: 'Cardiovascular',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 285.00,
      purchasePrice: 210.00,
      sellingPrice: 260.00,
      barcode: '8901148209122',
      rackNumber: 'C1-03',
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15',
      batch: { batchNumber: 'TLM24H01', qty: 60, expiry: new Date('2027-01-31') }
    },
    {
      name: 'Glycomet-GP 2 Tablet',
      genericName: 'Metformin Hydrochloride (SR) and Glimepiride Tablets IP',
      brand: 'Glycomet-GP',
      manufacturer: 'USV Private Limited',
      composition: 'Glimepiride 2mg + Metformin 500mg SR',
      category: 'Diabetic Care',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 145.00,
      purchasePrice: 105.00,
      sellingPrice: 132.00,
      barcode: '8901328901234',
      rackNumber: 'C2-05',
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15',
      batch: { batchNumber: 'GLY24K02', qty: 90, expiry: new Date('2026-11-30') }
    },
    {
      name: 'Montair-LC Tablet',
      genericName: 'Montelukast Sodium and Levocetirizine Hydrochloride Tablets IP',
      brand: 'Montair-LC',
      manufacturer: 'Cipla Ltd',
      composition: 'Montelukast 10mg + Levocetirizine 5mg',
      category: 'Respiratory',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 210.00,
      purchasePrice: 155.00,
      sellingPrice: 190.00,
      barcode: '8901117189028',
      rackNumber: 'B1-12',
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 10',
      batch: { batchNumber: 'MNT24D09', qty: 110, expiry: new Date('2027-04-30') }
    },
    {
      name: 'Shelcal 500 Tablet',
      genericName: 'Calcium and Vitamin D3 Tablets IP',
      brand: 'Shelcal',
      manufacturer: 'Torrent Pharmaceuticals Ltd',
      composition: 'Calcium Carbonate 1250mg + Vitamin D3 250 IU',
      category: 'Vitamins & Minerals',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 131.00,
      purchasePrice: 95.00,
      sellingPrice: 118.00,
      barcode: '8901234987654',
      rackNumber: 'D1-02',
      prescriptionCategory: 'OTC',
      unit: 'Strip of 15',
      batch: { batchNumber: 'SHL24E11', qty: 200, expiry: new Date('2027-08-31') }
    },
    {
      name: 'Tramazac 50mg Capsule',
      genericName: 'Tramadol Hydrochloride Capsules IP',
      brand: 'Tramazac',
      manufacturer: 'Zydus Healthcare Ltd',
      composition: 'Tramadol HCl 50mg',
      category: 'Analgesics & Opioids',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 82.00,
      purchasePrice: 58.00,
      sellingPrice: 75.00,
      barcode: '8901234678129',
      rackNumber: 'LOCK-01',
      prescriptionCategory: 'Schedule H1',
      unit: 'Strip of 10',
      batch: { batchNumber: 'TRM24G03', qty: 45, expiry: new Date('2026-09-30') }
    },
    {
      name: 'Asthalin Inhaler 100mcg',
      genericName: 'Salbutamol Inhalation Aerosol IP',
      brand: 'Asthalin',
      manufacturer: 'Cipla Ltd',
      composition: 'Salbutamol 100mcg per actuation (200 MDI doses)',
      category: 'Respiratory',
      hsnCode: '30049099',
      gstRate: 12.0,
      mrp: 165.00,
      purchasePrice: 120.00,
      sellingPrice: 150.00,
      barcode: '8901117345672',
      rackNumber: 'INH-01',
      prescriptionCategory: 'Schedule H',
      unit: 'Inhaler Canister',
      batch: { batchNumber: 'AST24L08', qty: 75, expiry: new Date('2027-05-31') }
    }
  ];

  for (const m of sampleMeds) {
    const med = await prisma.medicine.create({
      data: {
        tenantId: retailTenant.id,
        name: m.name,
        genericName: m.genericName,
        brand: m.brand,
        manufacturer: m.manufacturer,
        composition: m.composition,
        category: m.category,
        hsnCode: m.hsnCode,
        gstRate: m.gstRate,
        mrp: m.mrp,
        purchasePrice: m.purchasePrice,
        sellingPrice: m.sellingPrice,
        barcode: m.barcode,
        rackNumber: m.rackNumber,
        prescriptionCategory: m.prescriptionCategory,
        unit: m.unit,
        batches: {
          create: {
            tenantId: retailTenant.id,
            branchId: mainBranch.id,
            batchNumber: m.batch.batchNumber,
            mfgDate: new Date('2024-01-01'),
            expiryDate: m.batch.expiry,
            quantity: m.batch.qty,
            purchasePrice: m.purchasePrice,
            mrp: m.mrp,
            status: 'Safe'
          }
        }
      }
    });
  }
  console.log(`✔ Seeded ${sampleMeds.length} sample medicines with batches for Sai Samarth Medical.`);

  // Clean invoices for Store 1 & Store 2 to ensure deterministic state
  await prisma.invoice.deleteMany({
    where: {
      tenantId: retailTenant.id
    }
  });

  // Invoices for Store 1 (TNT-RETAIL-001)
  await prisma.invoice.createMany({
    data: [
      {
        tenantId: retailTenant.id,
        branchId: mainBranch.id,
        invoiceNumber: 'PS/DF/26/1089',
        customerName: 'Rajesh Kumar Sharma',
        customerPhone: '+91 98765 43210',
        doctorName: 'Dr. S. K. Gupta, MD',
        doctorRegNo: 'KMC-41290',
        subTotal: 622.50,
        discountTotal: 29.52,
        taxableAmount: 592.98,
        cgst: 35.58,
        sgst: 35.58,
        grandTotal: 664.00,
        paymentMethod: 'UPI',
        paymentStatus: 'Paid',
        cashierName: 'Rahul Deshmukh',
        pharmacistName: 'Kavita Nair, B.Pharm',
        itemsJson: [
          {
            medicineId: 'MED-001',
            name: 'Augmentin 625 Duo Tablet',
            batchNumber: 'AUG24B10',
            expiryDate: '2026-10-31',
            quantity: 2,
            mrp: 223.50,
            rate: 205.00,
            discountPercent: 5,
            gstPercent: 12,
            amount: 389.50
          },
          {
            medicineId: 'MED-002',
            name: 'Pan-D Capsule',
            batchNumber: 'PND24A02',
            expiryDate: '2027-03-31',
            quantity: 1,
            mrp: 199.00,
            rate: 180.00,
            discountPercent: 5,
            gstPercent: 12,
            amount: 171.00
          },
          {
            medicineId: 'MED-003',
            name: 'Dolo 650 Tablet',
            batchNumber: 'DLO24F18',
            expiryDate: '2027-06-30',
            quantity: 2,
            mrp: 33.60,
            rate: 31.00,
            discountPercent: 0,
            gstPercent: 12,
            amount: 62.00
          }
        ]
      },
      {
        tenantId: retailTenant.id,
        branchId: mainBranch.id,
        invoiceNumber: 'PS/DF/26/1090',
        customerName: 'Sunita Patil',
        customerPhone: '+91 98222 11111',
        doctorName: 'Dr. Deshmukh',
        doctorRegNo: 'MH-9812',
        subTotal: 300.00,
        discountTotal: 10.00,
        taxableAmount: 290.00,
        cgst: 17.40,
        sgst: 17.40,
        grandTotal: 325.00,
        paymentMethod: 'Cash',
        paymentStatus: 'Paid',
        cashierName: 'Rahul Deshmukh',
        pharmacistName: 'Kavita Nair',
        itemsJson: [
          {
            medicineId: 'MED-004',
            name: 'Azithral 500 Tablet',
            batchNumber: 'AZT24C05',
            expiryDate: '2026-12-31',
            quantity: 2,
            mrp: 132.50,
            rate: 122.00,
            discountPercent: 0,
            gstPercent: 12,
            amount: 244.00
          }
        ]
      }
    ]
  });

  // Real Customers for Store 1 (TNT-RETAIL-001)
  await prisma.customer.deleteMany({ where: { tenantId: retailTenant.id } });
  await prisma.customer.createMany({
    data: [
      {
        tenantId: retailTenant.id,
        name: 'Rajesh Kumar Sharma',
        phone: '+91 98765 43210',
        email: 'rajesh.sharma@gmail.com',
        address: '402, Green Glen Layout, FC Road, Pune',
        outstandingBalance: 1250.00
      },
      {
        tenantId: retailTenant.id,
        name: 'Sunita Patil',
        phone: '+91 98222 11111',
        email: 'sunita.patil@outlook.com',
        address: '15, Shivajinagar, Pune',
        outstandingBalance: 0.00
      },
      {
        tenantId: retailTenant.id,
        name: 'Dr. Priya Venkatraman',
        phone: '+91 98401 23456',
        email: 'dr.priya.v@healthclinic.org',
        address: '12, Apollo Clinic Complex, FC Road, Pune',
        outstandingBalance: 0.00
      },
      {
        tenantId: retailTenant.id,
        name: 'Rameshwar Shinde',
        phone: '+91 98203 45678',
        email: 'r.shinde@rediffmail.com',
        address: '8B, Model Colony, Pune',
        outstandingBalance: 450.00
      }
    ]
  });

  // Real Suppliers for Store 1 (TNT-RETAIL-001)
  await prisma.supplier.deleteMany({ where: { tenantId: retailTenant.id } });
  const medsource = await prisma.supplier.create({
    data: {
      tenantId: retailTenant.id,
      name: 'MedSource Pharma Distributors Pvt Ltd',
      contactPerson: 'Anil Agarwal',
      phone: '+91 98860 12345',
      email: 'orders@medsourcepharma.in',
      gstin: '27AABCM8234M1Z5',
      drugLicenceNo: 'DL-20B-MH-7821, DL-21B-MH-7822',
      outstandingPayables: 45800.00
    }
  });

  const alkem = await prisma.supplier.create({
    data: {
      tenantId: retailTenant.id,
      name: 'Alkem Health Logistics LLP',
      contactPerson: 'Deepak Patel',
      phone: '+91 98860 67890',
      email: 'sales.west@alkemlogistics.com',
      gstin: '27AACCA1289K1ZR',
      drugLicenceNo: 'DL-20B-MH-9012, DL-21B-MH-9013',
      outstandingPayables: 28400.00
    }
  });

  const cipla = await prisma.supplier.create({
    data: {
      tenantId: retailTenant.id,
      name: 'Cipla Genuine Depot',
      contactPerson: 'Ramesh Hegde',
      phone: '+91 98860 99887',
      email: 'depot.pune@cipla.com',
      gstin: '27AAACS4590P1ZN',
      drugLicenceNo: 'DL-20B-MH-4321, DL-21B-MH-4322',
      outstandingPayables: 12200.00
    }
  });

  // Real Purchases for Store 1 (TNT-RETAIL-001)
  await prisma.purchase.deleteMany({ where: { tenantId: retailTenant.id } });
  await prisma.purchase.createMany({
    data: [
      {
        tenantId: retailTenant.id,
        supplierId: medsource.id,
        grnNumber: 'GRN-2026-0812',
        invoiceNumber: 'INV/MED/26/9041',
        invoiceDate: new Date('2026-11-10'),
        taxableAmount: 16428.57,
        gstAmount: 1971.43,
        totalAmount: 18400.00,
        paymentStatus: 'Paid',
        receivedBy: 'Ananya Roy',
        itemsJson: [
          { name: 'Augmentin 625 Duo Tablet', batch: 'AUG24B10', qty: 50, rate: 172.00 }
        ]
      },
      {
        tenantId: retailTenant.id,
        supplierId: alkem.id,
        grnNumber: 'GRN-2026-0811',
        invoiceNumber: 'ALK/SO/8821',
        invoiceDate: new Date('2026-11-08'),
        taxableAmount: 29107.14,
        gstAmount: 3492.86,
        totalAmount: 32600.00,
        paymentStatus: 'Pending',
        receivedBy: 'Ananya Roy',
        itemsJson: [
          { name: 'Pan-D Capsule', batch: 'PND24A02', qty: 100, rate: 148.00 }
        ]
      },
      {
        tenantId: retailTenant.id,
        supplierId: cipla.id,
        grnNumber: 'GRN-2026-0810',
        invoiceNumber: 'CIP/DEP/4401',
        invoiceDate: new Date('2026-11-04'),
        taxableAmount: 12946.43,
        gstAmount: 1553.57,
        totalAmount: 14500.00,
        paymentStatus: 'Paid',
        receivedBy: 'Dr. Suresh Deshmukh',
        itemsJson: [
          { name: 'Asthalin Inhaler 100mcg', batch: 'AST24L08', qty: 50, rate: 120.00 }
        ]
      }
    ]
  });

  // Real Schedule H Records for Store 1 (TNT-RETAIL-001)
  await prisma.scheduleHRegister.deleteMany({ where: { tenantId: retailTenant.id } });
  await prisma.scheduleHRegister.createMany({
    data: [
      {
        tenantId: retailTenant.id,
        invoiceNumber: 'PS/DF/26/1089',
        date: new Date('2026-11-12T11:20:00Z'),
        patientName: 'Rameshwar Shinde',
        patientAddress: '8B, Model Colony, Pune',
        doctorName: 'Dr. A. K. Joshi',
        doctorRegNo: 'MMC-48910',
        drugName: 'Augmentin 625 Duo Tablet',
        batchNumber: 'AUG24B10',
        quantity: 10,
        pharmacistSign: 'Verified'
      },
      {
        tenantId: retailTenant.id,
        invoiceNumber: 'PS/DF/26/1090',
        date: new Date('2026-11-12T10:45:00Z'),
        patientName: 'Sunita Patil',
        patientAddress: '15, Shivajinagar, Pune',
        doctorName: 'Dr. Preeti Deshmukh',
        doctorRegNo: 'MMC-33412',
        drugName: 'Azithral 500 Tablet',
        batchNumber: 'AZT24C05',
        quantity: 5,
        pharmacistSign: 'Verified'
      }
    ]
  });

  // DEMO TENANT 2: APOLLO CHEMIST & DRUGGIST
  const store2 = await prisma.tenant.upsert({
    where: { tenantCode: 'TNT-RETAIL-002' },
    update: {
      businessName: 'Apollo Chemist & Druggist',
      primaryEmail: 'apollo@gmail.com',
      ownerName: 'Rajesh Khanna, B.Pharm',
      status: TenantStatus.ACTIVE
    },
    create: {
      tenantCode: 'TNT-RETAIL-002',
      businessName: 'Apollo Chemist & Druggist',
      primaryEmail: 'apollo@gmail.com',
      primaryPhone: '+91 98202 22333',
      ownerName: 'Rajesh Khanna, B.Pharm',
      status: TenantStatus.ACTIVE,
      branches: {
        create: {
          branchCode: 'BR-001',
          name: 'Marine Arcade Branch',
          addressLine1: '12, Marine Arcade, Bandra West',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400050',
          phone: '+91 98202 22333'
        }
      }
    },
    include: { branches: true }
  });

  await prisma.pharmacy.upsert({
    where: { tenantId: store2.id },
    update: {
      drugLicence20B: 'MH-MUM-20B-67210',
      drugLicence21B: 'MH-MUM-21B-67211'
    },
    create: {
      tenantId: store2.id,
      drugLicence20B: 'MH-MUM-20B-67210',
      drugLicence21B: 'MH-MUM-21B-67211',
      pharmacistInCharge: 'Rajesh Khanna, B.Pharm'
    }
  });

  await prisma.invoice.deleteMany({
    where: { tenantId: store2.id }
  });

  await prisma.invoice.create({
    data: {
      tenantId: store2.id,
      branchId: store2.branches[0]?.id,
      invoiceNumber: 'APL/26/501',
      customerName: 'Amit Shah',
      subTotal: 1500.00,
      taxableAmount: 1400.00,
      cgst: 84.00,
      sgst: 84.00,
      grandTotal: 1568.00,
      paymentMethod: 'Card',
      paymentStatus: 'Paid',
      itemsJson: []
    }
  });

  // DEMO TENANT 3: SHREE GANESH CHEMIST
  const store3 = await prisma.tenant.upsert({
    where: { tenantCode: 'TNT-RETAIL-003' },
    update: {
      businessName: 'Shree Ganesh Chemist & Super Store',
      primaryEmail: 'ganesh@gmail.com',
      ownerName: 'Ganesh Joshi, D.Pharm',
      status: TenantStatus.ACTIVE
    },
    create: {
      tenantCode: 'TNT-RETAIL-003',
      businessName: 'Shree Ganesh Chemist & Super Store',
      primaryEmail: 'ganesh@gmail.com',
      primaryPhone: '+91 98203 33444',
      ownerName: 'Ganesh Joshi, D.Pharm',
      status: TenantStatus.ACTIVE,
      branches: {
        create: {
          branchCode: 'BR-001',
          name: 'Central Avenue Branch',
          addressLine1: 'Plot 88, Central Avenue',
          city: 'Nagpur',
          state: 'Maharashtra',
          pincode: '440008',
          phone: '+91 98203 33444'
        }
      }
    },
    include: { branches: true }
  });

  await prisma.pharmacy.upsert({
    where: { tenantId: store3.id },
    update: {
      drugLicence20B: 'MH-NAG-20B-33101',
      drugLicence21B: 'MH-NAG-21B-33102'
    },
    create: {
      tenantId: store3.id,
      drugLicence20B: 'MH-NAG-20B-33101',
      drugLicence21B: 'MH-NAG-21B-33102',
      pharmacistInCharge: 'Ganesh Joshi, D.Pharm'
    }
  });

  await prisma.batch.deleteMany({ where: { tenantId: store3.id } });
  await prisma.medicine.deleteMany({ where: { tenantId: store3.id } });

  // DEMO TENANT 4: MEDVANTAGE WHOLESALE PHARMA DISTRIBUTORS (WHOLESALE B2B)
  const distributorPlan = await prisma.subscriptionPlan.findUnique({ where: { planCode: 'DISTRIBUTOR_YEARLY' } });
  const wholesaleTenant = await prisma.tenant.upsert({
    where: { tenantCode: 'TNT-WHOLESALE-002' },
    update: {
      businessName: 'MedVantage Wholesale Pharma Distributors',
      brandName: 'MedVantage Wholesale',
      tradeName: 'MedVantage B2B Hub',
      businessType: BusinessType.WHOLESALE_DISTRIBUTOR,
      primaryEmail: 'wholesale@pharmaseven.com',
      primaryPhone: '+91 98112 44331',
      ownerName: 'Ramanathan Krishnan',
      gstin: '27BBBCM9876K1Z3',
      status: TenantStatus.ACTIVE
    },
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

  await prisma.distributor.upsert({
    where: { tenantId: wholesaleTenant.id },
    update: {
      wholesaleDlNo20B: 'MH-PUN-20B-48190',
      wholesaleDlNo21B: 'MH-PUN-21B-48191'
    },
    create: {
      tenantId: wholesaleTenant.id,
      businessId: 'PS-DIST-000001',
      wholesaleDlNo20B: 'MH-PUN-20B-48190',
      wholesaleDlNo21B: 'MH-PUN-21B-48191'
    }
  });

  const wholesaleBranch = await prisma.branch.upsert({
    where: { tenantId_branchCode: { tenantId: wholesaleTenant.id, branchCode: 'BR-DEPOT-01' } },
    update: {
      name: 'Central Wholesale Depot',
      addressLine1: 'Warehouse 4-B, Marketyard Logistics Park, Gultekdi',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411037',
      phone: '+91 98112 44331',
      isMainBranch: true
    },
    create: {
      tenantId: wholesaleTenant.id,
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

  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: wholesaleTenant.id, email: 'wholesale@pharmaseven.com' } },
    update: {
      name: 'Ramanathan Krishnan',
      roleName: 'Owner',
      branchId: wholesaleBranch.id,
      isActive: true
    },
    create: {
      tenantId: wholesaleTenant.id,
      email: 'wholesale@pharmaseven.com',
      passwordHash: tenantPasswordHash,
      name: 'Ramanathan Krishnan',
      roleName: 'Owner',
      branchId: wholesaleBranch.id,
      phone: '+91 98112 44331',
      isActive: true
    }
  });

  if (distributorPlan) {
    const now = new Date();
    const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const grace = new Date(expiry.getTime() + 7 * 24 * 60 * 60 * 1000);
    const wholesaleKeySig = signLicenseKeySignature('PH7-DIST-2026-8802-WXYZ');
    await prisma.license.upsert({
      where: { licenseId: 'LIC-WHOLESALE-002' },
      update: { status: 'ACTIVE', expiryDate: expiry, graceEndDate: grace, keySignature: wholesaleKeySig },
      create: {
        licenseId: 'LIC-WHOLESALE-002',
        licenseKey: 'PH7-DIST-2026-8802-WXYZ',
        keySignature: wholesaleKeySig,
        tenantId: wholesaleTenant.id,
        planId: distributorPlan.id,
        businessType: BusinessType.WHOLESALE_DISTRIBUTOR,
        status: 'ACTIVE',
        activationDate: now,
        expiryDate: expiry,
        graceEndDate: grace,
        maxBranches: 5,
        maxDevices: 10,
        maxUsers: 20
      }
    });
  }

  await ensureDefaultCatalogForActiveTenants(prisma);
  console.log('[SEED] ✅ Pharma Seven database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('[SEED] ❌ Seeding failed with error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
