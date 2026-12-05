// PHARMA SEVEN - Proprietary Encrypted Atomic Backup Format (.ph7bak)
// Binary Layout: [PH7BAK01 (8B)] [HdrLen (4B)] [HeaderJSON] [Salt (16B)] [IV (12B)] [Tag (16B)] [Gzip+AES-256-GCM Ciphertext] [HMAC-SHA256 (32B)]
// Protected with HKDF-SHA256 + AES-256-GCM + full-envelope HMAC-SHA256 so backup files ONLY open in PHARMA SEVEN.

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PH7_MAGIC = Buffer.from('PH7BAK01', 'ascii');
const PH7_DEFAULT_ROOT_SECRET = 'CODESSEVEN::PHARMA_SEVEN::PROPRIETARY_ATOMIC_BACKUP_MASTER_KEY::V1';

function getBackupMasterMaterial() {
  const envSecret = String(process.env.PHARMASEVEN_BACKUP_SECRET || process.env.PHARMASEVEN_LICENSE_MASTER_SECRET || '').trim();
  const base = envSecret ? `${PH7_DEFAULT_ROOT_SECRET}::${envSecret}` : PH7_DEFAULT_ROOT_SECRET;
  return Buffer.from(base, 'utf8');
}

function deriveEnvelopeKeys(salt) {
  const master = getBackupMasterMaterial();
  const encKey = Buffer.from(crypto.hkdfSync('sha256', master, salt, Buffer.from('PH7BAK01:AES256GCM'), 32));
  const hmacKey = Buffer.from(crypto.hkdfSync('sha256', master, salt, Buffer.from('PH7BAK01:HMACSHA256'), 32));
  return { encKey, hmacKey };
}

function packPh7BackupFromSqliteFile(plainSqlitePath, targetPh7Path, metaInput = {}) {
  if (!fs.existsSync(plainSqlitePath)) {
    throw new Error('Source SQLite database does not exist for encrypted packing.');
  }
  const plainBytes = fs.readFileSync(plainSqlitePath);
  const plainSha256 = crypto.createHash('sha256').update(plainBytes).digest('hex');

  // Verify SQLite integrity before sealing into .ph7bak
  let tableCount = 0;
  let hasVaultTables = false;
  const checkDb = new DatabaseSync(plainSqlitePath, { readOnly: true });
  try {
    const row = checkDb.prepare('PRAGMA integrity_check;').get();
    if (String(row?.integrity_check || '').toLowerCase() !== 'ok') {
      throw new Error(`Source snapshot failed PRAGMA integrity_check: ${row?.integrity_check}`);
    }
    const tRow = checkDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table';").get();
    const vRow = checkDb
      .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name IN ('emergency_offline_bills','emergency_timer_state','local_sync_queue');")
      .get();
    tableCount = Number(tRow?.c || 0);
    hasVaultTables = Number(vRow?.c || 0) >= 1;
    if (tableCount < 1) {
      throw new Error('Source snapshot contains zero tables.');
    }
  } finally {
    try { checkDb.close(); } catch {}
  }

  const compressed = zlib.gzipSync(plainBytes, { level: 9 });
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const { encKey, hmacKey } = deriveEnvelopeKeys(salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const headerObj = {
    format: 'PHARMA_SEVEN_SECURE_BACKUP_V1',
    vendor: 'CODESSEVEN',
    tag: metaInput.tag || 'MANUAL',
    createdAt: metaInput.createdAt || new Date().toISOString(),
    tableCount,
    hasVaultTables,
    plainSizeBytes: plainBytes.length,
    plainSha256,
    cipher: 'aes-256-gcm',
    compression: 'gzip'
  };
  const headerBuf = Buffer.from(JSON.stringify(headerObj), 'utf8');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(headerBuf.length, 0);

  const bodyWithoutMac = Buffer.concat([PH7_MAGIC, lenBuf, headerBuf, salt, iv, authTag, ciphertext]);
  const hmac = crypto.createHmac('sha256', hmacKey).update(bodyWithoutMac).digest();
  const finalPacket = Buffer.concat([bodyWithoutMac, hmac]);

  fs.writeFileSync(targetPh7Path, finalPacket);
  const containerSha256 = crypto.createHash('sha256').update(finalPacket).digest('hex');

  return {
    fileName: path.basename(targetPh7Path),
    filePath: targetPh7Path,
    sizeBytes: finalPacket.length,
    plainSizeBytes: plainBytes.length,
    tableCount,
    hasVaultTables,
    sha256: containerSha256,
    plainSha256,
    tag: headerObj.tag,
    createdAt: headerObj.createdAt,
    format: headerObj.format
  };
}

function decryptPh7ToBuffer(ph7Path) {
  if (!fs.existsSync(ph7Path)) {
    throw new Error('Backup file does not exist.');
  }
  const cleanLower = String(ph7Path).toLowerCase();
  if (!cleanLower.endsWith('.ph7bak')) {
    throw new Error('UNSUPPORTED_BACKUP_FORMAT: Only proprietary PHARMA SEVEN (.ph7bak) encrypted backups are accepted.');
  }
  const raw = fs.readFileSync(ph7Path);
  // Minimum size: Magic(8) + Len(4) + Salt(16) + IV(12) + Tag(16) + HMAC(32) = 88 bytes
  if (raw.length < 96) {
    throw new Error('CORRUPT_BACKUP: File is too small to be a valid PHARMA SEVEN backup.');
  }
  if (!raw.subarray(0, 8).equals(PH7_MAGIC)) {
    throw new Error('INVALID_PH7_SIGNATURE: This file is not a genuine PHARMA SEVEN (.ph7bak) backup.');
  }

  const hdrLen = raw.readUInt32BE(8);
  const hdrEnd = 12 + hdrLen;
  if (hdrLen < 2 || hdrEnd + 16 + 12 + 16 + 32 > raw.length) {
    throw new Error('CORRUPT_BACKUP_HEADER: Invalid PHARMA SEVEN container header length.');
  }

  let header;
  try {
    header = JSON.parse(raw.subarray(12, hdrEnd).toString('utf8'));
  } catch {
    throw new Error('CORRUPT_BACKUP_HEADER: Malformed metadata.');
  }
  if (header?.vendor !== 'CODESSEVEN' || !String(header?.format || '').startsWith('PHARMA_SEVEN')) {
    throw new Error('UNAUTHORIZED_BACKUP_VENDOR: Backup container signature does not belong to PHARMA SEVEN.');
  }

  const salt = raw.subarray(hdrEnd, hdrEnd + 16);
  const iv = raw.subarray(hdrEnd + 16, hdrEnd + 28);
  const authTag = raw.subarray(hdrEnd + 28, hdrEnd + 44);
  const macOffset = raw.length - 32;
  const ciphertext = raw.subarray(hdrEnd + 44, macOffset);
  const givenHmac = raw.subarray(macOffset);
  const bodyWithoutMac = raw.subarray(0, macOffset);

  const { encKey, hmacKey } = deriveEnvelopeKeys(salt);
  const expectedHmac = crypto.createHmac('sha256', hmacKey).update(bodyWithoutMac).digest();
  if (!crypto.timingSafeEqual(givenHmac, expectedHmac)) {
    throw new Error('TAMPER_DETECTED: PHARMA SEVEN HMAC signature check failed. File was modified or wrong secret.');
  }

  let plainBytes;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, iv);
    decipher.setAuthTag(authTag);
    const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    plainBytes = zlib.gunzipSync(compressed);
  } catch (err) {
    throw new Error(`DECRYPT_FAILED: Backup authentication failed (${err?.message || 'GCM tag mismatch'}).`);
  }

  const actualPlainHash = crypto.createHash('sha256').update(plainBytes).digest('hex');
  if (header.plainSha256 && actualPlainHash !== header.plainSha256) {
    throw new Error('PAYLOAD_HASH_MISMATCH: Decrypted database payload checksum mismatch.');
  }

  const containerSha256 = crypto.createHash('sha256').update(raw).digest('hex');
  return { plainBytes, header, containerSha256, sizeBytes: raw.length };
}

function inspectPh7BackupFile(ph7Path) {
  const clean = path.resolve(String(ph7Path || ''));
  if (!fs.existsSync(clean)) {
    return { valid: false, tableCount: 0, sizeBytes: 0, sha256: '', error: 'Backup file not found.' };
  }
  const sidecarPath = `${clean}.sha256`;
  const fileRawSha = crypto.createHash('sha256').update(fs.readFileSync(clean)).digest('hex');
  if (fs.existsSync(sidecarPath)) {
    const expected = fs.readFileSync(sidecarPath, 'utf8').trim().split(/\s+/)[0];
    if (expected && expected.toLowerCase() !== fileRawSha.toLowerCase()) {
      return { valid: false, tableCount: 0, sizeBytes: fs.statSync(clean).size, sha256: fileRawSha, error: 'Sidecar SHA-256 checksum mismatch' };
    }
  }

  let tmpPlain = '';
  let checkDb;
  try {
    const { plainBytes, header, containerSha256, sizeBytes } = decryptPh7ToBuffer(clean);
    tmpPlain = path.join(os.tmpdir(), `ph7_verify_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.db`);
    fs.writeFileSync(tmpPlain, plainBytes);
    checkDb = new DatabaseSync(tmpPlain, { readOnly: true });
    const row = checkDb.prepare('PRAGMA integrity_check;').get();
    const tRow = checkDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table';").get();
    const vRow = checkDb
      .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name IN ('emergency_offline_bills','emergency_timer_state','local_sync_queue');")
      .get();
    const tableCount = Number(tRow?.c || 0);
    const hasVaultTables = Number(vRow?.c || 0) >= 1;
    const ok = String(row?.integrity_check || '').toLowerCase() === 'ok' && tableCount >= 1;
    return {
      valid: ok,
      encrypted: true,
      format: header.format,
      tag: header.tag,
      tableCount,
      hasVaultTables,
      sizeBytes,
      plainSizeBytes: plainBytes.length,
      sha256: containerSha256,
      error: ok ? undefined : `SQLite integrity check returned: ${row?.integrity_check}`
    };
  } catch (err) {
    return {
      valid: false,
      encrypted: true,
      tableCount: 0,
      hasVaultTables: false,
      sizeBytes: fs.existsSync(clean) ? fs.statSync(clean).size : 0,
      sha256: fileRawSha,
      error: err?.message || 'Backup verification failed.'
    };
  } finally {
    try { checkDb?.close(); } catch {}
    if (tmpPlain && fs.existsSync(tmpPlain)) {
      try { fs.unlinkSync(tmpPlain); } catch {}
    }
  }
}

function unpackPh7BackupToSqliteFile(ph7Path, destSqlitePath) {
  const { plainBytes, header, containerSha256 } = decryptPh7ToBuffer(ph7Path);
  fs.writeFileSync(destSqlitePath, plainBytes);
  return { header, containerSha256, plainSizeBytes: plainBytes.length };
}

module.exports = {
  PH7_MAGIC,
  packPh7BackupFromSqliteFile,
  inspectPh7BackupFile,
  unpackPh7BackupToSqliteFile
};
