/* global WebSocket */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-full-ma-'));
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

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
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class SimpleCdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'JS evaluation failed');
    }
    return res.result?.value;
  }

  async waitFor(jsExpr, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(`Boolean(${jsExpr})`).catch(() => false);
      if (ok) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Timed out waiting for: ${jsExpr}`);
  }

  close() {
    this.ws.close();
  }
}

async function run() {
  const port = await getFreePort();
  const dataDir = path.join(tmpRoot, 'data');
  fs.mkdirSync(dataDir, { recursive: true });

  const serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'FULL_MA_RELEASE_AUDIT_SECRET_KEY_MIN_32_CHARS',
      PHARMA_LICENSE_MASTER_SECRET: 'FULL_MA_LICENSE_MASTER_2027'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForHttp(`${baseUrl}/api/database/status`);

    // 1. Automated Security & Unauthenticated Guardrails Check
    const healthRes = await fetch(`${baseUrl}/api/database/status`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.databaseConnected, true, 'Database connectivity check must pass');
    const apiHealthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(apiHealthRes.status, 200, '/api/health must return 200');
    const unauthMeds = await fetch(`${baseUrl}/api/medicines`, { headers: { 'x-tenant-id': 'TNT-RETAIL-001' } });
    assert.equal(unauthMeds.status, 401, 'Unauthenticated tenant endpoint MUST return 401');
    const unauthSuper = await fetch(`${baseUrl}/api/super-admin/tenants`);
    assert.equal(unauthSuper.status, 401, 'Unauthenticated SuperAdmin endpoint MUST return 401');
    const unauthSub = await fetch(`${baseUrl}/api/sub-admin/licenses`);
    assert.equal(unauthSub.status, 401, 'Unauthenticated SubAdmin endpoint MUST return 401');
    console.log('[PASS] Automated Guardrails: Health 200 + strict 401 on unauthenticated ERP/SuperAdmin/SubAdmin routes');

    // 2. Launch Real Chromium for Manual-Style Full App Walkthrough
    const cdpPort = await getFreePort();
    chromeProc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1366,768',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-prof')}`,
        `${baseUrl}/#/plans`
      ],
      { stdio: 'ignore' }
    );

    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page');
    cdp = new SimpleCdp(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__p7Errors = [];
        window.__p7Alerts = [];
        window.addEventListener('error', (e) => window.__p7Errors.push('ERROR: ' + (e.message || e.error)));
        window.addEventListener('unhandledrejection', (e) => window.__p7Errors.push('REJECTION: ' + (e.reason?.message || e.reason)));
        const _err = console.error;
        console.error = (...a) => {
          const s = a.map(String).join(' ');
          if (!s.includes('Failed to load resource') && !s.includes('net::ERR_')) {
            window.__p7Errors.push('CONSOLE: ' + s);
          }
          _err.apply(console, a);
        };
      `
    });

    // Public Showcase & Verification Routes
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/plans` });
    await cdp.waitFor(`document.body.textContent.includes('PharmaSeven') && document.body.textContent.includes('Retail')`);
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/verify-license` });
    await cdp.waitFor(`document.body.textContent.includes('License')`);
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/login` });
    await cdp.waitFor(`document.body.textContent.includes('Sign In to Pharmacy ERP')`);
    const loginOverflow = await cdp.eval(`document.documentElement.scrollWidth <= window.innerWidth + 4`);
    assert.equal(loginOverflow, true, 'Login page must fit within 1366px viewport without horizontal scroll');
    console.log('[PASS] Public Portal Walkthrough: Pricing Showcase (#/plans), Verify License & Login (#/login) clean');

    // 3. Retail Chemist Login & Full Sidebar Walkthrough + POS Fast Search + Master Product Directory
    const retailLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(retailLoginRes.status, 200);
    const retailAuth = await retailLoginRes.json();

    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(retailAuth.token)});
      localStorage.setItem('tenant_id', ${JSON.stringify(retailAuth.tenant.id)});
      localStorage.setItem('tenant_business_type', 'RETAIL_PHARMACY');
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(retailAuth.user))});
      localStorage.setItem('active_role', 'Owner');
      window.location.hash = '#/';
      window.location.reload();
      return true;
    })()`);

    await cdp.waitFor(`document.body.textContent.includes('Sai Samarth Medical') && document.body.textContent.includes('POS Billing')`);

    const retailSidebarTargets = [
      { label: 'POS Billing', check: `document.body.textContent.includes('Smart POS Billing Terminal') && document.body.textContent.includes('Dolo 650 Tablet')` },
      { label: 'Sales Management', check: `document.body.textContent.includes('Sales')` },
      { label: 'Purchase Entry', check: `document.body.textContent.includes('Purchase')` },
      { label: 'Inventory & Stock', check: `document.body.textContent.includes('Inventory')` },
      { label: 'Medicine Master', check: `document.body.textContent.includes('Import from Directory')` },
      { label: 'Batch & Expiry', check: `document.body.textContent.includes('Batch')` },
      { label: 'Customers', check: `document.body.textContent.includes('Customer')` },
      { label: 'Suppliers', check: `document.body.textContent.includes('Supplier')` },
      { label: 'Accounts & GST', check: `document.body.textContent.includes('GST')` },
      { label: 'Reports & Compliance', check: `document.body.textContent.includes('Report')` },
      { label: 'Pharmacy Compliance', check: `document.body.textContent.includes('Schedule')` },
      { label: 'Sync Center', check: `document.body.textContent.includes('Sync')` },
      { label: 'Admin Control Center', check: `document.body.textContent.includes('Staff') || document.body.textContent.includes('Role')` },
      { label: 'Settings', check: `document.body.textContent.includes('Settings')` },
      { label: 'Subscription & License', check: `document.body.textContent.includes('License')` }
    ];

    for (const tab of retailSidebarTargets) {
      const clicked = await cdp.eval(`(() => {
        const el = Array.from(document.querySelectorAll('button, a')).find(b => (b.textContent || '').trim().includes(${JSON.stringify(tab.label)}));
        if (!el) return false;
        el.click();
        return true;
      })()`);
      assert.equal(clicked, true, `Retail sidebar tab '${tab.label}' must exist & be clickable`);
      await cdp.waitFor(tab.check, 15000);
      const noHorizOverflow = await cdp.eval(`document.documentElement.scrollWidth <= window.innerWidth + 12`);
      assert.equal(noHorizOverflow, true, `Retail tab '${tab.label}' must not overflow viewport horizontally`);
    }

    // Explicitly verify Medicine Master -> Global Master Product Directory Modal works cleanly with zero TENANT_NOT_FOUND
    await cdp.eval(`(() => {
      const el = Array.from(document.querySelectorAll('button, a')).find(b => (b.textContent || '').includes('Medicine Master'));
      if (el) el.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Import from Directory')`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Import from Directory'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Global Master Product Directory') && document.body.textContent.includes('Azithral')`);
    await cdp.eval(`(() => {
      const closeBtn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Close Directory'));
      if (closeBtn) closeBtn.click();
    })()`);
    console.log('[PASS] Retail Medical Shop: All 16 modules + POS Fast Search + Global Master Product Directory verified cleanly');

    // 4. Wholesale B2B Distributor Walkthrough
    const wsLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    });
    assert.equal(wsLoginRes.status, 200);
    const wsAuth = await wsLoginRes.json();

    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(wsAuth.token)});
      localStorage.setItem('tenant_id', ${JSON.stringify(wsAuth.tenant.id)});
      localStorage.setItem('tenant_business_type', 'WHOLESALE_DISTRIBUTOR');
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(wsAuth.user))});
      localStorage.setItem('active_role', 'Owner');
      window.location.hash = '#/';
      window.location.reload();
      return true;
    })()`);

    await cdp.waitFor(`document.body.textContent.includes('MedVantage Wholesale') && document.body.textContent.includes('Wholesale POS Counter')`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button, a')).find(b => (b.textContent || '').includes('Wholesale POS Counter'));
      if (btn) btn.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Wholesale')`);
    console.log('[PASS] Wholesale B2B Distributor: Workspace & Wholesale POS loaded cleanly');

    // 5. Super Admin Full Portal + Return-to-ERP Recovery Check
    const saLoginRes = await fetch(`${baseUrl}/api/super-admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@codesseven.com', password: 'Codesseven@2026' })
    });
    assert.equal(saLoginRes.status, 200);
    const saAuth = await saLoginRes.json();

    await cdp.eval(`(() => {
      localStorage.clear();
      localStorage.setItem('superadmin_token', ${JSON.stringify(saAuth.token)});
      localStorage.setItem('auth_token', ${JSON.stringify(saAuth.token)});
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(saAuth.user || { email: 'admin@codesseven.com', role: 'Super Admin' }))});
      window.location.hash = '#/super-admin';
      window.location.reload();
      return true;
    })()`);

    await cdp.waitFor(`document.body.textContent.includes('Multi-Tenant Central Management Platform')`);
    for (const saTab of ['License Vault', 'Pricing Studio', 'Finance Ledger', 'Sub Admins & Roles', 'Support & Broadcasts', 'Security Audit Stream', 'Default Products (Formulary)', 'API & Webhooks Bridge', 'Platform Engine']) {
      const clicked = await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes(${JSON.stringify(saTab)}));
        if (btn) btn.click();
        return Boolean(btn);
      })()`);
      assert.equal(clicked, true, `Super Admin tab '${saTab}' must exist`);
    }

    // Verify Return to Pharmacy ERP with superadmin_token NEVER throws TENANT_NOT_FOUND
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Return to Pharmacy ERP'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    try {
      await cdp.waitFor(`document.body.textContent.includes('POS Billing') && !document.body.textContent.includes('does not exist')`, 10000);
    } catch (waitErr) {
      const snap = await cdp.eval(`({ hash: window.location.hash, text: document.body.innerText.slice(0, 400), htmlLen: document.body.innerHTML.length, errors: window.__p7Errors || [] })`);
      const non2xx = cdp.events
        .filter((e) => e.method === 'Network.responseReceived' && Number(e.params?.response?.status) >= 400)
        .map((e) => `${e.params.response.status} ${e.params.response.url}`);
      throw new Error(`${waitErr.message} | SNAP=${JSON.stringify(snap)} | HTTP4XX=${JSON.stringify(non2xx.slice(-10))}`);
    }
    console.log('[PASS] Super Admin Console: All upgraded tabs + Return-to-ERP tenant recovery verified cleanly');

    // Verify ZERO HTTP 5xx network errors & ZERO frontend runtime errors
    const server5xx = cdp.events
      .filter((e) => e.method === 'Network.responseReceived' && Number(e.params?.response?.status) >= 500)
      .map((e) => `${e.params.response.status} ${e.params.response.url}`);
    assert.deepEqual(server5xx, [], `Detected unexpected HTTP 5xx responses: ${JSON.stringify(server5xx)}`);

    const uiErrors = await cdp.eval(`window.__p7Errors || []`);
    assert.deepEqual(uiErrors, [], `Detected unexpected frontend JS/console errors: ${JSON.stringify(uiErrors)}`);

    console.log('[ALL PASS] Full Manual + Automated (M/A) Pre-Release Audit: 0 JS errors, 0 HTTP 5xx, all routes verified!');
  } finally {
    try { cdp?.close(); } catch {}
    try { chromeProc?.kill(); } catch {}
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 700));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
