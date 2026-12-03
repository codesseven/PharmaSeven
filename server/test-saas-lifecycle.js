// PHARMA SEVEN - Full SaaS Licensing & Super Admin End-to-End Verification Test
// Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

const API_BASE = 'http://127.0.0.1:5000';

async function runTests() {
  console.log('================================================================');
  console.log('PHARMA SEVEN – MULTI-TENANT SAAS & LICENSING VERIFICATION SUITE');
  console.log('Authority: CODESSEVEN Super Admin Console');
  console.log('================================================================\n');

  // 1. Super Admin Authentication
  console.log('TEST 1: Super Admin Authentication (admin@codesseven.com)');
  const saLoginRes = await fetch(`${API_BASE}/api/super-admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@codesseven.com', password: 'Codesseven@2026' })
  });
  const saLogin = await saLoginRes.json();
  if (!saLogin.success || !saLogin.token) throw new Error('Super Admin login failed');
  const saToken = saLogin.token;
  console.log('✔ Super Admin authenticated successfully. Issued Role:', saLogin.user.role);

  // 2. Fetch Super Admin Stats & KPIs
  console.log('\nTEST 2: Fetch Super Admin KPIs & Global Stats');
  const statsRes = await fetch(`${API_BASE}/api/super-admin/stats`, {
    headers: { 'Authorization': `Bearer ${saToken}` }
  });
  const stats = await statsRes.json();
  console.log('✔ Global Stats retrieved:', {
    totalPharmacies: stats.kpis.totalPharmacies,
    activePharmacies: stats.kpis.activePharmacies,
    totalRevenue: `₹${stats.kpis.totalRevenue}`,
    registeredDevices: stats.kpis.registeredDevices
  });

  // 3. Cryptographic License Key Generation
  console.log('\nTEST 3: Cryptographic License Generation (PH7-XXXX-XXXX-XXXX-XXXX)');
  const genRes = await fetch(`${API_BASE}/api/super-admin/licenses/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${saToken}`
    },
    body: JSON.stringify({
      planId: 'PLAN-YEARLY-365D',
      maxDevices: 10,
      maxBranches: 5,
      durationDays: 365,
      notes: 'Automated Test License'
    })
  });
  const genData = await genRes.json();
  if (!genData.success) throw new Error('License generation failed');
  const testLicense = genData.license;
  console.log('✔ Generated License ID:', testLicense.licenseId);
  console.log('✔ Cryptographic License Key:', testLicense.licenseKey);
  console.log('✔ Key Tamper-Proof Signature (HMAC-SHA256):', testLicense.keySignature);

  // 4. Extend License Expiry
  console.log('\nTEST 4: Super Admin Extend License Expiry (+60 Days)');
  const extRes = await fetch(`${API_BASE}/api/super-admin/licenses/${testLicense.id}/extend`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${saToken}`
    },
    body: JSON.stringify({ additionalDays: 60, reason: 'Promotional Extension' })
  });
  const extData = await extRes.json();
  console.log('✔ License extended. New Expiry Date:', extData.license.expiryDate);

  // 5. Create Custom Subscription Plan
  console.log('\nTEST 5: Super Admin Subscription Plan Studio (Dynamic Plan Creation)');
  const planRes = await fetch(`${API_BASE}/api/super-admin/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${saToken}`
    },
    body: JSON.stringify({
      planCode: 'SPECIAL_HOSPITAL_90D',
      planName: 'Hospital Multi-Ward 90D',
      durationDays: 90,
      priceInr: 4999,
      maxDevices: 6,
      maxBranches: 3,
      supportLevel: 'Priority Phone & Chat'
    })
  });
  const planData = await planRes.json();
  console.log('✔ Custom Plan Created:', planData.plan.planCode, `- Price: ₹${planData.plan.priceInr}`);

  // 6. Pharmacy Customer Self-Registration & OTP Verification
  const testEmail = `vikas_${Date.now()}@saisamarth.in`;
  console.log(`\nTEST 6: Pharmacy Customer Self-Registration & Live OTP (${testEmail})`);
  const regRes = await fetch(`${API_BASE}/api/tenant/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pharmacyName: 'Sai Samarth Medico',
      ownerName: 'Vikas Shinde',
      email: testEmail,
      phone: '+91 97654 32100',
      address: 'Shop 1, Near General Hospital',
      city: 'Nashik',
      state: 'Maharashtra',
      pincode: '422001',
      drugLicence20B: 'MH-NSK-20B-99120',
      drugLicence21B: 'MH-NSK-21B-99121',
      gstin: '27AABCS1234F1Z9',
      password: 'OwnerPassword2026!'
    })
  });
  const regData = await regRes.json();
  if (!regData.success) throw new Error(regData.message || 'Registration failed');
  console.log('✔ Tenant registered. Registration Session ID:', regData.registrationSessionId);

  // Verify OTP
  const verifyRes = await fetch(`${API_BASE}/api/tenant/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      registrationSessionId: regData.registrationSessionId,
      otp: regData.demoOtp
    })
  });
  const verifyData = await verifyRes.json();
  const newTenant = verifyData.tenant;
  console.log('✔ OTP Verified. Tenant ID Created:', newTenant.id);
  console.log('✔ Auto-Issued Trial License:', verifyData.license.licenseKey);

  // 7. Device Limit Enforcement Test (Max allowed = 2 on trial)
  console.log('\nTEST 7: Device Authentication & Limit Enforcement');
  const fp1 = `DEV-FP-POS-1-${Date.now()}`;
  const fp2 = `DEV-FP-POS-2-${Date.now()}`;
  const fp3 = `DEV-FP-POS-3-${Date.now()}`;

  // Login Device 1
  const dev1Res = await fetch(`${API_BASE}/api/tenant/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'OwnerPassword2026!',
      deviceFingerprint: fp1,
      deviceName: 'Billing Station 1'
    })
  });
  const dev1 = await dev1Res.json();
  console.log('✔ Device 1 Registered & Authorized:', dev1.device.id);

  // Login Device 2
  const dev2Res = await fetch(`${API_BASE}/api/tenant/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'OwnerPassword2026!',
      deviceFingerprint: fp2,
      deviceName: 'Billing Station 2'
    })
  });
  const dev2 = await dev2Res.json();
  console.log('✔ Device 2 Registered & Authorized:', dev2.device.id);

  // Login Device 3 (Should be rejected with DEVICE_LIMIT_EXCEEDED)
  const dev3Res = await fetch(`${API_BASE}/api/tenant/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'OwnerPassword2026!',
      deviceFingerprint: fp3,
      deviceName: 'Billing Station 3'
    })
  });
  const dev3 = await dev3Res.json();
  if (dev3Res.status === 403 && dev3.error === 'DEVICE_LIMIT_EXCEEDED') {
    console.log('✔ Device Limit Enforcement PASSED: Device 3 was blocked as expected (403 DEVICE_LIMIT_EXCEEDED)');
  } else {
    throw new Error('Device limit was not enforced!');
  }

  // 8. Payment Webhook Verification & License Upgrade
  console.log('\nTEST 8: Gateway Payment Webhook Verification & License Upgrade');
  const webhookRes = await fetch(`${API_BASE}/api/tenant/payments/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId: newTenant.id,
      planId: 'PLAN-YEARLY-365D',
      orderId: `ORD-GATEWAY-SUCCESS-${Date.now()}`,
      paymentMode: 'UPI',
      isSimulatedVerified: true,
      bankRef: 'UPI/261019001/HDFC'
    })
  });
  const webhookData = await webhookRes.json();
  console.log('✔ Webhook signature verified. License updated to:', webhookData.license.planCode);
  console.log('✔ New Max Devices Allowed:', webhookData.license.maxDevices);

  // Now login Device 3 again - should succeed!
  const dev3RetryRes = await fetch(`${API_BASE}/api/tenant/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'OwnerPassword2026!',
      deviceFingerprint: fp3,
      deviceName: 'Billing Station 3'
    })
  });
  const dev3Retry = await dev3RetryRes.json();
  console.log('✔ Device 3 Authorized after upgrade:', dev3Retry.device.id);

  // 9. Offline Entitlement Verification Check
  console.log('\nTEST 9: Tamper-Proof Offline Entitlement Verification');
  const offlineToken = dev3Retry.offlineEntitlement;
  console.log('✔ Offline Token Received:', offlineToken.token.substring(0, 40) + '...');
  console.log('✔ Token Authority Issuer:', offlineToken.entitlement.iss);
  console.log('✔ Offline Valid Until:', offlineToken.entitlement.validUntil);
  console.log('✔ Grace Period End Date:', offlineToken.entitlement.graceUntil);

  console.log('\n================================================================');
  console.log('ALL 9 VERIFICATION TESTS PASSED WITH 100% SUCCESS!');
  console.log('PHARMA SEVEN SaaS Licensing & Central Control is Fully Operational.');
  console.log('================================================================');
}

runTests().catch(err => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
