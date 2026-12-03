-- ============================================================================
-- PHARMA SEVEN - LOCAL OFFLINE PERSISTENCE SCHEMA (SQLITE)
-- Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
-- Zero-Internet Local POS Continuity, Cryptographic Entitlements & Sync Queue
-- ============================================================================

-- 1. LOCAL OFFLINE ENTITLEMENT CERTIFICATE CACHE
CREATE TABLE IF NOT EXISTS local_offline_entitlement (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    license_id TEXT NOT NULL,
    license_key TEXT NOT NULL,
    business_type TEXT NOT NULL, -- RETAIL_PHARMACY, WHOLESALE_DISTRIBUTOR, etc.
    tenant_id TEXT NOT NULL,
    tenant_name TEXT NOT NULL,
    outlet_id TEXT NOT NULL,
    outlet_name TEXT NOT NULL,
    plan_code TEXT NOT NULL,
    signed_token TEXT NOT NULL, -- Base64url signed JWT/HMAC token
    signature TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    valid_until TEXT NOT NULL,
    grace_until TEXT NOT NULL,
    grace_days INTEGER DEFAULT 7,
    max_devices INTEGER DEFAULT 2,
    max_branches INTEGER DEFAULT 1,
    allowed_features TEXT NOT NULL, -- JSON string of licensed features
    cached_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. LOCAL OFFLINE MEDICINE & BATCH CATALOG
CREATE TABLE IF NOT EXISTS local_medicines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    generic_name TEXT,
    brand TEXT,
    category TEXT,
    hsn_code TEXT,
    gst_rate REAL DEFAULT 12.0,
    mrp REAL NOT NULL,
    selling_price REAL NOT NULL,
    barcode TEXT,
    rack_number TEXT,
    prescription_category TEXT DEFAULT 'OTC',
    is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS local_batches (
    id TEXT PRIMARY KEY,
    medicine_id TEXT NOT NULL,
    batch_number TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    available_quantity INTEGER NOT NULL DEFAULT 0,
    mrp REAL NOT NULL,
    rate REAL NOT NULL,
    is_quarantined INTEGER DEFAULT 0,
    FOREIGN KEY(medicine_id) REFERENCES local_medicines(id)
);

-- 3. LOCAL OFFLINE TRANSACTIONS (POS INVOICES & B2B ORDERS)
CREATE TABLE IF NOT EXISTS local_invoices (
    id TEXT PRIMARY KEY,
    invoice_number TEXT NOT NULL UNIQUE,
    idempotency_key TEXT NOT NULL UNIQUE,
    tenant_id TEXT NOT NULL,
    business_type TEXT NOT NULL,
    date TEXT NOT NULL,
    customer_name TEXT,
    customer_phone TEXT,
    doctor_name TEXT,
    doctor_reg_no TEXT,
    sub_total REAL NOT NULL,
    discount_total REAL NOT NULL,
    taxable_amount REAL NOT NULL,
    cgst REAL NOT NULL,
    sgst REAL NOT NULL,
    round_off REAL DEFAULT 0.0,
    grand_total REAL NOT NULL,
    payment_method TEXT NOT NULL, -- Cash, UPI, Card, Credit
    payment_status TEXT DEFAULT 'Paid',
    items_json TEXT NOT NULL, -- JSON array of line items
    cashier_name TEXT,
    sync_status TEXT DEFAULT 'PENDING', -- PENDING, SYNCED, FAILED
    sync_retries INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. LOCAL CLOUD SYNC QUEUE (STORE-AND-FORWARD ENGINE)
CREATE TABLE IF NOT EXISTS local_sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_type TEXT NOT NULL, -- INVOICE, BATCH_MOVEMENT, CUSTOMER_UPDATE, COMPLIANCE_LOG
    entity_id TEXT NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    payload_json TEXT NOT NULL,
    status TEXT DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, ACKNOWLEDGED, FAILED
    retry_count INTEGER DEFAULT 0,
    last_error TEXT,
    queued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at DATETIME
);

-- 5. LOCAL HARDWARE TERMINAL IDENTITY
CREATE TABLE IF NOT EXISTS local_terminal_identity (
    device_fingerprint TEXT PRIMARY KEY,
    device_name TEXT NOT NULL,
    operating_system TEXT,
    registered_at TEXT,
    terminal_session_token TEXT,
    last_heartbeat DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_local_invoices_sync ON local_invoices(sync_status);
CREATE INDEX IF NOT EXISTS idx_local_sync_status ON local_sync_queue(status);
