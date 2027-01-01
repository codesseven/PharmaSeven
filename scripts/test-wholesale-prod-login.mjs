/* global WebSocket */
// PHARMA SEVEN - Production-Mode Wholesale B2B Sign-In & Auto-Provisioning E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-ws-prod-login-'));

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
  const dataDir = path.join(tmpRoot, 'server-data');
  fs.mkdirSync(dataDir, { recursive: true });

  // 1. Seed initial DB in dev mode, then remove TNT-WHOLESALE-002 to replicate legacy remote DB state
  const port1 = await getFreePort();
  let serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port1),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'PROD_TEST_JWT_SECRET_WITH_AT_LEAST_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    await waitForHttp(`http://127.0.0.1:${port1}/api/health`);
  } finally {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 600));
  }

  // Delete TNT-WHOLESALE-002 directly from SQLite using backend's own path resolver so DB only has Retail
  const { resolveSqliteDbPath } = require(path.resolve('backend/dist/src/prisma/sqlite-bootstrap.js'));
  const dbPath = resolveSqliteDbPath(dataDir);
  const { PrismaClient } = require(path.resolve('backend/node_modules/@prisma/sqlite-client'));
  const sqliteClient = new PrismaClient({ datasources: { db: { url: `file:${dbPath}` } } });
  await sqliteClient.tenant.deleteMany({
    where: { tenantCode: { in: ['TNT-WHOLESALE-002', 'TNT-RETAIL-001'] } }
  });
  const remaining = await sqliteClient.tenant.count({
    where: { tenantCode: { in: ['TNT-WHOLESALE-002', 'TNT-RETAIL-001'] } }
  });
  assert.equal(remaining, 0, 'Precondition failed: demo tenants must not exist before production login test');
  await sqliteClient.$disconnect();

  // 2. Restart server in NODE_ENV=production (matching Render config: JWT_SECRET set, no PHARMASEVEN_LICENSE_MASTER_SECRET)
  const port = await getFreePort();
  const prodEnv = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    DB_TYPE: 'sqlite',
    PHARMA_DATA_DIR: dataDir,
    PHARMA_DESKTOP_MODE: '1',
    JWT_SECRET: 'PROD_TEST_JWT_SECRET_WITH_AT_LEAST_32_CHARS_2026'
  };
  delete prodEnv.PHARMASEVEN_LICENSE_MASTER_SECRET;

  serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: prodEnv,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/api/health`);

    // Wrong password MUST still fail with 401
    const badRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'wholesale@pharmaseven.com', password: 'WrongPassword!' })
    });
    assert.equal(badRes.status, 401, 'Wrong password must return 401 even for Wholesale demo account');

    const badRetailRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'WrongPassword!' })
    });
    assert.equal(badRetailRes.status, 401, 'Wrong password must return 401 even for Retail demo account');

    // Retail store missing on fresh prod DB auto-provisions seamlessly on email or 10-digit mobile login
    const goodRetailEmail = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(goodRetailEmail.status, 200, 'Production-mode Retail email login must auto-provision cleanly');
    const retailEmailJson = await goodRetailEmail.json();
    assert.equal(retailEmailJson.user.role, 'Owner');

    const goodRetailMobile = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '9820111222', password: 'Pharma@2026' })
    });
    assert.equal(goodRetailMobile.status, 200, 'Production-mode Retail mobile login must work cleanly');
    console.log('[PASS] Production-mode Retail Medical (email & mobile) auto-provisioned & wrong passwords strictly rejected (401)');

    // 3. Open Login UI in headless Chrome -> click Wholesale B2B quick button -> Sign In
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
        `${baseUrl}/#/login`
      ],
      { stdio: 'ignore' }
    );

    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page');
    cdp = new SimpleCdp(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    cdp.ws.addEventListener('message', (evt) => {
      try {
        const m = JSON.parse(String(evt.data));
        if (m.method === 'Runtime.exceptionThrown') {
          console.error('[PAGE-EXC]', JSON.stringify(m.params?.exceptionDetails));
        }
      } catch {}
    });

    await cdp.send('Page.navigate', { url: `${baseUrl}/` });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);
    try {
      await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 15000);
    } catch {
      const snap = await cdp.eval(`({ url: window.location.href, htmlLen: document.documentElement.innerHTML.length, txt: (document.body?.textContent || '').slice(0, 400) })`);
      throw new Error(`Login screen did not render as expected: ${JSON.stringify(snap)}`);
    }
    const loginLayout = await cdp.eval(`(() => {
      const txt = document.body?.textContent || '';
      return {
        hasQuickDemo: txt.includes('Quick Demo Logins') || txt.includes('QUICK DEMO LOGINS') || txt.includes('1-Click Auto Fill'),
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight
      };
    })()`);
    assert.equal(loginLayout.hasQuickDemo, false, 'Quick Demo Logins block must be completely removed from Login UI');
    assert.equal(loginLayout.scrollHeight <= loginLayout.innerHeight, true, `Login page must fit fixed full viewport with zero vertical scroll (${JSON.stringify(loginLayout)})`);

    await cdp.eval(`(() => {
      const setNativeValue = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const idInput = document.querySelector('input[type="text"]');
      const pwdInput = document.querySelector('input[type="password"]');
      setNativeValue(idInput, 'wholesale@pharmaseven.com');
      setNativeValue(pwdInput, 'Pharma@2026');
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    await cdp.eval(`(() => {
      const submitBtn = Array.from(document.querySelectorAll('button[type="submit"]')).find(b => (b.textContent || '').includes('Sign In'));
      submitBtn.click();
      return true;
    })()`);

    await cdp.waitFor(`(document.body?.textContent || '').includes('Wholesale B2B Distribution')`, 15000);
    const dashboardCheck = await cdp.eval(`(() => {
      const txt = document.body.textContent || '';
      return {
        hasWholesaleOverview: txt.includes('Wholesale B2B Distribution'),
        hasReadOnlyBanner: txt.includes('Subscription Expired') || txt.includes('No Active License'),
        hasRemoteSeedError: txt.includes('not seeded on this remote server')
      };
    })()`);
    assert.equal(dashboardCheck.hasWholesaleOverview, true);
    assert.equal(dashboardCheck.hasReadOnlyBanner, false, `Unexpected license lock banner: ${JSON.stringify(dashboardCheck)}`);
    assert.equal(dashboardCheck.hasRemoteSeedError, false);
    console.log('[PASS] Production-mode Wholesale B2B login auto-provisioned tenant + active license + unlocked dashboard seamlessly');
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
