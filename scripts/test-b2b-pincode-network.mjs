/* global WebSocket */
// PHARMA SEVEN - E2E Verification: Pincode Wholesaler Discovery, PharmaSeven ID Sync, Manual Chemist & Direct B2B Auto-Order
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-b2b-pincode-'));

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

async function waitForHttp(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class SimpleCdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval error');
    }
    return res.result?.value;
  }
  async waitFor(predicateJs, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await this.eval(predicateJs)) return true;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`Timed out waiting for condition: ${predicateJs}`);
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function run() {
  const port = await getFreePort();
  const dataDir = path.join(tmpRoot, 'server-data');
  fs.mkdirSync(dataDir, { recursive: true });

  const serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'B2B_PINCODE_E2E_JWT_SECRET_WITH_32_CHARS'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await waitForHttp(`${baseUrl}/api/health`);

    // Login as Wholesale and Retail
    const wLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    });
    assert.equal(wLoginRes.ok, true, 'Wholesale login failed');
    const wAuth = await wLoginRes.json();
    const wToken = wAuth.access_token || wAuth.token || wAuth.accessToken;
    const wTenant = wAuth.tenant?.tenantCode || wAuth.tenantId || wAuth.user?.tenantId;

    const rLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(rLoginRes.ok, true, 'Retail login failed');
    const rAuth = await rLoginRes.json();
    const rToken = rAuth.access_token || rAuth.token || rAuth.accessToken;
    const rTenant = rAuth.tenant?.tenantCode || rAuth.tenantId || rAuth.user?.tenantId;

    const wHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${wToken}`, 'x-tenant-id': wTenant };
    const rHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${rToken}`, 'x-tenant-id': rTenant };

    // 1. Wholesale looks up PharmaSeven Retailer by Tenant ID -> gets full synced profile
    const lookupRes = await fetch(`${baseUrl}/api/distributor/retailers/lookup?idOrCode=${encodeURIComponent(rTenant)}`, {
      headers: wHeaders
    });
    assert.equal(lookupRes.ok, true, 'Lookup by PharmaSeven ID failed');
    const lookupData = await lookupRes.json();
    assert.equal(lookupData.found, true, 'Expected retailer lookup to find PharmaSeven store');
    assert.equal(lookupData.retailer.businessId, rTenant);
    assert.equal(lookupData.retailer.isManualAccount, false);
    console.log(`[PASS] Wholesale lookup by PharmaSeven ID (${rTenant}) fetched: ${lookupData.retailer.businessName}`);

    // Connect + Update Credit Terms / Tier
    const connectRes = await fetch(`${baseUrl}/api/distributor/retailers/connect`, {
      method: 'POST',
      headers: wHeaders,
      body: JSON.stringify({
        retailerTenantId: lookupData.retailer.id,
        creditLimit: 250000,
        creditDays: 45,
        pricingCategory: 'Tier-A Stockist'
      })
    });
    assert.equal(connectRes.ok, true, 'Connect PharmaSeven retailer failed');

    const updateTermsRes = await fetch(`${baseUrl}/api/distributor/retailers/${encodeURIComponent(rTenant)}/connection`, {
      method: 'PUT',
      headers: wHeaders,
      body: JSON.stringify({ creditLimit: 300000, pricingCategory: 'Tier-A Stockist' })
    });
    assert.equal(updateTermsRes.ok, true, 'Update chemist connection terms failed');
    const connList = await (await fetch(`${baseUrl}/api/distributor/retailers`, { headers: wHeaders })).json();
    const linkedRet = connList.find(c => c.retailerTenantId === rTenant);
    assert.equal(Number(linkedRet?.creditLimit), 300000);
    assert.equal(linkedRet?.pricingCategory, 'Tier-A Stockist');
    console.log('[PASS] Wholesale connected PharmaSeven retailer & updated credit tier to 300000 / Tier-A Stockist');

    // 2. Wholesale creates Manual Account (without PharmaSeven, unregistered URD GSTIN)
    const manualRes = await fetch(`${baseUrl}/api/distributor/retailers/register`, {
      method: 'POST',
      headers: wHeaders,
      body: JSON.stringify({
        businessName: 'Shree Rural Medical Depot',
        ownerName: 'Vinayak More',
        phone: '9822998877',
        address: 'Shop 7, Baramati Road',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411044',
        gstin: '',
        dlNo: '20B-MH-BAR-4411',
        creditLimit: 50000,
        creditDays: 15
      })
    });
    assert.equal(manualRes.status, 201, 'Manual chemist account creation failed');
    const manualData = await manualRes.json();
    assert.equal(manualData.isManual, true);
    const afterManualList = await (await fetch(`${baseUrl}/api/distributor/retailers`, { headers: wHeaders })).json();
    const manualChemist = afterManualList.find(c => c.businessName === 'Shree Rural Medical Depot');
    assert.equal(manualChemist?.isManualAccount, true);
    assert.equal(manualChemist?.gstin, 'Unregistered (URD)');
    console.log('[PASS] Wholesale created Manual Offline Chemist Account (without PharmaSeven / optional GSTIN)');

    // 3. Retail discovers Wholesalers by Pincode (411037 nearby -> exact distributor pincode)
    const nearbyRes = await fetch(`${baseUrl}/api/b2b/retailer/distributors?pincode=411037`, { headers: rHeaders });
    assert.equal(nearbyRes.ok, true, 'Retail pincode discovery failed');
    const nearbyList = await nearbyRes.json();
    assert.equal(nearbyList.length >= 1, true, 'Expected at least 1 distributor in 411xxx pincode region');
    const firstDist = nearbyList.find(d => d.distributorCode === wTenant) || nearbyList[0];
    assert.ok(['EXACT_PINCODE', 'NEARBY_PIN'].includes(firstDist.pincodeMatch), `Unexpected match type: ${firstDist.pincodeMatch}`);

    const exactPin = firstDist.pincode || '411001';
    const discRes = await fetch(`${baseUrl}/api/b2b/retailer/distributors?pincode=${encodeURIComponent(exactPin)}`, { headers: rHeaders });
    const discList = await discRes.json();
    const targetDist = discList.find(d => d.distributorCode === wTenant) || discList[0];
    assert.equal(targetDist.pincodeMatch, 'EXACT_PINCODE');
    assert.equal(targetDist.skuCount > 0, true, 'Expected wholesaler to expose live SKU count');
    console.log(`[PASS] Retail discovered wholesaler by pincode (${exactPin} exact & 411037 nearby): ${targetDist.businessName} (${targetDist.skuCount} SKUs)`);

    // 4. Retail browses Wholesaler Live Catalog & builds Auto-Order Plan -> Places Direct B2B Order
    const catRes = await fetch(`${baseUrl}/api/b2b/retailer/catalog?distributorId=${encodeURIComponent(targetDist.distributorCode)}`, {
      headers: rHeaders
    });
    assert.equal(catRes.ok, true, 'Wholesaler live catalog fetch failed');
    const catItems = await catRes.json();
    assert.equal(catItems.length > 0, true, 'Expected non-empty catalog from discovered wholesaler');

    const planRes = await fetch(`${baseUrl}/api/b2b/retailer/auto-order-plan`, {
      method: 'POST',
      headers: rHeaders,
      body: JSON.stringify({
        distributorTenantId: targetDist.id,
        lowStockItems: [{ name: catItems[0].name, currentStock: 2, minLevel: 20 }]
      })
    });
    assert.equal(planRes.ok, true, 'Auto-order plan endpoint failed');
    const plan = await planRes.json();
    assert.equal(plan.items.length, 1);

    const directOrdRes = await fetch(`${baseUrl}/api/b2b/retailer/orders`, {
      method: 'POST',
      headers: rHeaders,
      body: JSON.stringify({
        distributorTenantId: targetDist.id,
        subTotal: plan.subTotal,
        taxAmount: plan.taxAmount,
        totalAmount: plan.totalAmount,
        isAutoOrder: true,
        autoConnect: true,
        items: plan.items
      })
    });
    assert.equal(directOrdRes.status, 201, 'Direct B2B order placement failed');
    const directOrdData = await directOrdRes.json();
    assert.equal(Boolean(directOrdData.orderNumber), true);

    // Confirm Wholesaler sees the order immediately
    const wOrders = await (await fetch(`${baseUrl}/api/distributor/orders`, { headers: wHeaders })).json();
    const receivedByWholesaler = wOrders.find(o => o.orderNumber === directOrdData.orderNumber);
    assert.equal(Boolean(receivedByWholesaler), true, 'Wholesaler did not receive direct B2B order from Retail');
    console.log(`[PASS] Retail auto-order #${directOrdData.orderNumber} delivered live to Wholesaler B2B Orders inbox`);

    // 5. Headless Chrome UI check across Retail & Wholesale modals
    const chromePath = [
      process.env.CHROME_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    ].find(p => p && fs.existsSync(p));
    assert.ok(chromePath, 'Chrome/Edge binary not found');

    const cdpPort = await getFreePort();
    chromeProc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1440,900',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-prof')}`,
        baseUrl
      ],
      { stdio: 'ignore' }
    );
    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    cdp = new SimpleCdp(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    // Inject Retail session -> open Suppliers -> verify Pincode Search UI & Direct Catalog Modal
    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(rToken)});
      localStorage.setItem('tenant_id', ${JSON.stringify(rTenant)});
      localStorage.setItem('tenant_business_type', 'RETAIL_PHARMACY');
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(rAuth.user))});
      localStorage.setItem('active_role', 'Owner');
      window.location.reload();
      return true;
    })()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('aside button')).some(b => b.textContent.trim().startsWith('Suppliers'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('aside button')).find(b => b.textContent.trim().startsWith('Suppliers')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Find Wholesalers (Pincode)')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Find Wholesalers (Pincode)')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('PIN:') && document.body.textContent.includes('Browse PTR & Order')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Browse PTR & Order')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Send Direct B2B Order to Wholesaler')`);
    console.log('[PASS] Retail UI Chrome check: Find Wholesalers (Pincode) & Direct B2B PTR Order Modal rendered cleanly');

    // Switch to Wholesale session -> open Connect Chemist -> verify PharmaSeven ID Sync + Manual Account Tabs
    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(wToken)});
      localStorage.setItem('tenant_id', ${JSON.stringify(wTenant)});
      localStorage.setItem('tenant_business_type', 'WHOLESALE_DISTRIBUTOR');
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(wAuth.user))});
      localStorage.setItem('active_role', 'Owner');
      window.location.reload();
      return true;
    })()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Connect Chemist'))`);
    await cdp.eval(`(() => {
      window.__p7Errors = [];
      window.addEventListener('error', (e) => window.__p7Errors.push(e.message));
      Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Connect Chemist')).click();
      return true;
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('PharmaSeven User (ID Sync)') && document.body.textContent.includes('Manual Account (Without PharmaSeven)')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Manual Account (Without PharmaSeven)')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Create Manual Chemist Account')`);
    const errs = await cdp.eval(`window.__p7Errors || []`);
    assert.deepEqual(errs, [], `Unexpected UI errors: ${JSON.stringify(errs)}`);
    console.log('[PASS] Wholesale UI Chrome check: Connect Chemist PharmaSeven ID Sync & Manual Offline Account UI verified');
  } finally {
    try { cdp?.close(); } catch {}
    try { chromeProc?.kill(); } catch {}
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 800));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
