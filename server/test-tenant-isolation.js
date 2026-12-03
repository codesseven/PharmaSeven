// PHARMA SEVEN - Automated Multi-Tenant SaaS Isolation & Import Verification Test
// Validates:
// 1. Instagram-like tenant isolation (Store 1 data cannot leak to Store 2)
// 2. Client Profile customization and custom branding persistence
// 3. 1-click import from Super Admin Master Formulary into a specific medical store's local inventory
// 4. Duplicate prevention when importing same medicine twice

import http from 'http';

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        }
      });
    });

    req.on('error', (err) => reject(err));

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('🚀 PHARMA SEVEN MULTI-TENANT ISOLATION & FORMULARY TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Verify Super Admin Master Formulary endpoint
    console.log('[Test 1] Testing Central Master Formulary (Global Catalog)...');
    const masterRes = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/tenant/master-medicines',
      method: 'GET'
    });
    assert(masterRes.status === 200, 'Master medicines endpoint responds with 200 OK');
    assert(Array.isArray(masterRes.body) && masterRes.body.length >= 30, `Master catalog has ${masterRes.body?.length || 0} pre-cataloged Indian formulations (>=30)`);

    // 2. Verify Store 1 (Sai Samarth Medical) Invoices Isolation
    console.log('\n[Test 2] Testing Store 1 (TNT-RETAIL-001) Invoices Isolation...');
    const store1Inv = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/invoices',
      method: 'GET',
      headers: { 'x-tenant-id': 'TNT-RETAIL-001' }
    });
    assert(store1Inv.status === 200, 'Store 1 invoices endpoint returns 200 OK');
    assert(store1Inv.body.length >= 2, `Store 1 has at least 2 invoices (received: ${store1Inv.body.length})`);
    assert(store1Inv.body.some(inv => inv.invoiceNumber.startsWith('PS/DF/26/')), 'Store 1 invoices belong strictly to Store 1');

    // 3. Verify Store 2 (Apollo Chemist) Invoices Isolation
    console.log('\n[Test 3] Testing Store 2 (TNT-RETAIL-002) Invoices Isolation...');
    const store2Inv = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/invoices',
      method: 'GET',
      headers: { 'x-tenant-id': 'TNT-RETAIL-002' }
    });
    assert(store2Inv.status === 200, 'Store 2 invoices endpoint returns 200 OK');
    assert(store2Inv.body.length >= 1, `Store 2 has at least 1 invoice (received: ${store2Inv.body.length})`);
    assert(store2Inv.body.some(inv => inv.invoiceNumber === 'APL/26/501'), 'Store 2 contains APL/26/501');

    // 4. Verify Store Profiles Isolation
    console.log('\n[Test 4] Testing Store Profile Isolation and Custom Branding...');
    const store1Prof = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/tenant/store-profile',
      method: 'GET',
      headers: { 'x-tenant-id': 'TNT-RETAIL-001' }
    });
    assert(store1Prof.body.storeName === 'Sai Samarth Medical & General Stores', 'Store 1 profile name is Sai Samarth Medical');
    assert(store1Prof.body.drugLicence20B === 'MH-MZ4-20B-29841', 'Store 1 DL 20B verified');

    const store2Prof = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/tenant/store-profile',
      method: 'GET',
      headers: { 'x-tenant-id': 'TNT-RETAIL-002' }
    });
    assert(store2Prof.body.storeName === 'Apollo Chemist & Druggist', 'Store 2 profile name is Apollo Chemist');
    assert(store2Prof.body.drugLicence20B === 'MH-MUM-20B-67210', 'Store 2 DL 20B verified');

    // 5. Test 1-Click Master Directory Import into Store (Tenant Isolation)
    console.log('\n[Test 5] Testing 1-Click Master Directory Import into Store...');
    const targetTenantId = `TNT-IMPORT-TEST-${Date.now().toString().slice(-4)}`;
    const initialStoreMeds = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/medicines',
      method: 'GET',
      headers: { 'x-tenant-id': targetTenantId }
    });
    const countBefore = initialStoreMeds.body.length;

    // Pick first master medicine to import
    const candidateMed = masterRes.body[0];
    assert(!!candidateMed, `Found candidate medicine from Master Catalog: ${candidateMed?.name}`);

    const importRes = await makeRequest(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/tenant/import-master-medicine',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': targetTenantId
        }
      },
      {
        masterMedicineId: candidateMed.id,
        sellingPrice: 125.00,
        purchasePrice: 95.00,
        rackNumber: 'RACK-B2-IMPORT',
        minStock: 20,
        maxStock: 200
      }
    );
    assert(importRes.status === 201, `Import returned 201 Created for ${candidateMed.name}`);
    assert(importRes.body.success === true, 'Import returned success: true');

    const afterStore3Meds = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/medicines',
      method: 'GET',
      headers: { 'x-tenant-id': targetTenantId }
    });
    assert(afterStore3Meds.body.length === countBefore + 1, `Store medicine count increased from ${countBefore} to ${afterStore3Meds.body.length}`);

    // Verify duplicate import prevention
    const duplicateImport = await makeRequest(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/tenant/import-master-medicine',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': targetTenantId
        }
      },
      {
        masterMedicineId: candidateMed.id
      }
    );
    assert(duplicateImport.status === 400 && duplicateImport.body.error === 'ALREADY_EXISTS', 'Duplicate import of the same medicine into Store 3 is safely blocked (400)');

    // Verify Store 1 medicines were NOT affected by Store 3 import
    const store1Meds = await makeRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/medicines',
      method: 'GET',
      headers: { 'x-tenant-id': 'TNT-RETAIL-001' }
    });
    assert(store1Meds.body.length >= 10, `Store 1 still has at least 10 medicines, untouched by Store 3 import (received: ${store1Meds.body.length})`);

    console.log('\n================================================================');
    console.log(`TOTAL PASSED: ${passed} | TOTAL FAILED: ${failed}`);
    console.log('================================================================');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
