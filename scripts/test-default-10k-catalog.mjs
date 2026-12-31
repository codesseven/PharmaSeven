/* global WebSocket */
// PHARMA SEVEN - 10,000+ Default Medical, Cosmetic, Syrup, Cold Drink, Generic & Standard Catalog E2E Test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-10k-catalog-'));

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

async function waitForHttp(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {
      // retry until healthy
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

  async waitFor(predicateJs, timeoutMs = 20000) {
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
  const t0 = Date.now();

  const serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'CATALOG_10K_TEST_SECRET_MIN_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    await waitForHttp(`${baseUrl}/api/health`);
    const bootMs = Date.now() - t0;
    console.log(`[INFO] Cold server + 10,000+ multi-store SQLite seed booted in ${bootMs}ms`);

    // 1. Global Master Directory must expose 10,000+ items
    const masterRes = await fetch(`${baseUrl}/api/tenant/master-medicines`);
    assert.equal(masterRes.status, 200);
    const masterList = await masterRes.json();
    assert.ok(Array.isArray(masterList) && masterList.length >= 10000, `Expected >=10000 master products, got ${masterList?.length}`);

    // 2. Retail Store has 10,000+ items across Standard, Generic, Syrup, Cosmetic, Cold Drink, Balm & Surgical
    const retailLogin = await (await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    })).json();
    assert.equal(retailLogin.success, true);

    const retailHeaders = { Authorization: `Bearer ${retailLogin.token}` };
    const medsRes = await fetch(`${baseUrl}/api/medicines`, { headers: retailHeaders });
    assert.equal(medsRes.status, 200);
    const retailMeds = await medsRes.json();
    assert.ok(retailMeds.length >= 10000, `Expected >=10000 retail products, got ${retailMeds.length}`);

    const countByMatch = (fn) => retailMeds.filter(fn).length;
    const genericCount = countByMatch((m) => m.name.toLowerCase().includes('generic'));
    const standardTabCount = countByMatch((m) => !m.name.toLowerCase().includes('generic') && (m.name.includes('Tablet') || m.name.includes('Capsule')));
    const syrupCount = countByMatch((m) => /(syrup|suspension|solution|gel|drops|elixir|linctus)/i.test(`${m.name} ${m.unit || ''}`));
    const cosmeticCount = countByMatch((m) => m.category === 'Cosmetics & Beauty');
    const shampooCount = countByMatch((m) => m.category === 'Shampoo & Hair Care');
    const coldDrinkCount = countByMatch((m) => m.category === 'Cold Drinks & Beverages');
    const balmCount = countByMatch((m) => m.category === 'Balm, Rubs & Pain Relief');
    const hygieneCount = countByMatch((m) => m.category === 'Sanitary Pads & Hygiene');

    assert.ok(genericCount >= 3500, `Expected >=3500 Generic medicines/tablets, got ${genericCount}`);
    assert.ok(standardTabCount >= 4000, `Expected >=4000 Standard tablets/capsules, got ${standardTabCount}`);
    assert.ok(syrupCount >= 700, `Expected >=700 Syrups & Suspensions, got ${syrupCount}`);
    assert.ok(cosmeticCount >= 400, `Expected >=400 Cosmetics & Face Washes, got ${cosmeticCount}`);
    assert.ok(shampooCount >= 250, `Expected >=250 Shampoo & Hair Care packs, got ${shampooCount}`);
    assert.ok(coldDrinkCount >= 200, `Expected >=200 Cold Drinks & Beverages, got ${coldDrinkCount}`);
    assert.ok(balmCount >= 50, `Expected >=50 Balms & Pain Relief, got ${balmCount}`);
    assert.ok(hygieneCount >= 50, `Expected >=50 Sanitary Pads & Hygiene, got ${hygieneCount}`);

    // 3. POS Instant Search works across Pune Tab-10 Regulars, Generic, Standard, Syrup, Shampoo/Face Wash (Small to Big), Cold Drink & Pharma Company
    for (const q of [
      'Coca-Cola',
      'Generic',
      'Lakme',
      'Ascoril',
      'Zandu Balm',
      'Jan Aushadhi',
      'Dolo 650',
      'Zerodol-P',
      'Kailas Jeevan',
      'Pan 40',
      'Head & Shoulders',
      'Clean & Clear',
      '10 Tab',
      'Sachet',
      '1000ml'
    ]) {
      const searchRes = await fetch(`${baseUrl}/api/pos/search?q=${encodeURIComponent(q)}`, { headers: retailHeaders });
      assert.equal(searchRes.status, 200);
      const hits = await searchRes.json();
      assert.ok(Array.isArray(hits) && hits.length > 0, `POS search must return active stocked matches for "${q}"`);
      assert.ok(hits[0].currentStock > 0, `Default product "${hits[0].name}" must have active opening stock`);
    }

    // 4. Wholesale Store ALSO has 10,000+ products
    const distLogin = await (await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    })).json();
    assert.equal(distLogin.success, true);
    const distMeds = await (await fetch(`${baseUrl}/api/medicines`, {
      headers: { Authorization: `Bearer ${distLogin.token}` }
    })).json();
    assert.ok(distMeds.length >= 10000, `Expected >=10000 wholesale products, got ${distMeds.length}`);

    // 5. Newly Registered Store receives 10,000+ products automatically
    const regInit = await (await fetch(`${baseUrl}/api/tenant/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pharmacyName: 'New Shivneri Medical Store',
        businessType: 'RETAIL_PHARMACY',
        ownerName: 'Mahesh Kulkarni',
        email: 'mahesh@shivnerimedical.in',
        phone: '+91 98220 33445',
        password: 'Password@2027'
      })
    })).json();
    assert.equal(regInit.requiresOtp, true);
    const regDone = await (await fetch(`${baseUrl}/api/tenant/register/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: regInit.sessionId, otp: regInit.demoOtp })
    })).json();
    assert.equal(regDone.success, true);

    const newStoreLogin = await (await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'mahesh@shivnerimedical.in', password: 'Password@2027' })
    })).json();
    const newStoreMeds = await (await fetch(`${baseUrl}/api/medicines`, {
      headers: { Authorization: `Bearer ${newStoreLogin.token}` }
    })).json();
    assert.ok(newStoreMeds.length >= 10000, `Newly registered store must start with >=10000 products, got ${newStoreMeds.length}`);

    // 5b. Bulk Master Import & 1-Click Default Catalog Sync API Verification
    const sampleMaster = masterList[Math.min(600, masterList.length - 1)];
    const matchingRetailMed = retailMeds.find((m) => m.name === sampleMaster.name);
    assert.ok(matchingRetailMed, 'Sample master product must exist in default seeded retail catalog');
    const delRes = await fetch(`${baseUrl}/api/medicines/${matchingRetailMed.id}`, {
      method: 'DELETE',
      headers: retailHeaders
    });
    assert.equal(delRes.status, 200, 'Deleting unused medicine should succeed cleanly');

    const bulkImportRes = await fetch(`${baseUrl}/api/tenant/import-master-bulk`, {
      method: 'POST',
      headers: { ...retailHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ masterMedicineIds: [sampleMaster.id], openingQty: 40 })
    });
    assert.equal(bulkImportRes.status, 201);
    const bulkImportJson = await bulkImportRes.json();
    assert.equal(bulkImportJson.success, true);
    assert.equal(bulkImportJson.addedCount, 1, `Bulk import should restore 1 deleted medicine, got ${bulkImportJson.addedCount}`);

    const syncRes = await fetch(`${baseUrl}/api/tenant/seed-default-catalog`, {
      method: 'POST',
      headers: { ...retailHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ productType: 'ALL', openingQty: 50 })
    });
    assert.equal(syncRes.status, 200);
    const syncJson = await syncRes.json();
    assert.equal(syncJson.success, true);
    assert.ok(syncJson.totalCount >= 13600, `Expected >=13600 synced catalog items, got ${syncJson.totalCount}`);

    console.log(
      `[PASS] API Catalog Check: Total=${retailMeds.length}, StandardTabs=${standardTabCount}, Generic=${genericCount}, Syrups=${syrupCount}, Cosmetics=${cosmeticCount}, ColdDrinks=${coldDrinkCount}`
    );

    // 6. Headless Chrome UI Performance & Pagination Check on Medicine Master + Inventory + POS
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
      cdp = new SimpleCdp(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');

      await cdp.waitFor(`(document.body?.textContent || '').includes('Medical Store Sign In')`, 15000);
      await cdp.eval(`(() => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        setVal(document.querySelector('input[type="text"]'), 'admin@apexcare.com');
        setVal(document.querySelector('input[type="password"]'), 'Pharma@2026');
        document.querySelector('button[type="submit"]').click();
        return true;
      })()`);
      await cdp.waitFor(`Boolean(document.querySelector('aside'))`, 30000);

      // Navigate to Medicine Master and verify paginated render + Generic / Cosmetics / Cold Drinks pills
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('aside nav button')).find(b => (b.textContent || '').includes('Medicine Master'));
        btn.click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Generic Tablets & Meds')`, 30000);
      await cdp.waitFor(`document.querySelectorAll('tbody tr').length > 0 && !(document.body?.textContent || '').includes('Loading Store Inventory')`, 30000);

      const medUiStats = await cdp.eval(`({
        renderedRows: document.querySelectorAll('tbody tr').length,
        hasPagination: (document.body?.textContent || '').includes('Page 1 /'),
        totalText: (Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('All Products ('))?.textContent || '').trim()
      })`);
      assert.equal(medUiStats.renderedRows, 50, `Medicine Master must paginate cleanly at 50 rows/page, got ${medUiStats.renderedRows}`);
      assert.equal(medUiStats.hasPagination, true);

      // Click Generic Tablets & Meds filter
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Generic Tablets & Meds'));
        btn.click();
        return true;
      })()`);
      await new Promise((r) => setTimeout(r, 200));
      const genericUi = await cdp.eval(`document.querySelector('tbody')?.textContent || ''`);
      assert.equal(genericUi.toLowerCase().includes('generic'), true, 'Generic filter must display Generic Tablets');

      // Click Cold Drinks & ORS filter
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Cold Drinks & ORS'));
        btn.click();
        return true;
      })()`);
      await new Promise((r) => setTimeout(r, 200));
      const coldDrinkUi = await cdp.eval(`document.querySelector('tbody')?.textContent || ''`);
      assert.equal(/Coca-Cola|Sprite|Thums Up|Red Bull|ORSL|Bisleri|Maaza/i.test(coldDrinkUi), true, 'Cold Drinks filter must show Beverages');

      // Click Cosmetics & Care filter
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Cosmetics & Care'));
        btn.click();
        return true;
      })()`);
      await new Promise((r) => setTimeout(r, 200));
      const cosUi = await cdp.eval(`document.querySelector('tbody')?.textContent || ''`);
      assert.equal(/Lakme|Nivea|Ponds|Himalaya|Garnier|Cetaphil|Vaseline|Mamaearth/i.test(cosUi), true, 'Cosmetics filter must show Cosmetics');

      // Open Global Master Product Directory Studio (Pro Modal) and verify segment filters + pagination
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Import from Directory'));
        btn.click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Global Master Product Directory') && (document.body?.textContent || '').includes('Verified Products')`, 15000);
      await cdp.eval(`(() => {
        const modal = document.querySelector('div.fixed');
        const btn = Array.from(modal.querySelectorAll('button')).find(b => (b.textContent || '').includes('Generic Tablets & Meds'));
        btn.click();
        return true;
      })()`);
      await cdp.waitFor(`(() => {
        const modal = document.querySelector('div.fixed');
        const txt = modal?.textContent || '';
        return txt.includes('GENERIC') && txt.includes('directory products');
      })()`, 10000);
      const modalStats = await cdp.eval(`(() => {
        const modal = document.querySelector('div.fixed');
        const txt = modal?.textContent || '';
        return {
          hasInStoreCount: txt.includes('In Store:'),
          hasDirectoryFooter: txt.includes('directory products'),
          hasGenericBadge: txt.includes('GENERIC')
        };
      })()`);
      assert.equal(modalStats.hasInStoreCount, true);
      assert.equal(modalStats.hasDirectoryFooter, true);
      assert.equal(modalStats.hasGenericBadge, true);
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Close Directory'));
        btn.click();
        return true;
      })()`);
      await new Promise((r) => setTimeout(r, 200));

      // Navigate to Inventory & Stock and confirm smooth 50-row paginated load
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('aside nav button')).find(b => (b.textContent || '').includes('Inventory & Stock'));
        btn.click();
        return true;
      })()`);
      await cdp.waitFor(`(document.body?.textContent || '').includes('Showing 1') && document.querySelectorAll('tbody tr').length === 50`, 20000);

      console.log(`[PASS] UI Pagination, Pro Directory Modal & Filter Check: ${medUiStats.totalText}, Generic/Cosmetic/ColdDrink tabs & Inventory pagination passed cleanly!`);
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
