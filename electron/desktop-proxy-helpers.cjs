const fs = require('fs');
const path = require('path');

/**
 * Strip browser-originated loopback/CORS metadata headers before proxying
 * from Electron's local 127.0.0.1 shell server to the central Cloud ERP API.
 */
function buildCloudProxyHeaders(reqHeaders = {}, desktopIdentity = null) {
  const forwardHeaders = { ...(reqHeaders || {}) };
  for (const key of Object.keys(forwardHeaders)) {
    const lower = key.toLowerCase();
    if (
      lower === 'host' ||
      lower === 'origin' ||
      lower === 'referer' ||
      lower === 'content-length' ||
      lower === 'accept-encoding' ||
      lower === 'connection' ||
      lower === 'keep-alive' ||
      lower === 'proxy-connection' ||
      lower === 'transfer-encoding' ||
      lower.startsWith('sec-fetch-')
    ) {
      delete forwardHeaders[key];
    }
  }
  if (desktopIdentity && desktopIdentity.fingerprint) {
    forwardHeaders['x-device-fingerprint'] = String(desktopIdentity.fingerprint);
    if (desktopIdentity.attestation) forwardHeaders['x-device-attestation'] = String(desktopIdentity.attestation);
    if (desktopIdentity.deviceName) forwardHeaders['x-device-name'] = String(desktopIdentity.deviceName);
    if (desktopIdentity.operatingSystem) forwardHeaders['x-device-os'] = String(desktopIdentity.operatingSystem);
    forwardHeaders['x-app-client'] = 'ELECTRON_DESKTOP';
    if (desktopIdentity.appVersion) forwardHeaders['x-app-version'] = String(desktopIdentity.appVersion);
  }
  return forwardHeaders;
}

/**
 * Auth/onboarding endpoints require central Cloud verification and must never
 * silently drop into the offline-POS 503 gate or return raw HTML wakeup pages.
 */
function isAuthCloudRequiredPath(pathname = '') {
  const lower = String(pathname || '').toLowerCase();
  return (
    lower.startsWith('/api/auth/') ||
    lower.startsWith('/api/super-admin/auth/') ||
    lower.startsWith('/api/sub-admin/auth/') ||
    lower.startsWith('/api/tenant/login') ||
    lower.startsWith('/api/tenant/register') ||
    lower.startsWith('/api/tenant/verify-otp') ||
    lower.startsWith('/api/trial-application')
  );
}

function readClientDistBuiltAtMs(distDir) {
  try {
    if (!distDir) return 0;
    const metaPath = path.join(distDir, '.ph7-build.json');
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const ms = Number(parsed?.builtAtMs || Date.parse(parsed?.builtAtIso || '') || 0);
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
  } catch {
    // ignore invalid build meta
  }
  return 0;
}

/**
 * Decide whether an already-staged OTA web bundle should override the
 * client/dist bundled inside this installed Windows EXE.
 */
function shouldUseOtaBundle({
  meta,
  appVersion,
  bundledDistDir,
  bundledHash,
  otaDistDir,
  compareSemver
}) {
  if (!meta || !meta.webBundleHash) return false;
  if (!otaDistDir || !fs.existsSync(path.join(otaDistDir, 'index.html'))) return false;
  if (compareSemver(String(meta.baseAppVersion || '0.0.0'), appVersion) < 0) return false;

  // Never allow an older or un-stamped OTA bundle (e.g. from an un-redeployed server)
  // to downgrade a newer bundled EXE UI.
  const bundledBuiltAtMs = readClientDistBuiltAtMs(bundledDistDir);
  if (bundledBuiltAtMs > 0) {
    const otaBuiltAtMs =
      Number(meta.webBundleBuiltAtMs || 0) ||
      readClientDistBuiltAtMs(otaDistDir);
    if (!otaBuiltAtMs || otaBuiltAtMs < bundledBuiltAtMs) {
      return false;
    }
  }

  // If this EXE carries an updated bundled client/dist whose hash differs from the base bundle
  // present when OTA was staged (and isn't identical to the OTA hash itself), prefer the fresh EXE UI.
  if (meta.baseBundledHash && bundledHash) {
    if (meta.baseBundledHash !== bundledHash && meta.webBundleHash !== bundledHash) {
      return false;
    }
    return true;
  }

  // Legacy OTA metadata without baseBundledHash: if bundled index.html is newer than OTA metadata,
  // assume user reinstalled an updated EXE and use the freshly installed UI bundle.
  try {
    const bundledIndex = bundledDistDir ? path.join(bundledDistDir, 'index.html') : '';
    const bundledMtimeMs = bundledIndex && fs.existsSync(bundledIndex) ? fs.statSync(bundledIndex).mtimeMs : 0;
    const otaStampMs = Date.parse(meta.updatedAt || meta.stagedAt || '') || 0;
    if (bundledMtimeMs && otaStampMs && bundledMtimeMs > otaStampMs + 5000) {
      return false;
    }
  } catch {
    // ignore stat failure
  }

  return true;
}

module.exports = {
  buildCloudProxyHeaders,
  isAuthCloudRequiredPath,
  readClientDistBuiltAtMs,
  shouldUseOtaBundle
};
