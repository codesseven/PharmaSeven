/* global WebSocket */
// PHARMA SEVEN - Trusted Live Network Time Verification (Wrong PC Clock Resistance)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EmergencyOfflineVault } = require('../electron/emergency-offline.cjs');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-clock-test-'));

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
      try {
        const ok = await this.eval(predicateJs);
        if (ok) return ok;
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Timed out waiting for browser condition: ${predicateJs}`);
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

async function testElectronVaultWrongPcClock() {
  const realNow = Date.now();
  const realYear = new Date(realNow).getFullYear();
  const vault = new EmergencyOfflineVault();
  vault.init(path.join(tmpRoot, 'vault'), null);
  vault.saveCatalogSnapshot(
    'TNT-RETAIL-001',
    { medicines: [{ id: 'M1', name: 'Dolo 650', batches: [{ id: 'B1', batchNumber: 'DL-1', quantity: 50 }] }] },
    new Date(realNow).toISOString()
  );
  const valid2027 = new Date(realNow + 180 * 86400000).toISOString();
  vault.saveSubscriptionEntitlement('TNT-RETAIL-001', {
    hasLicense: true,
    licenseStatus: 'ACTIVE',
    validUntil: valid2027,
    license: { status: 'ACTIVE', expiryDate: valid2027 }
  });
  vault.setTrustedNetworkAnchor(realNow, 'CLOUD_SYNC');

  // Corrupt Node's wall clock to Year 2031 (wrong future BIOS clock!) -> vault must NOT falsely expire 2027 license or bill 2031!
  const origDateNow = Date.now;
  Date.now = () => Date.UTC(2031, 4, 15, 10, 0, 0);
  try {
    const subEval = vault.evaluateSubscriptionValidity('TNT-RETAIL-001');
    assert.equal(subEval.valid, true, 'Trusted network anchor must prevent false expiry from wrong 2031 PC clock');
    const bill = vault.commitOfflineBill('TNT-RETAIL-001', {
      items: [{ medicineId: 'M1', batchId: 'B1', qty: 1 }]
    });
    assert.ok(bill.invoice.offlineCommittedAt.startsWith(String(realYear)), `Expected true year ${realYear}, got ${bill.invoice.offlineCommittedAt}`);
  } finally {
    Date.now = origDateNow;
    vault.close();
  }
  console.log('[PASS] Electron Offline Vault keeps true trusted date/time even when PC clock jumps to 2031');
}

async function run() {
  await testElectronVaultWrongPcClock();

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
      PHARMA_LICENSE_MASTER_SECRET: 'TEST_TIME_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/api/health`);

    // 1. Verify /api/time/now endpoint + global response headers
    const timeRes = await fetch(`${baseUrl}/api/time/now`);
    assert.equal(timeRes.status, 200);
    assert.ok(Number(timeRes.headers.get('x-trusted-server-epoch')) > 1700000000000);
    const timeJson = await timeRes.json();
    assert.ok(Number(timeJson.serverEpochMs) > 1700000000000);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(loginRes.status, 200);
    const auth = await loginRes.json();

    // 2. Launch Chrome and inject broken PC Date clock (Year 2018) BEFORE page scripts execute!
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

    // Inject broken 2018 system Date clock on every new document load in this browser context
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const RealDate = window.Date;
        const FAKE_2018_MS = new RealDate('2018-01-15T04:00:00Z').getTime();
        const tPerf0 = performance.now();
        function FakeDate(...args) {
          if (args.length === 0) return new RealDate(FAKE_2018_MS + (performance.now() - tPerf0));
          return new RealDate(...args);
        }
        FakeDate.prototype = RealDate.prototype;
        FakeDate.UTC = RealDate.UTC.bind(RealDate);
        FakeDate.parse = RealDate.parse.bind(RealDate);
        FakeDate.now = () => Math.round(FAKE_2018_MS + (performance.now() - tPerf0));
        window.Date = FakeDate;
      })();`
    });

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

    await cdp.waitFor(`Array.from(document.querySelectorAll('button,a')).some(el => el.textContent.trim().startsWith('POS Billing'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.trim().startsWith('POS Billing')).click()`);

    const expectedTrueYear = String(new Date(timeJson.serverEpochMs).getFullYear());
    await cdp.waitFor(`document.body.textContent.includes('Smart POS Billing Terminal') && document.body.textContent.includes(${JSON.stringify(expectedTrueYear)})`, 15000);

    const browserCheck = await cdp.eval(`(() => {
      const pcBrokenYear = new Date().getFullYear();
      const bodyHas2018Clock = document.body.textContent.includes('Jan 2018') || document.body.textContent.includes('2018 •');
      return {
        pcBrokenYear,
        bodyHas2018Clock,
        hasTrueYear: document.body.textContent.includes(${JSON.stringify(expectedTrueYear)})
      };
    })()`);
    assert.equal(browserCheck.pcBrokenYear, 2018, 'Simulated PC clock must be 2018');
    assert.equal(browserCheck.bodyHas2018Clock, false, 'POS live clock must NOT show broken 2018 PC date');
    assert.equal(browserCheck.hasTrueYear, true, `POS live clock must display true synced year ${expectedTrueYear}`);

    console.log(`[PASS] Browser POS Live Clock shows true ${expectedTrueYear} time even when PC clock is stuck at Year 2018`);
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) { try { chromeProc.kill(); } catch {} }
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 500));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[TRUSTED CLOCK TEST FAILED]', err);
  process.exit(1);
});
