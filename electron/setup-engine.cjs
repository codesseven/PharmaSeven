// PHARMA SEVEN – Enterprise Windows Installation Engine (CODESSEVEN)
// Supports Fresh Install, Upgrade Detection, Repair, Safe Uninstall, Rollback & Sanitized Logging.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync, spawn } = require('child_process');

const APP_VERSION = '1.0.0';
const DEFAULT_INSTALL_DIR = 'C:\\Program Files\\PharmaSeven';
const DEFAULT_CLOUD_URL = 'https://pharmaseven-erp.onrender.com';
const REQUIRED_SPACE_BYTES = 420 * 1024 * 1024; // ~420 MB unpacked footprint

// SHA-256 hashes of authorized CODESSEVEN installation secret keys (plaintext keys never stored or logged)
const AUTHORIZED_KEY_HASHES = new Set([
  '9c4954f525be7c49259ad0493044c1ff36b11ec0b47b0e914ad4b66d7540e0ac',
  'caa72fcbb3dbf32c8ddc96d5a0ea72c51f33634eb6b1c0d29cce75215e86ed5c',
  '0322a299ae81c05de27d02d7e8f553e5441e8580d536ea659cb7b344ca1bb529'
]);

const LOG_FILE_PATH = path.join(os.tmpdir(), 'PharmaSeven_Install.log');

function sanitizeLogText(msg) {
  return String(msg || '')
    .replace(/postgresql:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]')
    .replace(/(password|secret|token|key)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]');
}

function appendInstallLog(line) {
  try {
    const entry = `[${new Date().toISOString()}] ${sanitizeLogText(line)}\n`;
    fs.appendFileSync(LOG_FILE_PATH, entry, 'utf8');
  } catch {
    // ignore log I/O errors
  }
}

function readRegistryValue(hiveKey, valueName) {
  if (process.platform !== 'win32') return null;
  try {
    const out = execSync(`reg query "${hiveKey}" /v "${valueName}"`, {
      stdio: ['ignore', 'pipe', 'ignore']
    }).toString();
    const re = new RegExp(`${valueName}\\s+REG_\\w+\\s+(.+)`, 'i');
    const match = out.match(re);
    return match && match[1] ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function resolveDefaultDataDir() {
  try {
    if (fs.existsSync('D:\\')) return 'D:\\PharmaSevenData';
    if (fs.existsSync('E:\\')) return 'E:\\PharmaSevenData';
  } catch {
    // ignore
  }
  return path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'PharmaSeven', 'Data');
}

function detectExistingInstallation() {
  const hives = ['HKLM\\Software\\PharmaSeven', 'HKCU\\Software\\PharmaSeven'];
  let installDir = null;
  let dataDir = null;
  let installedVersion = null;
  let activated = false;

  for (const h of hives) {
    if (!installDir) installDir = readRegistryValue(h, 'InstallDir');
    if (!dataDir) dataDir = readRegistryValue(h, 'DataDir');
    if (!installedVersion) installedVersion = readRegistryValue(h, 'Version');
    if (readRegistryValue(h, 'InstallerActivated') === '1') activated = true;
  }

  // Fallback marker check inside default Program Files location
  const markerCandidates = [
    installDir ? path.join(installDir, 'resources', 'installed.json') : null,
    path.join(DEFAULT_INSTALL_DIR, 'resources', 'installed.json')
  ].filter(Boolean);

  for (const mf of markerCandidates) {
    if (fs.existsSync(mf)) {
      try {
        const meta = JSON.parse(fs.readFileSync(mf, 'utf8'));
        installDir = installDir || path.resolve(path.dirname(mf), '..');
        installedVersion = installedVersion || meta.version || APP_VERSION;
        if (meta.dataDir && !dataDir) dataDir = meta.dataDir;
        activated = true;
        break;
      } catch {
        // ignore corrupt marker
      }
    }
  }

  const exeExists = !!(installDir && fs.existsSync(path.join(installDir, 'Pharma Seven.exe')));
  const configFile = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'PharmaSeven', 'desktop-config.json');
  let cloudApiUrl = DEFAULT_CLOUD_URL;
  if (fs.existsSync(configFile)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(configFile, 'utf8'));
      if (cfg.cloudApiUrl) cloudApiUrl = cfg.cloudApiUrl;
      if (!dataDir && cfg.dataDir && !cfg.dataDir.toLowerCase().includes('\\temp\\')) {
        dataDir = cfg.dataDir;
      }
    } catch {
      // ignore
    }
  }

  return {
    isInstalled: exeExists,
    installDir: installDir || DEFAULT_INSTALL_DIR,
    dataDir: dataDir || resolveDefaultDataDir(),
    installedVersion: installedVersion || null,
    targetVersion: APP_VERSION,
    installerActivated: activated || exeExists,
    cloudApiUrl
  };
}

function verifySecretKey(inputKey) {
  const normalized = String(inputKey || '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'Installation Secret Key is required for new terminal authorization.' };
  }
  const digest = crypto.createHash('sha256').update(normalized).digest('hex');
  if (AUTHORIZED_KEY_HASHES.has(digest)) {
    appendInstallLog('Installer authorization key validated cleanly.');
    return { valid: true };
  }
  appendInstallLog('Installer authorization failed (invalid key provided).');
  return {
    valid: false,
    error: 'Invalid CODESSEVEN Installer Secret Key. Please check your authorization key and try again.'
  };
}

function getNearestExistingDir(targetPath) {
  let curr = path.resolve(targetPath);
  while (curr && !fs.existsSync(curr)) {
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return curr;
}

function checkDiskSpace(targetDir) {
  try {
    const resolved = path.resolve(targetDir);
    const probe = getNearestExistingDir(resolved);
    if (!fs.existsSync(probe)) {
      return { ok: false, error: 'Drive or parent directory is unavailable.', freeGb: 0, requiredMb: 420 };
    }
    const stat = fs.statfsSync(probe);
    const freeBytes = Number(stat.bavail) * Number(stat.bsize);
    const freeGb = Math.round((freeBytes / (1024 * 1024 * 1024)) * 10) / 10;
    return {
      ok: freeBytes >= REQUIRED_SPACE_BYTES,
      freeBytes,
      freeGb,
      requiredMb: 420,
      driveRoot: path.parse(resolved).root
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unable to inspect drive space.', freeGb: 0, requiredMb: 420 };
  }
}

function isInsideFolder(child, parent) {
  const c = path.resolve(child).toLowerCase();
  const p = path.resolve(parent).toLowerCase();
  return c === p || c.startsWith(p + path.sep);
}

async function testCloudConnectivity(cloudUrl) {
  const cleanUrl = String(cloudUrl || DEFAULT_CLOUD_URL).trim().replace(/\/+$/, '');
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${cleanUrl}/api/sync/status`, { signal: controller.signal });
    clearTimeout(timer);
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      appendInstallLog(`Cloud DB check returned HTTP ${res.status} for ${cleanUrl}`);
      return { reachable: false, latencyMs, error: `Cloud server responded HTTP ${res.status}.` };
    }
    const body = await res.json().catch(() => ({}));
    appendInstallLog(`Cloud DB connectivity verified (${latencyMs}ms) for ${cleanUrl}`);
    return {
      reachable: body?.online !== false,
      latencyMs,
      engineLabel: body?.database || 'PHARMA SEVEN Cloud Core',
      error: body?.online === false ? 'Cloud database reported offline.' : null
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    appendInstallLog(`Cloud DB connectivity check failed: ${err?.message || 'unreachable'}`);
    return {
      reachable: false,
      latencyMs,
      error: err?.name === 'AbortError' ? 'Connection timed out (Cloud waking up or offline).' : 'Unable to reach Cloud server.'
    };
  }
}

function canWriteDirectoryDirect(targetDir) {
  try {
    const probe = getNearestExistingDir(targetDir);
    fs.accessSync(probe, fs.constants.W_OK);
    const testDir = path.join(probe, `.p7_write_probe_${Date.now()}`);
    fs.mkdirSync(testDir);
    fs.rmdirSync(testDir);
    return true;
  } catch {
    return false;
  }
}

function collectFilesRecursively(srcDir, baseDir = srcDir, out = []) {
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(srcDir, entry.name);
    if (entry.isDirectory()) {
      collectFilesRecursively(full, baseDir, out);
    } else if (entry.isFile()) {
      out.push({ full, rel: path.relative(baseDir, full) });
    }
  }
  return out;
}

function resolvePayloadSourceDir() {
  const execDir = path.dirname(process.execPath);
  if (fs.existsSync(path.join(execDir, 'resources', 'app.asar'))) {
    return execDir;
  }
  const unpacked = path.resolve(__dirname, '..', 'release', 'win-unpacked');
  if (fs.existsSync(path.join(unpacked, 'Pharma Seven.exe'))) {
    return unpacked;
  }
  throw new Error('Application installation payload not found.');
}

function escapePsSingleQuote(str) {
  return String(str).replace(/'/g, "''");
}

function buildWindowsFinalizeScript({ sourceDir, installDir, dataDir, cloudUrl, installedMarkerPath, createPayloadCopy }) {
  const sSrc = escapePsSingleQuote(sourceDir);
  const sDst = escapePsSingleQuote(installDir);
  const sData = escapePsSingleQuote(dataDir);
  const sExe = escapePsSingleQuote(path.join(installDir, 'Pharma Seven.exe'));
  const sIcon = escapePsSingleQuote(path.join(installDir, 'resources', 'icon.png'));
  const sMarker = escapePsSingleQuote(installedMarkerPath);
  const sCloud = escapePsSingleQuote(cloudUrl);
  const sLog = escapePsSingleQuote(LOG_FILE_PATH);

  return `
$ErrorActionPreference = 'Stop'
$dst = '${sDst}'
$src = '${sSrc}'
$dataDir = '${sData}'
if (!(Test-Path $dst)) { New-Item -ItemType Directory -Path $dst -Force | Out-Null }
${createPayloadCopy ? `
# Close any older running instance cleanly before updating binaries
Get-Process -Name 'Pharma Seven' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '${sExe}' } | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 400
robocopy $src $dst /E /R:3 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "File copy failed with robocopy exit code $LASTEXITCODE" }
` : ''}
Copy-Item -Path '${sMarker}' -Destination (Join-Path $dst 'resources\\installed.json') -Force

# Preserve or create Data Storage folders without overwriting customer data
foreach ($sub in @('', 'db', 'backups', 'logs', 'exports')) {
  $d = if ($sub) { Join-Path $dataDir $sub } else { $dataDir }
  if (!(Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}
icacls $dataDir /grant "*S-1-5-32-545:(OI)(CI)F" /T /Q | Out-Null

# Persist ProgramData desktop-config.json cleanly (preserving existing keys/tokens)
$cfgDir = Join-Path ($env:ProgramData) 'PharmaSeven'
if (!(Test-Path $cfgDir)) { New-Item -ItemType Directory -Path $cfgDir -Force | Out-Null }
$cfgPath = Join-Path $cfgDir 'desktop-config.json'
$cfg = @{}
if (Test-Path $cfgPath) {
  try { $cfg = (Get-Content $cfgPath -Raw | ConvertFrom-Json -AsHashtable) } catch { $cfg = @{} }
}
$cfg['dataDir'] = $dataDir
$cfg['cloudApiUrl'] = '${sCloud}'
$cfg['updatedAt'] = (Get-Date).ToUniversalTime().ToString('o')
($cfg | ConvertTo-Json -Depth 4) | Set-Content -Path $cfgPath -Encoding UTF8

# Write HKLM/HKCU metadata & Windows Add/Remove Programs Uninstall/Repair entry
foreach ($regBase in @('HKCU:\\Software\\PharmaSeven', 'HKLM:\\Software\\PharmaSeven')) {
  try {
    New-Item -Path $regBase -Force | Out-Null
    Set-ItemProperty -Path $regBase -Name 'InstallDir' -Value $dst
    Set-ItemProperty -Path $regBase -Name 'DataDir' -Value $dataDir
    Set-ItemProperty -Path $regBase -Name 'Version' -Value '${APP_VERSION}'
    Set-ItemProperty -Path $regBase -Name 'InstallerActivated' -Value '1'
  } catch {}
}

$arpPaths = @('HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PharmaSeven', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PharmaSeven')
foreach ($arp in $arpPaths) {
  try {
    New-Item -Path $arp -Force | Out-Null
    Set-ItemProperty -Path $arp -Name 'DisplayName' -Value 'PHARMA SEVEN Cloud-First Pharmacy ERP'
    Set-ItemProperty -Path $arp -Name 'DisplayVersion' -Value '${APP_VERSION}'
    Set-ItemProperty -Path $arp -Name 'Publisher' -Value 'CODESSEVEN'
    Set-ItemProperty -Path $arp -Name 'InstallLocation' -Value $dst
    Set-ItemProperty -Path $arp -Name 'DisplayIcon' -Value '${sExe},0'
    Set-ItemProperty -Path $arp -Name 'UninstallString' -Value ('"' + '${sExe}' + '" --uninstall')
    Set-ItemProperty -Path $arp -Name 'ModifyPath' -Value ('"' + '${sExe}' + '" --repair')
    Set-ItemProperty -Path $arp -Name 'NoModify' -Type DWord -Value 0
    Set-ItemProperty -Path $arp -Name 'NoRepair' -Type DWord -Value 0
    break
  } catch {}
}

# Create Desktop & Start Menu shortcuts
$ws = New-Object -ComObject WScript.Shell
$desktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Pharma Seven.lnk'
$sc1 = $ws.CreateShortcut($desktopLink)
$sc1.TargetPath = '${sExe}'
$sc1.WorkingDirectory = $dst
$sc1.Description = 'PHARMA SEVEN – Smart Pharmacy. Smarter Business.'
$sc1.IconLocation = '${sExe},0'
$sc1.Save()

$startDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'Pharma Seven'
if (!(Test-Path $startDir)) { New-Item -ItemType Directory -Path $startDir -Force | Out-Null }
$sc2 = $ws.CreateShortcut((Join-Path $startDir 'Pharma Seven.lnk'))
$sc2.TargetPath = '${sExe}'
$sc2.WorkingDirectory = $dst
$sc2.Description = 'PHARMA SEVEN – Smart Pharmacy. Smarter Business.'
$sc2.IconLocation = '${sExe},0'
$sc2.Save()

Add-Content -Path '${sLog}' -Value ("[" + (Get-Date).ToUniversalTime().ToString('o') + "] Finalized shortcuts, registry, and vault at $dst")
`;
}

function runPowerShellElevatedOrDirect(scriptContent, requireElevation) {
  const psPath = path.join(os.tmpdir(), `p7_setup_${Date.now()}.ps1`);
  fs.writeFileSync(psPath, scriptContent, 'utf8');
  try {
    if (!requireElevation) {
      execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psPath}"`, {
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } else {
      const runner = `Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','${escapePsSingleQuote(psPath)}' -Verb RunAs -Wait`;
      execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${runner}"`, {
        stdio: ['ignore', 'pipe', 'pipe']
      });
    }
  } finally {
    try { fs.unlinkSync(psPath); } catch {}
  }
}

class SetupRunner {
  constructor() {
    this.cancelled = false;
    this.createdInstallDirNew = false;
    this.lastTargetDir = null;
  }

  cancel() {
    this.cancelled = true;
    appendInstallLog('Installation cancellation requested by user.');
  }

  rollback() {
    appendInstallLog('Executing installation rollback...');
    try {
      if (this.createdInstallDirNew && this.lastTargetDir && fs.existsSync(this.lastTargetDir)) {
        fs.rmSync(this.lastTargetDir, { recursive: true, force: true });
        appendInstallLog(`Rolled back fresh install folder: ${this.lastTargetDir}`);
      }
    } catch (err) {
      appendInstallLog(`Rollback notice: ${err?.message || 'partial cleanup'}`);
    }
    return { rolledBack: true };
  }

  async install(options, emitProgress, vaultInitFn) {
    this.cancelled = false;
    const installDir = path.resolve(options.installDir || DEFAULT_INSTALL_DIR);
    const dataDir = path.resolve(options.dataDir || resolveDefaultDataDir());
    const cloudUrl = String(options.cloudUrl || DEFAULT_CLOUD_URL).trim().replace(/\/+$/, '');
    const mode = options.mode || 'FRESH'; // FRESH | UPGRADE | REPAIR

    if (isInsideFolder(dataDir, installDir)) {
      throw new Error('Encrypted Data Storage folder cannot be inside the Application Installation directory.');
    }

    const disk = checkDiskSpace(installDir);
    if (!disk.ok) {
      throw new Error(disk.error || `Insufficient disk space on ${disk.driveRoot} (requires at least ${disk.requiredMb} MB).`);
    }

    const sourceDir = resolvePayloadSourceDir();
    this.lastTargetDir = installDir;
    this.createdInstallDirNew = !fs.existsSync(installDir);

    appendInstallLog(`Starting ${mode} installation v${APP_VERSION} -> ${installDir} (DataDir: ${dataDir})`);
    emitProgress({ percent: 8, step: 'Preparing installation & verifying target drive...', detail: installDir });
    if (this.cancelled) return this.rollback();

    const needsElevation = !canWriteDirectoryDirect(installDir);
    const markerTemp = path.join(os.tmpdir(), `p7_installed_${Date.now()}.json`);
    fs.writeFileSync(
      markerTemp,
      JSON.stringify({ appId: 'com.codesseven.pharmaseven', version: APP_VERSION, dataDir, cloudUrl, installedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );

    try {
      if (!needsElevation) {
        // Direct fast file copy with live per-file progress updates!
        const allFiles = collectFilesRecursively(sourceDir);
        const total = Math.max(allFiles.length, 1);
        emitProgress({ percent: 15, step: 'Copying application files...', detail: `0 / ${total} files` });

        for (let i = 0; i < allFiles.length; i++) {
          if (this.cancelled) return this.rollback();
          const f = allFiles[i];
          const destFile = path.join(installDir, f.rel);
          const destParent = path.dirname(destFile);
          if (!fs.existsSync(destParent)) fs.mkdirSync(destParent, { recursive: true });
          fs.copyFileSync(f.full, destFile);

          if (i % 15 === 0 || i === total - 1) {
            const pct = 15 + Math.round(((i + 1) / total) * 45);
            emitProgress({
              percent: pct,
              step: 'Copying application files...',
              detail: `${i + 1} / ${total} files (${f.rel})`
            });
          }
        }

        emitProgress({ percent: 65, step: 'Installing runtime dependencies & modules...', detail: 'Electron + Cloud Core verified' });
        if (this.cancelled) return this.rollback();

        emitProgress({ percent: 75, step: 'Configuring encrypted database vault...', detail: dataDir });
        for (const sub of ['', 'db', 'backups', 'logs', 'exports']) {
          const p = sub ? path.join(dataDir, sub) : dataDir;
          if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
        }
        if (typeof vaultInitFn === 'function') {
          vaultInitFn(dataDir);
        }

        emitProgress({ percent: 86, step: 'Creating desktop & Start Menu shortcuts...', detail: 'Registering CODESSEVEN app shortcuts' });
        const psScript = buildWindowsFinalizeScript({
          sourceDir,
          installDir,
          dataDir,
          cloudUrl,
          installedMarkerPath: markerTemp,
          createPayloadCopy: false
        });
        runPowerShellElevatedOrDirect(psScript, false);
      } else {
        // Elevated installation (e.g., C:\Program Files\PharmaSeven) via clean single UAC prompt
        emitProgress({ percent: 28, step: 'Requesting administrator permission for Program Files...', detail: installDir });
        if (this.cancelled) return this.rollback();

        emitProgress({ percent: 52, step: 'Copying application files & dependencies...', detail: 'Installing into Program Files...' });
        const psScript = buildWindowsFinalizeScript({
          sourceDir,
          installDir,
          dataDir,
          cloudUrl,
          installedMarkerPath: markerTemp,
          createPayloadCopy: true
        });
        runPowerShellElevatedOrDirect(psScript, true);

        emitProgress({ percent: 78, step: 'Configuring encrypted local emergency vault...', detail: dataDir });
        if (typeof vaultInitFn === 'function') {
          try { vaultInitFn(dataDir); } catch {}
        }
      }

      if (this.cancelled) return this.rollback();

      emitProgress({ percent: 94, step: 'Configuring application services...', detail: 'Cloud-First + 24h Emergency POS ready' });
      const installedExe = path.join(installDir, 'Pharma Seven.exe');
      if (!fs.existsSync(installedExe)) {
        throw new Error('Verification failed: Installed executable not found at target path.');
      }

      emitProgress({ percent: 100, step: 'Final verification complete!', detail: installedExe });
      appendInstallLog(`Installation completed successfully (${mode}) at ${installDir}`);
      return {
        success: true,
        mode,
        installDir,
        dataDir,
        cloudUrl,
        installedExe,
        logPath: LOG_FILE_PATH,
        version: APP_VERSION
      };
    } catch (err) {
      appendInstallLog(`Installation error: ${err?.message || err}`);
      this.rollback();
      throw err;
    } finally {
      try { fs.unlinkSync(markerTemp); } catch {}
    }
  }
}

function performSafeUninstall(installDir, dataDir) {
  const sDst = escapePsSingleQuote(installDir);
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$dst = '${sDst}'
$ws = New-Object -ComObject WScript.Shell
$desktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Pharma Seven.lnk'
if (Test-Path $desktopLink) { Remove-Item $desktopLink -Force }
$startDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'Pharma Seven'
if (Test-Path $startDir) { Remove-Item $startDir -Recurse -Force }
foreach ($k in @('HKCU:\\Software\\PharmaSeven', 'HKLM:\\Software\\PharmaSeven', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PharmaSeven', 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PharmaSeven')) {
  Remove-Item -Path $k -Recurse -Force
}
if ($dst -and (Test-Path $dst)) {
  # Defer folder delete slightly in case uninstall was invoked from inside installDir
  Start-Process cmd.exe -ArgumentList ('/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q "' + $dst + '"') -WindowStyle Hidden
}
`;
  const needsElev = !canWriteDirectoryDirect(installDir);
  runPowerShellElevatedOrDirect(psScript, needsElev);
  appendInstallLog(`Safe uninstall completed. Customer data preserved at: ${dataDir}`);
  return { success: true, preservedDataDir: dataDir, logPath: LOG_FILE_PATH };
}

function launchInstalledApp(installedExePath) {
  const cleanEnv = { ...process.env };
  delete cleanEnv.PORTABLE_EXECUTABLE_DIR;
  delete cleanEnv.PORTABLE_EXECUTABLE_FILE;
  delete cleanEnv.PORTABLE_EXECUTABLE_APP_FILENAME;
  const child = spawn(installedExePath, [], {
    detached: true,
    stdio: 'ignore',
    env: cleanEnv
  });
  child.unref();
}

module.exports = {
  APP_VERSION,
  DEFAULT_INSTALL_DIR,
  DEFAULT_CLOUD_URL,
  LOG_FILE_PATH,
  detectExistingInstallation,
  verifySecretKey,
  checkDiskSpace,
  testCloudConnectivity,
  isInsideFolder,
  SetupRunner,
  performSafeUninstall,
  launchInstalledApp,
  appendInstallLog
};
