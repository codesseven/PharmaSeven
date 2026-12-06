/* global WebSocket */
// PHARMA SEVEN - Headless Browser Advanced Barcode & 2D Sticker Print Studio E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-label-studio-'));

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
      PHARMA_LICENSE_MASTER_SECRET: 'TEST_LABEL_STUDIO_2026'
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
    const userJson = JSON.stringify(auth.user || { id: 'u1', name: 'Dr. Suresh Deshmukh', email: 'admin@apexcare.com', role: 'Owner', roleName: 'Owner' });
    const tok = auth.access_token || auth.token;
    await cdp.eval(`(() => {
      localStorage.setItem('auth_token', ${JSON.stringify(tok)});
      localStorage.setItem('tenant_id', 'TNT-RETAIL-001');
      localStorage.setItem('auth_user', ${JSON.stringify(userJson)});
      localStorage.setItem('active_role', 'Owner');
      localStorage.removeItem('pharmaseven_label_studio_prefs_v2');
      window.location.reload();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 800));
    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor(`window.location.href.startsWith('http://127.0.0.1') && document.readyState === 'complete'`);

    // Attach uncaught error listeners
    await cdp.eval(`(() => {
      window.__p7Errors = [];
      window.addEventListener('error', (e) => window.__p7Errors.push(e.message || 'err'));
      window.addEventListener('unhandledrejection', (e) => window.__p7Errors.push(String(e.reason || 'rej')));
      return true;
    })()`);

    // 1. Go to Inventory & Stock, select 3 rows, open Print Stickers (3)
    await cdp.waitFor(`Array.from(document.querySelectorAll('button,a')).some(el => el.textContent.includes('Inventory'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.includes('Inventory')).click()`);
    await cdp.waitFor(`document.querySelectorAll('tbody input[type="checkbox"]').length >= 4`);

    const selectedLabel = await cdp.eval(`(() => {
      const boxes = Array.from(document.querySelectorAll('tbody input[type="checkbox"]')).slice(0, 3);
      boxes.forEach((b) => b.click());
      return true;
    })()`);
    assert.equal(selectedLabel, true);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Print Stickers (3)'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Print Stickers (3)')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Advanced Barcode & 2D Sticker Print Studio')`);

    const initialStudioState = await cdp.eval(`(() => {
      const txt = document.body.textContent || '';
      return {
        has3Queued: txt.includes('Queue & Multi-Add (3)'),
        ready3: /Ready:\\s*3\\s*stickers/i.test(txt),
        hasInvertedDate: /E:\\d{2}-\\d{2}/.test(txt)
      };
    })()`);
    assert.equal(initialStudioState.has3Queued, true, `Expected 3 items in queue: ${JSON.stringify(initialStudioState)}`);
    assert.equal(initialStudioState.ready3, true, `Expected Ready: 3 stickers: ${JSON.stringify(initialStudioState)}`);
    assert.equal(initialStudioState.hasInvertedDate, false, `Must NOT show inverted YY-MM expiry like E:27-05: ${JSON.stringify(initialStudioState)}`);
    console.log('[PASS] Inventory multi-select (3 items) opens Print Studio with all 3 items & valid MM/YY expiry');

    // 2. Apply 5x globally -> 15 stickers + browse multi-select 1 more -> 4 items, 16 stickers
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '5×');
      btn?.click();
      return true;
    })()`);
    await cdp.waitFor(`/Ready:\\s*15\\s*stickers/i.test(document.body.textContent)`);

    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Browse / Select Multiple')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Multi-Select Medicines to Add')`);
    await cdp.eval(`(() => {
      const pickerCheckboxes = Array.from(document.querySelectorAll('label input[type="checkbox"]')).filter(cb => {
        const lbl = cb.closest('label')?.textContent || '';
        return lbl.includes('No code') || lbl.includes('Stock:') && !lbl.includes('Already queued');
      });
      if (pickerCheckboxes[0]) pickerCheckboxes[0].click();
      return pickerCheckboxes.length;
    })()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Add Selected (1) to Queue'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add Selected (1) to Queue')).click()`);
    await cdp.waitFor(`/Ready:\\s*16\\s*stickers/i.test(document.body.textContent)`);
    console.log('[PASS] Bulk 5x + Multi-Select Catalog Picker added 4th item cleanly -> Ready: 16 stickers');

    // 3. Switch to Size & Paper tab -> A4 Sheet - 65 Labels -> Skip 5 slots -> inspect print iframe DOM!
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Size & Paper')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('A4 Sheet – 65 Labels')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('A4 Sheet – 65 Labels')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('65 labels / page')`);

    await cdp.eval(`(() => {
      const skipInput = document.querySelector('input[data-studio-field="skipOffset"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(skipInput, '5');
      skipInput.dispatchEvent(new Event('input', { bubbles: true }));
      skipInput.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('div')).filter(d => d.textContent.trim() === 'SKIP').length === 5`);

    // 4. Switch to Fields & Code -> 1D + 2D Combo -> verify SVG + QR img render -> Print into intercepted iframe!
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Fields & Code')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('1D + 2D Combo')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('1D + 2D Combo')).click()`);
    await cdp.waitFor(`document.querySelectorAll('img[alt]').length >= 4 && document.querySelectorAll('svg').length >= 4`);

    // Spy print on iframe contentWindow.print safely
    const printResult = await cdp.eval(`(async () => {
      const origCreate = document.createElement.bind(document);
      let printedHtml = '';
      window.__printCalled = false;
      document.createElement = (tag, opts) => {
        const el = origCreate(tag, opts);
        if (String(tag).toLowerCase() === 'iframe') {
          const origOpen = () => {};
          setTimeout(() => {
            try {
              const w = el.contentWindow;
              if (w) {
                w.print = () => {
                  window.__printCalled = true;
                  printedHtml = w.document?.documentElement?.outerHTML || '';
                };
              }
            } catch {}
          }, 0);
        }
        return el;
      };
      const printBtn = Array.from(document.querySelectorAll('button')).find(b => /Print\\s+16\\s+Stickers/i.test(b.textContent));
      printBtn.click();
      await new Promise(r => setTimeout(r, 450));
      const frame = document.getElementById('pharmaseven-barcode-print-iframe');
      if (frame && !printedHtml) {
        printedHtml = frame.contentDocument?.documentElement?.outerHTML || '';
      }
      document.createElement = origCreate;
      return {
        hasFrame: Boolean(frame),
        printCalled: window.__printCalled,
        blankCount: frame?.contentDocument?.querySelectorAll('.sticker-blank').length || 0,
        stickerCount: frame?.contentDocument?.querySelectorAll('.sticker:not(.sticker-blank)').length || 0,
        svgCount: frame?.contentDocument?.querySelectorAll('.sticker svg').length || 0,
        qrCount: frame?.contentDocument?.querySelectorAll('.sticker img').length || 0,
        hasPageClass: (frame?.contentDocument?.querySelectorAll('.print-page').length || 0) === 1
      };
    })()`);
    assert.equal(printResult.hasFrame, true, `Print iframe missing: ${JSON.stringify(printResult)}`);
    assert.equal(printResult.blankCount, 5, `Expected 5 skip slots: ${JSON.stringify(printResult)}`);
    assert.equal(printResult.stickerCount, 16, `Expected 16 printed stickers: ${JSON.stringify(printResult)}`);
    assert.equal(printResult.svgCount, 16, `Expected 16 1D SVGs in Combo mode: ${JSON.stringify(printResult)}`);
    assert.equal(printResult.qrCount, 16, `Expected 16 2D QR images in Combo mode: ${JSON.stringify(printResult)}`);
    assert.equal(printResult.hasPageClass, true, `Expected 1 paginated A4 page: ${JSON.stringify(printResult)}`);
    console.log('[PASS] A4-65 + Skip 5 Slots + 1D/2D Combo iframe printout rendered all 16 SVGs & 16 QRs cleanly');

    // Close modal
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close').click()`);

    // 5. Switch to POS Billing (where live clock ticks every 1s!) -> open Print Stickers -> add Custom Label -> wait 1600ms -> MUST NOT reset to 1!
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.includes('POS Billing')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Smart POS Billing Terminal')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Print Stickers')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Queue & Multi-Add (1)')`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Custom Label')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Queue & Multi-Add (2)')`);
    await new Promise((r) => setTimeout(r, 1600)); // Wait across multiple 1-second POS live clock ticks!
    const posPersistence = await cdp.eval(`document.body.textContent.includes('Queue & Multi-Add (2)') && /Ready:\\s*2\\s*stickers/i.test(document.body.textContent)`);
    assert.equal(posPersistence, true, 'POS 1-second live clock re-renders MUST NOT reset sticker queue back to 1!');
    console.log('[PASS] POS live 1-second clock ticks preserve multi-item queue without wiping selection');
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close').click()`);

    // 6. Verify Medicine Master Multi-Select Sticker Flow
    await cdp.eval(`Array.from(document.querySelectorAll('button,a')).find(el => el.textContent.includes('Medicine Master')).click()`);
    await cdp.waitFor(`document.querySelectorAll('tbody input[type="checkbox"]').length >= 2`);
    await cdp.eval(`Array.from(document.querySelectorAll('tbody input[type="checkbox"]')).slice(0, 2).forEach(b => b.click())`);
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Print Stickers (2)'))`);
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Print Stickers (2)')).click()`);
    await cdp.waitFor(`document.body.textContent.includes('Queue & Multi-Add (2)')`);
    console.log('[PASS] Medicine Master multi-select opens Print Studio with 2 selected items');

    const errors = await cdp.eval(`window.__p7Errors`);
    assert.equal(errors.length, 0, `Unexpected browser errors: ${JSON.stringify(errors)}`);
    console.log('[PASS] Zero uncaught console/page errors across all flows');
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
