/* global WebSocket */
// PHARMA SEVEN - Complete Multi-Role & RBAC Enforcement E2E Verification
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-roles-e2e-'));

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
    } catch {
      // retry until server listens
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
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function stopServer(proc) {
  if (!proc) return;
  await new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    proc.once('exit', done);
    try { proc.kill(); } catch { done(); }
    setTimeout(done, 1500);
  });
}

async function run() {
  const dataDir = path.join(tmpRoot, 'server-data');
  fs.mkdirSync(dataDir, { recursive: true });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'ROLES_RBAC_VERIFICATION_SECRET_MIN_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    await waitForHttp(`${baseUrl}/api/health`);

    // 1. Store Owner login & canonical role check
    const ownerLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(ownerLoginRes.status, 200, 'Retail Owner login must succeed');
    const ownerData = await ownerLoginRes.json();
    assert.equal(ownerData.user.role, 'Owner');
    const ownerHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerData.token}`
    };

    const staffBeforeRes = await fetch(`${baseUrl}/api/tenant/staff`, { headers: ownerHeaders });
    assert.equal(staffBeforeRes.status, 200);
    const staffBefore = await staffBeforeRes.json();
    const ownerRow = staffBefore.find((u) => u.email.toLowerCase() === 'admin@apexcare.com');
    assert.ok(ownerRow, 'Owner user must appear in tenant staff list');

    // 2. Owner creates Billing Staff (using display alias 'Billing Cashier' -> normalized to 'Billing Staff')
    //    and Branch Manager (using display alias 'Store Manager' -> normalized to 'Branch Manager')
    const createCashierRes = await fetch(`${baseUrl}/api/tenant/staff`, {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({
        name: 'Ramesh Counter Cashier',
        email: 'cashier.ramesh@apexcare.com',
        role: 'Billing Cashier',
        pin: 'Cash@1234',
        phone: '9820199911'
      })
    });
    assert.equal(createCashierRes.status, 201, 'Owner should enroll Billing Staff');
    const cashierCreated = await createCashierRes.json();
    assert.equal(cashierCreated.role, 'Billing Staff', 'Billing Cashier alias must normalize to Billing Staff');

    const createMgrRes = await fetch(`${baseUrl}/api/tenant/staff`, {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({
        name: 'Sneha Store Manager',
        email: 'manager.sneha@apexcare.com',
        role: 'Store Manager',
        pin: 'Mgr@12345',
        phone: '9820199922'
      })
    });
    assert.equal(createMgrRes.status, 201, 'Owner should enroll Branch Manager');
    const mgrCreated = await createMgrRes.json();
    assert.equal(mgrCreated.role, 'Branch Manager', 'Store Manager alias must normalize to Branch Manager');

    // 3. Log in as Billing Staff & verify backend RolesGuard rejections
    const cashierLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'cashier.ramesh@apexcare.com', password: 'Cash@1234' })
    });
    assert.equal(cashierLoginRes.status, 200);
    const cashierLogin = await cashierLoginRes.json();
    assert.equal(cashierLogin.user.role, 'Billing Staff');
    const cashierHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cashierLogin.token}`
    };

    const cashierCreateStaff = await fetch(`${baseUrl}/api/tenant/staff`, {
      method: 'POST',
      headers: cashierHeaders,
      body: JSON.stringify({ name: 'Rogue', email: 'rogue@apexcare.com', role: 'Owner', pin: '123456' })
    });
    assert.equal(cashierCreateStaff.status, 403, 'Billing Staff must get 403 trying to create staff');

    const cashierPolicies = await fetch(`${baseUrl}/api/tenant/policies`, {
      method: 'PUT',
      headers: cashierHeaders,
      body: JSON.stringify({ policy2FA: false })
    });
    assert.equal(cashierPolicies.status, 403, 'Billing Staff must get 403 trying to edit security policies');

    const cashierAudit = await fetch(`${baseUrl}/api/tenant/audit-logs`, { headers: cashierHeaders });
    assert.equal(cashierAudit.status, 403, 'Billing Staff must get 403 reading admin audit logs');

    // 4. Log in as Branch Manager & verify Owner-only hierarchy protections
    const mgrLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'manager.sneha@apexcare.com', password: 'Mgr@12345' })
    });
    assert.equal(mgrLoginRes.status, 200);
    const mgrLogin = await mgrLoginRes.json();
    assert.equal(mgrLogin.user.role, 'Branch Manager');
    const mgrHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${mgrLogin.token}`
    };

    const mgrAudit = await fetch(`${baseUrl}/api/tenant/audit-logs`, { headers: mgrHeaders });
    assert.equal(mgrAudit.status, 200, 'Branch Manager is permitted to view audit logs');

    const mgrCreateOwner = await fetch(`${baseUrl}/api/tenant/staff`, {
      method: 'POST',
      headers: mgrHeaders,
      body: JSON.stringify({ name: 'Fake Owner', email: 'fake.owner@apexcare.com', role: 'Owner', pin: '123456' })
    });
    assert.equal(mgrCreateOwner.status, 403, 'Branch Manager must NOT create Owner accounts');

    const mgrResetOwnerPin = await fetch(`${baseUrl}/api/tenant/staff/${ownerRow.id}/reset-pin`, {
      method: 'PATCH',
      headers: mgrHeaders,
      body: JSON.stringify({ pin: 'Hack@1234' })
    });
    assert.equal(mgrResetOwnerPin.status, 403, 'Branch Manager must NOT reset Owner PIN');

    const mgrDeleteStaff = await fetch(`${baseUrl}/api/tenant/staff/${cashierCreated.id}`, {
      method: 'DELETE',
      headers: mgrHeaders
    });
    assert.equal(mgrDeleteStaff.status, 403, 'Branch Manager must NOT delete staff (Owner only)');

    const mgrSavePolicy = await fetch(`${baseUrl}/api/tenant/policies`, {
      method: 'PUT',
      headers: mgrHeaders,
      body: JSON.stringify({ policy2FA: false })
    });
    assert.equal(mgrSavePolicy.status, 403, 'Branch Manager must NOT save global security policies (Owner only)');

    // 5. Owner updates policies -> Owner always preserved inside rbacOverrides
    const savePolicyRes = await fetch(`${baseUrl}/api/tenant/policies`, {
      method: 'PUT',
      headers: ownerHeaders,
      body: JSON.stringify({
        policy2FA: true,
        policyAutoLock: '15',
        policyMandatoryH1Doc: true,
        policyBlindCashClosing: true,
        policyManagerDiscountOverride: true,
        rbacOverrides: {
          discount_override: ['Branch Manager']
        }
      })
    });
    assert.equal(savePolicyRes.status, 200);
    const savedPolicyJson = await savePolicyRes.json();
    assert.equal(savedPolicyJson.rbacOverrides.discount_override.includes('Owner'), true, 'Server must preserve Owner in rbacOverrides');

    // 6. Live DB role propagation & live USER_SUSPENDED check via TenantGuard
    const promoteCashierRes = await fetch(`${baseUrl}/api/tenant/staff/${cashierCreated.id}`, {
      method: 'PATCH',
      headers: ownerHeaders,
      body: JSON.stringify({ role: 'Store Manager' })
    });
    assert.equal(promoteCashierRes.status, 200);
    const promotedJson = await promoteCashierRes.json();
    assert.equal(promotedJson.role, 'Branch Manager');

    const auditAfterPromote = await fetch(`${baseUrl}/api/tenant/audit-logs`, { headers: cashierHeaders });
    assert.equal(auditAfterPromote.status, 200, 'TenantGuard must refresh role live from DB without waiting for JWT expiry');

    const suspendCashierRes = await fetch(`${baseUrl}/api/tenant/staff/${cashierCreated.id}/toggle`, {
      method: 'PATCH',
      headers: ownerHeaders
    });
    assert.equal(suspendCashierRes.status, 200);
    assert.equal((await suspendCashierRes.json()).active, false);

    const suspendedCall = await fetch(`${baseUrl}/api/tenant/audit-logs`, { headers: cashierHeaders });
    assert.equal(suspendedCall.status, 401, 'Suspended user token must fail immediately with 401 USER_SUSPENDED');
    const suspendedErr = await suspendedCall.json();
    assert.ok(String(suspendedErr.message || '').includes('USER_SUSPENDED'), `Expected USER_SUSPENDED message, got: ${JSON.stringify(suspendedErr)}`);

    // Reactivate cashier and reset back to Billing Staff for UI login test below
    await fetch(`${baseUrl}/api/tenant/staff/${cashierCreated.id}/toggle`, { method: 'PATCH', headers: ownerHeaders });
    await fetch(`${baseUrl}/api/tenant/staff/${cashierCreated.id}`, {
      method: 'PATCH',
      headers: ownerHeaders,
      body: JSON.stringify({ role: 'Billing Staff' })
    });
    console.log('[PASS] Backend RBAC: Canonical normalization, RolesGuard 403s, Owner protection, live DB role & suspension checks passed');

    // 7. Headless Chrome UI Role Switching & Direct Staff Login Visibility Verification
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const cdpPort = await getFreePort();
    const chromeProc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1366,820',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-prof')}`,
        `${baseUrl}/#/login`
      ],
      { stdio: 'ignore' }
    );

    let cdp = null;
    try {
      await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
      const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
      const pageTarget = targets.find((t) => t.type === 'page');
      cdp = new SimpleCdp(pageTarget.webSocketDebuggerUrl);
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');

      const uiLogin = async (email, password) => {
        await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 15000);
        await cdp.eval(`((em, pw) => {
          const setVal = (el, val) => {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(el, val);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          };
          setVal(document.querySelector('input[type="text"]'), em);
          setVal(document.querySelector('input[type="password"]'), pw);
          document.querySelector('button[type="submit"]').click();
          return true;
        })(${JSON.stringify(email)}, ${JSON.stringify(password)})`);
        await cdp.waitFor(`Boolean(document.querySelector('aside'))`, 20000);
      };

      const readSidebarLabels = async () => {
        return cdp.eval(`Array.from(document.querySelectorAll('aside nav button')).map(b => (b.textContent || '').trim())`);
      };

      const switchHeaderRole = async (labelToPick) => {
        await cdp.eval(`((targetText) => {
          const headerBtns = Array.from(document.querySelectorAll('header button'));
          const roleBtn = headerBtns.find(b => /View:|Active Role|Owner|Store Manager|Branch Manager|Pharmacist|Billing Staff|Accountant|Inventory Manager/.test(b.textContent || '') && b.querySelector('svg'));
          if (!roleBtn) throw new Error('Role switcher button not found in header');
          roleBtn.click();
          return true;
        })(${JSON.stringify(labelToPick)})`);
        await new Promise((r) => setTimeout(r, 200));
        await cdp.eval(`((targetText) => {
          const optionBtn = Array.from(document.querySelectorAll('header button')).find(b => (b.textContent || '').includes(targetText));
          if (!optionBtn) throw new Error('Role option not found: ' + targetText);
          optionBtn.click();
          return true;
        })(${JSON.stringify(labelToPick)})`);
        await new Promise((r) => setTimeout(r, 250));
      };

      // A. Retail Owner + Header Role Switcher across all roles
      await uiLogin('admin@apexcare.com', 'Pharma@2026');
      const ownerNav = await readSidebarLabels();
      assert.equal(ownerNav.some((t) => t.includes('Admin Control Center')), true, 'Owner must see Admin Control Center');
      assert.equal(ownerNav.some((t) => t.includes('Subscription & License')), true, 'Owner must see Subscription & License');

      await switchHeaderRole('Billing Staff');
      const billingNav = await readSidebarLabels();
      assert.equal(billingNav.some((t) => t.includes('POS Billing')), true);
      assert.equal(billingNav.some((t) => t.includes('Customers')), true);
      assert.equal(billingNav.some((t) => t.includes('Admin Control Center')), false, 'Billing Staff must NOT see Admin Control Center');
      assert.equal(billingNav.some((t) => t.includes('Accounts & GST')), false, 'Billing Staff must NOT see Accounts & GST');
      assert.equal(billingNav.some((t) => t.includes('Purchase Entry')), false, 'Billing Staff must NOT see Purchase Entry');
      assert.equal(billingNav.some((t) => t.includes('Pharmacy Compliance')), false, 'Billing Staff must NOT see Compliance');

      await switchHeaderRole('Accountant');
      const accountantNav = await readSidebarLabels();
      assert.equal(accountantNav.some((t) => t.includes('Accounts & GST')), true);
      assert.equal(accountantNav.some((t) => t.includes('Purchase Entry')), true);
      assert.equal(accountantNav.some((t) => t.includes('POS Billing')), false, 'Accountant must NOT see POS Billing');
      assert.equal(accountantNav.some((t) => t.includes('Admin Control Center')), false, 'Accountant must NOT see Admin Control Center');

      await switchHeaderRole('Inventory Manager');
      const invNav = await readSidebarLabels();
      assert.equal(invNav.some((t) => t.includes('Inventory & Stock')), true);
      assert.equal(invNav.some((t) => t.includes('Medicine Master')), true);
      assert.equal(invNav.some((t) => t.includes('Batch & Expiry')), true);
      assert.equal(invNav.some((t) => t.includes('POS Billing')), false, 'Inventory Manager must NOT see POS Billing');
      assert.equal(invNav.some((t) => t.includes('Accounts & GST')), false, 'Inventory Manager must NOT see Accounts & GST');

      await switchHeaderRole('Pharmacist');
      const pharmNav = await readSidebarLabels();
      assert.equal(pharmNav.some((t) => t.includes('POS Billing')), true);
      assert.equal(pharmNav.some((t) => t.includes('Pharmacy Compliance')), true);
      assert.equal(pharmNav.some((t) => t.includes('Accounts & GST')), false, 'Pharmacist must NOT see Accounts & GST');

      // B. Wholesale Distributor Owner -> Switch to Billing Staff & verify B2B nav permissions
      await cdp.eval(`(() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/login'; window.location.reload(); return true; })()`);
      await uiLogin('wholesale@pharmaseven.com', 'Pharma@2026');
      await cdp.waitFor(`(document.querySelector('aside')?.textContent || '').includes('Wholesale POS Counter')`, 15000);
      await switchHeaderRole('Billing Staff');
      const distBillingNav = await readSidebarLabels();
      assert.equal(distBillingNav.some((t) => t.includes('Wholesale POS Counter')), true);
      assert.equal(distBillingNav.some((t) => t.includes('B2B Wholesale Orders')), true);
      assert.equal(distBillingNav.some((t) => t.includes('Retail Chemist Network')), true);
      assert.equal(distBillingNav.some((t) => t.includes('Depots & Multi-Warehouse')), false, 'Wholesale Billing Staff must NOT see Depots & Multi-Warehouse');
      assert.equal(distBillingNav.some((t) => t.includes('Accounts & B2B GST')), false, 'Wholesale Billing Staff must NOT see Accounts & B2B GST');

      // C. Direct login as real Billing Staff -> role switcher dropdown must NOT render for non-Owner!
      await cdp.eval(`(() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = '#/login'; window.location.reload(); return true; })()`);
      await uiLogin('cashier.ramesh@apexcare.com', 'Cash@1234');
      const staffUiCheck = await cdp.eval(`(() => {
        const nav = Array.from(document.querySelectorAll('aside nav button')).map(b => (b.textContent || '').trim());
        const canOpenRoleDropdown = Array.from(document.querySelectorAll('header button')).some(b => (b.textContent || '').includes('View:'));
        return { nav, canOpenRoleDropdown };
      })()`);
      assert.equal(staffUiCheck.canOpenRoleDropdown, false, 'Billing Staff must NOT have Owner View role switcher in Header');
      assert.equal(staffUiCheck.nav.some((t) => t.includes('POS Billing')), true);
      assert.equal(staffUiCheck.nav.some((t) => t.includes('Admin Control Center')), false);

      console.log('[PASS] UI RBAC: All Retail & Wholesale role switch views + direct staff login restrictions passed!');
    } finally {
      cdp?.close();
      try { chromeProc.kill(); } catch { /* ignore */ }
    }
  } finally {
    await stopServer(serverProc);
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
  process.exit(1);
});
