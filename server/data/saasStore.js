// PHARMA SEVEN - Enterprise Multi-Tenant Multi-Business SaaS Store
// Master Platform Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.

import { createLicenseRecord } from '../services/licenseService.js';
import { initialMasterMedicines } from './masterMedicines.js';
import { initialStoreProfiles } from './storeProfiles.js';
import { saveSaasData } from './storage.js';

// ============================================================================
// 1. ADMIN HIERARCHY: ROOT SUPER ADMIN & SUB ADMINS
// ============================================================================
export const initialSuperAdmins = [
  // LEVEL 1: ROOT SUPER ADMIN (Single Primary Authority by CODESSEVEN)
  {
    id: 'SA-ROOT-01',
    email: 'admin@codesseven.com',
    passwordHash: 'Codesseven@2026',
    fullName: 'Codesseven Master Administrator',
    phone: '+91 98200 12345',
    adminLevel: 'ROOT_SUPER_ADMIN',
    subAdminRole: 'ROOT',
    permissionScopes: ['ALL'],
    isActive: true,
    twoFactorEnabled: true,
    lastLoginAt: '2026-11-12T08:00:00Z',
    lastLoginIp: '103.21.244.10'
  },
  // LEVEL 2: DELEGATED SUB ADMINS
  {
    id: 'SA-SUB-SUPPORT-01',
    email: 'support@codesseven.com',
    passwordHash: 'Support@Codesseven2026',
    fullName: 'Aakash Verma (Support Lead)',
    phone: '+91 98200 55441',
    adminLevel: 'SUB_ADMIN',
    subAdminRole: 'CUSTOMER_SUPPORT',
    permissionScopes: ['SUPPORT_TICKETS_VIEW', 'SUPPORT_TICKETS_RESOLVE', 'BROADCAST_VIEW', 'TENANTS_VIEW'],
    isActive: true,
    twoFactorEnabled: false,
    lastLoginAt: '2026-11-12T07:30:00Z',
    lastLoginIp: '103.21.244.12'
  },
  {
    id: 'SA-SUB-FINANCE-02',
    email: 'finance@codesseven.com',
    passwordHash: 'Finance@Codesseven2026',
    fullName: 'Meera Iyer (Finance Officer)',
    phone: '+91 98200 77882',
    adminLevel: 'SUB_ADMIN',
    subAdminRole: 'FINANCE_OFFICER',
    permissionScopes: ['PAYMENTS_VIEW', 'PAYMENTS_APPROVE', 'TENANTS_VIEW', 'LICENSES_VIEW'],
    isActive: true,
    twoFactorEnabled: false,
    lastLoginAt: '2026-11-11T16:00:00Z',
    lastLoginIp: '103.21.244.15'
  },
  {
    id: 'SA-SUB-TECH-03',
    email: 'tech@codesseven.com',
    passwordHash: 'TechOps@Codesseven2026',
    fullName: 'Kunal Patil (Tech Operations)',
    phone: '+91 98200 99113',
    adminLevel: 'SUB_ADMIN',
    subAdminRole: 'TECH_OPS',
    permissionScopes: ['HARDWARE_VIEW', 'HARDWARE_REVOKE', 'SYSTEM_HEALTH_VIEW', 'AUDIT_VIEW'],
    isActive: true,
    twoFactorEnabled: false,
    lastLoginAt: '2026-11-12T06:45:00Z',
    lastLoginIp: '103.21.244.18'
  }
];

// ============================================================================
// 2. CONFIGURABLE SUBSCRIPTION PLANS PER BUSINESS SECTOR
// ============================================================================
export const initialSubscriptionPlans = [
  // 1. Retail Pharmacy
  {
    id: 'PLAN-RETAIL-YEARLY',
    planCode: 'RETAIL_YEARLY',
    planName: 'Retail Pharmacy Enterprise',
    targetBusinessType: 'RETAIL_PHARMACY',
    durationDays: 365,
    priceInr: 12999,
    mrpInr: 18999,
    maxBranches: 3,
    maxDevices: 5,
    maxUsers: 10,
    supportLevel: 'Priority Phone & Chat',
    trialEligible: true,
    isPublic: true,
    isActive: true,
    features: ['Fast POS Counter', 'Schedule H/H1 Narcotic Register', 'Doctor Prescription Linking', 'Thermal 80mm Print', 'GSTR-1 Tax Reports'],
    allowedModules: ['dashboard', 'pos', 'sales', 'inventory', 'medicines', 'batches', 'customers', 'accounts', 'compliance', 'sync']
  },
  // 2. Distributor / Wholesale
  {
    id: 'PLAN-WHOLESALE-YEARLY',
    planCode: 'DISTRIBUTOR_YEARLY',
    planName: 'Pharma Wholesale & Distribution',
    targetBusinessType: 'WHOLESALE_DISTRIBUTOR',
    durationDays: 365,
    priceInr: 24999,
    mrpInr: 34999,
    maxBranches: 5,
    maxDevices: 10,
    maxUsers: 25,
    supportLevel: 'Priority Phone & Chat',
    trialEligible: true,
    isPublic: true,
    isActive: true,
    features: ['B2B Wholesale Invoicing', 'GST e-Way Bill Automation', 'Route-wise Dispatch Manifests', 'Salesman Field Ordering', 'Credit Limit Ageing'],
    allowedModules: ['dashboard', 'b2b_orders', 'sales', 'purchase', 'inventory', 'dispatch', 'customers', 'suppliers', 'accounts', 'sync']
  },
  // 3. Hospital Pharmacy
  {
    id: 'PLAN-HOSPITAL-YEARLY',
    planCode: 'HOSPITAL_YEARLY',
    planName: 'Hospital Pharmacy Multi-Ward',
    targetBusinessType: 'HOSPITAL_PHARMACY',
    durationDays: 365,
    priceInr: 39999,
    mrpInr: 54999,
    maxBranches: 10,
    maxDevices: 15,
    maxUsers: 40,
    supportLevel: '24x7 Dedicated Enterprise',
    trialEligible: true,
    isPublic: true,
    isActive: true,
    features: ['IPD / OPD Ward Requisitions', 'Emergency Crash Cart Stock', 'Bed-side Dispensing Log', 'Doctor Treatment Sheets', 'NABH Compliance Audit'],
    allowedModules: ['dashboard', 'hospital_wards', 'pos', 'sales', 'inventory', 'medicines', 'compliance', 'reports', 'sync']
  },
  // 4. Super Stockist
  {
    id: 'PLAN-STOCKIST-YEARLY',
    planCode: 'STOCKIST_YEARLY',
    planName: 'Super Stockist & C&F Depot',
    targetBusinessType: 'SUPER_STOCKIST',
    durationDays: 365,
    priceInr: 49999,
    mrpInr: 69999,
    maxBranches: 10,
    maxDevices: 20,
    maxUsers: 50,
    supportLevel: '24x7 Dedicated Enterprise',
    trialEligible: false,
    isPublic: true,
    isActive: true,
    features: ['Principal Pharma Depot GRN', 'Area Stockist Quota Tracking', 'Secondary Sales Schemes', 'Break-Bulk Wholesale Logistics', 'DPCO Price Controls'],
    allowedModules: ['dashboard', 'depot_stock', 'b2b_orders', 'purchase', 'dispatch', 'suppliers', 'accounts', 'reports', 'sync']
  },
  // 5. Pharma Manufacturer
  {
    id: 'PLAN-MANUFACTURING-YEARLY',
    planCode: 'MANUFACTURING_YEARLY',
    planName: 'Formulation Plant & Manufacturing',
    targetBusinessType: 'MANUFACTURING',
    durationDays: 365,
    priceInr: 79999,
    mrpInr: 99999,
    maxBranches: 5,
    maxDevices: 25,
    maxUsers: 60,
    supportLevel: '24x7 Dedicated Enterprise',
    trialEligible: false,
    isPublic: true,
    isActive: true,
    features: ['Master Formula Records (MFR)', 'Bill of Materials (BOM)', 'Active API & Excipient Lots', 'QA/QC Quarantine Release & COA', 'WHO-GMP Schedule M Audit'],
    allowedModules: ['dashboard', 'mfr_records', 'batch_production', 'qc_quarantine', 'inventory', 'purchase', 'compliance', 'sync']
  },
  // 6. Surgical & General Store
  {
    id: 'PLAN-SURGICAL-YEARLY',
    planCode: 'SURGICAL_YEARLY',
    planName: 'Surgical & Orthopedic Medical Store',
    targetBusinessType: 'SURGICAL_STORE',
    durationDays: 365,
    priceInr: 16999,
    mrpInr: 22999,
    maxBranches: 3,
    maxDevices: 6,
    maxUsers: 15,
    supportLevel: 'Priority Phone & Chat',
    trialEligible: true,
    isPublic: true,
    isActive: true,
    features: ['Serialized Equipment Tracking', 'Orthopedic Implants & Sets', 'Hospital Supply Tender Billing', 'MDR Medical Device Regs', 'Sterile Expiry Monitoring'],
    allowedModules: ['dashboard', 'surgical_assets', 'pos', 'sales', 'inventory', 'customers', 'accounts', 'sync']
  }
];

// ============================================================================
// 3. SEED TENANTS ACROSS ALL 6 BUSINESS SECTORS
// ============================================================================
export const initialTenants = [
  // 1. Retail Pharmacy - Store 1: Sai Samarth Medical & General Store
  {
    id: 'TNT-RETAIL-001',
    tenantCode: 'SAI-SAMARTH',
    businessName: 'Sai Samarth Medical & General Stores',
    brandName: 'Sai Samarth Chemist',
    businessType: 'RETAIL_PHARMACY',
    primaryEmail: 'admin@apexcare.com',
    secondaryEmail: 'saisamarth@gmail.com',
    primaryPhone: '+91 98201 11222',
    ownerName: 'Dr. Suresh V. Deshmukh',
    panNumber: 'AAACA1234D',
    gstin: '27AABCA1234D1Z5',
    drugLicenceNumber: 'MH-MZ4-20B-29841 / 21B-29842',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 1b. Retail Pharmacy - Store 2: Apollo Chemist & Druggist
  {
    id: 'TNT-RETAIL-002',
    tenantCode: 'APOLLO-CHEM',
    businessName: 'Apollo Chemist & Druggist',
    brandName: 'Apollo Chemist',
    businessType: 'RETAIL_PHARMACY',
    primaryEmail: 'apollo@gmail.com',
    primaryPhone: '+91 98202 22333',
    ownerName: 'Rajesh Khanna, B.Pharm',
    panNumber: 'BAPLC4567M',
    gstin: '27BAPLC4567M1Z2',
    drugLicenceNumber: 'MH-MUM-20B-67210 / 21B-67211',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-02-10T11:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 1c. Retail Pharmacy - Store 3: Shree Ganesh Chemist
  {
    id: 'TNT-RETAIL-003',
    tenantCode: 'GANESH-CHEM',
    businessName: 'Shree Ganesh Chemist & Super Store',
    brandName: 'Ganesh Chemist',
    businessType: 'RETAIL_PHARMACY',
    primaryEmail: 'ganesh@gmail.com',
    primaryPhone: '+91 98203 33444',
    ownerName: 'Ganesh Joshi, D.Pharm',
    panNumber: 'CGASH7890N',
    gstin: '27CGASH7890N1Z9',
    drugLicenceNumber: 'MH-NAG-20B-33101 / 21B-33102',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 2. Distributor / Wholesale
  {
    id: 'TNT-WHOLESALE-002',
    tenantCode: 'MED-VANTAGE',
    businessName: 'MedVantage Wholesale Pharma Distributors',
    brandName: 'MedVantage Logistics',
    businessType: 'WHOLESALE_DISTRIBUTOR',
    primaryEmail: 'sales@medvantage.in',
    primaryPhone: '+91 98112 44331',
    ownerName: 'Ramanathan Krishnan',
    panNumber: 'BBBCM9876K',
    gstin: '27BBBCM9876K1Z3',
    drugLicenceNumber: 'MH-PUN-20B-48190 / 21B-48191',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-02-01T09:30:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 3. Hospital Pharmacy
  {
    id: 'TNT-HOSPITAL-003',
    tenantCode: 'RUBY-HOSP',
    businessName: 'Ruby Hall Multispeciality Hospital Pharmacy',
    brandName: 'Ruby Hall Healthcare',
    businessType: 'HOSPITAL_PHARMACY',
    primaryEmail: 'pharmacy@rubyhallhospital.org',
    primaryPhone: '+91 98220 11999',
    ownerName: 'Dr. B. K. Grant Medical Foundation',
    panNumber: 'AAATR4421E',
    gstin: '27AAATR4421E1Z0',
    drugLicenceNumber: 'MH-PUN-HOSP-1192',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-01-10T11:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 4. Super Stockist
  {
    id: 'TNT-STOCKIST-004',
    tenantCode: 'NAT-STOCKIST',
    businessName: 'National Pharma Super Stockist & C&F Depot',
    brandName: 'National Depots',
    businessType: 'SUPER_STOCKIST',
    primaryEmail: 'contact@nationaldepot.com',
    primaryPhone: '+91 98901 33445',
    ownerName: 'Harishankar Gupta',
    panNumber: 'CCCNG7766P',
    gstin: '27CCCNG7766P1Z7',
    drugLicenceNumber: 'MH-PUN-CF-8890',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-03-05T14:20:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 5. Pharma Manufacturer
  {
    id: 'TNT-MANUFACTURING-005',
    tenantCode: 'BHARAT-MFG',
    businessName: 'Bharat Formulations & Manufacturing Ltd',
    brandName: 'Bharat Pharma Labs',
    businessType: 'MANUFACTURING',
    primaryEmail: 'qa@bharatformulations.in',
    primaryPhone: '+91 97123 88990',
    ownerName: 'Sunil Mehta, M.Pharm',
    panNumber: 'AAACB3322L',
    gstin: '27AAACB3322L1Z4',
    drugLicenceNumber: 'FORM-25-MFG-9901 / FORM-28-9902',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-01-20T10:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  },
  // 6. Surgical & General Store
  {
    id: 'TNT-SURGICAL-006',
    tenantCode: 'CARE-SURGICAL',
    businessName: 'CarePoint Surgical & General Medical Devices',
    brandName: 'CarePoint Implants',
    businessType: 'SURGICAL_STORE',
    primaryEmail: 'info@carepointsurgical.com',
    primaryPhone: '+91 98450 77123',
    ownerName: 'Vikramaditya Rao',
    panNumber: 'AAACV5544K',
    gstin: '27AAACV5544K1Z9',
    drugLicenceNumber: 'MDR-2017-REG-44910',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: '2026-02-15T12:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z'
  }
];

// ============================================================================
// 4. SEED CRYPTOGRAPHIC LICENSES (PER BUSINESS SECTOR)
// ============================================================================
export const initialLicenses = [
  {
    id: 'LIC-RETAIL-01',
    licenseId: 'LIC-2026-78411',
    licenseKey: 'PH7-7F89-4A2D-91E3-8B02',
    keySignature: '7d5e4b1a8c9032fa67210984de23f5b78a9c01d432ef56a1b2c3d4e5f6a7b8c9',
    tenantId: 'TNT-RETAIL-001',
    businessType: 'RETAIL_PHARMACY',
    planId: 'PLAN-RETAIL-YEARLY',
    planCode: 'RETAIL_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-01-15T10:00:00Z',
    expiryDate: '2027-01-15T10:00:00Z',
    graceEndDate: '2027-01-22T10:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 3,
    maxDevices: 5,
    maxUsers: 10,
    issuedBy: 'SA-ROOT-01',
    notes: 'Sai Samarth Medical Store License'
  },
  {
    id: 'LIC-RETAIL-02',
    licenseId: 'LIC-2026-78412',
    licenseKey: 'PH7-APO1-88B3-22C4-99F1',
    keySignature: '3c5e7b9a1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b9a1d3f5a',
    tenantId: 'TNT-RETAIL-002',
    businessType: 'RETAIL_PHARMACY',
    planId: 'PLAN-RETAIL-YEARLY',
    planCode: 'RETAIL_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-02-10T11:00:00Z',
    expiryDate: '2027-02-10T11:00:00Z',
    graceEndDate: '2027-02-17T11:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 3,
    maxDevices: 5,
    maxUsers: 10,
    issuedBy: 'SA-ROOT-01',
    notes: 'Apollo Chemist & Druggist License'
  },
  {
    id: 'LIC-RETAIL-03',
    licenseId: 'LIC-2026-78413',
    licenseKey: 'PH7-GAN1-44E2-77A9-11D0',
    keySignature: '5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b9a1d3f5a7c9e1b3d5f7a',
    tenantId: 'TNT-RETAIL-003',
    businessType: 'RETAIL_PHARMACY',
    planId: 'PLAN-RETAIL-YEARLY',
    planCode: 'RETAIL_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-03-01T10:00:00Z',
    expiryDate: '2027-03-01T10:00:00Z',
    graceEndDate: '2027-03-08T10:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 3,
    maxDevices: 5,
    maxUsers: 10,
    issuedBy: 'SA-ROOT-01',
    notes: 'Shree Ganesh Chemist License'
  },
  {
    id: 'LIC-WHOLESALE-02',
    licenseId: 'LIC-2026-44120',
    licenseKey: 'PH7-3B21-99AE-11D4-5C90',
    keySignature: '2b4c6e8a0f1d3e5b7a9c1e3f5a7b9c1d3e5f7a9b1c3d5e7f9a1b3c5d7e9f1a3b',
    tenantId: 'TNT-WHOLESALE-002',
    businessType: 'WHOLESALE_DISTRIBUTOR',
    planId: 'PLAN-WHOLESALE-YEARLY',
    planCode: 'DISTRIBUTOR_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-02-01T09:30:00Z',
    expiryDate: '2027-02-01T09:30:00Z',
    graceEndDate: '2027-02-08T09:30:00Z',
    gracePeriodDays: 7,
    maxBranches: 5,
    maxDevices: 10,
    maxUsers: 25,
    issuedBy: 'SA-ROOT-01',
    notes: 'B2B Wholesale & Distribution License'
  },
  {
    id: 'LIC-HOSPITAL-03',
    licenseId: 'LIC-2026-88319',
    licenseKey: 'PH7-9E4F-11C2-88B4-33D7',
    keySignature: '4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c',
    tenantId: 'TNT-HOSPITAL-003',
    businessType: 'HOSPITAL_PHARMACY',
    planId: 'PLAN-HOSPITAL-YEARLY',
    planCode: 'HOSPITAL_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-01-10T11:00:00Z',
    expiryDate: '2027-01-10T11:00:00Z',
    graceEndDate: '2027-01-17T11:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 10,
    maxDevices: 15,
    maxUsers: 40,
    issuedBy: 'SA-ROOT-01',
    notes: 'Hospital Multispeciality Multi-Ward License'
  },
  {
    id: 'LIC-STOCKIST-04',
    licenseId: 'LIC-2026-11942',
    licenseKey: 'PH7-6A8D-33E1-77C9-2B44',
    keySignature: '1c3e5a7b9d1f3a5c7e9b1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c',
    tenantId: 'TNT-STOCKIST-004',
    businessType: 'SUPER_STOCKIST',
    planId: 'PLAN-STOCKIST-YEARLY',
    planCode: 'STOCKIST_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-03-05T14:20:00Z',
    expiryDate: '2027-03-05T14:20:00Z',
    graceEndDate: '2027-03-12T14:20:00Z',
    gracePeriodDays: 7,
    maxBranches: 10,
    maxDevices: 20,
    maxUsers: 50,
    issuedBy: 'SA-ROOT-01',
    notes: 'Depot & Super Stockist Clearing License'
  },
  {
    id: 'LIC-MANUFACTURING-05',
    licenseId: 'LIC-2026-55910',
    licenseKey: 'PH7-4D2A-88B9-11E3-99F0',
    keySignature: '8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c',
    tenantId: 'TNT-MANUFACTURING-005',
    businessType: 'MANUFACTURING',
    planId: 'PLAN-MANUFACTURING-YEARLY',
    planCode: 'MANUFACTURING_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-01-20T10:00:00Z',
    expiryDate: '2027-01-20T10:00:00Z',
    graceEndDate: '2027-01-27T10:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 5,
    maxDevices: 25,
    maxUsers: 60,
    issuedBy: 'SA-ROOT-01',
    notes: 'Formulation Plant & Manufacturing License'
  },
  {
    id: 'LIC-SURGICAL-06',
    licenseId: 'LIC-2026-77312',
    licenseKey: 'PH7-1F44-9C2E-5D88-4A19',
    keySignature: '5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a7c',
    tenantId: 'TNT-SURGICAL-006',
    businessType: 'SURGICAL_STORE',
    planId: 'PLAN-SURGICAL-YEARLY',
    planCode: 'SURGICAL_YEARLY',
    status: 'ACTIVE',
    activationDate: '2026-02-15T12:00:00Z',
    expiryDate: '2027-02-15T12:00:00Z',
    graceEndDate: '2027-02-22T12:00:00Z',
    gracePeriodDays: 7,
    maxBranches: 3,
    maxDevices: 6,
    maxUsers: 15,
    issuedBy: 'SA-ROOT-01',
    notes: 'Surgical & Orthopedic Devices Store License'
  }
];

// ============================================================================
// 5. CATEGORY-SPECIFIC OPERATIONAL SEED DATA
// ============================================================================

// A. DISTRIBUTOR / WHOLESALE: B2B Orders & Dispatches
export const initialB2BOrders = [
  {
    id: 'B2B-ORD-101',
    tenantId: 'TNT-WHOLESALE-002',
    orderNumber: 'B2B/26/8941',
    buyerName: 'Apollo Meds Retail Chain (Branch 4)',
    buyerDl: 'MH-PUN-20B-18920',
    buyerGstin: '27AAACA9912E1Z2',
    itemsCount: 45,
    subTotal: 184500.00,
    taxAmount: 22140.00,
    grandTotal: 206640.00,
    creditPeriodDays: 30,
    salesmanName: 'Vikram Joshi (North Route)',
    dispatchStatus: 'DISPATCHED_IN_TRANSIT',
    ewayBillNumber: '241890124489',
    paymentStatus: 'CREDIT',
    date: '2026-11-12T09:30:00Z'
  },
  {
    id: 'B2B-ORD-102',
    tenantId: 'TNT-WHOLESALE-002',
    orderNumber: 'B2B/26/8940',
    buyerName: 'Sanjivani Chemist & Druggist',
    buyerDl: 'MH-PUN-20B-33120',
    buyerGstin: '27BBBCB4412K1Z9',
    itemsCount: 22,
    subTotal: 84200.00,
    taxAmount: 10104.00,
    grandTotal: 94304.00,
    creditPeriodDays: 21,
    salesmanName: 'Anil Deshpande (Station Route)',
    dispatchStatus: 'DELIVERED',
    ewayBillNumber: '241890124410',
    paymentStatus: 'PAID',
    date: '2026-11-11T14:15:00Z'
  }
];

// B. HOSPITAL PHARMACY: Wards & Requisitions
export const initialHospitalWards = [
  { id: 'WARD-ICU', tenantId: 'TNT-HOSPITAL-003', wardCode: 'ICU-01', wardName: 'Intensive Care Unit (Critical Care)', floor: '3rd Floor', totalBeds: 24, hasCrashCart: true },
  { id: 'WARD-CARD', tenantId: 'TNT-HOSPITAL-003', wardCode: 'CARD-02', wardName: 'Cardiac Care Unit (CCU)', floor: '4th Floor', totalBeds: 18, hasCrashCart: true },
  { id: 'WARD-PED', tenantId: 'TNT-HOSPITAL-003', wardCode: 'PED-03', wardName: 'Pediatric & Neonatal Ward', floor: '2nd Floor', totalBeds: 30, hasCrashCart: true },
  { id: 'WARD-GEN', tenantId: 'TNT-HOSPITAL-003', wardCode: 'GEN-04', wardName: 'General Surgery Ward (Male & Female)', floor: '1st Floor', totalBeds: 50, hasCrashCart: false }
];

export const initialWardRequisitions = [
  {
    id: 'REQ-2026-901',
    tenantId: 'TNT-HOSPITAL-003',
    requisitionNo: 'REQ/ICU/26/901',
    wardName: 'Intensive Care Unit (ICU-01)',
    patientName: 'Subhash K. Patil (IPD-88219)',
    bedNo: 'ICU Bed 04',
    doctorName: 'Dr. Anand Oak, MD (Critical Care)',
    emergencyLevel: 'STAT_EMERGENCY',
    status: 'DISPENSED',
    items: [
      { medicine: 'Noradrenaline Injection 4mg', qty: 4, batch: 'NOR24H12' },
      { medicine: 'Meropenem Injection 1g', qty: 2, batch: 'MER24A09' }
    ],
    timestamp: '2026-11-12T08:15:00Z'
  },
  {
    id: 'REQ-2026-902',
    tenantId: 'TNT-HOSPITAL-003',
    requisitionNo: 'REQ/CARD/26/902',
    wardName: 'Cardiac Care Unit (CARD-02)',
    patientName: 'Meenakshi Sundaram (IPD-88225)',
    bedNo: 'CCU Bed 09',
    doctorName: 'Dr. Grant, DM (Cardiology)',
    emergencyLevel: 'URGENT',
    status: 'REQUESTED',
    items: [
      { medicine: 'Heparin Injection 25,000 IU', qty: 1, batch: 'HEP24C01' },
      { medicine: 'Amiodarone Infusion 150mg', qty: 2, batch: 'AMI24B04' }
    ],
    timestamp: '2026-11-12T09:45:00Z'
  }
];

// C. PHARMA MANUFACTURING: Master Formula Records & Batch Release
export const initialMfrFormulations = [
  {
    id: 'MFR-001',
    tenantId: 'TNT-MANUFACTURING-005',
    formulationCode: 'MFR-PCM-650-TAB',
    productName: 'Paracetamol 650mg Film Coated Tablets',
    dosageForm: 'Tablets',
    standardBatchSize: '200,000 Tablets',
    activeApi: 'Paracetamol IP (650mg / tab)',
    shelfLifeMonths: 36,
    sopNumber: 'SOP-MFG-TAB-042'
  },
  {
    id: 'MFR-002',
    tenantId: 'TNT-MANUFACTURING-005',
    formulationCode: 'MFR-AMX-500-CAP',
    productName: 'Amoxicillin 500mg Hard Gelatin Capsules',
    dosageForm: 'Capsules',
    standardBatchSize: '100,000 Capsules',
    activeApi: 'Amoxicillin Trihydrate IP (eq. to 500mg)',
    shelfLifeMonths: 24,
    sopNumber: 'SOP-MFG-CAP-018'
  }
];

export const initialManufacturingBatches = [
  {
    id: 'MFG-BATCH-8891',
    tenantId: 'TNT-MANUFACTURING-005',
    batchNumber: 'BFL24M09',
    productName: 'Paracetamol 650mg Tablets',
    batchQuantity: 200000,
    mfgDate: '2026-11-01',
    expDate: '2029-10-31',
    qcStatus: 'APPROVED_RELEASED',
    coaNumber: 'COA-BFL-2026-1192',
    qcAnalyst: 'P. R. Shinde, M.Sc (QC)',
    qaHead: 'Sunil Mehta (QA Director)',
    releasedAt: '2026-11-10T16:00:00Z'
  },
  {
    id: 'MFG-BATCH-8892',
    tenantId: 'TNT-MANUFACTURING-005',
    batchNumber: 'BFL24M10',
    productName: 'Amoxicillin 500mg Capsules',
    batchQuantity: 100000,
    mfgDate: '2026-11-10',
    expDate: '2028-10-31',
    qcStatus: 'QUARANTINE',
    coaNumber: 'Pending Assay Tests',
    qcAnalyst: 'A. K. Roy (QC Microbiologist)',
    qaHead: 'Sunil Mehta (QA Director)',
    releasedAt: null
  }
];

// D. SURGICAL & MEDICAL STORE: Serialized Devices & Implants
export const initialSurgicalAssets = [
  {
    id: 'SURG-001',
    tenantId: 'TNT-SURGICAL-006',
    serialUdi: 'UDI-OR-TKR-99410-ST',
    equipmentName: 'Titanium Total Knee Replacement (TKR) Femoral Implant System',
    category: 'Orthopedic Implants',
    cdscoClass: 'Class D (High Risk)',
    sterileExpiry: '2029-08-31',
    mrp: 68500.00,
    hospitalRate: 54000.00,
    status: 'STERILIZED_READY',
    location: 'Implant Vault A-04'
  },
  {
    id: 'SURG-002',
    tenantId: 'TNT-SURGICAL-006',
    serialUdi: 'UDI-LAP-HD-1082-CAM',
    equipmentName: '4K Ultra-HD Laparoscopic Camera Head & Coupler',
    category: 'Surgical Instruments & Optics',
    cdscoClass: 'Class B',
    calibrationDueDate: '2027-05-31',
    mrp: 245000.00,
    hospitalRate: 195000.00,
    status: 'CALIBRATED_ACTIVE',
    location: 'Optics Cabinet B-01'
  }
];

// E. HARDWARE TERMINALS & SESSIONS
export const initialDevices = [
  {
    id: 'DEV-001',
    tenantId: 'TNT-RETAIL-001',
    deviceFingerprint: 'FP-W11-INTEL-849201A',
    deviceName: 'Counter 1 - Main Billing Terminal (Windows 11)',
    deviceType: 'POS_TERMINAL',
    operatingSystem: 'Windows 11 Pro 64-bit',
    browser: 'Chrome 131.0',
    ipAddress: '192.168.1.101',
    status: 'AUTHORIZED',
    registeredAt: '2026-01-16T11:00:00Z',
    lastActiveAt: '2026-11-12T08:15:00Z'
  },
  {
    id: 'DEV-002',
    tenantId: 'TNT-WHOLESALE-002',
    deviceFingerprint: 'FP-W11-B2B-DISPATCH-99',
    deviceName: 'B2B Dispatch Desk Terminal',
    deviceType: 'DESKTOP',
    operatingSystem: 'Windows 11 Pro',
    browser: 'Chrome 131.0',
    ipAddress: '192.168.2.50',
    status: 'AUTHORIZED',
    registeredAt: '2026-02-02T10:00:00Z',
    lastActiveAt: '2026-11-12T09:10:00Z'
  },
  {
    id: 'DEV-003',
    tenantId: 'TNT-HOSPITAL-003',
    deviceFingerprint: 'FP-HOSP-ICU-WARD-01',
    deviceName: 'Emergency ICU Ward Terminal',
    deviceType: 'DESKTOP',
    operatingSystem: 'Windows 10 Enterprise',
    browser: 'Firefox 132.0',
    ipAddress: '10.0.14.88',
    status: 'AUTHORIZED',
    registeredAt: '2026-01-12T12:00:00Z',
    lastActiveAt: '2026-11-12T09:40:00Z'
  }
];

export const initialPayments = [
  {
    id: 'PAY-001',
    paymentReference: 'PAY-RAZOR-99120',
    tenantId: 'TNT-RETAIL-001',
    planId: 'PLAN-RETAIL-YEARLY',
    amount: 12999.00,
    currency: 'INR',
    paymentMode: 'UPI',
    paymentStatus: 'SUCCESS',
    bankReferenceNumber: 'UPI/26101928471/HDFC',
    createdAt: '2026-01-15T10:02:00Z',
    verifiedAt: '2026-01-15T10:02:05Z'
  },
  {
    id: 'PAY-002',
    paymentReference: 'PAY-NEFT-88410',
    tenantId: 'TNT-WHOLESALE-002',
    planId: 'PLAN-WHOLESALE-YEARLY',
    amount: 24999.00,
    currency: 'INR',
    paymentMode: 'OFFLINE_NEFT',
    paymentStatus: 'VERIFIED_OFFLINE',
    bankReferenceNumber: 'NEFT/CMS/261019902/ICICI',
    approvedByAdminId: 'SA-ROOT-01',
    createdAt: '2026-02-01T09:00:00Z',
    verifiedAt: '2026-02-01T10:30:00Z'
  }
];

export const initialInvoices = [
  {
    id: 'INV-2026-0001',
    invoiceNumber: 'INV-2026-0001',
    tenantId: 'TNT-RETAIL-001',
    invoiceDate: '2026-01-15T10:02:00Z',
    seller: {
      companyName: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
      officeAddress: 'HQ Baner High Street, Pune, Maharashtra 411045',
      gstin: '27AACCC8819Q1ZT',
      cin: 'U72900PN2024PTC202688',
      supportEmail: 'billing@codesseven.com'
    },
    storeName: 'Sai Samarth Medical & General Stores',
    customerGstin: '27AABCA1234D1Z5',
    paymentReference: 'PAY-RAZOR-99120',
    planName: 'Retail Pharmacy Enterprise',
    sacCode: '998314',
    baseAmount: 11016,
    cgst: 991.5,
    sgst: 991.5,
    totalAmount: 12999,
    billingCycle: 'ANNUAL',
    paymentMode: 'UPI',
    status: 'PAID'
  },
  {
    id: 'INV-2026-0002',
    invoiceNumber: 'INV-2026-0002',
    tenantId: 'TNT-WHOLESALE-002',
    invoiceDate: '2026-02-01T09:00:00Z',
    seller: {
      companyName: 'CODESSEVEN SOFTWARE TECHNOLOGIES PVT. LTD.',
      officeAddress: 'HQ Baner High Street, Pune, Maharashtra 411045',
      gstin: '27AACCC8819Q1ZT',
      cin: 'U72900PN2024PTC202688',
      supportEmail: 'billing@codesseven.com'
    },
    storeName: 'Alkem Health Logistics LLP',
    customerGstin: '29AACCA1289K1ZR',
    paymentReference: 'PAY-NEFT-88410',
    planName: 'Pharma Wholesale & Distribution',
    sacCode: '998314',
    baseAmount: 21185.5,
    cgst: 1906.75,
    sgst: 1906.75,
    totalAmount: 24999,
    billingCycle: 'ANNUAL',
    paymentMode: 'OFFLINE_NEFT',
    status: 'PAID'
  }
];

export const initialAuditLogs = [
  {
    id: 'AUD-001',
    tenantId: null,
    actorEmail: 'admin@codesseven.com',
    actorType: 'ROOT_SUPER_ADMIN',
    action: 'ROOT_ADMIN_PLATFORM_INITIALIZED',
    module: 'CORE_ENGINE',
    details: { sectors: 6, masterCluster: 'PostgreSQL Enterprise' },
    ipAddress: '103.21.244.10',
    createdAt: '2026-11-12T08:00:00Z'
  }
];

export const initialSupportTickets = [
  {
    id: 'TICK-101',
    tenantId: 'TNT-WHOLESALE-002',
    pharmacyName: 'MedVantage Wholesale Distributors',
    businessType: 'WHOLESALE_DISTRIBUTOR',
    contactPerson: 'Ramanathan Krishnan',
    subject: 'Assistance setting up e-Way Bill API credentials',
    priority: 'HIGH',
    status: 'OPEN',
    createdAt: '2026-11-12T07:15:00Z',
    messages: [
      { sender: 'Ramanathan Krishnan', text: 'We need direct NIC portal e-Way bill sync configured for our dispatch desk.', time: '2026-11-12T07:15:00Z' }
    ]
  }
];

export const initialBroadcasts = [
  {
    id: 'BCAST-01',
    title: 'CDSCO Good Distribution & Manufacturing Practices 2026 Update',
    message: 'Mandatory serial lot verification active for all Manufacturers, Super Stockists, and Wholesale Distributors.',
    priority: 'CRITICAL',
    dispatchedAt: '2026-11-11T09:00:00Z',
    dispatchedBy: 'CODESSEVEN Root Super Admin'
  }
];

// ============================================================================
// IN-MEMORY MUTABLE REPOSITORY FOR RUNTIME OPERATIONS
// ============================================================================
export const saasState = {
  superAdmins: [...initialSuperAdmins],
  plans: [...initialSubscriptionPlans],
  tenants: [...initialTenants],
  pharmacies: [
    {
      id: 'PHARM-001',
      tenantId: 'TNT-RETAIL-001',
      pharmacyCode: 'MAIN-STORE',
      pharmacyName: 'Apex Care Pharmacy',
      drugLicence20B: 'MH-MZ4-20B-29841',
      drugLicence21B: 'MH-MZ4-21B-29842',
      drugLicenceValidUpto: '2028-12-31',
      gstin: '27AABCA1234D1Z5',
      pharmacistInCharge: 'Dr. Suresh V. Deshmukh',
      address: 'Shop 1-3, Phoenix Paragon, Shivaji Nagar',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411005',
      phone: '+91 98201 11222',
      email: 'admin@apexcare.com',
      isMainBranch: true,
      isActive: true
    }
  ],
  subscriptions: [],
  licenses: [...initialLicenses],
  devices: [...initialDevices],
  payments: [...initialPayments],
  invoices: [...initialInvoices],
  auditLogs: [...initialAuditLogs],
  supportTickets: [...initialSupportTickets],
  broadcasts: [...initialBroadcasts],
  b2bOrders: [...initialB2BOrders],
  hospitalWards: [...initialHospitalWards],
  wardRequisitions: [...initialWardRequisitions],
  mfrFormulations: [...initialMfrFormulations],
  manufacturingBatches: [...initialManufacturingBatches],
  surgicalAssets: [...initialSurgicalAssets],
  masterMedicines: initialMasterMedicines.map(m => {
    const barcodeMap = {
      'MM-001': '8901030829145',
      'MM-002': '8901148209122',
      'MM-003': '8901117001429',
      'MM-004': '8901030718224',
      'MM-005': '8901148209333',
      'MM-006': '8901234987654',
      'MM-007': '8901234987111',
      'MM-008': '8901234567777',
      'MM-009': '8901030829999',
      'MM-010': '8901030829888',
      'MM-011': '8901117001555',
      'MM-012': '8901117001666',
      'MM-013': '8901148209222',
      'MM-014': '8901030829333',
      'MM-015': '8901030829444',
      'MM-016': '8901030718555',
      'MM-017': '8901030718666',
      'MM-018': '8901030718777',
      'MM-019': '8901030718888',
      'MM-020': '8901030718999',
      'MM-021': '8901148209555',
      'MM-022': '8901148209666',
      'MM-023': '8901148209777',
      'MM-024': '8901234987222',
      'MM-025': '8901234987333',
      'MM-026': '8901234987444',
      'MM-027': '8901234567888',
      'MM-028': '8901234567999',
      'MM-029': '8901234987555',
      'MM-030': '8901234987888'
    };
    return {
      ...m,
      barcode: m.barcode || barcodeMap[m.id] || `890${m.id.replace(/\D/g, '').padStart(10, '0')}`
    };
  }),
  storeProfiles: [...initialStoreProfiles],

  // Central Audit Logger & Persistence Trigger
  logAudit(actorEmail, actorType, action, module, details, tenantId = null, ip = '127.0.0.1') {
    const entry = {
      id: `AUD-${Date.now().toString().slice(-6)}`,
      tenantId,
      actorType,
      actorEmail,
      action,
      module,
      details,
      ipAddress: ip,
      createdAt: new Date().toISOString()
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 500) this.auditLogs.pop();
    saveSaasData(this);
    return entry;
  }
};
