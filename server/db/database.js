// PHARMA SEVEN - Dual Engine Database Manager (PostgreSQL + SQLite)
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

// Load .env
dotenv.config({ path: path.join(ROOT_DIR, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { Pool, Client } = pg;

export class DatabaseManager {
  constructor() {
    this.engine = process.env.DB_TYPE || 'auto'; // 'postgres', 'sqlite', or 'auto'
    this.activeEngine = 'none';
    this.pgPool = null;
    this.sqliteDb = null;
    this.isInitialized = false;
    this.sqlitePath = path.resolve(__dirname, '..', 'data', 'pharmaseven.sqlite');
    this.pgConfig = {
      connectionString: process.env.DATABASE_URL || 'postgresql://postgres:1234@localhost:5432/pharmaseven',
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false
    };
  }

  async initialize(seedData = {}) {
    if (this.isInitialized) return;

    // Ensure data directory exists
    const dataDir = path.dirname(this.sqlitePath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // 1. Try PostgreSQL if requested or auto
    if (this.engine === 'postgres' || this.engine === 'auto') {
      const pgSuccess = await this.tryConnectPostgres(seedData);
      if (pgSuccess) {
        this.activeEngine = 'PostgreSQL';
        this.isInitialized = true;
        console.log('[DATABASE] Successfully connected to PostgreSQL enterprise database (pharmaseven).');
      } else if (this.engine === 'postgres') {
        console.warn('[DATABASE] PostgreSQL requested but failed. Falling back to native SQLite...');
      }
    }

    // 2. If PostgreSQL not active, initialize SQLite
    if (!this.isInitialized) {
      this.initSqlite(seedData);
      this.activeEngine = 'SQLite';
      this.isInitialized = true;
      console.log(`[DATABASE] Successfully connected to native SQLite database at: ${this.sqlitePath}`);
    }

    // Also keep SQLite synced as offline local fallback even if PostgreSQL is primary
    if (this.activeEngine === 'PostgreSQL' && !this.sqliteDb) {
      try {
        this.initSqlite(seedData);
        console.log('[DATABASE] SQLite local shadow database initialized for zero-downtime offline failover.');
      } catch (err) {
        // non-blocking
      }
    }
  }

  async tryConnectPostgres(seedData) {
    try {
      // 1. Connect to default postgres to ensure 'pharmaseven' database exists
      const adminClient = new Client({
        connectionString: this.pgConfig.connectionString.replace(/\/pharmaseven(\?.*)?$/, '/postgres$1')
      });
      await adminClient.connect();
      const checkDb = await adminClient.query("SELECT 1 FROM pg_database WHERE datname = 'pharmaseven'");
      if (checkDb.rows.length === 0) {
        await adminClient.query('CREATE DATABASE pharmaseven');
        console.log("[DATABASE] Created new PostgreSQL database 'pharmaseven'.");
      }
      await adminClient.end();

      // 2. Connect pool to 'pharmaseven'
      this.pgPool = new Pool(this.pgConfig);
      const testClient = await this.pgPool.connect();
      await testClient.query('SELECT 1');
      testClient.release();

      // 3. Create tables in PostgreSQL
      await this.createPostgresTables();

      // 4. Seed if empty
      await this.seedPostgresIfEmpty(seedData);

      return true;
    } catch (err) {
      console.warn(`[DATABASE] PostgreSQL connection attempt failed: ${err.message}`);
      return false;
    }
  }

  async createPostgresTables() {
    const ddl = `
      CREATE TABLE IF NOT EXISTS store_branches (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        code VARCHAR(30),
        address TEXT,
        phone VARCHAR(30),
        is_main BOOLEAN DEFAULT FALSE,
        gst_number VARCHAR(30),
        dl_number VARCHAR(100)
      );

      CREATE TABLE IF NOT EXISTS store_medicines (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        name VARCHAR(200) NOT NULL,
        generic_name VARCHAR(250),
        brand VARCHAR(150),
        manufacturer VARCHAR(200),
        composition TEXT,
        category VARCHAR(100),
        salt VARCHAR(150),
        hsn_code VARCHAR(30),
        gst_rate NUMERIC(5,2) DEFAULT 12.0,
        mrp NUMERIC(10,2) NOT NULL,
        purchase_price NUMERIC(10,2) NOT NULL,
        selling_price NUMERIC(10,2) NOT NULL,
        barcode VARCHAR(100),
        rack_number VARCHAR(50),
        prescription_category VARCHAR(50) DEFAULT 'OTC',
        status VARCHAR(30) DEFAULT 'Active',
        min_stock_level INT DEFAULT 20,
        unit VARCHAR(50) DEFAULT 'Strip of 10'
      );

      CREATE TABLE IF NOT EXISTS store_batches (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        medicine_id VARCHAR(50) NOT NULL,
        batch_number VARCHAR(100) NOT NULL,
        mfg_date DATE,
        expiry_date DATE NOT NULL,
        quantity INT NOT NULL DEFAULT 0,
        purchase_price NUMERIC(10,2) NOT NULL,
        mrp NUMERIC(10,2) NOT NULL,
        branch_id VARCHAR(50) DEFAULT 'BR-001',
        status VARCHAR(50) DEFAULT 'Safe'
      );

      CREATE TABLE IF NOT EXISTS store_invoices (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        invoice_number VARCHAR(100) UNIQUE NOT NULL,
        date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        branch_id VARCHAR(50),
        branch_name VARCHAR(150),
        customer_id VARCHAR(50),
        customer_name VARCHAR(150),
        customer_phone VARCHAR(30),
        doctor_name VARCHAR(150),
        doctor_reg_no VARCHAR(50),
        sub_total NUMERIC(12,2) NOT NULL,
        discount_total NUMERIC(12,2) DEFAULT 0.0,
        taxable_amount NUMERIC(12,2) NOT NULL,
        cgst NUMERIC(12,2) NOT NULL,
        sgst NUMERIC(12,2) NOT NULL,
        round_off NUMERIC(6,2) DEFAULT 0.0,
        grand_total NUMERIC(12,2) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        tendered_cash NUMERIC(12,2),
        change_returned NUMERIC(12,2),
        payment_status VARCHAR(50) DEFAULT 'Paid',
        cashier_name VARCHAR(150),
        pharmacist_name VARCHAR(150),
        prescription_required BOOLEAN DEFAULT FALSE,
        items_json JSONB
      );

      CREATE TABLE IF NOT EXISTS store_customers (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        name VARCHAR(150) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        email VARCHAR(150),
        address TEXT,
        outstanding_balance NUMERIC(12,2) DEFAULT 0.0,
        credit_limit NUMERIC(12,2) DEFAULT 5000.0,
        allergies TEXT,
        gstin VARCHAR(30)
      );

      CREATE TABLE IF NOT EXISTS store_suppliers (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        name VARCHAR(150) NOT NULL,
        contact_person VARCHAR(150),
        phone VARCHAR(30),
        email VARCHAR(150),
        address TEXT,
        gstin VARCHAR(30),
        drug_licence VARCHAR(100),
        outstanding_payables NUMERIC(12,2) DEFAULT 0.0,
        payment_terms VARCHAR(100) DEFAULT '30 Days Net'
      );

      CREATE TABLE IF NOT EXISTS store_purchases (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        grn_number VARCHAR(100) NOT NULL,
        invoice_number VARCHAR(100) NOT NULL,
        invoice_date DATE,
        supplier_id VARCHAR(50),
        supplier_name VARCHAR(150),
        supplier_gstin VARCHAR(30),
        total_amount NUMERIC(12,2) NOT NULL,
        taxable_amount NUMERIC(12,2) NOT NULL,
        gst_amount NUMERIC(12,2) NOT NULL,
        payment_status VARCHAR(50) DEFAULT 'Pending',
        item_count INT DEFAULT 1,
        received_by VARCHAR(150),
        items_json JSONB
      );

      CREATE TABLE IF NOT EXISTS store_expenses (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        date DATE DEFAULT CURRENT_DATE,
        category VARCHAR(150) NOT NULL,
        amount NUMERIC(12,2) NOT NULL,
        payment_mode VARCHAR(50) DEFAULT 'Cash',
        notes TEXT,
        approved_by VARCHAR(150)
      );

      CREATE TABLE IF NOT EXISTS store_schedule_h (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL DEFAULT 'TNT-RETAIL-001',
        invoice_number VARCHAR(100),
        date DATE,
        patient_name VARCHAR(150),
        patient_address TEXT,
        patient_phone VARCHAR(30),
        doctor_name VARCHAR(150),
        doctor_reg_no VARCHAR(50),
        doctor_address TEXT,
        medicine_name VARCHAR(200),
        batch_number VARCHAR(100),
        quantity_dispensed INT,
        pharmacist_name VARCHAR(150),
        prescription_category VARCHAR(50)
      );
    `;
    await this.pgPool.query(ddl);
  }

  async seedPostgresIfEmpty(seedData) {
    const res = await this.pgPool.query('SELECT COUNT(*) as count FROM store_medicines');
    if (parseInt(res.rows[0].count) === 0 && seedData.medicines && seedData.medicines.length > 0) {
      console.log(`[DATABASE] Seeding PostgreSQL with ${seedData.medicines.length} initial medicines...`);
      for (const m of seedData.medicines) {
        await this.pgPool.query(`
          INSERT INTO store_medicines (
            id, tenant_id, name, generic_name, brand, manufacturer, composition,
            category, salt, hsn_code, gst_rate, mrp, purchase_price, selling_price,
            barcode, rack_number, prescription_category, status, min_stock_level, unit
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
          ON CONFLICT (id) DO NOTHING
        `, [
          m.id, m.tenantId || 'TNT-RETAIL-001', m.name, m.genericName, m.brand, m.manufacturer, m.composition,
          m.category, m.salt, m.hsnCode, m.gstRate, m.mrp, m.purchasePrice, m.sellingPrice,
          m.barcode, m.rackNumber, m.prescriptionCategory, m.status || 'Active', m.minStockLevel || 20, m.unit || 'Strip of 10'
        ]);
      }

      if (seedData.batches) {
        for (const b of seedData.batches) {
          await this.pgPool.query(`
            INSERT INTO store_batches (id, tenant_id, medicine_id, batch_number, mfg_date, expiry_date, quantity, purchase_price, mrp, branch_id, status)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
            ON CONFLICT (id) DO NOTHING
          `, [b.id, b.tenantId || 'TNT-RETAIL-001', b.medicineId, b.batchNumber, b.mfgDate || '2024-01-01', b.expiryDate, b.quantity, b.purchasePrice, b.mrp, b.branchId || 'BR-001', b.status || 'Safe']);
        }
      }

      if (seedData.customers) {
        for (const c of seedData.customers) {
          await this.pgPool.query(`
            INSERT INTO store_customers (id, tenant_id, name, phone, email, address, outstanding_balance, credit_limit, allergies, gstin)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            ON CONFLICT (id) DO NOTHING
          `, [c.id, c.tenantId || 'TNT-RETAIL-001', c.name, c.phone, c.email, c.address, c.outstandingBalance || 0, c.creditLimit || 5000, c.allergies || '', c.gstin || '']);
        }
      }

      if (seedData.suppliers) {
        for (const s of seedData.suppliers) {
          await this.pgPool.query(`
            INSERT INTO store_suppliers (id, tenant_id, name, contact_person, phone, email, address, gstin, drug_licence, outstanding_payables, payment_terms)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
            ON CONFLICT (id) DO NOTHING
          `, [s.id, s.tenantId || 'TNT-RETAIL-001', s.name, s.contactPerson, s.phone, s.email, s.address, s.gstin, s.drugLicence, s.outstandingPayables || 0, s.paymentTerms || '30 Days Net']);
        }
      }
    }
  }

  initSqlite(seedData) {
    this.sqliteDb = new DatabaseSync(this.sqlitePath);
    this.sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS store_branches (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        address TEXT,
        phone TEXT,
        is_main INTEGER DEFAULT 0,
        gst_number TEXT,
        dl_number TEXT
      );

      CREATE TABLE IF NOT EXISTS store_medicines (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        name TEXT NOT NULL,
        generic_name TEXT,
        brand TEXT,
        manufacturer TEXT,
        composition TEXT,
        category TEXT,
        salt TEXT,
        hsn_code TEXT,
        gst_rate REAL DEFAULT 12.0,
        mrp REAL NOT NULL,
        purchase_price REAL NOT NULL,
        selling_price REAL NOT NULL,
        barcode TEXT,
        rack_number TEXT,
        prescription_category TEXT DEFAULT 'OTC',
        status TEXT DEFAULT 'Active',
        min_stock_level INTEGER DEFAULT 20,
        unit TEXT DEFAULT 'Strip of 10'
      );

      CREATE TABLE IF NOT EXISTS store_batches (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        medicine_id TEXT NOT NULL,
        batch_number TEXT NOT NULL,
        mfg_date TEXT,
        expiry_date TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        purchase_price REAL NOT NULL,
        mrp REAL NOT NULL,
        branch_id TEXT DEFAULT 'BR-001',
        status TEXT DEFAULT 'Safe'
      );

      CREATE TABLE IF NOT EXISTS store_invoices (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        invoice_number TEXT UNIQUE NOT NULL,
        date TEXT,
        branch_id TEXT,
        branch_name TEXT,
        customer_id TEXT,
        customer_name TEXT,
        customer_phone TEXT,
        doctor_name TEXT,
        doctor_reg_no TEXT,
        sub_total REAL NOT NULL,
        discount_total REAL DEFAULT 0.0,
        taxable_amount REAL NOT NULL,
        cgst REAL NOT NULL,
        sgst REAL NOT NULL,
        round_off REAL DEFAULT 0.0,
        grand_total REAL NOT NULL,
        payment_method TEXT NOT NULL,
        tendered_cash REAL,
        change_returned REAL,
        payment_status TEXT DEFAULT 'Paid',
        cashier_name TEXT,
        pharmacist_name TEXT,
        prescription_required INTEGER DEFAULT 0,
        items_json TEXT
      );

      CREATE TABLE IF NOT EXISTS store_customers (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT,
        address TEXT,
        outstanding_balance REAL DEFAULT 0.0,
        credit_limit REAL DEFAULT 5000.0,
        allergies TEXT,
        gstin TEXT
      );

      CREATE TABLE IF NOT EXISTS store_suppliers (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        name TEXT NOT NULL,
        contact_person TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        gstin TEXT,
        drug_licence TEXT,
        outstanding_payables REAL DEFAULT 0.0,
        payment_terms TEXT DEFAULT '30 Days Net'
      );

      CREATE TABLE IF NOT EXISTS store_purchases (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        grn_number TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        invoice_date TEXT,
        supplier_id TEXT,
        supplier_name TEXT,
        supplier_gstin TEXT,
        total_amount REAL NOT NULL,
        taxable_amount REAL NOT NULL,
        gst_amount REAL NOT NULL,
        payment_status TEXT DEFAULT 'Pending',
        item_count INTEGER DEFAULT 1,
        received_by TEXT,
        items_json TEXT
      );

      CREATE TABLE IF NOT EXISTS store_expenses (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL DEFAULT 'TNT-RETAIL-001',
        date TEXT,
        category TEXT NOT NULL,
        amount REAL NOT NULL,
        payment_mode TEXT DEFAULT 'Cash',
        notes TEXT,
        approved_by TEXT
      );
    `);

    // Seed SQLite if empty
    const checkStmt = this.sqliteDb.prepare('SELECT COUNT(*) as count FROM store_medicines');
    const row = checkStmt.get();
    if (row && Number(row.count) === 0 && seedData.medicines && seedData.medicines.length > 0) {
      console.log(`[DATABASE] Seeding SQLite database with ${seedData.medicines.length} initial formulations...`);
      const insertMed = this.sqliteDb.prepare(`
        INSERT OR IGNORE INTO store_medicines VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `);
      for (const m of seedData.medicines) {
        insertMed.run(
          m.id, m.tenantId || 'TNT-RETAIL-001', m.name, m.genericName, m.brand, m.manufacturer, m.composition,
          m.category, m.salt, m.hsnCode, m.gstRate, m.mrp, m.purchasePrice, m.sellingPrice,
          m.barcode, m.rackNumber, m.prescriptionCategory, m.status || 'Active', m.minStockLevel || 20, m.unit || 'Strip of 10'
        );
      }

      if (seedData.batches) {
        const insertBatch = this.sqliteDb.prepare(`
          INSERT OR IGNORE INTO store_batches VALUES (?,?,?,?,?,?,?,?,?,?,?)
        `);
        for (const b of seedData.batches) {
          insertBatch.run(b.id, b.tenantId || 'TNT-RETAIL-001', b.medicineId, b.batchNumber, b.mfgDate || '2024-01-01', b.expiryDate, b.quantity, b.purchasePrice, b.mrp, b.branchId || 'BR-001', b.status || 'Safe');
        }
      }

      if (seedData.customers) {
        const insertCust = this.sqliteDb.prepare(`
          INSERT OR IGNORE INTO store_customers VALUES (?,?,?,?,?,?,?,?,?,?)
        `);
        for (const c of seedData.customers) {
          insertCust.run(c.id, c.tenantId || 'TNT-RETAIL-001', c.name, c.phone, c.email, c.address, c.outstandingBalance || 0, c.creditLimit || 5000, c.allergies || '', c.gstin || '');
        }
      }

      if (seedData.suppliers) {
        const insertSupp = this.sqliteDb.prepare(`
          INSERT OR IGNORE INTO store_suppliers VALUES (?,?,?,?,?,?,?,?,?,?,?)
        `);
        for (const s of seedData.suppliers) {
          insertSupp.run(s.id, s.tenantId || 'TNT-RETAIL-001', s.name, s.contactPerson, s.phone, s.email, s.address, s.gstin, s.drugLicence, s.outstandingPayables || 0, s.paymentTerms || '30 Days Net');
        }
      }
    }
  }

  // Record an invoice into both active DB and shadow SQLite
  async recordInvoice(invoice) {
    const itemsJson = JSON.stringify(invoice.items || []);

    if (this.pgPool) {
      try {
        await this.pgPool.query(`
          INSERT INTO store_invoices (
            id, tenant_id, invoice_number, date, branch_id, branch_name,
            customer_id, customer_name, customer_phone, doctor_name, doctor_reg_no,
            sub_total, discount_total, taxable_amount, cgst, sgst, round_off,
            grand_total, payment_method, tendered_cash, change_returned,
            payment_status, cashier_name, pharmacist_name, prescription_required, items_json
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
          ON CONFLICT (id) DO UPDATE SET payment_status = EXCLUDED.payment_status
        `, [
          invoice.id, invoice.tenantId || 'TNT-RETAIL-001', invoice.invoiceNumber, invoice.date,
          invoice.branchId, invoice.branchName, invoice.customerId, invoice.customerName,
          invoice.customerPhone, invoice.doctorName, invoice.doctorRegNo, invoice.subTotal,
          invoice.discountTotal, invoice.taxableAmount, invoice.cgst, invoice.sgst,
          invoice.roundOff || 0, invoice.grandTotal, invoice.paymentMethod,
          invoice.tenderedCash, invoice.changeReturned, invoice.paymentStatus || 'Paid',
          invoice.cashierName, invoice.pharmacistName, Boolean(invoice.prescriptionRequired), itemsJson
        ]);
      } catch (err) {
        console.warn('[DATABASE] Failed writing invoice to PostgreSQL:', err.message);
      }
    }

    if (this.sqliteDb) {
      try {
        const stmt = this.sqliteDb.prepare(`
          INSERT OR REPLACE INTO store_invoices VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        `);
        stmt.run(
          invoice.id, invoice.tenantId || 'TNT-RETAIL-001', invoice.invoiceNumber, invoice.date,
          invoice.branchId, invoice.branchName, invoice.customerId, invoice.customerName,
          invoice.customerPhone, invoice.doctorName, invoice.doctorRegNo, invoice.subTotal,
          invoice.discountTotal, invoice.taxableAmount, invoice.cgst, invoice.sgst,
          invoice.roundOff || 0, invoice.grandTotal, invoice.paymentMethod,
          invoice.tenderedCash, invoice.changeReturned, invoice.paymentStatus || 'Paid',
          invoice.cashierName, invoice.pharmacistName, invoice.prescriptionRequired ? 1 : 0, itemsJson
        );
      } catch (err) {
        console.warn('[DATABASE] Failed writing invoice to SQLite:', err.message);
      }
    }
  }

  // Get live database health & metrics
  async getStatus() {
    let pgStatus = 'Not Connected';
    let sqliteStatus = this.sqliteDb ? 'Connected (Healthy)' : 'Offline';

    if (this.pgPool) {
      try {
        const res = await this.pgPool.query('SELECT version(), current_database()');
        pgStatus = `Connected (${res.rows[0].current_database})`;
      } catch (err) {
        pgStatus = `Error (${err.message})`;
      }
    }

    return {
      activePrimaryEngine: this.activeEngine,
      postgres: {
        status: pgStatus,
        url: this.pgConfig.connectionString.replace(/:[^:@]+@/, ':****@')
      },
      sqlite: {
        status: sqliteStatus,
        file: this.sqlitePath
      },
      dualRedundancyActive: Boolean(this.pgPool && this.sqliteDb)
    };
  }
}

export const dbManager = new DatabaseManager();
