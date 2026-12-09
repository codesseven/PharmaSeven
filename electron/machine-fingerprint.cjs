// PHARMA SEVEN - Tamper-Resistant Windows Hardware Machine Fingerprint Generator
// Binds desktop installation and encrypted vault strictly to the physical PC hardware.
const crypto = require('crypto');
const os = require('os');
const { execSync } = require('child_process');

let cachedDescriptor = null;

function safeExecTrim(cmd) {
  try {
    const out = execSync(cmd, {
      timeout: 1600,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    }).toString('utf8');
    return out.trim();
  } catch {
    return '';
  }
}

function readWindowsMachineGuid() {
  if (process.platform !== 'win32') return '';
  const out = safeExecTrim('reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid');
  const m = out.match(/MachineGuid\s+REG_\w+\s+([^\r\n]+)/i);
  return m && m[1] ? m[1].trim().toUpperCase() : '';
}

function readMotherboardUuid() {
  if (process.platform !== 'win32') return '';
  const wmic = safeExecTrim('wmic csproduct get uuid');
  const lines = wmic
    .split(/\r?\n/)
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s && s !== 'UUID');
  if (lines[0] && lines[0] !== 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF') {
    return lines[0];
  }
  const ps = safeExecTrim('powershell -NoProfile -Command "(Get-CimInstance Win32_ComputerSystemProduct).UUID"');
  const clean = ps.toUpperCase().trim();
  if (clean && clean !== 'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF') return clean;
  return '';
}

function getHardwareDescriptor() {
  if (cachedDescriptor) return cachedDescriptor;

  const machineGuid = readWindowsMachineGuid();
  const boardUuid = readMotherboardUuid();
  const cpus = os.cpus() || [];
  const cpuModel = cpus[0]?.model ? String(cpus[0].model).trim() : process.arch;
  const host = os.hostname() || 'WINDOWS-PC';
  const totalMemGb = Math.round((os.totalmem() || 0) / (1024 * 1024 * 1024));

  // Primary physical fingerprint: Windows MachineGuid + Motherboard UUID + CPU architecture + hostname
  const rawSeed = [
    process.platform,
    process.arch,
    machineGuid || 'NO_REG_GUID',
    boardUuid || 'NO_BOARD_UUID',
    cpuModel,
    String(totalMemGb),
    host.toUpperCase()
  ].join('|');

  const digest = crypto.createHash('sha256').update(rawSeed).digest('hex').slice(0, 32).toUpperCase();
  const fingerprint = `PH7-HW-${digest}`;
  const osRelease = process.platform === 'win32' ? `Windows ${os.release()} (${os.arch()})` : `${os.platform()} ${os.release()}`;

  cachedDescriptor = {
    fingerprint,
    deviceName: host,
    operatingSystem: osRelease,
    cpuModel,
    arch: os.arch(),
    hasHardwareUuid: Boolean(boardUuid || machineGuid)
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
