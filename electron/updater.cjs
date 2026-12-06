// PHARMA SEVEN - Cryptographic Release Manifest Verifier, Resumable Downloader,
// Crash-Guard Auto-Rollback Engine & Local Update History Audit Manager
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

function compareSemver(aStr, bStr) {
  const parse = (v) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(String(n).replace(/[^\d].*$/, ''), 10) || 0);
  const a = parse(aStr);
  const b = parse(bStr);
  for (let i = 0; i < 3; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

function buildCanonicalManifest(input) {
  const cleanVer = String(input?.version || '1.0.0').replace(/^v/i, '').trim();
  const rn = input?.releaseNotes || {};
  return {
    appName: String(input?.appName || 'PHARMA SEVEN'),
    arch: String(input?.arch || 'x64'),
    channel: String(input?.channel || 'STABLE').toUpperCase(),
    checksumSha256: String(input?.checksumSha256 || '').toLowerCase().trim(),
    downloadUrl: String(input?.downloadUrl || '').trim(),
    fileSizeBytes: Number(input?.fileSizeBytes || 0),
    isRollback: Boolean(input?.isRollback),
    mandatory: Boolean(input?.mandatory),
    minSupportedVersion: String(input?.minSupportedVersion || '1.0.0').replace(/^v/i, '').trim(),
    previousSupportedVersion: String(input?.previousSupportedVersion || '1.0.0').replace(/^v/i, '').trim(),
    releaseDate: String(input?.releaseDate || new Date().toISOString().split('T')[0]),
    releaseNotes: {
      features: Array.isArray(rn.features) ? rn.features.map(String) : [],
      fixes: Array.isArray(rn.fixes) ? rn.fixes.map(String) : [],
      performance: Array.isArray(rn.performance) ? rn.performance.map(String) : [],
      security: Array.isArray(rn.security) ? rn.security.map(String) : []
    },
    title: String(input?.title || `PHARMA SEVEN v${cleanVer}`).trim(),
    version: cleanVer
  };
}

function serializeCanonicalManifest(manifest) {
  return JSON.stringify(buildCanonicalManifest(manifest));
}

function verifyManifestSignature(payload, options = {}) {
  const requireSigned = options.requireSigned !== false;
  const manifestInput = payload?.manifest || payload;
  const signature = String(payload?.signature || '').trim();
  const pinnedPubKey = String(options.pinnedPublicKeyPem || process.env.PHARMA_UPDATE_PUBLIC_KEY || '')
    .replace(/\\n/g, '\n')
    .trim();
  const serverPubKey = String(payload?.publicKeyPem || '')
    .replace(/\\n/g, '\n')
    .trim();

  if (pinnedPubKey && serverPubKey) {
    const pinHash = crypto.createHash('sha256').update(pinnedPubKey).digest('hex');
    const srvHash = crypto.createHash('sha256').update(serverPubKey).digest('hex');
    if (pinHash !== srvHash) {
      return {
        valid: false,
        code: 'KEY_PIN_MISMATCH',
        error: 'Update server public key does not match pinned CODESSEVEN public key.'
      };
    }
  }

  const keyToUse = pinnedPubKey || serverPubKey;
  if (!signature || !keyToUse) {
    if (!requireSigned) {
      return { valid: true, signed: false, manifest: buildCanonicalManifest(manifestInput) };
    }
    return {
      valid: false,
      code: 'UNSIGNED_MANIFEST',
      error: 'UNSIGNED_MANIFEST: Update manifest is missing cryptographic Ed25519 signature or public key.'
    };
  }

  try {
    const canonical = buildCanonicalManifest(manifestInput);
    const bytes = Buffer.from(serializeCanonicalManifest(canonical), 'utf8');
    const verified = crypto.verify(null, bytes, crypto.createPublicKey(keyToUse), Buffer.from(signature, 'base64'));
    if (!verified) {
      return {
        valid: false,
        code: 'INVALID_MANIFEST_SIGNATURE',
        error: 'INVALID_MANIFEST_SIGNATURE: Signed update manifest failed Ed25519 verification (possible tampering).'
      };
    }
    return { valid: true, signed: true, manifest: canonical };
  } catch (err) {
    return {
      valid: false,
      code: 'INVALID_MANIFEST_SIGNATURE',
      error: `Manifest signature check error: ${err?.message || 'Unknown'}`
    };
  }
}

function validateUpgradePolicy({ currentVersion, manifest }) {
  const cur = String(currentVersion || '1.0.0').replace(/^v/i, '').trim();
  const target = String(manifest?.version || cur).replace(/^v/i, '').trim();
  const minSupported = String(manifest?.minSupportedVersion || '1.0.0').replace(/^v/i, '').trim();
  const cmp = compareSemver(target, cur);
  const forceUpgradeRequired = compareSemver(cur, minSupported) < 0;

  if (cmp < 0 && !manifest?.isRollback) {
    return {
      allowed: false,
      code: 'DOWNGRADE_BLOCKED',
      forceUpgradeRequired,
      error: `DOWNGRADE_BLOCKED: Refusing unsigned/non-rollback downgrade from v${cur} to v${target}.`
    };
  }

  return {
    allowed: true,
    isNewer: cmp > 0,
    isRollback: cmp !== 0 && Boolean(manifest?.isRollback),
    forceUpgradeRequired,
    mandatory: Boolean(manifest?.mandatory || forceUpgradeRequired)
  };
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const rs = fs.createReadStream(filePath);
    rs.on('data', (chunk) => h.update(chunk));
    rs.on('error', reject);
    rs.on('end', () => resolve(h.digest('hex').toLowerCase()));
  });
}

async function resumableDownloadFile({
  url,
  destPartPath,
  finalPath,
  expectedSha256 = '',
  fetchImpl = globalThis.fetch,
  onProgress = () => {},
  checkPeHeader = true
}) {
  fs.mkdirSync(path.dirname(destPartPath), { recursive: true });
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });

  let existingBytes = fs.existsSync(destPartPath) ? fs.statSync(destPartPath).size : 0;
  const reqHeaders = {};
  if (existingBytes > 0) {
    reqHeaders['Range'] = `bytes=${existingBytes}-`;
  }

  const res = await fetchImpl(url, { headers: reqHeaders, redirect: 'follow' });
  if (res.status === 416 && existingBytes > 0) {
    // Already completely downloaded in .part
    existingBytes = fs.statSync(destPartPath).size;
  } else if (!res.ok) {
    throw new Error(`HTTP_${res.status}: Failed downloading update package.`);
  } else {
    const isPartial = res.status === 206;
    if (!isPartial) {
      existingBytes = 0;
    }

    const contentRange = res.headers?.get?.('content-range') || '';
    const crMatch = String(contentRange).match(/bytes\s+\d+-\d+\/(\d+)/i);
    const totalBytes = crMatch
      ? Number(crMatch[1])
      : (() => {
          const cl = Number(res.headers?.get?.('content-length') || 0);
          return isPartial ? existingBytes + cl : cl;
        })();

    const ws = fs.createWriteStream(destPartPath, { flags: isPartial ? 'a' : 'w' });
    let downloadedBytes = existingBytes;
    const resumed = isPartial && existingBytes > 0;

    try {
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        let lastEmit = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            const buf = Buffer.from(value);
            await new Promise((resolve, reject) => {
              ws.write(buf, (wErr) => (wErr ? reject(wErr) : resolve()));
            });
            downloadedBytes += buf.length;
            const now = Date.now();
            if (now - lastEmit > 120) {
              lastEmit = now;
              const percent = totalBytes > 0 ? Math.min(94, Math.round(5 + (downloadedBytes / totalBytes) * 89)) : 50;
              onProgress({ downloadedBytes, totalBytes, percent, resumed });
            }
          }
        }
      } else {
        const buf = Buffer.from(await res.arrayBuffer());
        await new Promise((resolve, reject) => {
          ws.write(buf, (wErr) => (wErr ? reject(wErr) : resolve()));
        });
        downloadedBytes += buf.length;
      }

      await new Promise((resolve, reject) => {
        ws.on('finish', resolve);
        ws.on('error', reject);
        ws.end();
      });
    } catch (dlErr) {
      try { ws.destroy(); } catch {}
      // Keep .part file intact on network interruption so next attempt resumes!
      dlErr.resumablePartPreserved = true;
      throw dlErr;
    }
  }

  const statSize = fs.statSync(destPartPath).size;
  if (checkPeHeader && statSize >= 2) {
    const hdr = Buffer.alloc(2);
    const fd = fs.openSync(destPartPath, 'r');
    fs.readSync(fd, hdr, 0, 2, 0);
    fs.closeSync(fd);
    if (hdr[0] !== 0x4d || hdr[1] !== 0x5a) {
      fs.rmSync(destPartPath, { force: true });
      throw new Error('INVALID_PE_EXECUTABLE: Downloaded update is not a valid Windows executable.');
    }
  }

  const actualSha256 = await computeFileSha256(destPartPath);
  const cleanExpected = String(expectedSha256 || '').toLowerCase().trim();
  if (/^[a-f0-9]{64}$/.test(cleanExpected) && actualSha256 !== cleanExpected) {
    fs.rmSync(destPartPath, { force: true });
    const err = new Error('CHECKSUM_MISMATCH: Downloaded package SHA-256 verification failed.');
    err.code = 'CHECKSUM_MISMATCH';
    throw err;
  }

  if (fs.existsSync(finalPath)) fs.rmSync(finalPath, { force: true });
  fs.renameSync(destPartPath, finalPath);

  return {
    filePath: finalPath,
    sha256: actualSha256,
    sizeBytes: statSize,
    resumed: existingBytes > 0
  };
}

function verifyWindowsAuthenticode(exePath, options = {}) {
  const requireSigned = Boolean(options.requireSigned || process.env.PHARMA_REQUIRE_AUTHENTICODE === '1');
  if (process.platform !== 'win32') {
    return { checked: false, valid: !requireSigned, status: 'SKIPPED_NON_WINDOWS', thumbprint: '' };
  }
  try {
    const script = `$sig = Get-AuthenticodeSignature -FilePath '${String(exePath).replace(/'/g, "''")}'; [PSCustomObject]@{ Status = [string]$sig.Status; Subject = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { '' }; Thumbprint = if ($sig.SignerCertificate) { $sig.SignerCertificate.Thumbprint } else { '' } } | ConvertTo-Json -Compress`;
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      timeout: 8000
    });
    const parsed = JSON.parse(String(out || '{}').trim() || '{}');
    const isValid = parsed.Status === 'Valid';
    if (requireSigned && !isValid) {
      return {
        checked: true,
        valid: false,
        status: parsed.Status || 'NotSigned',
        subject: parsed.Subject || '',
        thumbprint: parsed.Thumbprint || '',
        error: `AUTHENTICODE_REQUIRED: Executable Authenticode status is "${parsed.Status || 'NotSigned'}".`
      };
    }
    return {
      checked: true,
      valid: true,
      signed: isValid,
      status: parsed.Status || 'NotSigned',
      subject: parsed.Subject || '',
      thumbprint: parsed.Thumbprint || ''
    };
  } catch (err) {
    return {
      checked: true,
      valid: !requireSigned,
      signed: false,
      status: 'CHECK_FAILED',
      thumbprint: '',
      error: requireSigned ? `Authenticode check failed: ${err?.message}` : undefined
    };
  }
}

function resolveUpdateHistoryPath(dataDir) {
  const dir = path.join(dataDir, 'update-cache');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'update-history.json');
}

function resolvePendingGuardPath(dataDir) {
  const dir = path.join(dataDir, 'update-cache');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'pending-update-state.json');
}

function appendUpdateHistory(dataDir, entry) {
  try {
    const filePath = resolveUpdateHistoryPath(dataDir);
    let existing = [];
    if (fs.existsSync(filePath)) {
      existing = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (!Array.isArray(existing)) existing = [];
    }
    const next = [
      {
        id: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      },
      ...existing
    ].slice(0, 60);
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
    return next[0];
  } catch {
    return null;
  }
}

function readUpdateHistory(dataDir) {
  try {
    const filePath = resolveUpdateHistoryPath(dataDir);
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function prepareRollbackCheckpoint(dataDir, { fromVersion, toVersion, mode, webBundleHash = '' }) {
  const guardPath = resolvePendingGuardPath(dataDir);
  const otaRoot = path.join(dataDir, 'ota-ui');
  const activeOtaDist = path.join(otaRoot, 'dist');
  const rollbackDist = path.join(otaRoot, 'dist.rollback');
  const activeMetaPath = path.join(otaRoot, 'ota-meta.json');
  const rollbackMetaPath = path.join(otaRoot, 'ota-meta.rollback.json');

  if (mode === 'OTA_CLOUD_BUNDLE' && fs.existsSync(activeOtaDist)) {
    fs.rmSync(rollbackDist, { recursive: true, force: true });
    fs.cpSync(activeOtaDist, rollbackDist, { recursive: true });
    if (fs.existsSync(activeMetaPath)) {
      fs.copyFileSync(activeMetaPath, rollbackMetaPath);
    }
  }

  const guardState = {
    fromVersion,
    toVersion,
    mode,
    webBundleHash,
    bootAttempts: 0,
    createdAt: new Date().toISOString(),
    confirmed: false
  };
  fs.writeFileSync(guardPath, JSON.stringify(guardState, null, 2), 'utf8');
  return guardState;
}

function evaluateStartupCrashGuard(dataDir, options = {}) {
  const guardPath = resolvePendingGuardPath(dataDir);
  if (!fs.existsSync(guardPath)) {
    return { pending: false, rolledBack: false };
  }

  let guard;
  try {
    guard = JSON.parse(fs.readFileSync(guardPath, 'utf8'));
  } catch {
    fs.rmSync(guardPath, { force: true });
    return { pending: false, rolledBack: false };
  }

  const maxAttempts = Number(options.maxFailedAttempts || 2);
  const forceSimulateFailure = Boolean(options.forceRollback);

  if (forceSimulateFailure || Number(guard.bootAttempts || 0) >= maxAttempts) {
    // Auto-rollback OTA bundle while keeping SQLite database 100% preserved!
    const otaRoot = path.join(dataDir, 'ota-ui');
    const activeOtaDist = path.join(otaRoot, 'dist');
    const rollbackDist = path.join(otaRoot, 'dist.rollback');
    const activeMetaPath = path.join(otaRoot, 'ota-meta.json');
    const rollbackMetaPath = path.join(otaRoot, 'ota-meta.rollback.json');

    if (fs.existsSync(rollbackDist)) {
      fs.rmSync(activeOtaDist, { recursive: true, force: true });
      fs.renameSync(rollbackDist, activeOtaDist);
      if (fs.existsSync(rollbackMetaPath)) {
        fs.renameSync(rollbackMetaPath, activeMetaPath);
      } else {
        fs.rmSync(activeMetaPath, { force: true });
      }
    } else if (guard.mode === 'OTA_CLOUD_BUNDLE') {
      // Revert back to bundled resources dist if rollback came from initial version
      fs.rmSync(activeOtaDist, { recursive: true, force: true });
      fs.rmSync(activeMetaPath, { force: true });
    }

    fs.rmSync(guardPath, { force: true });
    appendUpdateHistory(dataDir, {
      fromVersion: guard.toVersion,
      toVersion: guard.fromVersion,
      mode: guard.mode,
      status: 'ROLLED_BACK',
      message: `Automatic crash-guard rolled back v${guard.toVersion} to stable v${guard.fromVersion} (SQLite data preserved).`
    });
    return {
      pending: false,
      rolledBack: true,
      restoredVersion: guard.fromVersion,
      failedVersion: guard.toVersion,
      mode: guard.mode
    };
  }

  guard.bootAttempts = Number(guard.bootAttempts || 0) + 1;
  guard.lastBootAt = new Date().toISOString();
  fs.writeFileSync(guardPath, JSON.stringify(guard, null, 2), 'utf8');
  return { pending: true, rolledBack: false, guard };
}

function confirmUpdateHealthy(dataDir) {
  const guardPath = resolvePendingGuardPath(dataDir);
  if (!fs.existsSync(guardPath)) {
    return { confirmed: false, guard: null };
  }
  try {
    const guard = JSON.parse(fs.readFileSync(guardPath, 'utf8'));
    fs.rmSync(guardPath, { force: true });
    appendUpdateHistory(dataDir, {
      fromVersion: guard.fromVersion,
      toVersion: guard.toVersion,
      mode: guard.mode,
      status: 'INSTALLED',
      message: `Successfully upgraded from v${guard.fromVersion} to v${guard.toVersion}.`
    });
    return { confirmed: true, guard };
  } catch {
    fs.rmSync(guardPath, { force: true });
    return { confirmed: false, guard: null };
  }
}

module.exports = {
  compareSemver,
  buildCanonicalManifest,
  serializeCanonicalManifest,
  verifyManifestSignature,
  validateUpgradePolicy,
  computeFileSha256,
  resumableDownloadFile,
  verifyWindowsAuthenticode,
  appendUpdateHistory,
  readUpdateHistory,
  prepareRollbackCheckpoint,
  evaluateStartupCrashGuard,
  confirmUpdateHealthy
};
