// PHARMA SEVEN - Encrypted Local SQLite Emergency POS Vault & Tamper-Resistant 24h Timer
// Strictly scoped to Windows Desktop Emergency POS only when Cloud PostgreSQL ERP is unreachable.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { getHardwareFingerprint } = require('./machine-fingerprint.cjs');

const MAX_OFFLINE_MS = 24 * 60 * 60 * 1000; // Strict 24-hour emergency ceiling

class EmergencyOfflineVault {
  constructor() {
    this.db = null;
    this.dataDir = null;
    this.dbPath = null;
    this.sealBackupPath = null;
    this.encKey = null;
    this.hmacKey = null;
  }

  deriveKeys(dataDir, safeStorageRef) {
    const keyFile = path.join(dataDir, 'db', '.vault.key');
    let rawSecretHex = null;

    if (fs.existsSync(keyFile)) {
      const stored = fs.readFileSync(keyFile);
      try {
        if (safeStorageRef && safeStorageRef.isEncryptionAvailable()) {
          rawSecretHex = safeStorageRef.decryptString(stored);
        } else {
          rawSecretHex = stored.toString('utf8');
        }
      } catch {
        // Fallback read utf8 if created pre-DPAPI in CLI test
        rawSecretHex = stored.toString('utf8');
      }
    }

    if (!rawSecretHex || rawSecretHex.length < 64) {
      rawSecretHex = crypto.randomBytes(32).toString('hex');
      if (safeStorageRef && safeStorageRef.isEncryptionAvailable()) {
        const encBuf = safeStorageRef.encryptString(rawSecretHex);
        fs.writeFileSync(keyFile, encBuf);
      } else {
        fs.writeFileSync(keyFile, rawSecretHex, 'utf8');
      }
    }

    const machineBind = `${getHardwareFingerprint()}|PHARMASEVEN_HARDWARE_VAULT_V3`;
    this.encKey = crypto.createHash('sha256').update(`${rawSecretHex}|ENC|${machineBind}`).digest();
    this.hmacKey = crypto.createHash('sha256').update(`${rawSecretHex}|HMAC|${machineBind}`).digest();
  }

  encryptJson(obj) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encKey, iv);
    const plaintext = Buffer.from(JSON.stringify(obj), 'utf8');
    const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    const packed = `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
    const hmac = crypto.createHmac('sha256', this.hmacKey).update(packed).digest('hex');
    return { packed, hmac };
  }

  decryptJson(packed, expectedHmac) {
    if (!packed) return null;
    if (expectedHmac) {
      const calc = crypto.createHmac('sha256', this.hmacKey).update(packed).digest('hex');
      if (!crypto.timingSafeEqual(Buffer.from(calc, 'hex'), Buffer.from(expectedHmac, 'hex'))) {
        throw new Error('TAMPER_DETECTED: Local emergency encrypted record failed HMAC integrity verification.');
      }
    }
    const [ivHex, tagHex, dataHex] = packed.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encKey, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return JSON.parse(plain.toString('utf8'));
  }

  init(dataDir, safeStorageRef = null) {
    this.dataDir = path.resolve(dataDir);
    const dbDir = path.join(this.dataDir, 'db');
    if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

    this.dbPath = path.join(dbDir, 'pharmaseven_emergency.db');
    this.sealBackupPath = path.join(dbDir, '.timer_seal.json');
    this.deriveKeys(this.dataDir, safeStorageRef);

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 8000;
      PRAGMA cache_size = -16000;
      PRAGMA temp_store = MEMORY;

      CREATE TABLE IF NOT EXISTS emergency_timer_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        state_enc TEXT NOT NULL,
        state_hmac TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS emergency_catalog_cache (
        tenant_code TEXT PRIMARY KEY,
        cache_enc TEXT NOT NULL,
        cache_hmac TEXT NOT NULL,
        snapshot_time_utc TEXT NOT NULL,
        version_hash TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS emergency_offline_bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tx_id TEXT UNIQUE NOT NULL,
        idempotency_key TEXT UNIQUE NOT NULL,
        tenant_code TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        payload_enc TEXT NOT NULL,
        payload_hmac TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING',
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_trusted_utc TEXT NOT NULL,
        synced_at TEXT
      );

      CREATE TABLE IF NOT EXISTS emergency_audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_code TEXT NOT NULL,
        event_type TEXT NOT NULL,
        detail_enc TEXT NOT NULL,
        created_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subscription_entitlement_cache (
        tenant_code TEXT PRIMARY KEY,
        ent_enc TEXT NOT NULL,
        ent_hmac TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS desktop_security_state (
        tenant_code TEXT PRIMARY KEY,
        sec_enc TEXT NOT NULL,
        sec_hmac TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    // Ensure redundant seal recovery if someone tried deleting SQLite timer row
    this.reconcileTimerSeal();
    return { ok: true, dbPath: this.dbPath };
  }

  appendAudit(tenantCode, eventType, detailObj) {
    if (!this.db) return;
    try {
      const { packed } = this.encryptJson(detailObj || {});
      this.db
        .prepare('INSERT INTO emergency_audit_log (tenant_code, event_type, detail_enc, created_utc) VALUES (?, ?, ?, ?)')
        .run(tenantCode || 'SYSTEM', eventType, packed, new Date().toISOString());
    } catch {
      // non-fatal
    }
  }

  readTimerStateRaw() {
    let dbState = null;
    try {
      const row = this.db.prepare('SELECT state_enc, state_hmac FROM emergency_timer_state WHERE id = 1').get();
      if (row) dbState = this.decryptJson(row.state_enc, row.state_hmac);
    } catch (err) {
      dbState = { corruptedOrTampered: true, error: err?.message };
    }

    let sealState = null;
    try {
      if (fs.existsSync(this.sealBackupPath)) {
        const raw = JSON.parse(fs.readFileSync(this.sealBackupPath, 'utf8'));
        sealState = this.decryptJson(raw.state_enc, raw.state_hmac);
      }
    } catch {
      // ignore
    }

    // Never allow wiping SQLite row to reset elapsed time
    if (dbState?.corruptedOrTampered) {
      return sealState || { offlineActive: false, accumulatedOfflineMs: MAX_OFFLINE_MS, clockTamperDetected: true };
    }
    if (!dbState && sealState) return sealState;
    if (dbState && sealState && (sealState.accumulatedOfflineMs || 0) > (dbState.accumulatedOfflineMs || 0)) {
      return sealState;
    }
    return dbState;
  }

  writeTimerState(state) {
    const { packed, hmac } = this.encryptJson(state);
    const nowIso = new Date().toISOString();
    this.db
      .prepare('INSERT OR REPLACE INTO emergency_timer_state (id, state_enc, state_hmac, updated_at) VALUES (1, ?, ?, ?)')
      .run(packed, hmac, nowIso);
    try {
      fs.writeFileSync(this.sealBackupPath, JSON.stringify({ state_enc: packed, state_hmac: hmac, updated_at: nowIso }), 'utf8');
    } catch {
      // non-fatal
    }
  }

  reconcileTimerSeal() {
    const s = this.readTimerStateRaw();
    if (!s) {
      this.writeTimerState({
        offlineActive: false,
        offlineSessionId: null,
        startedTrustedUtc: null,
        accumulatedOfflineMs: 0,
        lastCheckpointWallMs: Date.now(),
        maxSeenWallMs: Date.now(),
        lastOsUptimeSec: os.uptime(),
        lastTrustedServerUtcMs: Date.now(),
        clockTamperDetected: false,
        recoveryPending: false
      });
    }
  }

  /**
   * Persistent anti-tamper 24-hour clock progression across restarts and reboots.
   */
  tickTimer({ isOnline, trustedServerTimeUtc = null, syncComplete = false }) {
    const state = this.readTimerStateRaw() || {};
    const nowWall = Date.now();
    const nowUptime = os.uptime();
    const pendingCounts = this.getQueueCounts();
    const hasUnresolved = pendingCounts.pending > 0 || pendingCounts.failed > 0 || pendingCounts.conflict > 0;

    if (trustedServerTimeUtc) {
      const srvMs = new Date(trustedServerTimeUtc).getTime();
      if (!Number.isNaN(srvMs)) state.lastTrustedServerUtcMs = srvMs;
    }

    if (isOnline && !hasUnresolved && syncComplete) {
      // Cleanly close offline window ONLY when online AND 0 un-synced bills remain
      const next = {
        ...state,
        offlineActive: false,
        offlineSessionId: null,
        startedTrustedUtc: null,
        accumulatedOfflineMs: 0,
        lastCheckpointWallMs: nowWall,
        maxSeenWallMs: Math.max(nowWall, state.maxSeenWallMs || 0),
        lastOsUptimeSec: nowUptime,
        lastTrustedServerUtcMs: state.lastTrustedServerUtcMs || nowWall,
        clockTamperDetected: false,
        recoveryPending: false
      };
      this.writeTimerState(next);
      return this.formatTimerStatus(next);
    }

    if (isOnline && hasUnresolved) {
      // Internet is back, but recovery sync must complete cleanly first
      state.recoveryPending = true;
      state.lastCheckpointWallMs = nowWall;
      state.maxSeenWallMs = Math.max(nowWall, state.maxSeenWallMs || 0);
      state.lastOsUptimeSec = nowUptime;
      this.writeTimerState(state);
      return this.formatTimerStatus(state);
    }

    // Offline active
    if (!state.offlineActive) {
      const estTrustedNow = state.trustedAnchorSource ? this.getEstimatedTrustedNowMs() : Math.max(nowWall, state.lastTrustedServerUtcMs || nowWall);
      const started = {
        ...state,
        offlineActive: true,
        offlineSessionId: `OFF-${estTrustedNow}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        startedTrustedUtc: new Date(estTrustedNow).toISOString(),
        accumulatedOfflineMs: 0,
        lastCheckpointWallMs: nowWall,
        maxSeenWallMs: Math.max(nowWall, state.maxSeenWallMs || nowWall),
        lastOsUptimeSec: nowUptime,
        lastTrustedServerUtcMs: state.lastTrustedServerUtcMs || estTrustedNow,
        clockTamperDetected: false,
        recoveryPending: false
      };
      this.writeTimerState(started);
      this.appendAudit('SYSTEM', 'EMERGENCY_OFFLINE_STARTED', { sessionId: started.offlineSessionId });
      return this.formatTimerStatus(started);
    }

    // Already in active offline session -> advance time monotonically across restarts & Windows reboots
    let deltaMs = 0;

    // 1. Detect backward Windows clock rollback (> 2 min rollback)
    if (nowWall < (state.maxSeenWallMs || 0) - 120000) {
      state.clockTamperDetected = true;
      this.appendAudit('SYSTEM', 'CLOCK_TAMPER_DETECTED', {
        nowWall,
        maxSeenWallMs: state.maxSeenWallMs,
        diffMs: (state.maxSeenWallMs || 0) - nowWall
      });
      // Advance monotonically from OS uptime if same boot
      if (nowUptime > (state.lastOsUptimeSec || 0)) {
        deltaMs = Math.round((nowUptime - state.lastOsUptimeSec) * 1000);
      } else {
        // Reboot + backward clock manipulation -> add strict safety penalty (15m) so tampering never pauses clock
        deltaMs = 15 * 60 * 1000;
      }
    } else {
      const wallForward = Math.max(0, nowWall - (state.lastCheckpointWallMs || nowWall));
      const monoForward =
        nowUptime >= (state.lastOsUptimeSec || 0)
          ? Math.round((nowUptime - state.lastOsUptimeSec) * 1000)
          : 0;
      deltaMs = Math.max(wallForward, monoForward);
    }

    state.accumulatedOfflineMs = Math.min(MAX_OFFLINE_MS, (state.accumulatedOfflineMs || 0) + Math.max(0, deltaMs));
    state.lastCheckpointWallMs = nowWall;
    state.maxSeenWallMs = Math.max(nowWall, state.maxSeenWallMs || 0);
    state.lastOsUptimeSec = nowUptime;
    this.writeTimerState(state);

    return this.formatTimerStatus(state);
  }

  formatTimerStatus(state) {
    const acc = Math.max(0, Number(state?.accumulatedOfflineMs || 0));
    const remainingMs = Math.max(0, MAX_OFFLINE_MS - acc);
    const expired = !!state?.offlineActive && remainingMs <= 0;
    const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
    const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
    const counts = this.getQueueCounts();

    return {
      offlineActive: !!state?.offlineActive,
      offlineSessionId: state?.offlineSessionId || null,
      startedTrustedUtc: state?.startedTrustedUtc || null,
      accumulatedOfflineMs: acc,
      remainingMs,
      remainingFormatted: expired ? '0h 00m (Expired)' : `${hrs}h ${String(mins).padStart(2, '0')}m`,
      maxOfflineHours: 24,
      isExpired: expired,
      warningLevel: expired
        ? 'EXPIRED'
        : remainingMs <= 30 * 60 * 1000
        ? 'CRITICAL'
        : remainingMs <= 2 * 60 * 60 * 1000
        ? 'WARNING'
        : 'OK',
      clockTamperDetected: !!state?.clockTamperDetected,
      recoveryPending: !!state?.recoveryPending || counts.pending > 0 || counts.failed > 0 || counts.conflict > 0,
      queueCounts: counts
    };
  }

  saveSubscriptionEntitlement(tenantCode, payload) {
    if (!this.db || !tenantCode || !payload) return { ok: false };
    const { packed, hmac } = this.encryptJson(payload);
    this.db
      .prepare('INSERT OR REPLACE INTO subscription_entitlement_cache (tenant_code, ent_enc, ent_hmac, updated_at) VALUES (?, ?, ?, ?)')
      .run(tenantCode, packed, hmac, new Date().toISOString());
    return { ok: true, tenantCode };
  }

  getSubscriptionEntitlement(tenantCode) {
    if (!this.db || !tenantCode) return null;
    try {
      const row = this.db
        .prepare('SELECT ent_enc, ent_hmac FROM subscription_entitlement_cache WHERE tenant_code = ?')
        .get(tenantCode);
      if (row) return this.decryptJson(row.ent_enc, row.ent_hmac);
    } catch {
      return { licenseStatus: 'EXPIRED', status: 'EXPIRED', tamperDetected: true };
    }
    return null;
  }

  setTrustedNetworkAnchor(epochMs, source = 'CLOUD_SYNC') {
    if (!this.db || !Number.isFinite(epochMs) || epochMs < 1577836800000) return;
    const state = this.readTimerStateRaw() || {};
    state.lastTrustedServerUtcMs = Math.round(epochMs);
    state.trustedAnchorUtcMs = Math.round(epochMs);
    state.trustedAnchorUptimeSec = os.uptime();
    state.trustedAnchorSource = source;
    this.writeTimerState(state);
  }

  getEstimatedTrustedNowMs() {
    const state = this.readTimerStateRaw() || {};
    const anchorMs = Number(state.trustedAnchorUtcMs || state.lastTrustedServerUtcMs || 0);
    const anchorUptime = Number(state.trustedAnchorUptimeSec || state.lastOsUptimeSec || 0);
    const nowUptime = os.uptime();
    if (anchorMs > 1577836800000 && state.trustedAnchorSource && nowUptime >= anchorUptime) {
      return Math.round(anchorMs + (nowUptime - anchorUptime) * 1000);
    }
    return Date.now();
  }

  evaluateSubscriptionValidity(tenantCode) {
    const timerState = this.readTimerStateRaw();
    const estimatedMs = this.getEstimatedTrustedNowMs();
    const nowTrustedMs = timerState?.trustedAnchorSource
      ? estimatedMs
      : Math.max(
          Date.now(),
          Number(timerState?.maxSeenWallMs || 0),
          Number(timerState?.lastTrustedServerUtcMs || 0)
        );

    let ent = this.getSubscriptionEntitlement(tenantCode);
    if (!ent) {
      try {
        const snapRow = this.db.prepare('SELECT cache_enc, cache_hmac FROM emergency_catalog_cache WHERE tenant_code = ?').get(tenantCode);
        const snap = snapRow ? this.decryptJson(snapRow.cache_enc, snapRow.cache_hmac) : null;
        if (snap?.subscription) ent = snap.subscription;
      } catch {
        ent = { licenseStatus: 'EXPIRED', status: 'EXPIRED' };
      }
    }

    if (!ent) {
      return { valid: true, status: 'UNKNOWN', isReadOnlyMode: false };
    }

    const rawStatus = String(ent.licenseStatus || ent.status || ent.license?.status || ent.entitlement?.status || 'ACTIVE').toUpperCase();
    const validUntilIso = ent.validUntil || ent.expiryDate || ent.license?.expiryDate || ent.entitlement?.validUntil || null;
    const validUntilMs = validUntilIso ? new Date(validUntilIso).getTime() : null;
    const isDateExpired = Boolean(validUntilMs && Number.isFinite(validUntilMs) && nowTrustedMs > validUntilMs);

    if (rawStatus === 'SUSPENDED' || rawStatus === 'REVOKED' || rawStatus === 'TERMINATED' || rawStatus === 'UNLICENSED' || rawStatus === 'EXPIRED' || isDateExpired) {
      const effectiveStatus = rawStatus === 'SUSPENDED' || rawStatus === 'REVOKED' || rawStatus === 'UNLICENSED' ? rawStatus : 'EXPIRED';
      return {
        valid: false,
        status: effectiveStatus,
        isReadOnlyMode: true,
        validUntil: validUntilIso,
        entitlement: ent
      };
    }

    return {
      valid: true,
      status: 'ACTIVE',
      isReadOnlyMode: false,
      validUntil: validUntilIso,
      daysRemaining: validUntilMs ? Math.max(0, Math.ceil((validUntilMs - nowTrustedMs) / 86400000)) : 365,
      entitlement: ent
    };
  }

  saveCatalogSnapshot(tenantCode, snapshotData, trustedServerTimeUtc) {
    if (!this.db || !tenantCode) return { ok: false };
    const snap = {
      ...snapshotData,
      tenantCode,
      cachedAtUtc: trustedServerTimeUtc || new Date().toISOString()
    };
    const versionHash = crypto.createHash('sha256').update(JSON.stringify(snap.medicines || [])).digest('hex').slice(0, 16);
    snap.versionHash = versionHash;

    const { packed, hmac } = this.encryptJson(snap);
    this.db
      .prepare('INSERT OR REPLACE INTO emergency_catalog_cache (tenant_code, cache_enc, cache_hmac, snapshot_time_utc, version_hash) VALUES (?, ?, ?, ?, ?)')
      .run(tenantCode, packed, hmac, snap.cachedAtUtc, versionHash);

    if (snap.subscription) {
      this.saveSubscriptionEntitlement(tenantCode, snap.subscription);
    }

    return { ok: true, tenantCode, versionHash, medicineCount: (snap.medicines || []).length };
  }

  getCatalogSnapshot(tenantCode, search = '') {
    if (!this.db || !tenantCode) return { medicines: [], staleWarning: true, snapshotTimeUtc: null };
    const row = this.db
      .prepare('SELECT cache_enc, cache_hmac, snapshot_time_utc, version_hash FROM emergency_catalog_cache WHERE tenant_code = ?')
      .get(tenantCode);
    if (!row) return { medicines: [], staleWarning: true, snapshotTimeUtc: null };

    const snap = this.decryptJson(row.cache_enc, row.cache_hmac);
    const q = String(search || '').trim().toLowerCase();
    let meds = Array.isArray(snap.medicines) ? snap.medicines : [];
    if (q) {
      meds = meds
        .filter(
          (m) =>
            (m.name && m.name.toLowerCase().includes(q)) ||
            (m.genericName && m.genericName.toLowerCase().includes(q)) ||
            (m.brand && m.brand.toLowerCase().includes(q)) ||
            (m.salt && m.salt.toLowerCase().includes(q)) ||
            (m.barcode && String(m.barcode).toLowerCase().includes(q)) ||
            (m.rackNumber && m.rackNumber.toLowerCase().includes(q))
        )
        .slice(0, 80);
    } else if (meds.length > 80) {
      const fastKeywords = ['dolo', 'augmentin', 'pan-d', 'azithral', 'shelcal', 'telma', 'combiflam', 'calpol'];
      const fast = meds.filter((m) => fastKeywords.some((fk) => String(m.name || '').toLowerCase().includes(fk))).slice(0, 30);
      const fastIds = new Set(fast.map((m) => m.id));
      const rest = meds.filter((m) => !fastIds.has(m.id)).slice(0, 80 - fast.length);
      meds = [...fast, ...rest];
    }

    return {
      tenantCode,
      medicines: meds,
      storeProfile: snap.storeProfile || null,
      taxConfig: snap.taxConfig || null,
      subscription: snap.subscription || null,
      snapshotTimeUtc: row.snapshot_time_utc,
      versionHash: row.version_hash,
      staleWarning: true
    };
  }

  commitOfflineBill(tenantCode, billPayload) {
    if (!this.db) throw new Error('Emergency local encrypted data vault is not initialized.');
    const timer = this.tickTimer({ isOnline: false });

    if (timer.isExpired) {
      this.appendAudit(tenantCode, 'OFFLINE_BILL_BLOCKED_24H', { invoiceNumber: billPayload?.invoiceNumber });
      throw new Error('OFFLINE_24H_EXPIRED: 24-hour continuous Emergency Offline POS limit reached. Connect to internet to sync pending bills and continue.');
    }

    // Validate cached subscription entitlement strictly (no post-expiry free grace)
    const subCheck = this.evaluateSubscriptionValidity(tenantCode);
    if (!subCheck.valid) {
      this.appendAudit(tenantCode, 'OFFLINE_BILL_BLOCKED_SUBSCRIPTION', {
        status: subCheck.status,
        validUntil: subCheck.validUntil || null
      });
      throw new Error('SUBSCRIPTION_EXPIRED_READ_ONLY: Store subscription has expired or been suspended. Existing data is preserved read-only until renewed.');
    }

    const snapRow = this.db.prepare('SELECT cache_enc, cache_hmac FROM emergency_catalog_cache WHERE tenant_code = ?').get(tenantCode);
    let snap = snapRow ? this.decryptJson(snapRow.cache_enc, snapRow.cache_hmac) : null;

    const trustedNowMs = this.getEstimatedTrustedNowMs();
    const trustedDateObj = new Date(trustedNowMs);
    const txId = `ETX-${trustedNowMs}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const idempotencyKey = billPayload.idempotencyKey || `OFFLINE-${tenantCode}-${trustedNowMs}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const invoiceNumber = billPayload.invoiceNumber || `OFF/${trustedDateObj.getFullYear().toString().slice(-2)}/${String(trustedNowMs).slice(-5)}`;
    const committedIso = trustedDateObj.toISOString();

    const recordPayload = {
      ...billPayload,
      id: txId,
      txId,
      date: billPayload.date || committedIso,
      idempotencyKey,
      invoiceNumber,
      customerName: billPayload.customerName || billPayload.buyerName || 'Walk-in Customer',
      customerPhone: billPayload.customerPhone || billPayload.buyerPhone || null,
      paymentMethod: billPayload.paymentMethod || billPayload.paymentMode || 'Cash',
      tenantCode,
      stockVersionHash: snap?.versionHash || null,
      offlineCommittedAt: committedIso
    };

    // Update cached batch snapshot locally so subsequent emergency bills reflect local deductions cleanly
    if (snap && Array.isArray(snap.medicines) && Array.isArray(billPayload.items)) {
      for (const item of billPayload.items) {
        const med = snap.medicines.find((m) => m.id === item.medicineId || m.name === item.name);
        if (med && Array.isArray(med.batches)) {
          const b = med.batches.find((x) => x.id === item.batchId || x.batchNumber === item.batchNumber);
          if (b) {
            const qtyUsed = Number(item.qty || item.quantity || 1);
            b.quantity = Math.max(0, Number(b.quantity || 0) - qtyUsed);
            med.currentStock = med.batches.reduce((s, bx) => s + Number(bx.quantity || 0), 0);
          }
        }
      }
      const { packed: cEnc, hmac: cHmac } = this.encryptJson(snap);
      this.db
        .prepare('UPDATE emergency_catalog_cache SET cache_enc = ?, cache_hmac = ? WHERE tenant_code = ?')
        .run(cEnc, cHmac, tenantCode);
    }

    const { packed, hmac } = this.encryptJson(recordPayload);
    this.db
      .prepare(
        `INSERT INTO emergency_offline_bills (tx_id, idempotency_key, tenant_code, invoice_number, payload_enc, payload_hmac, status, created_trusted_utc)
         VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)`
      )
      .run(txId, idempotencyKey, tenantCode, invoiceNumber, packed, hmac, recordPayload.offlineCommittedAt);

    this.appendAudit(tenantCode, 'OFFLINE_BILL_COMMITTED', { txId, invoiceNumber, grandTotal: recordPayload.grandTotal });

    return {
      success: true,
      txId,
      idempotencyKey,
      invoiceNumber,
      invoice: recordPayload,
      timerStatus: this.tickTimer({ isOnline: false })
    };
  }

  getQueueCounts() {
    if (!this.db) return { pending: 0, synced: 0, conflict: 0, failed: 0 };
    const rows = this.db.prepare('SELECT status, COUNT(*) as c FROM emergency_offline_bills GROUP BY status').all();
    const out = { pending: 0, synced: 0, conflict: 0, failed: 0 };
    for (const r of rows) {
      if (r.status === 'PENDING') out.pending = r.c;
      else if (r.status === 'SYNCED') out.synced = r.c;
      else if (r.status === 'CONFLICT') out.conflict = r.c;
      else if (r.status === 'FAILED') out.failed = r.c;
    }
    return out;
  }

  getBills(tenantCode = null, includeSynced = false) {
    if (!this.db) return [];
    const sql = tenantCode
      ? `SELECT * FROM emergency_offline_bills WHERE tenant_code = ? ${includeSynced ? '' : "AND status != 'SYNCED'"} ORDER BY id DESC`
      : `SELECT * FROM emergency_offline_bills ${includeSynced ? '' : "WHERE status != 'SYNCED'"} ORDER BY id DESC`;
    const rows = tenantCode ? this.db.prepare(sql).all(tenantCode) : this.db.prepare(sql).all();
    return rows.map((r) => {
      let payload = null;
      let tamperError = null;
      try {
        payload = this.decryptJson(r.payload_enc, r.payload_hmac);
      } catch (e) {
        tamperError = e?.message;
      }
      return {
        txId: r.tx_id,
        idempotencyKey: r.idempotency_key,
        tenantCode: r.tenant_code,
        invoiceNumber: r.invoice_number,
        status: tamperError ? 'TAMPERED' : r.status,
        retryCount: r.retry_count,
        lastError: tamperError || r.last_error,
        createdTrustedUtc: r.created_trusted_utc,
        syncedAt: r.synced_at,
        payload
      };
    });
  }

  markSyncOutcomes(outcomes = []) {
    if (!this.db) return;
    const nowIso = new Date().toISOString();
    for (const item of outcomes) {
      const st = String(item.status || '').toUpperCase();
      if (st === 'SYNCED' || st === 'DUPLICATE_SKIPPED') {
        this.db
          .prepare("UPDATE emergency_offline_bills SET status = 'SYNCED', synced_at = ?, last_error = ? WHERE idempotency_key = ?")
          .run(nowIso, item.message || null, item.idempotencyKey);
      } else if (st === 'CONFLICT') {
        this.db
          .prepare("UPDATE emergency_offline_bills SET status = 'CONFLICT', retry_count = retry_count + 1, last_error = ? WHERE idempotency_key = ?")
          .run(item.message || 'Stock or Invoice Conflict', item.idempotencyKey);
      } else {
        this.db
          .prepare("UPDATE emergency_offline_bills SET status = 'FAILED', retry_count = retry_count + 1, last_error = ? WHERE idempotency_key = ?")
          .run(item.message || 'Cloud sync rejected record', item.idempotencyKey);
      }
    }
    this.appendAudit('SYSTEM', 'EMERGENCY_SYNC_BATCH_COMPLETED', { processed: outcomes.length });
  }

  resolveBillLocal(idempotencyKey, action) {
    if (!this.db) return { ok: false };
    if (action === 'DISCARD_CLOUD_WINS') {
      this.db
        .prepare("UPDATE emergency_offline_bills SET status = 'SYNCED', synced_at = ?, last_error = 'Resolved by Admin: Retained Cloud Record' WHERE idempotency_key = ?")
        .run(new Date().toISOString(), idempotencyKey);
    } else {
      this.db
        .prepare("UPDATE emergency_offline_bills SET status = 'PENDING', retry_count = retry_count + 1 WHERE idempotency_key = ?")
        .run(idempotencyKey);
    }
    return { ok: true };
  }

  getAuditLogs(limit = 50) {
    if (!this.db) return [];
    const rows = this.db.prepare('SELECT * FROM emergency_audit_log ORDER BY id DESC LIMIT ?').all(limit);
    return rows.map((r) => {
      let detail = {};
      try { detail = this.decryptJson(r.detail_enc, null); } catch {}
      return { id: r.id, tenantCode: r.tenant_code, eventType: r.event_type, detail, createdUtc: r.created_utc };
    });
  }

  verifyVaultIntegrity() {
    if (!this.db) {
      return { integrityStatus: 'NOT_INITIALIZED', tableCount: 0, checkedAt: new Date().toISOString() };
    }
    try {
      const row = this.db.prepare('PRAGMA integrity_check;').get();
      const tRow = this.db.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table';").get();
      const tableCount = Number(tRow?.c || 0);
      const ok = String(row?.integrity_check || '').toLowerCase() === 'ok' && tableCount >= 1;
      return {
        integrityStatus: ok ? 'OK' : 'CORRUPT',
        tableCount,
        raw: String(row?.integrity_check || ''),
        checkedAt: new Date().toISOString()
      };
    } catch (err) {
      return {
        integrityStatus: 'CORRUPT',
        tableCount: 0,
        error: err?.message || 'SQLite integrity check failed',
        checkedAt: new Date().toISOString()
      };
    }
  }

  exportUnsyncedRawRows() {
    if (!this.db) return [];
    return this.db
      .prepare("SELECT tx_id, idempotency_key, tenant_code, invoice_number, payload_enc, payload_hmac, status, retry_count, last_error, created_trusted_utc, synced_at FROM emergency_offline_bills WHERE status != 'SYNCED'")
      .all();
  }

  restorePreservedRawRows(rows = []) {
    if (!this.db || !Array.isArray(rows) || rows.length === 0) return 0;
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO emergency_offline_bills
      (tx_id, idempotency_key, tenant_code, invoice_number, payload_enc, payload_hmac, status, retry_count, last_error, created_trusted_utc, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    let inserted = 0;
    for (const r of rows) {
      const info = stmt.run(
        r.tx_id,
        r.idempotency_key,
        r.tenant_code,
        r.invoice_number,
        r.payload_enc,
        r.payload_hmac,
        r.status,
        r.retry_count || 0,
        r.last_error || null,
        r.created_trusted_utc,
        r.synced_at || null
      );
      if (info && Number(info.changes) > 0) inserted++;
    }
    return inserted;
  }

  saveDesktopSecurityState(tenantCode, stateObj) {
    if (!this.db || !tenantCode) return { ok: false };
    const code = String(tenantCode).trim() || 'DEFAULT';
    const next = {
      ...(stateObj || {}),
      tenantCode: code,
      hardwareFingerprint: getHardwareFingerprint(),
      sealedAtUtc: new Date().toISOString()
    };
    const { packed, hmac } = this.encryptJson(next);
    this.db
      .prepare(`
        INSERT INTO desktop_security_state (tenant_code, sec_enc, sec_hmac, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(tenant_code) DO UPDATE SET
          sec_enc = excluded.sec_enc,
          sec_hmac = excluded.sec_hmac,
          updated_at = excluded.updated_at
      `)
      .run(code, packed, hmac, new Date().toISOString());
    return { ok: true, state: next };
  }

  getDesktopSecurityState(tenantCode) {
    if (!this.db) return null;
    const code = String(tenantCode || '').trim() || 'DEFAULT';
    const row = this.db
      .prepare('SELECT sec_enc, sec_hmac FROM desktop_security_state WHERE tenant_code = ?')
      .get(code);
    if (!row) return null;
    try {
      const dec = this.decryptJson(row.sec_enc, row.sec_hmac);
      if (dec && dec.hardwareFingerprint && dec.hardwareFingerprint !== getHardwareFingerprint()) {
        return {
          action: 'DEVICE_REVOKED',
          reason: 'This computer is not authorized for this store session. Contact PHARMA SEVEN Super Admin.',
          deviceFingerprint: getHardwareFingerprint(),
          deviceName: os.hostname() || 'Windows PC'
        };
      }
      return dec;
    } catch {
      return {
        action: 'DEVICE_REVOKED',
        reason: 'Terminal authorization check required. Please re-verify with PHARMA SEVEN Super Admin.',
        deviceFingerprint: getHardwareFingerprint(),
        deviceName: os.hostname() || 'Windows PC',
        needsCloudReverify: true
      };
    }
  }

  close() {
    if (this.db) {
      try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);'); } catch {}
      try { this.db.close(); } catch {}
      this.db = null;
    }
  }
}

module.exports = { EmergencyOfflineVault, MAX_OFFLINE_MS };
