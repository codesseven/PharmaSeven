// PHARMA SEVEN - TypeScript Core Interfaces & Data Types
// A Product by CODESSEVEN | Tagline: Smart Pharmacy. Smarter Business.

export type Role =
  | 'Super Admin'
  | 'Owner'
  | 'Branch Manager'
  | 'Pharmacist'
  | 'Billing Staff'
  | 'Accountant'
  | 'Inventory Manager';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string;
  phone: string;
  active: boolean;
  regNo?: string;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  isMain: boolean;
  gstNumber: string;
  dlNumber: string;
}

export type PrescriptionCategory = 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule X / Narcotic';

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  brand: string;
  manufacturer: string;
  composition: string;
  category: string;
  salt: string;
  hsnCode: string;
  gstRate: number; // 0, 5, 12, 18
  mrp: number;
  purchasePrice: number;
  sellingPrice: number;
  barcode: string;
  rackNumber: string;
  prescriptionCategory: PrescriptionCategory;
  status: 'Active' | 'Inactive' | 'Discontinued';
  minStockLevel: number;
  unit: string;
  currentStock?: number;
  batchCount?: number;
}

export interface Batch {
  id: string;
  medicineId: string;
  medicineName?: string;
  genericName?: string;
  salt?: string;
  rackNumber?: string;
  category?: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
  purchasePrice: number;
  mrp: number;
  branchId: string;
  status: 'Safe' | 'Near Expiry' | 'Expired' | 'Quarantined';
}

export interface CartItem {
  medicineId: string;
  name: string;
  genericName?: string;
  prescriptionCategory?: PrescriptionCategory;
  batchNumber: string;
  expiryDate: string;
  availableBatchQty: number;
  quantity: number;
  freeQuantity?: number;
  mrp: number;
  rate: number;
  discountPercent: number;
  discountAmount?: number;
  gstPercent: number;
  amount: number;
  rackNumber?: string;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split';

export interface InvoiceItem {
  medicineId: string;
  name: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  mrp: number;
  rate: number;
  discountPercent: number;
  gstPercent: number;
  amount: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  branchId: string;
  branchName: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  doctorName?: string;
  doctorRegNo?: string;
  items: InvoiceItem[];
  subTotal: number;
  discountTotal: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  tenderedCash?: number;
  changeReturned?: number;
  paymentStatus: 'Paid' | 'Credit' | 'Partial' | 'Refunded';
  cashierName: string;
  pharmacistName: string;
  prescriptionRequired: boolean;
  upiRef?: string;
  splitDetails?: { cash?: number; upi?: number; card?: number };
  collectedBy?: string;
  patientRelation?: string;
  patientName?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  alternatePhone?: string | null;
  email?: string | null;
  address?: string | null;
  dob?: string | null;
  gender?: string | null;
  customerType?: string;
  outstandingBalance: number;
  creditLimit: number;
  allergies?: string | null;
  gstin?: string | null;
  notes?: string | null;
  doctorName?: string | null;
  doctorRegNo?: string | null;
  discountPercent?: number;
  isWalkinConverted?: boolean;
  totalInvoices?: number;
  lifetimeSpend?: number;
  lastVisit?: string | null;
  familyMembers?: Array<{
    id?: string;
    name: string;
    relation: string;
    age?: number;
    phone?: string;
    allergies?: string;
  }>;
  recentInvoices?: Array<{
    invoiceNumber: string;
    date: string;
    grandTotal: number;
    items?: any[];
  }>;
  frequentMedicines?: Array<{
    name: string;
    count: number;
    batchNumber?: string;
  }>;
}

export interface Doctor {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  regNo?: string | null;
  specialization?: string | null;
  clinicAddress?: string | null;
  commissionPercent?: number;
}

export interface SalesReturn {
  id: string;
  returnNumber: string;
  invoiceNumber: string;
  customerName?: string;
  date: string;
  reason: string;
  condition: string;
  refundMode: string;
  refundAmount: number;
  restocked: boolean;
  processedBy?: string;
  items: any[];
}

export interface CustomerHistoryItem {
  id: string;
  invoiceNumber: string;
  date: string;
  grandTotal: number;
  subTotal: number;
  discountTotal: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  paymentMethod: string;
  paymentStatus: string;
  doctorName?: string | null;
  doctorRegNo?: string | null;
  cashierName?: string | null;
  branchName?: string;
  itemCount: number;
  items: Array<{
    name?: string;
    medicineName?: string;
    batchNumber?: string;
    expiryDate?: string;
    quantity: number;
    rate?: number;
    mrp?: number;
    amount?: number;
    discountPercent?: number;
    gstPercent?: number;
    prescriptionCategory?: string;
  }>;
}

export interface PurchasedMedicineSummary {
  name: string;
  totalQuantity: number;
  totalSpent: number;
  lastPurchasedDate: string;
  lastBatchNumber: string;
  lastRate: number;
  expiryDate?: string;
  prescriptionCategory?: string;
}

export interface CustomerHistoryResponse {
  customer: Customer;
  stats: {
    totalInvoices: number;
    totalSpend: number;
    outstandingBalance: number;
    lastPurchaseDate: string | null;
    firstPurchaseDate: string | null;
  };
  invoices: CustomerHistoryItem[];
  purchasedMedicines: PurchasedMedicineSummary[];
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  drugLicence: string;
  outstandingPayables: number;
  paymentTerms: string;
  rating?: number;
  city?: string;
  state?: string;
  pincode?: string;
  dlExpiryDate?: string;
}

export interface PurchaseOrderItem {
  medicineId?: string;
  medicineName: string;
  batchNumber?: string;
  mfgDate?: string;
  expiryDate?: string;
  quantity: number;
  freeQuantity?: number;
  purchasePrice: number;
  mrp: number;
  gstRate: number;
  amount?: number;
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string;
  tenantId?: string;
  storeName?: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  supplierPhone?: string;
  supplierEmail?: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  status: 'SENT_TO_SUPPLIER' | 'CONFIRMED' | 'DISPATCHED' | 'INWARDED_COMPLETED' | 'CANCELLED';
  supplierInvoiceNumber?: string;
  invoiceDate?: string;
  eWayBillNumber?: string;
  transporter?: string;
  paymentTerms?: string;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  notes?: string;
  items: PurchaseOrderItem[];
  dispatchedAt?: string;
  inwardedAt?: string;
  inwardedBy?: string;
  grnNumber?: string;
}

export interface SupplierPayment {
  id: string;
  tenantId?: string;
  supplierId: string;
  supplierName: string;
  amount: number;
  paymentDate: string;
  paymentMode: string;
  referenceNumber: string;
  notes?: string;
}

export interface ScheduleHEntry {
  id: string;
  invoiceNumber: string;
  date: string;
  patientName: string;
  patientAddress: string;
  patientPhone: string;
  doctorName: string;
  doctorRegNo: string;
  doctorAddress: string;
  medicineName: string;
  batchNumber: string;
  quantityDispensed: number;
  pharmacistName: string;
  prescriptionCategory: 'Schedule H' | 'Schedule H1';
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  details: string;
  module: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  amount: number;
  paymentMode: string;
  notes: string;
  approvedBy: string;
}

export interface SyncRecord {
  id: string;
  timestamp: string;
  type: 'INVOICE' | 'STOCK_ADJUSTMENT' | 'CUSTOMER_UPDATE' | 'EXPIRY_QUARANTINE';
  payload: any;
  status: 'Synced' | 'Pending' | 'Failed';
  idempotencyKey: string;
  retryCount: number;
}

// Runtime constants for bundler compatibility
export const ModuleTypes = {
  USER: 'User',
  ROLE: 'Role',
  BRANCH: 'Branch',
  MEDICINE: 'Medicine',
  BATCH: 'Batch',
  INVOICE: 'Invoice',
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  EXPENSE: 'Expense',
  SCHEDULE_H: 'ScheduleHEntry',
  SYNC_RECORD: 'SyncRecord'
};

// ============================================================================
// SAAS, LICENSING & SUPER ADMIN TYPES (CODESSEVEN AUTHORITY)
// ============================================================================

export interface SuperAdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'SUPER_ADMIN';
  lastLoginAt?: string;
}

export interface SubscriptionPlan {
  id: string;
  planCode: string;
  planName: string;
  planType: 'TRIAL' | 'COMMERCIAL' | 'ENTERPRISE' | 'CUSTOM';
  durationDays: number;
  priceInr: number;
  mrpInr: number;
  discountPercent: number;
  maxBranches: number;
  maxDevices: number;
  maxUsers: number;
  supportLevel: string;
  trialEligible: boolean;
  isPublic: boolean;
  isActive: boolean;
  features: string[];
  allowedModules: string[];
}

export type LicenseStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'SUSPENDED' | 'REVOKED';

export interface License {
  id: string;
  licenseId: string;
  licenseKey: string;
  keySignature: string;
  tenantId: string | null;
  pharmacyId: string | null;
  planId: string;
  planCode: string;
  status: LicenseStatus;
  activationDate?: string;
  expiryDate: string;
  graceEndDate: string;
  gracePeriodDays: number;
  maxBranches: number;
  maxDevices: number;
  maxUsers: number;
  issuedBy?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  tenantName?: string;
  tenantEmail?: string;
  planName?: string;
  activationsCount?: number;
}

export interface Tenant {
  id: string;
  tenantCode: string;
  businessName: string;
  brandName?: string;
  tradeName?: string;
  primaryEmail: string;
  primaryPhone: string;
  ownerName: string;
  panNumber?: string;
  gstin?: string;
  businessType?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  distributorDetails?: any;
  status: 'TRIAL' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'REVOKED' | 'TERMINATED';
  suspensionReason?: string | null;
  timezone: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  pharmacyDetails?: any;
  license?: License | null;
  subscription?: any | null;
  currentPlan?: SubscriptionPlan | null;
  activeDevicesCount?: number;
  daysLeft?: number;
  isExpired?: boolean;
  invoiceCount?: number;
  activeUsersCount?: number;
  totalRevenueInr?: number;
  businessSector?: string;
  registeredBy?: {
    name: string;
    role: string;
    email?: string;
  };
  saasInvoice?: {
    id: string;
    invoiceNumber: string;
    invoiceDate: string;
    planName: string;
    planCode?: string;
    amount: number;
    baseAmount: number;
    taxAmount: number;
    totalAmount: number;
    paymentMode: string;
    paymentStatus: string;
    sacCode: string;
    currency: string;
    licenseKey?: string;
    durationDays?: number;
    registeredBy?: string;
    registeredByRole?: string;
    registeredByEmail?: string;
    issuedAt?: string;
  };
}

export interface RegisteredDevice {
  id: string;
  tenantId: string;
  pharmacyId?: string;
  deviceFingerprint: string;
  deviceName: string;
  deviceType: 'DESKTOP' | 'POS_TERMINAL' | 'TABLET' | 'MOBILE' | 'BROWSER';
  operatingSystem: string;
  browser: string;
  ipAddress: string;
  status: 'AUTHORIZED' | 'BLOCKED' | 'REVOKED' | 'PENDING_APPROVAL';
  registeredAt: string;
  lastActiveAt: string;
  tenantName?: string;
}

export interface SaaSPayment {
  id: string;
  paymentReference: string;
  tenantId: string;
  subscriptionId?: string | null;
  planId?: string;
  amount: number;
  currency: string;
  paymentMode: 'UPI' | 'CARD' | 'NET_BANKING' | 'OFFLINE_NEFT' | 'OFFLINE_CASH' | 'OFFLINE_CHEQUE';
  paymentStatus: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'VERIFIED_OFFLINE';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  bankReferenceNumber?: string;
  approvedByAdminId?: string | null;
  approvalNotes?: string;
  createdAt: string;
  verifiedAt?: string;
  tenantName?: string;
  planName?: string;
}

export interface AuditLogEntry {
  id: string;
  tenantId?: string | null;
  actorId?: string | null;
  actorType: 'SUPER_ADMIN' | 'TENANT_OWNER' | 'STAFF' | 'SYSTEM';
  actorEmail: string;
  action: string;
  module: string;
  details: any;
  ipAddress?: string;
  createdAt: string;
}

export interface OfflineEntitlement {
  v: number;
  iss: string;
  licId: string;
  licKey: string;
  tenantId: string;
  tenantName: string;
  pharmacyId: string;
  pharmacyName: string;
  planCode: string;
  status: string;
  issuedAt: string;
  validUntil: string;
  graceUntil: string;
  graceDays: number;
  maxDevices: number;
  maxBranches: number;
  features: string[];
}

// Global Master Medicine Directory (Codesseven Super Admin Authority)
export interface MasterMedicine {
  id: string;
  name: string;
  barcode?: string;
  genericName?: string;
  brand?: string;
  manufacturer?: string;
  composition?: string;
  category?: string;
  salt?: string;
  hsnCode?: string;
  gstRate?: number;
  standardMrp?: number;
  mrp?: number;
  purchasePrice?: number;
  sellingPrice?: number;
  prescriptionCategory?: PrescriptionCategory | string;
  dosageForm?: string;
  standardPackaging?: string;
  therapeuticClass?: string;
  unit?: string;
  targetSector?: string;
  isDefault?: boolean;
  createdAt?: string;
}

// Client Medical Store Profile & Custom Branding
export interface PharmacyProfile {
  tenantId: string;
  storeName: string;
  tagline: string;
  logoUrl?: string;
  printCustomLogo: boolean;
  drugLicence20B: string;
  drugLicence21B: string;
  drugLicenceValidUpto?: string;
  gstin: string;
  fssaiNumber?: string;
  pharmacistInCharge: string;
  pharmacistCouncilReg: string;
  phone: string;
  whatsappNumber?: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  upiId: string;
  upiPayeeName?: string;
  upiDynamicAmount?: boolean;
  printUpiQrOnA4?: boolean;
  printUpiQrOnThermal?: boolean;
  showUpiQrOnPos?: boolean;
  defaultPaymentMethod?: 'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split';
  receiptCustomTerms?: string;
  thermalHeader?: string;
  thermalFooter?: string;
  returnPolicyTerms?: string;
  returnPolicyDays?: number;
  receiptJurisdiction?: string;
  showDoctorOnReceipt?: boolean;
  showPharmacistOnReceipt?: boolean;
  showGstBreakupOnThermal?: boolean;
}


