// PHARMA SEVEN - Local Desktop SQLite Initializer, Auto-Migrator, Integrity Guard & Atomic Backup Engine
// Works 100% standalone inside Electron (Node 24 built-in node:sqlite) without PostgreSQL or Prisma CLI.

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';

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
  tableCount: number;
  sha256: string;
  sizeBytes: number;
  error?: string;
} {
  try {
    if (!fs.existsSync(backupFilePath)) {
      return { valid: false, tableCount: 0, sha256: '', sizeBytes: 0, error: 'Backup file does not exist' };
    }
    const stat = fs.statSync(backupFilePath);
    const db = new DatabaseSync(backupFilePath, { readOnly: true });
    try {
      const check = db.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string };
      const tables = db
        .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .get() as { c: number };
      const ok = check?.integrity_check === 'ok' && (tables?.c || 0) >= 10;
      const hash = sha256File(backupFilePath);

      const shaSidecar = `${backupFilePath}.sha256`;
      if (fs.existsSync(shaSidecar)) {
        const expected = fs.readFileSync(shaSidecar, 'utf8').trim().split(/\s+/)[0];
        if (expected && expected.toLowerCase() !== hash.toLowerCase()) {
          return {
            valid: false,
            tableCount: tables?.c || 0,
            sha256: hash,
            sizeBytes: stat.size,
            error: 'SHA-256 checksum mismatch (file modified or corrupted)'
          };
        }
      }

      return {
        valid: ok,
        tableCount: tables?.c || 0,
        sha256: hash,
        sizeBytes: stat.size,
        error: ok ? undefined : `Integrity check failed: ${JSON.stringify(check)}`
      };
    } finally {
      db.close();
    }
  } catch (err: any) {
    return { valid: false, tableCount: 0, sha256: '', sizeBytes: 0, error: err?.message || 'Unknown error' };
  }
}

export function createSqliteAtomicBackup(
  sourceDbPath: string,
  backupDir: string,
  tag = 'AUTO'
): { filePath: string; fileName: string; sizeBytes: number; sha256: string; createdAt: string } {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `PharmaSeven_${tag}_${stamp}.db`;
  const targetPath = path.join(backupDir, fileName);

  const db = new DatabaseSync(sourceDbPath);
  try {
    db.exec('PRAGMA busy_timeout = 8000;');
    try {
      db.exec('PRAGMA wal_checkpoint(PASSIVE);');
    } catch {
      // Ignore if journal mode is DELETE
    }
    const escapedTarget = targetPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedTarget}';`);
  } finally {
    db.close();
  }

  const verify = verifySqliteBackupFile(targetPath);
  if (!verify.valid) {
    throw new Error(`Backup verification failed immediately after creation: ${verify.error}`);
  }

  fs.writeFileSync(`${targetPath}.sha256`, `${verify.sha256}  ${fileName}\n`, 'utf8');
  const meta = {
    fileName,
    tag,
    createdAt: new Date().toISOString(),
    sizeBytes: verify.sizeBytes,
    tableCount: verify.tableCount,
    sha256: verify.sha256,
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
    sha256: verify.sha256,
    createdAt: meta.createdAt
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
      primaryEmail: 'retail@pharmaseven.com',
      primaryPhone: '+91 98201 11222',
      ownerName: 'Dr. Suresh Deshmukh',
      gstin: '27AABCS1429B1Z5',
      branchCode: 'BR-MAIN-01',
      branchName: 'Main Pharmacy Counter',
      licenseKey: 'PH7-RET1-2026-8842-MAIN'
    },
    {
      tenantCode: 'TNT-WHOL-8011',
      businessName: 'Apex Pharma Distributors',
      businessType: 'WHOLESALE_DISTRIBUTOR',
      primaryEmail: 'dist@pharmaseven.com',
      primaryPhone: '+91 98202 33444',
      ownerName: 'Rajesh Kulkarni',
      gstin: '27AABCA9921D1Z2',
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
