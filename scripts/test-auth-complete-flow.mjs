/* global WebSocket */
// PHARMA SEVEN - Complete Auth Security, Reset, Registration & Fixed-Viewport UI E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-auth-e2e-'));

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

  // 1. Test mode server (exercises OTP-backed registration & devOtp forgot-password reset)
  const testPort = await getFreePort();
  let serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(testPort),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'AUTH_COMPLETE_TEST_JWT_SECRET_MIN_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    const testBase = `http://127.0.0.1:${testPort}`;
    await waitForHttp(`${testBase}/api/health`);

    // Case-insensitive email & normalized mobile login
    const rEmailLogin = await fetch(`${testBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '  ADMIN@APEXCARE.COM ', password: 'Pharma@2026' })
    });
    assert.equal(rEmailLogin.status, 200, 'Case-insensitive trimmed email login must succeed');
    const rEmailData = await rEmailLogin.json();
    assert.equal(rEmailData.success, true);

    const rPhoneLogin = await fetch(`${testBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '9820111222', password: 'Pharma@2026' })
    });
    assert.equal(rPhoneLogin.status, 200, 'Normalized 10-digit mobile login must match +91 98201 11222');
    console.log('[PASS] Case-insensitive Email & normalized Mobile login verified');

    // Weak password rejected on registration
    const weakRegRes = await fetch(`${testBase}/api/tenant/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pharmacyName: 'Weak Pwd Pharmacy',
        ownerName: 'Rajendra Rao',
        email: 'weak@pharmacy.in',
        phone: '+91 99887 76655',
        password: '123'
      })
    });
    assert.equal(weakRegRes.status, 400, 'Weak password must be rejected on store registration');

    // Valid OTP-based registration in non-prod + wrong OTP rejected + valid OTP succeeds
    const otpRegRes = await fetch(`${testBase}/api/tenant/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pharmacyName: 'Sahyadri Care Chemists',
        businessType: 'RETAIL_PHARMACY',
        ownerName: 'Dr. Kavita Joshi',
        email: 'kavita@sahyadricare.in',
        phone: '+91 98111 22334',
        address: 'MG Road, Nashik',
        password: 'Kavita@2026'
      })
    });
    assert.equal(otpRegRes.status, 200);
    const otpRegData = await otpRegRes.json();
    assert.equal(otpRegData.requiresOtp, true);
    assert.ok(otpRegData.sessionId && otpRegData.demoOtp, 'Non-prod OTP registration returns sessionId + dev OTP');

    const badOtpRes = await fetch(`${testBase}/api/tenant/register/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: otpRegData.sessionId, otp: '789012' })
    });
    assert.equal(badOtpRes.status, 400, 'Hardcoded legacy OTP 789012 must be rejected');

    const goodOtpRes = await fetch(`${testBase}/api/tenant/register/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: otpRegData.sessionId, otp: otpRegData.demoOtp })
    });
    assert.equal(goodOtpRes.status, 200, 'Real OTP must complete tenant registration');
    const goodOtpData = await goodOtpRes.json();
    assert.ok(goodOtpData.license?.licenseKey, 'New registered tenant must receive an active 14-day Trial license key');
    const newStoreKey = goodOtpData.license.licenseKey;

    // Forgot Password via real OTP (wrong OTP rejected, real OTP resets password)
    const fpReqRes = await fetch(`${testBase}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'kavita@sahyadricare.in' })
    });
    assert.equal(fpReqRes.status, 200);
    const fpReqData = await fpReqRes.json();
    assert.ok(fpReqData.devOtp, 'Test mode forgot-password generates real OTP');

    const badFpReset = await fetch(`${testBase}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'kavita@sahyadricare.in',
        otp: '000000',
        newPassword: 'NewStrong@2027'
      })
    });
    assert.equal(badFpReset.status, 401, 'Invalid OTP must fail password reset');

    const goodFpReset = await fetch(`${testBase}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'kavita@sahyadricare.in',
        otp: fpReqData.devOtp,
        newPassword: 'NewStrong@2027'
      })
    });
    assert.equal(goodFpReset.status, 200, 'Valid OTP must reset password');

    const oldPwdLogin = await fetch(`${testBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'kavita@sahyadricare.in', password: 'Kavita@2026' })
    });
    assert.equal(oldPwdLogin.status, 401, 'Old password must stop working after reset');

    const newPwdLogin = await fetch(`${testBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'kavita@sahyadricare.in', password: 'NewStrong@2027' })
    });
    assert.equal(newPwdLogin.status, 200, 'New password must work immediately after OTP reset');
    const newPwdAuth = await newPwdLogin.json();

    // Verify Global Master Product Directory -> Store Import works cleanly for newly registered store & never leaks TENANT_NOT_FOUND
    const masterListRes = await fetch(`${testBase}/api/tenant/master-medicines`);
    assert.equal(masterListRes.ok, true);
    const masterList = await masterListRes.json();
    const azithral = masterList.find((m) => String(m.name || '').includes('Azithral 500')) || masterList[0];
    assert.ok(azithral?.id, 'Global Master Directory must include standard catalog formulations');

    const importRes = await fetch(`${testBase}/api/tenant/import-master-medicine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${newPwdAuth.token}`,
        'x-tenant-id': newPwdAuth.tenant.id
      },
      body: JSON.stringify({
        masterMedicineId: azithral.id,
        purchasePrice: 95,
        sellingPrice: 120,
        rackNumber: 'Rack A-1',
        openingQty: 50,
        batchNumber: 'AZT27B10',
        expiryDate: '2028-12-31'
      })
    });
    const importBody = await importRes.json().catch(() => ({}));
    assert.ok(
      importRes.status === 201 || (importRes.status === 400 && importBody?.error === 'ALREADY_EXISTS'),
      `Master Directory import failed unexpectedly (${importRes.status}): ${JSON.stringify(importBody)}`
    );

    const missingTenantRes = await fetch(`${testBase}/api/medicines`, {
      headers: {
        Authorization: `Bearer ${newPwdAuth.token}`,
        'x-tenant-id': 'TNT-NONEXISTENT-999'
      }
    });
    assert.equal(missingTenantRes.status, 400, 'Explicit non-existent tenant ID still rejects with 400 TENANT_NOT_FOUND');

    console.log('[PASS] Registration OTP + Forgot Password OTP Reset + Master Directory Import verified cleanly');

    // Also test SuperAdmin & SubAdmin login case-insensitivity
    const saRes = await fetch(`${testBase}/api/super-admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '  ADMIN@CODESSEVEN.COM ', password: 'Codesseven@2026' })
    });
    assert.equal(saRes.status, 200, 'Super Admin endpoint accepts trimmed case-insensitive email');
    const saJson = await saRes.json();
    const createSubRes = await fetch(`${testBase}/api/super-admin/sub-admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${saJson.token}`
      },
      body: JSON.stringify({
        email: 'ops@codesseven.com',
        fullName: 'Ops Verification Officer',
        role: 'CUSTOMER_SUPPORT',
        password: 'SubAdminPass@2026'
      })
    });
    assert.equal(createSubRes.ok, true, 'Super Admin creates Sub Admin cleanly');
    const subRes = await fetch(`${testBase}/api/sub-admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '  OPS@CODESSEVEN.COM ', password: 'SubAdminPass@2026' })
    });
    assert.equal(subRes.status, 200, 'Sub Admin endpoint verifies trimmed case-insensitive email & password');
    await stopServer(serverProc);
    serverProc = null;

    // 2. Restart in NODE_ENV=production without external SMTP (verifies License-Key Forgot Password & Direct Trial Registration + Fixed Chrome UI)
    const prodPort = await getFreePort();
    serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(prodPort),
        DB_TYPE: 'sqlite',
        PHARMA_DATA_DIR: dataDir,
        PHARMA_DESKTOP_MODE: '1',
        JWT_SECRET: 'AUTH_COMPLETE_TEST_JWT_SECRET_MIN_32_CHARS_2026'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const prodBase = `http://127.0.0.1:${prodPort}`;
    await waitForHttp(`${prodBase}/api/health`);

    // Production forgot-password MUST NOT leak devOtp
    const prodFpReq = await fetch(`${prodBase}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'kavita@sahyadricare.in' })
    });
    assert.equal(prodFpReq.status, 200);
    const prodFpData = await prodFpReq.json();
    assert.equal('devOtp' in prodFpData, false, 'Production forgot-password MUST NEVER expose devOtp');
    assert.equal(prodFpData.deliveryMethod, 'LICENSE_OR_ADMIN');

    // Reset via valid Store License Key works, wrong key fails
    const badKeyReset = await fetch(`${prodBase}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'kavita@sahyadricare.in',
        licenseKey: 'PH7-FAKE-0000-0000',
        newPassword: 'LicenseReset@2028'
      })
    });
    assert.equal(badKeyReset.status, 401, 'Invalid license key must be rejected on password reset');

    const goodKeyReset = await fetch(`${prodBase}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'kavita@sahyadricare.in',
        licenseKey: newStoreKey,
        newPassword: 'LicenseReset@2028'
      })
    });
    assert.equal(goodKeyReset.status, 200, 'Registered Store License Key must verify and reset owner password');
    console.log('[PASS] Production License-Key Password Reset & zero-OTP-leak verified');

    // 3. Headless Chrome UI & Fixed Full-Page Layout Verification (1280x720 desktop frame)
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const cdpPort = await getFreePort();
    const chromeProc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1280,720',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-prof')}`,
        `${prodBase}/#/login`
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

      await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 15000);
      const loginViewCheck = await cdp.eval(`(() => {
        const txt = document.body?.textContent || '';
        return {
          hasQuickDemo: txt.includes('Quick Demo Logins') || txt.includes('QUICK DEMO LOGINS') || txt.includes('1-Click Auto Fill'),
          hasShimmerDiv: Boolean(document.querySelector('.animate-shimmer')),
          scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight
        };
      })()`);
      assert.equal(loginViewCheck.hasQuickDemo, false, 'Quick Demo Logins must be absent');
      assert.equal(loginViewCheck.hasShimmerDiv, false, 'Broken shimmer rectangle overlay must be removed from Sign In button');
      assert.equal(loginViewCheck.scrollHeight <= loginViewCheck.innerHeight, true, `Login screen must fit 1280x720 fixed without up/down scroll (${JSON.stringify(loginViewCheck)})`);

      // Trigger error alert banner and verify layout remains fixed without page vertical overflow
      await cdp.eval(`(() => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        setVal(document.querySelector('input[type="text"]'), 'kavita@sahyadricare.in');
        setVal(document.querySelector('input[type="password"]'), 'WrongPass123!');
        document.querySelector('button[type="submit"]').click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Invalid credentials')`, 10000);
      const errorLayoutCheck = await cdp.eval(`({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        plansVisible: document.body.textContent.includes('Features & Pricing Plans')
      })`);
      assert.equal(errorLayoutCheck.scrollHeight <= errorLayoutCheck.innerHeight, true, `Error banner must not push page into vertical scroll (${JSON.stringify(errorLayoutCheck)})`);
      assert.equal(errorLayoutCheck.plansVisible, true);

      // Switch to Register view and verify fixed 1280x720 height without up/down scroll + Register UI flow
      await cdp.eval(`(() => {
        const regBtn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Register your store'));
        regBtn.click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Register Healthcare Facility')`, 8000);
      const regLayoutCheck = await cdp.eval(`({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        hasFakeOtp789012: document.body.textContent.includes('789012')
      })`);
      assert.equal(regLayoutCheck.hasFakeOtp789012, false, 'Hardcoded 789012 OTP string must be gone');
      assert.equal(regLayoutCheck.scrollHeight <= regLayoutCheck.innerHeight, true, `Register form must fit cleanly at 1280x720 (${JSON.stringify(regLayoutCheck)})`);

      // Check Super Admin & Sub Admin login portals have empty defaults and zero vertical scroll
      await cdp.send('Page.navigate', { url: `${prodBase}/#/super-admin` });
      await cdp.waitFor(`(document.body?.textContent || '').includes('Master Platform Login')`, 12000);
      const saCheck = await cdp.eval(`({
        emailVal: document.querySelector('input[type="email"]')?.value || '',
        pwdVal: document.querySelector('input[type="password"]')?.value || '',
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight
      })`);
      assert.equal(saCheck.emailVal, '', 'Super Admin login must never prefill email');
      assert.equal(saCheck.pwdVal, '', 'Super Admin login must never prefill password');
      assert.equal(saCheck.scrollHeight <= saCheck.innerHeight, true, `Super Admin login must fit fixed full viewport (${JSON.stringify(saCheck)})`);

      await cdp.send('Page.navigate', { url: `${prodBase}/#/sub-admin` });
      await cdp.waitFor(`(document.body?.textContent || '').includes('Delegated Sub-Admin')`, 12000);
      const subUiCheck = await cdp.eval(`({
        emailVal: document.querySelector('input[type="email"]')?.value || '',
        pwdVal: document.querySelector('input[type="password"]')?.value || '',
        hasDevQuickFill: (document.body?.textContent || '').includes('Dev Quick Role Fill'),
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight
      })`);
      assert.equal(subUiCheck.emailVal, '', 'Sub Admin login must never prefill email');
      assert.equal(subUiCheck.pwdVal, '', 'Sub Admin login must never prefill password');
      assert.equal(subUiCheck.hasDevQuickFill, false, 'Dev Quick Role Fill must not appear');
      assert.equal(subUiCheck.scrollHeight <= subUiCheck.innerHeight, true, `Sub Admin login must fit fixed full viewport (${JSON.stringify(subUiCheck)})`);

      // Finally test Forgot Password -> License Key Reset -> Login end-to-end inside Chrome UI!
      await cdp.send('Page.navigate', { url: `${prodBase}/#/login` });
      await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 10000);
      await cdp.eval(`(() => {
        const fpBtn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Forgot Password?'));
        fpBtn.click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Reset Account Password')`, 8000);
      await cdp.eval(`(() => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const modal = document.querySelector('.fixed.inset-0');
        const idEl = modal.querySelector('input[type="text"]');
        setVal(idEl, 'kavita@sahyadricare.in');
        modal.querySelector('button[type="submit"]').click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Verify & Set New Password')`, 10000);
      await cdp.eval(`((keyVal) => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const modal = document.querySelector('.fixed.inset-0');
        const inputs = Array.from(modal.querySelectorAll('input'));
        setVal(inputs[0], keyVal);
        setVal(inputs[1], 'UiResetPass@2029');
        setVal(inputs[2], 'UiResetPass@2029');
        modal.querySelector('button[type="submit"]').click();
        return true;
      })(${JSON.stringify(newStoreKey)})`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Password Updated')`, 10000);

      // Verify stale / invalid-signature tokens auto-recover cleanly without popping INVALID TOKEN dialog
      const makeFakeJwt = (role, expSec) => {
        const b64u = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
        return `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ id: '1', role, exp: expSec })}.bad_sig`;
      };
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      const badSaToken = makeFakeJwt('SUPER_ADMIN', futureExp);
      await cdp.eval(`(() => {
        localStorage.setItem('superadmin_token', ${JSON.stringify(badSaToken)});
        window.location.hash = '#/super-admin';
        window.location.reload();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Master Platform Login')`, 15000);
      const saExpiredCheck = await cdp.eval(`({
        hasInvalidTokenModal: (document.body?.textContent || '').includes('Session expired or invalid signature'),
        storedSaToken: localStorage.getItem('superadmin_token')
      })`);
      assert.equal(saExpiredCheck.hasInvalidTokenModal, false, 'Must never leave user stranded on INVALID TOKEN dialog');
      assert.equal(saExpiredCheck.storedSaToken, null, 'Invalid signature Super Admin token must be purged cleanly');

      const badTenantToken = makeFakeJwt('Owner', futureExp);
      await cdp.eval(`(() => {
        localStorage.setItem('auth_token', ${JSON.stringify(badTenantToken)});
        localStorage.setItem('auth_user', JSON.stringify({ id: '1', name: 'Test', email: 't@t.com', role: 'Owner', branchId: 'BR-1', active: true }));
        window.location.hash = '#/dashboard';
        window.location.reload();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 15000);
      const tenantExpiredCheck = await cdp.eval(`({
        hasInvalidTokenModal: (document.body?.textContent || '').includes('Session expired or invalid signature'),
        storedAuthToken: localStorage.getItem('auth_token')
      })`);
      assert.equal(tenantExpiredCheck.hasInvalidTokenModal, false, 'Must never show INVALID TOKEN dialog on tenant expiry');
      assert.equal(tenantExpiredCheck.storedAuthToken, null, 'Invalid signature tenant token must be purged cleanly');

      console.log('[PASS] Chrome UI: Full-page zero-scroll Login/Register/SuperAdmin/SubAdmin, Forgot Password Reset & 401/INVALID_TOKEN auto-recovery passed!');
    } finally {
      cdp?.close();
      try { chromeProc.kill(); } catch {}
    }
  } finally {
    await stopServer(serverProc);
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  process.exit(1);
});
