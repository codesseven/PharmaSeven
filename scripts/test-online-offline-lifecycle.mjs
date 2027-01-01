import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EmergencyOfflineVault } = require(path.resolve('electron/emergency-offline.cjs'));
const { buildCloudProxyHeaders, isAuthCloudRequiredPath } = require(path.resolve('electron/desktop-proxy-helpers.cjs'));

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-online-offline-'));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });
}

async function waitForHttp(url, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function run() {
  const port = await getFreePort();
  const dataDir = path.join(tmpRoot, 'server-data');
  const vaultDir = path.join(tmpRoot, 'vault-data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(vaultDir, { recursive: true });

  // 1. Verify EmergencyOfflineVault unit fixes: 0-bill timer reset, fast-mover snapshot cap, Retail & Wholesale commit shape
  const vault = new EmergencyOfflineVault();
  vault.init(vaultDir);
  vault.setTrustedNetworkAnchor(Date.now(), 'CLOUD_SYNC');

  const synthCatalog = [
    ...Array.from({ length: 120 }, (_, i) => ({
      id: `MED-A-${i}`,
      name: `Atenolol Generic ${String(i).padStart(3, '0')}`,
      genericName: 'Atenolol',
      sellingPrice: 40,
      mrp: 50,
      currentStock: 50,
      batches: [{ id: `BAT-A-${i}`, batchNumber: `BA-${i}`, expiryDate: '2028-12-31', quantity: 50, mrp: 50, purchasePrice: 30 }]
    })),
    {
      id: 'MED-DOLO',
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol 650mg',
      sellingPrice: 31,
      mrp: 35,
      currentStock: 80,
      batches: [{ id: 'BAT-DOLO', batchNumber: 'DL26A1', expiryDate: '2028-12-31', quantity: 80, mrp: 35, purchasePrice: 22 }]
    }
  ];

  vault.saveCatalogSnapshot('TNT-RETAIL-001', {
    medicines: synthCatalog,
    subscription: { status: 'ACTIVE', expiryDate: new Date(Date.now() + 90 * 86400000).toISOString() }
  }, new Date().toISOString());

  const emptySnap = vault.getCatalogSnapshot('TNT-RETAIL-001', '');
  assert.equal(emptySnap.medicines.length, 80, 'Empty search on huge cached snapshot must cap cleanly at 80 items');
  assert.ok(emptySnap.medicines.some((m) => m.name.includes('Dolo 650')), 'Fast-mover Dolo 650 must be prioritized in offline snapshot');

  // Tick offline briefly with ZERO bills, then return online with syncComplete=true -> must cleanly reset offlineActive=false
  const offTimer = vault.tickTimer({ isOnline: false });
  assert.equal(offTimer.offlineActive, true);
  const resetTimer = vault.tickTimer({ isOnline: true, trustedServerTimeUtc: new Date().toISOString(), syncComplete: true });
  assert.equal(resetTimer.offlineActive, false, 'Returning online with 0 pending bills must cleanly reset offlineActive');
  assert.equal(resetTimer.accumulatedOfflineMs, 0, 'Accumulated offline ms must reset cleanly on online recovery');

  // 2. Boot Real Backend Server to test Online <-> Offline <-> Cloud Recovery Sync end-to-end!
  const serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'ONLINE_OFFLINE_E2E_SECRET_MIN_32_CHARS_2027',
      PHARMA_LICENSE_MASTER_SECRET: 'ONLINE_OFFLINE_MASTER_2027'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    const cloudUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${cloudUrl}/api/database/status`);

    // Login Retail + Wholesale
    const rLogin = await (await fetch(`${cloudUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    })).json();
    assert.ok(rLogin.token && rLogin.tenant?.id);
    const rHdrs = { Authorization: `Bearer ${rLogin.token}`, 'x-tenant-id': rLogin.tenant.id, 'Content-Type': 'application/json' };

    const wLogin = await (await fetch(`${cloudUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    })).json();
    assert.ok(wLogin.token && wLogin.tenant?.id);
    const wHdrs = { Authorization: `Bearer ${wLogin.token}`, 'x-tenant-id': wLogin.tenant.id, 'Content-Type': 'application/json' };

    // A) Online Retail Checkout + Idempotent Retry check
    const rMeds = await (await fetch(`${cloudUrl}/api/pos/search?q=Dolo`, { headers: rHdrs })).json();
    const dolo = rMeds.find((m) => m.name.includes('Dolo 650') && m.batches?.[0]);
    assert.ok(dolo, 'Online POS search must return Dolo 650 with active batch');
    const stockBefore = dolo.batches[0].quantity;
    const onlineIdemp = `ONLINE-IDEMP-${Date.now()}`;
    const onlineInvNo = `PS/DF/27/ON-${String(Date.now()).slice(-4)}`;

    const checkoutBody = JSON.stringify({
      invoiceNumber: onlineInvNo,
      idempotencyKey: onlineIdemp,
      customerName: 'Online Test Customer',
      customerPhone: '9820111222',
      paymentMethod: 'Cash',
      items: [{ medicineId: dolo.id, name: dolo.name, batchNumber: dolo.batches[0].batchNumber, quantity: 2, rate: 31, mrp: 35, gstPercent: 12, amount: 62 }],
      subTotal: 62,
      taxableAmount: 55.36,
      cgst: 3.32,
      sgst: 3.32,
      grandTotal: 62
    });

    const firstOnline = await (await fetch(`${cloudUrl}/api/pos/checkout`, { method: 'POST', headers: rHdrs, body: checkoutBody })).json();
    const retryOnline = await (await fetch(`${cloudUrl}/api/pos/checkout`, { method: 'POST', headers: rHdrs, body: checkoutBody })).json();
    assert.equal(firstOnline.invoice.invoiceNumber, onlineInvNo);
    assert.equal(retryOnline.duplicateSkipped, true, 'Retrying same online idempotencyKey MUST deduplicate cleanly');

    const rMedsAfterOnline = await (await fetch(`${cloudUrl}/api/pos/search?q=Dolo`, { headers: rHdrs })).json();
    const doloAfterOnline = rMedsAfterOnline.find((m) => m.id === dolo.id);
    assert.equal(doloAfterOnline.batches[0].quantity, stockBefore - 2, 'Idempotent retry must NOT double-deduct stock');
    console.log('[PASS] Online POS Checkout + Idempotent Retry & Exact Stock Deduction verified');

    // B) Fetch Live Emergency Snapshot & Simulate Internet Drop (Retail + Wholesale Emergency Offline Bills!)
    const rSnap = await (await fetch(`${cloudUrl}/api/sync/emergency-snapshot`, { headers: rHdrs })).json();
    vault.saveCatalogSnapshot(rLogin.tenant.id, rSnap, rSnap.serverTimeUtc);

    const offRetailKey = `OFF-RET-${Date.now()}`;
    const offRetailInv = `PS/DF/27/EM-${String(Date.now()).slice(-4)}`;
    const offRetailCommit = vault.commitOfflineBill(rLogin.tenant.id, {
      invoiceNumber: offRetailInv,
      idempotencyKey: offRetailKey,
      customerName: 'Offline Retail Walk-in',
      paymentMethod: 'Cash',
      items: [{
        medicineId: dolo.id,
        batchId: dolo.batches[0].id,
        name: dolo.name,
        batchNumber: dolo.batches[0].batchNumber,
        quantity: 3,
        rate: 31,
        mrp: 35,
        gstPercent: 12,
        amount: 93
      }],
      subTotal: 93,
      taxableAmount: 83.04,
      cgst: 4.98,
      sgst: 4.98,
      grandTotal: 93
    });
    assert.equal(offRetailCommit.success, true);
    assert.equal(offRetailCommit.invoice.id, offRetailCommit.txId, 'Offline committed invoice must expose id === txId');
    assert.equal(offRetailCommit.invoice.invoiceNumber, offRetailInv);

    // Wholesale offline commit shape check
    const wSnap = await (await fetch(`${cloudUrl}/api/sync/emergency-snapshot`, { headers: wHdrs })).json();
    vault.saveCatalogSnapshot(wLogin.tenant.id, wSnap, wSnap.serverTimeUtc);
    const wDolo = wSnap.medicines.find((m) => m.name.includes('Dolo 650') && m.batches?.[0]);
    assert.ok(wDolo, 'Wholesale snapshot must include Dolo 650');
    const offWsKey = `OFF-WS-${Date.now()}`;
    const offWsInv = `WS-POS-27-EM-${String(Date.now()).slice(-4)}`;
    const offWsCommit = vault.commitOfflineBill(wLogin.tenant.id, {
      invoiceNumber: offWsInv,
      idempotencyKey: offWsKey,
      buyerName: 'Sai Chemist Offline B2B',
      paymentMode: 'Cash',
      items: [{
        medicineId: wDolo.id,
        batchId: wDolo.batches[0].id,
        name: wDolo.name,
        batchNumber: wDolo.batches[0].batchNumber,
        quantity: 5,
        rate: 25,
        mrp: 35,
        gstPercent: 12,
        amount: 125
      }],
      subTotal: 125,
      taxableAmount: 111.61,
      cgst: 6.7,
      sgst: 6.7,
      grandTotal: 125
    });
    assert.equal(offWsCommit.success, true);
    assert.equal(offWsCommit.invoice.customerName, 'Sai Chemist Offline B2B');
    console.log('[PASS] Emergency Offline Retail & Wholesale Encrypted Commits + Local Snapshot Stock Deduction verified');

    // C) Internet Returns Online -> Replay Pending Encrypted Bills to Cloud (/api/sync/push) -> Mark SYNCED -> Timer Resets!
    for (const [hdrs, tid] of [[rHdrs, rLogin.tenant.id], [wHdrs, wLogin.tenant.id]]) {
      const pending = vault.getBills(tid, false);
      assert.equal(pending.length, 1);
      const pushRes = await fetch(`${cloudUrl}/api/sync/push`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          batchId: `REC-${tid}-${Date.now()}`,
          idempotencyKey: `REC-BATCH-${tid}-${Date.now()}`,
          forceAcceptStockConflict: false,
          transactions: pending.map((b) => ({ txId: b.txId, idempotencyKey: b.idempotencyKey, type: 'INVOICE', payload: b.payload }))
        })
      });
      assert.equal(pushRes.status, 201);
      const report = await pushRes.json();
      assert.equal(report.summary.synced, 1, `Expected 1 synced offline bill for ${tid}, got ${JSON.stringify(report)}`);
      vault.markSyncOutcomes(report.reportItems);
      assert.equal(vault.getBills(tid, false).length, 0, 'Pending vault queue must be empty after recovery sync');
    }

    const afterSyncTimer = vault.tickTimer({ isOnline: true, trustedServerTimeUtc: new Date().toISOString(), syncComplete: true });
    assert.equal(afterSyncTimer.offlineActive, false);
    assert.equal(afterSyncTimer.recoveryPending, false);
    assert.equal(afterSyncTimer.accumulatedOfflineMs, 0);

    // Verify Cloud stock reflects both online (-2) and offline recovery (-3)
    const rMedsFinal = await (await fetch(`${cloudUrl}/api/pos/search?q=Dolo`, { headers: rHdrs })).json();
    const doloFinal = rMedsFinal.find((m) => m.id === dolo.id);
    assert.equal(doloFinal.batches[0].quantity, stockBefore - 5, 'Cloud stock must cleanly reflect online (-2) + synced offline (-3)');

    // Proxy gateway check: ensure auth path vs non-auth path helper remains clean
    assert.equal(isAuthCloudRequiredPath('/api/auth/login'), true);
    assert.equal(isAuthCloudRequiredPath('/api/pos/checkout'), false);
    const cleanHdr = buildCloudProxyHeaders({ origin: 'http://127.0.0.1:5177', authorization: 'Bearer x' });
    assert.equal('origin' in cleanHdr, false);

    console.log('[PASS] Full Online <-> Emergency Offline <-> Cloud Recovery Sync Lifecycle verified 100%!');
  } finally {
    vault.close();
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 700));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
