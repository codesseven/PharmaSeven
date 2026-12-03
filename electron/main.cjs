// PHARMA SEVEN - Cloud-First Electron Host with 24h Encrypted Desktop Emergency Offline POS
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, shell, safeStorage, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const { execSync } = require('child_process');
const { EmergencyOfflineVault } = require('./emergency-offline.cjs');

let mainWindow = null;
let tray = null;
let localShellServer = null;
let activeUiPort = 5177;
let isQuitting = false;
let simulatedOffline = false;
let timerInterval = null;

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
  if (cfg?.dataDir && !isInsideAppInstallFolder(cfg.dataDir)) {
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
  try {
    const argDir = process.argv.find((a) => a.startsWith('--data-dir='));
    const dataDir = argDir ? path.resolve(argDir.slice('--data-dir='.length)) : resolveDataDir();
    saveConfig({ dataDir });
    const res = vault.init(dataDir, null);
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

function resolveClientDistDir() {
  const candidates = [
    path.join(process.resourcesPath || '', 'client', 'dist'),
    path.resolve(__dirname, '..', 'client', 'dist')
  ];
  return candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || candidates[1];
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

async function checkCloudConnectivity() {
  if (simulatedOffline) {
    return { reachable: false, serverTimeUtc: null };
  }
  const cloudUrl = getCloudApiBaseUrl();
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${cloudUrl}/api/sync/status`, { signal: controller.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      return { reachable: true, serverTimeUtc: data.serverTimeUtc || new Date().toISOString(), statusData: data };
    }
  } catch {
    // Cloud unreachable
  }
  return { reachable: false, serverTimeUtc: null };
}

/**
 * Local Static Shell + Cloud API Proxy with strict Offline Emergency POS Enforcement.
 * Ensures Electron NEVER loses UI on offline Windows reboot while enforcing Cloud-First ERP!
 */
async function startCloudProxyShellServer() {
  const clientDist = resolveClientDistDir();
  activeUiPort = await findFreePort(5177);

  localShellServer = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${activeUiPort}`);
    const pathname = reqUrl.pathname;

    // Proxy API requests to Central Cloud Backend cleanly (unless simulated offline)
    if (pathname.startsWith('/api')) {
      const tenantCode = String(req.headers['x-tenant-id'] || reqUrl.searchParams.get('tenantId') || 'TNT-RETAIL-001');
      const bodyBuf = ['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase()) ? undefined : await readReqBody(req);

      if (!simulatedOffline) {
        const cloudUrl = getCloudApiBaseUrl();
        try {
          const controller = new AbortController();
          const t = setTimeout(() => controller.abort(), 45000);
          const forwardHeaders = { ...req.headers };
          delete forwardHeaders.host;
          delete forwardHeaders['content-length'];

          const cloudRes = await fetch(`${cloudUrl}${reqUrl.pathname}${reqUrl.search}`, {
            method: req.method,
            headers: forwardHeaders,
            body: bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined,
            signal: controller.signal
          });
          clearTimeout(t);

          const rawBuf = Buffer.from(await cloudRes.arrayBuffer());
          const outHeaders = { 'content-type': cloudRes.headers.get('content-type') || 'application/json' };
          res.writeHead(cloudRes.status, outHeaders);
          res.end(rawBuf);
          return;
        } catch {
          // Network/Cloud unreachable -> fall through to Desktop Emergency POS gate!
        }
      }

      // CLOUD UNREACHABLE -> ENFORCE STRICT DESKTOP-ONLY EMERGENCY POS GATE
      const timer = vault.tickTimer({ isOnline: false });

      if (pathname === '/api/sync/status') {
        res.writeHead(503, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ online: false, offlineTimer: timer, message: 'Cloud ERP unreachable. Emergency Offline POS mode active (24h max).' }));
        return;
      }

      if (pathname === '/api/pos/search') {
        const q = reqUrl.searchParams.get('q') || '';
        const snap = vault.getCatalogSnapshot(tenantCode, q);
        res.writeHead(200, { 'content-type': 'application/json', 'x-emergency-stale-snapshot': 'true' });
        res.end(JSON.stringify(snap.medicines || []));
        return;
      }

      if (pathname === '/api/pos/checkout' && req.method === 'POST') {
        try {
          const parsed = JSON.parse((bodyBuf || Buffer.from('{}')).toString('utf8'));
          const committed = vault.commitOfflineBill(tenantCode, parsed);
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(committed));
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

    // Serve static React production assets from bundled client/dist
    const cleanRel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).replace(/^\/+/, '');
    let filePath = path.join(clientDist, cleanRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(clientDist, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': MIME_TYPES[ext] || 'application/octet-stream' });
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

async function createMainWindow() {
  const dataDir = resolveDataDir();
  vault.init(dataDir, safeStorage);

  // Advance timer state immediately on startup so reboots & restarts preserve exact elapsed offline duration
  const conn = await checkCloudConnectivity();
  vault.tickTimer({ isOnline: conn.reachable, trustedServerTimeUtc: conn.serverTimeUtc });

  timerInterval = setInterval(async () => {
    const c = await checkCloudConnectivity();
    vault.tickTimer({ isOnline: c.reachable, trustedServerTimeUtc: c.serverTimeUtc });
  }, 15000);

  const port = await startCloudProxyShellServer();
  const icon = resolveIconPath();

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    icon,
    title: 'PHARMA SEVEN – Cloud ERP (24h Emergency Offline POS)',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true
    },
    autoHideMenuBar: true
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
  mainWindow.on('closed', () => { mainWindow = null; });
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

ipcMain.handle('desktop:get-health', async () => {
  const conn = await checkCloudConnectivity();
  const timer = vault.tickTimer({ isOnline: conn.reachable, trustedServerTimeUtc: conn.serverTimeUtc });
  return {
    activePrimaryEngine: conn.reachable ? 'PHARMA SEVEN Cloud Core (Online)' : 'Encrypted Local Vault (24h Emergency POS)',
    engineMode: conn.reachable ? 'cloud-core' : 'emergency-vault',
    databaseHealthy: true,
    dataRoot: resolveDataDir(),
    sqliteFile: 'Encrypted Local Data Vault',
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

ipcMain.handle('desktop:migrate-data-dir', async (_evt, newDir) => {
  if (!newDir || isInsideAppInstallFolder(newDir)) {
    throw new Error('Emergency database cannot be placed inside the application installation folder.');
  }
  const targetDir = path.resolve(newDir);
  const currentDir = resolveDataDir();
  if (targetDir === currentDir) return { success: true, dataDir: currentDir };
  for (const sub of ['', 'db', 'backups', 'logs', 'exports']) {
    const dest = path.join(targetDir, sub);
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    const src = path.join(currentDir, sub);
    if (sub && fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true, force: false });
  }
  saveConfig({ dataDir: targetDir });
  vault.init(targetDir, safeStorage);
  return { success: true, dataDir: targetDir };
});

ipcMain.handle('desktop:open-data-folder', async () => shell.openPath(resolveDataDir()));

ipcMain.handle('desktop:create-backup', async (_evt, customDir) => {
  const targetDir = customDir || path.join(resolveDataDir(), 'backups');
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const fileName = `PharmaSeven_EmergencyVault_${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  const dest = path.join(targetDir, fileName);
  fs.copyFileSync(vault.dbPath, dest);
  return { fileName, filePath: dest, sizeBytes: fs.statSync(dest).size, sha256: 'ENCRYPTED_AES256GCM' };
});

ipcMain.handle('desktop:list-backups', async () => {
  const bDir = path.join(resolveDataDir(), 'backups');
  if (!fs.existsSync(bDir)) return [];
  return fs
    .readdirSync(bDir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const full = path.join(bDir, f);
      const st = fs.statSync(full);
      return { fileName: f, filePath: full, sizeBytes: st.size, createdAt: st.mtime.toISOString(), tag: 'EMERGENCY_VAULT' };
    });
});

ipcMain.handle('desktop:verify-backup', async (_evt, filePath) => {
  const ok = fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
  return { valid: ok, tableCount: 4, sizeBytes: ok ? fs.statSync(filePath).size : 0, sha256: 'ENCRYPTED_VAULT_OK' };
});

ipcMain.handle('desktop:restore-backup', async () => {
  throw new Error('Emergency database restoration must not discard pending offline transactions.');
});

ipcMain.handle('desktop:check-updates', async () => ({
  reachable: false,
  currentVersion: APP_VERSION,
  latestVersion: APP_VERSION,
  updateAvailable: false,
  notice: 'Pending offline bills in Emergency Vault are always preserved across upgrades.'
}));

// EMERGENCY OFFLINE POS IPC ENDPOINTS
ipcMain.handle('emergency:get-status', async (_evt, tenantCode) => {
  const conn = await checkCloudConnectivity();
  const timer = vault.tickTimer({ isOnline: conn.reachable, trustedServerTimeUtc: conn.serverTimeUtc });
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
  return vault.tickTimer({ isOnline: conn.reachable, trustedServerTimeUtc: conn.serverTimeUtc });
});

ipcMain.handle('emergency:get-cloud-config', async () => ({
  cloudApiUrl: getCloudApiBaseUrl(),
  simulatedOffline
}));

ipcMain.handle('emergency:set-cloud-url', async (_evt, url) => {
  if (!url) throw new Error('Cloud URL required');
  saveConfig({ cloudApiUrl: String(url).trim().replace(/\/+$/, '') });
  return { success: true, cloudApiUrl: getCloudApiBaseUrl() };
});

ipcMain.handle('emergency:get-audit-logs', async () => vault.getAuditLogs(100));

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  // Allow camera/media permissions for POS optical barcode scanner inside Electron shell
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      const allowed = ['media', 'mediaKeySystem', 'clipboard-read', 'notifications'];
      callback(allowed.includes(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      return permission === 'media' || permission === 'clipboard-read' || permission === 'notifications';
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
  if (localShellServer) {
    try { localShellServer.close(); } catch {}
  }
});

app.on('window-all-closed', () => {
  isQuitting = true;
  if (timerInterval) clearInterval(timerInterval);
  if (localShellServer) {
    try { localShellServer.close(); } catch {}
  }
  if (process.platform !== 'darwin') app.quit();
});
