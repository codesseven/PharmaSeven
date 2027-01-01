// PHARMA SEVEN - Cloud-First Electron Host with 24h Encrypted Desktop Emergency Offline POS
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, shell, safeStorage, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const crypto = require('crypto');
const { Readable } = require('stream');
const { DatabaseSync } = require('node:sqlite');
const { execSync, execFile, spawn } = require('child_process');
const { EmergencyOfflineVault } = require('./emergency-offline.cjs');
const {
  packPh7BackupFromSqliteFile,
  inspectPh7BackupFile,
  unpackPh7BackupToSqliteFile
} = require('./backup-crypto.cjs');
const updaterEngine = require('./updater.cjs');
const {
  buildCloudProxyHeaders,
  isAuthCloudRequiredPath,
  readClientDistBuiltAtMs,
  shouldUseOtaBundle
} = require('./desktop-proxy-helpers.cjs');
const { getHardwareFingerprint, getHardwareDescriptor } = require('./machine-fingerprint.cjs');

function assertLocalSender(evt) {
  const senderUrl = evt?.senderFrame?.url || evt?.sender?.getURL?.() || '';
  if (!senderUrl.startsWith(`http://127.0.0.1:${activeUiPort}`) && !senderUrl.startsWith(`http://localhost:${activeUiPort}`)) {
    throw new Error('SECURITY_DENIED: IPC caller origin must be PHARMA SEVEN local runtime.');
  }
}

let mainWindow = null;
let splashWindow = null;
let tray = null;
let localShellServer = null;
let activeUiPort = 5177;
let isQuitting = false;
let simulatedOffline = false;
let scannerAutoPickMode = false;
let timerInterval = null;
let updateCheckInterval = null;
let scannerWatchInterval = null;
let securityHeartbeatInterval = null;
let lastSecurityCheckAt = 0;
let activeSecurityTenantCode = '';
let activeSecurityAuthToken = '';
let currentDesktopSecurityState = {
  action: 'ALLOW',
  reason: '',
  deviceStatus: 'NONE',
  tenantStatus: 'ACTIVE',
  deviceFingerprint: ''
};
let killSwitchScheduled = false;
let lastScannerSignature = '';
let lastCloudOnlineState = null;
let dismissedUpdateKey = '';
let cachedBundledBundleMeta = null;
let activeExeDownloadTask = null;
let lastDownloadedExeMeta = null;
let activeOtaStageTask = null;
let lastUpdateCheckAt = 0;
let triggerBackgroundUpdateCheck = null;
let startupRetryScheduled = false;
let activeBillingBusyState = { busy: false, reason: '' };
let lastUpdateConfirmedPayload = null;
let lastRollbackNotice = null;
let desktopUpdateState = {
  status: 'idle',
  percent: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  currentVersion: '1.0.0',
  latestVersion: '1.0.0',
  previousSupportedVersion: '1.0.0',
  minSupportedVersion: '1.0.0',
  channel: 'STABLE',
  releaseDate: '',
  webBundleHash: '',
  title: '',
  features: [],
  releaseNotes: { features: [], fixes: [], performance: [], security: [] },
  checksumSha256: '',
  signature: '',
  signerKeyId: '',
  signatureVerified: false,
  forceUpgradeRequired: false,
  isRollback: false,
  updateMode: 'NONE',
  mandatory: false,
  readyToApply: false,
  billingBusy: false,
  billingBusyReason: '',
  message: ''
};

function getDesktopDeviceId() {
  try {
    const cfg = readConfig();
    if (cfg.deviceId) return cfg.deviceId;
    const id = `WIN-${os.hostname()}-${crypto.randomBytes(4).toString('hex')}`;
    saveConfig({ deviceId: id });
    return id;
  } catch {
    return `WIN-${os.hostname()}`;
  }
}

function getUpdateChannel() {
  try {
    const cfg = readConfig();
    return String(cfg.updateChannel || 'STABLE').toUpperCase() === 'BETA' ? 'BETA' : 'STABLE';
  } catch {
    return 'STABLE';
  }
}

async function reportUpdateTelemetryToCloud(payload) {
  try {
    const cloudUrl = getCloudApiBaseUrl();
    await fetch(`${cloudUrl}/api/updates/windows/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: getDesktopDeviceId(),
        hostname: os.hostname(),
        osVersion: `${os.platform()} ${os.release()}`,
        fromVersion: getEffectiveDesktopVersion(),
        channel: getUpdateChannel(),
        ...payload
      })
    }).catch(() => {});
  } catch {
    // non-fatal background telemetry
  }
}

function queryWindowsRegKey(keyPath) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve('');
    execFile('reg.exe', ['query', keyPath], { timeout: 1000, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve('');
      resolve(String(stdout));
    });
  });
}

function parseRegEnumEntries(raw) {
  const entries = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const m = line.match(/^\s+\d+\s+REG_SZ\s+(.+)$/i);
    if (m && m[1]) entries.push(m[1].trim());
  }
  return entries;
}

function parseSerialCommEntries(raw) {
  const ports = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const m = line.match(/^\s+(\S+)\s+REG_SZ\s+(COM\d+)\s*$/i);
    if (m && m[1] && m[2]) ports.push({ devicePath: m[1].trim(), comPort: m[2].trim() });
  }
  return ports;
}

async function probeWindowsBarcodeScanners() {
  if (process.platform !== 'win32') {
    return { supported: false, connected: false, count: 0, devices: [] };
  }
  const [kbdRaw, hidUsbRaw, mouRaw, hidBthRaw, bthLeRaw, serialRaw] = await Promise.all([
    queryWindowsRegKey('HKLM\\SYSTEM\\CurrentControlSet\\Services\\kbdhid\\Enum'),
    queryWindowsRegKey('HKLM\\SYSTEM\\CurrentControlSet\\Services\\HidUsb\\Enum'),
    queryWindowsRegKey('HKLM\\SYSTEM\\CurrentControlSet\\Services\\mouhid\\Enum'),
    queryWindowsRegKey('HKLM\\SYSTEM\\CurrentControlSet\\Services\\HidBth\\Enum'),
    queryWindowsRegKey('HKLM\\SYSTEM\\CurrentControlSet\\Services\\BthLEEnum\\Enum'),
    queryWindowsRegKey('HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM')
  ]);

  const internalFilter = /intc|dell|converteddevice|acpi|msft|syn|elan|alps|root_hub/i;
  const extractVidPid = (s) => {
    const m = String(s || '').match(/VID_[0-9A-F]{4}(?:&PID_[0-9A-F]{4})?/i);
    return m ? m[0].toUpperCase() : '';
  };

  const mouseVidPids = new Set(parseRegEnumEntries(mouRaw).map(extractVidPid).filter(Boolean));
  const seenKeys = new Set();
  const devices = [];

  for (const id of parseRegEnumEntries(kbdRaw)) {
    if (internalFilter.test(id)) continue;
    const vp = extractVidPid(id);
    if (!vp) continue;
    seenKeys.add(vp);
    devices.push({ id: vp, kind: 'USB / 2.4G HID', label: `USB/Wireless Scanner (${vp})` });
  }

  for (const id of [...parseRegEnumEntries(hidBthRaw), ...parseRegEnumEntries(bthLeRaw)]) {
    if (internalFilter.test(id)) continue;
    const vp = extractVidPid(id) || id.slice(0, 32);
    if (mouseVidPids.has(vp)) continue;
    seenKeys.add(vp);
    devices.push({ id: vp, kind: 'Bluetooth HID', label: `Bluetooth Scanner (${vp})` });
  }

  for (const id of parseRegEnumEntries(hidUsbRaw)) {
    if (internalFilter.test(id)) continue;
    const vp = extractVidPid(id);
    if (!vp || seenKeys.has(vp) || mouseVidPids.has(vp)) continue;
    seenKeys.add(vp);
    devices.push({ id: vp, kind: 'USB HID-POS', label: `USB HID Scanner (${vp})` });
  }

  for (const port of parseSerialCommEntries(serialRaw)) {
    if (/usbser|vcp|bthmodem|silabser|ch34|prolific|ftdibus/i.test(port.devicePath)) {
      devices.push({
        id: port.comPort,
        kind: /bth/i.test(port.devicePath) ? 'Bluetooth Serial' : 'USB Serial COM',
        label: `${port.comPort} (${/bth/i.test(port.devicePath) ? 'Bluetooth' : 'USB'} COM)`
      });
    }
  }

  return {
    supported: true,
    connected: devices.length > 0,
    count: devices.length,
    devices
  };
}

const vault = new EmergencyOfflineVault();
const APP_VERSION = app.getVersion() || '1.0.0';
const CONFIG_DIR = path.join(process.env.PROGRAMDATA || app.getPath('userData'), 'PharmaSeven');
const CONFIG_FILE = path.join(CONFIG_DIR, 'desktop-config.json');

function readConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    }
  } catch {
    // ignore
  }
  return {};
}

function saveConfig(patch) {
  try {
    if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
    const next = { ...readConfig(), ...patch, updatedAt: new Date().toISOString() };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed writing desktop config:', err);
  }
}

function readRegistryDataDir() {
  if (process.platform !== 'win32') return null;
  for (const hive of ['HKCU\\Software\\PharmaSeven', 'HKLM\\Software\\PharmaSeven']) {
    try {
      const out = execSync(`reg query "${hive}" /v DataDir`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
      const match = out.match(/DataDir\s+REG_\w+\s+(.+)/i);
      if (match && match[1]) {
        const val = match[1].trim();
        if (val) return val;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function resolveDefaultDriveDataDir() {
  try {
    if (fs.existsSync('D:\\')) return 'D:\\PharmaSevenData';
    if (fs.existsSync('E:\\')) return 'E:\\PharmaSevenData';
  } catch {}
  return path.join(process.env.PROGRAMDATA || app.getPath('userData'), 'PharmaSeven', 'Data');
}

function isInsideAppInstallFolder(targetPath) {
  const normTarget = path.resolve(targetPath).toLowerCase();
  const appPath = path.resolve(path.dirname(process.execPath)).toLowerCase();
  return normTarget === appPath || normTarget.startsWith(appPath + path.sep);
}

function resolveDataDir() {
  if (process.env.PHARMA_DATA_DIR && !isInsideAppInstallFolder(process.env.PHARMA_DATA_DIR)) {
    return path.resolve(process.env.PHARMA_DATA_DIR);
  }
  const cfg = readConfig();
  const tempRoot = path.resolve(os.tmpdir()).toLowerCase();
  if (cfg?.dataDir && !isInsideAppInstallFolder(cfg.dataDir) && !path.resolve(cfg.dataDir).toLowerCase().startsWith(tempRoot)) {
    return path.resolve(cfg.dataDir);
  }
  const regDir = readRegistryDataDir();
  if (regDir && !isInsideAppInstallFolder(regDir)) {
    saveConfig({ dataDir: regDir });
    return path.resolve(regDir);
  }
  const smart = resolveDefaultDriveDataDir();
  saveConfig({ dataDir: smart });
  return smart;
}

function getCloudApiBaseUrl() {
  const cfg = readConfig();
  const url = process.env.PHARMA_CLOUD_URL || cfg.cloudApiUrl || 'https://pharmaseven-erp.onrender.com';
  return url.replace(/\/+$/, '');
}

// Fast CLI initialization mode used during Windows NSIS Installer finish step
if (process.argv.includes('--init-db-only')) {
  dialog.showErrorBox = (title, content) => {
    console.error('[INIT-EMERGENCY-VAULT-DIALOG]', title, content);
  };
  try {
    const argDir = process.argv.find((a) => a.startsWith('--data-dir='));
    const dataDir = argDir ? path.resolve(argDir.slice('--data-dir='.length)) : resolveDataDir();
    saveConfig({ dataDir });
    const res = vault.init(dataDir, null);
    try {
      if (vault.db) vault.db.close();
    } catch {}
    console.log('[INIT-EMERGENCY-VAULT-ONLY]', JSON.stringify(res));
    app.exit(0);
    process.exit(0);
  } catch (err) {
    console.error('[INIT-EMERGENCY-VAULT-ERROR]', err);
    app.exit(1);
    process.exit(1);
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

function resolveBundledClientDistDir() {
  const candidates = [
    path.join(process.resourcesPath || '', 'client', 'dist'),
    path.resolve(__dirname, '..', 'client', 'dist')
  ];
  return candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || candidates[1];
}

function resolveOtaRootDir() {
  return path.join(resolveDataDir(), 'ota-ui');
}

function readOtaMeta() {
  try {
    const metaPath = path.join(resolveOtaRootDir(), 'ota-meta.json');
    if (fs.existsSync(metaPath)) {
      return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    }
  } catch {
    // ignore corrupt meta cleanly and fall back to bundled UI
  }
  return null;
}

function resolveClientDistDir() {
  const bundledDist = resolveBundledClientDistDir();
  const bundledHash = computeClientDistHash(bundledDist);
  const otaRoot = resolveOtaRootDir();
  const otaDist = path.join(otaRoot, 'dist');
  const meta = readOtaMeta();
  if (
    shouldUseOtaBundle({
      meta,
      appVersion: APP_VERSION,
      bundledDistDir: bundledDist,
      bundledHash,
      otaDistDir: otaDist,
      compareSemver
    })
  ) {
    return otaDist;
  }
  // Purge rejected/stale OTA bundle (e.g. older bundle downloaded from an un-updated server)
  if (meta || fs.existsSync(otaDist)) {
    try { fs.rmSync(otaDist, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(path.join(otaRoot, 'ready'), { recursive: true, force: true }); } catch {}
    try { fs.rmSync(path.join(otaRoot, 'ota-meta.json'), { force: true }); } catch {}
  }
  return bundledDist;
}

function computeClientDistHash(distRoot) {
  try {
    if (!distRoot || !fs.existsSync(path.join(distRoot, 'index.html'))) return '';
    const otaDist = path.join(resolveOtaRootDir(), 'dist');
    if (path.resolve(distRoot) === path.resolve(otaDist)) {
      const meta = readOtaMeta();
      if (meta?.webBundleHash) return String(meta.webBundleHash);
    }

    const indexPath = path.join(distRoot, 'index.html');
    const st = fs.statSync(indexPath);
    const stamp = `${distRoot}:${st.mtimeMs}:${st.size}`;
    if (cachedBundledBundleMeta && cachedBundledBundleMeta.stamp === stamp) {
      return cachedBundledBundleMeta.hash;
    }

    const files = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          const relPath = path.relative(distRoot, full).replace(/\\/g, '/');
          const buf = fs.readFileSync(full);
          const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
          files.push({ relPath, sha256, size: buf.length });
        }
      }
    };
    walk(distRoot);
    files.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));
    const manifestString = files.map((f) => `${f.relPath}:${f.sha256}:${f.size}`).join('\n');
    const hash = files.length > 0 ? crypto.createHash('sha256').update(manifestString).digest('hex') : '';
    cachedBundledBundleMeta = { stamp, hash };
    return hash;
  } catch {
    return '';
  }
}

function findFreePort(preferredPort = 5177) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => {
      const anySrv = net.createServer();
      anySrv.listen(0, '127.0.0.1', () => {
        const addr = anySrv.address();
        anySrv.close(() => resolve(addr.port));
      });
    });
    srv.listen(preferredPort, '127.0.0.1', () => srv.close(() => resolve(preferredPort)));
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function readReqBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', () => resolve(Buffer.alloc(0)));
  });
}

const https = require('https');

let desktopTrustedBaseEpochMs = null;
let desktopTrustedBaseHrNs = process.hrtime.bigint();
let desktopTrustedSource = 'LOCAL_SYSTEM';

function anchorDesktopTrustedTime(epochMs, source = 'CLOUD_SYNC') {
  if (!Number.isFinite(epochMs) || epochMs < 1577836800000) return;
  desktopTrustedBaseEpochMs = Math.round(epochMs);
  desktopTrustedBaseHrNs = process.hrtime.bigint();
  desktopTrustedSource = source;
  try {
    vault.setTrustedNetworkAnchor(epochMs, source);
  } catch {}
}

function getDesktopTrustedNowMs() {
  if (desktopTrustedBaseEpochMs !== null) {
    const elapsedMs = Number(process.hrtime.bigint() - desktopTrustedBaseHrNs) / 1e6;
    return Math.round(desktopTrustedBaseEpochMs + elapsedMs);
  }
  try {
    return vault.getEstimatedTrustedNowMs();
  } catch {
    return Date.now();
  }
}

function probeHttpsHeadDate(url, timeoutMs = 1800) {
  return new Promise((resolve, reject) => {
    const startNs = process.hrtime.bigint();
    const req = https.request(url, { method: 'HEAD', timeout: timeoutMs }, (res) => {
      const rttMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      const dateHdr = res.headers?.date;
      res.resume();
      const parsed = dateHdr ? Date.parse(dateHdr) : NaN;
      if (Number.isFinite(parsed)) resolve(Math.round(parsed + rttMs / 2));
      else reject(new Error('No Date header'));
    });
    req.on('timeout', () => req.destroy(new Error('Timeout')));
    req.on('error', reject);
    req.end();
  });
}

async function refreshInternetConsensusTime() {
  try {
    const settled = await Promise.allSettled([
      probeHttpsHeadDate('https://www.google.com/generate_204', 1800),
      probeHttpsHeadDate('https://cloudflare.com', 1800),
      probeHttpsHeadDate('https://1.1.1.1', 1800)
    ]);
    const vals = settled
      .filter((r) => r.status === 'fulfilled' && Number.isFinite(r.value))
      .map((r) => r.value)
      .sort((a, b) => a - b);
    if (vals.length > 0) {
      anchorDesktopTrustedTime(vals[Math.floor(vals.length / 2)], 'INTERNET_HTTPS_CONSENSUS');
      return getDesktopTrustedNowMs();
    }
  } catch {}
  return getDesktopTrustedNowMs();
}

function tickVaultWithSyncState(isOnline, trustedServerTimeUtc = null) {
  const qCounts = vault.getQueueCounts();
  return vault.tickTimer({
    isOnline: Boolean(isOnline),
    trustedServerTimeUtc,
    syncComplete: Boolean(isOnline) && qCounts.pending === 0 && qCounts.failed === 0 && qCounts.conflict === 0
  });
}

async function checkCloudConnectivity() {
  if (simulatedOffline) {
    return { reachable: false, serverTimeUtc: null };
  }
  const cloudUrl = getCloudApiBaseUrl();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const t0 = Date.now();
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 25000);
      const res = await fetch(`${cloudUrl}/api/sync/status`, { signal: controller.signal });
      clearTimeout(t);
      const rttMs = Date.now() - t0;
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const hdrEpoch = Number(res.headers.get('x-trusted-server-epoch') || 0);
        const parsedUtc = data.serverTimeUtc ? Date.parse(data.serverTimeUtc) : NaN;
        const trustedMs = hdrEpoch > 1577836800000 ? hdrEpoch + Math.round(rttMs / 2) : (Number.isFinite(parsedUtc) ? parsedUtc + Math.round(rttMs / 2) : null);
        if (trustedMs) {
          anchorDesktopTrustedTime(trustedMs, 'CLOUD_SYNC');
        }
        return {
          reachable: true,
          serverTimeUtc: trustedMs ? new Date(trustedMs).toISOString() : (data.serverTimeUtc || new Date().toISOString()),
          statusData: data
        };
      }
      if (attempt === 0 && [502, 503, 504].includes(res.status)) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
    } catch {
      if (attempt === 0 && !simulatedOffline) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
    }
  }
  void refreshInternetConsensusTime();
  return { reachable: false, serverTimeUtc: null };
}

function emitDesktopSecurityState(state) {
  currentDesktopSecurityState = state;
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.send('desktop:security-state-changed', state);
    } catch {}
  }
}

async function pollCloudSecurityHeartbeat() {
  lastSecurityCheckAt = Date.now();
  const cfg = readConfig();
  const tenantCode = activeSecurityTenantCode || cfg?.lastSecurityTenantCode || '';
  const hw = getHardwareDescriptor();
  if (!tenantCode || simulatedOffline) {
    return currentDesktopSecurityState;
  }

  try {
    const cloudUrl = getCloudApiBaseUrl();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const headers = {
      'Content-Type': 'application/json',
      'x-tenant-id': tenantCode,
      'x-device-fingerprint': hw.fingerprint,
      'x-device-attestation': hw.attestation || '',
      'x-device-name': hw.deviceName,
      'x-device-os': hw.operatingSystem,
      'x-app-client': 'ELECTRON_DESKTOP',
      'x-app-version': APP_VERSION
    };
    if (activeSecurityAuthToken || cfg?.lastSecurityToken) {
      headers['Authorization'] = `Bearer ${activeSecurityAuthToken || cfg.lastSecurityToken}`;
    }

    const res = await fetch(`${cloudUrl}/api/desktop/security-heartbeat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tenantCode,
        deviceFingerprint: hw.fingerprint,
        deviceName: hw.deviceName,
        operatingSystem: hw.operatingSystem,
        appVersion: APP_VERSION
      }),
      signal: ctrl.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const nextState = {
        action: data.action || 'ALLOW',
        reason: data.reason || '',
        commandId: data.commandId || '',
        deviceStatus: data.deviceStatus || 'NONE',
        tenantStatus: data.tenantStatus || 'ACTIVE',
        deviceFingerprint: hw.fingerprint,
        requestCode: hw.requestCode || `REQ-${String(hw.fingerprint || '').slice(-8)}`,
        deviceName: hw.deviceName,
        tenantCode,
        checkedAt: new Date().toISOString()
      };
      try {
        vault.saveDesktopSecurityState(tenantCode, nextState);
      } catch {}
      emitDesktopSecurityState(nextState);

      if (nextState.action === 'KILL_EXE' && !killSwitchScheduled) {
        killSwitchScheduled = true;
        setTimeout(() => {
          isQuitting = true;
          try { app.quit(); } catch {}
          setTimeout(() => {
            try { app.exit(0); } catch {}
          }, 900);
        }, 1800);
      }
      return nextState;
    }
  } catch {
    // Cloud unreachable: check offline encrypted seal
    const sealed = vault.getDesktopSecurityState(tenantCode);
    if (sealed && sealed.action && sealed.action !== 'ALLOW') {
      emitDesktopSecurityState(sealed);
      return sealed;
    }
  }
  return currentDesktopSecurityState;
}

/**
 * Local Static Shell + Cloud API Proxy with strict Offline Emergency POS Enforcement.
 * Ensures Electron NEVER loses UI on offline Windows reboot while enforcing Cloud-First ERP!
 */
async function startCloudProxyShellServer() {
  activeUiPort = await findFreePort(5177);

  localShellServer = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${activeUiPort}`);
    const pathname = reqUrl.pathname;

    // Local Windows Hardware Scanner Probe (always local, never proxied to Cloud)
    if (pathname === '/api/desktop/scanner-status') {
      const status = await probeWindowsBarcodeScanners();
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(status));
      return;
    }

    // Proxy API requests to Central Cloud Backend cleanly (unless simulated offline)
    if (pathname.startsWith('/api')) {
      const tenantCode = String(req.headers['x-tenant-id'] || reqUrl.searchParams.get('tenantId') || 'TNT-RETAIL-001');
      const bodyBuf = ['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase()) ? undefined : await readReqBody(req);

      const isAuthRoute = isAuthCloudRequiredPath(pathname);

      if (!simulatedOffline) {
        const cloudUrl = getCloudApiBaseUrl();
        const isSseStream =
          pathname === '/api/sync/events' ||
          String(req.headers.accept || '').includes('text/event-stream');

        try {
          const controller = new AbortController();
          const timeoutMs = isSseStream ? null : isAuthRoute ? 75000 : 45000;
          const t = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;
          if (isSseStream) {
            req.on('close', () => controller.abort());
          }

          const forwardHeaders = buildCloudProxyHeaders(req.headers, {
            ...getHardwareDescriptor(),
            appVersion: APP_VERSION
          });

          const t0 = Date.now();
          let cloudRes = await fetch(`${cloudUrl}${reqUrl.pathname}${reqUrl.search}`, {
            method: req.method,
            headers: forwardHeaders,
            body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined,
            signal: controller.signal
          });
          if (pathname === '/api/sync/status' && [502, 503, 504].includes(cloudRes.status)) {
            await new Promise((r) => setTimeout(r, 1500));
            cloudRes = await fetch(`${cloudUrl}${reqUrl.pathname}${reqUrl.search}`, {
              method: req.method,
              headers: forwardHeaders,
              signal: controller.signal
            });
          }
          const rttMs = Date.now() - t0;
          if (t) clearTimeout(t);

          try {
            const hdrEpoch = Number(cloudRes.headers.get('x-trusted-server-epoch') || 0);
            const dateHdr = cloudRes.headers.get('date');
            if (hdrEpoch > 1577836800000) {
              anchorDesktopTrustedTime(hdrEpoch + Math.round(rttMs / 2), 'CLOUD_SYNC');
            } else if (dateHdr) {
              const pMs = Date.parse(dateHdr);
              if (Number.isFinite(pMs)) anchorDesktopTrustedTime(pMs + Math.round(rttMs / 2), 'CLOUD_HTTP_DATE');
            }
          } catch {}

          const resContentType = cloudRes.headers.get('content-type') || 'application/json';
          if ((isSseStream || resContentType.includes('text/event-stream')) && cloudRes.body) {
            try {
              req.socket?.setNoDelay?.(true);
            } catch {}
            res.writeHead(cloudRes.status, {
              'content-type': 'text/event-stream; charset=utf-8',
              'cache-control': 'no-cache, no-transform',
              'connection': 'keep-alive',
              'x-accel-buffering': 'no'
            });
            const nodeStream = Readable.fromWeb(cloudRes.body);
            nodeStream.on('error', () => {
              try { res.end(); } catch {}
            });
            nodeStream.pipe(res);
            return;
          }

          const rawBuf = Buffer.from(await cloudRes.arrayBuffer());
          const trustedMs = getDesktopTrustedNowMs();

          // Capture authenticated tenant context on login for background hardware heartbeat & kill-switch
          if (pathname === '/api/auth/login' && cloudRes.status === 200) {
            try {
              const parsedAuth = JSON.parse(rawBuf.toString('utf8'));
              if (parsedAuth?.token && parsedAuth?.tenant?.id) {
                activeSecurityTenantCode = String(parsedAuth.tenant.id);
                activeSecurityAuthToken = String(parsedAuth.token);
                saveConfig({
                  lastSecurityTenantCode: activeSecurityTenantCode,
                  lastSecurityToken: activeSecurityAuthToken
                });
                currentDesktopSecurityState = {
                  action: 'ALLOW',
                  reason: '',
                  deviceStatus: parsedAuth?.device?.status || 'AUTHORIZED',
                  tenantStatus: 'ACTIVE',
                  deviceFingerprint: getHardwareFingerprint(),
                  tenantCode: activeSecurityTenantCode
                };
                try { vault.saveDesktopSecurityState(activeSecurityTenantCode, currentDesktopSecurityState); } catch {}
              }
            } catch {}
          }

          // Guard against raw HTML gateway pages (e.g. Render 502/503 cold-start) breaking auth JSON parsing
          const isGatewayOutage =
            cloudRes.status === 502 ||
            cloudRes.status === 503 ||
            cloudRes.status === 504 ||
            (cloudRes.status >= 500 && !resContentType.toLowerCase().includes('application/json'));

          if (isAuthRoute && isGatewayOutage) {
            res.writeHead(503, {
              'content-type': 'application/json',
              'x-trusted-server-epoch': String(trustedMs),
              'x-trusted-server-time-utc': new Date(trustedMs).toISOString()
            });
            res.end(
              JSON.stringify({
                success: false,
                error: 'CLOUD_AUTH_WAKING_UP',
                message: `Cloud ERP authentication server is waking up (HTTP ${cloudRes.status}). Please wait 5-10 seconds and click Sign In again.`
              })
            );
            return;
          }

          // For non-auth routes, treat upstream gateway 502/503/504 outage identically to unreachable Cloud -> fail cleanly into Desktop Emergency Offline POS
          if (!isAuthRoute && isGatewayOutage) {
            throw new Error(`UPSTREAM_GATEWAY_UNAVAILABLE_${cloudRes.status}`);
          }

          if (cloudRes.ok && pathname === '/api/sync/status') {
            try {
              tickVaultWithSyncState(true, new Date(trustedMs).toISOString());
            } catch {}
          }

          const outHeaders = {
            'content-type': resContentType,
            'x-trusted-server-epoch': String(trustedMs),
            'x-trusted-server-time-utc': new Date(trustedMs).toISOString()
          };
          res.writeHead(cloudRes.status, outHeaders);
          res.end(rawBuf);
          return;
        } catch (proxyErr) {
          if (isSseStream) {
            res.writeHead(503, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ message: 'Cloud live stream unavailable.' }));
            return;
          }
          if (isAuthRoute) {
            const trustedMs = getDesktopTrustedNowMs();
            const isAbort = proxyErr?.name === 'AbortError';
            res.writeHead(503, {
              'content-type': 'application/json',
              'x-trusted-server-epoch': String(trustedMs),
              'x-trusted-server-time-utc': new Date(trustedMs).toISOString()
            });
            res.end(
              JSON.stringify({
                success: false,
                error: 'CLOUD_AUTH_UNREACHABLE',
                message: isAbort
                  ? 'Cloud ERP authentication server took too long to respond while waking up. Please try Sign In again.'
                  : 'Unable to reach PHARMA SEVEN Cloud server. Please verify your internet connection and try again.'
              })
            );
            return;
          }
          // Network/Cloud unreachable -> fall through to Desktop Emergency POS gate!
        }
      }

      // CLOUD UNREACHABLE -> ENFORCE STRICT DESKTOP-ONLY EMERGENCY POS GATE
      const timer = vault.tickTimer({ isOnline: false });

      if (pathname === '/api/time/now') {
        if (!simulatedOffline && reqUrl.searchParams.get('refresh') === '1') {
          await refreshInternetConsensusTime();
        }
        const trustedMs = getDesktopTrustedNowMs();
        const trustedIso = new Date(trustedMs).toISOString();
        res.writeHead(200, {
          'content-type': 'application/json',
          'x-trusted-server-epoch': String(trustedMs),
          'x-trusted-server-time-utc': trustedIso
        });
        res.end(
          JSON.stringify({
            serverTimeUtc: trustedIso,
            serverEpochMs: trustedMs,
            source: desktopTrustedSource,
            synced: desktopTrustedSource !== 'LOCAL_SYSTEM',
            driftMs: Math.round(trustedMs - Date.now())
          })
        );
        return;
      }

      if (pathname === '/api/sync/status') {
        const subCheck = vault.evaluateSubscriptionValidity(tenantCode);
        const trustedMs = getDesktopTrustedNowMs();
        res.writeHead(503, {
          'content-type': 'application/json',
          'x-trusted-server-epoch': String(trustedMs),
          'x-trusted-server-time-utc': new Date(trustedMs).toISOString()
        });
        res.end(
          JSON.stringify({
            online: false,
            serverTimeUtc: new Date(trustedMs).toISOString(),
            offlineTimer: timer,
            subscription: subCheck,
            message: 'Cloud ERP unreachable. Emergency Offline POS mode active (24h max).'
          })
        );
        return;
      }

      if (pathname === '/api/tenant/my-license' && req.method === 'GET') {
        const subCheck = vault.evaluateSubscriptionValidity(tenantCode);
        const ent = subCheck.entitlement || {};
        res.writeHead(200, { 'content-type': 'application/json', 'x-offline-entitlement-cache': 'true' });
        res.end(
          JSON.stringify({
            hasLicense: subCheck.status !== 'UNLICENSED' && Boolean(ent.license || ent.licKey || ent.hasLicense),
            license: ent.license || null,
            planCode: ent.planCode || ent.license?.planCode || null,
            licenseStatus: subCheck.status === 'UNKNOWN' ? (ent.licenseStatus || 'ACTIVE') : subCheck.status,
            isReadOnlyMode: subCheck.isReadOnlyMode,
            canOperateBilling: subCheck.valid,
            daysRemaining: subCheck.daysRemaining ?? 0,
            graceDaysRemaining: 0,
            isGracePeriod: false,
            offlineCached: true,
            offlineEntitlement: ent.offlineEntitlement || null
          })
        );
        return;
      }

      if (pathname === '/api/pos/search') {
        const q = reqUrl.searchParams.get('q') || '';
        const snap = vault.getCatalogSnapshot(tenantCode, q);
        res.writeHead(200, { 'content-type': 'application/json', 'x-emergency-stale-snapshot': 'true' });
        res.end(JSON.stringify(snap.medicines || []));
        return;
      }

      if (pathname === '/api/distributor/products' && req.method === 'GET') {
        const q = reqUrl.searchParams.get('search') || reqUrl.searchParams.get('q') || '';
        const snap = vault.getCatalogSnapshot(tenantCode, q);
        const mapped = (snap.medicines || []).map((m) => {
          const mrp = Number(m.mrp || 100);
          const ptr = Number(m.sellingPrice || Math.round(mrp * 0.82 * 100) / 100);
          return {
            ...m,
            ptr,
            availableStock: Number(m.currentStock || 0),
            packSize: m.unit || '10x10 Strips',
            dosageForm: m.category || 'Tablet',
            moq: 1,
            scheme: 'Standard Offline PTR'
          };
        });
        res.writeHead(200, { 'content-type': 'application/json', 'x-emergency-stale-snapshot': 'true' });
        res.end(JSON.stringify(mapped));
        return;
      }

      if ((pathname === '/api/pos/checkout' || pathname === '/api/distributor/pos-bill') && req.method === 'POST') {
        const sealedSec = vault.getDesktopSecurityState(tenantCode);
        if (sealedSec && sealedSec.action && sealedSec.action !== 'ALLOW') {
          res.writeHead(403, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              error: sealedSec.action,
              message: sealedSec.reason || 'Desktop billing blocked by Super Admin device lock.'
            })
          );
          return;
        }
        try {
          const parsed = JSON.parse((bodyBuf || Buffer.from('{}')).toString('utf8'));
          const committed = vault.commitOfflineBill(tenantCode, parsed);
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({
            ...committed,
            retailerName: parsed?.buyerName || committed?.invoice?.customerName || 'Walk-in Chemist'
          }));
        } catch (err) {
          const msg = err?.message || 'Offline checkout blocked';
          const status = msg.includes('OFFLINE_24H_EXPIRED') || msg.includes('SUBSCRIPTION_EXPIRED') ? 403 : 400;
          res.writeHead(status, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ message: msg, error: status === 403 ? msg.split(':')[0] : 'OFFLINE_BILL_ERROR' }));
        }
        return;
      }

      if (pathname === '/api/invoices' && req.method === 'GET') {
        // Offline printing of committed emergency bills only
        const bills = vault.getBills(tenantCode, false).map((b) => ({
          id: b.txId,
          invoiceNumber: b.invoiceNumber,
          date: b.createdTrustedUtc,
          ...(b.payload || {}),
          offlineStatus: b.status
        }));
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(bills));
        return;
      }

      // ALL OTHER ERP MODULES STRICTLY BLOCKED DURING OFFLINE MODE
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'OFFLINE_RESTRICTED_DESKTOP_POS_ONLY',
          offlineTimer: timer,
          message:
            'Cloud ERP connection required. During internet outage only Desktop Emergency Offline POS billing is permitted (up to 24 hours).'
        })
      );
      return;
    }

    // Serve static React production assets (OTA Cloud-synced UI if verified, else immutable bundled client/dist)
    const activeClientDist = resolveClientDistDir();
    const cleanRel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).replace(/^\/+/, '');
    let filePath = path.join(activeClientDist, cleanRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(activeClientDist, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    const isHtmlOrRoot = ext === '.html' || pathname === '/';
    res.writeHead(200, {
      'content-type': MIME_TYPES[ext] || 'application/octet-stream',
      'cache-control': isHtmlOrRoot ? 'no-store, must-revalidate' : 'public, max-age=31536000, immutable'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => localShellServer.listen(activeUiPort, '127.0.0.1', resolve));
  return activeUiPort;
}

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, 'build-assets', 'icon.png'),
    path.join(process.resourcesPath || '', 'icon.png'),
    path.resolve(__dirname, '..', 'client', 'public', 'pharmaseven-icon.png')
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function setupTray() {
  try {
    const icon = resolveIconPath();
    if (!icon) return;
    tray = new Tray(icon);
    tray.setToolTip('PHARMA SEVEN – Cloud ERP + 24h Emergency POS');
    const menu = Menu.buildFromTemplate([
      { label: 'Open PHARMA SEVEN ERP', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
      { label: 'Open Emergency Data Folder', click: () => shell.openPath(resolveDataDir()) },
      { type: 'separator' },
      { label: 'Exit Safely', click: () => { isQuitting = true; app.quit(); } }
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => mainWindow?.show());
  } catch {}
}

function resolveWelcomeLogoDataUri() {
  const candidates = [
    path.join(__dirname, 'build-assets', 'welcome-logo.png'),
    path.join(__dirname, 'build-assets', 'icon.png'),
    path.resolve(__dirname, '..', 'client', 'public', 'pharmaseven-logo-transparent.png'),
    path.resolve(__dirname, '..', 'client', 'public', 'pharmaseven-icon.png')
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) return '';
  try {
    return `data:image/png;base64,${fs.readFileSync(found).toString('base64')}`;
  } catch {
    return '';
  }
}

function createWelcomeSplashWindow(icon) {
  const logoUri = resolveWelcomeLogoDataUri();
  const logoHtml = logoUri
    ? `<img src="${logoUri}" alt="PHARMA SEVEN" style="max-width:220px;max-height:92px;object-fit:contain;margin-bottom:14px;" />`
    : `<div style="font-size:28px;font-weight:900;letter-spacing:1.5px;color:#ffffff;margin-bottom:10px;">PHARMA SEVEN</div>`;

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#002b30 0%,#003F46 55%,#006268 100%);font-family:'Segoe UI',system-ui,sans-serif;color:#fff;user-select:none;overflow:hidden;border:1px solid rgba(22,184,176,0.35);">
  <div style="text-align:center;padding:24px;">
    ${logoHtml}
    <div style="font-size:12px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#5eead4;margin-bottom:6px;">
      Welcome to PHARMA SEVEN
    </div>
    <div style="font-size:11px;color:rgba(255,255,255,0.78);margin-bottom:18px;">
      Smart Pharmacy. Smarter Business. • v${APP_VERSION}
    </div>
    <div style="width:210px;height:4px;background:rgba(255,255,255,0.16);border-radius:99px;margin:0 auto;overflow:hidden;">
      <div style="width:65%;height:100%;background:linear-gradient(90deg,#16B8B0,#34d399);border-radius:99px;"></div>
    </div>
    <div style="font-size:10px;color:rgba(204,251,241,0.72);margin-top:10px;">
      Connecting to PHARMA SEVEN Cloud Core...
    </div>
  </div>
</body>
</html>`;

  splashWindow = new BrowserWindow({
    width: 460,
    height: 300,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    icon,
    backgroundColor: '#003F46'
  });
  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => {});
  splashWindow.on('closed', () => { splashWindow = null; });
}

function compareSemver(remoteVer, localVer) {
  const a = String(remoteVer || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const b = String(localVer || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

function getEffectiveDesktopVersion() {
  const meta = readOtaMeta();
  const baseVer = meta?.installedVersion || APP_VERSION;
  return compareSemver(baseVer, APP_VERSION) >= 0 ? baseVer : APP_VERSION;
}

function emitUpdateState(patch) {
  desktopUpdateState = {
    ...desktopUpdateState,
    ...patch,
    currentVersion: getEffectiveDesktopVersion()
  };
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:update-state', desktopUpdateState);
    }
  } catch {
    // ignore closed window
  }
}

function sendUpdateProgress(progress) {
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:update-progress', progress);
    }
  } catch {
    // ignore closed window
  }
}

function isTrustedExeUpdateUrl(parsedUpdateUrl, cloudUrl) {
  const cloudHost = new URL(cloudUrl).hostname;
  const host = parsedUpdateUrl.hostname.toLowerCase();
  if (host === cloudHost.toLowerCase() || host.endsWith('.codesseven.com')) {
    return true;
  }
  const ghRepo = String(process.env.PHARMA_GITHUB_REPO || 'codesseven/PharmaSeven').trim().toLowerCase();
  if (host === 'github.com' && parsedUpdateUrl.pathname.toLowerCase().startsWith(`/${ghRepo}/releases/download/`)) {
    return true;
  }
  return false;
}

function resolveUpdateCacheDir() {
  const dir = path.join(resolveDataDir(), 'update-cache');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getReadyCachedExeForVersion(version, expectedSha) {
  try {
    const cacheDir = resolveUpdateCacheDir();
    const metaPath = path.join(cacheDir, 'exe-ready.json');
    if (!fs.existsSync(metaPath)) return null;
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (!meta?.filePath || !fs.existsSync(meta.filePath)) return null;
    if (String(meta.version || '') !== String(version || '')) return null;
    const bufHeader = Buffer.alloc(2);
    const fd = fs.openSync(meta.filePath, 'r');
    fs.readSync(fd, bufHeader, 0, 2, 0);
    fs.closeSync(fd);
    if (bufHeader[0] !== 0x4d || bufHeader[1] !== 0x5a) return null;
    const cleanExpected = String(expectedSha || '').trim().toLowerCase();
    if (/^[a-f0-9]{64}$/.test(cleanExpected) && String(meta.sha256 || '').toLowerCase() !== cleanExpected) {
      return null;
    }
    return meta;
  } catch {
    return null;
  }
}

async function downloadAndCacheExeUpdate({ targetUrl, version, checksumSha256 }) {
  const existingReady = getReadyCachedExeForVersion(version, checksumSha256);
  if (existingReady) {
    lastDownloadedExeMeta = existingReady;
    sendUpdateProgress({
      phase: 'ready',
      percent: 100,
      downloadedBytes: existingReady.sizeBytes || 0,
      totalBytes: existingReady.sizeBytes || 0,
      version,
      readyToInstall: true,
      message: `v${version} downloaded & verified. Ready for instant reinstall!`
    });
    return { status: 'ready', ...existingReady };
  }

  if (activeExeDownloadTask && activeExeDownloadTask.version === version) {
    return activeExeDownloadTask.promise;
  }

  const cloudUrl = getCloudApiBaseUrl();
  const parsedUpdateUrl = new URL(targetUrl, cloudUrl);
  if (parsedUpdateUrl.protocol !== 'https:' && parsedUpdateUrl.protocol !== 'http:') {
    throw new Error('INVALID_UPDATE_PROTOCOL: Only HTTP/HTTPS update URLs are permitted.');
  }
  if (!isTrustedExeUpdateUrl(parsedUpdateUrl, cloudUrl)) {
    throw new Error('UNTRUSTED_UPDATE_HOST: Standalone .exe installer download is restricted to official PHARMA SEVEN release hosts.');
  }

  const runPromise = (async () => {
    const resolvedUrl = parsedUpdateUrl.toString();
    sendUpdateProgress({
      phase: 'downloading',
      percent: 4,
      downloadedBytes: 0,
      totalBytes: 0,
      version,
      readyToInstall: false,
      message: `Auto-downloading PHARMA SEVEN v${version} setup (resumable)...`
    });
    emitUpdateState({ status: 'downloading', percent: 4, latestVersion: version, message: `Downloading v${version}...` });

    const cacheDir = resolveUpdateCacheDir();
    const partPath = path.join(cacheDir, `PharmaSeven_Setup_v${version}.part`);
    const finalPath = path.join(cacheDir, `PharmaSeven_Setup_v${version}.exe`);

    try {
      const dl = await updaterEngine.resumableDownloadFile({
        url: resolvedUrl,
        destPartPath: partPath,
        finalPath,
        expectedSha256: String(checksumSha256 || ''),
        checkPeHeader: true,
        onProgress: ({ downloadedBytes, totalBytes, percent, resumed }) => {
          const progMsg = totalBytes > 0
            ? `${resumed ? 'Resuming' : 'Auto-downloading'} v${version} (${(downloadedBytes / (1024 * 1024)).toFixed(1)} / ${(totalBytes / (1024 * 1024)).toFixed(1)} MB)...`
            : `${resumed ? 'Resuming' : 'Auto-downloading'} v${version} (${(downloadedBytes / (1024 * 1024)).toFixed(1)} MB)...`;
          sendUpdateProgress({
            phase: 'downloading',
            percent,
            downloadedBytes,
            totalBytes,
            version,
            resumed,
            readyToInstall: false,
            message: progMsg
          });
          emitUpdateState({ status: 'downloading', percent, downloadedBytes, totalBytes, message: progMsg });
        }
      });

      const authSig = updaterEngine.verifyWindowsAuthenticode(finalPath, {
        requireSigned: process.env.PHARMA_REQUIRE_AUTHENTICODE === '1'
      });
      if (!authSig.valid) {
        fs.rmSync(finalPath, { force: true });
        void reportUpdateTelemetryToCloud({
          toVersion: version,
          status: 'BLOCKED_SIGNATURE',
          errorMessage: authSig.error || 'Authenticode verification failed.'
        });
        throw new Error(authSig.error || 'Authenticode signature verification failed.');
      }

      const meta = {
        version,
        filePath: finalPath,
        sha256: dl.sha256,
        sizeBytes: dl.sizeBytes,
        resumed: dl.resumed,
        authenticodeStatus: authSig.status,
        authenticodeThumbprint: authSig.thumbprint || '',
        downloadedAt: new Date().toISOString()
      };
      fs.writeFileSync(path.join(cacheDir, 'exe-ready.json'), JSON.stringify(meta, null, 2), 'utf8');
      lastDownloadedExeMeta = meta;
      updaterEngine.appendUpdateHistory(resolveDataDir(), {
        fromVersion: getEffectiveDesktopVersion(),
        toVersion: version,
        mode: 'EXE_INSTALLER',
        status: 'VERIFIED',
        sha256: dl.sha256,
        resumed: dl.resumed,
        message: `Verified EXE installer v${version} (SHA-256 OK, Authenticode: ${authSig.status}).`
      });
      void reportUpdateTelemetryToCloud({
        toVersion: version,
        status: 'VERIFIED',
        progressPercent: 100,
        downloadResumed: dl.resumed
      });

      sendUpdateProgress({
        phase: 'ready',
        percent: 100,
        downloadedBytes: dl.sizeBytes,
        totalBytes: dl.sizeBytes,
        version,
        readyToInstall: true,
        message: `v${version} verified (SHA-256). Ready to install safely!`
      });
      emitUpdateState({
        status: 'ready',
        percent: 100,
        downloadedBytes: dl.sizeBytes,
        totalBytes: dl.sizeBytes,
        latestVersion: version,
        readyToApply: true,
        updateMode: 'EXE_INSTALLER',
        message: `v${version} verified & ready`
      });
      return { status: 'ready', ...meta };
    } catch (err) {
      if (err?.code === 'CHECKSUM_MISMATCH') {
        void reportUpdateTelemetryToCloud({
          toVersion: version,
          status: 'BLOCKED_CHECKSUM',
          errorMessage: err.message
        });
      }
      throw err;
    }
  })();

  activeExeDownloadTask = { version, promise: runPromise };
  try {
    return await runPromise;
  } finally {
    if (activeExeDownloadTask && activeExeDownloadTask.version === version) {
      activeExeDownloadTask = null;
    }
  }
}

async function fetchLatestCloudRelease(options = {}) {
  const cloudUrl = getCloudApiBaseUrl();
  const activeDist = resolveClientDistDir();
  const localWebHash = computeClientDistHash(activeDist);
  const currentEffectiveVer = getEffectiveDesktopVersion();
  const channel = options.channel || getUpdateChannel();
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 22000);
    let res = await fetch(
      `${cloudUrl}/api/updates/windows/latest?currentVersion=${encodeURIComponent(currentEffectiveVer)}&channel=${encodeURIComponent(channel)}&arch=x64`,
      { signal: controller.signal }
    ).catch(() => null);
    if (!res || res.status === 404) {
      res = await fetch(`${cloudUrl}/api/sync/releases/latest`, { signal: controller.signal });
    }
    clearTimeout(t);
    if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 'NETWORK_ERROR'}`);
    const data = await res.json();

    let signatureVerified = false;
    if (data.manifest && data.signature) {
      const sigResult = updaterEngine.verifyManifestSignature(data, {
        requireSigned: true
      });
      if (!sigResult.valid) {
        updaterEngine.appendUpdateHistory(resolveDataDir(), {
          fromVersion: currentEffectiveVer,
          toVersion: String(data.version || currentEffectiveVer),
          mode: 'NONE',
          status: 'BLOCKED_SIGNATURE',
          message: sigResult.error
        });
        void reportUpdateTelemetryToCloud({
          toVersion: String(data.version || currentEffectiveVer),
          status: 'BLOCKED_SIGNATURE',
          errorMessage: sigResult.error
        });
        throw new Error(sigResult.error);
      }
      signatureVerified = true;
    }

    const latestVersion = String(data.version || APP_VERSION).replace(/^v/i, '');
    const minSupportedVersion = String(data.minSupportedVersion || '1.0.0').replace(/^v/i, '');
    const previousSupportedVersion = String(data.previousSupportedVersion || '1.0.0').replace(/^v/i, '');
    const cloudWebHash = String(data.webBundleHash || '').trim();
    const cloudBuiltAtMs = Number(data.webBundleBuiltAtMs || 0);
    const localBuiltAtMs = Math.max(
      readClientDistBuiltAtMs(resolveBundledClientDistDir()),
      readClientDistBuiltAtMs(activeDist)
    );
    const otaIsNewerThanLocal = localBuiltAtMs <= 0 ? true : cloudBuiltAtMs > localBuiltAtMs;
    const rawDownloadUrl = String(data.downloadUrl || '').trim();
    const resolvedDownloadUrl = rawDownloadUrl ? new URL(rawDownloadUrl, cloudUrl).toString() : '';

    const policy = updaterEngine.validateUpgradePolicy({
      currentVersion: currentEffectiveVer,
      manifest: {
        version: latestVersion,
        minSupportedVersion,
        mandatory: Boolean(data.mandatory),
        isRollback: Boolean(data.isRollback)
      }
    });
    if (!policy.allowed) {
      return {
        reachable: true,
        currentVersion: currentEffectiveVer,
        latestVersion: currentEffectiveVer,
        minSupportedVersion,
        previousSupportedVersion,
        channel,
        updateAvailable: false,
        updateMode: 'NONE',
        readyToInstall: false,
        signatureVerified,
        features: [],
        releaseNotes: { features: [], fixes: [], performance: [], security: [] },
        downloadUrl: '',
        notice: policy.error
      };
    }

    const otaUpdateAvailable =
      Boolean(cloudWebHash) &&
      Boolean(localWebHash) &&
      cloudWebHash !== localWebHash &&
      otaIsNewerThanLocal;
    const binaryUpdateAvailable =
      (compareSemver(latestVersion, APP_VERSION) > 0 || (policy.isRollback && Boolean(resolvedDownloadUrl))) &&
      Boolean(resolvedDownloadUrl);
    const useExeInstaller =
      ((Boolean(policy.mandatory) && binaryUpdateAvailable) || (compareSemver(latestVersion, APP_VERSION) > 0 && binaryUpdateAvailable && !otaUpdateAvailable));
    const updateAvailable = otaUpdateAvailable || useExeInstaller;
    const updateMode = otaUpdateAvailable
      ? 'OTA_CLOUD_BUNDLE'
      : useExeInstaller
      ? 'EXE_INSTALLER'
      : 'NONE';
    const updateKey = useExeInstaller ? `exe:${latestVersion}` : `ota:${cloudWebHash}`;
    const wasDismissed = !options.manual && !policy.mandatory && Boolean(dismissedUpdateKey && dismissedUpdateKey === updateKey);
    const cachedReady = useExeInstaller ? getReadyCachedExeForVersion(latestVersion, data.checksumSha256) : null;
    const releaseNotes = data.releaseNotes || {
      features: Array.isArray(data.features) ? data.features : [],
      fixes: [],
      performance: [],
      security: []
    };

    return {
      reachable: true,
      currentVersion: currentEffectiveVer,
      latestVersion,
      previousSupportedVersion,
      minSupportedVersion,
      channel: String(data.channel || channel),
      updateAvailable: updateAvailable && !wasDismissed,
      rawUpdateAvailable: updateAvailable,
      updateMode,
      updateKey,
      readyToInstall: Boolean(cachedReady),
      releaseSource: data.releaseSource || 'secure_update_server',
      fileSizeBytes: Number(data.fileSizeBytes || cachedReady?.sizeBytes || 0),
      localWebHash: localWebHash ? localWebHash.slice(0, 12) : '',
      webBundleHash: cloudWebHash,
      webBundleFileCount: Number(data.webBundleFileCount || 0),
      webBundleTotalBytes: Number(data.webBundleTotalBytes || 0),
      checksumSha256: String(data.checksumSha256 || ''),
      signature: String(data.signature || ''),
      signerKeyId: String(data.signerKeyId || ''),
      signatureVerified,
      releaseDate: data.releaseDate || '',
      title: data.title || `PHARMA SEVEN v${latestVersion} Update`,
      releaseNotes,
      features: Array.isArray(data.features) && data.features.length > 0
        ? data.features
        : ['Latest pushed features & updates synced cleanly inside PHARMA SEVEN.'],
      downloadUrl: resolvedDownloadUrl,
      mandatory: Boolean(policy.mandatory),
      forceUpgradeRequired: Boolean(policy.forceUpgradeRequired),
      isRollback: Boolean(policy.isRollback),
      notice: updateMode === 'OTA_CLOUD_BUNDLE'
        ? `New update available (v${latestVersion} • ${Number(data.webBundleFileCount || 0)} modules) — ready inside PHARMA SEVEN.`
        : useExeInstaller
        ? `Windows Desktop update v${latestVersion} ${policy.mandatory ? '(Mandatory) ' : ''}ready.`
        : `Up to date (v${currentEffectiveVer}${localWebHash ? ` • Build ${localWebHash.slice(0, 8)}` : ''}). Encrypted Data Vault protected.`
    };
  } catch (err) {
    return {
      reachable: false,
      currentVersion: currentEffectiveVer,
      latestVersion: currentEffectiveVer,
      updateAvailable: false,
      updateMode: 'NONE',
      readyToInstall: false,
      features: [],
      releaseNotes: { features: [], fixes: [], performance: [], security: [] },
      downloadUrl: '',
      notice: err?.message?.includes('SIGNATURE') ? err.message : 'Unable to reach Cloud release service right now.'
    };
  }
}

async function createMainWindow() {
  const icon = resolveIconPath();
  createWelcomeSplashWindow(icon);

  const dataDir = resolveDataDir();
  const crashGuardResult = updaterEngine.evaluateStartupCrashGuard(dataDir, { maxFailedAttempts: 2 });
  if (crashGuardResult.rolledBack) {
    lastRollbackNotice = crashGuardResult;
    void reportUpdateTelemetryToCloud({
      toVersion: crashGuardResult.failedVersion || APP_VERSION,
      status: 'ROLLED_BACK',
      errorMessage: `Crash-guard automatically rolled back to v${crashGuardResult.restoredVersion}`
    });
  }
  vault.init(dataDir, safeStorage);

  // Advance timer state immediately on startup so reboots & restarts preserve exact elapsed offline duration
  const conn = await checkCloudConnectivity();
  lastCloudOnlineState = conn.reachable;
  tickVaultWithSyncState(conn.reachable, conn.serverTimeUtc);

  const notifyUpdateIfFound = async (manual = false) => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    lastUpdateCheckAt = Date.now();
    const rel = await fetchLatestCloudRelease({ manual });
    if (rel.updateAvailable && rel.updateMode === 'OTA_CLOUD_BUNDLE') {
      // Silently download & stage in background — lights up "Restart to Update ->" in top Header once ready!
      void downloadAndStageOtaBundle(rel.webBundleHash, rel).catch(() => {});
      return rel;
    }
    if (rel.updateAvailable && rel.updateMode === 'EXE_INSTALLER') {
      mainWindow.webContents.send('desktop:update-available', rel);
      if (rel.downloadUrl && !rel.readyToInstall) {
        void downloadAndCacheExeUpdate({
          targetUrl: rel.downloadUrl,
          version: rel.latestVersion,
          checksumSha256: rel.checksumSha256
        }).catch(() => {});
      }
      return rel;
    }
    if (rel.reachable && !rel.updateAvailable && desktopUpdateState.status !== 'restarting') {
      emitUpdateState({
        status: 'idle',
        percent: 0,
        latestVersion: rel.latestVersion,
        webBundleHash: rel.webBundleHash || '',
        readyToApply: false,
        updateMode: 'NONE',
        message: rel.notice
      });
    }
    return rel;
  };
  triggerBackgroundUpdateCheck = notifyUpdateIfFound;

  timerInterval = setInterval(async () => {
    const c = await checkCloudConnectivity();
    const reconnected = lastCloudOnlineState === false && c.reachable === true;
    lastCloudOnlineState = c.reachable;
    tickVaultWithSyncState(c.reachable, c.serverTimeUtc);
    if (reconnected) {
      void notifyUpdateIfFound(false);
    }
  }, 15000);

  const port = await startCloudProxyShellServer();

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    icon,
    title: 'PHARMA SEVEN – Cloud ERP (24h Emergency Offline POS)',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    },
    autoHideMenuBar: true
  });

  // Restrict external navigations & popups inside Chromium shell
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const clean = String(targetUrl || '');
    if (!clean.startsWith(`http://127.0.0.1:${port}`) && !clean.startsWith(`http://localhost:${port}`)) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    const clean = String(targetUrl || '');
    if (clean.startsWith(`http://127.0.0.1:${port}`) || clean.startsWith(`http://localhost:${port}`)) {
      return { action: 'allow' };
    }
    if (/^https?:\/\//i.test(clean)) {
      shell.openExternal(clean).catch(() => {});
    }
    return { action: 'deny' };
  });

  // Remove default OS menu bar so F1-F12 and Alt+keys flow directly to EXE keyboard-first POS & ERP shortcuts
  Menu.setApplicationMenu(null);
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown') {
      const k = (input.key || '').toUpperCase();
      // Block accidental Ctrl+R / F5 page refresh and Alt+Left/Right navigation while preserving F1-F12 POS keys
      if ((input.control && k === 'R') || k === 'F5' || (input.alt && (k === 'ARROWLEFT' || k === 'ARROWRIGHT'))) {
        // Let our web app handle F5 (Payment toggle) & Alt+Arrows safely without Chromium reload/navigation
        if (input.control && k === 'R') event.preventDefault();
      }
    }
  });

  const revealMainWindow = () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
      mainWindow.focus();
    }
  };

  mainWindow.once('ready-to-show', () => {
    setTimeout(revealMainWindow, 900);
  });
  setTimeout(revealMainWindow, 2600);

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
  const confirmResult = updaterEngine.confirmUpdateHealthy(dataDir);
  if (confirmResult.confirmed && confirmResult.guard) {
    lastUpdateConfirmedPayload = {
      fromVersion: confirmResult.guard.fromVersion,
      toVersion: confirmResult.guard.toVersion,
      mode: confirmResult.guard.mode,
      confirmedAt: new Date().toISOString()
    };
    void reportUpdateTelemetryToCloud({
      fromVersion: confirmResult.guard.fromVersion,
      toVersion: confirmResult.guard.toVersion,
      status: 'INSTALLED',
      progressPercent: 100
    });
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('desktop:update-confirmed', lastUpdateConfirmedPayload);
      }
    }, 1500);
  }
  if (lastRollbackNotice && lastRollbackNotice.rolledBack) {
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('desktop:update-confirmed', {
          rolledBack: true,
          ...lastRollbackNotice
        });
      }
    }, 1500);
  }
  mainWindow.on('closed', () => { mainWindow = null; });

  // Automatic background update auto-download to Desktop UI (startup + 15s cold-start retry + focus + reconnect + every 60s)
  mainWindow.on('focus', () => {
    if (Date.now() - lastUpdateCheckAt > 45000) {
      void notifyUpdateIfFound(false);
    }
    if (Date.now() - lastSecurityCheckAt > 5000) {
      void pollCloudSecurityHeartbeat();
    }
  });
  setTimeout(() => {
    void notifyUpdateIfFound(false).then((rel) => {
      if ((!rel || !rel.reachable) && !startupRetryScheduled) {
        startupRetryScheduled = true;
        setTimeout(() => void notifyUpdateIfFound(false), 15000);
      }
    });
  }, 2500);
  updateCheckInterval = setInterval(() => void notifyUpdateIfFound(false), 60 * 1000);

  // Restore saved security context & enforce offline seal on startup + poll every 15s for Kill-Switch / Remote Lock
  const cfgBoot = readConfig();
  if (!activeSecurityTenantCode && cfgBoot?.lastSecurityTenantCode) {
    activeSecurityTenantCode = String(cfgBoot.lastSecurityTenantCode);
    activeSecurityAuthToken = String(cfgBoot.lastSecurityToken || '');
  }
  if (activeSecurityTenantCode) {
    const sealed = vault.getDesktopSecurityState(activeSecurityTenantCode);
    if (sealed && sealed.action && sealed.action !== 'ALLOW') {
      if (sealed.needsCloudReverify) {
        // Re-verify silently with Cloud first (handles seamless vault upgrades without false locks)
        setTimeout(() => void pollCloudSecurityHeartbeat(), 150);
      } else {
        currentDesktopSecurityState = sealed;
        setTimeout(() => emitDesktopSecurityState(sealed), 800);
      }
    }
  }
  setTimeout(() => void pollCloudSecurityHeartbeat(), 1200);
  securityHeartbeatInterval = setInterval(() => void pollCloudSecurityHeartbeat(), 15000);

  // Fast 1.2s hardware scanner plug/unplug watcher
  const emitScannerChangeIfNeeded = async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const st = await probeWindowsBarcodeScanners();
    const sig = `${st.connected}:${st.devices.map((d) => d.id).join(',')}`;
    if (sig !== lastScannerSignature) {
      lastScannerSignature = sig;
      mainWindow.webContents.send('desktop:scanner-hardware-changed', st);
    }
  };
  void emitScannerChangeIfNeeded();
  scannerWatchInterval = setInterval(() => {
    void emitScannerChangeIfNeeded();
  }, 1200);
}

// ============================================================================
// SECURE ELECTRON IPC HANDLERS
// ============================================================================
ipcMain.handle('desktop:get-runtime-info', async () => {
  const dataDir = resolveDataDir();
  return {
    appVersion: APP_VERSION,
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
    installDir: path.dirname(process.execPath),
    dataDir,
    emergencyDbPath: vault.dbPath,
    cloudApiUrl: getCloudApiBaseUrl()
  };
});

function inspectPlainSqliteDatabase(cleanPath) {
  if (!fs.existsSync(cleanPath)) {
    return { valid: false, tableCount: 0, sizeBytes: 0, error: 'Database file not found.' };
  }
  const st = fs.statSync(cleanPath);
  if (st.size === 0) {
    return { valid: false, tableCount: 0, sizeBytes: 0, error: 'Database file is empty.' };
  }
  let valid = false;
  let tableCount = 0;
  let error = '';
  let checkDb;
  try {
    checkDb = new DatabaseSync(cleanPath, { readOnly: true });
    const row = checkDb.prepare('PRAGMA integrity_check;').get();
    const tRow = checkDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table';").get();
    tableCount = Number(tRow?.c || 0);
    const integrityOk = String(row?.integrity_check || '').toLowerCase() === 'ok';
    valid = integrityOk && tableCount >= 1;
    if (!integrityOk) error = `SQLite integrity_check returned: ${row?.integrity_check || 'unknown'}`;
  } catch (err) {
    valid = false;
    error = err?.message || 'Unable to open SQLite database.';
  } finally {
    try { checkDb?.close(); } catch {}
  }
  return { valid, tableCount, sizeBytes: st.size, error: valid ? undefined : error };
}

function listManagedBackups() {
  const bDir = path.join(resolveDataDir(), 'backups');
  if (!fs.existsSync(bDir)) return [];
  return fs
    .readdirSync(bDir)
    .filter((f) => f.toLowerCase().endsWith('.ph7bak') && !f.startsWith('corrupt_'))
    .map((f) => {
      const full = path.join(bDir, f);
      const st = fs.statSync(full);
      let meta = {};
      const metaPath = `${full}.meta.json`;
      if (fs.existsSync(metaPath)) {
        try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch {}
      }
      let sha256 = meta.sha256 || '';
      if (!sha256 && fs.existsSync(`${full}.sha256`)) {
        try { sha256 = fs.readFileSync(`${full}.sha256`, 'utf8').trim().split(/\s+/)[0] || ''; } catch {}
      }
      return {
        fileName: f,
        filePath: full,
        sizeBytes: st.size,
        plainSizeBytes: meta.plainSizeBytes || 0,
        createdAt: meta.createdAt || st.mtime.toISOString(),
        tag: meta.tag || (f.includes('PRE_RESTORE') ? 'PRE_RESTORE' : 'EMERGENCY_VAULT'),
        format: meta.format || 'PHARMA_SEVEN_SECURE_BACKUP_V1',
        encrypted: true,
        sha256,
        integrity: meta.integrity || 'VERIFIED_OK'
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function createAtomicVaultBackup(targetDir, tag = 'MANUAL') {
  if (!vault.db) {
    throw new Error('Encrypted local database vault is not initialized.');
  }
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `PharmaSeven_${tag}_${stamp}.ph7bak`;
  const destPh7 = path.join(targetDir, fileName);
  const tmpPlain = path.join(os.tmpdir(), `ph7_snap_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.db`);

  let packed;
  try {
    vault.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    vault.db.exec(`VACUUM INTO '${tmpPlain.replace(/'/g, "''")}';`);
    packed = packPh7BackupFromSqliteFile(tmpPlain, destPh7, { tag });
  } finally {
    if (fs.existsSync(tmpPlain)) {
      try { fs.unlinkSync(tmpPlain); } catch {}
    }
  }

  const verified = inspectPh7BackupFile(destPh7);
  if (!verified.valid) {
    try { if (fs.existsSync(destPh7)) fs.unlinkSync(destPh7); } catch {}
    throw new Error(`Encrypted backup failed post-write verification: ${verified.error || 'Unknown integrity error'}`);
  }

  fs.writeFileSync(`${destPh7}.sha256`, `${packed.sha256}  ${fileName}\n`, 'utf8');
  fs.writeFileSync(
    `${destPh7}.meta.json`,
    JSON.stringify({
      fileName,
      tag,
      format: packed.format,
      encrypted: true,
      createdAt: packed.createdAt,
      sizeBytes: packed.sizeBytes,
      plainSizeBytes: packed.plainSizeBytes,
      tableCount: packed.tableCount,
      sha256: packed.sha256,
      plainSha256: packed.plainSha256,
      integrity: 'VERIFIED_OK'
    }, null, 2),
    'utf8'
  );
  return packed;
}

ipcMain.handle('desktop:get-health', async () => {
  const dataRoot = resolveDataDir();
  const conn = await checkCloudConnectivity();
  const timer = tickVaultWithSyncState(conn.reachable, conn.serverTimeUtc);
  const counts = vault.getQueueCounts();
  const integrity = vault.verifyVaultIntegrity();

  let diskInfo = { freeBytes: 0, totalBytes: 0 };
  try {
    const stat = fs.statfsSync(dataRoot);
    diskInfo = {
      freeBytes: Number(stat.bavail) * Number(stat.bsize),
      totalBytes: Number(stat.blocks) * Number(stat.bsize)
    };
  } catch {
    // ignore platform fallback
  }

  return {
    activePrimaryEngine: conn.reachable ? 'PHARMA SEVEN Cloud Core (Online)' : 'Encrypted Local Vault (24h Emergency POS)',
    engineMode: conn.reachable ? 'cloud-core' : 'emergency-vault',
    databaseHealthy: integrity.integrityStatus === 'OK',
    dataRoot,
    backupDir: path.join(dataRoot, 'backups'),
    sqliteFile: 'Encrypted Local Data Vault',
    diskInfo,
    startupDiagnostics: integrity,
    recentBackups: listManagedBackups().slice(0, 10),
    syncQueue: {
      online: conn.reachable,
      pendingTransactionsCount: counts.pending,
      syncedCount: counts.synced,
      conflictCount: counts.conflict,
      failedRecords: counts.failed,
      cloudEndpoint: getCloudApiBaseUrl(),
      lastCheckedUtc: new Date().toISOString()
    },
    emergencyTimer: timer
  };
});

ipcMain.handle('desktop:select-directory', async (_evt, title) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: title || 'Select Folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled || !res.filePaths?.length) return { canceled: true };
  return { canceled: false, path: res.filePaths[0] };
});

ipcMain.handle('desktop:migrate-data-dir', async (evt, newDir) => {
  assertLocalSender(evt);
  if (!newDir || isInsideAppInstallFolder(newDir)) {
    throw new Error('Customer database cannot be placed inside the application installation folder.');
  }
  const targetDir = path.resolve(newDir);
  const currentDir = resolveDataDir();
  if (targetDir === currentDir) return { success: true, dataDir: currentDir };

  // Checkpoint WAL and close vault cleanly BEFORE copying files so SQLite state is atomic
  vault.close();
  try {
    for (const sub of ['', 'db', 'backups', 'logs', 'exports']) {
      const dest = path.join(targetDir, sub);
      if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
      const src = path.join(currentDir, sub);
      if (sub && fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true, force: true });
    }
    const copiedDbPath = path.join(targetDir, 'db', 'pharmaseven_emergency.db');
    if (fs.existsSync(copiedDbPath)) {
      const verifyMoved = inspectPlainSqliteDatabase(copiedDbPath);
      if (!verifyMoved.valid) {
        throw new Error(`Migrated SQLite integrity check failed: ${verifyMoved.error}`);
      }
    }
    saveConfig({ dataDir: targetDir });
    vault.init(targetDir, safeStorage);
    vault.appendAudit('SYSTEM', 'DATA_DIR_MIGRATED', { from: currentDir, to: targetDir });
    return { success: true, dataDir: targetDir };
  } catch (err) {
    // Roll back cleanly to original folder on any copy/verification error
    try { vault.init(currentDir, safeStorage); } catch {}
    throw err;
  }
});

ipcMain.handle('desktop:open-data-folder', async () => shell.openPath(resolveDataDir()));

ipcMain.handle('desktop:create-backup', async (evt, customDir) => {
  assertLocalSender(evt);
  const defaultBackupDir = path.resolve(path.join(resolveDataDir(), 'backups'));
  let targetDir = defaultBackupDir;
  let tag = 'MANUAL';
  if (customDir && String(customDir).trim()) {
    const resolved = path.resolve(String(customDir).trim());
    if (isInsideAppInstallFolder(resolved)) {
      throw new Error('Backups cannot be written inside the application install directory.');
    }
    targetDir = resolved;
    tag = 'EXTERNAL';
  }
  return createAtomicVaultBackup(targetDir, tag);
});

ipcMain.handle('desktop:list-backups', async () => listManagedBackups());

ipcMain.handle('desktop:verify-backup', async (evt, filePath) => {
  assertLocalSender(evt);
  const clean = path.resolve(String(filePath || ''));
  return inspectPh7BackupFile(clean);
});

ipcMain.handle('desktop:select-backup-file', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select PHARMA SEVEN Encrypted Backup (.ph7bak)',
    filters: [{ name: 'PHARMA SEVEN Encrypted Backup', extensions: ['ph7bak'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths?.length) return { canceled: true };
  return { canceled: false, path: res.filePaths[0], fileName: path.basename(res.filePaths[0]) };
});

ipcMain.handle('desktop:restore-backup', async (evt, filePath) => {
  assertLocalSender(evt);
  const clean = path.resolve(String(filePath || ''));
  const check = inspectPh7BackupFile(clean);
  if (!check.valid) {
    throw new Error(`RESTORE_ABORTED: ${check.error || 'Only genuine verified PHARMA SEVEN (.ph7bak) backups can be restored.'}`);
  }
  if (!check.hasVaultTables) {
    throw new Error('RESTORE_ABORTED: Selected .ph7bak does not contain PHARMA SEVEN vault tables.');
  }

  const dataDir = resolveDataDir();
  const backupDir = path.join(dataDir, 'backups');
  const activeDbPath = vault.dbPath || path.join(dataDir, 'db', 'pharmaseven_emergency.db');

  // 1. Preserve any unsynced local bills in memory AND take an atomic encrypted Pre-Restore Safety Snapshot
  const preservedUnsynced = vault.exportUnsyncedRawRows();
  const preRestoreSnap = createAtomicVaultBackup(backupDir, 'PRE_RESTORE');
  const stagedPath = `${activeDbPath}.restoring`;

  unpackPh7BackupToSqliteFile(clean, stagedPath);
  vault.close();

  try {
    for (const suffix of ['', '-wal', '-shm']) {
      if (suffix && fs.existsSync(`${activeDbPath}${suffix}`)) {
        fs.unlinkSync(`${activeDbPath}${suffix}`);
      }
    }
    if (fs.existsSync(activeDbPath)) fs.unlinkSync(activeDbPath);
    fs.renameSync(stagedPath, activeDbPath);

    vault.init(dataDir, safeStorage);
    const postCheck = vault.verifyVaultIntegrity();
    if (postCheck.integrityStatus !== 'OK') {
      throw new Error(`Post-restore integrity check failed: ${postCheck.raw || postCheck.error}`);
    }

    const rehydratedCount = vault.restorePreservedRawRows(preservedUnsynced);
    vault.appendAudit('SYSTEM', 'VAULT_RESTORED', {
      restoredFrom: path.basename(clean),
      preRestoreSnapshot: preRestoreSnap.fileName,
      preservedPendingBills: rehydratedCount
    });

    return {
      success: true,
      restoredFileName: path.basename(clean),
      preRestoreBackup: preRestoreSnap.fileName,
      preservedPendingCount: rehydratedCount,
      integrityStatus: postCheck.integrityStatus
    };
  } catch (err) {
    // Automatic atomic rollback to encrypted Pre-Restore Safety Snapshot
    try { vault.close(); } catch {}
    try {
      if (fs.existsSync(stagedPath)) fs.unlinkSync(stagedPath);
      if (fs.existsSync(preRestoreSnap.filePath)) {
        for (const suffix of ['-wal', '-shm']) {
          if (fs.existsSync(`${activeDbPath}${suffix}`)) fs.unlinkSync(`${activeDbPath}${suffix}`);
        }
        unpackPh7BackupToSqliteFile(preRestoreSnap.filePath, activeDbPath);
      }
      vault.init(dataDir, safeStorage);
    } catch {}
    throw new Error(`Restore failed and rolled back cleanly to pre-restore state: ${err?.message}`);
  }
});

ipcMain.handle('desktop:get-sync-queue', async (_evt, tenantCode) => {
  const bills = vault.getBills(tenantCode || null, true);
  return bills.slice(0, 50).map((b, idx) => ({
    id: idx + 1,
    record_type: 'INVOICE',
    entity_id: b.invoiceNumber,
    idempotency_key: b.idempotencyKey,
    status: b.status === 'SYNCED' ? 'ACKED' : b.status,
    retry_count: b.retryCount || 0,
    last_error: b.lastError || null,
    queued_at: b.createdTrustedUtc,
    acknowledged_at: b.syncedAt || null
  }));
});

ipcMain.handle('desktop:check-updates', async () => {
  const rel = triggerBackgroundUpdateCheck
    ? await triggerBackgroundUpdateCheck(true)
    : await fetchLatestCloudRelease({ manual: true });
  return { ...(rel || {}), desktopUpdateState };
});

ipcMain.handle('desktop:get-update-state', async () => {
  return desktopUpdateState;
});

ipcMain.handle('desktop:dismiss-update-notice', async (_evt, updateKey) => {
  dismissedUpdateKey = String(updateKey || '').trim();
  return { ok: true };
});

ipcMain.handle('desktop:set-busy-state', async (evt, payload) => {
  assertLocalSender(evt);
  const busy = Boolean(payload?.busy);
  const reason = String(payload?.reason || '').slice(0, 160);
  activeBillingBusyState = { busy, reason };
  emitUpdateState({ billingBusy: busy, billingBusyReason: reason });
  return { ok: true, ...activeBillingBusyState };
});

ipcMain.handle('desktop:get-update-history', async () => {
  return {
    currentVersion: getEffectiveDesktopVersion(),
    channel: getUpdateChannel(),
    lastConfirmed: lastUpdateConfirmedPayload,
    lastRollback: lastRollbackNotice,
    history: updaterEngine.readUpdateHistory(resolveDataDir())
  };
});

ipcMain.handle('desktop:set-update-channel', async (evt, channelRaw) => {
  assertLocalSender(evt);
  const nextChannel = String(channelRaw || 'STABLE').toUpperCase() === 'BETA' ? 'BETA' : 'STABLE';
  saveConfig({ updateChannel: nextChannel });
  emitUpdateState({ channel: nextChannel });
  return { ok: true, channel: nextChannel };
});

ipcMain.handle('desktop:rollback-last-update', async (evt) => {
  assertLocalSender(evt);
  if (activeBillingBusyState.busy) {
    return {
      success: false,
      blockedByActiveTransaction: true,
      message: activeBillingBusyState.reason || 'Complete or hold active POS billing transaction before rolling back.'
    };
  }
  const res = updaterEngine.evaluateStartupCrashGuard(resolveDataDir(), { forceRollback: true });
  if (res.rolledBack) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.webContents.session.clearCache().catch(() => {});
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reloadIgnoringCache();
      }, 250);
    }
    return { success: true, ...res };
  }
  return { success: false, message: 'No previous OTA rollback checkpoint available on this terminal.' };
});

async function downloadAndStageOtaBundle(expectedHash, relInfo = {}) {
  const otaRoot = resolveOtaRootDir();
  const readyRoot = path.join(otaRoot, 'ready');
  const readyDist = path.join(readyRoot, 'dist');
  const stagedMetaPath = path.join(readyRoot, 'staged-meta.json');

  // If already downloaded & verified on disk for this hash, immediately report READY!
  try {
    if (fs.existsSync(stagedMetaPath) && fs.existsSync(path.join(readyDist, 'index.html'))) {
      const stagedMeta = JSON.parse(fs.readFileSync(stagedMetaPath, 'utf8'));
      if (stagedMeta?.webBundleHash && (!expectedHash || stagedMeta.webBundleHash === expectedHash)) {
        emitUpdateState({
          status: 'ready',
          percent: 100,
          downloadedBytes: stagedMeta.totalSizeBytes || 0,
          totalBytes: stagedMeta.totalSizeBytes || 0,
          latestVersion: stagedMeta.installedVersion || relInfo.latestVersion || APP_VERSION,
          webBundleHash: stagedMeta.webBundleHash,
          title: stagedMeta.title || relInfo.title || 'New Software Update Ready',
          features: stagedMeta.features || relInfo.features || [],
          updateMode: 'OTA_CLOUD_BUNDLE',
          mandatory: Boolean(relInfo.mandatory),
          readyToApply: true,
          message: 'New update ready — click Restart to Update'
        });
        return stagedMeta;
      }
    }
  } catch {
    // re-stage cleanly below
  }

  if (activeOtaStageTask && activeOtaStageTask.hash === expectedHash) {
    return activeOtaStageTask.promise;
  }

  const cloudUrl = getCloudApiBaseUrl();
  const runPromise = (async () => {
    emitUpdateState({
      status: 'downloading',
      percent: 6,
      downloadedBytes: 0,
      totalBytes: Number(relInfo.webBundleTotalBytes || 0),
      latestVersion: relInfo.latestVersion || APP_VERSION,
      webBundleHash: expectedHash || '',
      title: relInfo.title || 'Downloading Software Update...',
      features: relInfo.features || [],
      updateMode: 'OTA_CLOUD_BUNDLE',
      mandatory: Boolean(relInfo.mandatory),
      readyToApply: false,
      message: 'Downloading new software update...'
    });

    const manRes = await fetch(`${cloudUrl}/api/sync/desktop-ota/manifest`);
    if (!manRes.ok) {
      throw new Error(`Failed fetching Cloud update manifest (HTTP ${manRes.status})`);
    }
    const manifest = await manRes.json();
    if (!manifest?.success || !Array.isArray(manifest.files) || manifest.files.length === 0) {
      throw new Error('Cloud server returned an empty OTA bundle manifest.');
    }

    const stagingRoot = path.join(otaRoot, 'staging', String(manifest.webBundleHash).slice(0, 16));
    const stagingDist = path.join(stagingRoot, 'dist');
    fs.rmSync(stagingRoot, { recursive: true, force: true });
    fs.mkdirSync(stagingDist, { recursive: true });

    const totalBytes = Number(manifest.totalSizeBytes || 0);
    let downloadedBytes = 0;

    try {
      const manifestCheckEntries = [];
      for (let i = 0; i < manifest.files.length; i++) {
        const f = manifest.files[i];
        const fileUrl = `${cloudUrl}/api/sync/desktop-ota/file?path=${encodeURIComponent(f.relPath)}`;
        const fRes = await fetch(fileUrl);
        if (!fRes.ok) {
          throw new Error(`Failed downloading asset ${f.relPath} (HTTP ${fRes.status})`);
        }
        const buf = Buffer.from(await fRes.arrayBuffer());
        const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
        if (actualSha !== f.sha256 || buf.length !== f.size) {
          throw new Error(`INTEGRITY_ERROR: Hash or size mismatch on ${f.relPath}`);
        }

        const safeDest = path.resolve(stagingDist, f.relPath);
        if (!safeDest.startsWith(path.resolve(stagingDist) + path.sep)) {
          throw new Error(`SECURITY_ERROR: Unsafe OTA asset path ${f.relPath}`);
        }
        fs.mkdirSync(path.dirname(safeDest), { recursive: true });
        fs.writeFileSync(safeDest, buf);

        downloadedBytes += buf.length;
        manifestCheckEntries.push(`${f.relPath}:${actualSha}:${buf.length}`);
        const pct = totalBytes > 0
          ? Math.min(94, Math.round(8 + (downloadedBytes / totalBytes) * 86))
          : Math.min(94, Math.round(8 + ((i + 1) / manifest.files.length) * 86));

        const prog = {
          phase: 'downloading',
          percent: pct,
          downloadedBytes,
          totalBytes,
          message: `Downloading update (${i + 1}/${manifest.files.length})...`
        };
        sendUpdateProgress(prog);
        emitUpdateState({ status: 'downloading', percent: pct, downloadedBytes, totalBytes, message: prog.message });
      }

      manifestCheckEntries.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      const computedBundleHash = crypto.createHash('sha256').update(manifestCheckEntries.join('\n')).digest('hex');
      if (computedBundleHash !== manifest.webBundleHash) {
        throw new Error('INTEGRITY_ERROR: Aggregate Cloud OTA bundle SHA-256 verification failed.');
      }

      const bundledDirPath = resolveBundledClientDistDir();
      const bundledBuiltAtMs = readClientDistBuiltAtMs(bundledDirPath);
      const otaBuiltAtMs =
        Number(manifest.webBundleBuiltAtMs || relInfo.webBundleBuiltAtMs || 0) ||
        readClientDistBuiltAtMs(stagingDist);
      if (bundledBuiltAtMs > 0 && (!otaBuiltAtMs || otaBuiltAtMs < bundledBuiltAtMs)) {
        throw new Error('SKIPPED_OLDER_CLOUD_OTA: Cloud web bundle is older than installed desktop EXE.');
      }

      // Move verified files cleanly into ready/dist
      fs.mkdirSync(otaRoot, { recursive: true });
      fs.rmSync(readyRoot, { recursive: true, force: true });
      fs.mkdirSync(readyRoot, { recursive: true });
      fs.renameSync(stagingDist, readyDist);
      fs.rmSync(stagingRoot, { recursive: true, force: true });

      const stagedMeta = {
        webBundleHash: manifest.webBundleHash,
        webBundleBuiltAtMs: otaBuiltAtMs,
        baseAppVersion: APP_VERSION,
        baseBundledHash: computeClientDistHash(bundledDirPath),
        installedVersion: relInfo.latestVersion || APP_VERSION,
        title: relInfo.title || 'New Software Update Ready',
        features: Array.isArray(relInfo.features) ? relInfo.features : [],
        fileCount: manifest.files.length,
        totalSizeBytes: downloadedBytes,
        stagedAt: new Date().toISOString()
      };
      fs.writeFileSync(stagedMetaPath, JSON.stringify(stagedMeta, null, 2), 'utf8');

      sendUpdateProgress({
        phase: 'ready',
        percent: 100,
        downloadedBytes,
        totalBytes: downloadedBytes,
        readyToInstall: true,
        message: 'Update downloaded & verified. Click Restart to Update.'
      });
      emitUpdateState({
        status: 'ready',
        percent: 100,
        downloadedBytes,
        totalBytes: downloadedBytes,
        latestVersion: stagedMeta.installedVersion,
        webBundleHash: manifest.webBundleHash,
        title: stagedMeta.title,
        features: stagedMeta.features,
        updateMode: 'OTA_CLOUD_BUNDLE',
        readyToApply: true,
        message: 'Restart to Update'
      });

      return stagedMeta;
    } catch (err) {
      fs.rmSync(stagingRoot, { recursive: true, force: true });
      emitUpdateState({ status: 'error', message: err?.message || 'Update download paused.' });
      throw err;
    }
  })();

  activeOtaStageTask = { hash: expectedHash, promise: runPromise };
  try {
    return await runPromise;
  } finally {
    if (activeOtaStageTask && activeOtaStageTask.hash === expectedHash) {
      activeOtaStageTask = null;
    }
  }
}

async function activateStagedOtaAndRestart() {
  if (activeBillingBusyState.busy) {
    emitUpdateState({
      status: 'ready',
      readyToApply: true,
      billingBusy: true,
      billingBusyReason: activeBillingBusyState.reason || 'Active billing or inventory operation in progress.',
      message: 'Active POS transaction detected — finish/hold bill before restarting.'
    });
    return {
      success: false,
      blockedByActiveTransaction: true,
      message: activeBillingBusyState.reason || 'Active billing or inventory operation is running. Complete or hold your bill before restarting.'
    };
  }

  const otaRoot = resolveOtaRootDir();
  const readyRoot = path.join(otaRoot, 'ready');
  const readyDist = path.join(readyRoot, 'dist');
  const stagedMetaPath = path.join(readyRoot, 'staged-meta.json');
  const activeDist = path.join(otaRoot, 'dist');
  const prevDist = path.join(otaRoot, 'dist.prev');
  const previousVer = getEffectiveDesktopVersion();

  let stagedMeta = null;
  if (fs.existsSync(stagedMetaPath) && fs.existsSync(path.join(readyDist, 'index.html'))) {
    stagedMeta = JSON.parse(fs.readFileSync(stagedMetaPath, 'utf8'));
  } else {
    const rel = await fetchLatestCloudRelease({ manual: true });
    stagedMeta = await downloadAndStageOtaBundle(rel.webBundleHash || '', rel);
  }

  updaterEngine.prepareRollbackCheckpoint(resolveDataDir(), {
    fromVersion: previousVer,
    toVersion: stagedMeta.installedVersion || previousVer,
    mode: 'OTA_CLOUD_BUNDLE',
    webBundleHash: stagedMeta.webBundleHash || ''
  });

  emitUpdateState({ status: 'restarting', percent: 100, message: 'Applying update & restarting...' });
  sendUpdateProgress({ phase: 'installing', percent: 98, downloadedBytes: stagedMeta.totalSizeBytes || 0, totalBytes: stagedMeta.totalSizeBytes || 0, message: 'Applying update & restarting...' });

  fs.mkdirSync(otaRoot, { recursive: true });
  fs.rmSync(prevDist, { recursive: true, force: true });
  if (fs.existsSync(activeDist)) {
    fs.renameSync(activeDist, prevDist);
  }
  try {
    fs.renameSync(readyDist, activeDist);
  } catch (swapErr) {
    if (fs.existsSync(prevDist) && !fs.existsSync(activeDist)) {
      fs.renameSync(prevDist, activeDist);
    }
    throw swapErr;
  }

  fs.writeFileSync(path.join(otaRoot, 'ota-meta.json'), JSON.stringify({ ...stagedMeta, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
  fs.rmSync(prevDist, { recursive: true, force: true });
  fs.rmSync(readyRoot, { recursive: true, force: true });

  try {
    vault.appendAudit('SYSTEM', 'DESKTOP_OTA_UPDATED', {
      webBundleHash: stagedMeta.webBundleHash,
      installedVersion: stagedMeta.installedVersion,
      fileCount: stagedMeta.fileCount
    });
    updaterEngine.confirmUpdateHealthy(resolveDataDir());
  } catch {
    // non-fatal
  }

  void reportUpdateTelemetryToCloud({
    fromVersion: getEffectiveDesktopVersion(),
    toVersion: stagedMeta.installedVersion || APP_VERSION,
    status: 'INSTALLED',
    progressPercent: 100
  });

  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.webContents.session.clearCache().catch(() => {});
  }

  sendUpdateProgress({ phase: 'done', percent: 100, downloadedBytes: stagedMeta.totalSizeBytes || 0, totalBytes: stagedMeta.totalSizeBytes || 0, message: 'Restarting with new features...' });

  setTimeout(() => {
    emitUpdateState({ status: 'idle', percent: 0, readyToApply: false, latestVersion: stagedMeta.installedVersion, webBundleHash: stagedMeta.webBundleHash, message: '' });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.reloadIgnoringCache();
    }
  }, 300);

  return {
    success: true,
    mode: 'OTA_CLOUD_BUNDLE',
    webBundleHash: stagedMeta.webBundleHash,
    installedVersion: stagedMeta.installedVersion
  };
}

async function applyOtaCloudBundleUpdate(expectedHash) {
  const rel = await fetchLatestCloudRelease({ manual: true });
  await downloadAndStageOtaBundle(expectedHash || rel.webBundleHash || '', rel);
  return activateStagedOtaAndRestart();
}

ipcMain.handle('desktop:apply-ready-update', async (evt) => {
  assertLocalSender(evt);
  return activateStagedOtaAndRestart();
});

ipcMain.handle('desktop:install-update', async (evt, payload) => {
  assertLocalSender(evt);
  if (activeBillingBusyState.busy) {
    return {
      success: false,
      blockedByActiveTransaction: true,
      message: activeBillingBusyState.reason || 'Active billing or inventory operation is running. Complete or hold your bill before installing.'
    };
  }
  const reqObj = payload && typeof payload === 'object' ? payload : { downloadUrl: String(payload || '') };
  const cloudUrl = getCloudApiBaseUrl();
  const targetUrlRaw = String(reqObj.downloadUrl || '').trim();
  const requestedMode = String(reqObj.updateMode || '').trim();
  const targetVersion = String(reqObj.latestVersion || APP_VERSION).replace(/^v/i, '');

  // Mode 1: Pushed Cloud Software Update (OTA Web Bundle inside .exe — no full setup needed!)
  if (requestedMode === 'OTA_CLOUD_BUNDLE' || !targetUrlRaw) {
    return applyOtaCloudBundleUpdate(String(reqObj.webBundleHash || '').trim());
  }

  // Mode 2: Full Windows Desktop .exe Installer Upgrade (Uses background-cached EXE if ready, else streams + silent fast reinstall!)
  let parsedUpdateUrl;
  try {
    parsedUpdateUrl = new URL(targetUrlRaw, cloudUrl);
  } catch {
    throw new Error('INVALID_UPDATE_URL: Update URL is malformed.');
  }
  if (parsedUpdateUrl.protocol !== 'https:' && parsedUpdateUrl.protocol !== 'http:') {
    throw new Error('INVALID_UPDATE_PROTOCOL: Only HTTP/HTTPS update URLs are permitted.');
  }

  const targetUrl = parsedUpdateUrl.toString();
  if (/\.exe(\?.*)?$/i.test(targetUrl)) {
    const dlResult = await downloadAndCacheExeUpdate({
      targetUrl,
      version: targetVersion,
      checksumSha256: String(reqObj.checksumSha256 || '')
    });

    if (dlResult?.status === 'fallback_browser') {
      await shell.openExternal(dlResult.targetUrl || targetUrl);
      return { success: true, mode: 'BROWSER_OPENED', message: 'Opened update download link in browser.' };
    }

    const installerPath = dlResult.filePath;

    sendUpdateProgress({
      phase: 'verifying',
      percent: 94,
      downloadedBytes: dlResult.sizeBytes || 0,
      totalBytes: dlResult.sizeBytes || 0,
      version: targetVersion,
      readyToInstall: true,
      message: 'Backing up Emergency Data Vault & preparing silent fast reinstall...'
    });

    // Create pre-update encrypted vault backup + rollback guard before overwriting EXE
    try {
      const backupDir = path.join(resolveDataDir(), 'backups');
      createAtomicVaultBackup(backupDir, 'PRE_UPDATE');
      updaterEngine.prepareRollbackCheckpoint(resolveDataDir(), {
        fromVersion: getEffectiveDesktopVersion(),
        toVersion: targetVersion,
        mode: 'EXE_INSTALLER'
      });
      void reportUpdateTelemetryToCloud({
        toVersion: targetVersion,
        status: 'INSTALLING',
        progressPercent: 99
      });
    } catch {
      // Do not block update if vault hasn't initialized bills yet
    }

    sendUpdateProgress({
      phase: 'installing',
      percent: 99,
      downloadedBytes: dlResult.sizeBytes || 0,
      totalBytes: dlResult.sizeBytes || 0,
      version: targetVersion,
      readyToInstall: true,
      message: `Fast reinstalling PHARMA SEVEN v${targetVersion} & relaunching automatically...`
    });

    if (process.platform === 'win32' && app.isPackaged) {
      // Silent NSIS fast upgrade (/S skips Secret Key & DataDir wizard) + auto-relaunch on new version
      const updaterBatPath = path.join(app.getPath('temp'), `ph7_self_update_${Date.now()}.cmd`);
      const batBody = [
        '@echo off',
        'timeout /t 2 /nobreak >nul',
        `"${installerPath}" /S`,
        'if errorlevel 1 (',
        `  "${installerPath}"`,
        ')',
        `start "" "${process.execPath}"`,
        `del /q "${installerPath}" >nul 2>&1`,
        'del /q "%~f0" >nul 2>&1'
      ].join('\r\n');
      fs.writeFileSync(updaterBatPath, batBody, 'utf8');
      const child = spawn('cmd.exe', ['/d', '/c', updaterBatPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      });
      child.unref();
    } else {
      const child = spawn(installerPath, ['/S'], { detached: true, stdio: 'ignore' });
      child.unref();
    }

    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 550);
    return { success: true, mode: 'INSTALLER_LAUNCHED', installerPath };
  }

  await shell.openExternal(targetUrl);
  return { success: true, mode: 'BROWSER_OPENED', message: 'Opened update link in browser.' };
});

// EMERGENCY OFFLINE POS IPC ENDPOINTS
ipcMain.handle('emergency:get-status', async (_evt, tenantCode) => {
  const conn = await checkCloudConnectivity();
  const timer = tickVaultWithSyncState(conn.reachable, conn.serverTimeUtc);
  const pendingBills = vault.getBills(tenantCode || null, false);
  const catalog = tenantCode ? vault.getCatalogSnapshot(tenantCode, '') : { medicines: [], snapshotTimeUtc: null };
  return {
    cloudReachable: conn.reachable,
    simulatedOffline,
    timer,
    pendingBillsCount: pendingBills.length,
    pendingBills,
    cachedMedicineCount: catalog.medicines?.length || 0,
    snapshotTimeUtc: catalog.snapshotTimeUtc,
    cloudApiUrl: getCloudApiBaseUrl()
  };
});

ipcMain.handle('emergency:cache-snapshot', async (_evt, { tenantCode, snapshot }) => {
  return vault.saveCatalogSnapshot(tenantCode, snapshot, snapshot?.serverTimeUtc);
});

ipcMain.handle('desktop:set-subscription-entitlement', async (evt, { tenantCode, payload }) => {
  assertLocalSender(evt);
  return vault.saveSubscriptionEntitlement(tenantCode, payload);
});

ipcMain.handle('desktop:get-subscription-entitlement', async (evt, tenantCode) => {
  assertLocalSender(evt);
  return vault.evaluateSubscriptionValidity(tenantCode);
});

ipcMain.handle('desktop:get-machine-identity', async (evt) => {
  assertLocalSender(evt);
  return { ...getHardwareDescriptor(), appVersion: APP_VERSION };
});

ipcMain.handle('desktop:register-security-session', async (evt, { tenantCode, authToken }) => {
  assertLocalSender(evt);
  if (tenantCode) {
    activeSecurityTenantCode = String(tenantCode);
    activeSecurityAuthToken = String(authToken || '');
    saveConfig({
      lastSecurityTenantCode: activeSecurityTenantCode,
      lastSecurityToken: activeSecurityAuthToken
    });
    void pollCloudSecurityHeartbeat();
    if (typeof triggerBackgroundUpdateCheck === 'function') {
      setTimeout(() => void triggerBackgroundUpdateCheck(false), 1500);
    }
  } else {
    activeSecurityTenantCode = '';
    activeSecurityAuthToken = '';
    saveConfig({ lastSecurityTenantCode: '', lastSecurityToken: '' });
  }
  const hw = getHardwareDescriptor();
  return {
    ok: true,
    deviceFingerprint: hw.fingerprint,
    requestCode: hw.requestCode || `REQ-${String(hw.fingerprint || '').slice(-8)}`
  };
});

ipcMain.handle('desktop:check-security-status', async (evt) => {
  assertLocalSender(evt);
  return await pollCloudSecurityHeartbeat();
});

ipcMain.handle('desktop:get-security-state', async (evt) => {
  assertLocalSender(evt);
  const hw = getHardwareDescriptor();
  return {
    ...currentDesktopSecurityState,
    deviceFingerprint: hw.fingerprint,
    requestCode: hw.requestCode || `REQ-${String(hw.fingerprint || '').slice(-8)}`,
    deviceName: hw.deviceName,
    operatingSystem: hw.operatingSystem,
    appVersion: APP_VERSION
  };
});

ipcMain.handle('emergency:get-bills', async (_evt, { tenantCode, includeSynced }) => {
  return vault.getBills(tenantCode || null, !!includeSynced);
});

ipcMain.handle('emergency:sync-to-cloud', async (_evt, { tenantCode, authToken, forceAcceptStockConflict = false }) => {
  const conn = await checkCloudConnectivity();
  if (!conn.reachable) {
    return { success: false, message: 'Cloud server is still unreachable. Connect to internet before synchronizing.' };
  }

  const pending = vault.getBills(tenantCode || null, false);
  if (pending.length === 0) {
    vault.tickTimer({ isOnline: true, trustedServerTimeUtc: conn.serverTimeUtc, syncComplete: true });
    return { success: true, summary: { total: 0, synced: 0, duplicateSkipped: 0, conflicts: 0, failed: 0 }, reportItems: [] };
  }

  const headers = { 'Content-Type': 'application/json', 'x-tenant-id': tenantCode || pending[0].tenantCode };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const pushRes = await fetch(`${getCloudApiBaseUrl()}/api/sync/push`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      batchId: `REC-${Date.now()}`,
      idempotencyKey: `REC-BATCH-${Date.now()}`,
      forceAcceptStockConflict,
      transactions: pending.map((b) => ({
        txId: b.txId,
        idempotencyKey: b.idempotencyKey,
        type: 'INVOICE',
        payload: b.payload
      }))
    })
  });

  const report = await pushRes.json();
  if (!pushRes.ok) {
    throw new Error(report?.message || `Cloud sync rejected batch (HTTP ${pushRes.status})`);
  }

  if (Array.isArray(report.reportItems)) {
    vault.markSyncOutcomes(report.reportItems);
  }

  const remaining = vault.getBills(tenantCode || null, false).length;
  vault.tickTimer({
    isOnline: true,
    trustedServerTimeUtc: report.serverTimestamp || conn.serverTimeUtc,
    syncComplete: remaining === 0
  });

  return { ...report, remainingUnresolvedCount: remaining };
});

ipcMain.handle('emergency:resolve-conflict', async (_evt, { idempotencyKey, action }) => {
  return vault.resolveBillLocal(idempotencyKey, action);
});

ipcMain.handle('emergency:set-simulated-offline', async (_evt, offline) => {
  simulatedOffline = !!offline;
  const conn = await checkCloudConnectivity();
  return tickVaultWithSyncState(conn.reachable, conn.serverTimeUtc);
});

ipcMain.handle('emergency:get-cloud-config', async () => ({
  cloudApiUrl: getCloudApiBaseUrl(),
  simulatedOffline
}));

ipcMain.handle('emergency:set-cloud-url', async (evt, url) => {
  assertLocalSender(evt);
  if (!url) throw new Error('Cloud URL required');
  let parsed;
  try {
    parsed = new URL(String(url).trim());
  } catch {
    throw new Error('Invalid Cloud URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Cloud URL must use http:// or https://');
  }
  saveConfig({ cloudApiUrl: parsed.toString().replace(/\/+$/, '') });
  return { success: true, cloudApiUrl: getCloudApiBaseUrl() };
});

ipcMain.handle('emergency:get-audit-logs', async () => vault.getAuditLogs(100));

ipcMain.handle('desktop:set-scanner-auto-pick', async (_evt, enabled) => {
  scannerAutoPickMode = Boolean(enabled);
  return { ok: true, scannerAutoPickMode };
});

ipcMain.handle('desktop:get-scanner-hardware-status', async () => {
  return probeWindowsBarcodeScanners();
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  // Allow camera/media, Web Serial, WebHID & Bluetooth permissions for POS 1D/2D barcode scanners inside Electron shell
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      const allowed = ['media', 'mediaKeySystem', 'clipboard-read', 'notifications', 'serial', 'hid', 'usb', 'bluetooth'];
      callback(allowed.includes(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      return ['media', 'clipboard-read', 'notifications', 'serial', 'hid', 'usb', 'bluetooth'].includes(permission);
    });
    session.defaultSession.setDevicePermissionHandler((details) => {
      return ['serial', 'hid', 'usb', 'bluetooth'].includes(details?.deviceType);
    });

    const isLikelyScannerSerialPort = (p) => {
      const text = `${p?.displayName || ''} ${p?.portName || ''}`.toLowerCase();
      return /scanner|barcode|evm|honeywell|zebra|symbol|datalogic|newland|rugtek|ch340|cp210|ftdi|pl2303|usb serial|cdc|bluetooth|spp/.test(text);
    };

    const isLikelyScannerHid = (d) => {
      const hasScannerUsage = Array.isArray(d?.collections) && d.collections.some((c) => c.usagePage === 0x8c);
      const name = String(d?.productName || '');
      return hasScannerUsage || /scanner|barcode|evm|honeywell|zebra|symbol|datalogic|newland|rugtek|pos/i.test(name);
    };

    // Enable Web Serial COM Port selection (supports silent auto-connect + manual picker)
    session.defaultSession.on('select-serial-port', (event, portList, _webContents, callback) => {
      event.preventDefault();
      if (!portList || portList.length === 0) {
        callback('');
        return;
      }

      const cfg = readConfig();
      const savedPortName = cfg.lastScannerSerialPort;
      const savedMatch = savedPortName ? portList.find((p) => p.portName === savedPortName) : null;
      const scannerMatches = portList.filter(isLikelyScannerSerialPort);

      if (scannerAutoPickMode) {
        const autoTarget = savedMatch || scannerMatches[0] || (portList.length === 1 && portList[0].vendorId ? portList[0] : null);
        if (autoTarget) {
          saveConfig({ lastScannerSerialPort: autoTarget.portName });
          callback(autoTarget.portId);
        } else {
          callback('');
        }
        return;
      }

      if (portList.length === 1) {
        saveConfig({ lastScannerSerialPort: portList[0].portName });
        callback(portList[0].portId);
        return;
      }
      const labels = portList.map(
        (p, idx) => `${idx + 1}. ${p.displayName || p.portName || 'Serial Port'}${p.vendorId ? ` (VID:${String(p.vendorId).toUpperCase()})` : ''}`
      );
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: 'question',
        title: 'Select 2D Barcode Scanner COM Port',
        message: 'Choose the USB / Bluetooth COM port for your 2D Barcode Scanner Gun:',
        buttons: [...labels, 'Cancel'],
        cancelId: labels.length
      });
      if (choice >= 0 && choice < portList.length) {
        saveConfig({ lastScannerSerialPort: portList[choice].portName });
        callback(portList[choice].portId);
      } else {
        callback('');
      }
    });

    // Enable WebHID selection for USB HID-POS 2D Barcode Scanners
    session.defaultSession.on('select-hid-device', (event, details, callback) => {
      event.preventDefault();
      const devices = details?.deviceList || [];
      if (devices.length === 0) {
        callback('');
        return;
      }
      const scannerDevices = devices.filter(isLikelyScannerHid);
      if (scannerAutoPickMode) {
        if (scannerDevices.length > 0) {
          callback(scannerDevices[0].deviceId);
        } else {
          callback('');
        }
        return;
      }

      const candidates = scannerDevices.length > 0 ? scannerDevices : devices;
      if (candidates.length === 1) {
        callback(candidates[0].deviceId);
        return;
      }
      const labels = candidates
        .slice(0, 8)
        .map((d, idx) => `${idx + 1}. ${d.productName || 'USB HID Device'} (VID:${Number(d.vendorId || 0).toString(16).toUpperCase()})`);
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: 'question',
        title: 'Select USB HID 2D Barcode Scanner',
        message: 'Choose your USB 2D Barcode Scanner device:',
        buttons: [...labels, 'Cancel'],
        cancelId: labels.length
      });
      if (choice >= 0 && choice < Math.min(candidates.length, 8)) {
        callback(candidates[choice].deviceId);
      } else {
        callback('');
      }
    });

    // Enable Bluetooth BLE device selection if a BLE-only scanner is paired
    session.defaultSession.on('select-bluetooth-device', (event, deviceList, callback) => {
      event.preventDefault();
      if (!deviceList || deviceList.length === 0) {
        callback('');
        return;
      }
      const scannerBle = deviceList.find((d) =>
        /scanner|barcode|evm|honeywell|zebra|symbol|datalogic|newland|rugtek/i.test(d.deviceName || '')
      );
      if (scannerBle) {
        callback(scannerBle.deviceId);
      } else {
        callback(deviceList[0].deviceId);
      }
    });
  }
  setupTray();
  await createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (timerInterval) clearInterval(timerInterval);
  if (updateCheckInterval) clearInterval(updateCheckInterval);
  if (scannerWatchInterval) clearInterval(scannerWatchInterval);
  if (securityHeartbeatInterval) clearInterval(securityHeartbeatInterval);
  if (localShellServer) {
    try { localShellServer.close(); } catch {}
  }
  if (vault?.db) {
    try {
      vault.db.exec('PRAGMA wal_checkpoint(PASSIVE);');
      vault.db.close();
    } catch {}
  }
});

app.on('window-all-closed', () => {
  isQuitting = true;
  if (timerInterval) clearInterval(timerInterval);
  if (updateCheckInterval) clearInterval(updateCheckInterval);
  if (scannerWatchInterval) clearInterval(scannerWatchInterval);
  if (securityHeartbeatInterval) clearInterval(securityHeartbeatInterval);
  if (localShellServer) {
    try { localShellServer.close(); } catch {}
  }
  if (vault?.db) {
    try { vault.db.close(); } catch {}
  }
  if (process.platform !== 'darwin') app.quit();
});
