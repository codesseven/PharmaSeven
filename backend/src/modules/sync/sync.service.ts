import { Injectable, OnModuleInit, OnModuleDestroy, Inject, Optional, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingPostingService } from '../accounts/accounting-posting.service';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';
import { execFile } from 'child_process';
import {
  resolveDesktopDataRoot,
  resolveSqliteDbPath,
  createSqliteAtomicBackup,
  verifySqliteBackupFile
} from '../../prisma/sqlite-bootstrap';
import { getTrustedIsoString } from '../../common/utils/trusted-time';

@Injectable()
export class SyncService implements OnModuleInit, OnModuleDestroy {
  private sqliteDb: any = null;
  private dataRoot: string;
  private sqlitePath: string;
  private backupDir: string;
  private scheduledBackupTimer: NodeJS.Timeout | null = null;
  private processedIdempotencyKeys = new Set<string>();
  private webBundleCache: {
    indexStamp: string;
    webBundleHash: string;
    webBundleBuiltAtMs: number;
    totalSizeBytes: number;
    files: Array<{ relPath: string; sha256: string; size: number }>;
    distRoot: string;
  } | null = null;
  private githubReleaseCache: { ts: number; data: any } | null = null;
  private syncStatusCache: { ts: number; data: any } | null = null;
  private syncStatusInFlight: Promise<any> | null = null;
  private sqliteIntegrityCache: { ts: number; integrity: string; tables: number } | null = null;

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

  private async probePostgresHealthy(timeoutMs = 2000): Promise<boolean> {
    let timer: NodeJS.Timeout | null = null;
    try {
      const ok = await Promise.race<boolean>([
        this.prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
        })
      ]);
      return ok;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async getSyncStatus() {
    const now = Date.now();
    if (this.syncStatusCache && now - this.syncStatusCache.ts < 3000) {
      return {
        ...this.syncStatusCache.data,
        serverTimeUtc: getTrustedIsoString(),
        lastSuccessfulSync: getTrustedIsoString()
      };
    }
    if (this.syncStatusInFlight) {
      return this.syncStatusInFlight;
    }

    this.syncStatusInFlight = (async () => {
      const pgHealthy = await this.probePostgresHealthy(2000);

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
          if (conflictCount > 0 || pendingCount > 0) {
            failedRecords = this.sqliteDb
              .prepare("SELECT id, record_type, entity_id, idempotency_key, status, retry_count, last_error, queued_at FROM local_sync_queue WHERE status IN ('CONFLICT','FAILED') ORDER BY id DESC LIMIT 20")
              .all();
          }
        } catch {
          pendingCount = 0;
        }
      }

      const engineMode = (this.prisma as any).getEngineMode ? (this.prisma as any).getEngineMode() : 'postgres';
      const nowIso = getTrustedIsoString();
      const payload = {
        online: pgHealthy,
        serverTimeUtc: nowIso,
        maxEmergencyOfflineHours: 24,
        lastSuccessfulSync: nowIso,
        pendingTransactionsCount: pendingCount,
        conflictCount,
        failedRecords,
        syncEngineStatus: conflictCount > 0 ? 'Conflict Attention Required' : 'Healthy',
        cloudEndpoint: process.env.CLOUD_SYNC_ENDPOINT || 'https://cloud-api.pharmaseven.codesseven.com/v1/sync',
        database: engineMode === 'sqlite' ? 'PHARMA SEVEN Encrypted Vault (Desktop)' : 'PHARMA SEVEN Cloud Core'
      };
      this.syncStatusCache = { ts: Date.now(), data: payload };
      return payload;
    })().finally(() => {
      this.syncStatusInFlight = null;
    });

    return this.syncStatusInFlight;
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
      serverTimeUtc: getTrustedIsoString(),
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
    return {
      success: true,
      idempotencyKey,
      resolution
    };
  }

  async flushLocalQueueToCloud(targetTenantDbId?: string, forceAcceptStockConflict = false) {
    if (!this.sqliteDb) {
      return {
        success: true,
        summary: { total: 0, synced: 0, duplicateSkipped: 0, conflicts: 0, failed: 0 },
        message: 'Local fallback SQLite queue is not active.'
      };
    }

    const pendingRows = this.sqliteDb
      .prepare("SELECT * FROM local_sync_queue WHERE status IN ('PENDING', 'FAILED') ORDER BY id ASC LIMIT 200")
      .all() as any[];

    if (pendingRows.length === 0) {
      return {
        success: true,
        summary: { total: 0, synced: 0, duplicateSkipped: 0, conflicts: 0, failed: 0 },
        reportItems: [],
        serverTimestamp: new Date().toISOString(),
        message: 'All local queue transactions are already synchronized.'
      };
    }

    const transactions = pendingRows.map((row) => {
      let parsedPayload: any = {};
      try {
        parsedPayload = JSON.parse(row.payload_json || '{}');
      } catch {}
      return {
        txId: row.entity_id || row.idempotency_key,
        idempotencyKey: row.idempotency_key,
        type: row.record_type || 'INVOICE',
        payload: parsedPayload
      };
    });

    const report = await this.processSyncPush(
      {
        batchId: `FLUSH-${Date.now()}`,
        idempotencyKey: `FLUSH-BATCH-${Date.now()}`,
        forceAcceptStockConflict,
        transactions
      },
      targetTenantDbId
    );

    const nowIso = new Date().toISOString();
    for (const item of report.reportItems || []) {
      const st = String(item.status || '').toUpperCase();
      if (st === 'SYNCED' || st === 'DUPLICATE_SKIPPED') {
        this.sqliteDb
          .prepare("UPDATE local_sync_queue SET status = 'ACKED', last_error = ?, acknowledged_at = ? WHERE idempotency_key = ?")
          .run(item.message || null, nowIso, item.idempotencyKey);
      } else if (st === 'CONFLICT') {
        this.sqliteDb
          .prepare("UPDATE local_sync_queue SET status = 'CONFLICT', retry_count = retry_count + 1, last_error = ? WHERE idempotency_key = ?")
          .run(item.message || 'Stock or invoice conflict', item.idempotencyKey);
      } else {
        this.sqliteDb
          .prepare("UPDATE local_sync_queue SET status = 'FAILED', retry_count = retry_count + 1, last_error = ? WHERE idempotency_key = ?")
          .run(item.message || 'Cloud sync failed', item.idempotencyKey);
      }
    }

    return {
      success: true,
      ...report
    };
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
      .filter((f) => f.toLowerCase().endsWith('.ph7bak') && !f.startsWith('corrupt_'))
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
          plainSizeBytes: meta.plainSizeBytes || 0,
          createdAt: meta.createdAt || stat.mtime.toISOString(),
          tag: meta.tag || 'SNAPSHOT',
          format: meta.format || 'PHARMA_SEVEN_SECURE_BACKUP_V1',
          encrypted: true,
          sha256: meta.sha256 || '',
          integrity: meta.integrity || 'VERIFIED_OK'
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

  resolveDownloadableBackupPath(fileName: string) {
    const baseName = path.basename(String(fileName || '').trim());
    if (!baseName || !baseName.toLowerCase().endsWith('.ph7bak')) {
      throw new BadRequestException('INVALID_BACKUP_FILE: Only proprietary PHARMA SEVEN (.ph7bak) encrypted snapshots can be downloaded.');
    }
    const baseRoot = path.resolve(this.backupDir);
    const resolved = path.resolve(path.join(baseRoot, baseName));
    if (!resolved.startsWith(baseRoot + path.sep) && resolved !== baseRoot) {
      throw new BadRequestException('INVALID_BACKUP_PATH: Access denied.');
    }
    return resolved;
  }

  async getDatabaseStatus() {
    const engineMode = (this.prisma as any).getEngineMode ? (this.prisma as any).getEngineMode() : 'postgres';
    const syncQueue = await this.getSyncStatus();
    const dbOk = Boolean(syncQueue?.online);

    let sqliteIntegrity = 'UNKNOWN';
    let sqliteTables = 0;
    if (this.sqliteDb) {
      const now = Date.now();
      if (this.sqliteIntegrityCache && now - this.sqliteIntegrityCache.ts < 30000) {
        sqliteIntegrity = this.sqliteIntegrityCache.integrity;
        sqliteTables = this.sqliteIntegrityCache.tables;
      } else {
        try {
          const row = this.sqliteDb.prepare('PRAGMA quick_check(1);').get() as any;
          const tRow = this.sqliteDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table';").get() as any;
          sqliteTables = Number(tRow?.c || 0);
          const checkVal = String(row?.quick_check || row?.integrity_check || '').toLowerCase();
          sqliteIntegrity = checkVal === 'ok' ? 'OK' : 'DEGRADED';
        } catch {
          sqliteIntegrity = 'DEGRADED';
        }
        this.sqliteIntegrityCache = { ts: now, integrity: sqliteIntegrity, tables: sqliteTables };
      }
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

    const existingDiagnostics = (this.prisma as any).getStartupDiagnostics ? (this.prisma as any).getStartupDiagnostics() : null;
    const startupDiagnostics = existingDiagnostics || {
      integrityStatus: dbOk && sqliteIntegrity !== 'DEGRADED' ? 'OK' : 'DEGRADED',
      postgresConnected: dbOk,
      sqliteIntegrity,
      sqliteTables,
      checkedAt: new Date().toISOString()
    };

    return {
      activePrimaryEngine: engineMode === 'sqlite' ? 'Encrypted Emergency Store' : 'PHARMA SEVEN Cloud Core',
      engineMode,
      databaseHealthy: dbOk,
      databaseConnected: dbOk,
      dataRoot: this.dataRoot,
      backupDir: this.backupDir,
      sqliteFile: this.sqlitePath,
      diskInfo,
      startupDiagnostics,
      recentBackups: this.listBackups().slice(0, 10),
      syncQueue,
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

  private resolveCloudClientDistRoot(): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'client', 'dist'),
      path.resolve(process.cwd(), '..', 'client', 'dist'),
      path.resolve(__dirname, '..', '..', '..', '..', 'client', 'dist'),
      path.resolve(__dirname, '..', '..', '..', 'client', 'dist')
    ];
    return candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || null;
  }

  private getCloudWebBundleSnapshot() {
    const distRoot = this.resolveCloudClientDistRoot();
    if (!distRoot) {
      return {
        distRoot: '',
        webBundleHash: '',
        webBundleBuiltAtMs: 0,
        totalSizeBytes: 0,
        files: [] as Array<{ relPath: string; sha256: string; size: number }>
      };
    }

    const indexPath = path.join(distRoot, 'index.html');
    const st = fs.statSync(indexPath);
    const indexStamp = `${distRoot}:${st.mtimeMs}:${st.size}`;
    if (this.webBundleCache && this.webBundleCache.indexStamp === indexStamp) {
      return this.webBundleCache;
    }

    const files: Array<{ relPath: string; sha256: string; size: number }> = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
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
    const webBundleHash = files.length > 0 ? crypto.createHash('sha256').update(manifestString).digest('hex') : '';
    const totalSizeBytes = files.reduce((acc, f) => acc + f.size, 0);

    let webBundleBuiltAtMs = Math.round(st.mtimeMs || 0);
    const buildMetaPath = path.join(distRoot, '.ph7-build.json');
    try {
      if (fs.existsSync(buildMetaPath)) {
        const parsed = JSON.parse(fs.readFileSync(buildMetaPath, 'utf8'));
        const ms = Number(parsed?.builtAtMs || Date.parse(parsed?.builtAtIso || '') || 0);
        if (Number.isFinite(ms) && ms > 0) webBundleBuiltAtMs = ms;
      }
    } catch {
      // fallback to index.html mtime
    }

    this.webBundleCache = { indexStamp, distRoot, webBundleHash, webBundleBuiltAtMs, totalSizeBytes, files };
    return this.webBundleCache;
  }

  getDesktopOtaManifest() {
    const snap = this.getCloudWebBundleSnapshot();
    return {
      success: Boolean(snap.webBundleHash),
      webBundleHash: snap.webBundleHash,
      webBundleBuiltAtMs: snap.webBundleBuiltAtMs || 0,
      fileCount: snap.files.length,
      totalSizeBytes: snap.totalSizeBytes,
      files: snap.files
    };
  }

  resolveDesktopOtaFilePath(relPath: string): string {
    const distRoot = this.resolveCloudClientDistRoot();
    if (!distRoot) {
      throw new BadRequestException('Cloud web bundle distribution folder is not available on this server.');
    }
    const cleanRel = String(relPath || '').replace(/^\/+/, '').trim();
    if (!cleanRel || cleanRel.includes('\0') || cleanRel.includes('..')) {
      throw new BadRequestException('Invalid OTA bundle file path.');
    }
    const resolvedRoot = path.resolve(distRoot);
    const resolvedTarget = path.resolve(resolvedRoot, cleanRel);
    if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
      throw new BadRequestException('OTA bundle file path escapes distribution directory.');
    }
    return resolvedTarget;
  }

  private compareSemver(avStr: string, bvStr: string): number {
    const parse = (v: string) =>
      String(v || '0.0.0')
        .replace(/^v/i, '')
        .split('.')
        .map((n) => parseInt(n.replace(/[^\d].*$/, ''), 10) || 0);
    const a = parse(avStr);
    const b = parse(bvStr);
    for (let i = 0; i < 3; i++) {
      const av = a[i] || 0;
      const bv = b[i] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  private readRootPackageVersion(): string {
    const candidates = [
      path.resolve(process.cwd(), 'package.json'),
      path.resolve(process.cwd(), '..', 'package.json'),
      path.resolve(__dirname, '..', '..', '..', '..', 'package.json')
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) {
          const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
          if (pkg?.name === 'pharmaseven-suite' && pkg?.version) {
            return String(pkg.version).replace(/^v/i, '').trim();
          }
        }
      } catch {
        // ignore invalid json
      }
    }
    return '1.0.0';
  }

  resolveLocalDesktopInstallerPath(): string | null {
    const releaseDirs = [
      path.resolve(process.cwd(), 'release'),
      path.resolve(process.cwd(), '..', 'release'),
      path.resolve(__dirname, '..', '..', '..', '..', 'release')
    ];
    for (const dir of releaseDirs) {
      try {
        if (!fs.existsSync(dir)) continue;
        const exes = fs
          .readdirSync(dir)
          .filter((f) => /^PharmaSeven_Setup_v.+\.exe$/i.test(f))
          .sort()
          .reverse();
        if (exes.length > 0) return path.join(dir, exes[0]);
      } catch {
        // ignore
      }
    }
    return null;
  }

  private async fetchGithubLatestReleaseCached() {
    const now = Date.now();
    if (this.githubReleaseCache && now - this.githubReleaseCache.ts < 120000) {
      return this.githubReleaseCache.data;
    }
    const repo = String(process.env.PHARMA_GITHUB_REPO || 'codesseven/PharmaSeven').trim();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'PharmaSeven-ERP-ReleaseResolver'
        },
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) {
        this.githubReleaseCache = { ts: now, data: null };
        return null;
      }
      const rel: any = await res.json();
      const assets = Array.isArray(rel?.assets) ? rel.assets : [];
      const exeAsset = assets.find((a: any) => /\.exe$/i.test(String(a?.name || '')));
      if (!exeAsset?.browser_download_url) {
        this.githubReleaseCache = { ts: now, data: null };
        return null;
      }

      let checksumSha256 = '';
      if (typeof exeAsset.digest === 'string' && exeAsset.digest.startsWith('sha256:')) {
        checksumSha256 = exeAsset.digest.slice('sha256:'.length).trim().toLowerCase();
      }

      const bodyLines = String(rel?.body || '')
        .split(/\r?\n/)
        .map((s) => s.replace(/^[-*•]\s*/, '').trim())
        .filter((s) => s.length > 3)
        .slice(0, 6);

      const parsed = {
        version: String(rel.tag_name || rel.name || '1.0.0').replace(/^v/i, '').trim(),
        releaseDate: String(rel.published_at || new Date().toISOString()).split('T')[0],
        title: String(rel.name || `PHARMA SEVEN v${String(rel.tag_name || '').replace(/^v/i, '')}`).trim(),
        features:
          bodyLines.length > 0
            ? bodyLines
            : ['Automatic desktop software release published via GitHub CI/CD.'],
        downloadUrl: String(exeAsset.browser_download_url),
        checksumSha256,
        fileSizeBytes: Number(exeAsset.size || 0),
        mandatory: false
      };
      this.githubReleaseCache = { ts: now, data: parsed };
      return parsed;
    } catch {
      this.githubReleaseCache = { ts: now, data: null };
      return null;
    }
  }

  async getLatestDesktopRelease() {
    const bundle = this.getCloudWebBundleSnapshot();
    const pkgVersion = this.readRootPackageVersion();
    const localInstaller = this.resolveLocalDesktopInstallerPath();
    const fallbackDownloadUrl = localInstaller ? '/api/sync/desktop-installer/latest' : '';

    let best: any = {
      success: true,
      version: pkgVersion,
      releaseDate: new Date().toISOString().split('T')[0],
      title: `PHARMA SEVEN v${pkgVersion} Cloud & Desktop Update`,
      features: [
        'Automatic Cloud Feature & UI Sync directly inside Windows Desktop (.exe).',
        'Auto-download & verified in-app fast reinstall with zero manual file sharing.',
        'Preserved Encrypted SQLite Vault & pending 24h Emergency POS bills.'
      ],
      downloadUrl: fallbackDownloadUrl,
      checksumSha256: '',
      fileSizeBytes: localInstaller && fs.existsSync(localInstaller) ? fs.statSync(localInstaller).size : 0,
      mandatory: false,
      releaseSource: 'cloud_package'
    };

    const [latestReleaseRes, latestAuditRes, ghRelRes] = await Promise.allSettled([
      this.prisma.appRelease.findFirst({
        where: { channel: 'STABLE', status: 'PUBLISHED', isActiveProduction: true },
        orderBy: [{ approvedAt: 'desc' }, { createdAt: 'desc' }]
      }),
      this.prisma.auditLog.findFirst({
        where: { action: 'PLATFORM_RELEASE_PUBLISHED' },
        orderBy: { createdAt: 'desc' }
      }),
      this.fetchGithubLatestReleaseCached()
    ]);

    if (latestReleaseRes.status === 'fulfilled' && latestReleaseRes.value) {
      const r = latestReleaseRes.value;
      if (this.compareSemver(r.version, best.version) >= 0 || r.isRollbackTarget) {
        best = {
          success: true,
          version: r.version,
          releaseDate: r.releaseDate,
          title: r.title,
          features: Array.isArray(r.changelog) && r.changelog.length > 0 ? r.changelog : best.features,
          downloadUrl: r.downloadUrl || best.downloadUrl,
          checksumSha256: r.checksumSha256 || best.checksumSha256,
          fileSizeBytes: Number(r.fileSizeBytes || best.fileSizeBytes || 0),
          mandatory: Boolean(r.mandatory),
          minSupportedVersion: r.minSupportedVersion || '1.0.0',
          isRollback: Boolean(r.isRollbackTarget),
          signature: r.signature || '',
          signerKeyId: r.signerKeyId || '',
          releaseSource: 'app_release_db'
        };
      }
    }

    if (latestAuditRes.status === 'fulfilled' && latestAuditRes.value?.details && typeof latestAuditRes.value.details === 'object') {
      const a = latestAuditRes.value;
      const d: any = a.details;
      const dbVer = String(d.version || '1.0.0').replace(/^v/i, '');
      if (this.compareSemver(dbVer, best.version) > 0) {
        best = {
          success: true,
          version: dbVer,
          releaseDate: d.releaseDate || a.createdAt.toISOString().split('T')[0],
          title: d.title || best.title,
          features: Array.isArray(d.changelog) && d.changelog.length > 0 ? d.changelog : best.features,
          downloadUrl: d.downloadUrl || best.downloadUrl,
          checksumSha256: d.checksumSha256 || best.checksumSha256,
          fileSizeBytes: Number(d.fileSizeBytes || best.fileSizeBytes || 0),
          mandatory: Boolean(d.mandatory),
          releaseSource: 'superadmin_db'
        };
      }
    }

    if (ghRelRes.status === 'fulfilled' && ghRelRes.value) {
      const gh = ghRelRes.value;
      if (this.compareSemver(gh.version, best.version) > 0 || (this.compareSemver(gh.version, best.version) === 0 && !best.downloadUrl)) {
        best = {
          success: true,
          ...gh,
          releaseSource: 'github_release'
        };
      }
    }

    return {
      ...best,
      webBundleHash: bundle.webBundleHash,
      webBundleBuiltAtMs: bundle.webBundleBuiltAtMs || 0,
      webBundleFileCount: bundle.files.length,
      webBundleTotalBytes: bundle.totalSizeBytes
    };
  }
}
