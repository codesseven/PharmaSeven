// PHARMA SEVEN - Stealth Multi-Layer Hardware Machine Anchor Generator (Main Process Only)
// Binds desktop installation and encrypted vault strictly to internal physical PC anchors
// without exposing matching criteria or raw hardware identifiers to client UI.
const crypto = require('crypto');
const os = require('os');
const { execSync } = require('child_process');

const INTERNAL_HW_HMAC_KEY = 'PHARMASEVEN_SILENT_HW_ANCHOR_V3_2026';
const INTERNAL_ATT_HMAC_KEY = 'PHARMASEVEN_SILENT_ATTESTATION_V3_2026';

let cachedDescriptor = null;

function safeExecTrim(cmd, timeoutMs = 2500) {
  try {
    const out = execSync(cmd, {
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    }).toString('utf8');
    return out.trim();
  } catch {
    return '';
  }
}

function readRegistryValue(keyPath, valueName) {
  if (process.platform !== 'win32') return '';
  const out = safeExecTrim(`reg query "${keyPath}" /v ${valueName}`, 1200);
  const escaped = valueName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = out.match(new RegExp(`${escaped}\\s+REG_\\w+\\s+([^\\r\\n]+)`, 'i'));
  return m && m[1] ? m[1].trim().toUpperCase() : '';
}

function readVolumeSerial() {
  if (process.platform !== 'win32') return '';
  const sysDrive = process.env.SystemDrive || 'C:';
  const out = safeExecTrim(`cmd /c vol ${sysDrive}`, 1200);
  const m = out.match(/Serial Number is\s+([0-9A-F-]+)/i);
  return m && m[1] ? m[1].trim().toUpperCase() : '';
}

function readBatchedCimAnchors() {
  if (process.platform !== 'win32') {
    return { uuid: '', boardSerial: '', cpuId: '', diskSerial: '', biosSerial: '' };
  }
  const psScript = [
    '$u=(Get-CimInstance Win32_ComputerSystemProduct -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty UUID)',
    '$b=(Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty SerialNumber)',
    '$c=(Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty ProcessorId)',
    '$d=(Get-CimInstance Win32_DiskDrive -ErrorAction SilentlyContinue | Sort-Object Index | Select-Object -First 1 -ExpandProperty SerialNumber)',
    '$s=(Get-CimInstance Win32_BIOS -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty SerialNumber)',
    '"$u|$b|$c|$d|$s"'
  ].join('; ');
  const raw = safeExecTrim(`powershell -NoProfile -NonInteractive -Command "${psScript}"`, 4000);
  if (!raw) {
    return { uuid: '', boardSerial: '', cpuId: '', diskSerial: '', biosSerial: '' };
  }
  const parts = raw.split('|').map((s) => String(s || '').trim().toUpperCase());
  const clean = (val) => {
    if (!val || val === 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF' || val === 'TO BE FILLED BY O.E.M.' || val === 'DEFAULT STRING' || val === 'NONE') {
      return '';
    }
    return val;
  };
  return {
    uuid: clean(parts[0]),
    boardSerial: clean(parts[1]),
    cpuId: clean(parts[2]),
    diskSerial: clean(parts[3]),
    biosSerial: clean(parts[4])
  };
}

function getHardwareDescriptor() {
  if (cachedDescriptor) return cachedDescriptor;

  // Instant kernel/registry anchors (deterministic across reboots)
  const machineGuid = readRegistryValue('HKLM\\SOFTWARE\\Microsoft\\Cryptography', 'MachineGuid');
  const hwProfileGuid = readRegistryValue('HKLM\\SYSTEM\\CurrentControlSet\\Control\\IDConfigDB\\Hardware Profiles\\0001', 'HwProfileGuid');
  const compHwId = readRegistryValue('HKLM\\SYSTEM\\CurrentControlSet\\Control\\SystemInformation', 'ComputerHardwareId');
  const boardProduct = readRegistryValue('HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS', 'BaseBoardProduct');
  const sysProduct = readRegistryValue('HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS', 'SystemProductName');
  const volSerial = readVolumeSerial();

  // Batched physical CIM/SMBIOS hardware anchors
  const cim = readBatchedCimAnchors();

  const cpus = os.cpus() || [];
  const cpuModel = cpus[0]?.model ? String(cpus[0].model).trim() : process.arch;
  const host = os.hostname() || 'WINDOWS-PC';
  const totalMemGb = Math.round((os.totalmem() || 0) / (1024 * 1024 * 1024));

  // Combine immutable physical anchors without host-name volatility
  const rawSeed = [
    process.platform,
    process.arch,
    machineGuid || 'NA',
    hwProfileGuid || 'NA',
    compHwId || 'NA',
    boardProduct || 'NA',
    sysProduct || 'NA',
    volSerial || 'NA',
    cim.uuid || 'NA',
    cim.boardSerial || 'NA',
    cim.cpuId || 'NA',
    cim.diskSerial || 'NA',
    cim.biosSerial || 'NA',
    cpuModel,
    String(totalMemGb)
  ].join('|');

  const digest = crypto
    .createHmac('sha256', INTERNAL_HW_HMAC_KEY)
    .update(rawSeed)
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();

  const fingerprint = `PH7-HW-${digest}`;
  const attestation = crypto
    .createHmac('sha256', INTERNAL_ATT_HMAC_KEY)
    .update(`${fingerprint}|${machineGuid}|${cim.uuid}|${cim.diskSerial}|${cim.cpuId}`)
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();
  const requestCode = `REQ-${digest.slice(-8)}`;
  const osRelease = process.platform === 'win32' ? `Windows ${os.release()} (${os.arch()})` : `${os.platform()} ${os.release()}`;

  cachedDescriptor = {
    fingerprint,
    requestCode,
    attestation,
    deviceName: host,
    operatingSystem: osRelease,
    arch: os.arch()
  };
  return cachedDescriptor;
}

function getHardwareFingerprint() {
  return getHardwareDescriptor().fingerprint;
}

module.exports = {
  getHardwareFingerprint,
  getHardwareDescriptor
};
