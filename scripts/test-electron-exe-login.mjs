// PHARMA SEVEN - Windows Desktop (.EXE) Cloud Proxy & Login End-to-End Verification
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  buildCloudProxyHeaders,
  isAuthCloudRequiredPath,
  shouldUseOtaBundle
} = require(path.resolve('electron/desktop-proxy-helpers.cjs'));

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-exe-login-'));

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
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function readReqBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', () => resolve(Buffer.alloc(0)));
  });
}

function runUnitChecks() {
  // 1. Header sanitizer removes loopback Origin/Referer/Sec-Fetch-* while preserving app headers
  const sanitized = buildCloudProxyHeaders({
    host: '127.0.0.1:5177',
    origin: 'http://127.0.0.1:5177',
    referer: 'http://127.0.0.1:5177/',
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'content-length': '123',
    'accept-encoding': 'gzip, deflate',
    connection: 'keep-alive',
    'content-type': 'application/json',
    authorization: 'Bearer test-jwt',
    'x-tenant-id': 'TNT-RETAIL-001'
  });

  assert.equal('origin' in sanitized, false, 'origin must be stripped from Electron proxy headers');
  assert.equal('referer' in sanitized, false, 'referer must be stripped from Electron proxy headers');
  assert.equal('host' in sanitized, false, 'host must be stripped from Electron proxy headers');
  assert.equal('sec-fetch-site' in sanitized, false, 'sec-fetch-site must be stripped');
  assert.equal(sanitized['content-type'], 'application/json');
  assert.equal(sanitized.authorization, 'Bearer test-jwt');
  assert.equal(sanitized['x-tenant-id'], 'TNT-RETAIL-001');

  // 2. Auth route detector
  assert.equal(isAuthCloudRequiredPath('/api/auth/login'), true);
  assert.equal(isAuthCloudRequiredPath('/api/super-admin/auth/login'), true);
  assert.equal(isAuthCloudRequiredPath('/api/sub-admin/auth/login'), true);
  assert.equal(isAuthCloudRequiredPath('/api/pos/checkout'), false);

  // 3. Stale OTA cache invalidation on reinstalled EXE at same semver
  const otaDir = path.join(tmpRoot, 'ota-dist');
  const bundledDir = path.join(tmpRoot, 'bundled-dist');
  fs.mkdirSync(otaDir, { recursive: true });
  fs.mkdirSync(bundledDir, { recursive: true });
  fs.writeFileSync(path.join(otaDir, 'index.html'), '<html>old ota</html>');
  fs.writeFileSync(path.join(bundledDir, 'index.html'), '<html>new exe bundled</html>');

  const cmp = (a, b) => a.localeCompare(b, undefined, { numeric: true });
  assert.equal(
    shouldUseOtaBundle({
      meta: {
        baseAppVersion: '1.0.0',
        webBundleHash: 'ota-hash-1',
        baseBundledHash: 'old-exe-bundle-hash'
      },
      appVersion: '1.0.0',
      bundledDistDir: bundledDir,
      bundledHash: 'new-reinstalled-exe-hash',
      otaDistDir: otaDir,
      compareSemver: cmp
    }),
    false,
    'Reinstalled EXE with new client/dist hash must override stale same-version OTA bundle'
  );

  assert.equal(
    shouldUseOtaBundle({
      meta: {
        baseAppVersion: '1.0.0',
        webBundleHash: 'ota-hash-2',
        baseBundledHash: 'current-exe-hash'
      },
      appVersion: '1.0.0',
      bundledDistDir: bundledDir,
      bundledHash: 'current-exe-hash',
      otaDistDir: otaDir,
      compareSemver: cmp
    }),
    true,
    'Matching baseBundledHash OTA update must still activate cleanly'
  );

  // 4. Anti-downgrade guard: stamped newer EXE must reject older/unstamped Cloud OTA even with same baseBundledHash
  fs.writeFileSync(path.join(bundledDir, '.ph7-build.json'), JSON.stringify({ builtAtMs: 2000000 }));
  assert.equal(
    shouldUseOtaBundle({
      meta: {
        baseAppVersion: '1.0.0',
        webBundleHash: 'stale-cloud-hash',
        baseBundledHash: 'current-exe-hash',
        webBundleBuiltAtMs: 1000000
      },
      appVersion: '1.0.0',
      bundledDistDir: bundledDir,
      bundledHash: 'current-exe-hash',
      otaDistDir: otaDir,
      compareSemver: cmp
    }),
    false,
    'Newer stamped EXE must reject older Cloud OTA bundle'
  );
  assert.equal(
    shouldUseOtaBundle({
      meta: {
        baseAppVersion: '1.0.0',
        webBundleHash: 'newer-cloud-hash',
        baseBundledHash: 'current-exe-hash',
        webBundleBuiltAtMs: 3000000
      },
      appVersion: '1.0.0',
      bundledDistDir: bundledDir,
      bundledHash: 'current-exe-hash',
      otaDistDir: otaDir,
      compareSemver: cmp
    }),
    true,
    'Newer Cloud OTA bundle timestamp must activate cleanly over EXE'
  );

  console.log('[PASS] Unit checks: proxy header sanitization, auth route detection, and stale OTA invalidation');
}

async function run() {
  runUnitChecks();

  const dataDir = path.join(tmpRoot, 'server-data');
  fs.mkdirSync(dataDir, { recursive: true });

  // Bootstrap SQLite schema + seed in test mode first
  const seedPort = await getFreePort();
  let serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(seedPort),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'EXE_TEST_JWT_SECRET_WITH_AT_LEAST_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  try {
    await waitForHttp(`http://127.0.0.1:${seedPort}/api/health`);
  } finally {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 600));
  }

  // Start production-mode Cloud backend
  const cloudPort = await getFreePort();
  serverProc = spawn(process.execPath, [path.resolve('backend/dist/src/main.js')], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(cloudPort),
      DB_TYPE: 'sqlite',
      PHARMA_DATA_DIR: dataDir,
      PHARMA_DESKTOP_MODE: '1',
      JWT_SECRET: 'EXE_TEST_JWT_SECRET_WITH_AT_LEAST_32_CHARS_2026'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  // Start a mock HTML-502 waking-up server to verify auth proxy HTML guard
  const wakePort = await getFreePort();
  const wakeSrv = http.createServer((_req, res) => {
    res.writeHead(502, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<html><body><h1>502 Bad Gateway</h1></body></html>');
  });
  await new Promise((resolve) => wakeSrv.listen(wakePort, '127.0.0.1', resolve));

  // Track whether forwarded headers reaching Cloud EVER contain origin or referer
  const observedUpstreamHeaders = [];
  const spyCloudPort = await getFreePort();
  const spySrv = http.createServer(async (req, res) => {
    observedUpstreamHeaders.push({ url: req.url, headers: { ...req.headers } });
    const body = await readReqBody(req);
    const hdrs = { ...req.headers };
    delete hdrs.host;
    delete hdrs['content-length'];
    const upstream = await fetch(`http://127.0.0.1:${cloudPort}${req.url}`, {
      method: req.method,
      headers: hdrs,
      body: body.length > 0 ? body : undefined
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      'content-type': upstream.headers.get('content-type') || 'application/json'
    });
    res.end(buf);
  });
  await new Promise((resolve) => spySrv.listen(spyCloudPort, '127.0.0.1', resolve));

  // Local Electron proxy shell server matching electron/main.cjs
  const shellPort = await getFreePort();
  const clientDistDir = path.resolve('client/dist');
  let targetCloudBase = `http://127.0.0.1:${spyCloudPort}`;
  const mimeMap = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
  };

  const shellSrv = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${shellPort}`);
    if (reqUrl.pathname.startsWith('/api')) {
      const bodyBuf = ['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase())
        ? undefined
        : await readReqBody(req);
      const isAuthRoute = isAuthCloudRequiredPath(reqUrl.pathname);
      try {
        const forwardHeaders = buildCloudProxyHeaders(req.headers);
        const cloudRes = await fetch(`${targetCloudBase}${reqUrl.pathname}${reqUrl.search}`, {
          method: req.method,
          headers: forwardHeaders,
          body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined
        });
        const resCt = cloudRes.headers.get('content-type') || 'application/json';
        const rawBuf = Buffer.from(await cloudRes.arrayBuffer());
        if (isAuthRoute && cloudRes.status >= 500 && !resCt.toLowerCase().includes('application/json')) {
          res.writeHead(503, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              error: 'CLOUD_AUTH_WAKING_UP',
              message: `Cloud ERP authentication server is waking up (HTTP ${cloudRes.status}).`
            })
          );
          return;
        }
        res.writeHead(cloudRes.status, { 'content-type': resCt });
        res.end(rawBuf);
        return;
      } catch {
        if (isAuthRoute) {
          res.writeHead(503, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              error: 'CLOUD_AUTH_UNREACHABLE',
              message: 'Unable to reach PHARMA SEVEN Cloud server.'
            })
          );
          return;
        }
        res.writeHead(503, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'OFFLINE_RESTRICTED_DESKTOP_POS_ONLY' }));
        return;
      }
    }

    const cleanRel = decodeURIComponent(reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname).replace(/^\/+/, '');
    let filePath = path.join(clientDistDir, cleanRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(clientDistDir, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': mimeMap[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  await new Promise((resolve) => shellSrv.listen(shellPort, '127.0.0.1', resolve));

  try {
    const cloudBase = `http://127.0.0.1:${cloudPort}`;
    const shellBase = `http://127.0.0.1:${shellPort}`;
    await waitForHttp(`${cloudBase}/api/health`);

    // A. Direct production CORS check with desktop shell origin (http://127.0.0.1:5177)
    const directRes = await fetch(`${cloudBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1:5177',
        Referer: 'http://127.0.0.1:5177/'
      },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(directRes.status, 200, `Expected 200 for desktop loopback Origin against NODE_ENV=production, got ${directRes.status}`);
    const directData = await directRes.json();
    assert.equal(directData.success, true);
    console.log('[PASS] Production CORS accepts loopback desktop Origin http://127.0.0.1:5177 cleanly');

    // B. Electron shell proxy call with simulated Chromium Origin + Referer -> must strip them before Cloud
    const proxyRetailRes = await fetch(`${shellBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: `http://127.0.0.1:${shellPort}`,
        Referer: `http://127.0.0.1:${shellPort}/`,
        'Sec-Fetch-Site': 'same-origin'
      },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(proxyRetailRes.status, 200, 'Proxied EXE Retail login must succeed');
    const proxyRetailData = await proxyRetailRes.json();
    assert.equal(proxyRetailData.success, true);

    const lastObserved = observedUpstreamHeaders.at(-1)?.headers || {};
    assert.equal('origin' in lastObserved, false, 'Cloud upstream must NOT receive loopback Origin from EXE proxy');
    assert.equal('referer' in lastObserved, false, 'Cloud upstream must NOT receive loopback Referer from EXE proxy');
    console.log('[PASS] EXE proxy Retail login succeeded & upstream never received Origin/Referer');

    // C. Proxied EXE Wholesale B2B login
    const proxyWsRes = await fetch(`${shellBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: `http://127.0.0.1:${shellPort}`
      },
      body: JSON.stringify({ identifier: 'wholesale@pharmaseven.com', password: 'Pharma@2026' })
    });
    assert.equal(proxyWsRes.status, 200, 'Proxied EXE Wholesale B2B login must succeed');
    const proxyWsData = await proxyWsRes.json();
    assert.equal(proxyWsData.success, true);
    assert.equal(proxyWsData.tenant?.businessType, 'WHOLESALE_DISTRIBUTOR');
    console.log('[PASS] EXE proxy Wholesale B2B login succeeded (WHOLESALE_DISTRIBUTOR)');

    // D. Wrong credentials must pass through real 401 message (not masked as offline)
    const badRes = await fetch(`${shellBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: `http://127.0.0.1:${shellPort}`
      },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'WrongPassword!' })
    });
    assert.equal(badRes.status, 401);
    const badData = await badRes.json();
    assert.equal(Boolean(badData.message), true);
    console.log('[PASS] Wrong password via EXE proxy returns exact 401 message');

    // E. Upstream Render HTML 502 wakeup -> EXE proxy returns JSON 503 CLOUD_AUTH_WAKING_UP (not HTML / OFFLINE POS)
    targetCloudBase = `http://127.0.0.1:${wakePort}`;
    const wakeRes = await fetch(`${shellBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@apexcare.com', password: 'Pharma@2026' })
    });
    assert.equal(wakeRes.status, 503);
    const wakeData = await wakeRes.json();
    assert.equal(wakeData.error, 'CLOUD_AUTH_WAKING_UP');
    console.log('[PASS] Upstream 502 HTML wakeup returns structured CLOUD_AUTH_WAKING_UP JSON to UI');
  } finally {
    shellSrv.close();
    spySrv.close();
    wakeSrv.close();
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      serverProc.once('exit', done);
      try {
        serverProc.kill();
      } catch {
        done();
      }
      setTimeout(done, 1500);
    });
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      // ignore lingering Windows SQLite file lock after process exit
    }
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  process.exit(1);
});
