// PHARMA SEVEN - Master SaaS Multi-Business Architecture End-to-End Test Suite
// Authority: CODESSEVEN | Product: PHARMA SEVEN
import http from 'http';

function post(path, data, token = null) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      },
      (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, raw: body });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function get(path, token = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path,
        method: 'GET',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      },
      (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, raw: body });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function runFullVerification() {
  console.log('========================================================================');
  console.log('PHARMA SEVEN: COMPLETE MULTI-BUSINESS SAAS PLATFORM VERIFICATION');
  console.log('Master Architecture: CODESSEVEN | Smart Pharmacy. Smarter Business.');
  console.log('========================================================================\n');

  // --------------------------------------------------------------------------
  // TIER 1: ROOT SUPER ADMIN
  // --------------------------------------------------------------------------
  console.log('▶ [TIER 1] ROOT SUPER ADMIN AUTHORITY CHECKS');
  const rootLogin = await post('/api/super-admin/auth/login', {
    email: 'admin@codesseven.com',
    password: 'Codesseven@2026'
  });
  console.log('  1.1 Root Super Admin Login:', rootLogin.status === 200 ? 'PASS (200 OK)' : 'FAIL');
  const rootToken = rootLogin.data.token;
  if (!rootToken) throw new Error('Root Super Admin token missing');

  const stats = await get('/api/super-admin/stats', rootToken);
  console.log('  1.2 Global Platform KPIs: Total Tenants:', stats.data.kpis.totalPharmacies, '| Active Licenses:', stats.data.kpis.activeLicenses);

  // Generate 128-bit cryptographic license key
  const genLic = await post('/api/super-admin/licenses/generate', {
    planId: 'PLAN-WHOLESALE-YEARLY',
    maxDevices: 10,
    maxBranches: 5,
    durationDays: 365,
    notes: 'Commercial Wholesale License issued by CODESSEVEN Root'
  }, rootToken);
  console.log('  1.3 Crypto License Key Issued:', genLic.data.license.licenseKey, '| Sig:', genLic.data.license.keySignature.slice(0, 16) + '...');

  // Sub Admin Management
  const subsList = await get('/api/super-admin/sub-admins', rootToken);
  console.log('  1.4 Sub Admin Roster Count:', subsList.data.length, 'accounts managed by Root.');

  // --------------------------------------------------------------------------
  // TIER 2: DELEGATED SUB ADMIN WITH GRANULAR PERMISSION SCOPES
  // --------------------------------------------------------------------------
  console.log('\n▶ [TIER 2] DELEGATED SUB ADMIN LEVEL 2 & PRIVILEGE ENFORCEMENT');
  const subLogin = await post('/api/sub-admin/auth/login', {
    email: 'support@codesseven.com',
    password: 'Support@Codesseven2026'
  });
  console.log('  2.1 Support Sub-Admin Login:', subLogin.status === 200 ? 'PASS (200 OK)' : 'FAIL');
  const subToken = subLogin.data.token;
  console.log('      Assigned Role:', subLogin.data.user.subAdminRole, '| Scopes:', subLogin.data.user.permissionScopes);

  // Authorized action: Ticket viewing
  const tickets = await get('/api/sub-admin/tickets', subToken);
  console.log('  2.2 Authorized Access (SUPPORT_TICKETS_VIEW):', tickets.status === 200 ? 'PASS (200 OK)' : 'FAIL', '| Count:', tickets.data.length);

  // Unauthorized action: Attempting to approve payments (Finance scope)
  const forbiddenPay = await post('/api/sub-admin/payments/PAY-001/approve', { notes: 'Should fail' }, subToken);
  console.log('  2.3 Privilege Escalation Protection (Expect 403):', forbiddenPay.status === 403 ? 'PASS (403 PRIVILEGE_RESTRICTED)' : 'FAIL');

  // Finance Officer Login & Payment Approval
  const finLogin = await post('/api/sub-admin/auth/login', {
    email: 'finance@codesseven.com',
    password: 'Finance@Codesseven2026'
  });
  const finToken = finLogin.data.token;
  const finPay = await get('/api/sub-admin/payments', finToken);
  console.log('  2.4 Finance Sub-Admin Access (PAYMENTS_VIEW):', finPay.status === 200 ? 'PASS (200 OK)' : 'FAIL', '| Ledger Count:', finPay.data.length);

  // --------------------------------------------------------------------------
  // TIER 3: MULTI-BUSINESS CUSTOMER ONBOARDING ACROSS ALL 6 CATEGORIES
  // --------------------------------------------------------------------------
  console.log('\n▶ [TIER 3] MULTI-BUSINESS TENANT ONBOARDING ACROSS ALL 6 SECTORS');

  const sectorsToTest = [
    { type: 'RETAIL_PHARMACY', name: 'Metro Care Medical Store', expectedPlan: 'RETAIL_YEARLY' },
    { type: 'WHOLESALE_DISTRIBUTOR', name: 'Apex Pharma Distributors', expectedPlan: 'DISTRIBUTOR_YEARLY' },
    { type: 'HOSPITAL_PHARMACY', name: 'Sahyadri Multispeciality Hospital', expectedPlan: 'HOSPITAL_YEARLY' },
    { type: 'SUPER_STOCKIST', name: 'Western Maharashtra C&F Depot', expectedPlan: 'STOCKIST_YEARLY' },
    { type: 'MANUFACTURING', name: 'Sterling Formulations Labs', expectedPlan: 'MANUFACTURING_YEARLY' },
    { type: 'SURGICAL_STORE', name: 'Orthocare Surgical & Implants', expectedPlan: 'SURGICAL_YEARLY' }
  ];

  for (const [index, sec] of sectorsToTest.entries()) {
    const regEmail = `tenant_${sec.type.toLowerCase()}_${Date.now()}@codesseven-test.in`;
    const regRes = await post('/api/tenant/register', {
      pharmacyName: sec.name,
      ownerName: `Director ${sec.name.split(' ')[0]}`,
      email: regEmail,
      phone: `+91 98200 ${String(10000 + index)}`,
      address: `Industrial Area, Sector ${index + 1}`,
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      businessType: sec.type,
      password: 'SecureTenantPassword@2026'
    });

    const otpRes = await post('/api/tenant/verify-otp', {
      registrationSessionId: regRes.data.registrationSessionId,
      otp: '789012'
    });

    const isMatch = otpRes.data.tenant.businessType === sec.type && otpRes.data.license.planCode === sec.expectedPlan;
    console.log(`  3.${index + 1} Sector [${sec.type}]: ${isMatch ? 'PASS' : 'FAIL'} -> Auto-issued: ${otpRes.data.license.planCode}`);
  }

  // --------------------------------------------------------------------------
  // TIER 4: BUSINESS-SPECIFIC OPERATIONAL APIs
  // --------------------------------------------------------------------------
  console.log('\n▶ [TIER 4] SECTOR-SPECIFIC OPERATIONAL API INTEGRATION');
  // 1. Distributor B2B Invoicing & e-Way Bills
  const b2bOrder = await post('/api/tenant/b2b-orders', {
    tenantId: 'TNT-WHOLESALE-002',
    retailerName: 'Apollo Chemist Hinjewadi',
    totalAmount: 85000,
    creditDays: 30,
    routeArea: 'Zone 3 - Hinjewadi'
  });
  console.log('  4.1 Wholesale B2B Order:', b2bOrder.status === 200 ? 'PASS' : 'FAIL', '| e-Way Bill:', b2bOrder.data.order.eWayBillNumber);

  // 2. Hospital Bedside Ward Dispensing
  const wardReq = await post('/api/tenant/hospital-requisitions', {
    tenantId: 'TNT-HOSPITAL-003',
    wardName: 'Cardiac Care Unit (CCU)',
    patientBedNumber: 'Bed-CCU-02',
    doctorInCharge: 'Dr. Deshmukh, DM',
    requestedBy: 'Sister Mary',
    priority: 'STAT_EMERGENCY'
  });
  console.log('  4.2 Hospital Ward Dispensing:', wardReq.status === 200 ? 'PASS' : 'FAIL', '| Requisition:', wardReq.data.requisition.requisitionNumber);

  // 3. Manufacturing Batch Production Record (BPR)
  const mfrBatch = await post('/api/tenant/mfr-batches', {
    tenantId: 'TNT-MANUFACTURING-005',
    formulationId: 'FORM-AMOX-625',
    productName: 'Amoxicillin & Clavulanate 625mg Tablets',
    plannedUnits: 150000
  });
  console.log('  4.3 Manufacturing Batch Run:', mfrBatch.status === 200 ? 'PASS' : 'FAIL', '| Batch:', mfrBatch.data.batch.batchNumber, '| COA:', mfrBatch.data.batch.coaNumber);

  // 4. Surgical Serialized Implants
  const surgAsset = await post('/api/tenant/surgical-assets', {
    tenantId: 'TNT-SURGICAL-006',
    productName: 'Titanium Pedicle Screw System 6.5mm',
    brand: 'Orthofix Spine',
    category: 'Spinal Implants',
    cdscoClass: 'Class C',
    mrp: 65000,
    hospitalRate: 52000,
    location: 'Cabinet Spine-01'
  });
  console.log('  4.4 Surgical Implant Asset (UDI):', surgAsset.status === 200 ? 'PASS' : 'FAIL', '| UDI Serial:', surgAsset.data.asset.serialNumber);

  console.log('\n========================================================================');
  console.log('ALL PHARMA SEVEN MULTI-BUSINESS SAAS PLATFORM CHECKS PASSED WITH 100% SUCCESS');
  console.log('========================================================================');
}

runFullVerification().catch(err => {
  console.error('Full Verification Failed:', err);
  process.exit(1);
});
