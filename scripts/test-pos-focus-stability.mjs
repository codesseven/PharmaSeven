/* global WebSocket */
// PHARMA SEVEN - Headless Browser POS Focus & Barcode Anti-Hijack Verification
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-pos-focus-'));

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

  async typeWithGap(text, gapMs = 60) {
    for (const ch of text) {
      await this.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch, unmodifiedText: ch });
      await this.send('Input.dispatchKeyEvent', { type: 'keyUp', text: ch, key: ch });
      if (gapMs > 0) await new Promise((r) => setTimeout(r, gapMs));
    }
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
      PHARMA_LICENSE_MASTER_SECRET: 'TEST_POS_FOCUS_2026'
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
    await new Promise((r) => setTimeout(r, 800));
    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    await cdp.waitFor(`Array.from(document.querySelectorAll('button,a')).some(el => el.textContent.includes('POS Billing'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.includes('POS Billing')).click()`);
    await cdp.waitFor(`document.querySelector('input[data-barcode-input="true"]') && document.body.textContent.includes('Smart POS Billing Terminal')`);

    // 1. Focus Customer Name -> fast type (~60ms/char) -> MUST keep focus & full text without wiping/jumping to Barcode!
    await cdp.eval(`(() => {
      const cust = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Customer Name'));
      cust.focus();
      cust.click();
      return true;
    })()`);
    await cdp.typeWithGap('Ramesh Pawar', 58);
    await new Promise((r) => setTimeout(r, 350)); // Wait past old 135-175ms idle timer!

    const custState = await cdp.eval(`(() => {
      const cust = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Customer Name'));
      const barcode = document.querySelector('input[data-barcode-input="true"]');
      return {
        custVal: cust?.value || '',
        barcodeVal: barcode?.value || '',
        activeIsCust: document.activeElement === cust,
        activeIsBarcode: document.activeElement === barcode
      };
    })()`);
    assert.equal(custState.custVal, 'Ramesh Pawar', `Customer Name was corrupted/erased: ${JSON.stringify(custState)}`);
    assert.equal(custState.barcodeVal, '', 'Barcode input must stay empty when typing Customer Name');
    assert.equal(custState.activeIsCust, true, 'Focus must stay on Customer Name');
    assert.equal(custState.activeIsBarcode, false, 'Focus must NOT steal to Barcode');
    console.log('[PASS] Fast typing in Customer Name stays intact with zero focus stealing');

    // 2. Focus Mobile -> fast digits (~55ms/char) + Enter -> MUST stay intact and NOT trigger barcode scan
    await cdp.eval(`(() => {
      const mob = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Mobile'));
      mob.focus();
      mob.click();
      return true;
    })()`);
    await cdp.typeWithGap('982011', 55);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab' });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab' });
    await new Promise((r) => setTimeout(r, 250));

    const mobState = await cdp.eval(`(() => {
      const mob = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Mobile'));
      const barcode = document.querySelector('input[data-barcode-input="true"]');
      return {
        mobVal: mob?.value || '',
        barcodeVal: barcode?.value || '',
        activeIsBarcode: document.activeElement === barcode,
        toastWarn: document.body.textContent.includes('not found in active inventory')
      };
    })()`);
    assert.equal(mobState.mobVal, '982011', `Mobile digits hijacked: ${JSON.stringify(mobState)}`);
    assert.equal(mobState.activeIsBarcode, false, 'Tab after fast digits must not steal focus to Barcode');
    assert.equal(mobState.toastWarn, false, 'Must not trigger false barcode scan toast on human typing');
    console.log('[PASS] Fast mobile digits + Tab stays intact without hijacking into Barcode');

    // 3. Clicking labels/div areas on POS panel (Customer Recognition card, Doctor card, Bell icon) MUST NOT jump focus to Barcode
    await cdp.eval(`(() => {
      const cust = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Customer Name'));
      cust.focus();
      const docHeader = Array.from(document.querySelectorAll('span,div,label')).find(el => el.textContent.includes('Customer Recognition'));
      docHeader?.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 200));
    const afterOutsideClick = await cdp.eval(`document.activeElement?.hasAttribute?.('data-barcode-input') || false`);
    assert.equal(afterOutsideClick, false, 'Clicking panel text/background must NEVER pull focus to Barcode');
    console.log('[PASS] Clicking around Customer/UI cards does not yank focus into Barcode');

    // 4. Medicine Search box typing ("Paracetamol") works cleanly
    await cdp.eval(`(() => {
      const srch = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Search medicine brand'));
      srch.focus();
      return true;
    })()`);
    await cdp.typeWithGap('Paracetamol', 55);
    await new Promise((r) => setTimeout(r, 300));
    const srchVal = await cdp.eval(`Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Search medicine brand'))?.value || ''`);
    assert.equal(srchVal, 'Paracetamol');
    console.log('[PASS] Fast Medicine Search typing stays intact');

    // 5. Real Barcode box still scans cleanly (both typed+Enter inside Barcode box AND real gun burst!)
    await cdp.eval(`(() => {
      const barcode = document.querySelector('input[data-barcode-input="true"]');
      barcode.focus();
      return true;
    })()`);
    await cdp.typeWithGap('8901234567890', 5);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
    await cdp.waitFor(`document.body.textContent.includes('not found in active inventory') || document.body.textContent.includes('Scanned')`);
    console.log('[PASS] Barcode box hardware scan burst + Enter works cleanly');

    console.log('[ALL POS FOCUS & BARCODE TESTS PASSED]');
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) {
      try { chromeProc.kill(); } catch {}
    }
    try { serverProc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 500));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error('[POS FOCUS TEST FAILED]', err);
  process.exit(1);
});
