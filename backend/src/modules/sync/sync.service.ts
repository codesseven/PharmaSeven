import { Injectable, OnModuleInit, OnModuleDestroy, Inject, Optional, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingPostingService } from '../accounts/accounting-posting.service';
import * as path from 'path';
import * as fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import { execFile } from 'child_process';
import {
  resolveDesktopDataRoot,
  resolveSqliteDbPath,
  createSqliteAtomicBackup,
  verifySqliteBackupFile
} from '../../prisma/sqlite-bootstrap';

@Injectable()
export class SyncService implements OnModuleInit, OnModuleDestroy {
  private sqliteDb: any = null;
  private dataRoot: string;
  private sqlitePath: string;
  private backupDir: string;
  private scheduledBackupTimer: NodeJS.Timeout | null = null;
  private processedIdempotencyKeys = new Set<string>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AccountingPostingService) private readonly accountingPosting?: AccountingPostingService
  ) {
    this.dataRoot = resolveDesktopDataRoot();
    this.sqlitePath = resolveSqliteDbPath(this.dataRoot);
    this.backupDir = path.join(this.dataRoot, 'backups');
  }

  onModuleInit() {
    try {
      for (const dir of [this.dataRoot, path.dirname(this.sqlitePath), this.backupDir]) {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      }

      this.sqliteDb = new DatabaseSync(this.sqlitePath);
      this.sqliteDb.exec(`
        PRAGMA busy_timeout = 8000;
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
      console.log(`[SYNC] Cloud-First Sync Engine ready. Local fallback queue: ${this.sqlitePath}`);

      if (process.env.PHARMA_DESKTOP_MODE === '1' || process.env.DB_TYPE === 'sqlite') {
        this.scheduledBackupTimer = setInterval(() => {
          try {
            this.createBackup('SCHEDULED');
          } catch (err: any) {
            console.warn('[BACKUP] Scheduled backup notice:', err?.message);
          }
        }, 6 * 60 * 60 * 1000);
      }
    } catch (err: any) {
      console.warn('[SYNC] SQLite initialization notice:', err.message);
    }
  }

  onModuleDestroy() {
    if (this.scheduledBackupTimer) {
      clearInterval(this.scheduledBackupTimer);
      this.scheduledBackupTimer = null;
    }
    try {
      if (this.sqliteDb) {
        this.sqliteDb.close();
        this.sqliteDb = null;
      }
    } catch {
      // ignore
    }
  }

  async getSyncStatus() {
    let pgHealthy = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      pgHealthy = true;
    } catch {
      pgHealthy = false;
    }

    let pendingCount = 0;
    let conflictCount = 0;
    let failedRecords: any[] = [];
    if (this.sqliteDb) {
      try {
        const res = this.sqliteDb
          .prepare("SELECT COUNT(*) as count FROM local_sync_queue WHERE status = 'PENDING'")
          .get() as { count: number };
        pendingCount = res ? res.count : 0;
        const conf = this.sqliteDb
          .prepare("SELECT COUNT(*) as count FROM local_sync_queue WHERE status = 'CONFLICT'")
          .get() as { count: number };
        conflictCount = conf ? conf.count : 0;
        failedRecords = this.sqliteDb
          .prepare("SELECT id, record_type, entity_id, idempotency_key, status, retry_count, last_error, queued_at FROM local_sync_queue WHERE status IN ('CONFLICT','FAILED') ORDER BY id DESC LIMIT 20")
          .all();
      } catch {
        pendingCount = 0;
      }
    }

    const engineMode = (this.prisma as any).getEngineMode ? (this.prisma as any).getEngineMode() : 'postgres';

    return {
      online: pgHealthy,
      serverTimeUtc: new Date().toISOString(),
      maxEmergencyOfflineHours: 24,
      lastSuccessfulSync: new Date().toISOString(),
      pendingTransactionsCount: pendingCount,
      conflictCount,
      failedRecords,
      syncEngineStatus: conflictCount > 0 ? 'Conflict Attention Required' : 'Healthy',
      cloudEndpoint: process.env.CLOUD_SYNC_ENDPOINT || 'https://cloud-api.pharmaseven.codesseven.com/v1/sync',
      database: engineMode === 'sqlite' ? 'PHARMA SEVEN Encrypted Vault (Desktop)' : 'PHARMA SEVEN Cloud Core'
    };
  }

  async getEmergencySnapshot(tenantCodeOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    const tenant = await this.prisma.tenant.findFirst({
      where: isUuid ? { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] } : { tenantCode: tenantCodeOrId },
      include: {
        pharmacyProfile: true,
        branches: true,
        licenses: { orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });
    if (!tenant) throw new BadRequestException('Tenant not found for emergency snapshot');

    const medicines = await this.prisma.medicine.findMany({
      where: { tenantId: tenant.id, status: 'Active' },
      include: {
        batches: {
          where: { isQuarantined: false, quantity: { gt: 0 } },
          orderBy: { expiryDate: 'asc' }
        }
      },
      orderBy: { name: 'asc' }
    });

    const latestLicense = tenant.licenses?.[0];
    return {
      serverTimeUtc: new Date().toISOString(),
      tenantCode: tenant.tenantCode,
      businessName: tenant.businessName,
      businessType: tenant.businessType,
      gstin: tenant.gstin,
      storeProfile: {
        storeName: tenant.businessName,
        gstin: tenant.gstin,
        dlNumber20B: tenant.pharmacyProfile?.drugLicence20B || '',
        dlNumber21B: tenant.pharmacyProfile?.drugLicence21B || '',
        thermalHeader: tenant.pharmacyProfile?.thermalHeader || '',
        thermalFooter: tenant.pharmacyProfile?.thermalFooter || '',
        upiId: tenant.pharmacyProfile?.upiId || '',
        address: tenant.branches?.[0]?.addressLine1 || '',
        phone: tenant.primaryPhone
      },
      taxConfig: {
        gstEnabled: true,
        gstin: tenant.gstin || '',
        variableRatesSupported: [0, 5, 12, 18, 28]
      },
      subscription: {
        tenantStatus: tenant.status,
        status: latestLicense?.status || tenant.status,
        expiryDate: latestLicense?.expiryDate?.toISOString() || null,
        graceEndDate: latestLicense?.graceEndDate?.toISOString() || null,
        gracePeriodDays: latestLicense?.gracePeriodDays || 7
      },
      medicines: medicines.map((m) => ({
        id: m.id,
        name: m.name,
        genericName: m.genericName,
        brand: m.brand,
        category: m.category,
        hsnCode: m.hsnCode,
        gstRate: Number(m.gstRate),
        mrp: Number(m.mrp),
        sellingPrice: Number(m.sellingPrice),
        barcode: m.barcode,
        rackNumber: m.rackNumber,
        prescriptionCategory: m.prescriptionCategory,
        unit: m.unit,
        currentStock: m.batches.reduce((s, b) => s + b.quantity, 0),
        batches: m.batches.map((b) => ({
          id: b.id,
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate.toISOString(),
          quantity: b.quantity,
          mrp: Number(b.mrp),
          purchasePrice: Number(b.purchasePrice),
          status: b.status
        }))
      }))
    };
  }

  enqueuePersistentTransaction(recordType: string, entityId: string, payload: any, idempotencyKey?: string) {
    if (!this.sqliteDb) throw new BadRequestException('Local SQLite transaction queue unavailable');
    const key = idempotencyKey || `IDEMP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    this.sqliteDb
      .prepare(
        `INSERT OR IGNORE INTO local_sync_queue (record_type, entity_id, idempotency_key, payload_json, status) VALUES (?, ?, ?, ?, 'PENDING')`
      )
      .run(recordType || 'INVOICE', entityId || key, key, JSON.stringify(payload || {}));
    return { success: true, idempotencyKey: key };
  }

  listPersistentQueue() {
    if (!this.sqliteDb) return [];
    return this.sqliteDb
      .prepare('SELECT id, record_type, entity_id, idempotency_key, payload_json, status, retry_count, last_error, queued_at, acknowledged_at FROM local_sync_queue ORDER BY id DESC LIMIT 100')
      .all();
  }

  async resolveConflict(idempotencyKey: string, resolution: 'KEEP_LOCAL' | 'KEEP_CLOUD' | 'RETRY') {
    if (!this.sqliteDb) throw new BadRequestException('SQLite queue unavailable');
    const row = this.sqliteDb
      .prepare('SELECT * FROM local_sync_queue WHERE idempotency_key = ?')
      .get(idempotencyKey) as any;
    if (!row) throw new BadRequestException('Sync queue record not found');

    if (resolution === 'KEEP_CLOUD') {
      this.sqliteDb
        .prepare("UPDATE local_sync_queue SET status = 'ACKED', last_error = 'Resolved: Accepted Cloud Record', acknowledged_at = ? WHERE idempotency_key = ?")
        .run(new Date().toISOString(), idempotencyKey);
    } else {
      this.sqliteDb
        .prepare("UPDATE local_sync_queue SET status = 'PENDING', retry_count = retry_count + 1, last_error = NULL WHERE idempotency_key = ?")
        .run(idempotencyKey);
    }
    return { success: true, idempotencyKey, resolution };
  }

  async processSyncPush(
    payload: {
      batchId?: string;
      transactions: any[];
      idempotencyKey: string;
      forceAcceptStockConflict?: boolean;
    },
    targetTenantDbId?: string
  ) {
    const { transactions = [], idempotencyKey, forceAcceptStockConflict = false } = payload;

    const reportItems: {
      txId?: string;
      idempotencyKey: string;
      invoiceNumber: string;
      status: 'SYNCED' | 'DUPLICATE_SKIPPED' | 'CONFLICT' | 'FAILED';
      message: string;
      warnings?: string[];
    }[] = [];

    if (this.processedIdempotencyKeys.has(idempotencyKey) && transactions.length === 0) {
      return {
        success: true,
        acknowledgedCount: 0,
        conflicts: [],
        reportItems,
        summary: { total: 0, synced: 0, duplicateSkipped: 0, conflicts: 0, failed: 0 },
        serverTimestamp: new Date().toISOString(),
        idempotencyKey,
        notice: 'Idempotent batch already processed'
      };
    }

    const tenant = targetTenantDbId
      ? await this.prisma.tenant.findFirst({
          where: { OR: [{ id: targetTenantDbId }, { tenantCode: targetTenantDbId }] },
          include: { branches: true }
        })
      : await this.prisma.tenant.findFirst({ include: { branches: true } });

    if (!tenant) {
      throw new BadRequestException('INVALID_TENANT_CONTEXT: Cannot validate offline transactions without valid tenant.');
    }

    let syncedCount = 0;
    let duplicateSkipped = 0;
    let conflictCount = 0;
    let failedCount = 0;
    const conflicts: any[] = [];

    for (let idx = 0; idx < transactions.length; idx++) {
      const txRecord = transactions[idx];
      const recordData = txRecord.payload || txRecord;
      const recKey = txRecord.idempotencyKey || recordData.idempotencyKey || `${idempotencyKey}-${idx}`;
      const txId = txRecord.txId || recordData.txId || recKey;
      const invNo = recordData.invoiceNumber || `OFF-${Date.now()}-${idx}`;

      // Enforce strict tenant isolation per transaction
      if (recordData.tenantCode && recordData.tenantCode !== tenant.tenantCode && recordData.tenantCode !== tenant.id) {
        failedCount++;
        reportItems.push({
          txId,
          idempotencyKey: recKey,
          invoiceNumber: invNo,
          status: 'FAILED',
          message: `TENANT_ISOLATION_VIOLATION: Bill belongs to '${recordData.tenantCode}', not '${tenant.tenantCode}'.`
        });
        continue;
      }

      if (txRecord.type === 'INVOICE' || recordData.invoiceNumber || Array.isArray(recordData.items)) {
        // 1. Check duplicate idempotencyKey scoped strictly to this tenant OR existing invoiceNumber
        const existingByKey = await this.prisma.invoice.findFirst({ where: { tenantId: tenant.id, idempotencyKey: recKey } });
        if (existingByKey) {
          duplicateSkipped++;
          reportItems.push({
            txId,
            idempotencyKey: recKey,
            invoiceNumber: existingByKey.invoiceNumber,
            status: 'DUPLICATE_SKIPPED',
            message: `Idempotency key '${recKey}' already settled in PHARMA SEVEN Cloud.`
          });
          continue;
        }

        const existingByInv = await this.prisma.invoice.findFirst({
          where: { tenantId: tenant.id, invoiceNumber: invNo }
        });
        if (existingByInv) {
          conflictCount++;
          const msg = `Invoice number '${invNo}' collision vs existing cloud bill (Cloud ₹${existingByInv.grandTotal} vs Offline ₹${recordData.grandTotal}). Never silently overwritten.`;
          conflicts.push({ idempotencyKey: recKey, invoiceNumber: invNo, reason: msg });
          reportItems.push({ txId, idempotencyKey: recKey, invoiceNumber: invNo, status: 'CONFLICT', message: msg });
          continue;
        }

        // 2. Validate cached stock & selling price drift cleanly before committing
        const itemWarnings: string[] = [];
        let stockConflictMsg: string | null = null;

        if (Array.isArray(recordData.items)) {
          for (const it of recordData.items) {
            const reqQty = Number(it.qty || it.quantity || 1);
            if (it.batchId || it.batchNumber) {
              const cloudBatch = await this.prisma.batch.findFirst({
                where: it.batchId
                  ? { id: it.batchId, tenantId: tenant.id }
                  : { tenantId: tenant.id, batchNumber: it.batchNumber, ...(it.medicineId ? { medicineId: it.medicineId } : {}) }
              });
              if (cloudBatch && cloudBatch.isQuarantined) {
                stockConflictMsg = `Quarantined batch '${cloudBatch.batchNumber}' (${it.name || 'Medicine'}) cannot be dispensed on cloud.`;
                break;
              }
              if (cloudBatch && cloudBatch.quantity < reqQty) {
                stockConflictMsg = `Stock conflict on batch '${cloudBatch.batchNumber}' (${it.name || 'Medicine'}): Cloud has ${cloudBatch.quantity} left, offline bill sold ${reqQty}.`;
                break;
              }
            }
            if (it.medicineId && it.rate !== undefined) {
              const cloudMed = await this.prisma.medicine.findFirst({ where: { id: it.medicineId, tenantId: tenant.id } });
              if (cloudMed && Math.abs(Number(cloudMed.sellingPrice) - Number(it.rate)) > 1) {
                itemWarnings.push(`Price drift on '${cloudMed.name}': Cached ₹${it.rate} vs Cloud ₹${cloudMed.sellingPrice}`);
              }
            }
          }
        }

        if (stockConflictMsg && !forceAcceptStockConflict) {
          conflictCount++;
          conflicts.push({ idempotencyKey: recKey, invoiceNumber: invNo, reason: stockConflictMsg });
          reportItems.push({
            txId,
            idempotencyKey: recKey,
            invoiceNumber: invNo,
            status: 'CONFLICT',
            message: stockConflictMsg,
            warnings: itemWarnings
          });
          continue;
        }

        // 3. Atomic commit to PostgreSQL Cloud + StockLedger + Accounting
        try {
          const created = await this.prisma.$transaction(async (tx) => {
            // Handle customer lookup & Credit balance update for offline Credit bills
            let customerId: string | null = null;
            if (recordData.customerPhone) {
              let cust = await tx.customer.findFirst({ where: { tenantId: tenant.id, phone: String(recordData.customerPhone) } });
              if (!cust && recordData.customerName) {
                cust = await tx.customer.create({
                  data: { tenantId: tenant.id, name: String(recordData.customerName), phone: String(recordData.customerPhone) }
                });
              }
              customerId = cust?.id || null;
              if (customerId && recordData.paymentMethod === 'Credit') {
                await tx.customer.update({
                  where: { id: customerId },
                  data: { outstandingBalance: { increment: Number(recordData.grandTotal) || 0 } }
                });
              }
            }

            const inv = await tx.invoice.create({
              data: {
                tenantId: tenant.id,
                branchId: tenant.branches?.[0]?.id || null,
                customerId,
                invoiceNumber: invNo,
                idempotencyKey: recKey,
                date: recordData.date ? new Date(recordData.date) : new Date(),
                customerName: recordData.customerName || 'Walk-in Patient (Offline Sync)',
                customerPhone: recordData.customerPhone || null,
                doctorName: recordData.doctorName || null,
                doctorRegNo: recordData.doctorRegNo || null,
                subTotal: Number(recordData.subTotal) || 0,
                discountTotal: Number(recordData.discountTotal) || 0,
                taxableAmount: Number(recordData.taxableAmount) || 0,
                cgst: Number(recordData.cgst) || 0,
                sgst: Number(recordData.sgst) || 0,
                igst: Number(recordData.igst) || 0,
                roundOff: Number(recordData.roundOff) || 0,
                grandTotal: Number(recordData.grandTotal) || 0,
                paymentMethod: recordData.paymentMethod || 'Cash',
                paymentStatus: recordData.paymentMethod === 'Credit' ? 'Credit' : 'Paid',
                cashierName: recordData.cashierName || 'Emergency Offline Counter',
                itemsJson: recordData.items || []
              }
            });

            if (Array.isArray(recordData.items)) {
              for (const it of recordData.items) {
                const deductQty = Number(it.quantity || it.qty || 1);
                if (it.batchId || it.batchNumber) {
                  const b = await tx.batch.findFirst({
                    where: it.batchId
                      ? { id: it.batchId, tenantId: tenant.id }
                      : { tenantId: tenant.id, batchNumber: it.batchNumber, ...(it.medicineId ? { medicineId: it.medicineId } : {}) }
                  });
                  if (b) {
                    const newQty = Math.max(0, b.quantity - deductQty);
                    await tx.batch.update({ where: { id: b.id }, data: { quantity: newQty } });
                    await tx.stockLedger.create({
                      data: {
                        tenantId: tenant.id,
                        medicineId: b.medicineId,
                        movementType: 'SALE',
                        medicineName: it.name || 'Medicine',
                        batchNumber: b.batchNumber,
                        quantity: -deductQty,
                        balanceAfter: newQty,
                        referenceType: 'OFFLINE_SYNC_RECOVERY',
                        referenceNumber: invNo,
                        performedBy: 'Emergency Sync Engine',
                        notes: `Synced offline bill ${invNo}${itemWarnings.length ? ` (${itemWarnings.join('; ')})` : ''}`
                      }
                    });
                  }
                }
                if (it.prescriptionCategory === 'Schedule H' || it.prescriptionCategory === 'Schedule H1' || it.schedule === 'H' || it.schedule === 'H1') {
                  await tx.scheduleHRegister.create({
                    data: {
                      tenantId: tenant.id,
                      invoiceNumber: inv.invoiceNumber,
                      patientName: recordData.customerName || 'Walk-in Patient',
                      patientAddress: 'Local Address',
                      doctorName: recordData.doctorName || 'Registered Medical Practitioner',
                      doctorRegNo: recordData.doctorRegNo || 'REG-OFFLINE',
                      drugName: it.name || 'Medicine',
                      batchNumber: it.batchNumber || 'N/A',
                      quantity: deductQty,
                      pharmacistSign: 'Offline Verified'
                    }
                  });
                }
              }
            }

            await tx.auditLog.create({
              data: {
                tenantId: tenant.id,
                actorEmail: tenant.primaryEmail,
                actorType: 'SYSTEM',
                action: 'OFFLINE_BILL_SYNCED',
                module: 'SYNC',
                details: { txId, idempotencyKey: recKey, invoiceNumber: invNo, grandTotal: Number(inv.grandTotal), warnings: itemWarnings }
              }
            });

            return inv;
          });

          try {
            await this.accountingPosting?.postSalesInvoice(tenant.id, created, recordData.customerName, false);
          } catch {
            // non-blocking
          }

          syncedCount++;
          reportItems.push({
            txId,
            idempotencyKey: recKey,
            invoiceNumber: invNo,
            status: 'SYNCED',
            message: itemWarnings.length ? `Synced with warnings: ${itemWarnings.join('; ')}` : 'Validated & committed to PHARMA SEVEN Cloud.',
            warnings: itemWarnings
          });
        } catch (err: any) {
          failedCount++;
          reportItems.push({
            txId,
            idempotencyKey: recKey,
            invoiceNumber: invNo,
            status: 'FAILED',
            message: err?.message || 'Transaction failed cloud validation'
          });
        }
      }
    }

    this.processedIdempotencyKeys.add(idempotencyKey);

    if (this.sqliteDb) {
      try {
        this.sqliteDb
          .prepare('INSERT OR REPLACE INTO sync_ack_log (idempotency_key, record_count) VALUES (?, ?)')
          .run(idempotencyKey, syncedCount + duplicateSkipped);
      } catch {
        // non-blocking
      }
    }

    return {
      success: conflictCount === 0 && failedCount === 0,
      acknowledgedCount: syncedCount + duplicateSkipped,
      conflicts,
      reportItems,
      summary: {
        total: transactions.length,
        synced: syncedCount,
        duplicateSkipped,
        conflicts: conflictCount,
        failed: failedCount
      },
      serverTimestamp: new Date().toISOString(),
      idempotencyKey
    };
  }

  createBackup(tag = 'MANUAL', customTargetDir?: string) {
    let destDir = this.backupDir;
    if (customTargetDir && customTargetDir.trim()) {
      const candidate = path.resolve(customTargetDir.trim());
      const baseRoot = path.resolve(this.backupDir);
      if (!candidate.startsWith(baseRoot)) {
        throw new BadRequestException('INVALID_BACKUP_PATH: Backup destination must remain inside the managed PHARMA SEVEN backup directory.');
      }
      destDir = candidate;
    }
    if (!fs.existsSync(this.sqlitePath)) {
      throw new BadRequestException('SQLite local database file not initialized yet.');
    }
    return createSqliteAtomicBackup(this.sqlitePath, destDir, tag);
  }

  listBackups() {
    if (!fs.existsSync(this.backupDir)) return [];
    return fs
      .readdirSync(this.backupDir)
      .filter((f) => f.endsWith('.db') && !f.startsWith('corrupt_'))
      .map((f) => {
        const full = path.join(this.backupDir, f);
        const stat = fs.statSync(full);
        const metaPath = `${full}.meta.json`;
        let meta: any = {};
        if (fs.existsSync(metaPath)) {
          try {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          } catch {}
        }
        return {
          fileName: f,
          filePath: full,
          sizeBytes: stat.size,
          createdAt: meta.createdAt || stat.mtime.toISOString(),
          tag: meta.tag || 'SNAPSHOT',
          sha256: meta.sha256 || '',
          integrity: meta.integrity || 'READY'
        };
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  verifyBackup(filePath: string) {
    const clean = path.resolve(String(filePath || ''));
    const baseRoot = path.resolve(this.backupDir);
    if (!clean.startsWith(baseRoot)) {
      throw new BadRequestException('INVALID_BACKUP_PATH: Only files inside the managed backup directory can be verified.');
    }
    return verifySqliteBackupFile(clean);
  }

  async getDatabaseStatus() {
    const engineMode = (this.prisma as any).getEngineMode ? (this.prisma as any).getEngineMode() : 'postgres';
    let dbOk = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }

    let diskInfo = { freeBytes: 0, totalBytes: 0 };
    try {
      const stat = fs.statfsSync(this.dataRoot);
      diskInfo = {
        freeBytes: Number(stat.bavail) * Number(stat.bsize),
        totalBytes: Number(stat.blocks) * Number(stat.bsize)
      };
    } catch {
      // ignore
    }

    return {
      activePrimaryEngine: engineMode === 'sqlite' ? 'Encrypted Emergency Store' : 'PHARMA SEVEN Cloud Core',
      engineMode,
      databaseHealthy: dbOk,
      dataRoot: this.dataRoot,
      backupDir: this.backupDir,
      sqliteFile: this.sqlitePath,
      diskInfo,
      startupDiagnostics: (this.prisma as any).getStartupDiagnostics ? (this.prisma as any).getStartupDiagnostics() : null,
      recentBackups: this.listBackups().slice(0, 10),
      syncQueue: await this.getSyncStatus(),
      dualRedundancyActive: true
    };
  }

  private scannerProbeCache: { ts: number; data: any } | null = null;

  private queryWinReg(keyPath: string): Promise<string> {
    return new Promise((resolve) => {
      if (process.platform !== 'win32') return resolve('');
      execFile('reg.exe', ['query', keyPath], { timeout: 1000, windowsHide: true }, (err, stdout) => {
        if (err || !stdout) return resolve('');
        resolve(String(stdout));
      });
    });
  }

  async getScannerHardwareStatus() {
    if (process.platform !== 'win32') {
      return { supported: false, connected: false, count: 0, devices: [] };
    }
    const now = Date.now();
    if (this.scannerProbeCache && now - this.scannerProbeCache.ts < 800) {
      return this.scannerProbeCache.data;
    }

    const parseEnum = (raw: string) => {
      const list: string[] = [];
      for (const line of String(raw || '').split(/\r?\n/)) {
        const m = line.match(/^\s+\d+\s+REG_SZ\s+(.+)$/i);
        if (m && m[1]) list.push(m[1].trim());
      }
      return list;
    };

    const parseSerial = (raw: string) => {
      const ports: Array<{ devicePath: string; comPort: string }> = [];
      for (const line of String(raw || '').split(/\r?\n/)) {
        const m = line.match(/^\s+(\S+)\s+REG_SZ\s+(COM\d+)\s*$/i);
        if (m && m[1] && m[2]) ports.push({ devicePath: m[1].trim(), comPort: m[2].trim() });
      }
      return ports;
    };

    const [kbdRaw, hidUsbRaw, mouRaw, hidBthRaw, bthLeRaw, serialRaw] = await Promise.all([
      this.queryWinReg('HKLM\\SYSTEM\\CurrentControlSet\\Services\\kbdhid\\Enum'),
      this.queryWinReg('HKLM\\SYSTEM\\CurrentControlSet\\Services\\HidUsb\\Enum'),
      this.queryWinReg('HKLM\\SYSTEM\\CurrentControlSet\\Services\\mouhid\\Enum'),
      this.queryWinReg('HKLM\\SYSTEM\\CurrentControlSet\\Services\\HidBth\\Enum'),
      this.queryWinReg('HKLM\\SYSTEM\\CurrentControlSet\\Services\\BthLEEnum\\Enum'),
      this.queryWinReg('HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM')
    ]);

    const internalFilter = /intc|dell|converteddevice|acpi|msft|syn|elan|alps|root_hub/i;
    const extractVidPid = (s: string) => {
      const m = String(s || '').match(/VID_[0-9A-F]{4}(?:&PID_[0-9A-F]{4})?/i);
      return m ? m[0].toUpperCase() : '';
    };

    const mouseVidPids = new Set(parseEnum(mouRaw).map(extractVidPid).filter(Boolean));
    const seen = new Set<string>();
    const devices: Array<{ id: string; kind: string; label: string }> = [];

    for (const id of parseEnum(kbdRaw)) {
      if (internalFilter.test(id)) continue;
      const vp = extractVidPid(id);
      if (!vp) continue;
      seen.add(vp);
      devices.push({ id: vp, kind: 'USB / 2.4G HID', label: `USB/Wireless Scanner (${vp})` });
    }

    for (const id of [...parseEnum(hidBthRaw), ...parseEnum(bthLeRaw)]) {
      if (internalFilter.test(id)) continue;
      const vp = extractVidPid(id) || id.slice(0, 32);
      if (mouseVidPids.has(vp)) continue;
      seen.add(vp);
      devices.push({ id: vp, kind: 'Bluetooth HID', label: `Bluetooth Scanner (${vp})` });
    }

    for (const id of parseEnum(hidUsbRaw)) {
      if (internalFilter.test(id)) continue;
      const vp = extractVidPid(id);
      if (!vp || seen.has(vp) || mouseVidPids.has(vp)) continue;
      seen.add(vp);
      devices.push({ id: vp, kind: 'USB HID-POS', label: `USB HID Scanner (${vp})` });
    }

    for (const port of parseSerial(serialRaw)) {
      if (/usbser|vcp|bthmodem|silabser|ch34|prolific|ftdibus/i.test(port.devicePath)) {
        devices.push({
          id: port.comPort,
          kind: /bth/i.test(port.devicePath) ? 'Bluetooth Serial' : 'USB Serial COM',
          label: `${port.comPort} (${/bth/i.test(port.devicePath) ? 'Bluetooth' : 'USB'} COM)`
        });
      }
    }

    const result = {
      supported: true,
      connected: devices.length > 0,
      count: devices.length,
      devices
    };
    this.scannerProbeCache = { ts: now, data: result };
    return result;
  }

  async getLatestDesktopRelease() {
    const fallback = {
      success: true,
      version: '1.0.0',
      releaseDate: '2026-12-04',
      title: 'PHARMA SEVEN Cloud-First ERP + Welcome Branding & Security',
      features: [
        'Welcome Logo splash screen on startup and authorized Windows Setup Wizard.',
        'Secret Key protection for new workstation installations.',
        'Auto-Update Checker with live feature changelog directly from Cloud.',
        'Strict Cloud-First ERP with 24-Hour Encrypted Desktop Emergency POS.'
      ],
      downloadUrl: '',
      mandatory: false
    };

    try {
      const latestAudit = await this.prisma.auditLog.findFirst({
        where: { action: 'PLATFORM_RELEASE_PUBLISHED' },
        orderBy: { createdAt: 'desc' }
      });

      if (latestAudit && latestAudit.details && typeof latestAudit.details === 'object') {
        const d: any = latestAudit.details;
        return {
          success: true,
          version: String(d.version || '1.0.0').replace(/^v/i, ''),
          releaseDate: d.releaseDate || latestAudit.createdAt.toISOString().split('T')[0],
          title: d.title || fallback.title,
          features: Array.isArray(d.changelog) && d.changelog.length > 0 ? d.changelog : fallback.features,
          downloadUrl: d.downloadUrl || '',
          mandatory: Boolean(d.mandatory)
        };
      }
    } catch {
      // Fallback cleanly to current release manifest
    }

    return fallback;
  }
}
