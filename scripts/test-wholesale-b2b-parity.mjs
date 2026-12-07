/* global WebSocket */
// PHARMA SEVEN - Headless Browser Wholesale B2B Dashboard & Full Retailer Parity E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-wholesale-parity-'));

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
      PHARMA_LICENSE_MASTER_SECRET: 'TEST_WHOLESALE_PARITY_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/api/health`);

    // Login as Wholesale B2B Distributor user
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    });
    assert.equal(loginRes.status, 200);
    const auth = await loginRes.json();
    const tok = auth.access_token || auth.token;
    const tenantId = auth.tenant?.tenantCode || auth.user?.tenantId || 'TNT-WHOLESALE-002';

    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page');
    cdp = new SimpleCdp(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    const userJson = JSON.stringify(auth.user || { id: 'w1', name: 'Ramanathan Krishnan', email: 'wholesale@pharmaseven.com', role: 'Owner', roleName: 'Owner' });
    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(tok)});
      localStorage.setItem('tenant_id', ${JSON.stringify(tenantId)});
      localStorage.setItem('tenant_business_type', 'WHOLESALE_DISTRIBUTOR');
      localStorage.setItem('auth_user', ${JSON.stringify(userJson)});
      localStorage.setItem('active_role', 'Owner');
      window.location.reload();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 900));
    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    await cdp.eval(`(() => {
      window.__p7Errors = [];
      window.addEventListener('error', (e) => window.__p7Errors.push(e.message || 'err'));
      window.addEventListener('unhandledrejection', (e) => window.__p7Errors.push(String(e.reason || 'rej')));
      return true;
    })()`);

    // 1. Verify Wholesale Overview + Live Clock + Quick Suite Parity + Sidebar Modules
    await cdp.waitFor(`document.body.textContent.includes('Wholesale B2B Distribution') && document.body.textContent.includes('Quick Suite Access')`);
    const navCheck = await cdp.eval(`(() => {
      const sideText = document.querySelector('aside')?.textContent || '';
      const requiredLabels = [
        'Wholesale Overview',
        'Wholesale POS Counter',
        'B2B Wholesale Orders',
        'Sales & Returns',
        'Manufacturing Inwards',
        'Warehouse Stock',
        'Medicine Master',
        'Batch & Expiry',
        'Retail Chemist Network',
        'Wholesale Catalog & PTR',
        'Suppliers & Depots',
        'Depots & Multi-Warehouse',
        'Accounts & B2B GST',
        'Reports & Compliance',
        'Pharmacy Compliance',
        'Sync Center',
        'Admin Control Center',
        'Distributor Profile',
        'Subscription & License'
      ];
      return {
        missing: requiredLabels.filter(l => !sideText.includes(l)),
        hasLiveClock: document.body.textContent.includes('LIVE'),
        hasPrintStickers: document.body.textContent.includes('Print Stickers')
      };
    })()`);
    assert.deepEqual(navCheck.missing, [], `Missing sidebar modules in Wholesale mode: ${JSON.stringify(navCheck.missing)}`);
    assert.equal(navCheck.hasLiveClock, true, 'Wholesale Overview missing LIVE clock badge');
    assert.equal(navCheck.hasPrintStickers, true, 'Wholesale Overview missing Print Stickers button');
    console.log('[PASS] Wholesale Sidebar has all 19 Retailer + B2B modules and Overview has Live Clock + Quick Suite Access');

    // 2. Open Wholesale POS Counter -> verify clean empty cart, Live Clock, Camera Scan, Print Stickers, Sales Return
    await cdp.eval(`Array.from(document.querySelectorAll('aside button')).find(b => b.textContent.includes('Wholesale POS Counter')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Wholesale Bill Summary') && document.body.textContent.includes('Your wholesale bill is empty')`);
    const wsPosCheck = await cdp.eval(`(() => {
      const txt = document.body.textContent || '';
      return {
        hasCamera: txt.includes('Camera Scan'),
        hasStickers: txt.includes('Print Stickers'),
        hasReturn: txt.includes('Sales Return'),
        hasLiveClock: txt.includes('LIVE')
      };
    })()`);
    assert.equal(wsPosCheck.hasCamera, true, 'Wholesale POS missing Camera Scan');
    assert.equal(wsPosCheck.hasStickers, true, 'Wholesale POS missing Print Stickers');
    assert.equal(wsPosCheck.hasReturn, true, 'Wholesale POS missing Sales Return');
    assert.equal(wsPosCheck.hasLiveClock, true, 'Wholesale POS missing LIVE clock');

    // Add 2 items from Fast-Picks shelf -> open Print Stickers -> verify 2 items in Print Studio even across 1s ticks!
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('+ Quick Add')).length >= 2`);
    await cdp.eval(`(() => {
      const addBtns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('+ Quick Add'));
      if (addBtns[0]) addBtns[0].click();
      if (addBtns[1]) addBtns[1].click();
      return addBtns.length;
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('2 Lines')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Print Stickers')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Queue & Multi-Add (2)')`);
    await new Promise((r) => setTimeout(r, 1500));
    const retained = await cdp.eval(`document.body.textContent.includes('Queue & Multi-Add (2)')`);
    assert.equal(retained, true, 'Wholesale POS Print Studio lost queue across 1s ticks');
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close').click()`);
    console.log('[PASS] Wholesale POS Counter parity: empty start, Live Clock, Camera Scan, Print Stickers (2 items retained)');

    // 3. Test Wholesale Catalog & PTR multi-select stickers
    await cdp.eval(`Array.from(document.querySelectorAll('aside button')).find(b => b.textContent.includes('Wholesale Catalog & PTR')).click()`);
    await cdp.waitFor(`document.querySelectorAll('tbody input[type="checkbox"]').length >= 2`);
    await cdp.eval(`Array.from(document.querySelectorAll('tbody input[type="checkbox"]')).slice(0, 2).forEach(cb => cb.click())`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Print Stickers (2)'))`);
    console.log('[PASS] Wholesale Catalog & PTR supports multi-row checkbox sticker selection');

    // 4. Verify Retailer Core Modules load cleanly for Wholesale user
    const moduleChecks = [
      { nav: 'Sales & Returns', expectText: 'Sales Register & Invoices' },
      { nav: 'Medicine Master', expectText: 'Medicine Master Catalog' },
      { nav: 'Batch & Expiry', expectText: 'Batch & Expiry Management' },
      { nav: 'Pharmacy Compliance', expectText: 'Compliance' },
      { nav: 'Admin Control Center', expectText: 'Admin' }
    ];
    for (const m of moduleChecks) {
      await cdp.eval(`Array.from(document.querySelectorAll('aside button')).find(b => b.textContent.includes(${JSON.stringify(m.nav)})).click()`);
      try {
        await cdp.waitFor(`(document.querySelector('main')?.textContent || '').includes(${JSON.stringify(m.expectText)})`, 10000);
      } catch {
        const diag = await cdp.eval(`({ main: (document.querySelector('main')?.textContent || '').slice(0, 300), errors: window.__p7Errors })`);
        throw new Error(`Module check failed for "${m.nav}" expecting "${m.expectText}": ${JSON.stringify(diag)}`);
      }
    }
    console.log('[PASS] Sales & Returns, Medicine Master, Batch & Expiry, Compliance, and Admin Control load cleanly in Wholesale mode');

    const errors = await cdp.eval(`window.__p7Errors`);
    assert.equal(errors.length, 0, `Unexpected browser errors: ${JSON.stringify(errors)}`);
    console.log('[PASS] Zero uncaught console/page errors across entire Wholesale B2B suite');
  } finally {
    cdp?.close();
    try { chromeProc?.kill(); } catch {}
    try { serverProc.kill(); } catch {}
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
