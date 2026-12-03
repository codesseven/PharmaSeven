-- ============================================================================
-- PHARMA SEVEN - ENTERPRISE MULTI-TENANT MULTI-BUSINESS DATABASE SCHEMA (POSTGRESQL)
-- Master Platform Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. SUPER ADMINS (LEVEL 1: ROOT SUPER ADMIN & LEVEL 2: SUB ADMINS)
CREATE TABLE IF NOT EXISTS super_admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(20),
    admin_level VARCHAR(30) NOT NULL DEFAULT 'SUB_ADMIN' CHECK (admin_level IN ('ROOT_SUPER_ADMIN', 'SUB_ADMIN')),
    sub_admin_role VARCHAR(50) DEFAULT 'CUSTOMER_SUPPORT' CHECK (sub_admin_role IN ('ROOT', 'CUSTOMER_SUPPORT', 'LICENSE_OFFICER', 'FINANCE_OFFICER', 'TECH_OPS', 'CUSTOM')),
    permission_scopes JSONB NOT NULL DEFAULT '["SUPPORT_TICKETS_VIEW", "SUPPORT_TICKETS_RESOLVE"]'::JSONB,
    -- Scopes: TENANTS_VIEW, TENANTS_EDIT, LICENSES_VIEW, LICENSES_EXTEND, LICENSES_GENERATE,
    -- PAYMENTS_VIEW, PAYMENTS_APPROVE, HARDWARE_VIEW, HARDWARE_REVOKE, BROADCAST_DISPATCH, AUDIT_VIEW
    is_active BOOLEAN DEFAULT TRUE,
    two_factor_enabled BOOLEAN DEFAULT TRUE,
    two_factor_secret VARCHAR(100),
    last_login_at TIMESTAMPTZ,
    last_login_ip VARCHAR(45),
    created_by_admin_id UUID REFERENCES super_admins(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. TENANTS (LEVEL 3: MULTI-BUSINESS PHARMA ENTERPRISES)
-- Supporting the 6 Official Business Sectors
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_code VARCHAR(30) UNIQUE NOT NULL, -- e.g. TNT-APEX-01, TNT-MEDVANTAGE-02
    business_name VARCHAR(200) NOT NULL,
    brand_name VARCHAR(200),
    trade_name VARCHAR(200),
    business_type VARCHAR(50) NOT NULL DEFAULT 'RETAIL_PHARMACY' CHECK (business_type IN (
        'RETAIL_PHARMACY',        -- 1. Medical / Retail Pharmacy
        'WHOLESALE_DISTRIBUTOR',  -- 2. Distributor / Wholesale
        'HOSPITAL_PHARMACY',      -- 3. Hospital Pharmacy (IPD/OPD)
        'SUPER_STOCKIST',         -- 4. Super Stockist & C&F Depots
        'MANUFACTURING',          -- 5. Pharma Formulation & Manufacturing Plant
        'SURGICAL_STORE'          -- 6. Surgical & General Medical Equipment
    )),
    primary_email VARCHAR(255) UNIQUE NOT NULL,
    primary_phone VARCHAR(20) NOT NULL,
    owner_name VARCHAR(150) NOT NULL,
    pan_number VARCHAR(10),
    cin_number VARCHAR(25),
    gstin VARCHAR(15),
    drug_licence_number VARCHAR(100), -- 20B/21B, Form 25/28 (Mfg), or MDR Reg
    status VARCHAR(30) DEFAULT 'ACTIVE' CHECK (status IN ('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'REVOKED', 'TERMINATED')),
    suspension_reason TEXT,
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    currency VARCHAR(10) DEFAULT 'INR',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. BUSINESS OUTLETS / SITES (Stores, Depots, Hospital Wards, or Formulation Plants)
CREATE TABLE IF NOT EXISTS business_outlets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    outlet_code VARCHAR(30) NOT NULL,
    outlet_name VARCHAR(200) NOT NULL,
    outlet_type VARCHAR(50) DEFAULT 'STORE' CHECK (outlet_type IN ('STORE', 'DEPOT', 'WARD_DISPENSARY', 'PLANT_UNIT', 'REGIONAL_WAREHOUSE')),
    address_line1 VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pincode VARCHAR(10) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    pharmacist_or_manager VARCHAR(150),
    is_headquarters BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_tenant_outlet UNIQUE(tenant_id, outlet_code)
);

-- 5. SUBSCRIPTION PLANS (Configurable per Business Sector)
CREATE TABLE IF NOT EXISTS subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_code VARCHAR(50) UNIQUE NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    target_business_type VARCHAR(50) NOT NULL DEFAULT 'RETAIL_PHARMACY',
    duration_days INT NOT NULL,
    price_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    mrp_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    max_branches INT NOT NULL DEFAULT 1,
    max_devices INT NOT NULL DEFAULT 2,
    max_users INT NOT NULL DEFAULT 5,
    support_level VARCHAR(50) DEFAULT 'Standard Email',
    trial_eligible BOOLEAN DEFAULT TRUE,
    is_public BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    features JSONB NOT NULL DEFAULT '[]'::JSONB,
    allowed_modules JSONB NOT NULL DEFAULT '[]'::JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. CRYPTOGRAPHIC LICENSES
CREATE TABLE IF NOT EXISTS licenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    license_id VARCHAR(50) UNIQUE NOT NULL,
    license_key VARCHAR(100) UNIQUE NOT NULL, -- Formatted: PH7-XXXX-XXXX-XXXX-XXXX
    key_signature VARCHAR(255) NOT NULL, -- HMAC-SHA256 signature
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    business_type VARCHAR(50) NOT NULL,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    status VARCHAR(30) DEFAULT 'ACTIVE' CHECK (status IN ('PENDING', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'REVOKED')),
    activation_date TIMESTAMPTZ,
    expiry_date TIMESTAMPTZ NOT NULL,
    grace_end_date TIMESTAMPTZ NOT NULL,
    grace_period_days INT DEFAULT 7,
    max_branches INT NOT NULL DEFAULT 1,
    max_devices INT NOT NULL DEFAULT 2,
    max_users INT NOT NULL DEFAULT 5,
    issued_by VARCHAR(100) DEFAULT 'CODESSEVEN_ROOT',
    custom_entitlements JSONB DEFAULT '{}'::JSONB,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. REGISTERED TERMINALS & HARDWARE SECURITY
CREATE TABLE IF NOT EXISTS registered_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    device_fingerprint VARCHAR(128) NOT NULL,
    device_name VARCHAR(150) NOT NULL,
    device_type VARCHAR(50) DEFAULT 'DESKTOP',
    operating_system VARCHAR(100),
    browser VARCHAR(100),
    ip_address VARCHAR(45),
    status VARCHAR(30) DEFAULT 'AUTHORIZED' CHECK (status IN ('AUTHORIZED', 'BLOCKED', 'REVOKED')),
    registered_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    last_active_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_tenant_device UNIQUE(tenant_id, device_fingerprint)
);

-- 8. DISTRIBUTOR & SUPER STOCKIST: B2B ORDERS & DISPATCH
CREATE TABLE IF NOT EXISTS b2b_wholesale_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    buyer_tenant_id UUID REFERENCES tenants(id),
    buyer_name VARCHAR(200) NOT NULL,
    buyer_dl_number VARCHAR(100),
    buyer_gstin VARCHAR(15),
    credit_period_days INT DEFAULT 30,
    route_name VARCHAR(100),
    salesman_name VARCHAR(150),
    sub_total NUMERIC(12, 2) NOT NULL,
    tax_amount NUMERIC(12, 2) NOT NULL,
    grand_total NUMERIC(12, 2) NOT NULL,
    eway_bill_number VARCHAR(50),
    dispatch_status VARCHAR(30) DEFAULT 'PENDING' CHECK (dispatch_status IN ('PENDING', 'PACKED', 'DISPATCHED_IN_TRANSIT', 'DELIVERED', 'RETURNED')),
    payment_status VARCHAR(30) DEFAULT 'CREDIT',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. HOSPITAL PHARMACY: IPD/OPD WARDS & REQUISITIONS
CREATE TABLE IF NOT EXISTS hospital_wards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    ward_code VARCHAR(30) NOT NULL,
    ward_name VARCHAR(100) NOT NULL, -- ICU, Emergency, Cardiac, Pediatric, General Male
    floor_number VARCHAR(20),
    incharge_nurse VARCHAR(100),
    total_beds INT DEFAULT 20,
    has_crash_cart BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hospital_ward_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    requisition_no VARCHAR(50) UNIQUE NOT NULL,
    ward_id UUID NOT NULL REFERENCES hospital_wards(id),
    patient_id VARCHAR(50),
    patient_name VARCHAR(150),
    bed_number VARCHAR(30),
    doctor_name VARCHAR(150),
    requisition_status VARCHAR(30) DEFAULT 'REQUESTED' CHECK (requisition_status IN ('REQUESTED', 'DISPENSED', 'ADMINISTERED', 'RETURNED')),
    emergency_level VARCHAR(20) DEFAULT 'NORMAL' CHECK (emergency_level IN ('NORMAL', 'URGENT', 'STAT_EMERGENCY')),
    items JSONB NOT NULL DEFAULT '[]'::JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. PHARMA MANUFACTURING: MFR, BOM & QC QUARANTINE
CREATE TABLE IF NOT EXISTS mfr_formulations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    formulation_code VARCHAR(50) UNIQUE NOT NULL, -- e.g. MFR-PCM-650-TAB
    product_name VARCHAR(200) NOT NULL,
    dosage_form VARCHAR(50) NOT NULL, -- Tablet, Capsule, Liquid Syrup, Injectable
    batch_size_standard VARCHAR(50) NOT NULL, -- e.g. 100,000 Tablets
    shelf_life_months INT NOT NULL DEFAULT 36,
    active_api_composition TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS manufacturing_batch_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    batch_number VARCHAR(50) UNIQUE NOT NULL,
    mfr_id UUID NOT NULL REFERENCES mfr_formulations(id),
    manufacturing_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    batch_quantity INT NOT NULL,
    qc_status VARCHAR(30) DEFAULT 'QUARANTINE' CHECK (qc_status IN ('QUARANTINE', 'IN_TESTING', 'APPROVED_RELEASED', 'REJECTED')),
    coa_number VARCHAR(50), -- Certificate of Analysis
    qc_analyst_name VARCHAR(150),
    qa_release_manager VARCHAR(150),
    released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. SURGICAL & MEDICAL STORE: SERIALIZED EQUIPMENT & ASSETS
CREATE TABLE IF NOT EXISTS surgical_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    serial_or_udi VARCHAR(100) UNIQUE NOT NULL, -- Unique Device Identifier
    equipment_name VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL, -- Orthopedic Implants, Laparoscopy Instruments, Critical Care Monitors, Diagnostic
    cdsco_device_class VARCHAR(10) DEFAULT 'Class B' CHECK (cdsco_device_class IN ('Class A', 'Class B', 'Class C', 'Class D')),
    sterile_expiry_date DATE,
    calibration_due_date DATE,
    maintenance_status VARCHAR(30) DEFAULT 'STERILIZED_READY',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. PAYMENTS & FINANCIAL TRANSACTIONS
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_reference VARCHAR(100) UNIQUE NOT NULL,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES subscription_plans(id),
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_mode VARCHAR(50) NOT NULL,
    payment_status VARCHAR(30) DEFAULT 'PENDING',
    bank_reference_number VARCHAR(100),
    approved_by_admin_id UUID REFERENCES super_admins(id),
    approval_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMPTZ
);

-- 13. AUDIT LOGS (Immutable Central Security Stream)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    actor_id UUID,
    actor_type VARCHAR(50) NOT NULL CHECK (actor_type IN ('ROOT_SUPER_ADMIN', 'SUB_ADMIN', 'TENANT_OWNER', 'STAFF', 'SYSTEM')),
    actor_email VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    module VARCHAR(50) NOT NULL,
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. SUPPORT TICKETS & BROADCASTS
CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number VARCHAR(30) UNIQUE NOT NULL,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    business_type VARCHAR(50) NOT NULL,
    contact_person VARCHAR(150),
    subject VARCHAR(255) NOT NULL,
    priority VARCHAR(20) DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    status VARCHAR(30) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    assigned_sub_admin_id UUID REFERENCES super_admins(id),
    messages JSONB DEFAULT '[]'::JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS system_broadcasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    broadcast_code VARCHAR(30) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    target_business_types JSONB DEFAULT '["ALL"]'::JSONB,
    priority VARCHAR(20) DEFAULT 'NORMAL',
    dispatched_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 15. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_tenants_business_type ON tenants(business_type);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);
CREATE INDEX IF NOT EXISTS idx_licenses_key ON licenses(license_key);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_email, created_at DESC);
