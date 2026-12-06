// PHARMA SEVEN – Automated End-to-End CI/CD, Secure Update Server & Auto-Updater Test Suite
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validateMigrations } from './check-prisma-migrations.mjs';

const require = createRequire(import.meta.url);
const updater = require('../electron/updater.cjs');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p7-ci-suite-'));
const results = [];

function pass(name, detail = '') {
  results.push({ name, status: 'PASSED', detail });
  console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function runTests() {
  console.log('========================================================================');
  console.log('PHARMA SEVEN – Enterprise CI/CD & Auto-Update Security Test Suite');
  console.log('========================================================================');

  // TEST 1: Prisma Migration Safety Validator
  {
    const realMig = validateMigrations(path.join(process.cwd(), 'backend', 'prisma', 'migrations'));
    assert.ok(realMig.checkedFiles >= 2, 'Expected >= 2 SQL migration files');
    assert.equal(realMig.violations.length, 0, 'Production migrations must have zero destructive SQL');

    const badMigDir = path.join(tmpRoot, 'bad-migrations', '001_drop');
    fs.mkdirSync(badMigDir, { recursive: true });
    fs.writeFileSync(path.join(badMigDir, 'migration.sql'), 'DROP TABLE "Tenant";\n', 'utf8');
    const badCheck = validateMigrations(path.join(tmpRoot, 'bad-migrations'));
    assert.equal(badCheck.violations.length, 1, 'Migration guard must block DROP TABLE');
    pass('1. Prisma Non-Destructive Migration Guard', `${realMig.checkedFiles} SQL file(s) clean; DROP TABLE blocked`);
  }

  // TEST 2: Cryptographic Ed25519 Manifest Signing, Pin Verification & Tamper Rejection
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const wrongKeys = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });

  const sampleExeBuf = Buffer.concat([Buffer.from('MZ\x90\x00', 'binary'), crypto.randomBytes(128 * 1024)]);
  const sampleExeSha = crypto.createHash('sha256').update(sampleExeBuf).digest('hex').toLowerCase();

  const manifestObj = updater.buildCanonicalManifest({
    version: '1.1.0',
    channel: 'STABLE',
    previousSupportedVersion: '1.0.0',
    minSupportedVersion: '1.0.0',
    releaseDate: '2026-12-06',
    title: 'PHARMA SEVEN v1.1.0 Security & Sync Release',
    downloadUrl: 'http://127.0.0.1/api/updates/windows/download/1.1.0',
    checksumSha256: sampleExeSha,
    fileSizeBytes: sampleExeBuf.length,
    mandatory: false,
    isRollback: false,
    releaseNotes: {
      features: ['Full-screen POS terminal'],
      fixes: ['Notification auto-close'],
      performance: ['Sub-second SSE sync'],
      security: ['Ed25519 signed manifests']
    }
  });
  const validSig = crypto.sign(null, Buffer.from(updater.serializeCanonicalManifest(manifestObj), 'utf8'), crypto.createPrivateKey(privateKey)).toString('base64');

  {
    const ok = updater.verifyManifestSignature(
      { manifest: manifestObj, signature: validSig, publicKeyPem: publicKey },
      { pinnedPublicKeyPem: publicKey, requireSigned: true }
    );
    assert.equal(ok.valid, true);
    assert.equal(ok.signed, true);

    // Tamper downloadUrl -> must fail signature!
    const tampered = { ...manifestObj, downloadUrl: 'https://evil.example.com/trojan.exe' };
    const badSig = updater.verifyManifestSignature(
      { manifest: tampered, signature: validSig, publicKeyPem: publicKey },
      { pinnedPublicKeyPem: publicKey, requireSigned: true }
    );
    assert.equal(badSig.valid, false);
    assert.equal(badSig.code, 'INVALID_MANIFEST_SIGNATURE');

    // Unsigned manifest -> must fail!
    const unsigned = updater.verifyManifestSignature({ manifest: manifestObj, publicKeyPem: publicKey }, { requireSigned: true });
    assert.equal(unsigned.valid, false);
    assert.equal(unsigned.code, 'UNSIGNED_MANIFEST');

    // Wrong public key -> must fail key pinning!
    const wrongPin = updater.verifyManifestSignature(
      { manifest: manifestObj, signature: validSig, publicKeyPem: wrongKeys.publicKey },
      { pinnedPublicKeyPem: publicKey, requireSigned: true }
    );
    assert.equal(wrongPin.valid, false);
    assert.equal(wrongPin.code, 'KEY_PIN_MISMATCH');

    pass('2. Signed Manifest Verification & Invalid/Unsigned Signature Rejection', 'Ed25519 tamper & key pin checks verified');
  }

  // TEST 3: Minimum Supported Version & Downgrade Protection
  {
    const enforceOld = updater.validateUpgradePolicy({
      currentVersion: '0.9.5',
      manifest: { version: '1.1.0', minSupportedVersion: '1.0.0', mandatory: false, isRollback: false }
    });
    assert.equal(enforceOld.allowed, true);
    assert.equal(enforceOld.forceUpgradeRequired, true);
    assert.equal(enforceOld.mandatory, true);

    const blockedDowngrade = updater.validateUpgradePolicy({
      currentVersion: '2.0.0',
      manifest: { version: '1.1.0', minSupportedVersion: '1.0.0', isRollback: false }
    });
    assert.equal(blockedDowngrade.allowed, false);
    assert.equal(blockedDowngrade.code, 'DOWNGRADE_BLOCKED');

    const signedRollback = updater.validateUpgradePolicy({
      currentVersion: '2.0.0',
      manifest: { version: '1.1.0', minSupportedVersion: '1.0.0', isRollback: true }
    });
    assert.equal(signedRollback.allowed, true);
    assert.equal(signedRollback.isRollback, true);
    pass('3. Min Supported Version & Anti-Downgrade Policy', 'Mandatory min version + rollback override enforced');
  }

  // TEST 4: Interrupted Download Resume (HTTP 206 Partial Content) & SHA-256 Mismatch Rejection
  {
    let rangeHeaderSeen = null;
    const dlServer = http.createServer((req, res) => {
      if (req.url === '/corrupt.exe') {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': sampleExeBuf.length });
        const broken = Buffer.from(sampleExeBuf);
        broken[broken.length - 10] ^= 0xff;
        return res.end(broken);
      }
      const range = req.headers.range;
      if (range && range.startsWith('bytes=')) {
        rangeHeaderSeen = range;
        const start = parseInt(range.replace('bytes=', '').split('-')[0], 10);
        const slice = sampleExeBuf.subarray(start);
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${sampleExeBuf.length - 1}/${sampleExeBuf.length}`,
          'Content-Length': slice.length,
          'Accept-Ranges': 'bytes'
        });
        return res.end(slice);
      }
      res.writeHead(200, { 'Content-Length': sampleExeBuf.length, 'Accept-Ranges': 'bytes' });
      return res.end(sampleExeBuf);
    });

    await new Promise((r) => dlServer.listen(0, '127.0.0.1', r));
    const dlPort = dlServer.address().port;

    try {
      const cacheDir = path.join(tmpRoot, 'dl-cache');
      fs.mkdirSync(cacheDir, { recursive: true });
      const partPath = path.join(cacheDir, 'setup.part');
      const finalPath = path.join(cacheDir, 'setup.exe');
      // Pre-seed interrupted partial download (first 40,000 bytes)
      fs.writeFileSync(partPath, sampleExeBuf.subarray(0, 40000));

      const resumedRes = await updater.resumableDownloadFile({
        url: `http://127.0.0.1:${dlPort}/setup.exe`,
        destPartPath: partPath,
        finalPath,
        expectedSha256: sampleExeSha
      });
      assert.equal(rangeHeaderSeen, 'bytes=40000-');
      assert.equal(resumedRes.resumed, true);
      assert.equal(resumedRes.sha256, sampleExeSha);
      assert.equal(resumedRes.sizeBytes, sampleExeBuf.length);

      // Corrupt checksum test
      await assert.rejects(
        () =>
          updater.resumableDownloadFile({
            url: `http://127.0.0.1:${dlPort}/corrupt.exe`,
            destPartPath: path.join(cacheDir, 'corrupt.part'),
            finalPath: path.join(cacheDir, 'corrupt.exe'),
            expectedSha256: sampleExeSha
          }),
        (err) => err?.code === 'CHECKSUM_MISMATCH'
      );
      pass('4. Resumable Range Download & SHA-256 Tamper Rejection', 'Resumed from 40KB via HTTP 206 & rejected altered bytes');
    } finally {
      dlServer.close();
    }
  }

  // TEST 5: Crash-Guard Auto-Rollback & SQLite Data Preservation
  {
    const dataDir = path.join(tmpRoot, 'desktop-data');
    const dbDir = path.join(dataDir, 'db');
    const otaDist = path.join(dataDir, 'ota-ui', 'dist');
    fs.mkdirSync(dbDir, { recursive: true });
    fs.mkdirSync(otaDist, { recursive: true });

    const emergencyDbMarker = 'PHARMA7_ENCRYPTED_OFFLINE_BILL_ROW_#991';
    fs.writeFileSync(path.join(dbDir, 'pharmaseven_emergency.db'), emergencyDbMarker, 'utf8');
    fs.writeFileSync(path.join(otaDist, 'index.html'), '<h1>v1.0.0 STABLE</h1>', 'utf8');
    fs.writeFileSync(path.join(dataDir, 'ota-ui', 'ota-meta.json'), JSON.stringify({ installedVersion: '1.0.0' }), 'utf8');

    // Prepare rollback checkpoint for upgrade 1.0.0 -> 1.1.0, then deploy broken 1.1.0
    updater.prepareRollbackCheckpoint(dataDir, {
      fromVersion: '1.0.0',
      toVersion: '1.1.0',
      mode: 'OTA_CLOUD_BUNDLE',
      webBundleHash: 'abc123'
    });
    fs.writeFileSync(path.join(otaDist, 'index.html'), '<h1>BROKEN_v1.1.0</h1>', 'utf8');
    fs.writeFileSync(path.join(dataDir, 'ota-ui', 'ota-meta.json'), JSON.stringify({ installedVersion: '1.1.0' }), 'utf8');

    // Simulate 2 failed startups -> 3rd triggers automatic crash-guard rollback!
    assert.equal(updater.evaluateStartupCrashGuard(dataDir, { maxFailedAttempts: 2 }).rolledBack, false);
    assert.equal(updater.evaluateStartupCrashGuard(dataDir, { maxFailedAttempts: 2 }).rolledBack, false);
    const rb = updater.evaluateStartupCrashGuard(dataDir, { maxFailedAttempts: 2 });
    assert.equal(rb.rolledBack, true);
    assert.equal(rb.restoredVersion, '1.0.0');

    // Verify stable UI restored AND SQLite DB untouched!
    assert.equal(fs.readFileSync(path.join(otaDist, 'index.html'), 'utf8'), '<h1>v1.0.0 STABLE</h1>');
    assert.equal(fs.readFileSync(path.join(dbDir, 'pharmaseven_emergency.db'), 'utf8'), emergencyDbMarker);

    const history = updater.readUpdateHistory(dataDir);
    assert.ok(history.some((h) => h.status === 'ROLLED_BACK'), 'Rollback recorded in update-history.json');

    // Also test healthy boot confirmation
    updater.prepareRollbackCheckpoint(dataDir, { fromVersion: '1.0.0', toVersion: '1.0.2', mode: 'OTA_CLOUD_BUNDLE' });
    const conf = updater.confirmUpdateHealthy(dataDir);
    assert.equal(conf.confirmed, true);
    assert.ok(updater.readUpdateHistory(dataDir).some((h) => h.status === 'INSTALLED' && h.toVersion === '1.0.2'));
    pass('5. Crash-Guard Auto-Rollback, History & SQLite Data Preservation', 'Restored v1.0.0 & preserved SQLite vault 100%');
  }

  // TEST 6: Real Backend UpdatesService (SQLite Embedded Bootstrap + Signed API + Approval + Rollback + Multi-Client Telemetry)
  {
    const apiDataDir = path.join(tmpRoot, 'backend-sqlite-data');
    fs.mkdirSync(apiDataDir, { recursive: true });
    process.env.PHARMA_DATA_DIR = apiDataDir;
    process.env.DB_TYPE = 'sqlite';
    process.env.UPDATE_MANIFEST_PRIVATE_KEY = privateKey;
    process.env.UPDATE_MANIFEST_PUBLIC_KEY = publicKey;
    const { ensureSqliteDatabaseReady } = require('../backend/dist/src/prisma/sqlite-bootstrap.js');
    const sqliteDbFile = path.join(apiDataDir, 'db', 'pharmaseven.db');
    fs.mkdirSync(path.dirname(sqliteDbFile), { recursive: true });
    process.env.SQLITE_DATABASE_URL = `file:${sqliteDbFile.replace(/\\/g, '/')}`;
    const boot = ensureSqliteDatabaseReady(sqliteDbFile, apiDataDir);
    assert.equal(boot.integrityStatus, 'OK');
    assert.ok(boot.appliedMigrations >= 3, `Expected >= 3 migrations applied (got ${boot.appliedMigrations})`);

    const { PrismaClient: SqlitePrismaClient } = require('../backend/node_modules/@prisma/sqlite-client');
    const prisma = new SqlitePrismaClient({
      datasources: { db: { url: process.env.SQLITE_DATABASE_URL } }
    });
    await prisma.$connect();

    const { UpdatesService } = require('../backend/dist/src/modules/updates/updates.service.js');
    const mockSyncService = {
      getDesktopOtaManifest: () => ({ webBundleHash: '', fileCount: 0, totalSizeBytes: 0, files: [] }),
      getLatestDesktopRelease: async () => null
    };
    const svc = new UpdatesService(prisma, mockSyncService);

    try {
      // Publish v1.1.0 with approval workflow required -> should stay PENDING_APPROVAL until approved!
      const staged = await svc.createOrPublishRelease(
        {
          version: '1.1.0',
          channel: 'STABLE',
          title: 'v1.1.0 Approval Test',
          minSupportedVersion: '1.0.0',
          downloadUrl: 'https://github.com/codesseven/PharmaSeven/releases/download/v1.1.0/PharmaSeven_Setup_v1.1.0.exe',
          checksumSha256: sampleExeSha,
          fileSizeBytes: sampleExeBuf.length,
          requiresApproval: true,
          releaseNotes: {
            features: ['POS single-screen lock'],
            fixes: ['Auto-closing notifications'],
            performance: ['Fast SSE delta'],
            security: ['Signed manifests']
          }
        },
        'admin@codesseven.com'
      );
      assert.equal(staged.release.status, 'PENDING_APPROVAL');

      const beforeApprove = await svc.getLatestWindowsRelease({ currentVersion: '1.0.0', channel: 'STABLE' });
      assert.equal(beforeApprove.latestVersion, '1.0.0', 'Unapproved release must not push to clients');

      // Approve release -> clients now receive signed v1.1.0!
      await svc.approveRelease(staged.release.id, 'admin@codesseven.com');
      const afterApprove = await svc.getLatestWindowsRelease({ currentVersion: '1.0.0', channel: 'STABLE' });
      assert.equal(afterApprove.latestVersion, '1.1.0');
      assert.equal(afterApprove.updateAvailable, true);
      const sigOk = updater.verifyManifestSignature(afterApprove, { pinnedPublicKeyPem: publicKey, requireSigned: true });
      assert.equal(sigOk.valid, true, 'Server-returned manifest must pass Ed25519 client verification');

      // Simulate 5 multi-client update telemetry reports concurrently
      await Promise.all([
        svc.recordTelemetry({ deviceId: 'STORE-01', hostname: 'COUNTER-1', fromVersion: '1.0.0', toVersion: '1.1.0', status: 'INSTALLED', progressPercent: 100 }),
        svc.recordTelemetry({ deviceId: 'STORE-02', hostname: 'COUNTER-2', fromVersion: '1.0.0', toVersion: '1.1.0', status: 'FAILED', errorMessage: 'Disk full' }),
        svc.recordTelemetry({ deviceId: 'STORE-03', hostname: 'COUNTER-1', fromVersion: '1.0.0', toVersion: '1.1.0', status: 'ROLLED_BACK', downloadResumed: true }),
        svc.recordTelemetry({ deviceId: 'STORE-04', hostname: 'COUNTER-1', fromVersion: '1.0.0', toVersion: '1.1.0', status: 'BLOCKED_SIGNATURE' }),
        svc.recordTelemetry({ deviceId: 'STORE-05', hostname: 'COUNTER-1', fromVersion: '1.0.0', toVersion: '1.1.0', status: 'BLOCKED_CHECKSUM' })
      ]);

      // Publish v1.2.0 then Rollback to v1.1.0!
      await svc.createOrPublishRelease({ version: '1.2.0', channel: 'STABLE', title: 'v1.2.0 Buggy Build' }, 'admin@codesseven.com');
      await svc.rollbackToRelease(staged.release.id, 'admin@codesseven.com', 'Regression rollback test');

      const afterRollback = await svc.getLatestWindowsRelease({ currentVersion: '1.2.0', channel: 'STABLE' });
      assert.equal(afterRollback.latestVersion, '1.1.0');
      assert.equal(afterRollback.isRollback, true);
      assert.equal(afterRollback.updateAvailable, true);

      const adminOverview = await svc.getAdminOverview();
      assert.equal(adminOverview.currentProductionVersion, 'v1.1.0');
      assert.equal(adminOverview.stats.installed, 1);
      assert.equal(adminOverview.stats.failed, 1);
      assert.equal(adminOverview.stats.rolledBack, 1);
      assert.equal(adminOverview.stats.blockedSecurity, 2);

      pass('6. Secure Update Server + SQLite Migration v3 + Approval/Rollback + Multi-Client Telemetry', `Prod=${adminOverview.currentProductionVersion}, Telemetry=${adminOverview.stats.totalReports} reports`);
    } finally {
      await prisma.$disconnect();
    }
  }

  // TEST 7: Active Billing Busy-Guard Contract Verification
  {
    const mainCjs = fs.readFileSync(path.join(process.cwd(), 'electron', 'main.cjs'), 'utf8');
    const posTsx = fs.readFileSync(path.join(process.cwd(), 'client', 'src', 'pages', 'POSBillingPage.tsx'), 'utf8');
    assert.ok(mainCjs.includes("ipcMain.handle('desktop:set-busy-state'"), 'Electron IPC busy guard missing');
    assert.ok(mainCjs.includes('blockedByActiveTransaction: true'), 'Updater must return blockedByActiveTransaction during billing');
    assert.ok(posTsx.includes("'pharmaseven:transaction-busy'"), 'POSBillingPage must dispatch transaction-busy event');
    pass('7. Active Billing & Transaction Safe-Guard Contract', 'POS cart lock blocks mid-bill restart');
  }

  console.log('------------------------------------------------------------------------');
  console.log(`ALL ${results.length}/${results.length} ENTERPRISE CI/CD & AUTO-UPDATE TESTS PASSED.`);
}

runTests()
  .catch((err) => {
    console.error('[CI-TEST-SUITE] FAILED:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {}
  });
