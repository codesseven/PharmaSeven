// PHARMA SEVEN - Local Desktop SQLite Initializer, Auto-Migrator, Integrity Guard & Atomic Backup Engine
// Works 100% standalone inside Electron (Node 24 built-in node:sqlite) without PostgreSQL or Prisma CLI.

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as zlib from 'zlib';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';

const PH7_BACKUP_MAGIC = Buffer.from('PH7BAK01', 'ascii');
const PH7_DEFAULT_ROOT_SECRET = 'CODESSEVEN::PHARMA_SEVEN::PROPRIETARY_ATOMIC_BACKUP_MASTER_KEY::V1';

function getPh7BackupKeys(salt: Buffer) {
  const envSecret = String(process.env.PHARMASEVEN_BACKUP_SECRET || process.env.PHARMASEVEN_LICENSE_MASTER_SECRET || '').trim();
  const base = envSecret ? `${PH7_DEFAULT_ROOT_SECRET}::${envSecret}` : PH7_DEFAULT_ROOT_SECRET;
  const master = Buffer.from(base, 'utf8');
  const encKey = Buffer.from(crypto.hkdfSync('sha256', master, salt, Buffer.from('PH7BAK01:AES256GCM'), 32));
  const hmacKey = Buffer.from(crypto.hkdfSync('sha256', master, salt, Buffer.from('PH7BAK01:HMACSHA256'), 32));
  return { encKey, hmacKey };
}

export function resolveDesktopDataRoot(): string {
  if (process.env.PHARMA_DATA_DIR && process.env.PHARMA_DATA_DIR.trim()) {
    return path.resolve(process.env.PHARMA_DATA_DIR.trim());
  }
  const appDataFallback = path.join(
    process.env.PROGRAMDATA || process.env.LOCALAPPDATA || process.cwd(),
    'PharmaSeven',
    'Data'
  );
  try {
    if (fs.existsSync('D:\\')) return 'D:\\PharmaSevenData';
    if (fs.existsSync('E:\\')) return 'E:\\PharmaSevenData';
  } catch {
    // Fallback cleanly
  }
  return appDataFallback;
}

export function resolveSqliteDbPath(dataRoot?: string): string {
  const root = dataRoot || resolveDesktopDataRoot();
  if (process.env.SQLITE_DATABASE_URL && process.env.SQLITE_DATABASE_URL.startsWith('file:')) {
    return path.resolve(process.env.SQLITE_DATABASE_URL.replace(/^file:/, ''));
  }
  return path.join(root, 'db', 'pharmaseven.db');
}

function findSqliteInitSql(): string {
  const candidates = [
    path.resolve(__dirname, '..', '..', '..', 'prisma', 'sqlite-init.sql'),
    path.resolve(__dirname, '..', '..', 'prisma', 'sqlite-init.sql'),
    path.resolve(process.cwd(), 'prisma', 'sqlite-init.sql'),
    path.resolve(process.cwd(), 'backend', 'prisma', 'sqlite-init.sql')
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error(`SQLite initialization DDL (sqlite-init.sql) not found. Searched: ${candidates.join(', ')}`);
  }
  return found;
}

function makeIdempotentDdl(sql: string): string {
  return sql
    .replace(/^\uFEFF/, '')
    .replace(/CREATE TABLE\s+"/g, 'CREATE TABLE IF NOT EXISTS "')
    .replace(/CREATE UNIQUE INDEX\s+"/g, 'CREATE UNIQUE INDEX IF NOT EXISTS "')
    .replace(/CREATE INDEX\s+"/g, 'CREATE INDEX IF NOT EXISTS "')
    .replace(/JSONB(\s+NOT NULL)?\s+DEFAULT\s+(\[[^\]]*\]|\{[^}]*\})/g, (_m, nn, lit) => {
      const escaped = String(lit).replace(/'/g, "''");
      return `JSONB${nn || ''} DEFAULT '${escaped}'`;
    });
}

export function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

export function verifySqliteBackupFile(backupFilePath: string): {
  valid: boolean;
  encrypted?: boolean;
  format?: string;
  tableCount: number;
  sha256: string;
  sizeBytes: number;
  plainSizeBytes?: number;
  error?: string;
} {
  let tmpPlain = '';
  try {
    const clean = path.resolve(String(backupFilePath || ''));
    if (!fs.existsSync(clean)) {
      return { valid: false, tableCount: 0, sha256: '', sizeBytes: 0, error: 'Backup file does not exist' };
    }
    if (!clean.toLowerCase().endsWith('.ph7bak')) {
      return {
        valid: false,
        encrypted: false,
        tableCount: 0,
        sha256: '',
        sizeBytes: fs.statSync(clean).size,
        error: 'UNSUPPORTED_BACKUP_FORMAT: Only proprietary PHARMA SEVEN (.ph7bak) encrypted backups are accepted.'
      };
    }

    const raw = fs.readFileSync(clean);
    const fileSha = crypto.createHash('sha256').update(raw).digest('hex');

    const shaSidecar = `${clean}.sha256`;
    if (fs.existsSync(shaSidecar)) {
      const expected = fs.readFileSync(shaSidecar, 'utf8').trim().split(/\s+/)[0];
      if (expected && expected.toLowerCase() !== fileSha.toLowerCase()) {
        return {
          valid: false,
          encrypted: true,
          tableCount: 0,
          sha256: fileSha,
          sizeBytes: raw.length,
          error: 'Sidecar SHA-256 checksum mismatch (file modified or corrupted)'
        };
      }
    }

    if (raw.length < 96 || !raw.subarray(0, 8).equals(PH7_BACKUP_MAGIC)) {
      return {
        valid: false,
        encrypted: false,
        tableCount: 0,
        sha256: fileSha,
        sizeBytes: raw.length,
        error: 'INVALID_PH7_SIGNATURE: File is not a genuine PHARMA SEVEN (.ph7bak) encrypted backup.'
      };
    }

    const hdrLen = raw.readUInt32BE(8);
    const hdrEnd = 12 + hdrLen;
    if (hdrLen < 2 || hdrEnd + 16 + 12 + 16 + 32 > raw.length) {
      return { valid: false, encrypted: true, tableCount: 0, sha256: fileSha, sizeBytes: raw.length, error: 'Corrupt backup container header.' };
    }

    const header = JSON.parse(raw.subarray(12, hdrEnd).toString('utf8'));
    if (header?.vendor !== 'CODESSEVEN' || !String(header?.format || '').startsWith('PHARMA_SEVEN')) {
      return { valid: false, encrypted: true, tableCount: 0, sha256: fileSha, sizeBytes: raw.length, error: 'Unauthorized backup vendor metadata.' };
    }

    const salt = raw.subarray(hdrEnd, hdrEnd + 16);
    const iv = raw.subarray(hdrEnd + 16, hdrEnd + 28);
    const authTag = raw.subarray(hdrEnd + 28, hdrEnd + 44);
    const macOffset = raw.length - 32;
    const ciphertext = raw.subarray(hdrEnd + 44, macOffset);
    const givenHmac = raw.subarray(macOffset);
    const bodyWithoutMac = raw.subarray(0, macOffset);

    const { encKey, hmacKey } = getPh7BackupKeys(salt);
    const expectedHmac = crypto.createHmac('sha256', hmacKey).update(bodyWithoutMac).digest();
    if (!crypto.timingSafeEqual(givenHmac, expectedHmac)) {
      return { valid: false, encrypted: true, tableCount: 0, sha256: fileSha, sizeBytes: raw.length, error: 'TAMPER_DETECTED: PHARMA SEVEN HMAC signature check failed.' };
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, iv);
    decipher.setAuthTag(authTag);
    const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const plainBytes = zlib.gunzipSync(compressed);

    const actualPlainSha = crypto.createHash('sha256').update(plainBytes).digest('hex');
    if (header.plainSha256 && actualPlainSha !== header.plainSha256) {
      return { valid: false, encrypted: true, tableCount: 0, sha256: fileSha, sizeBytes: raw.length, error: 'Decrypted payload SHA-256 mismatch.' };
    }

    tmpPlain = path.join(os.tmpdir(), `ph7_be_vrf_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.db`);
    fs.writeFileSync(tmpPlain, plainBytes);
    const db = new DatabaseSync(tmpPlain, { readOnly: true });
    try {
      const check = db.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string };
      const tables = db
        .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .get() as { c: number };
      const ok = check?.integrity_check === 'ok' && (tables?.c || 0) >= 1;
      return {
        valid: ok,
        encrypted: true,
        format: header.format,
        tableCount: tables?.c || 0,
        sha256: fileSha,
        sizeBytes: raw.length,
        plainSizeBytes: plainBytes.length,
        error: ok ? undefined : `Integrity check failed: ${JSON.stringify(check)}`
      };
    } finally {
      db.close();
    }
  } catch (err: any) {
    return { valid: false, encrypted: true, tableCount: 0, sha256: '', sizeBytes: 0, error: err?.message || 'Backup verification failed' };
  } finally {
    if (tmpPlain && fs.existsSync(tmpPlain)) {
      try { fs.unlinkSync(tmpPlain); } catch {}
    }
  }
}

export function createSqliteAtomicBackup(
  sourceDbPath: string,
  backupDir: string,
  tag = 'AUTO'
): { filePath: string; fileName: string; sizeBytes: number; plainSizeBytes: number; sha256: string; createdAt: string; format: string; encrypted: boolean } {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `PharmaSeven_${tag}_${stamp}.ph7bak`;
  const targetPath = path.join(backupDir, fileName);
  const tmpSnap = path.join(os.tmpdir(), `ph7_be_snap_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.db`);

  let plainBytes: Buffer;
  let tableCount = 0;
  try {
    const db = new DatabaseSync(sourceDbPath);
    try {
      db.exec('PRAGMA busy_timeout = 8000;');
      try {
        db.exec('PRAGMA wal_checkpoint(PASSIVE);');
      } catch {
        // Ignore if journal mode is DELETE
      }
      db.exec(`VACUUM INTO '${tmpSnap.replace(/'/g, "''")}';`);
    } finally {
      db.close();
    }

    const vDb = new DatabaseSync(tmpSnap, { readOnly: true });
    try {
      const check = vDb.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string };
      if (check?.integrity_check !== 'ok') {
        throw new Error(`Source snapshot failed PRAGMA integrity_check: ${check?.integrity_check}`);
      }
      const tables = vDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { c: number };
      tableCount = Number(tables?.c || 0);
    } finally {
      vDb.close();
    }
    plainBytes = fs.readFileSync(tmpSnap);
  } finally {
    if (fs.existsSync(tmpSnap)) {
      try { fs.unlinkSync(tmpSnap); } catch {}
    }
  }

  const plainSha256 = crypto.createHash('sha256').update(plainBytes).digest('hex');
  const compressed = zlib.gzipSync(plainBytes, { level: 9 });
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const { encKey, hmacKey } = getPh7BackupKeys(salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const createdAt = new Date().toISOString();
  const headerObj = {
    format: 'PHARMA_SEVEN_SECURE_BACKUP_V1',
    vendor: 'CODESSEVEN',
    tag,
    createdAt,
    tableCount,
    plainSizeBytes: plainBytes.length,
    plainSha256,
    cipher: 'aes-256-gcm',
    compression: 'gzip'
  };
  const headerBuf = Buffer.from(JSON.stringify(headerObj), 'utf8');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(headerBuf.length, 0);

  const bodyWithoutMac = Buffer.concat([PH7_BACKUP_MAGIC, lenBuf, headerBuf, salt, iv, authTag, ciphertext]);
  const hmac = crypto.createHmac('sha256', hmacKey).update(bodyWithoutMac).digest();
  const finalPacket = Buffer.concat([bodyWithoutMac, hmac]);

  fs.writeFileSync(targetPath, finalPacket);
  const verify = verifySqliteBackupFile(targetPath);
  if (!verify.valid) {
    try { if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath); } catch {}
    throw new Error(`Encrypted backup verification failed immediately after creation: ${verify.error}`);
  }

  fs.writeFileSync(`${targetPath}.sha256`, `${verify.sha256}  ${fileName}\n`, 'utf8');
  const meta = {
    fileName,
    tag,
    format: headerObj.format,
    encrypted: true,
    createdAt,
    sizeBytes: verify.sizeBytes,
    plainSizeBytes: plainBytes.length,
    tableCount: verify.tableCount,
    sha256: verify.sha256,
    plainSha256,
    integrity: 'VERIFIED_OK'
  };
  fs.writeFileSync(`${targetPath}.meta.json`, JSON.stringify(meta, null, 2), 'utf8');

  // Record inside main DB backup history if table exists
  try {
    const rw = new DatabaseSync(sourceDbPath);
    try {
      rw.prepare(
        `INSERT INTO backup_history_log (file_name, file_path, backup_type, sha256, size_bytes, status) VALUES (?, ?, ?, ?, ?, 'VERIFIED')`
      ).run(fileName, targetPath, tag, verify.sha256, verify.sizeBytes);
    } finally {
      rw.close();
    }
  } catch {
    // Non-fatal if pre-migration
  }

  return {
    filePath: targetPath,
    fileName,
    sizeBytes: verify.sizeBytes,
    plainSizeBytes: plainBytes.length,
    sha256: verify.sha256,
    createdAt,
    format: headerObj.format,
    encrypted: true
  };
}

export function ensureSqliteDatabaseReady(dbFilePath: string, dataRoot: string): {
  dbFilePath: string;
  integrityStatus: string;
  recoveredFromBackup: boolean;
  recoveredInterruptions: number;
  appliedMigrations: number;
  initialSeedApplied?: boolean;
} {
  const dbDir = path.dirname(dbFilePath);
  const backupDir = path.join(dataRoot, 'backups');
  const logsDir = path.join(dataRoot, 'logs');
  for (const dir of [dataRoot, dbDir, backupDir, logsDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  let recoveredFromBackup = false;
  let integrityStatus = 'OK';

  // Corruption detection & automatic recovery from latest verified backup
  if (fs.existsSync(dbFilePath) && fs.statSync(dbFilePath).size > 0) {
    try {
      const checkDb = new DatabaseSync(dbFilePath);
      const res = checkDb.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string };
      checkDb.close();
      if (res?.integrity_check !== 'ok') {
        throw new Error(`PRAGMA integrity_check returned: ${res?.integrity_check}`);
      }
    } catch (corruptErr: any) {
      integrityStatus = `RECOVERED_FROM_CORRUPTION (${corruptErr?.message || 'corrupt'})`;
      const quarantinePath = path.join(backupDir, `corrupt_${Date.now()}.db`);
      try {
        fs.renameSync(dbFilePath, quarantinePath);
      } catch {
        // Ignore
      }
      // Remove stale WAL/SHM
      for (const ext of ['-wal', '-shm']) {
        if (fs.existsSync(`${dbFilePath}${ext}`)) {
          try {
            fs.unlinkSync(`${dbFilePath}${ext}`);
          } catch {}
        }
      }
      // Restore latest verified backup
      const backups = fs
        .readdirSync(backupDir)
        .filter((f) => f.endsWith('.db') && !f.startsWith('corrupt_'))
        .map((f) => ({ name: f, full: path.join(backupDir, f), mtime: fs.statSync(path.join(backupDir, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);

      for (const b of backups) {
        const v = verifySqliteBackupFile(b.full);
        if (v.valid) {
          fs.copyFileSync(b.full, dbFilePath);
          recoveredFromBackup = true;
          break;
        }
      }
    }
  }

  const db = new DatabaseSync(dbFilePath);
  let appliedMigrations = 0;
  let recoveredInterruptions = 0;

  try {
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 8000;
      PRAGMA cache_size = -32000;
      PRAGMA temp_store = MEMORY;
      PRAGMA mmap_size = 134217728;
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS _pharma_desktop_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version INTEGER NOT NULL UNIQUE,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS local_sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        record_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        payload_json TEXT NOT NULL,
        status TEXT DEFAULT 'PENDING',
        retry_count INTEGER DEFAULT 0,
        last_error TEXT,
        queued_at TEXT DEFAULT CURRENT_TIMESTAMP,
        acknowledged_at TEXT
      );
      CREATE TABLE IF NOT EXISTS sync_ack_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        idempotency_key TEXT UNIQUE NOT NULL,
        record_count INTEGER NOT NULL,
        synced_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS desktop_runtime_journal (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
        started_at TEXT DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT,
        notes TEXT
      );
      CREATE TABLE IF NOT EXISTS backup_history_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        backup_type TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        status TEXT DEFAULT 'VERIFIED',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const applied = new Set<number>(
      (db.prepare('SELECT version FROM _pharma_desktop_migrations').all() as { version: number }[]).map((r) => r.version)
    );

    if (!applied.has(1)) {
      const ddlPath = findSqliteInitSql();
      const rawSql = fs.readFileSync(ddlPath, 'utf8');
      const idempotentSql = makeIdempotentDdl(rawSql);
      db.exec('BEGIN IMMEDIATE;');
      try {
        db.exec(idempotentSql);
        db.prepare('INSERT INTO _pharma_desktop_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
          1,
          'initial_pharmaseven_56_tables_v1_0_0',
          new Date().toISOString()
        );
        db.exec('COMMIT;');
        appliedMigrations++;
      } catch (migErr) {
        db.exec('ROLLBACK;');
        throw migErr;
      }
    }

    if (!applied.has(2)) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS "AIAgentConfiguration" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "scopeKey" TEXT NOT NULL DEFAULT 'GLOBAL',
            "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
            "activeProvider" TEXT NOT NULL DEFAULT 'openai',
            "activeModel" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
            "fallbackProvidersJson" JSONB NOT NULL DEFAULT '["claude","gemini","gateway"]',
            "systemPrompt" TEXT,
            "defaultLanguage" TEXT NOT NULL DEFAULT 'en',
            "voiceEnabled" BOOLEAN NOT NULL DEFAULT true,
            "streamingEnabled" BOOLEAN NOT NULL DEFAULT true,
            "attachmentsEnabled" BOOLEAN NOT NULL DEFAULT true,
            "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 20,
            "dailyTokenCapPerTenant" INTEGER NOT NULL DEFAULT 250000,
            "rolePermissionsJson" JSONB NOT NULL DEFAULT '{}',
            "updatedBy" TEXT,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL
          );
          CREATE TABLE IF NOT EXISTS "AIConversation" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "tenantId" TEXT,
            "userId" TEXT,
            "ownerEmail" TEXT,
            "title" TEXT NOT NULL DEFAULT 'New AI Support Chat',
            "businessType" TEXT,
            "isPinned" BOOLEAN NOT NULL DEFAULT false,
            "isArchived" BOOLEAN NOT NULL DEFAULT false,
            "lastMessageAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL,
            CONSTRAINT "AIConversation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AIConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIMessage" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "conversationId" TEXT NOT NULL,
            "userId" TEXT,
            "role" TEXT NOT NULL,
            "content" TEXT NOT NULL,
            "language" TEXT NOT NULL DEFAULT 'en',
            "provider" TEXT,
            "model" TEXT,
            "promptTokens" INTEGER NOT NULL DEFAULT 0,
            "completionTokens" INTEGER NOT NULL DEFAULT 0,
            "costUsd" REAL NOT NULL DEFAULT 0.000000,
            "attachmentsJson" JSONB NOT NULL DEFAULT '[]',
            "toolCallsJson" JSONB NOT NULL DEFAULT '[]',
            "ragCitationsJson" JSONB NOT NULL DEFAULT '[]',
            "isPartial" BOOLEAN NOT NULL DEFAULT false,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "AIMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AIMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIKnowledgeDocument" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "tenantId" TEXT,
            "title" TEXT NOT NULL,
            "moduleTag" TEXT NOT NULL,
            "category" TEXT NOT NULL DEFAULT 'GENERAL',
            "sourceType" TEXT NOT NULL DEFAULT 'MANUAL',
            "visibility" TEXT NOT NULL DEFAULT 'TENANT_SAFE',
            "content" TEXT NOT NULL,
            "isApproved" BOOLEAN NOT NULL DEFAULT true,
            "isActive" BOOLEAN NOT NULL DEFAULT true,
            "createdBy" TEXT,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL,
            CONSTRAINT "AIKnowledgeDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIKnowledgeChunk" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "documentId" TEXT NOT NULL,
            "chunkIndex" INTEGER NOT NULL,
            "content" TEXT NOT NULL,
            "keywords" TEXT NOT NULL DEFAULT '',
            "embeddingJson" JSONB,
            "tokenEstimate" INTEGER NOT NULL DEFAULT 0,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "AIKnowledgeChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "AIKnowledgeDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AISupportTicket" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "ticketNumber" TEXT NOT NULL,
            "tenantId" TEXT,
            "userId" TEXT,
            "conversationId" TEXT,
            "businessType" TEXT,
            "contactName" TEXT,
            "contactPhone" TEXT,
            "contactEmail" TEXT,
            "subject" TEXT NOT NULL,
            "issueDescription" TEXT NOT NULL,
            "conversationSummary" TEXT,
            "errorDetails" TEXT,
            "attachmentsJson" JSONB NOT NULL DEFAULT '[]',
            "diagnosticsJson" JSONB NOT NULL DEFAULT '{}',
            "priority" TEXT NOT NULL DEFAULT 'HIGH',
            "status" TEXT NOT NULL DEFAULT 'OPEN',
            "assignedAdminEmail" TEXT,
            "resolutionHistory" JSONB NOT NULL DEFAULT '[]',
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "resolvedAt" DATETIME,
            CONSTRAINT "AISupportTicket_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AISupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
            CONSTRAINT "AISupportTicket_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIToolExecution" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "conversationId" TEXT,
            "tenantId" TEXT,
            "userId" TEXT,
            "userRole" TEXT,
            "toolName" TEXT NOT NULL,
            "inputJson" JSONB NOT NULL DEFAULT '{}',
            "outputSummary" TEXT NOT NULL,
            "status" TEXT NOT NULL,
            "durationMs" INTEGER NOT NULL DEFAULT 0,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "AIToolExecution_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AIToolExecution_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIUsageLog" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "tenantId" TEXT,
            "userId" TEXT,
            "conversationId" TEXT,
            "provider" TEXT NOT NULL,
            "model" TEXT NOT NULL,
            "promptTokens" INTEGER NOT NULL DEFAULT 0,
            "completionTokens" INTEGER NOT NULL DEFAULT 0,
            "totalTokens" INTEGER NOT NULL DEFAULT 0,
            "estimatedCostUsd" REAL NOT NULL DEFAULT 0.000000,
            "latencyMs" INTEGER NOT NULL DEFAULT 0,
            "status" TEXT NOT NULL DEFAULT 'SUCCESS',
            "errorMessage" TEXT,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "AIUsageLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AIUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
            CONSTRAINT "AIUsageLog_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
          );
          CREATE TABLE IF NOT EXISTS "AIFeedback" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "tenantId" TEXT,
            "userId" TEXT,
            "conversationId" TEXT,
            "messageId" TEXT NOT NULL,
            "rating" TEXT NOT NULL,
            "comment" TEXT,
            "topic" TEXT,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "AIFeedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT "AIFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
            CONSTRAINT "AIFeedback_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
            CONSTRAINT "AIFeedback_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AIMessage" ("id") ON DELETE CASCADE ON UPDATE CASCADE
          );
          CREATE UNIQUE INDEX IF NOT EXISTS "AIAgentConfiguration_scopeKey_key" ON "AIAgentConfiguration"("scopeKey");
          CREATE INDEX IF NOT EXISTS "AIConversation_tenantId_userId_isArchived_lastMessageAt_idx" ON "AIConversation"("tenantId", "userId", "isArchived", "lastMessageAt");
          CREATE INDEX IF NOT EXISTS "AIConversation_ownerEmail_idx" ON "AIConversation"("ownerEmail");
          CREATE INDEX IF NOT EXISTS "AIMessage_conversationId_createdAt_idx" ON "AIMessage"("conversationId", "createdAt");
          CREATE INDEX IF NOT EXISTS "AIKnowledgeDocument_tenantId_moduleTag_isApproved_isActive_idx" ON "AIKnowledgeDocument"("tenantId", "moduleTag", "isApproved", "isActive");
          CREATE INDEX IF NOT EXISTS "AIKnowledgeChunk_documentId_idx" ON "AIKnowledgeChunk"("documentId");
          CREATE UNIQUE INDEX IF NOT EXISTS "AIKnowledgeChunk_documentId_chunkIndex_key" ON "AIKnowledgeChunk"("documentId", "chunkIndex");
          CREATE UNIQUE INDEX IF NOT EXISTS "AISupportTicket_ticketNumber_key" ON "AISupportTicket"("ticketNumber");
          CREATE INDEX IF NOT EXISTS "AISupportTicket_tenantId_status_createdAt_idx" ON "AISupportTicket"("tenantId", "status", "createdAt");
          CREATE INDEX IF NOT EXISTS "AISupportTicket_status_priority_idx" ON "AISupportTicket"("status", "priority");
          CREATE INDEX IF NOT EXISTS "AIToolExecution_tenantId_toolName_createdAt_idx" ON "AIToolExecution"("tenantId", "toolName", "createdAt");
          CREATE INDEX IF NOT EXISTS "AIToolExecution_status_idx" ON "AIToolExecution"("status");
          CREATE INDEX IF NOT EXISTS "AIUsageLog_tenantId_createdAt_idx" ON "AIUsageLog"("tenantId", "createdAt");
          CREATE INDEX IF NOT EXISTS "AIUsageLog_status_createdAt_idx" ON "AIUsageLog"("status", "createdAt");
          CREATE INDEX IF NOT EXISTS "AIFeedback_tenantId_rating_createdAt_idx" ON "AIFeedback"("tenantId", "rating", "createdAt");
          CREATE INDEX IF NOT EXISTS "AIFeedback_messageId_idx" ON "AIFeedback"("messageId");
        `);
        db.prepare('INSERT INTO _pharma_desktop_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
          2,
          'enterprise_ai_assistant_9_tables_v2',
          new Date().toISOString()
        );
        db.exec('COMMIT;');
        appliedMigrations++;
      } catch (mig2Err) {
        db.exec('ROLLBACK;');
        throw mig2Err;
      }
    }

    if (!applied.has(3)) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS "AppRelease" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "appName" TEXT NOT NULL DEFAULT 'PHARMA SEVEN',
            "version" TEXT NOT NULL UNIQUE,
            "channel" TEXT NOT NULL DEFAULT 'STABLE',
            "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
            "isActiveProduction" BOOLEAN NOT NULL DEFAULT false,
            "previousSupportedVersion" TEXT NOT NULL DEFAULT '1.0.0',
            "minSupportedVersion" TEXT NOT NULL DEFAULT '1.0.0',
            "releaseDate" TEXT NOT NULL,
            "title" TEXT NOT NULL,
            "releaseNotesJson" JSONB,
            "changelog" JSONB,
            "downloadUrl" TEXT,
            "checksumSha256" TEXT,
            "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
            "signature" TEXT,
            "signatureAlgorithm" TEXT NOT NULL DEFAULT 'Ed25519-SHA256',
            "signerKeyId" TEXT,
            "authenticodeThumbprint" TEXT,
            "mandatory" BOOLEAN NOT NULL DEFAULT false,
            "isRollbackTarget" BOOLEAN NOT NULL DEFAULT false,
            "publishedBy" TEXT NOT NULL DEFAULT 'admin@codesseven.com',
            "approvedBy" TEXT,
            "approvedAt" DATETIME,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL
          );
          CREATE TABLE IF NOT EXISTS "ClientUpdateTelemetry" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "tenantId" TEXT,
            "deviceId" TEXT NOT NULL,
            "hostname" TEXT,
            "osVersion" TEXT,
            "fromVersion" TEXT NOT NULL,
            "toVersion" TEXT NOT NULL,
            "channel" TEXT NOT NULL DEFAULT 'STABLE',
            "status" TEXT NOT NULL,
            "progressPercent" INTEGER NOT NULL DEFAULT 0,
            "downloadResumed" BOOLEAN NOT NULL DEFAULT false,
            "errorMessage" TEXT,
            "durationMs" INTEGER NOT NULL DEFAULT 0,
            "reportedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS "AppRelease_channel_status_createdAt_idx" ON "AppRelease"("channel", "status", "createdAt");
          CREATE INDEX IF NOT EXISTS "AppRelease_isActiveProduction_idx" ON "AppRelease"("isActiveProduction");
          CREATE INDEX IF NOT EXISTS "ClientUpdateTelemetry_toVersion_status_reportedAt_idx" ON "ClientUpdateTelemetry"("toVersion", "status", "reportedAt");
          CREATE INDEX IF NOT EXISTS "ClientUpdateTelemetry_deviceId_reportedAt_idx" ON "ClientUpdateTelemetry"("deviceId", "reportedAt");
        `);
        db.prepare('INSERT INTO _pharma_desktop_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
          3,
          'enterprise_releases_and_update_telemetry_v3',
          new Date().toISOString()
        );
        db.exec('COMMIT;');
        appliedMigrations++;
      } catch (mig3Err) {
        db.exec('ROLLBACK;');
        throw mig3Err;
      }
    }

    // Crash recovery: mark any interrupted IN_PROGRESS operations safely
    const stuck = db
      .prepare("SELECT COUNT(*) as c FROM desktop_runtime_journal WHERE status = 'IN_PROGRESS'")
      .get() as { c: number };
    recoveredInterruptions = stuck?.c || 0;
    if (recoveredInterruptions > 0) {
      db.prepare(
        "UPDATE desktop_runtime_journal SET status = 'RECOVERED_AFTER_CRASH', completed_at = ?, notes = 'Recovered safely during startup WAL check' WHERE status = 'IN_PROGRESS'"
      ).run(new Date().toISOString());
    }
  } finally {
    db.close();
  }

  return {
    dbFilePath,
    integrityStatus,
    recoveredFromBackup,
    recoveredInterruptions,
    appliedMigrations
  };
}

export async function seedInitialDesktopIfEmpty(prisma: any): Promise<{ seeded: boolean }> {
  const existingTenants = await prisma.tenant.count();
  if (existingTenants > 0) {
    return { seeded: false };
  }

  console.log('[DESKTOP-SEED] Initializing fresh local SQLite store workspace data...');
  const superPwd = await bcrypt.hash('Codesseven@2026', 10);
  const storePwd = await bcrypt.hash('Pharma@2026', 10);

  await prisma.superAdmin.upsert({
    where: { email: 'admin@codesseven.com' },
    update: {},
    create: {
      email: 'admin@codesseven.com',
      passwordHash: superPwd,
      fullName: 'CODESSEVEN Master Authority',
      phone: '+91 98201 00000',
      adminLevel: 'ROOT_SUPER_ADMIN',
      subAdminRole: 'ROOT',
      isActive: true
    }
  });

  const planSpecs = [
    { planCode: 'RETAIL_YEARLY', planName: 'Retail Chemist Enterprise (Annual)', targetBusinessType: 'RETAIL_PHARMACY', priceInr: 9999, mrpInr: 14999, maxBranches: 3, maxDevices: 5, maxUsers: 10 },
    { planCode: 'DISTRIBUTOR_YEARLY', planName: 'B2B Wholesale Distributor Suite', targetBusinessType: 'WHOLESALE_DISTRIBUTOR', priceInr: 24999, mrpInr: 32999, maxBranches: 5, maxDevices: 10, maxUsers: 20 },
    { planCode: 'HOSPITAL_YEARLY', planName: 'Hospital Multi-Ward Clinical Edition', targetBusinessType: 'HOSPITAL_PHARMACY', priceInr: 39999, mrpInr: 49999, maxBranches: 10, maxDevices: 25, maxUsers: 50 },
    { planCode: 'STOCKIST_YEARLY', planName: 'Super Stockist Depot ERP', targetBusinessType: 'SUPER_STOCKIST', priceInr: 49999, mrpInr: 65999, maxBranches: 8, maxDevices: 20, maxUsers: 30 },
    { planCode: 'MANUFACTURING_YEARLY', planName: 'Formulation & Manufacturing Plant ERP', targetBusinessType: 'MANUFACTURING', priceInr: 79999, mrpInr: 99999, maxBranches: 5, maxDevices: 30, maxUsers: 50 },
    { planCode: 'SURGICAL_YEARLY', planName: 'Surgical & Medical Store ERP', targetBusinessType: 'SURGICAL_STORE', priceInr: 14999, mrpInr: 19999, maxBranches: 3, maxDevices: 6, maxUsers: 12 },
    { planCode: 'GENERIC_YEARLY', planName: 'Generic Medicine Store ERP', targetBusinessType: 'GENERIC_PHARMACY', priceInr: 9999, mrpInr: 14999, maxBranches: 3, maxDevices: 5, maxUsers: 10 }
  ];

  const createdPlans = new Map<string, any>();
  for (const p of planSpecs) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { planCode: p.planCode },
      update: {},
      create: {
        ...p,
        durationDays: 365,
        features: ['POS Billing', 'Accounts & GST', '24h Emergency Offline Sync', 'Backup & Restore'],
        allowedModules: ['ALL'],
        allowedWorkspaces: ['RETAIL', 'WHOLESALE', 'HOSPITAL', 'ACCOUNTS']
      }
    });
    createdPlans.set(p.targetBusinessType, plan);
  }

  const starterStores = [
    {
      tenantCode: 'TNT-RETAIL-001',
      businessName: 'Sai Samarth Medical & General Stores',
      businessType: 'RETAIL_PHARMACY',
      primaryEmail: 'admin@apexcare.com',
      primaryPhone: '+91 98201 11222',
      ownerName: 'Dr. Suresh Deshmukh',
      gstin: '27AABCS1429B1Z5',
      branchCode: 'BR-MAIN-01',
      branchName: 'Main Pharmacy Counter',
      licenseKey: 'PH7-RET1-2026-8842-MAIN'
    },
    {
      tenantCode: 'TNT-WHOLESALE-002',
      businessName: 'MedVantage Wholesale Pharma Distributors',
      businessType: 'WHOLESALE_DISTRIBUTOR',
      primaryEmail: 'wholesale@pharmaseven.com',
      primaryPhone: '+91 98112 44331',
      ownerName: 'Ramanathan Krishnan',
      gstin: '27BBBCM9876K1Z3',
      branchCode: 'BR-DEPOT-01',
      branchName: 'Central Wholesale Depot',
      licenseKey: 'PH7-DIST-2026-9910-MAIN'
    },
    {
      tenantCode: 'TNT-HOSPITAL-003',
      businessName: 'Sahyadri Multispeciality Hospital Pharmacy',
      businessType: 'HOSPITAL_PHARMACY',
      primaryEmail: 'hospital@pharmaseven.com',
      primaryPhone: '+91 98203 55666',
      ownerName: 'Dr. Anjali Joshi',
      gstin: '27AABCH7712F1Z9',
      branchCode: 'BR-HOSP-01',
      branchName: 'IPD/OPD Dispensary',
      licenseKey: 'PH7-HOSP-2026-7731-MAIN'
    }
  ];

  const now = new Date();
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const graceEnd = new Date(Date.now() + 372 * 24 * 60 * 60 * 1000);

  for (const s of starterStores) {
    const t = await prisma.tenant.create({
      data: {
        tenantCode: s.tenantCode,
        businessName: s.businessName,
        businessType: s.businessType,
        primaryEmail: s.primaryEmail,
        primaryPhone: s.primaryPhone,
        ownerName: s.ownerName,
        gstin: s.gstin,
        status: 'ACTIVE',
        subscriptionPlanType: s.businessType
      }
    });

    const branch = await prisma.branch.create({
      data: {
        tenantId: t.id,
        branchCode: s.branchCode,
        name: s.branchName,
        addressLine1: 'MG Road, Commercial Complex',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        phone: s.primaryPhone,
        isMainBranch: true
      }
    });

    if (s.businessType === 'RETAIL_PHARMACY') {
      await prisma.pharmacy.create({
        data: {
          tenantId: t.id,
          businessId: 'PS-RET-000001',
          drugLicence20B: 'MH-MZ4-20B-29841',
          drugLicence21B: 'MH-MZ4-21B-29842',
          pharmacistInCharge: s.ownerName
        }
      });
    } else if (s.businessType === 'WHOLESALE_DISTRIBUTOR') {
      await prisma.distributor.create({
        data: {
          tenantId: t.id,
          businessId: 'PS-DIST-000001',
          wholesaleDlNo20B: 'MH-MZ4-20B-88101',
          wholesaleDlNo21B: 'MH-MZ4-21B-88102'
        }
      });
    } else if (s.businessType === 'HOSPITAL_PHARMACY') {
      await prisma.hospital.create({
        data: { tenantId: t.id, hospitalRegNo: 'MH-HOSP-2026-441', totalBeds: 120, nabhAccredited: true }
      });
    }

    await prisma.user.create({
      data: {
        tenantId: t.id,
        branchId: branch.id,
        name: s.ownerName,
        email: s.primaryEmail,
        passwordHash: storePwd,
        roleName: 'Owner',
        phone: s.primaryPhone,
        isActive: true
      }
    });

    const plan = createdPlans.get(s.businessType) || createdPlans.get('RETAIL_PHARMACY');
    if (plan) {
      await prisma.subscription.create({
        data: {
          tenantId: t.id,
          planId: plan.id,
          startDate: now,
          endDate: nextYear,
          status: 'ACTIVE',
          planCategory: s.businessType
        }
      });
      await prisma.license.create({
        data: {
          licenseId: `LIC-${s.tenantCode}`,
          licenseKey: s.licenseKey,
          keySignature: crypto.createHmac('sha256', 'PHARMASEVEN_SECRET').update(s.licenseKey).digest('hex'),
          tenantId: t.id,
          planId: plan.id,
          businessType: s.businessType,
          status: 'ACTIVE',
          activationDate: now,
          expiryDate: nextYear,
          graceEndDate: graceEnd,
          gracePeriodDays: 7,
          maxBranches: plan.maxBranches,
          maxDevices: plan.maxDevices,
          maxUsers: plan.maxUsers
        }
      });
    }

    // Starter medicines & stock batches
    const starterMeds = [
      { name: 'Dolo 650 Tablet', genericName: 'Paracetamol 650mg', category: 'Analgesic', hsnCode: '30049060', gstRate: 12, mrp: 35.0, purchasePrice: 22.5, sellingPrice: 31.0, prescriptionCategory: 'OTC', unit: 'Strip of 15', batchNo: 'DL-2601', qty: 120 },
      { name: 'Augmentin 625 Duo', genericName: 'Amoxycillin 500mg + Clavulanic Acid 125mg', category: 'Antibiotic', hsnCode: '30041010', gstRate: 12, mrp: 201.71, purchasePrice: 142.0, sellingPrice: 185.0, prescriptionCategory: 'Schedule H', unit: 'Strip of 10', batchNo: 'AG-8812', qty: 60 },
      { name: 'Pan-D Capsule', genericName: 'Pantoprazole + Domperidone', category: 'Gastro', hsnCode: '30049099', gstRate: 12, mrp: 199.0, purchasePrice: 130.0, sellingPrice: 175.0, prescriptionCategory: 'OTC', unit: 'Strip of 15', batchNo: 'PD-4410', qty: 85 },
      { name: 'Azithral 500 Tablet', genericName: 'Azithromycin 500mg', category: 'Antibiotic', hsnCode: '30042099', gstRate: 12, mrp: 132.0, purchasePrice: 88.0, sellingPrice: 118.0, prescriptionCategory: 'Schedule H1', unit: 'Strip of 5', batchNo: 'AZ-1190', qty: 45 },
      { name: 'Glycomet-GP 1', genericName: 'Glimepiride + Metformin', category: 'Anti-Diabetic', hsnCode: '30049099', gstRate: 5, mrp: 145.0, purchasePrice: 96.0, sellingPrice: 132.0, prescriptionCategory: 'Schedule H', unit: 'Strip of 15', batchNo: 'GG-5501', qty: 75 }
    ];

    const mfgDate = new Date('2026-01-01');
    const expDate = new Date('2028-12-31');
    for (const m of starterMeds) {
      const med = await prisma.medicine.create({
        data: {
          tenantId: t.id,
          name: m.name,
          genericName: m.genericName,
          brand: m.name.split(' ')[0],
          category: m.category,
          hsnCode: m.hsnCode,
          gstRate: m.gstRate,
          mrp: m.mrp,
          purchasePrice: m.purchasePrice,
          sellingPrice: m.sellingPrice,
          prescriptionCategory: m.prescriptionCategory,
          unit: m.unit
        }
      });
      await prisma.batch.create({
        data: {
          tenantId: t.id,
          medicineId: med.id,
          branchId: branch.id,
          batchNumber: m.batchNo,
          mfgDate,
          expiryDate: expDate,
          quantity: m.qty,
          purchasePrice: m.purchasePrice,
          mrp: m.mrp,
          status: 'Safe'
        }
      });
    }
  }

  console.log('[DESKTOP-SEED] Initialized starter Retail, Wholesale & Hospital databases in local SQLite.');
  return { seeded: true };
}
