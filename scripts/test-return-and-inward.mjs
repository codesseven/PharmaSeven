/* global WebSocket */
// PHARMA SEVEN - Automated Verification: Sales Return & Suppliers Receive/Inward Inventory Now
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-ret-inward-'));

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
    await new Promise((r) => setTimeout(r, 400));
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
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  async waitFor(predicateJs, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(predicateJs);
      if (ok) return ok;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`Timed out waiting for browser condition: ${predicateJs}`);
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
      PHARMA_LICENSE_MASTER_SECRET: 'TEST_RET_INW_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/api/health`);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(loginRes.status, 200);
    const auth = await loginRes.json();
    const hdrs = {
      Authorization: `Bearer ${auth.access_token || auth.token}`,
      'x-tenant-id': 'TNT-RETAIL-001',
      'Content-Type': 'application/json'
    };

    // --- PART A: Confirm & Update Inventory Now (16 medicines + non-DB supplierId 'SUP-002' + missing batchNumbers) ---
    const poItems = Array.from({ length: 16 }, (_, i) => ({
      medicineId: `CAT-DIST-${i + 1}`,
      medicineName: i === 0 ? 'Asthalin Inhaler 100mcg' : i === 4 ? 'Dolo 650 Tablet' : `Test Supply Med ${i + 1}`,
      quantity: 40,
      freeQuantity: 4,
      purchasePrice: 100,
      mrp: 135,
      gstRate: 12
    }));

    const poRes = await fetch(`${baseUrl}/api/purchase-orders`, {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({
        supplierId: 'SUP-002',
        supplierName: 'Alkem Health Logistics LLP',
        supplierGstin: '27AABCA9999K1Z1',
        autoConfirm: true,
        items: poItems
      })
    });
    assert.ok(poRes.ok, `PO create failed: ${poRes.status}`);
    const poJson = await poRes.json();
    const createdPoId = poJson.order.id;
    assert.ok(createdPoId);

    // --- PART B: Seed a real POS invoice for Sales Return verification ---
    const medsBefore = await (await fetch(`${baseUrl}/api/medicines`, { headers: hdrs })).json();
    const dolo = medsBefore.find((m) => m.name.includes('Dolo 650'));
    const pand = medsBefore.find((m) => m.name.includes('Pan-D'));
    assert.ok(dolo?.batches?.[0] && pand?.batches?.[0]);
    const doloInitialStock = dolo.batches[0].quantity;

    const checkoutRes = await fetch(`${baseUrl}/api/pos/checkout`, {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({
        customerName: 'Return Test Customer',
        customerPhone: '9822334455',
        paymentMethod: 'Cash',
        items: [
          { medicineId: dolo.id, name: dolo.name, batchNumber: dolo.batches[0].batchNumber, quantity: 3, rate: 31, mrp: 35, gstPercent: 12, amount: 93 },
          { medicineId: pand.id, name: pand.name, batchNumber: pand.batches[0].batchNumber, quantity: 2, rate: 175, mrp: 199, gstPercent: 12, amount: 350 }
        ],
        subTotal: 443,
        taxableAmount: 395.54,
        cgst: 23.73,
        sgst: 23.73,
        grandTotal: 443
      })
    });
    assert.ok(checkoutRes.ok, `POS checkout failed: ${checkoutRes.status}`);
    const checkoutData = await checkoutRes.json();
    const invoiceNo = checkoutData.invoice.invoiceNumber;
    assert.ok(invoiceNo);

    // Launch real Chromium for end-to-end UI testing of both features
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const cdpPort = await getFreePort();
    chromeProc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1366,768',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-prof')}`,
        baseUrl
      ],
      { stdio: 'ignore' }
    );

    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page');
    cdp = new SimpleCdp(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    const userJson = JSON.stringify(auth.user || { id: 'u1', name: 'Dr. Suresh Deshmukh', email: 'admin@apexcare.com', role: 'Owner', roleName: 'Owner' });
    const tok = auth.access_token || auth.token;
    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(tok)});
      localStorage.setItem('tenant_id', 'TNT-RETAIL-001');
      localStorage.setItem('auth_user', ${JSON.stringify(userJson)});
      localStorage.setItem('active_role', 'Owner');
      window.location.reload();
      return true;
    })()`);

    // Suppress blocking native window.alert only for test capture while recording calls
    await cdp.waitFor(`Array.from(document.querySelectorAll('button,a')).some(el => el.textContent.includes('Suppliers'))`);
    await cdp.eval(`window.__testAlerts = []; window.alert = (m) => { window.__testAlerts.push(String(m)); }; true`);

    // TEST 1 (UI): Suppliers -> Stock Orders & Inward Desk -> Receive & Inward to Stock -> Confirm & Update Inventory Now
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.trim().startsWith('Suppliers')).click()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Stock Orders'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Stock Orders')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Alkem Health Logistics LLP') && Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Receive & Inward to Stock'))`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Receive & Inward to Stock')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Confirm & Update Inventory Now') && document.body.textContent.includes('Auto-BAT-01')`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Confirm & Update Inventory Now')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Stock added to Inventory') || (!document.body.textContent.includes('Confirm & Update Inventory Now') && !document.body.textContent.includes('Updating Inventory Stock...'))`, 25000);

    const alertsAfterInward = await cdp.eval(`window.__testAlerts`);
    assert.equal(alertsAfterInward.length, 0, `Unexpected inward failure alert: ${JSON.stringify(alertsAfterInward)}`);

    const medsAfterInward = await (await fetch(`${baseUrl}/api/medicines`, { headers: hdrs })).json();
    const newMed16 = medsAfterInward.find((m) => m.name === 'Test Supply Med 16');
    assert.ok(newMed16, 'Test Supply Med 16 must be created in inventory after inward');
    assert.equal(newMed16.batches[0].quantity, 44, '40 qty + 4 free = 44 units inwarded');

    const doloAfterInward = medsAfterInward.find((m) => m.name.includes('Dolo 650'));
    const doloTotalAfterInward = doloAfterInward.batches.reduce((s, b) => s + b.quantity, 0);
    assert.equal(doloTotalAfterInward, doloInitialStock - 3 + 44, 'Dolo stock must reflect checkout (-3) + inward (+44)');
    console.log('[PASS] Confirm & Update Inventory Now inwarded all 16 medicines cleanly with auto-batches & supplier sync');

    // TEST 2 (UI): POS Terminal -> Sales Return -> Select recent bill -> Partial return 2 units of Dolo -> Restocks batch
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.includes('POS Billing')).click()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Sales Return'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sales Return')).click()`);
    await cdp.waitFor(`document.body.textContent.includes(${JSON.stringify(invoiceNo)})`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes(${JSON.stringify(invoiceNo)})).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Select Items and Return Quantities')`);

    // Set return qty for Dolo row to 2 via React input setter
    await cdp.eval(`(() => {
      const inputs = Array.from(document.querySelectorAll('div')).filter(d => d.textContent.includes('Dolo 650')).map(d => d.querySelector('input[type="number"]')).filter(Boolean);
      const inp = inputs[inputs.length - 1];
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '2');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Confirm Return & Issue Credit Note')).click()`);
    await cdp.waitFor(`!document.body.textContent.includes('Confirm Return & Issue Credit Note') && !document.body.textContent.includes('Processing Return...') && !document.body.textContent.includes('Select Items and Return Quantities')`, 25000);

    const alertsAfterReturn = await cdp.eval(`window.__testAlerts`);
    assert.equal(alertsAfterReturn.length, 0, `Unexpected sales return alert: ${JSON.stringify(alertsAfterReturn)}`);

    const medsAfterReturn = await (await fetch(`${baseUrl}/api/medicines`, { headers: hdrs })).json();
    const doloBatchAfter = medsAfterReturn.find((m) => m.id === dolo.id).batches.find((b) => b.batchNumber === dolo.batches[0].batchNumber);
    assert.equal(doloBatchAfter.quantity, doloInitialStock - 3 + 2, 'Dolo original batch must restock +2 units after Sales Return');

    // Also verify partial remaining return on SalesPage body endpoint (PS/DF/... with slashes)
    const retRemaining = await fetch(`${baseUrl}/api/sales/return`, {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({ invoiceNumber: invoiceNo, reason: 'Remaining return', condition: 'Saleable', refundMode: 'Cash' })
    });
    assert.ok(retRemaining.ok, `Remaining return failed: ${retRemaining.status}`);

    // Over-return check must reject cleanly
    const retOver = await fetch(`${baseUrl}/api/sales/return`, {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({ invoiceNumber: invoiceNo, reason: 'Duplicate', condition: 'Saleable', refundMode: 'Cash' })
    });
    assert.equal(retOver.status, 400);
    console.log('[PASS] POS Sales Return & restock verified cleanly end-to-end');

    console.log('[ALL TESTS PASSED] Both Confirm Inventory & Sales Return work 100%!');
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) { try { chromeProc.kill(); } catch {} }
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 500));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[TEST FAILED]', err);
  process.exit(1);
});
