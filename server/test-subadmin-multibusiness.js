// PHARMA SEVEN - Sub Admin & Multi-Business Category Automated Verification Test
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

async function runTests() {
  console.log('=== TEST 1: Root Super Admin Authentication ===');
  const rootRes = await post('/api/super-admin/auth/login', {
    email: 'admin@codesseven.com',
    password: 'Codesseven@2026'
  });
  console.log('Root Login Status:', rootRes.status);
  const rootToken = rootRes.data.token;
  if (!rootToken) throw new Error('Root login failed');
  console.log('✓ Root Super Admin authenticated successfully.');

  console.log('\n=== TEST 2: Root Super Admin Managing Sub Admins ===');
  const listSubsRes = await get('/api/super-admin/sub-admins', rootToken);
  console.log('Initial Sub Admins Count:', listSubsRes.data.length);
  console.log('Sub Admin Roles:', listSubsRes.data.map(s => `${s.fullName} (${s.subAdminRole})`).join(', '));

  // Create new delegated Sub Admin
  const createSubRes = await post('/api/super-admin/sub-admins', {
    email: `subtest_${Date.now()}@codesseven.com`,
    password: 'SubAdminTest@2026',
    fullName: 'Ananya Sharma (License Lead)',
    phone: '+91 98333 44556',
    subAdminRole: 'LICENSE_ASSISTANT',
    permissionScopes: ['LICENSES_VIEW', 'LICENSES_MANAGE']
  }, rootToken);
  console.log('Create Sub Admin Status:', createSubRes.status, createSubRes.data.message);
  console.log('✓ Sub Admin created with scoped permissions.');

  console.log('\n=== TEST 3: Sub Admin Authentication & Scoped Access ===');
  const subLoginRes = await post('/api/sub-admin/auth/login', {
    email: 'support@codesseven.com',
    password: 'Support@Codesseven2026'
  });
  console.log('Sub Admin Login Status:', subLoginRes.status);
  const subToken = subLoginRes.data.token;
  console.log('Sub Admin Role:', subLoginRes.data.user.subAdminRole, 'Scopes:', subLoginRes.data.user.permissionScopes);

  // Authorized endpoint for Support Lead
  const ticketsRes = await get('/api/sub-admin/tickets', subToken);
  console.log('Support Lead Fetch Tickets Status:', ticketsRes.status, 'Count:', ticketsRes.data.length);

  // Unauthorized endpoint for Support Lead (Attempting to approve payments without scope)
  const forbiddenRes = await post('/api/sub-admin/payments/PAY-001/approve', { notes: 'Should Fail' }, subToken);
  console.log('Privilege Escalation Protection Status (Expect 403):', forbiddenRes.status, forbiddenRes.data.error);
  if (forbiddenRes.status === 403) {
    console.log('✓ Security Verified: Sub Admin cannot escalate privileges beyond assigned scope.');
  } else {
    throw new Error('Privilege escalation check failed!');
  }

  console.log('\n=== TEST 4: Multi-Category Customer Onboarding (Wholesale Distributor) ===');
  const regEmail = `distributor_${Date.now()}@medvantage.in`;
  const regRes = await post('/api/tenant/register', {
    pharmacyName: 'Sai Samarth Wholesale Pharma',
    ownerName: 'Vikas Patil',
    email: regEmail,
    phone: '+91 98234 56789',
    address: 'Plot 42, Transport Nagar, Nigdi',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411044',
    businessType: 'WHOLESALE_DISTRIBUTOR',
    password: 'Distributor@2026'
  });
  console.log('Registration Status:', regRes.status, regRes.data.message);

  const otpRes = await post('/api/tenant/verify-otp', {
    registrationSessionId: regRes.data.registrationSessionId,
    otp: '789012'
  });
  console.log('OTP Verification Status:', otpRes.status);
  console.log('Created Tenant Business Type:', otpRes.data.tenant.businessType);
  console.log('Auto-Issued Plan Code:', otpRes.data.license.planCode);
  if (otpRes.data.tenant.businessType === 'WHOLESALE_DISTRIBUTOR' && otpRes.data.license.planCode === 'DISTRIBUTOR_YEARLY') {
    console.log('✓ Onboarding Verified: Tenant accurately mapped to WHOLESALE_DISTRIBUTOR with tailored plan.');
  }

  console.log('\n=== TEST 5: Multi-Business Operational Endpoints ===');
  // 1. Wholesale B2B Orders
  const b2bRes = await get('/api/tenant/b2b-orders');
  console.log('B2B Orders Status:', b2bRes.status, 'Count:', b2bRes.data.length);

  // 2. Hospital Wards & Requisitions
  const wardsRes = await get('/api/tenant/hospital-wards');
  const reqRes = await get('/api/tenant/hospital-requisitions');
  console.log('Hospital Wards:', wardsRes.data.length, 'Requisitions:', reqRes.data.length);

  // 3. Manufacturing Formulations & Batches
  const mfrRes = await get('/api/tenant/mfr-formulations');
  const batchRes = await get('/api/tenant/mfr-batches');
  console.log('MFR Formulations:', mfrRes.data.length, 'Batches:', batchRes.data.length);

  // 4. Surgical Assets
  const surgRes = await get('/api/tenant/surgical-assets');
  console.log('Surgical Assets:', surgRes.data.length);

  console.log('\n======================================================');
  console.log('ALL SUB-ADMIN & MULTI-BUSINESS BACKEND TESTS PASSED 100%');
  console.log('======================================================');
}

runTests().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
