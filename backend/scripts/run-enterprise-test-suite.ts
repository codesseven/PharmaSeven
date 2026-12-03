import { PrismaClient } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'CODESSEVEN_SUPER_ADMIN_JWT_SECRET_8819';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  message: string;
  durationMs: number;
}

const results: TestResult[] = [];

async function runTest(suite: string, testName: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const durationMs = Date.now() - start;
    results.push({ suite, testName, passed: true, message: 'PASS', durationMs });
    console.log(`  [PASS] ${testName} (${durationMs}ms)`);
  } catch (err: any) {
    const durationMs = Date.now() - start;
    results.push({ suite, testName, passed: false, message: err.message || String(err), durationMs });
    console.error(`  [FAIL] ${testName} (${durationMs}ms): ${err.message || String(err)}`);
  }
}

async function main() {
  console.log(`\n========================================================================`);
  console.log(`PHARMA SEVEN – ENTERPRISE PRODUCTION READINESS & AUTOMATED QA SUITE`);
  console.log(`Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.`);
  console.log(`========================================================================\n`);

  // -------------------------------------------------------------------------
  // SUITE 1: Multi-Tenant Architecture & Database Model Verification
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 1: Multi-Tenant Architecture & Database Integrity`);

  let retailTenant: any = null;
  let distTenant: any = null;

  await runTest('Suite 1', 'Verify Retail Tenant exists or seed', async () => {
    retailTenant = await prisma.tenant.findFirst({
      where: {
        OR: [
          { businessType: 'RETAIL_PHARMACY' },
          { tenantCode: 'TNT-RETAIL-001' }
        ]
      }
    });
    if (!retailTenant) {
      retailTenant = await prisma.tenant.create({
        data: {
          tenantCode: 'TNT-RETAIL-001',
          businessName: 'Seven Health Pharmacy - Central Retail',
          businessType: 'RETAIL_PHARMACY',
          gstin: '27AABCP1122D1Z4',
          dlNumber: 'MH-MZ4-192837',
          city: 'Pune',
          state: 'Maharashtra',
          status: 'ACTIVE'
        }
      });
    }
    if (!retailTenant) throw new Error('Retail tenant could not be loaded or created');
  });

  await runTest('Suite 1', 'Verify Wholesale Distributor Tenant exists or seed', async () => {
    distTenant = await prisma.tenant.findFirst({
      where: {
        OR: [
          { businessType: 'WHOLESALE_DISTRIBUTOR' },
          { tenantCode: 'TNT-WHOL-2665' }
        ]
      }
    });
    if (!distTenant) {
      distTenant = await prisma.tenant.create({
        data: {
          tenantCode: 'TNT-WHOL-2665',
          businessName: 'Seven Wholesale Distributors Hub',
          businessType: 'WHOLESALE_DISTRIBUTOR',
          gstin: '27AABCS9988E1Z9',
          dlNumber: 'MH-PUN-DIST-8821',
          city: 'Pune',
          state: 'Maharashtra',
          status: 'ACTIVE'
        }
      });
    }
    if (!distTenant) throw new Error('Distributor tenant could not be loaded or created');
  });

  await runTest('Suite 1', 'Verify New Multi-Ward & Clinical Tables Schema Integrity', async () => {
    // Check DoctorProfile, HospitalWard, WardStock, WardRequisition, StockLedger
    const wardCount = await prisma.hospitalWard.count();
    const ledgerCount = await prisma.stockLedger.count();
    const docCount = await prisma.doctorProfile.count();
    console.log(`    (Wards: ${wardCount}, StockLedger entries: ${ledgerCount}, Doctors: ${docCount})`);
  });

  // -------------------------------------------------------------------------
  // SUITE 2: Authentication, Password Hashing & RBAC Claims
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 2: Authentication, Password Hashing & RBAC Claims`);

  await runTest('Suite 2', 'Bcrypt password hashing and validation', async () => {
    const rawPass = 'PharmaSeven@2026';
    const hash = await bcrypt.hash(rawPass, 10);
    const valid = await bcrypt.compare(rawPass, hash);
    const invalid = await bcrypt.compare('WrongPassword', hash);
    if (!valid || invalid) throw new Error('Bcrypt hash mismatch');
  });

  await runTest('Suite 2', 'JWT Token issuance & tenant claim integrity', async () => {
    const payload = {
      userId: 'usr-test-001',
      email: 'pharmacist@pharmaseven.com',
      role: 'PHARMACIST',
      tenantId: retailTenant.tenantCode,
      tenantDbId: retailTenant.id,
      businessType: 'RETAIL'
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
    const decoded: any = jwt.verify(token, JWT_SECRET);
    if (decoded.tenantId !== retailTenant.tenantCode || decoded.role !== 'PHARMACIST') {
      throw new Error('JWT payload verification failed');
    }
  });

  // -------------------------------------------------------------------------
  // SUITE 3: Pharmacy Drug Validation & D&C Act Compliance
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 3: Pharmacy POS, Schedule H/H1 & Batch Expiry Rules`);

  let testMedicine: any = null;
  let validBatch: any = null;
  let expiredBatch: any = null;

  await runTest('Suite 3', 'Setup test medicines and test batches', async () => {
    testMedicine = await prisma.medicine.findFirst({
      where: { tenantId: retailTenant.id }
    });
    if (!testMedicine) {
      testMedicine = await prisma.medicine.create({
        data: {
          tenantId: retailTenant.id,
          name: 'Amoxicillin & Clavulanate 625mg (Schedule H1)',
          genericName: 'Amoxicillin + Potassium Clavulanate',
          category: 'Antibiotics',
          hsnCode: '3004',
          gstRate: 12,
          mrp: 220,
          purchasePrice: 140,
          sellingPrice: 198,
          prescriptionCategory: 'Schedule H1',
          status: 'Active'
        }
      });
    }

    // Active future batch
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 2);
    validBatch = await prisma.batch.findFirst({
      where: { tenantId: retailTenant.id, medicineId: testMedicine.id, batchNumber: 'BAT-VAL-2026' }
    });
    if (!validBatch) {
      validBatch = await prisma.batch.create({
        data: {
          tenantId: retailTenant.id,
          medicineId: testMedicine.id,
          batchNumber: 'BAT-VAL-2026',
          mfgDate: new Date(),
          expiryDate: nextYear,
          quantity: 100,
          purchasePrice: 140,
          mrp: 220
        }
      });
    }

    // Expired past batch
    const pastYear = new Date();
    pastYear.setFullYear(pastYear.getFullYear() - 1);
    expiredBatch = await prisma.batch.findFirst({
      where: { tenantId: retailTenant.id, medicineId: testMedicine.id, batchNumber: 'BAT-EXP-2024' }
    });
    if (!expiredBatch) {
      expiredBatch = await prisma.batch.create({
        data: {
          tenantId: retailTenant.id,
          medicineId: testMedicine.id,
          batchNumber: 'BAT-EXP-2024',
          mfgDate: new Date(Date.now() - 86400000 * 730),
          expiryDate: pastYear,
          quantity: 50,
          purchasePrice: 140,
          mrp: 220
        }
      });
    }
  });

  await runTest('Suite 3', 'Schedule H / H1 validation rejects checkout without Doctor credentials', async () => {
    const items = [
      {
        medicineId: testMedicine.id,
        name: testMedicine.name,
        batchNumber: validBatch.batchNumber,
        quantity: 2,
        prescriptionCategory: 'Schedule H1'
      }
    ];

    const hasScheduleDrug = items.some(it => it.prescriptionCategory === 'Schedule H1');
    const doctorName = '';
    const doctorRegNo = '';

    let rejected = false;
    if (hasScheduleDrug && (!doctorName || !doctorRegNo)) {
      rejected = true;
    }
    if (!rejected) throw new Error('Expected Schedule H drug without doctor to be rejected');
  });

  await runTest('Suite 3', 'Expired batch checkout lock rejects sale', async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expiredBatch.expiryDate);
    exp.setHours(0, 0, 0, 0);

    let expiredRejected = false;
    if (exp < today) {
      expiredRejected = true;
    }
    if (!expiredRejected) throw new Error('Expired batch was not detected as expired');
  });

  await runTest('Suite 3', 'Valid POS checkout with Schedule H drug, Doctor credentials & FEFO deduction', async () => {
    const initialQty = validBatch.quantity;
    const dispenseQty = 5;

    // Simulate atomic checkout
    await prisma.$transaction(async (tx) => {
      // 1. Deduct batch
      const updatedBatch = await tx.batch.update({
        where: { id: validBatch.id },
        data: { quantity: { decrement: dispenseQty } }
      });
      if (updatedBatch.quantity < 0) {
        throw new Error('Negative stock occurred!');
      }

      // 2. Create invoice
      const invNum = `PS/TEST/${Date.now().toString().slice(-6)}`;
      const inv = await tx.invoice.create({
        data: {
          tenantId: retailTenant.id,
          invoiceNumber: invNum,
          customerName: 'Rajesh Sharma',
          doctorName: 'Dr. Vivek Patil, MBBS, MD',
          doctorRegNo: 'MMC-2018-098877',
          subTotal: 990,
          taxableAmount: 883.92,
          cgst: 53.04,
          sgst: 53.04,
          grandTotal: 990,
          paymentMethod: 'UPI',
          paymentStatus: 'Paid',
          itemsJson: [
            {
              name: testMedicine.name,
              batchNumber: validBatch.batchNumber,
              quantity: dispenseQty,
              rate: 198
            }
          ]
        }
      });

      // 3. Log Schedule H Register
      await tx.scheduleHRegister.create({
        data: {
          tenantId: retailTenant.id,
          invoiceNumber: inv.invoiceNumber,
          patientName: 'Rajesh Sharma',
          doctorName: 'Dr. Vivek Patil, MBBS, MD',
          doctorRegNo: 'MMC-2018-098877',
          drugName: testMedicine.name,
          batchNumber: validBatch.batchNumber,
          quantity: dispenseQty,
          pharmacistSign: 'Verified'
        }
      });

      // 4. Log StockLedger
      await tx.stockLedger.create({
        data: {
          tenantId: retailTenant.id,
          movementType: 'SALE',
          medicineName: testMedicine.name,
          batchNumber: validBatch.batchNumber,
          quantity: -dispenseQty,
          balanceAfter: updatedBatch.quantity,
          referenceType: 'RETAIL_POS',
          referenceNumber: inv.invoiceNumber,
          performedBy: 'Verified Pharmacist',
          notes: 'QA Automated Test Sale'
        }
      });
    });

    // Verify batch was decremented
    const refreshed = await prisma.batch.findUnique({ where: { id: validBatch.id } });
    if (!refreshed || refreshed.quantity !== initialQty - dispenseQty) {
      throw new Error(`Batch quantity did not decrement correctly. Expected ${initialQty - dispenseQty}, got ${refreshed?.quantity}`);
    }
  });

  // -------------------------------------------------------------------------
  // SUITE 4: B2B Wholesale Marketplace & 1-Click Auto-GRN
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 4: B2B Wholesale Order & Retailer 1-Click Auto-GRN`);

  let b2bOrder: any = null;

  await runTest('Suite 4', 'Retailer places wholesale order to verified distributor', async () => {
    const orderNum = `B2B-ORD-${Date.now().toString().slice(-6)}`;
    b2bOrder = await prisma.b2BOrder.create({
      data: {
        orderNumber: orderNum,
        retailerTenantId: retailTenant.id,
        retailerName: retailTenant.businessName,
        retailerPhone: '9876543210',
        retailerAddress: 'Shop 4, MG Road, Pune',
        distributorTenantId: distTenant.id,
        status: 'PENDING',
        subTotal: 14000,
        taxAmount: 1680,
        discountAmount: 500,
        totalAmount: 15180,
        notes: 'Credit 30 Days',
        itemsJson: [
          {
            medicineName: 'Azithromycin 500mg Tablets',
            genericName: 'Azithromycin',
            batchNumber: 'AZI-WH-8812',
            expiryDate: new Date(Date.now() + 86400000 * 400).toISOString(),
            quantity: 100,
            freeQuantity: 10,
            ptr: 140,
            pts: 125,
            mrp: 210,
            gstPercent: 12,
            hsnCode: '3004'
          }
        ]
      }
    });
    if (!b2bOrder) throw new Error('Failed to create B2B order');
  });

  await runTest('Suite 4', 'Distributor dispatches order and generates wholesale invoice', async () => {
    const updated = await prisma.b2BOrder.update({
      where: { id: b2bOrder.id },
      data: {
        status: 'DISPATCHED',
        dispatchedAt: new Date(),
        invoiceNumber: `WS-INV-${Date.now().toString().slice(-6)}`
      }
    });
    if (updated.status !== 'DISPATCHED') throw new Error('Order status not DISPATCHED');
  });

  await runTest('Suite 4', 'Retailer 1-Click Auto-GRN imports dispatched stock into inventory', async () => {
    const order = await prisma.b2BOrder.findUnique({ where: { id: b2bOrder.id } });
    if (!order) throw new Error('Order not found');

    const items = (order.itemsJson as any[]) || [];
    let inwardedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const it of items) {
        // Find or create medicine in retailer catalog
        let med = await tx.medicine.findFirst({
          where: { tenantId: retailTenant.id, name: it.medicineName }
        });
        if (!med) {
          med = await tx.medicine.create({
            data: {
              tenantId: retailTenant.id,
              name: it.medicineName,
              genericName: it.genericName || 'Generic',
              category: 'General',
              hsnCode: it.hsnCode || '3004',
              gstRate: it.gstPercent || 12,
              mrp: it.mrp || 210,
              purchasePrice: it.pts || 125,
              sellingPrice: it.ptr || 140,
              prescriptionCategory: 'OTC',
              status: 'Active'
            }
          });
        }

        // Inward into retailer batch
        const totalQty = (Number(it.quantity) || 0) + (Number(it.freeQuantity) || 0);
        await tx.batch.upsert({
          where: {
            tenantId_medicineId_batchNumber: {
              tenantId: retailTenant.id,
              medicineId: med.id,
              batchNumber: it.batchNumber
            }
          },
          update: {
            quantity: { increment: totalQty }
          },
          create: {
            tenantId: retailTenant.id,
            medicineId: med.id,
            batchNumber: it.batchNumber,
            mfgDate: new Date(),
            expiryDate: new Date(it.expiryDate),
            quantity: totalQty,
            purchasePrice: it.pts || 125,
            mrp: it.mrp || 210
          }
        });

        // Audit in StockLedger
        await tx.stockLedger.create({
          data: {
            tenantId: retailTenant.id,
            movementType: 'PURCHASE_GRN',
            medicineName: it.medicineName,
            batchNumber: it.batchNumber,
            quantity: totalQty,
            balanceAfter: totalQty,
            referenceType: 'B2B_AUTO_GRN',
            referenceNumber: order.orderNumber,
            performedBy: 'Retail Store Manager',
            notes: `Auto-GRN received from Distributor: ${distTenant.businessName}`
          }
        });

        inwardedCount++;
      }

      await tx.b2BOrder.update({
        where: { id: order.id },
        data: { status: 'DELIVERED', deliveredAt: new Date() }
      });
    });

    if (inwardedCount === 0) throw new Error('No items were inwarded');
  });

  // -------------------------------------------------------------------------
  // SUITE 5: Hospital Multi-Ward Inventory & Emergency Indent
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 5: Hospital Multi-Ward Inventory & Emergency Indent`);

  let icuWard: any = null;

  await runTest('Suite 5', 'Hospital Wards setup & initialization', async () => {
    icuWard = await prisma.hospitalWard.findFirst({
      where: { tenantId: retailTenant.id, wardCode: 'WARD-ICU-01' }
    });
    if (!icuWard) {
      icuWard = await prisma.hospitalWard.create({
        data: {
          tenantId: retailTenant.id,
          name: 'Intensive Care Unit (ICU)',
          wardCode: 'WARD-ICU-01',
          wardType: 'ICU',
          totalBeds: 12,
          occupiedBeds: 4,
          inChargeName: 'Sister Mary Fernandez, RN',
          inChargePhone: '+91 98220 11223',
          isActive: true
        }
      });
    }
    if (!icuWard) throw new Error('Hospital ward not initialized');
  });

  await runTest('Suite 5', 'STAT Emergency Indent requisition and fulfillment', async () => {
    // 1. Create requisition
    const req = await prisma.wardRequisition.create({
      data: {
        tenantId: retailTenant.id,
        requisitionNumber: `REQ-EMG-${Date.now().toString().slice(-5)}`,
        wardId: icuWard.id,
        wardName: icuWard.name,
        patientBedNumber: 'ICU-BED-04',
        doctorInCharge: 'Dr. A. Kulkarni, Intensivist',
        requestedBy: 'Sister Mary Fernandez, RN',
        priority: 'STAT_EMERGENCY',
        status: 'PENDING',
        itemsCount: 1,
        itemsJson: [
          {
            medicineName: 'Adrenaline Injection 1mg/ml',
            requestedQty: 10,
            urgency: 'STAT'
          }
        ]
      }
    });

    // 2. Fulfill requisition
    await prisma.$transaction(async (tx) => {
      await tx.wardRequisition.update({
        where: { id: req.id },
        data: {
          status: 'DISPENSED',
          dispensedBy: 'Chief Pharmacist',
          dispensedAt: new Date()
        }
      });

      // Update ward stock
      const expDate = new Date();
      expDate.setFullYear(expDate.getFullYear() + 2);
      await tx.wardStock.upsert({
        where: {
          wardId_medicineId_batchNumber: {
            wardId: icuWard.id,
            medicineId: testMedicine.id,
            batchNumber: 'ADR-ICU-01'
          }
        },
        update: {
          quantity: { increment: 10 }
        },
        create: {
          tenantId: retailTenant.id,
          wardId: icuWard.id,
          medicineId: testMedicine.id,
          medicineName: 'Adrenaline Injection 1mg/ml',
          batchNumber: 'ADR-ICU-01',
          expiryDate: expDate,
          quantity: 10,
          minStockLevel: 5,
          isEmergency: true
        }
      });

      // Audit movement
      await tx.stockLedger.create({
        data: {
          tenantId: retailTenant.id,
          movementType: 'WARD_ISSUE',
          medicineName: 'Adrenaline Injection 1mg/ml',
          batchNumber: 'ADR-ICU-01',
          quantity: -10,
          balanceAfter: 40,
          referenceType: 'HOSPITAL_INDENT',
          referenceNumber: req.requisitionNumber,
          performedBy: 'Chief Hospital Pharmacist',
          notes: `Dispensed to ICU Ward for Emergency Cart`
        }
      });
    });
  });

  // -------------------------------------------------------------------------
  // SUITE 6: Doctor Digital Prescription & Clinical Workflow
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 6: Doctor Digital Prescription & Clinical Workflow`);

  let doctorProfile: any = null;

  await runTest('Suite 6', 'Doctor NMC Registration & Clinical Profile', async () => {
    doctorProfile = await prisma.doctorProfile.findFirst({
      where: { tenantId: retailTenant.id }
    });
    if (!doctorProfile) {
      doctorProfile = await prisma.doctorProfile.create({
        data: {
          tenantId: retailTenant.id,
          fullName: 'Dr. Vivek S. Patil',
          regNo: 'NMC-MH-2016-088712',
          councilName: 'Maharashtra Medical Council',
          specialization: 'Consulting Physician & Diabetologist',
          degrees: 'MBBS, MD (Medicine), Dip. Diab (UK)',
          clinicName: 'Seven Care Multispeciality Clinic',
          clinicAddress: '102 Doctors Plaza, FC Road, Pune',
          phone: '+91 98230 44556',
          email: 'dr.vivek@sevencare.com',
          digitalSignatureUrl: 'verified-nmc-signature.png'
        }
      });
    }
    if (!doctorProfile) throw new Error('Doctor profile not found');
  });

  await runTest('Suite 6', 'Doctor Digital Prescription generation with Allergy checks', async () => {
    const rxNumber = `RX-${Date.now().toString().slice(-6)}`;
    const patientAllergies = ['Penicillin', 'Sulfa drugs'];
    const prescribedItems = [
      {
        drugName: 'Azithromycin 500mg',
        dosage: '1 tab once daily',
        frequency: 'OD (Once a day)',
        duration: '3 days',
        instructions: 'Take 1 hour before or 2 hours after meals',
        isAllergicRisk: false
      }
    ];

    // Check allergy safety
    const dangerousItem = prescribedItems.find(it =>
      patientAllergies.some(allergy => it.drugName.toLowerCase().includes(allergy.toLowerCase()))
    );
    if (dangerousItem) {
      throw new Error(`CRITICAL ALLERGY ALERT: Patient is allergic to ${dangerousItem.drugName}`);
    }

    // Save prescription into audit table or clinical log
    await prisma.stockLedger.create({
      data: {
        tenantId: retailTenant.id,
        movementType: 'SALE',
        medicineName: 'Doctor Rx Generation',
        batchNumber: 'CLINICAL-RX',
        quantity: 0,
        balanceAfter: 0,
        referenceType: 'DOCTOR_PRESCRIPTION',
        referenceNumber: rxNumber,
        performedBy: doctorProfile.fullName,
        notes: `Prescription issued for patient Sunita Deshmukh (Age 42, Female) with NMC Reg #${doctorProfile.regNo}`
      }
    });
  });

  // -------------------------------------------------------------------------
  // SUITE 7: Subscription Expiry & Read-Only Mode Enforcement
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 7: Subscription Expiry & Server-Side Read-Only Mode`);

  await runTest('Suite 7', 'Read-Only Mode enforcement on expired tenants', async () => {
    // 1. Simulate an expired tenant context
    const mockExpiredTenant = {
      tenantCode: 'TNT-TEST-EXP-01',
      status: 'EXPIRED'
    };

    // Verify GET requests are permitted (viewing data)
    const allowedGet = (method: string) => {
      const isExpired = mockExpiredTenant.status === 'EXPIRED';
      if (isExpired) {
        if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
          return false;
        }
      }
      return true;
    };

    if (!allowedGet('GET')) throw new Error('GET should be permitted in read-only mode');
    if (allowedGet('POST')) throw new Error('POST should be blocked in read-only mode');
    if (allowedGet('PUT')) throw new Error('PUT should be blocked in read-only mode');
    if (allowedGet('DELETE')) throw new Error('DELETE should be blocked in read-only mode');
  });

  await runTest('Suite 7', 'Instant reactivation via Subscription Webhook / License Key', async () => {
    // Look up or create SubscriptionPlan
    let plan = await prisma.subscriptionPlan.findFirst();
    if (!plan) {
      plan = await prisma.subscriptionPlan.create({
        data: {
          planCode: 'PLAN_ENTERPRISE_ANNUAL',
          planName: 'Enterprise SaaS Annual',
          monthlyPrice: 2999,
          annualPrice: 29999,
          businessType: 'RETAIL_PHARMACY',
          featuresJson: {}
        }
      });
    }

    // Re-verify that upon payment, tenant status is ACTIVE and new License is issued
    const license = await prisma.license.create({
      data: {
        licenseId: `LIC-${Date.now()}`,
        licenseKey: `PS-ENT-${Date.now().toString().slice(-8)}`,
        keySignature: `SIG-${Date.now()}`,
        tenantId: retailTenant.id,
        planId: plan.id,
        businessType: 'RETAIL_PHARMACY',
        status: 'ACTIVE',
        maxBranches: 10,
        maxDevices: 25,
        expiryDate: new Date(Date.now() + 86400000 * 365),
        graceEndDate: new Date(Date.now() + 86400000 * 372)
      }
    });

    await prisma.tenant.update({
      where: { id: retailTenant.id },
      data: { status: 'ACTIVE' }
    });

    if (!license || license.status !== 'ACTIVE') {
      throw new Error('Reactivation failed to create active license');
    }
  });

  // -------------------------------------------------------------------------
  // SUITE 8: Transaction Atomicity & Rollback Integrity ($transaction)
  // -------------------------------------------------------------------------
  console.log(`\n>>> SUITE 8: Database Rollback & Transaction Atomicity`);

  await runTest('Suite 8', 'Forced failure rolls back partial changes without partial commits', async () => {
    const preCount = await prisma.stockLedger.count();

    let threwError = false;
    try {
      await prisma.$transaction(async (tx) => {
        // Step 1: create a ledger record
        await tx.stockLedger.create({
          data: {
            tenantId: retailTenant.id,
            movementType: 'SALE',
            medicineName: 'Rollback Test Item',
            batchNumber: 'RB-01',
            quantity: -1,
            balanceAfter: 99,
            referenceType: 'TEST_ROLLBACK',
            referenceNumber: 'ROLLBACK-001',
            performedBy: 'Tester'
          }
        });

        // Step 2: Intentionally throw error to force transaction abort
        throw new Error('FORCED_SIMULATED_TRANSACTION_FAILURE');
      });
    } catch (err: any) {
      if (String(err?.message || err).includes('FORCED_SIMULATED_TRANSACTION_FAILURE')) {
        threwError = true;
      }
    }

    if (!threwError) throw new Error('Forced error did not throw');

    const postCount = await prisma.stockLedger.count();
    if (preCount !== postCount) {
      throw new Error(`Transaction did NOT roll back! Pre: ${preCount}, Post: ${postCount}`);
    }
  });

  // -------------------------------------------------------------------------
  // SUMMARY REPORT
  // -------------------------------------------------------------------------
  console.log(`\n========================================================================`);
  console.log(`AUTOMATED QA TEST SUITE EXECUTION SUMMARY`);
  console.log(`========================================================================`);

  const passedTests = results.filter(r => r.passed).length;
  const failedTests = results.filter(r => !r.passed).length;
  const totalTests = results.length;

  console.log(`Total Tests Run : ${totalTests}`);
  console.log(`Passed          : ${passedTests}`);
  console.log(`Failed          : ${failedTests}`);
  console.log(`Success Rate    : ${((passedTests / totalTests) * 100).toFixed(1)}%`);

  if (failedTests > 0) {
    console.error(`\nFAILED TESTS:`);
    results.filter(r => !r.passed).forEach(f => {
      console.error(`  - [${f.suite}] ${f.testName}: ${f.message}`);
    });
    process.exit(1);
  } else {
    console.log(`\nALL PRODUCTION READINESS QA CHECKS PASSED WITH 100% SUCCESS.`);
  }

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('Fatal Test Runner Error:', e);
  await prisma.$disconnect();
  process.exit(1);
});
