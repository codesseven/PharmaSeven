/* global WebSocket */
// PHARMA SEVEN - Anti-Piracy Hardware Device Lock, Copy Alert, & Online Remote .EXE Kill-Switch E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { getHardwareFingerprint, getHardwareDescriptor } = require(path.resolve('electron/machine-fingerprint.cjs'));
const { buildCloudProxyHeaders } = require(path.resolve('electron/desktop-proxy-helpers.cjs'));
const { EmergencyOfflineVault } = require(path.resolve('electron/emergency-offline.cjs'));

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-sec-killswitch-'));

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

async function runUnitChecks() {
  const fp1 = getHardwareFingerprint();
  const fp2 = getHardwareFingerprint();
  assert.equal(fp1, fp2, 'Hardware fingerprint must be deterministic');
  assert.match(fp1, /^PH7-HW-[0-9A-F]{32}$/);

  const desc = getHardwareDescriptor();
  assert.match(desc.requestCode, /^REQ-[0-9A-F]{8}$/);
  assert.match(desc.attestation, /^[0-9A-F]{32}$/);
  assert.equal('cpuModel' in desc, false, 'Must not expose raw CPU hardware details');
  assert.equal('hasHardwareUuid' in desc, false, 'Must not expose internal UUID presence');
  const headers = buildCloudProxyHeaders({ host: '127.0.0.1:5177', origin: 'http://127.0.0.1:5177' }, { ...desc, appVersion: '1.0.0' });
  assert.equal('origin' in headers, false);
  assert.equal(headers['x-device-fingerprint'], fp1);
  assert.equal(headers['x-device-attestation'], desc.attestation);
  assert.equal(headers['x-app-client'], 'ELECTRON_DESKTOP');

  const vault = new EmergencyOfflineVault();
  vault.init(path.join(tmpRoot, 'vault-unit'), null);
  vault.saveDesktopSecurityState('TNT-RETAIL-001', { action: 'KILL_EXE', reason: 'Stopped by Super Admin' });
  const loaded = vault.getDesktopSecurityState('TNT-RETAIL-001');
  assert.equal(loaded.action, 'KILL_EXE');
  vault.close();
  console.log('[PASS] Unit checks: Hardware fingerprint, Electron proxy identity headers & HMAC-sealed vault security state');
}

async function run() {
  await runUnitChecks();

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
      JWT_SECRET: 'SEC_KILLSWITCH_TEST_JWT_SECRET_32CHARS'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let chromeProc = null;
  let cdp = null;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await waitForHttp(`${baseUrl}/api/health`);

    // 1. Authenticate Super Admin
    const saLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@codesseven.com', password: 'Codesseven@2026' })
    });
    assert.equal(saLoginRes.ok, true, 'Super Admin login failed');
    const saAuth = await saLoginRes.json();
    const saHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${saAuth.token}` };

    // 2. Authenticate Client on PC #1 (Desktop EXE) -> auto-binds Primary PC
    const pc1Fp = 'PH7-HW-PRIMARYPC00000000000000000001';
    const pc1LoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-fingerprint': pc1Fp,
        'x-device-name': 'COUNTER-PC-1',
        'x-device-os': 'Windows 11 x64',
        'x-app-client': 'ELECTRON_DESKTOP',
        'x-app-version': '1.0.0'
      },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(pc1LoginRes.ok, true, 'Primary PC #1 desktop login should succeed');
    const pc1Auth = await pc1LoginRes.json();
    assert.equal(pc1Auth.device?.status, 'AUTHORIZED');
    const rTenant = pc1Auth.tenant?.id;

    // Heartbeat on PC #1 -> ALLOW
    const hb1 = await (await fetch(`${baseUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pc1Auth.token}` },
      body: JSON.stringify({ tenantCode: rTenant, deviceFingerprint: pc1Fp, deviceName: 'COUNTER-PC-1' })
    })).json();
    assert.equal(hb1.action, 'ALLOW');
    console.log('[PASS] PC #1 auto-bound cleanly as Primary Desktop & heartbeat returned ALLOW');

    // 3. Client shares setup / EXE to PC #2 -> BLOCKED + PENDING_APPROVAL + UNAUTHORIZED_SHARE_ATTEMPT Alert
    const pc2Fp = 'PH7-HW-COPIEDPC000000000000000000002';
    const pc2LoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-fingerprint': pc2Fp,
        'x-device-name': 'PIRATED-FRIEND-PC',
        'x-device-os': 'Windows 10 x64',
        'x-app-client': 'ELECTRON_DESKTOP',
        'x-app-version': '1.0.0'
      },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(pc2LoginRes.status, 403, 'Copied EXE on second PC must be blocked by hardware lock');
    const pc2Body = await pc2LoginRes.json();
    assert.equal(pc2Body.error, 'DEVICE_PENDING_APPROVAL');
    assert.equal(String(pc2Body.message || '').includes(pc2Fp), false, 'Client error must not leak full hardware fingerprint');
    assert.match(String(pc2Body.requestCode || ''), /^REQ-[0-9A-F]{8}$/);

    const alertsRes = await (await fetch(`${baseUrl}/api/super-admin/security-alerts`, { headers: saHeaders })).json();
    assert.equal(alertsRes.pendingCount >= 1, true, 'Expected pending PC in Super Admin approval queue');
    const pendingPc2 = alertsRes.pendingDevices.find(d => d.deviceFingerprint === pc2Fp);
    assert.ok(pendingPc2, 'PC #2 should appear in pendingDevices');
    assert.equal(alertsRes.alerts.some(a => a.action === 'UNAUTHORIZED_SHARE_ATTEMPT'), true, 'Expected UNAUTHORIZED_SHARE_ATTEMPT audit alert');
    console.log('[PASS] Copied EXE on PC #2 blocked (403 DEVICE_PENDING_APPROVAL) & logged Piracy Alert in Super Admin');

    // 4. Super Admin runs REPLACE_AND_APPROVE on PC #2 -> PC #2 Authorized, PC #1 Revoked
    const swapRes = await fetch(`${baseUrl}/api/super-admin/devices/${pendingPc2.id}/command`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ command: 'REPLACE_AND_APPROVE' })
    });
    assert.equal(swapRes.ok, true);

    const hb1AfterSwap = await (await fetch(`${baseUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantCode: rTenant, deviceFingerprint: pc1Fp })
    })).json();
    assert.equal(hb1AfterSwap.action, 'DEVICE_REVOKED');

    const blockedPc1Api = await fetch(`${baseUrl}/api/medicines`, {
      headers: {
        Authorization: `Bearer ${pc1Auth.token}`,
        'x-tenant-id': rTenant,
        'x-device-fingerprint': pc1Fp
      }
    });
    assert.equal(blockedPc1Api.status, 403, 'Revoked PC #1 must be rejected on API calls');
    console.log('[PASS] Super Admin swapped license to PC #2 & revoked PC #1 cleanly');

    // 5. Super Admin Remote Lock Screen & Remote Kill-Switch (.EXE Stop) -> Unlock
    await fetch(`${baseUrl}/api/super-admin/devices/${pendingPc2.id}/command`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ command: 'LOCK_SCREEN' })
    });
    const hbLock = await (await fetch(`${baseUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantCode: rTenant, deviceFingerprint: pc2Fp })
    })).json();
    assert.equal(hbLock.action, 'LOCK_SCREEN');

    await fetch(`${baseUrl}/api/super-admin/devices/${pendingPc2.id}/command`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ command: 'KILL_EXE' })
    });
    const hbKill = await (await fetch(`${baseUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantCode: rTenant, deviceFingerprint: pc2Fp })
    })).json();
    assert.equal(hbKill.action, 'KILL_EXE');

    await fetch(`${baseUrl}/api/super-admin/tenants/${encodeURIComponent(rTenant)}/remote-exe-control`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ action: 'UNLOCK_ALL_EXE' })
    });
    const hbUnlock = await (await fetch(`${baseUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantCode: rTenant, deviceFingerprint: pc2Fp })
    })).json();
    assert.equal(hbUnlock.action, 'ALLOW');
    console.log('[PASS] Super Admin Remote Lock Screen, Kill .EXE (KILL_EXE), and Unlock verified via Heartbeat');

    // Re-create a pending attempt so UI renders Approval Queue visibly in Chrome
    const pc3Fp = 'PH7-HW-THIRDTESTPC000000000000000003';
    await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-fingerprint': pc3Fp,
        'x-device-name': 'UNAPPROVED-LAPTOP-3',
        'x-device-os': 'Windows 11 x64',
        'x-app-client': 'ELECTRON_DESKTOP'
      },
      body: JSON.stringify({ email: 'admin@apexcare.com', password: 'Pharma@2026' })
    });

    // 6. Headless Chrome UI check on Super Admin Hardware Devices & Security Alerts tab
    const chromePath = [
      process.env.CHROME_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    ].find(p => p && fs.existsSync(p));
    assert.ok(chromePath, 'Chrome/Edge binary required');

    const cdpPort = await getFreePort();
    chromeProc = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1440,900',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(tmpRoot, 'chrome-sa')}`,
        baseUrl
      ],
      { stdio: 'ignore' }
    );
    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    cdp = new SimpleCdp(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/super-admin` });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    await cdp.eval(`(() => {
      localStorage.setItem('superadmin_token', ${JSON.stringify(saAuth.token)});
      localStorage.setItem('auth_token', ${JSON.stringify(saAuth.token)});
      localStorage.setItem('auth_user', ${JSON.stringify(JSON.stringify(saAuth.user))});
      window.location.reload();
      return true;
    })()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Hardware Terminals') || b.textContent.includes('Devices'))`);
    await cdp.eval(`(() => {
      window.__p7Errors = [];
      window.addEventListener('error', (e) => window.__p7Errors.push(e.message));
      const devBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Hardware Terminals') || b.textContent.includes('Devices'));
      if (devBtn) devBtn.click();
      return true;
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Online .EXE Remote Control') && document.body.textContent.includes('Anti-Piracy')`);
    await cdp.waitFor(`document.body.textContent.includes('UNAPPROVED-LAPTOP-3') && document.body.textContent.includes('Kill .EXE')`);

    // 7. Verify Infrastructure Diagnostics, Live DB Snapshot Export & Global Governance Policy APIs + UI
    const snapRes = await (await fetch(`${baseUrl}/api/super-admin/infrastructure/backup-snapshot`, {
      method: 'POST',
      headers: saHeaders
    })).json();
    assert.equal(snapRes.success, true);
    assert.ok(snapRes.snapshot?.sha256?.length === 64, 'Expected SHA-256 snapshot digest');
    assert.ok(snapRes.snapshot?.recordCount >= 1, 'Expected real snapshot record count');

    const polSave = await (await fetch(`${baseUrl}/api/super-admin/platform/policy`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ requireAdminApprovalForAllPcs: true, maintenanceMode: false })
    })).json();
    assert.equal(polSave.success, true);
    assert.equal(polSave.policy?.requireAdminApprovalForAllPcs, true);

    await cdp.eval(`(() => {
      const infraBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Database & Infrastructure'));
      if (infraBtn) infraBtn.click();
      return true;
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Live DB Ping:') && document.body.textContent.includes('Strict 1st-PC Admin Approval')`);

    // 8. Verify Pro Actions floating menu in Client Directory is NEVER clipped by overflow-x-auto table
    await cdp.eval(`(() => {
      const allBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('All Client Profiles'));
      if (allBtn) allBtn.click();
      return Boolean(allBtn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('All Client Profiles, Plans & Live Licenses')`);
    await cdp.eval(`(() => {
      const moreBtn = document.querySelector('button[title*="More Power Actions"]');
      if (moreBtn) moreBtn.click();
      return Boolean(moreBtn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Unlock & Restore .EXE')`);
    const menuBox = await cdp.eval(`(() => {
      const unlockBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Unlock & Restore .EXE'));
      if (!unlockBtn) return null;
      const r = unlockBtn.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, height: r.height, vh: window.innerHeight };
    })()`);
    assert.ok(menuBox && menuBox.height > 10 && menuBox.bottom <= menuBox.vh, `Pro Actions floating menu clipped: ${JSON.stringify(menuBox)}`);

    // Exercise Reset Master Password modal, View Full Profile modal & In-App Confirmation modal inside Chrome
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Reset Master Password'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Reset Client Master Password') && document.body.textContent.includes('Update Password')`);
    await cdp.eval(`(() => {
      const c = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel');
      if (c) c.click();
    })()`);

    await cdp.eval(`(() => {
      const moreBtn = document.querySelector('button[title*="More Power Actions"]');
      if (moreBtn) moreBtn.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('View Full Profile')`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('View Full Profile'));
      if (btn) btn.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Regulatory & Drug Licenses') && document.body.textContent.includes('SaaS Subscription Bill')`);
    await cdp.eval(`(() => {
      const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close Profile');
      if (closeBtn) closeBtn.click();
    })()`);

    await cdp.eval(`(() => {
      const moreBtn = document.querySelector('button[title*="More Power Actions"]');
      if (moreBtn) moreBtn.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Unlock & Restore .EXE')`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Unlock & Restore .EXE'));
      if (btn) btn.click();
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Unlock & Restore Client .EXE')`);
    await cdp.eval(`(() => {
      const confirmBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Unlock & Restore');
      if (confirmBtn) confirmBtn.click();
    })()`);
    await cdp.waitFor(`!document.body.textContent.includes('Unlock & Restore Client .EXE')`);

    // Verify Activate Account + Trial Extension + License Extend endpoints work cleanly on tenantCode
    const actRes = await fetch(`${baseUrl}/api/super-admin/tenants/${encodeURIComponent(rTenant)}/status`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ status: 'ACTIVE' })
    });
    assert.equal(actRes.ok, true, 'Activate Account endpoint must succeed');
    const trialExtRes = await fetch(`${baseUrl}/api/super-admin/tenants/${encodeURIComponent(rTenant)}/trial-control`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ action: 'EXTEND', days: 7 })
    });
    assert.equal(trialExtRes.ok, true, 'Trial +7d Extension must succeed');

    // 9. Verify Enterprise Pricing Studio APIs (getPlans usage metrics + full create/pause/delete) & Chrome UI (KPIs, GST Toggle, Matrix View, Clone Modal)
    const plansApi = await (await fetch(`${baseUrl}/api/super-admin/plans`, { headers: saHeaders })).json();
    assert.ok(Array.isArray(plansApi) && plansApi.length >= 6, 'Expected seeded subscription plans');
    assert.equal(typeof plansApi[0].activeLicensesCount, 'number', 'getPlans must include activeLicensesCount');

    const createdPlanRes = await fetch(`${baseUrl}/api/super-admin/plans`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({
        planCode: 'PUNE_CHEMIST_COMBO_180D',
        planName: 'Pune Chemist Combined Pro (180d)',
        targetBusinessType: 'RETAIL_PHARMACY',
        planCategory: 'COMBINED',
        durationDays: 180,
        priceInr: 4999,
        mrpInr: 7999,
        maxDevices: 4,
        maxBranches: 2,
        maxUsers: 8,
        supportLevel: 'Priority Phone & Chat',
        trialEligible: true,
        isActive: true,
        features: ['Cloud POS Billing & Schedule H/H1 Register', 'Combined Retail + B2B Wholesale Desk']
      })
    });
    assert.equal(createdPlanRes.ok, true);
    const createdPlanJson = await createdPlanRes.json();
    assert.equal(createdPlanJson.plan?.planCategory, 'COMBINED');
    assert.equal(Number(createdPlanJson.plan?.maxUsers), 8);

    const pausePlanRes = await fetch(`${baseUrl}/api/super-admin/plans/${createdPlanJson.plan.id}`, {
      method: 'PATCH',
      headers: saHeaders,
      body: JSON.stringify({ isActive: false })
    });
    assert.equal(pausePlanRes.ok, true);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Pricing Studio'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Subscription Plans Studio') && document.body.textContent.includes('Active SaaS Tiers') && document.body.textContent.includes('Licensed Store Nodes')`);

    // Toggle Incl. 18% GST preview
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Show Incl. 18% GST'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Showing Incl. 18% GST') && document.body.textContent.includes('Base ₹')`);

    // Switch to Comparison Matrix view
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Matrix');
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Quotas (Dev / Br / Staff)') && document.querySelectorAll('table tbody tr').length >= 5`);

    // Switch back to Cards and open Clone Modal
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cards');
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`Boolean(document.querySelector('button[title="Clone Tier into New Custom Plan"]'))`);
    await cdp.eval(`(() => {
      const cloneBtn = document.querySelector('button[title="Clone Tier into New Custom Plan"]');
      if (cloneBtn) cloneBtn.click();
      return Boolean(cloneBtn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Create / Configure Subscription Plan') && document.body.textContent.includes('SAC 998314 Invoice Preview')`);
    await cdp.eval(`(() => {
      const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel');
      if (cancelBtn) cancelBtn.click();
    })()`);

    // Cleanup temporary custom test plan
    const delPlanRes = await fetch(`${baseUrl}/api/super-admin/plans/${createdPlanJson.plan.id}?force=true`, {
      method: 'DELETE',
      headers: saHeaders
    });
    assert.equal(delPlanRes.ok, true);

    // 10. Verify Zero-Trust Sub-Admins & Roles API Security + Chrome Hierarchy Console + Security Matrix
    const rootBlockRes = await fetch(`${baseUrl}/api/super-admin/sub-admins`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({
        email: 'escalate@codesseven.com',
        password: 'TestPassword@123',
        fullName: 'Privilege Test',
        role: 'ROOT',
        permissionScopes: ['ALL']
      })
    });
    assert.equal(rootBlockRes.status, 400, 'Privilege escalation to ROOT role must be strictly rejected');

    const createLicOfficerRes = await fetch(`${baseUrl}/api/super-admin/sub-admins`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({
        email: 'lic.test@codesseven.com',
        password: 'LicOfficer@2027',
        fullName: 'Test Licensing Officer',
        role: 'LICENSE_OFFICER',
        permissionScopes: ['ALL', 'LICENSES_VIEW', 'DEVICES_VIEW']
      })
    });
    assert.equal(createLicOfficerRes.status, 200);
    const createdOfficer = (await createLicOfficerRes.json()).subAdmin;
    assert.equal(createdOfficer.passwordHash, undefined, 'passwordHash must NEVER be exposed by Super Admin API');
    assert.equal(createdOfficer.subAdminRole, 'LICENSE_OFFICER');
    assert.equal(createdOfficer.permissionScopes.includes('ALL'), false, 'ALL wildcard scope must be stripped cleanly');

    const officerLoginRes = await fetch(`${baseUrl}/api/sub-admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'lic.test@codesseven.com', password: 'LicOfficer@2027' })
    });
    assert.equal(officerLoginRes.ok, true);
    const officerAuth = await officerLoginRes.json();
    const officerHeaders = { Authorization: `Bearer ${officerAuth.token}`, 'Content-Type': 'application/json' };

    const allowedLicRes = await fetch(`${baseUrl}/api/sub-admin/licenses`, { headers: officerHeaders });
    assert.equal(allowedLicRes.status, 200, 'Officer with LICENSES_VIEW should access /api/sub-admin/licenses');
    const forbiddenRootRes = await fetch(`${baseUrl}/api/super-admin/tenants`, { headers: officerHeaders });
    assert.equal(forbiddenRootRes.status, 403, 'Sub-Admin MUST NOT access Root SuperAdmin endpoints');
    const forbiddenPayApproveRes = await fetch(`${baseUrl}/api/sub-admin/payments`, { headers: officerHeaders });
    assert.equal(forbiddenPayApproveRes.status, 403, 'Sub-Admin without PAYMENTS_VIEW MUST get 403');

    await cdp.eval(`(() => {
      const refBtn = document.querySelector('button[title="Refresh Central Store"]');
      if (refBtn) refBtn.click();
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Sub Admins & Roles'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Delegated Sub-Admin Hierarchy (Level 2)') && document.body.textContent.includes('Zero-Trust DB Guard Active') && document.body.textContent.includes('Test Licensing Officer')`);

    const subRoleText = await cdp.eval(`document.querySelector('table')?.textContent || ''`);
    assert.equal(subRoleText.includes('LICENSE_OFFICER'), true, 'Role badge & code must render cleanly (not blank)');

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Security Matrix'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Role-Based Access Control (RBAC) Security Matrix') && document.body.textContent.includes('BLOCKED')`);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Officers ('));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`Boolean(Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Create Delegated Sub-Admin')))`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Create Delegated Sub-Admin'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Provision Delegated Sub-Admin Account') && document.body.textContent.includes('DEVICES_REVOKE') && document.body.textContent.includes('Auto-Generate Strong')`);
    await cdp.eval(`(() => {
      const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel');
      if (cancelBtn) cancelBtn.click();
    })()`);

    // Verify upgraded /super-admin pages: Overview, License Vault, Finance Ledger, Master Formulary, Webhooks Modal
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Master Overview'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Registered Stores') && document.body.textContent.includes('Verified SaaS Revenue') && document.body.textContent.includes('Retail Chemist')`);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('License Vault'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Cryptographic License Key Vault') && document.body.textContent.includes('Total Vault Keys') && document.body.textContent.includes('Expiring')`);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Finance Ledger'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Gross Verified Collections') && document.body.textContent.includes('18% GST Output Liability') && document.body.textContent.includes('Export CSV')`);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Default Products (Formulary)'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Default Products (Central Master Directory)') && document.body.textContent.includes('Paginated 50/Page') && (document.body.textContent.includes('master formulations') || document.body.textContent.includes('No master products match your search or filters.'))`);

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('API & Webhooks Bridge'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('API & Webhook Integrations')`);
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('+ Register New Webhook'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`);
    await cdp.waitFor(`document.body.textContent.includes('Register Outbound Webhook Bridge') && document.body.textContent.includes('Save & Activate Webhook')`);
    await cdp.eval(`(() => {
      const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Cancel');
      if (cancelBtn) cancelBtn.click();
    })()`);

    // Toggle Disable -> immediate Sub-Admin session cutoff (401), then cleanup
    const toggleRes = await fetch(`${baseUrl}/api/super-admin/sub-admins/${createdOfficer.id}/toggle-status`, {
      method: 'POST',
      headers: saHeaders
    });
    assert.equal(toggleRes.ok, true, 'Toggle Sub-Admin status must return 200');
    const cutoffRes = await fetch(`${baseUrl}/api/sub-admin/licenses`, { headers: officerHeaders });
    assert.equal(cutoffRes.status, 401, 'Disabled Sub-Admin token must be cut off immediately on live DB check');
    const delOfficerRes = await fetch(`${baseUrl}/api/super-admin/sub-admins/${createdOfficer.id}`, {
      method: 'DELETE',
      headers: saHeaders
    });
    assert.equal(delOfficerRes.ok, true);

    const uiErrs = await cdp.eval(`window.__p7Errors || []`);
    assert.deepEqual(uiErrs, [], `Unexpected Super Admin UI errors: ${JSON.stringify(uiErrs)}`);
    console.log('[PASS] Super Admin Portal Chrome check: All Pro Actions modals, Pricing Studio, Sub-Admin Zero-Trust Roles & Matrix, In-App Confirm, Live Infra & Governance verified cleanly');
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
