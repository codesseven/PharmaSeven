// PHARMA SEVEN - Enterprise Pharmacy Management ERP Backend
// A Product by CODESSEVEN | Tagline: Smart Pharmacy. Smarter Business.
// Multi-Tenant Isolated SaaS Architecture ("Instagram-style" Medical Store Isolation)

import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  defaultBranches,
  defaultUsers,
  defaultMedicines,
  defaultBatches,
  defaultCustomers,
  defaultSuppliers,
  defaultInvoices,
  defaultScheduleHRegister,
  defaultActivityLogs,
  defaultExpenses,
  defaultGovernmentNotices,
  defaultComplianceDocuments,
  defaultScheduleXRegister,
  defaultExpiredMedicineRegister,
  defaultFdaInspectionChecklist
} from './data/store.js';
import saasRoutes from './routes/saasRoutes.js';
import { saasState } from './data/saasStore.js';
import { loadOrInitStoreData, saveStoreData } from './data/storage.js';
import { dbManager } from './db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '..', 'client', 'dist');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(saasRoutes);

// Helper to resolve active tenant from request headers, query params or body
export const getTenantId = (req) => {
  return (
    req.headers['x-tenant-id'] ||
    req.query.tenantId ||
    req.body?.tenantId ||
    'TNT-RETAIL-001'
  );
};

// ============================================================================
// IN-MEMORY MUTATED COLLECTIONS (TENANT-ISOLATED)
// ============================================================================
let branches = [...defaultBranches];
let users = [
  ...defaultUsers,
  { id: 'USR-APO-01', name: 'Rajesh Khanna, B.Pharm', email: 'apollo@gmail.com', role: 'Owner', branchId: 'BR-001', phone: '+91 98202 22333', active: true, tenantId: 'TNT-RETAIL-002' },
  { id: 'USR-GAN-01', name: 'Ganesh Joshi, D.Pharm', email: 'ganesh@gmail.com', role: 'Owner', branchId: 'BR-001', phone: '+91 98203 33444', active: true, tenantId: 'TNT-RETAIL-003' },
  { id: 'USR-DIST-01', name: 'Ramanathan Krishnan', email: 'wholesale@pharmaseven.com', role: 'Owner', branchId: 'WH-001', phone: '+91 98112 44331', active: true, tenantId: 'TNT-WHOLESALE-002', businessType: 'WHOLESALE_DISTRIBUTOR' },
  { id: 'USR-DIST-02', name: 'MedVantage Logistics Desk', email: 'sales@medvantage.in', role: 'Owner', branchId: 'WH-001', phone: '+91 98112 44331', active: true, tenantId: 'TNT-WHOLESALE-002', businessType: 'WHOLESALE_DISTRIBUTOR' }
];

let medicines = [
  ...defaultMedicines.map(m => ({ ...m, tenantId: 'TNT-RETAIL-001' })),
  // Apollo Chemist medicines (TNT-RETAIL-002)
  {
    id: 'MED-APO-001',
    tenantId: 'TNT-RETAIL-002',
    name: 'Dolo 650 Tablet',
    genericName: 'Paracetamol Tablets IP 650mg',
    brand: 'Dolo',
    manufacturer: 'Micro Labs Limited',
    composition: 'Paracetamol 650mg',
    category: 'Analgesics & Antipyretics',
    salt: 'Paracetamol',
    hsnCode: '30049060',
    gstRate: 12,
    mrp: 33.60,
    purchasePrice: 24.00,
    sellingPrice: 31.00,
    barcode: '8901117001429',
    rackNumber: 'A1-01',
    prescriptionCategory: 'OTC',
    status: 'Active',
    minStockLevel: 50,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-APO-002',
    tenantId: 'TNT-RETAIL-002',
    name: 'Telma 40 Tablet',
    genericName: 'Telmisartan Tablets IP 40mg',
    brand: 'Telma',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Telmisartan 40mg',
    category: 'Cardiovascular',
    salt: 'Telmisartan',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 220.00,
    purchasePrice: 160.00,
    sellingPrice: 198.00,
    barcode: '8901148209122',
    rackNumber: 'B1-02',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 20,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-APO-003',
    tenantId: 'TNT-RETAIL-002',
    name: 'Allegra 120mg Tablet',
    genericName: 'Fexofenadine Hydrochloride Tablets IP 120mg',
    brand: 'Allegra',
    manufacturer: 'Sanofi India Limited',
    composition: 'Fexofenadine HCl 120mg',
    category: 'Respiratory & Anti-Allergic',
    salt: 'Fexofenadine',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 218.00,
    purchasePrice: 165.00,
    sellingPrice: 195.00,
    barcode: '8901234901923',
    rackNumber: 'C1-04',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 15,
    unit: 'Strip of 10'
  },
  // Shree Ganesh Chemist medicines (TNT-RETAIL-003)
  {
    id: 'MED-GAN-001',
    tenantId: 'TNT-RETAIL-003',
    name: 'Shelcal 500 Tablet',
    genericName: 'Calcium and Vitamin D3 Tablets IP',
    brand: 'Shelcal',
    manufacturer: 'Torrent Pharmaceuticals Ltd',
    composition: 'Elemental Calcium 500mg + Vitamin D3 250 IU',
    category: 'Vitamins & Minerals',
    salt: 'Calcium + Cholecalciferol',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 131.00,
    purchasePrice: 95.00,
    sellingPrice: 118.00,
    barcode: '8901234987654',
    rackNumber: 'Rack-01',
    prescriptionCategory: 'OTC',
    status: 'Active',
    minStockLevel: 30,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-GAN-002',
    tenantId: 'TNT-RETAIL-003',
    name: 'Becosules Z Capsule',
    genericName: 'Vitamin B-Complex with Zinc and Vitamin C',
    brand: 'Becosules',
    manufacturer: 'Pfizer Products India Pvt Ltd',
    composition: 'B-Complex Vitamins + Zinc + Vit C',
    category: 'Vitamins & Minerals',
    salt: 'B-Complex + Zinc',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 54.00,
    purchasePrice: 38.00,
    sellingPrice: 49.00,
    barcode: '8901234567812',
    rackNumber: 'Rack-02',
    prescriptionCategory: 'OTC',
    status: 'Active',
    minStockLevel: 25,
    unit: 'Strip of 20'
  }
];

let batches = [
  ...defaultBatches.map(b => ({ ...b, tenantId: 'TNT-RETAIL-001' })),
  // Apollo Chemist batches (TNT-RETAIL-002)
  { id: 'BAT-APO-001', tenantId: 'TNT-RETAIL-002', medicineId: 'MED-APO-001', batchNumber: 'DLO24F18', mfgDate: '2024-07-01', expiryDate: '2027-06-30', quantity: 150, purchasePrice: 24.00, mrp: 33.60, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-APO-002', tenantId: 'TNT-RETAIL-002', medicineId: 'MED-APO-002', batchNumber: 'TEL24K09', mfgDate: '2024-08-01', expiryDate: '2026-11-20', quantity: 45, purchasePrice: 160.00, mrp: 220.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-APO-003', tenantId: 'TNT-RETAIL-002', medicineId: 'MED-APO-003', batchNumber: 'ALG24A01', mfgDate: '2024-01-10', expiryDate: '2026-12-31', quantity: 30, purchasePrice: 165.00, mrp: 218.00, branchId: 'BR-001', status: 'Safe' },
  // Shree Ganesh Chemist batches (TNT-RETAIL-003)
  { id: 'BAT-GAN-001', tenantId: 'TNT-RETAIL-003', medicineId: 'MED-GAN-001', batchNumber: 'SHL24J12', mfgDate: '2024-09-01', expiryDate: '2026-08-31', quantity: 80, purchasePrice: 95.00, mrp: 131.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-GAN-002', tenantId: 'TNT-RETAIL-003', medicineId: 'MED-GAN-002', batchNumber: 'BCS24M04', mfgDate: '2024-05-01', expiryDate: '2027-04-30', quantity: 60, purchasePrice: 38.00, mrp: 54.00, branchId: 'BR-001', status: 'Safe' }
];

let customers = [
  ...defaultCustomers.map(c => ({ ...c, tenantId: 'TNT-RETAIL-001' })),
  { id: 'CUST-APO-01', tenantId: 'TNT-RETAIL-002', name: 'Vikram Singhania', phone: '+91 98200 44556', email: 'vikram.s@gmail.com', address: '44, Pali Hill, Bandra West, Mumbai', outstandingBalance: 0.00, creditLimit: 5000.00, allergies: 'None', gstin: '' },
  { id: 'CUST-APO-02', tenantId: 'TNT-RETAIL-002', name: 'Meera Nair', phone: '+91 98200 88991', email: 'meera.nair@yahoo.com', address: '7B, Sea Face Towers, Worli, Mumbai', outstandingBalance: 420.00, creditLimit: 4000.00, allergies: 'Sulfa drugs', gstin: '' },
  { id: 'CUST-GAN-01', tenantId: 'TNT-RETAIL-003', name: 'Anand Deshpande', phone: '+91 98200 77889', email: 'anand.deshpande@rediffmail.com', address: '12, Gandhibagh, Nagpur', outstandingBalance: 0.00, creditLimit: 3000.00, allergies: 'None', gstin: '' },
  { id: 'CUST-GAN-02', tenantId: 'TNT-RETAIL-003', name: 'Smita Joshi', phone: '+91 98200 11992', email: 'smita.j@gmail.com', address: '55, Dharampeth, Nagpur', outstandingBalance: 150.00, creditLimit: 2500.00, allergies: 'None', gstin: '' }
];

let doctors = [
  { id: 'DOC-001', tenantId: 'TNT-RETAIL-001', name: 'Dr. Suresh Varma, MD', phone: '+91 98450 11223', email: 'suresh.varma@gmail.com', regNo: 'MMC-41290', specialization: 'General Physician / Internal Medicine', clinicAddress: 'Indiranagar Medical Clinic' },
  { id: 'DOC-002', tenantId: 'TNT-RETAIL-001', name: 'Dr. S. K. Gupta, MD', phone: '+91 98201 55667', email: 'skgupta@medclinic.org', regNo: 'KMC-41290', specialization: 'General Medicine & Diabetology', clinicAddress: 'Gupta Medical Clinic' },
  { id: 'DOC-003', tenantId: 'TNT-RETAIL-001', name: 'Dr. Ramesh Babu, MS, MCh', phone: '+91 98202 33445', email: 'ramesh.babu@apollo.org', regNo: 'KMC-38821', specialization: 'Cardio-Thoracic Specialist', clinicAddress: 'Apollo Speciality Hospitals' },
  { id: 'DOC-004', tenantId: 'TNT-RETAIL-001', name: 'Dr. Anand Oak, MD', phone: '+91 98204 77889', email: 'anand.oak@criticalcare.in', regNo: 'MMC-55410', specialization: 'Critical Care & Pulmonology', clinicAddress: 'Oak Nursing Home' },
  { id: 'DOC-005', tenantId: 'TNT-RETAIL-001', name: 'Dr. Priya Venkatraman, MBBS, DNB', phone: '+91 98401 23456', email: 'dr.priya.v@healthclinic.org', regNo: 'MMC-78119', specialization: 'Pediatrics & Child Care', clinicAddress: 'Healthway Children Clinic' },
  { id: 'DOC-APO-01', tenantId: 'TNT-RETAIL-002', name: 'Dr. Ashok Mehta, MD', phone: '+91 98200 66778', email: 'ashok.mehta@bandra.in', regNo: 'MMC-98124', specialization: 'Cardiologist', clinicAddress: 'Bandra Heart Care Center' },
  { id: 'DOC-GAN-01', tenantId: 'TNT-RETAIL-003', name: 'Dr. Rajesh Joshi, MBBS, MS', phone: '+91 98200 33221', email: 'rjoshi@nagpurmed.org', regNo: 'MMC-66554', specialization: 'Orthopedic Surgeon', clinicAddress: 'Dharampeth Ortho Clinic' }
];

let suppliers = [
  ...defaultSuppliers.map(s => ({ ...s, tenantId: 'TNT-RETAIL-001' })),
  { id: 'SUP-APO-01', tenantId: 'TNT-RETAIL-002', name: 'Mumbai City Pharma Distributors', contactPerson: 'Kailash Jain', phone: '+91 98200 11445', email: 'orders@mumbaipharma.in', address: 'Princess Street, Kalbadevi, Mumbai', gstin: '27AABCM9988Z1Z2', drugLicence: 'MH-MZ1-20B-11223', outstandingPayables: 32000.00, paymentTerms: '30 Days Net' },
  { id: 'SUP-GAN-01', tenantId: 'TNT-RETAIL-003', name: 'Vidarbha Healthcare Agencies', contactPerson: 'Pravin Rathi', phone: '+91 98200 99441', email: 'sales@vidarbhaagency.com', address: 'Itwari Wholesale Market, Nagpur', gstin: '27CVRAP1234N1Z6', drugLicence: 'MH-NAG-20B-88771', outstandingPayables: 14500.00, paymentTerms: '15 Days Net' }
];

let invoices = [
  ...defaultInvoices.map(i => ({ ...i, tenantId: 'TNT-RETAIL-001' })),
  // Apollo Chemist invoice (TNT-RETAIL-002)
  {
    id: 'INV-APO-501',
    tenantId: 'TNT-RETAIL-002',
    invoiceNumber: 'APL/26/501',
    date: '2026-11-12T10:30:00Z',
    branchId: 'BR-001',
    branchName: 'Apollo Chemist Bandra',
    customerId: 'CUST-APO-01',
    customerName: 'Vikram Singhania',
    customerPhone: '+91 98200 44556',
    doctorName: 'Dr. Ashok Mehta, MD',
    doctorRegNo: 'MMC-98124',
    items: [
      { medicineId: 'MED-APO-001', name: 'Dolo 650 Tablet', batchNumber: 'DLO24F18', expiryDate: '2027-06-30', quantity: 2, mrp: 33.60, rate: 31.00, discountPercent: 0, gstPercent: 12, amount: 62.00 },
      { medicineId: 'MED-APO-002', name: 'Telma 40 Tablet', batchNumber: 'TEL24K09', expiryDate: '2026-11-20', quantity: 2, mrp: 220.00, rate: 198.00, discountPercent: 5, gstPercent: 12, amount: 376.20 }
    ],
    subTotal: 458.00,
    discountTotal: 19.80,
    taxableAmount: 438.20,
    cgst: 26.29,
    sgst: 26.29,
    igst: 0.00,
    roundOff: -0.78,
    grandTotal: 490.00,
    paymentMethod: 'UPI',
    paymentStatus: 'Paid',
    cashierName: 'Rajesh Khanna',
    pharmacistName: 'Rajesh Khanna, B.Pharm',
    prescriptionRequired: true
  },
  // Shree Ganesh Chemist invoice (TNT-RETAIL-003)
  {
    id: 'INV-GAN-301',
    tenantId: 'TNT-RETAIL-003',
    invoiceNumber: 'SGC/26/301',
    date: '2026-11-12T11:45:00Z',
    branchId: 'BR-001',
    branchName: 'Shree Ganesh Chemist Wardhaman',
    customerId: 'CUST-GAN-01',
    customerName: 'Anand Deshpande',
    customerPhone: '+91 98200 77889',
    items: [
      { medicineId: 'MED-GAN-001', name: 'Shelcal 500 Tablet', batchNumber: 'SHL24J12', expiryDate: '2026-08-31', quantity: 1, mrp: 131.00, rate: 118.00, discountPercent: 0, gstPercent: 12, amount: 118.00 },
      { medicineId: 'MED-GAN-002', name: 'Becosules Z Capsule', batchNumber: 'BCS24M04', expiryDate: '2027-04-30', quantity: 2, mrp: 54.00, rate: 49.00, discountPercent: 0, gstPercent: 12, amount: 98.00 }
    ],
    subTotal: 216.00,
    discountTotal: 0.00,
    taxableAmount: 192.86,
    cgst: 11.57,
    sgst: 11.57,
    igst: 0.00,
    roundOff: 0.00,
    grandTotal: 216.00,
    paymentMethod: 'Cash',
    paymentStatus: 'Paid',
    cashierName: 'Ganesh Joshi',
    pharmacistName: 'Ganesh Joshi, D.Pharm',
    prescriptionRequired: false
  }
];

let scheduleHRegister = [...defaultScheduleHRegister.map(s => ({ ...s, tenantId: 'TNT-RETAIL-001' }))];
let scheduleXRegister = [...defaultScheduleXRegister.map(s => ({ ...s, tenantId: 'TNT-RETAIL-001' }))];
let expiredMedicineRegister = [...defaultExpiredMedicineRegister.map(e => ({ ...e, tenantId: 'TNT-RETAIL-001' }))];
let governmentNotices = [...defaultGovernmentNotices];
let complianceDocuments = [...defaultComplianceDocuments.map(d => ({ ...d, tenantId: 'TNT-RETAIL-001' }))];
let fdaInspectionChecklist = [...defaultFdaInspectionChecklist];
let activityLogs = [...defaultActivityLogs];
let expenses = [...defaultExpenses.map(e => ({ ...e, tenantId: 'TNT-RETAIL-001' }))];
let heldBills = [];
let syncQueue = [];

const defaultPurchases = [
  {
    id: 'PUR-001',
    tenantId: 'TNT-RETAIL-001',
    grnNumber: 'GRN-2026-0812',
    invoiceNumber: 'INV/MED/26/9041',
    invoiceDate: '2026-11-10',
    supplierId: 'SUP-001',
    supplierName: 'MedSource Pharma Distributors Pvt Ltd',
    supplierGstin: '29AABCM8234M1Z5',
    totalAmount: 18400.00,
    taxableAmount: 16428.57,
    gstAmount: 1971.43,
    paymentStatus: 'Paid',
    itemCount: 4,
    receivedBy: 'Ananya Roy',
    items: [
      { medicineName: 'Augmentin 625 Duo Tablet', batchNumber: 'AUG24B10', quantity: 50, rate: 172.00, mrp: 223.50, expiryDate: '2026-05-31' }
    ]
  },
  {
    id: 'PUR-002',
    tenantId: 'TNT-RETAIL-001',
    grnNumber: 'GRN-2026-0811',
    invoiceNumber: 'ALK/SO/8821',
    invoiceDate: '2026-11-08',
    supplierId: 'SUP-002',
    supplierName: 'Alkem Health Logistics LLP',
    supplierGstin: '29AACCA1289K1ZR',
    totalAmount: 32600.00,
    taxableAmount: 29107.14,
    gstAmount: 3492.86,
    paymentStatus: 'Pending',
    itemCount: 6,
    receivedBy: 'Ananya Roy',
    items: [
      { medicineName: 'Pan-D Capsule', batchNumber: 'PND24A02', quantity: 60, rate: 142.00, mrp: 199.00, expiryDate: '2026-03-31' }
    ]
  }
];

let purchases = [...defaultPurchases];

let defaultPurchaseOrders = [
  {
    id: 'PO-2026-1001',
    orderNumber: 'PO/SSM/26/1001',
    tenantId: 'TNT-RETAIL-001',
    storeName: 'Sai Samarth Medical & General Stores',
    supplierId: 'SUP-001',
    supplierName: 'MedSource Pharma Distributors Pvt Ltd',
    supplierGstin: '29AABCM8234M1Z5',
    supplierPhone: '+91 98860 12345',
    supplierEmail: 'orders@medsourcepharma.in',
    orderDate: '2026-11-23T10:00:00.000Z',
    expectedDeliveryDate: '2026-11-25',
    status: 'DISPATCHED',
    supplierInvoiceNumber: 'INV/MED/26/9041',
    invoiceDate: '2026-11-23',
    eWayBillNumber: '241098234907',
    transporter: 'Express SafeLogistics (KA-04-E-4921)',
    paymentTerms: '30 Days Net',
    taxableAmount: 16428.57,
    gstAmount: 1971.43,
    totalAmount: 18400.00,
    notes: 'High demand antibiotics & OTC restock for weekend OPD.',
    items: [
      {
        medicineId: 'MED-001',
        medicineName: 'Augmentin 625 Duo Tablet',
        batchNumber: 'AUG24D01',
        mfgDate: '2024-08-01',
        expiryDate: '2027-08-31',
        quantity: 40,
        freeQuantity: 4,
        purchasePrice: 172.00,
        mrp: 223.50,
        gstRate: 12,
        amount: 6880.00
      },
      {
        medicineId: 'MED-002',
        medicineName: 'Pan-D Capsule',
        batchNumber: 'PAN24K12',
        mfgDate: '2024-09-01',
        expiryDate: '2027-10-31',
        quantity: 50,
        freeQuantity: 5,
        purchasePrice: 142.00,
        mrp: 199.00,
        gstRate: 12,
        amount: 7100.00
      },
      {
        medicineId: 'MED-003',
        medicineName: 'Dolo 650 Tablet',
        batchNumber: 'DLO24F18',
        mfgDate: '2024-06-01',
        expiryDate: '2027-06-30',
        quantity: 100,
        freeQuantity: 10,
        purchasePrice: 24.00,
        mrp: 33.60,
        gstRate: 12,
        amount: 2400.00
      }
    ]
  },
  {
    id: 'PO-2026-1002',
    orderNumber: 'PO/SSM/26/1002',
    tenantId: 'TNT-RETAIL-001',
    storeName: 'Sai Samarth Medical & General Stores',
    supplierId: 'SUP-002',
    supplierName: 'Alkem Health Logistics LLP',
    supplierGstin: '29AACCA1289K1ZR',
    supplierPhone: '+91 98860 67890',
    supplierEmail: 'sales.south@alkemlogistics.com',
    orderDate: '2026-11-22T14:00:00.000Z',
    expectedDeliveryDate: '2026-11-24',
    status: 'INWARDED_COMPLETED',
    supplierInvoiceNumber: 'ALK/SO/8821',
    invoiceDate: '2026-11-22',
    eWayBillNumber: '241098234812',
    transporter: 'South Line Logistics (KA-01-AB-1290)',
    paymentTerms: '15 Days Net',
    taxableAmount: 29107.14,
    gstAmount: 3492.86,
    totalAmount: 32600.00,
    inwardedAt: '2026-11-23T08:30:00.000Z',
    inwardedBy: 'Store Pharmacist In-Charge',
    grnNumber: 'GRN-2026-0811',
    notes: 'Restock Azithral & Telma-H cardiology products',
    items: [
      {
        medicineId: 'MED-004',
        medicineName: 'Azithral 500 Tablet',
        batchNumber: 'AZT24H09',
        mfgDate: '2024-07-01',
        expiryDate: '2027-05-31',
        quantity: 50,
        freeQuantity: 5,
        purchasePrice: 98.00,
        mrp: 132.00,
        gstRate: 12,
        amount: 4900.00
      },
      {
        medicineId: 'MED-005',
        medicineName: 'Telma-H Tablet',
        batchNumber: 'TLM24M02',
        mfgDate: '2024-09-01',
        expiryDate: '2027-08-31',
        quantity: 40,
        freeQuantity: 4,
        purchasePrice: 210.00,
        mrp: 285.00,
        gstRate: 12,
        amount: 8400.00
      }
    ]
  }
];

let defaultSupplierPayments = [
  {
    id: 'PAY-SUP-01',
    tenantId: 'TNT-RETAIL-001',
    supplierId: 'SUP-001',
    supplierName: 'MedSource Pharma Distributors Pvt Ltd',
    amount: 15000.00,
    paymentDate: '2026-11-20',
    paymentMode: 'NEFT / RTGS',
    referenceNumber: 'NEFT-HDFC-9923418',
    notes: 'Part-payment against October invoice'
  },
  {
    id: 'PAY-SUP-02',
    tenantId: 'TNT-RETAIL-001',
    supplierId: 'SUP-002',
    supplierName: 'Alkem Health Logistics LLP',
    amount: 10000.00,
    paymentDate: '2026-11-18',
    paymentMode: 'UPI',
    referenceNumber: 'UPI-9886067890@ptaxis',
    notes: 'Advance clearance for seasonal orders'
  }
];

let defaultDistributorCatalogs = {
  'SUP-001': [
    {
      id: 'CAT-MED-01',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Augmentin 625 Duo Tablet',
      genericName: 'Amoxicillin and Potassium Clavulanate 625mg',
      category: 'Antibiotics',
      stockBoxes: 48,
      stockStrips: 480,
      wholesaleRate: 168.00,
      mrp: 223.50,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'AUG24D01',
      expiryDate: '2027-08-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-02',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole and Domperidone',
      category: 'Gastrointestinal',
      stockBoxes: 65,
      stockStrips: 650,
      wholesaleRate: 138.00,
      mrp: 199.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'PAN24K12',
      expiryDate: '2027-10-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-03',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol Tablets IP 650mg',
      category: 'Analgesics & Antipyretics',
      stockBoxes: 120,
      stockStrips: 1200,
      wholesaleRate: 23.50,
      mrp: 33.60,
      gstRate: 12,
      scheme: '20 + 2 Free',
      batchNumber: 'DLO24F18',
      expiryDate: '2027-06-30',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 20
    },
    {
      id: 'CAT-MED-04',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Azithral 500 Tablet',
      genericName: 'Azithromycin Tablets IP 500mg',
      category: 'Antibiotics',
      stockBoxes: 32,
      stockStrips: 320,
      wholesaleRate: 95.00,
      mrp: 132.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'AZT24H09',
      expiryDate: '2027-05-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-05',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Telma-H Tablet',
      genericName: 'Telmisartan and Hydrochlorothiazide',
      category: 'Cardiovascular',
      stockBoxes: 41,
      stockStrips: 410,
      wholesaleRate: 205.00,
      mrp: 285.00,
      gstRate: 12,
      scheme: '15 + 1 Free',
      batchNumber: 'TLM24M02',
      expiryDate: '2027-08-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-06',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Glycomet-GP 2 Tablet',
      genericName: 'Metformin and Glimepiride Tablets',
      category: 'Diabetic Care',
      stockBoxes: 50,
      stockStrips: 500,
      wholesaleRate: 102.00,
      mrp: 145.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'GLY24A08',
      expiryDate: '2027-04-30',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-07',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Montair-LC Tablet',
      genericName: 'Montelukast and Levocetirizine',
      category: 'Respiratory',
      stockBoxes: 28,
      stockStrips: 280,
      wholesaleRate: 152.00,
      mrp: 210.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'MNT24C03',
      expiryDate: '2027-03-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-MED-08',
      distributorId: 'SUP-001',
      distributorName: 'MedSource Pharma Distributors Pvt Ltd',
      distributorCode: 'DIST-29-MEDSOURCE',
      name: 'Shelcal 500 Tablet',
      genericName: 'Calcium 500mg with Vitamin D3',
      category: 'Vitamins & Minerals',
      stockBoxes: 75,
      stockStrips: 750,
      wholesaleRate: 92.00,
      mrp: 135.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'SHL24E05',
      expiryDate: '2027-09-30',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    }
  ],
  'SUP-002': [
    {
      id: 'CAT-ALK-01',
      distributorId: 'SUP-002',
      distributorName: 'Alkem Health Logistics LLP',
      distributorCode: 'DIST-29-ALKEM',
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole and Domperidone',
      category: 'Gastrointestinal',
      stockBoxes: 80,
      stockStrips: 800,
      wholesaleRate: 136.00,
      mrp: 199.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'ALK-PND-91',
      expiryDate: '2027-11-30',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-ALK-02',
      distributorId: 'SUP-002',
      distributorName: 'Alkem Health Logistics LLP',
      distributorCode: 'DIST-29-ALKEM',
      name: 'Azee 500 Tablet',
      genericName: 'Azithromycin Tablets IP 500mg',
      category: 'Antibiotics',
      stockBoxes: 45,
      stockStrips: 450,
      wholesaleRate: 94.00,
      mrp: 131.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'ALK-AZ-04',
      expiryDate: '2027-08-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    },
    {
      id: 'CAT-ALK-03',
      distributorId: 'SUP-002',
      distributorName: 'Alkem Health Logistics LLP',
      distributorCode: 'DIST-29-ALKEM',
      name: 'Clavam 625 Tablet',
      genericName: 'Amoxicillin and Potassium Clavulanate 625mg',
      category: 'Antibiotics',
      stockBoxes: 55,
      stockStrips: 550,
      wholesaleRate: 165.00,
      mrp: 220.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'ALK-CLM-12',
      expiryDate: '2027-07-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 10
    }
  ],
  'SUP-003': [
    {
      id: 'CAT-CIP-01',
      distributorId: 'SUP-003',
      distributorName: 'Cipla Genuine Depot',
      distributorCode: 'DIST-29-CIPLA',
      name: 'Ciplox 500 Tablet',
      genericName: 'Ciprofloxacin Tablets IP 500mg',
      category: 'Antibiotics',
      stockBoxes: 90,
      stockStrips: 900,
      wholesaleRate: 42.00,
      mrp: 58.00,
      gstRate: 12,
      scheme: '20 + 2 Free',
      batchNumber: 'CIP-CX-55',
      expiryDate: '2027-09-30',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 20
    },
    {
      id: 'CAT-CIP-02',
      distributorId: 'SUP-003',
      distributorName: 'Cipla Genuine Depot',
      distributorCode: 'DIST-29-CIPLA',
      name: 'Asthalin Inhaler 200 MDI',
      genericName: 'Salbutamol Inhaler IP 100mcg',
      category: 'Respiratory',
      stockBoxes: 35,
      stockStrips: 350,
      wholesaleRate: 145.00,
      mrp: 185.00,
      gstRate: 12,
      scheme: '10 + 1 Free',
      batchNumber: 'CIP-AST-88',
      expiryDate: '2027-12-31',
      updatedAt: '2026-11-24T06:00:00Z',
      minOrderQty: 5
    }
  ]
};

let defaultDistributorConnections = [
  {
    id: 'CONN-REQ-101',
    retailerTenantId: 'TNT-RETAIL-004',
    retailerStoreName: 'Wellness Forever Chemist',
    ownerName: 'Vikas Sharma',
    phone: '+91 98860 33221',
    email: 'wellness.karve@gmail.com',
    address: 'Shop 5, Karve Road, Pune - 411038',
    city: 'Pune',
    state: 'Maharashtra',
    retailerGstin: '27AAACW8899K1Z4',
    dlNo: '20B-MH-PUN-8841, 21B-MH-PUN-8842',
    distributorId: 'SUP-001',
    distributorName: 'MedSource Pharma Distributors Pvt Ltd',
    distributorCode: 'DIST-29-MEDSOURCE',
    status: 'PENDING_APPROVAL',
    requestedAt: '2026-11-28T09:15:00Z',
    creditLimit: 150000,
    creditDays: 30
  },
  {
    id: 'CONN-001',
    retailerTenantId: 'TNT-RETAIL-001',
    distributorId: 'SUP-001',
    distributorName: 'MedSource Pharma Distributors Pvt Ltd',
    distributorCode: 'DIST-29-MEDSOURCE',
    status: 'CONNECTED',
    connectedAt: '2026-11-20T10:00:00Z',
    creditLimit: 150000,
    creditDays: 30
  },
  {
    id: 'CONN-002',
    retailerTenantId: 'TNT-RETAIL-001',
    distributorId: 'SUP-002',
    distributorName: 'Alkem Health Logistics LLP',
    distributorCode: 'DIST-29-ALKEM',
    status: 'CONNECTED',
    connectedAt: '2026-11-21T11:00:00Z',
    creditLimit: 100000,
    creditDays: 15
  },
  {
    id: 'CONN-003',
    retailerTenantId: 'TNT-RETAIL-001',
    distributorId: 'SUP-003',
    distributorName: 'Cipla Genuine Depot',
    distributorCode: 'DIST-29-CIPLA',
    status: 'CONNECTED',
    connectedAt: '2026-11-22T09:30:00Z',
    creditLimit: 75000,
    creditDays: 7
  }
];

let defaultConnectedRetailers = [
  {
    retailerId: 'TNT-RETAIL-001',
    businessId: 'TNT-RETAIL-001',
    businessName: 'Sai Samarth Medical & General Stores',
    ownerName: 'Dr. Ramesh Patil',
    phone: '+91 98860 12345',
    email: 'admin@pharmaseven.com',
    address: 'Shop 4, Shanti Nagar, MG Road, Pune 411037',
    dlNo: '20B-MH-PUN-9912, 21B-MH-PUN-9913',
    gstin: '29AABCS1429K1Z5',
    creditLimit: 150000,
    creditDays: 30,
    outstandingBalance: 62465.60,
    status: 'ACTIVE',
    lastOrderDate: '2026-11-24'
  },
  {
    retailerId: 'TNT-RETAIL-002',
    businessId: 'TNT-RETAIL-002',
    businessName: 'Apollo Chemist & Healthcare',
    ownerName: 'Kiran Deshmukh',
    phone: '+91 98860 67890',
    email: 'apollo.pune@gmail.com',
    address: '12, FC Road, Shivajinagar, Pune 411005',
    dlNo: '20B-MH-PUN-9912, 21B-MH-PUN-9913',
    gstin: '29AAACP2345K1Z2',
    creditLimit: 200000,
    creditDays: 30,
    outstandingBalance: 28400.00,
    status: 'ACTIVE',
    lastOrderDate: '2026-11-22'
  },
  {
    retailerId: 'TNT-RETAIL-003',
    businessId: 'TNT-RETAIL-003',
    businessName: 'Ganesh Medical & General Store',
    ownerName: 'Sunil Rao',
    phone: '+91 98860 99887',
    email: 'ganeshmed@gmail.com',
    address: 'Plot 8, Kothrud Main Road, Pune 411038',
    dlNo: '20B-MH-PUN-9912, 21B-MH-PUN-9913',
    gstin: '29AAAPG9912L1Z9',
    creditLimit: 100000,
    creditDays: 15,
    outstandingBalance: 28328.00,
    status: 'ACTIVE',
    lastOrderDate: '2026-11-20'
  }
];

let defaultRetailerPayments = [
  {
    id: 'REC-001',
    retailerId: 'TNT-RETAIL-001',
    retailerName: 'Sai Samarth Medical & General Stores',
    receiptNumber: 'REC-2026-101',
    paymentDate: '2026-11-10',
    amount: 25000.00,
    paymentMode: 'UPI',
    referenceNumber: 'UPI-2910-HDFC-9912',
    notes: 'Partial payment against October invoices',
    recordedBy: 'Wholesale Accounts Desk'
  },
  {
    id: 'REC-002',
    retailerId: 'TNT-RETAIL-001',
    retailerName: 'Sai Samarth Medical & General Stores',
    receiptNumber: 'REC-2026-102',
    paymentDate: '2026-11-22',
    amount: 10000.00,
    paymentMode: 'Cash',
    referenceNumber: 'CASH-REC-441',
    notes: 'Cash collected by Salesman Sachin',
    recordedBy: 'Wholesale Accounts Desk'
  },
  {
    id: 'REC-003',
    retailerId: 'TNT-RETAIL-002',
    retailerName: 'Apollo Chemist & Healthcare',
    receiptNumber: 'REC-2026-103',
    paymentDate: '2026-11-15',
    amount: 20000.00,
    paymentMode: 'NEFT',
    referenceNumber: 'AXIS-NEFT-991283',
    notes: 'Online bank transfer clearance',
    recordedBy: 'Wholesale Accounts Desk'
  },
  {
    id: 'REC-004',
    retailerId: 'TNT-RETAIL-003',
    retailerName: 'Ganesh Medical & General Store',
    receiptNumber: 'REC-2026-104',
    paymentDate: '2026-11-19',
    amount: 10000.00,
    paymentMode: 'UPI',
    referenceNumber: 'GPay-Ref-448102',
    notes: 'Counter payment via QR Code',
    recordedBy: 'Wholesale Accounts Desk'
  }
];

let purchaseOrders = [...defaultPurchaseOrders];
let supplierPayments = [...defaultSupplierPayments];
let distributorCatalogs = { ...defaultDistributorCatalogs };
let distributorConnections = [...defaultDistributorConnections];
let connectedRetailerList = [...defaultConnectedRetailers];
let retailerPayments = [...defaultRetailerPayments];

// Initialize from atomic disk persistence engine
const loadedStore = loadOrInitStoreData({
  branches,
  users,
  medicines,
  batches,
  customers,
  suppliers,
  invoices,
  scheduleHRegister,
  activityLogs,
  expenses,
  heldBills,
  purchases,
  purchaseOrders,
  supplierPayments,
  distributorCatalogs,
  distributorConnections,
  connectedRetailers: defaultConnectedRetailers,
  retailerPayments: defaultRetailerPayments
});

branches = loadedStore.branches || branches;
users = loadedStore.users || users;
medicines = loadedStore.medicines || medicines;
batches = loadedStore.batches || batches;
customers = loadedStore.customers || customers;
doctors = loadedStore.doctors || doctors;
suppliers = loadedStore.suppliers || suppliers;
invoices = loadedStore.invoices || invoices;
scheduleHRegister = loadedStore.scheduleHRegister || scheduleHRegister;
activityLogs = loadedStore.activityLogs || activityLogs;
expenses = loadedStore.expenses || expenses;
heldBills = loadedStore.heldBills || heldBills;
purchases = loadedStore.purchases || purchases;
purchaseOrders = loadedStore.purchaseOrders || purchaseOrders;
supplierPayments = loadedStore.supplierPayments || supplierPayments;
distributorCatalogs = loadedStore.distributorCatalogs || distributorCatalogs;
distributorConnections = loadedStore.distributorConnections || distributorConnections;
connectedRetailerList = loadedStore.connectedRetailers || connectedRetailerList;
retailerPayments = loadedStore.retailerPayments || retailerPayments;

export const persistStore = (immediate = false) => {
  saveStoreData({
    branches,
    users,
    medicines,
    batches,
    customers,
    doctors,
    suppliers,
    invoices,
    scheduleHRegister,
    activityLogs,
    expenses,
    heldBills,
    purchases,
    purchaseOrders,
    supplierPayments,
    distributorCatalogs,
    distributorConnections,
    connectedRetailers: connectedRetailerList,
    retailerPayments
  }, immediate);
};

// Helper to log system activity
const logActivity = (user, action, details, module) => {
  const logEntry = {
    id: `LOG-${Date.now().toString().slice(-4)}`,
    timestamp: new Date().toISOString(),
    user,
    action,
    details,
    module
  };
  activityLogs.unshift(logEntry);
  if (activityLogs.length > 100) activityLogs.pop();
  return logEntry;
};

// -------------------------------------------------------------
// 1. BRAND & SYSTEM INFO
// -------------------------------------------------------------
app.get('/api/info', (req, res) => {
  res.json({
    brand: 'PHARMA SEVEN',
    company: 'CODESSEVEN',
    tagline: 'Smart Pharmacy. Smarter Business.',
    version: '2.4.0-Enterprise',
    status: 'Operational',
    regulatoryCompliance: 'Drugs & Cosmetics Act 1940 / CDSCO / CBIC GST Rules 2026',
    activeBranches: branches.length
  });
});

// -------------------------------------------------------------
// 2. AUTHENTICATION & ACCESS CONTROL
// -------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { email, identifier, password, role } = req.body;
  const loginId = (identifier || email || '').toLowerCase().trim();

  // 1. Direct Wholesale Distributor Login
  if (
    loginId === 'wholesale@pharmaseven.com' ||
    loginId === 'sales@medvantage.in' ||
    loginId === 'distributor@pharmaseven.com' ||
    loginId === 'wholesale' ||
    loginId === 'distributor'
  ) {
    const distUser = {
      id: 'USR-DIST-01',
      name: 'Ramanathan Krishnan',
      email: 'wholesale@pharmaseven.com',
      role: 'Owner',
      branchId: 'WH-001',
      phone: '+91 98112 44331',
      active: true,
      activeRole: 'Owner',
      tenantId: 'TNT-WHOLESALE-002',
      businessType: 'WHOLESALE_DISTRIBUTOR'
    };

    logActivity(distUser.name, 'Wholesale Distributor Login', 'Logged into Wholesale B2B ERP', 'Auth');

    return res.json({
      success: true,
      token: `jwt_pharmaseven_${Date.now()}_distributor`,
      accountType: 'TENANT',
      user: distUser,
      tenant: {
        id: 'TNT-WHOLESALE-002',
        businessName: 'MedVantage Wholesale Pharma Distributors',
        businessType: 'WHOLESALE_DISTRIBUTOR',
        primaryEmail: 'sales@medvantage.in',
        primaryPhone: '+91 98112 44331'
      },
      expiresIn: '8h'
    });
  }

  // 2. Standard Store Users
  const user = users.find(u => u.email.toLowerCase() === loginId) ||
               users.find(u => u.role === role) ||
               users[0];

  logActivity(user.name, 'User Login', `Session started with role ${role || user.role}`, 'Auth');

  const assignedTenantId = user.tenantId || 'TNT-RETAIL-001';
  const assignedBusinessType = user.businessType || (assignedTenantId === 'TNT-WHOLESALE-002' ? 'WHOLESALE_DISTRIBUTOR' : 'RETAIL_PHARMACY');

  res.json({
    success: true,
    token: `jwt_pharmaseven_${Date.now()}_${user.id}`,
    accountType: 'TENANT',
    user: {
      ...user,
      activeRole: role || user.role,
      tenantId: assignedTenantId,
      businessType: assignedBusinessType
    },
    tenant: {
      id: assignedTenantId,
      businessName: assignedTenantId === 'TNT-RETAIL-002' ? 'Apollo Chemist & Druggist' : assignedTenantId === 'TNT-RETAIL-003' ? 'Shree Ganesh Chemist' : assignedTenantId === 'TNT-WHOLESALE-002' ? 'MedVantage Wholesale Pharma Distributors' : 'Sai Samarth Medical & General Stores',
      businessType: assignedBusinessType
    },
    expiresIn: '8h'
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const { otp } = req.body;
  if (!otp || otp.length < 4) {
    return res.status(400).json({ error: 'Please enter a valid 4-to-6 digit OTP' });
  }
  res.json({ success: true, message: 'Two-Factor Authentication verified successfully.' });
});

// -------------------------------------------------------------
// 3. DASHBOARD METRICS & ANALYTICS (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/dashboard/stats', (req, res) => {
  const tenantId = getTenantId(req);
  const tenantInvoices = invoices.filter(inv => inv.tenantId === tenantId);
  const tenantBatches = batches.filter(b => b.tenantId === tenantId);
  const tenantMedicines = medicines.filter(m => m.tenantId === tenantId);

  // Calculate Totals for this tenant
  const todaySales = tenantInvoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
  const totalStockValue = tenantBatches.reduce((sum, b) => sum + (b.quantity * b.purchasePrice), 0);
  const totalStockRetailValue = tenantBatches.reduce((sum, b) => sum + (b.quantity * b.mrp), 0);
  const totalStockUnits = tenantBatches.reduce((sum, b) => sum + b.quantity, 0);

  // Near Expiry & Expired
  const now = new Date();
  const ninetyDaysFromNow = new Date();
  ninetyDaysFromNow.setDate(now.getDate() + 90);

  let nearExpiryCount = 0;
  let expiredCount = 0;

  tenantBatches.forEach(b => {
    const exp = new Date(b.expiryDate);
    if (exp < now) {
      expiredCount++;
    } else if (exp <= ninetyDaysFromNow) {
      nearExpiryCount++;
    }
  });

  const lowStockCount = tenantMedicines.filter(m => {
    const medBatches = tenantBatches.filter(b => b.medicineId === m.id);
    const totalQty = medBatches.reduce((acc, b) => acc + b.quantity, 0);
    return totalQty <= (m.minStockLevel || 15);
  }).length;

  res.json({
    kpis: {
      todaySales: { value: todaySales, changePercent: 14.2, label: "Today's Sales" },
      todayPurchase: { value: Math.round(todaySales * 0.45) || 12000, changePercent: -5.4, label: "Today's Purchase" },
      totalStockValue: { value: totalStockValue, retailValue: totalStockRetailValue, label: "Total Stock Value" },
      totalStockItems: { value: tenantMedicines.length, totalUnits: totalStockUnits, label: "Stock SKUs" },
      lowStockItems: { value: lowStockCount, label: "Low Stock Items" },
      nearExpiryMedicines: { value: nearExpiryCount, label: "Near Expiry (<90d)" },
      expiredMedicines: { value: expiredCount, label: "Expired Stock" }
    },
    salesTrend: [
      { day: 'Mon', sales: Math.round(todaySales * 0.7) || 28000, purchase: 12000, invoices: 32 },
      { day: 'Tue', sales: Math.round(todaySales * 0.85) || 34000, purchase: 18000, invoices: 41 },
      { day: 'Wed', sales: Math.round(todaySales * 0.9) || 36000, purchase: 14000, invoices: 45 },
      { day: 'Thu', sales: Math.round(todaySales * 0.75) || 30000, purchase: 9800, invoices: 38 },
      { day: 'Fri', sales: Math.round(todaySales * 0.95) || 38000, purchase: 22000, invoices: 49 },
      { day: 'Sat', sales: Math.round(todaySales * 1.1) || 44000, purchase: 16000, invoices: 56 },
      { day: 'Sun', sales: todaySales || 35000, purchase: 14000, invoices: 42 },
    ],
    categoryBreakdown: [
      { name: 'Antibiotics', percentage: 28, value: 516000 },
      { name: 'Gastrointestinal', percentage: 22, value: 405000 },
      { name: 'Analgesics', percentage: 18, value: 332000 },
      { name: 'Cardiovascular', percentage: 14, value: 258000 },
      { name: 'Diabetic Care', percentage: 11, value: 202000 },
      { name: 'Others & OTC', percentage: 7, value: 132200 },
    ],
    recentInvoices: tenantInvoices.slice(0, 5),
    alerts: [
      { id: 'ALT-1', type: 'info', title: 'Smart Auto-Catalog Synced', message: 'Master medicine formulary by CODESSEVEN available for 1-click stock import.', action: 'Import' },
      { id: 'ALT-2', type: 'warning', title: 'Schedule H/H1 Verification Due', message: 'Doctor Rx verification required for restricted antibiotic dispensation.', action: 'Review' },
      { id: 'ALT-3', type: 'info', title: 'GST e-Invoice Ready', message: 'B2C UPI QR code and GSTR-1 summaries active for current tax period.', action: 'GST View' },
    ]
  });
});

// -------------------------------------------------------------
// 4. POS BILLING & CHECKOUT (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/pos/search', (req, res) => {
  const tenantId = getTenantId(req);
  const q = (req.query.q || '').toLowerCase().trim();
  const tenantMeds = medicines.filter(m => m.tenantId === tenantId);
  const tenantBatches = batches.filter(b => b.tenantId === tenantId);

  if (!q) {
    return res.json(tenantMeds.slice(0, 15).map(m => {
      const medBatches = tenantBatches.filter(b => b.medicineId === m.id && b.quantity > 0);
      return { ...m, availableBatches: medBatches };
    }));
  }

  const tokens = q.split(/\s+/).filter(t => t.length > 0);

  const results = tenantMeds.filter(m => {
    // Exact or partial barcode match
    if (m.barcode && (m.barcode === q || m.barcode.includes(q))) return true;

    const searchableText = `${m.name || ''} ${m.genericName || ''} ${m.salt || ''} ${m.composition || ''} ${m.category || ''} ${m.rackNumber || ''} ${m.manufacturer || ''} ${m.brand || ''}`.toLowerCase();

    // All tokens must match in searchable text
    return tokens.every(token => searchableText.includes(token));
  }).map(m => {
    const medBatches = tenantBatches.filter(b => b.medicineId === m.id && b.quantity > 0);
    return { ...m, availableBatches: medBatches };
  });

  res.json(results);
});

app.post('/api/pos/checkout', (req, res) => {
  const tenantId = getTenantId(req);
  const {
    customerId,
    customerName,
    customerPhone,
    doctorName,
    doctorRegNo,
    collectedBy,
    patientRelation,
    patientName,
    items,
    paymentMethod,
    tenderedCash,
    notes,
    branchId = 'BR-001'
  } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'Cannot checkout with an empty cart' });
  }

  let subTotal = 0;
  let discountTotal = 0;
  let taxableTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;

  const processedItems = items.map(item => {
    const medicine = medicines.find(m => m.tenantId === tenantId && m.id === item.medicineId);
    const batch = batches.find(b => b.tenantId === tenantId && b.batchNumber === item.batchNumber);

    if (batch) {
      batch.quantity = Math.max(0, batch.quantity - item.quantity);
    }

    const itemBase = item.quantity * item.rate;
    const itemDiscount = itemBase * ((item.discountPercent || 0) / 100);
    const itemTaxable = itemBase - itemDiscount;
    const gstRate = item.gstPercent || (medicine ? medicine.gstRate : 12);
    const itemCgst = itemTaxable * (gstRate / 200);
    const itemSgst = itemTaxable * (gstRate / 200);

    subTotal += itemBase;
    discountTotal += itemDiscount;
    taxableTotal += itemTaxable;
    cgstTotal += itemCgst;
    sgstTotal += itemSgst;

    // Check if Schedule H or H1
    if (medicine && (medicine.prescriptionCategory === 'Schedule H' || medicine.prescriptionCategory === 'Schedule H1')) {
      scheduleHRegister.unshift({
        id: `SCH-${Date.now().toString().slice(-4)}`,
        tenantId,
        invoiceNumber: `BILL-${tenantId.slice(-3)}/26/${1000 + invoices.filter(i => i.tenantId === tenantId).length + 1}`,
        date: new Date().toISOString().slice(0, 10),
        patientName: customerName || 'Walk-in Patient',
        patientAddress: 'Address on file',
        patientPhone: customerPhone || '+91 90000 00000',
        doctorName: doctorName || 'Dr. Consulted',
        doctorRegNo: doctorRegNo || 'REG-PENDING',
        doctorAddress: 'Local Clinic',
        medicineName: medicine.name,
        batchNumber: item.batchNumber,
        quantityDispensed: item.quantity,
        pharmacistName: 'Pharmacist on Duty',
        prescriptionCategory: medicine.prescriptionCategory
      });
    }

    return {
      medicineId: item.medicineId,
      name: medicine ? medicine.name : item.name,
      batchNumber: item.batchNumber,
      expiryDate: batch ? batch.expiryDate : '2026-12-31',
      quantity: item.quantity,
      mrp: batch ? batch.mrp : item.rate,
      rate: item.rate,
      discountPercent: item.discountPercent || 0,
      gstPercent: gstRate,
      amount: Number((itemTaxable + itemCgst + itemSgst).toFixed(2))
    };
  });

  const rawGrandTotal = taxableTotal + cgstTotal + sgstTotal;
  const roundOff = Number((Math.round(rawGrandTotal) - rawGrandTotal).toFixed(2));
  const grandTotal = Math.round(rawGrandTotal);

  const tenantInvoicesCount = invoices.filter(i => i.tenantId === tenantId).length;
  const invPrefix = tenantId === 'TNT-RETAIL-002' ? 'APL' : tenantId === 'TNT-RETAIL-003' ? 'SGC' : 'SS';
  const newInvoice = {
    id: `INV-${tenantId.slice(-3)}-${Date.now().toString().slice(-4)}`,
    tenantId,
    invoiceNumber: `${invPrefix}/26/${1100 + tenantInvoicesCount + 1}`,
    date: new Date().toISOString(),
    branchId,
    branchName: branches.find(b => b.id === branchId)?.name || 'Main Medical Counter',
    customerId: customerId || 'WALK-IN',
    customerName: customerName || 'Walk-in Customer',
    customerPhone: customerPhone || '',
    doctorName: doctorName || '',
    doctorRegNo: doctorRegNo || '',
    collectedBy: collectedBy || (patientRelation && patientRelation !== 'Self' ? patientRelation : undefined),
    patientRelation: patientRelation || 'Self',
    patientName: patientName || customerName,
    items: processedItems,
    subTotal: Number(subTotal.toFixed(2)),
    discountTotal: Number(discountTotal.toFixed(2)),
    taxableAmount: Number(taxableTotal.toFixed(2)),
    cgst: Number(cgstTotal.toFixed(2)),
    sgst: Number(sgstTotal.toFixed(2)),
    igst: 0.00,
    roundOff,
    grandTotal,
    paymentMethod,
    tenderedCash: paymentMethod === 'Cash' ? (tenderedCash || grandTotal) : grandTotal,
    changeReturned: paymentMethod === 'Cash' ? Math.max(0, (tenderedCash || grandTotal) - grandTotal) : 0,
    paymentStatus: 'Paid',
    cashierName: 'Billing Desk',
    pharmacistName: 'Pharmacist on Duty',
    prescriptionRequired: Boolean(doctorName)
  };

  invoices.unshift(newInvoice);
  persistStore();
  dbManager.recordInvoice(newInvoice).catch(err => console.warn('[DATABASE] Invoice SQL persist error:', err.message));

  logActivity('Billing Desk', 'POS Invoice Created', `Bill #${newInvoice.invoiceNumber} for ₹${grandTotal} (${paymentMethod})`, 'POS');

  res.status(201).json({
    success: true,
    invoice: newInvoice,
    message: 'Billing completed and store inventory updated successfully'
  });
});

app.get('/api/invoices', (req, res) => {
  const tenantId = getTenantId(req);
  const tenantInvoices = invoices.filter(i => i.tenantId === tenantId);
  res.json(tenantInvoices);
});

// SALES RETURN / CREDIT NOTE WITH AUTOMATIC BATCH RESTOCK
app.post('/api/sales/return/:invoiceNumber', (req, res) => {
  const tenantId = getTenantId(req);
  const inv = invoices.find(i => i.tenantId === tenantId && (i.invoiceNumber === req.params.invoiceNumber || i.id === req.params.invoiceNumber));
  if (!inv) {
    return res.status(404).json({ error: 'Invoice not found' });
  }

  // Restock batches
  if (inv.items && Array.isArray(inv.items)) {
    inv.items.forEach(item => {
      const batch = batches.find(b => b.tenantId === tenantId && b.batchNumber === item.batchNumber);
      if (batch) {
        batch.quantity += item.quantity;
      }
    });
  }

  inv.paymentStatus = 'Returned';
  inv.returnedAt = new Date().toISOString();

  logActivity('Billing Desk', 'Sales Return', `Processed sales return for Invoice #${inv.invoiceNumber} (₹${inv.grandTotal})`, 'Sales');
  persistStore();

  res.json({
    success: true,
    message: `Sales return processed for ${inv.invoiceNumber}. Credit note generated and stock re-credited.`,
    invoice: inv
  });
});

app.post('/api/pos/hold', (req, res) => {
  const tenantId = getTenantId(req);
  const { title, cart, customer } = req.body;
  const heldBill = {
    id: `HOLD-${Date.now()}`,
    tenantId,
    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    title: title || `Bill #${heldBills.length + 1}`,
    cart,
    customer
  };
  heldBills.push(heldBill);
  persistStore();
  res.json({ success: true, heldBill, allHeld: heldBills.filter(h => h.tenantId === tenantId) });
});

app.get('/api/pos/held', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(heldBills.filter(h => h.tenantId === tenantId));
});

app.delete('/api/pos/held/:id', (req, res) => {
  const tenantId = getTenantId(req);
  heldBills = heldBills.filter(h => !(h.id === req.params.id && h.tenantId === tenantId));
  persistStore();
  res.json({ success: true, remaining: heldBills.filter(h => h.tenantId === tenantId) });
});

// -------------------------------------------------------------
// 5. MEDICINES MASTER (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/medicines', (req, res) => {
  const tenantId = getTenantId(req);
  const { category, schedule, search } = req.query;
  let filtered = medicines.filter(m => m.tenantId === tenantId);

  if (category) {
    filtered = filtered.filter(m => m.category.toLowerCase() === category.toLowerCase());
  }
  if (schedule) {
    filtered = filtered.filter(m => m.prescriptionCategory.toLowerCase() === schedule.toLowerCase());
  }
  if (search) {
    const s = search.toLowerCase();
    filtered = filtered.filter(m =>
      (m.name || '').toLowerCase().includes(s) ||
      (m.genericName || '').toLowerCase().includes(s) ||
      (m.brand || '').toLowerCase().includes(s) ||
      (m.salt || '').toLowerCase().includes(s) ||
      (m.barcode || '').toLowerCase().includes(s) ||
      (m.rackNumber || '').toLowerCase().includes(s)
    );
  }

  // Attach stock sum
  const withStock = filtered.map(m => {
    const medBatches = batches.filter(b => b.tenantId === tenantId && b.medicineId === m.id);
    const totalQty = medBatches.reduce((sum, b) => sum + b.quantity, 0);
    return { ...m, currentStock: totalQty, batchCount: medBatches.length };
  });

  res.json(withStock);
});

app.post('/api/medicines', (req, res) => {
  const tenantId = getTenantId(req);
  const newMedId = req.body.id || `MED-${Date.now().toString().slice(-5)}`;
  const newMed = {
    id: newMedId,
    tenantId,
    status: 'Active',
    ...req.body
  };
  medicines.push(newMed);

  // If opening stock quantity or batch is specified, create initial batch
  const openingQty = Number(req.body.openingQty || req.body.openingStock);
  if (openingQty > 0 || req.body.batchNumber) {
    const batchNum = req.body.batchNumber || `${(newMed.brand || newMed.name || 'MED').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}${String.fromCharCode(65 + Math.floor(Math.random() * 12))}${Math.floor(10 + Math.random() * 90)}`;
    const newBatch = {
      id: `BAT-${Date.now().toString().slice(-5)}`,
      tenantId,
      medicineId: newMed.id,
      batchNumber: batchNum,
      mfgDate: req.body.mfgDate || new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      expiryDate: req.body.expiryDate || '2028-12-31',
      quantity: openingQty || 50,
      purchasePrice: Number(req.body.purchasePrice) || Number(newMed.purchasePrice) || 0,
      mrp: Number(req.body.mrp) || Number(newMed.mrp) || 0,
      branchId: 'BR-001',
      status: 'Safe'
    };
    batches.push(newBatch);
  }

  logActivity('Pharmacist', 'Medicine Master Added', `Added ${newMed.name} (${newMed.category})`, 'Medicine Master');
  persistStore();

  const medBatches = batches.filter(b => b.tenantId === tenantId && b.medicineId === newMed.id);
  const totalQty = medBatches.reduce((sum, b) => sum + b.quantity, 0);
  res.status(201).json({ ...newMed, currentStock: totalQty, batchCount: medBatches.length });
});

// 1-CLICK IMPORT FROM SUPER ADMIN MASTER MEDICINE DIRECTORY
app.post('/api/tenant/import-master-medicine', (req, res) => {
  const tenantId = getTenantId(req);
  const {
    masterMedicineId,
    purchasePrice,
    sellingPrice,
    rackNumber = 'Rack A-1',
    openingQty = 50,
    batchNumber,
    expiryDate = '2027-12-31'
  } = req.body;

  const masterMed = (saasState.masterMedicines || []).find(m => m.id === masterMedicineId);
  if (!masterMed) {
    return res.status(404).json({ error: 'Master medicine not found in global directory' });
  }

  // Check if already in this store
  const existing = medicines.find(m => m.tenantId === tenantId && (m.name.toLowerCase() === masterMed.name.toLowerCase() || m.barcode === masterMed.id));
  if (existing) {
    return res.status(400).json({ error: 'ALREADY_EXISTS', message: `${masterMed.name} is already in your store inventory.` });
  }

  const newMedId = `MED-${Date.now().toString().slice(-5)}`;
  const pPrice = Number(purchasePrice) || Math.round(masterMed.standardMrp * 0.75);
  const sPrice = Number(sellingPrice) || Math.round(masterMed.standardMrp * 0.92);
  const batchNum = batchNumber || `${masterMed.brand.slice(0, 3).toUpperCase()}${new Date().getFullYear().toString().slice(-2)}${String.fromCharCode(65 + Math.floor(Math.random() * 12))}${Math.floor(10 + Math.random() * 90)}`;

  const createdMedicine = {
    id: newMedId,
    tenantId,
    name: masterMed.name,
    genericName: masterMed.genericName,
    brand: masterMed.brand,
    manufacturer: masterMed.manufacturer,
    composition: masterMed.composition,
    category: masterMed.category,
    salt: masterMed.salt,
    hsnCode: masterMed.hsnCode,
    gstRate: masterMed.gstRate,
    mrp: masterMed.standardMrp,
    purchasePrice: pPrice,
    sellingPrice: sPrice,
    barcode: masterMed.barcode || `890${Date.now().toString().slice(-10)}`,
    rackNumber,
    prescriptionCategory: masterMed.prescriptionCategory,
    status: 'Active',
    minStockLevel: 20,
    unit: masterMed.standardPackaging || 'Strip of 10'
  };

  medicines.push(createdMedicine);

  // Add initial batch if openingQty > 0
  const createdBatch = {
    id: `BAT-${Date.now().toString().slice(-5)}`,
    tenantId,
    medicineId: newMedId,
    batchNumber: batchNum,
    mfgDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    expiryDate,
    quantity: Number(openingQty) || 50,
    purchasePrice: pPrice,
    mrp: masterMed.standardMrp,
    branchId: 'BR-001',
    status: 'Safe'
  };

  batches.push(createdBatch);
  persistStore();

  logActivity('Pharmacist', 'Imported from Master Directory', `Imported ${masterMed.name} with batch ${batchNum} (${openingQty} units)`, 'Medicine Master');

  res.status(201).json({
    success: true,
    medicine: createdMedicine,
    batch: createdBatch,
    message: `${masterMed.name} imported from Master Directory into your store inventory.`
  });
});

app.put('/api/medicines/:id', (req, res) => {
  const tenantId = getTenantId(req);
  const idx = medicines.findIndex(m => m.tenantId === tenantId && m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medicine not found' });
  medicines[idx] = { ...medicines[idx], ...req.body };
  persistStore();
  res.json(medicines[idx]);
});

app.patch('/api/medicines/:id', (req, res) => {
  const tenantId = getTenantId(req);
  const idx = medicines.findIndex(m => m.tenantId === tenantId && m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medicine not found' });
  medicines[idx] = { ...medicines[idx], ...req.body };
  persistStore();
  res.json(medicines[idx]);
});

app.delete('/api/medicines/:id', (req, res) => {
  const tenantId = getTenantId(req);
  medicines = medicines.filter(m => !(m.tenantId === tenantId && m.id === req.params.id));
  persistStore();
  res.json({ success: true, message: 'Medicine removed from your store inventory' });
});

// -------------------------------------------------------------
// 6. BATCHES & EXPIRY MANAGEMENT (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/batches', (req, res) => {
  const tenantId = getTenantId(req);
  const tenantBatches = batches.filter(b => b.tenantId === tenantId);
  const tenantMedicines = medicines.filter(m => m.tenantId === tenantId);

  const detailedBatches = tenantBatches.map(b => {
    const med = tenantMedicines.find(m => m.id === b.medicineId);
    return {
      ...b,
      medicineName: med ? med.name : 'Unknown Medicine',
      genericName: med ? med.genericName : '',
      salt: med ? med.salt : '',
      rackNumber: med ? med.rackNumber : 'General',
      category: med ? med.category : 'General'
    };
  });
  res.json(detailedBatches);
});

app.post('/api/batches/quarantine/:id', (req, res) => {
  const tenantId = getTenantId(req);
  const batch = batches.find(b => b.tenantId === tenantId && b.id === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found' });
  batch.status = 'Quarantined';
  logActivity('Inventory Staff', 'Batch Quarantined', `Batch ${batch.batchNumber} quarantined for vendor return`, 'Batch & Expiry');
  persistStore();
  res.json({ success: true, message: `Batch ${batch.batchNumber} has been safely marked as quarantined` });
});

// -------------------------------------------------------------
// 7. INVENTORY MANAGEMENT (TENANT-ISOLATED)
// -------------------------------------------------------------
app.post('/api/inventory/adjust', (req, res) => {
  const tenantId = getTenantId(req);
  const { batchId, medicineId, adjustmentQty, reason, remarks, notes } = req.body;
  let batch = null;

  if (batchId) {
    batch = batches.find(b => b.tenantId === tenantId && b.id === batchId);
  } else if (medicineId) {
    batch = batches.find(b => b.tenantId === tenantId && b.medicineId === medicineId);
    if (!batch) {
      const med = medicines.find(m => m.tenantId === tenantId && m.id === medicineId);
      if (med) {
        batch = {
          id: `BAT-${Date.now().toString().slice(-5)}`,
          tenantId,
          medicineId: med.id,
          batchNumber: `BAT${Date.now().toString().slice(-4)}`,
          mfgDate: new Date().toISOString().split('T')[0],
          expiryDate: '2028-12-31',
          quantity: 0,
          purchasePrice: med.purchasePrice || 0,
          mrp: med.mrp || 0,
          branchId: 'BR-001',
          status: 'Safe'
        };
        batches.push(batch);
      }
    }
  }

  if (!batch) return res.status(404).json({ error: 'Batch or medicine not found' });

  const oldQty = batch.quantity;
  batch.quantity = Math.max(0, batch.quantity + Number(adjustmentQty));

  logActivity('Inventory Staff', 'Stock Adjustment', `Batch ${batch.batchNumber}: changed from ${oldQty} to ${batch.quantity} (${reason || remarks || notes || 'Physical Audit'})`, 'Inventory');
  persistStore();

  // Return updated batch and overall medicine currentStock
  const medBatches = batches.filter(b => b.tenantId === tenantId && b.medicineId === batch.medicineId);
  const totalStock = medBatches.reduce((s, b) => s + b.quantity, 0);

  res.json({
    success: true,
    batch,
    previous: oldQty,
    current: batch.quantity,
    totalStock
  });
});

app.post('/api/inventory/transfer', (req, res) => {
  const tenantId = getTenantId(req);
  const { medicineId, targetBranchId = 'BR-002', quantity, notes } = req.body;
  const qty = Number(quantity);
  if (qty <= 0) return res.status(400).json({ error: 'Quantity must be greater than zero' });

  const medBatches = batches.filter(b => b.tenantId === tenantId && b.medicineId === medicineId);
  const totalAvailable = medBatches.reduce((s, b) => s + b.quantity, 0);
  if (totalAvailable < qty) {
    return res.status(400).json({ error: `Insufficient stock! Only ${totalAvailable} units available.` });
  }

  // Deduct from batches FIFO
  let remaining = qty;
  for (const b of medBatches) {
    if (remaining <= 0) break;
    const deduct = Math.min(b.quantity, remaining);
    b.quantity -= deduct;
    remaining -= deduct;
  }

  const med = medicines.find(m => m.tenantId === tenantId && m.id === medicineId);
  logActivity('Inventory Staff', 'Branch Transfer', `Transferred ${qty} units of ${med?.name || medicineId} to ${targetBranchId}`, 'Inventory');
  persistStore();

  const newTotalStock = medBatches.reduce((s, b) => s + b.quantity, 0);
  res.json({
    success: true,
    transferred: qty,
    remainingStock: newTotalStock,
    targetBranchId,
    message: `Successfully transferred ${qty} units of ${med?.name || 'Medicine'} to ${targetBranchId}`
  });
});

// -------------------------------------------------------------
// 8. CUSTOMERS, DOCTORS & SUPPLIERS (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/customers/search', (req, res) => {
  const tenantId = getTenantId(req);
  const q = (req.query.q || '').trim().toLowerCase();
  const tenantCustomers = customers.filter(c => c.tenantId === tenantId);
  if (!q) {
    return res.json(tenantCustomers.slice(0, 30));
  }
  const cleanQ = q.replace(/[^0-9a-z]/gi, '');
  const filtered = tenantCustomers.filter(c => {
    const name = (c.name || '').toLowerCase();
    const phone = (c.phone || '').replace(/[^0-9]/g, '');
    const id = (c.id || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    return name.includes(q) || (cleanQ.length >= 2 && phone.includes(cleanQ)) || id.includes(q) || email.includes(q);
  });
  res.json(filtered);
});

app.get('/api/customers', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(customers.filter(c => c.tenantId === tenantId));
});

app.post('/api/customers', (req, res) => {
  const tenantId = getTenantId(req);
  const newCust = {
    id: `CUST-${Date.now().toString().slice(-4)}`,
    tenantId,
    customerType: req.body.customerType || 'Regular',
    creditLimit: req.body.creditLimit || 5000,
    ...req.body,
    outstandingBalance: 0
  };
  customers.push(newCust);
  persistStore();
  res.status(201).json(newCust);
});

// DOCTORS DIRECTORY & REAL-TIME SEARCH (TENANT-ISOLATED)
app.get('/api/doctors/search', (req, res) => {
  const tenantId = getTenantId(req);
  const q = (req.query.q || '').trim().toLowerCase();
  const tenantDoctors = doctors.filter(d => d.tenantId === tenantId);
  if (!q) {
    return res.json(tenantDoctors);
  }
  const filtered = tenantDoctors.filter(d => {
    const name = (d.name || '').toLowerCase();
    const regNo = (d.regNo || '').toLowerCase();
    const spec = (d.specialization || '').toLowerCase();
    const clinic = (d.clinicAddress || '').toLowerCase();
    return name.includes(q) || regNo.includes(q) || spec.includes(q) || clinic.includes(q);
  });
  res.json(filtered);
});

app.get('/api/doctors', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(doctors.filter(d => d.tenantId === tenantId));
});

app.post('/api/doctors', (req, res) => {
  const tenantId = getTenantId(req);
  const newDoc = {
    id: `DOC-${Date.now().toString().slice(-4)}`,
    tenantId,
    name: req.body.name || 'Dr. Unknown',
    phone: req.body.phone || '',
    email: req.body.email || '',
    regNo: req.body.regNo || '',
    specialization: req.body.specialization || 'General Practitioner',
    clinicAddress: req.body.clinicAddress || ''
  };
  doctors.push(newDoc);
  persistStore();
  res.status(201).json(newDoc);
});

app.get('/api/suppliers', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(suppliers.filter(s => s.tenantId === tenantId));
});

app.post('/api/suppliers', (req, res) => {
  const tenantId = getTenantId(req);
  const newSupp = {
    id: `SUP-${Date.now().toString().slice(-4)}`,
    tenantId,
    ...req.body,
    outstandingPayables: Number(req.body.outstandingPayables) || 0
  };
  suppliers.push(newSupp);
  persistStore();
  res.status(201).json(newSupp);
});

app.put('/api/suppliers/:id', (req, res) => {
  const tenantId = getTenantId(req);
  const index = suppliers.findIndex(s => s.tenantId === tenantId && s.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Supplier not found' });

  suppliers[index] = {
    ...suppliers[index],
    ...req.body,
    id: suppliers[index].id,
    tenantId
  };
  persistStore();
  res.json(suppliers[index]);
});

app.delete('/api/suppliers/:id', (req, res) => {
  const tenantId = getTenantId(req);
  const index = suppliers.findIndex(s => s.tenantId === tenantId && s.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Supplier not found' });

  suppliers.splice(index, 1);
  persistStore();
  res.json({ success: true, message: 'Supplier removed successfully' });
});

app.get('/api/suppliers/:id/payments', (req, res) => {
  const tenantId = getTenantId(req);
  const history = supplierPayments.filter(p => p.tenantId === tenantId && p.supplierId === req.params.id);
  res.json(history);
});

app.post('/api/suppliers/:id/payments', (req, res) => {
  const tenantId = getTenantId(req);
  const supp = suppliers.find(s => s.tenantId === tenantId && s.id === req.params.id);
  if (!supp) return res.status(404).json({ error: 'Supplier not found' });

  const { amount, paymentMode = 'NEFT / RTGS', referenceNumber = '', notes = '' } = req.body;
  const payAmt = Number(amount) || 0;
  if (payAmt <= 0) return res.status(400).json({ error: 'Valid payment amount is required' });

  supp.outstandingPayables = Math.max(0, (Number(supp.outstandingPayables) || 0) - payAmt);

  const paymentRecord = {
    id: `PAY-SUP-${Date.now().toString().slice(-4)}`,
    tenantId,
    supplierId: supp.id,
    supplierName: supp.name,
    amount: payAmt,
    paymentDate: new Date().toISOString(),
    paymentMode,
    referenceNumber: referenceNumber || `REF-${Date.now().toString().slice(-6)}`,
    notes
  };

  supplierPayments.unshift(paymentRecord);
  logActivity('Accounts Staff', 'Supplier Payment Recorded', `Paid ₹${payAmt.toFixed(2)} to ${supp.name} via ${paymentMode} (Ref: ${paymentRecord.referenceNumber})`, 'Accounts Payable');
  persistStore();

  res.json({
    success: true,
    message: `Payment of ₹${payAmt.toFixed(2)} recorded for ${supp.name}.`,
    newOutstanding: supp.outstandingPayables,
    payment: paymentRecord
  });
});

// -------------------------------------------------------------
// 8.4 B2B PURCHASE ORDERS & DIRECT SUPPLIER DESK (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/purchase-orders', (req, res) => {
  const tenantId = getTenantId(req);
  const { supplierId, status } = req.query;
  let filtered = purchaseOrders.filter(p => p.tenantId === tenantId);
  if (supplierId) filtered = filtered.filter(p => p.supplierId === supplierId);
  if (status) filtered = filtered.filter(p => p.status === status);
  res.json(filtered);
});

app.post('/api/purchase-orders', (req, res) => {
  const tenantId = getTenantId(req);
  const {
    supplierId,
    supplierName,
    supplierGstin,
    supplierPhone,
    supplierEmail,
    expectedDeliveryDate,
    paymentTerms = '30 Days Net',
    notes = '',
    items = [],
    autoConfirm = false
  } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'Purchase order must have at least one line item' });
  }

  // Calculate totals
  let subtotal = 0;
  let totalGst = 0;
  const processedItems = items.map((item, idx) => {
    const qty = Number(item.quantity) || 1;
    const freeQty = Number(item.freeQuantity || item.freeQty) || 0;
    const price = Number(item.purchasePrice || item.rate) || 100;
    const mrp = Number(item.mrp) || (price * 1.25);
    const gstRate = Number(item.gstRate || item.gstPercent) || 12;
    const lineBase = qty * price;
    const lineGst = lineBase * (gstRate / 100);
    subtotal += lineBase;
    totalGst += lineGst;

    return {
      medicineId: item.medicineId || `MED-ORD-${idx + 1}`,
      medicineName: item.medicineName || item.name || 'Medicine Formulation',
      batchNumber: item.batchNumber || `BAT-${Date.now().toString().slice(-4)}${idx + 1}`,
      mfgDate: item.mfgDate || new Date().toISOString().slice(0, 10),
      expiryDate: item.expiryDate || '2028-12-31',
      quantity: qty,
      freeQuantity: freeQty,
      purchasePrice: price,
      mrp: mrp,
      gstRate: gstRate,
      amount: Math.round((lineBase + lineGst) * 100) / 100
    };
  });

  const grandTotal = Math.round((subtotal + totalGst) * 100) / 100;

  const newOrder = {
    id: `PO-${Date.now().toString().slice(-4)}`,
    orderNumber: `PO/SSM/26/${Date.now().toString().slice(-4)}`,
    tenantId,
    storeName: 'Sai Samarth Medical & General Stores',
    supplierId: supplierId || 'SUP-001',
    supplierName: supplierName || 'Pharma Distributor',
    supplierGstin: supplierGstin || '29AABCM8234M1Z5',
    supplierPhone: supplierPhone || '+91 98860 12345',
    supplierEmail: supplierEmail || 'orders@pharma.in',
    orderDate: new Date().toISOString(),
    expectedDeliveryDate: expectedDeliveryDate || new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    status: autoConfirm ? 'DISPATCHED' : 'SENT_TO_SUPPLIER',
    supplierInvoiceNumber: autoConfirm ? `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}` : '',
    invoiceDate: autoConfirm ? new Date().toISOString().slice(0, 10) : '',
    eWayBillNumber: autoConfirm ? `241098234${Math.floor(100 + Math.random() * 900)}` : '',
    transporter: autoConfirm ? 'Apex Express Logistics (MH-12-RN-9988)' : '',
    paymentTerms,
    notes,
    taxableAmount: Math.round(subtotal * 100) / 100,
    gstAmount: Math.round(totalGst * 100) / 100,
    totalAmount: grandTotal,
    items: processedItems
  };

  purchaseOrders.unshift(newOrder);
  logActivity('Store Pharmacist', 'B2B Purchase Order Sent', `Created Purchase Order #${newOrder.orderNumber} to ${newOrder.supplierName} (₹${grandTotal.toFixed(2)})`, 'Purchases');
  persistStore();

  res.status(201).json({
    success: true,
    order: newOrder,
    message: `Purchase Order #${newOrder.orderNumber} sent successfully to ${newOrder.supplierName}.`
  });
});

app.post('/api/purchase-orders/:id/dispatch', (req, res) => {
  const tenantId = getTenantId(req);
  const po = purchaseOrders.find(p => p.tenantId === tenantId && (p.id === req.params.id || p.orderNumber === req.params.id));
  if (!po) return res.status(404).json({ error: 'Purchase Order not found' });

  const {
    supplierInvoiceNumber = `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}`,
    eWayBillNumber = `241098234${Math.floor(100 + Math.random() * 900)}`,
    transporter = 'Apex Express Logistics (MH-12-RN-9988)',
    invoiceDate = new Date().toISOString().slice(0, 10)
  } = req.body;

  po.status = 'DISPATCHED';
  po.supplierInvoiceNumber = supplierInvoiceNumber;
  po.eWayBillNumber = eWayBillNumber;
  po.transporter = transporter;
  po.invoiceDate = invoiceDate;
  po.dispatchedAt = new Date().toISOString();

  logActivity('Supplier B2B Desk', 'Supplier Dispatched Order', `Supplier ${po.supplierName} generated Tax Invoice #${po.supplierInvoiceNumber} with e-Way Bill #${po.eWayBillNumber} for PO #${po.orderNumber}`, 'Purchases');
  persistStore();

  res.json({
    success: true,
    order: po,
    message: `Tax Invoice #${po.supplierInvoiceNumber} generated & goods dispatched by supplier.`
  });
});

app.post('/api/purchase-orders/:id/inward', (req, res) => {
  const tenantId = getTenantId(req);
  const po = purchaseOrders.find(p => p.tenantId === tenantId && (p.id === req.params.id || p.orderNumber === req.params.id));
  if (!po) return res.status(404).json({ error: 'Purchase Order not found' });

  if (po.status === 'INWARDED_COMPLETED') {
    return res.status(400).json({ error: 'This order has already been inwarded into store inventory.' });
  }

  const receivedBy = req.body.receivedBy || 'Store Pharmacist In-Charge';
  const grnNumber = req.body.grnNumber || `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const invoiceNumber = po.supplierInvoiceNumber || req.body.invoiceNumber || `INV/SUP/${Date.now().toString().slice(-4)}`;
  const invoiceDate = po.invoiceDate || req.body.invoiceDate || new Date().toISOString().slice(0, 10);

  // 1. Create Purchase Entry / GRN record
  const newPurchase = {
    id: `PUR-${Date.now().toString().slice(-4)}`,
    tenantId,
    grnNumber,
    invoiceNumber,
    invoiceDate,
    supplierId: po.supplierId,
    supplierName: po.supplierName,
    supplierGstin: po.supplierGstin || '29AABCM8234M1Z5',
    totalAmount: po.totalAmount,
    taxableAmount: po.taxableAmount,
    gstAmount: po.gstAmount,
    paymentStatus: req.body.paymentStatus || 'Pending',
    itemCount: po.items.length,
    receivedBy,
    items: po.items
  };
  purchases.unshift(newPurchase);

  // 2. Auto-Inward stock into medicines and batches
  let totalUnitsInwarded = 0;
  po.items.forEach(item => {
    const medName = (item.medicineName || item.name || '').trim();
    const qty = Number(item.quantity) || 0;
    const freeQty = Number(item.freeQuantity || item.freeQty) || 0;
    const totalInwardQty = qty + freeQty;
    totalUnitsInwarded += totalInwardQty;

    // Check or create medicine
    let med = medicines.find(m => m.tenantId === tenantId && (
      (item.medicineId && m.id === item.medicineId) ||
      (medName && m.name.toLowerCase() === medName.toLowerCase())
    ));

    if (!med && medName) {
      med = {
        id: item.medicineId || `MED-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
        tenantId,
        name: medName,
        category: item.category || 'Tablets / Capsules',
        composition: item.composition || item.genericName || 'Standard Formulation',
        hsnCode: item.hsnCode || '30049099',
        prescriptionCategory: item.prescriptionCategory || 'Schedule H',
        manufacturer: item.manufacturer || po.supplierName,
        mrp: Number(item.mrp) || (Number(item.purchasePrice || item.rate) * 1.25) || 100,
        rate: Number(item.purchasePrice || item.rate) || 80,
        gstPercent: Number(item.gstRate || item.gstPercent) || 12,
        discountPercent: 0,
        rackNumber: item.rackNumber || 'Rack A-1',
        totalStock: totalInwardQty
      };
      medicines.push(med);
    } else if (med) {
      med.totalStock = (Number(med.totalStock) || 0) + totalInwardQty;
      if (item.mrp) med.mrp = Number(item.mrp);
      if (item.purchasePrice || item.rate) med.rate = Number(item.purchasePrice || item.rate);
      if (item.gstRate || item.gstPercent) med.gstPercent = Number(item.gstRate || item.gstPercent);
    }

    const assignedMedId = med ? med.id : (item.medicineId || `MED-${Date.now().toString().slice(-4)}`);

    // Inward into batches
    const itemBatchNum = (item.batchNumber || `BAT-${Date.now().toString().slice(-4)}`).toUpperCase();
    let existingBatch = batches.find(b => b.tenantId === tenantId && b.batchNumber === itemBatchNum && b.medicineId === assignedMedId);
    if (!existingBatch) {
      existingBatch = batches.find(b => b.tenantId === tenantId && b.batchNumber === itemBatchNum);
    }

    if (existingBatch) {
      existingBatch.quantity += totalInwardQty;
      if (item.purchasePrice || item.rate) existingBatch.purchasePrice = Number(item.purchasePrice || item.rate);
      if (item.mrp) existingBatch.mrp = Number(item.mrp);
      existingBatch.status = 'Safe';
    } else {
      batches.unshift({
        id: `BAT-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
        tenantId,
        medicineId: assignedMedId,
        batchNumber: itemBatchNum,
        mfgDate: item.mfgDate || new Date().toISOString().slice(0, 10),
        expiryDate: item.expiryDate || '2028-12-31',
        quantity: totalInwardQty,
        purchasePrice: Number(item.purchasePrice || item.rate) || 0,
        mrp: Number(item.mrp) || (Number(item.purchasePrice || item.rate) * 1.25) || 100,
        branchId: 'BR-001',
        status: 'Safe'
      });
    }
  });

  // 3. Increment supplier outstanding payables
  const supp = suppliers.find(s => s.tenantId === tenantId && (s.id === po.supplierId || s.name === po.supplierName));
  if (supp && newPurchase.paymentStatus !== 'Paid') {
    supp.outstandingPayables = (Number(supp.outstandingPayables) || 0) + Number(po.totalAmount);
  }

  // 4. Update PO status
  po.status = 'INWARDED_COMPLETED';
  po.inwardedAt = new Date().toISOString();
  po.inwardedBy = receivedBy;
  po.grnNumber = grnNumber;

  logActivity(receivedBy, 'B2B Stock Auto-Inward', `Auto-inwarded ${totalUnitsInwarded} units from PO #${po.orderNumber} (Supplier: ${po.supplierName}, GRN: #${grnNumber}) into inventory`, 'Purchases & Inventory');

  persistStore();

  res.json({
    success: true,
    message: `Stock auto-updated in system! Inwarded ${totalUnitsInwarded} units across ${po.items.length} medicines into inventory.`,
    grnNumber,
    inwardedAt: po.inwardedAt,
    purchase: newPurchase,
    purchaseOrder: po
  });
});

app.patch('/api/purchase-orders/:id/cancel', (req, res) => {
  const tenantId = getTenantId(req);
  const po = purchaseOrders.find(p => p.tenantId === tenantId && (p.id === req.params.id || p.orderNumber === req.params.id));
  if (!po) return res.status(404).json({ error: 'Purchase Order not found' });

  if (po.status === 'INWARDED_COMPLETED') {
    return res.status(400).json({ error: 'Cannot cancel an order that has already been inwarded into stock.' });
  }

  po.status = 'CANCELLED';
  po.cancelledAt = new Date().toISOString();
  logActivity('Store Chemist', 'Purchase Order Cancelled', `Cancelled PO #${po.orderNumber} to ${po.supplierName}`, 'Purchases');
  persistStore();

  res.json({ success: true, message: `PO #${po.orderNumber} cancelled.`, order: po });
});

// -------------------------------------------------------------
// 8.4.1 DISTRIBUTOR HANDSHAKE, LIVE CATALOG & WHOLESALE RATES
// -------------------------------------------------------------
app.get('/api/distributor/connections', (req, res) => {
  const tenantId = getTenantId(req);
  const conns = distributorConnections.filter(c => c.retailerTenantId === tenantId);
  res.json(conns);
});

app.post('/api/distributor/connect', (req, res) => {
  const tenantId = getTenantId(req);
  const {
    distributorCodeOrId,
    storeName,
    retailerGstin,
    ownerName,
    phone,
    email,
    address,
    dlNo,
    autoAccept = false
  } = req.body;

  if (!distributorCodeOrId) return res.status(400).json({ error: 'Distributor ID or Code is required' });

  // Find matching supplier / distributor
  const supp = suppliers.find(s =>
    s.id.toLowerCase() === distributorCodeOrId.toLowerCase() ||
    (s.distributorCode && s.distributorCode.toLowerCase() === distributorCodeOrId.toLowerCase()) ||
    (s.name && s.name.toLowerCase().includes(distributorCodeOrId.toLowerCase()))
  );

  const targetId = supp ? supp.id : distributorCodeOrId.toUpperCase();
  const targetName = supp ? supp.name : `MedSource Pharma Distributors Pvt Ltd`;
  const targetCode = supp ? (supp.distributorCode || `DIST-${supp.id}`) : distributorCodeOrId.toUpperCase();

  // Check if existing connection
  let existing = distributorConnections.find(c => c.retailerTenantId === tenantId && (c.distributorId === targetId || c.distributorCode === targetCode));
  if (existing) {
    if (autoAccept && existing.status !== 'CONNECTED') {
      existing.status = 'CONNECTED';
      existing.connectedAt = new Date().toISOString();
      persistStore();
    }
    return res.json({ success: true, connection: existing, message: `Connected to ${targetName}.` });
  }

  const newConn = {
    id: `CONN-${Date.now().toString().slice(-4)}`,
    retailerTenantId: tenantId,
    retailerStoreName: storeName || 'Sai Samarth Medical & General Stores',
    ownerName: ownerName || 'Dr. Ramesh Patil',
    phone: phone || '+91 98860 12345',
    email: email || 'admin@pharmaseven.com',
    address: address || 'Shop 4, Shanti Nagar, MG Road, Pune 411001',
    dlNo: dlNo || 'DL-20-MH-7890, DL-21-MH-7891',
    retailerGstin: retailerGstin || '27AABCS1429K1Z5',
    distributorId: targetId,
    distributorName: targetName,
    distributorCode: targetCode,
    status: autoAccept ? 'CONNECTED' : 'PENDING_APPROVAL',
    connectedAt: autoAccept ? new Date().toISOString() : null,
    requestedAt: new Date().toISOString(),
    creditLimit: 150000,
    creditDays: 30
  };

  distributorConnections.unshift(newConn);
  logActivity('Chemist Admin', 'Distributor Partner Request', `Sent connection request to Distributor ${targetName} (${targetCode})`, 'Suppliers');
  persistStore();

  res.status(201).json({
    success: true,
    connection: newConn,
    message: autoAccept
      ? `Partner Handshake Verified! Connected to ${targetName}.`
      : `Connection request sent to ${targetName}. Request is now awaiting Wholesaler approval.`
  });
});

app.post('/api/distributor/accept-connection', (req, res) => {
  const { connectionId, creditLimit = 150000, creditDays = 30 } = req.body;
  const conn = distributorConnections.find(c => c.id === connectionId);
  if (!conn) return res.status(404).json({ error: 'Connection request not found' });

  conn.status = 'CONNECTED';
  conn.connectedAt = new Date().toISOString();
  conn.creditLimit = Number(creditLimit);
  conn.creditDays = Number(creditDays);

  logActivity('Distributor Desk', 'Retailer Request Accepted', `Accepted partnership with ${conn.retailerStoreName} (Credit Limit: ₹${conn.creditLimit})`, 'Wholesale B2B');
  persistStore();

  res.json({ success: true, connection: conn, message: `Connection accepted for ${conn.retailerStoreName}.` });
});

app.get('/api/distributor/:id/catalog', (req, res) => {
  const distId = req.params.id;
  let items = distributorCatalogs[distId];
  if (!items) {
    items = distributorCatalogs['SUP-001'] || [];
  }
  res.json(items);
});

app.put('/api/distributor/:id/catalog/:itemId', (req, res) => {
  const { id: distId, itemId } = req.params;
  const { wholesaleRate, stockStrips, scheme } = req.body;

  let items = distributorCatalogs[distId];
  if (!items) items = distributorCatalogs['SUP-001'] || [];

  const item = items.find(i => i.id === itemId || i.name.toLowerCase() === itemId.toLowerCase());
  if (!item) return res.status(404).json({ error: 'Distributor product not found' });

  if (wholesaleRate !== undefined) item.wholesaleRate = Number(wholesaleRate);
  if (stockStrips !== undefined) {
    item.stockStrips = Number(stockStrips);
    item.stockBoxes = Math.floor(item.stockStrips / 10);
  }
  if (scheme !== undefined) item.scheme = scheme;
  item.updatedAt = new Date().toISOString();

  logActivity('Distributor Admin', 'Wholesale Rate Updated', `Distributor updated rate of ${item.name} to ₹${item.wholesaleRate.toFixed(2)} (Stock: ${item.stockStrips} strips)`, 'Distributor Desk');
  persistStore();

  res.json({ success: true, item, message: `Rate for ${item.name} updated to ₹${item.wholesaleRate.toFixed(2)}.` });
});

app.get('/api/distributor/all-catalogs', (req, res) => {
  const all = Object.values(distributorCatalogs).flat();
  res.json(all);
});

// -------------------------------------------------------------
// 8.4.2 DISTRIBUTOR & B2B ENTERPRISE ERP SUITE
// -------------------------------------------------------------

const distributorWarehouses = [
  {
    id: 'WH-01',
    code: 'WH-BLR-01',
    warehouseCode: 'WH-BLR-01',
    name: 'Peenya Central Distribution Depot',
    capacitySqFt: 15000,
    managerName: 'Rajesh Sharma',
    managerPhone: '+91 98860 11223',
    address: 'Plot 45, 2nd Stage, Peenya Industrial Area',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560058',
    temperatureZone: 'Cold-Chain (2°C - 8°C Active)',
    fssaiLicense: 'FSSAI-11223344556677',
    status: 'OPERATIONAL'
  },
  {
    id: 'WH-02',
    code: 'WH-BLR-02',
    warehouseCode: 'WH-BLR-02',
    name: 'Electronic City Regional Depot',
    capacitySqFt: 8500,
    managerName: 'Suresh Hegde',
    managerPhone: '+91 98860 33445',
    address: 'Warehouse 4, Electronic City Phase 1',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560100',
    temperatureZone: 'Ambient Controlled (20°C - 25°C)',
    fssaiLicense: 'FSSAI-22334455667788',
    status: 'OPERATIONAL'
  }
];

const distributorSalesmen = [
  {
    id: 'SM-01',
    name: 'Prakash Rao',
    routeArea: 'Zone 1 - Peenya & Yeshwanthpur Route',
    phone: '+91 98860 55667',
    commissionPercent: 2.5,
    targetMonthlySales: 800000,
    currentSales: 645000,
    assignedChemists: 28
  },
  {
    id: 'SM-02',
    name: 'Mahesh Kulkarni',
    routeArea: 'Zone 2 - Jayanagar & BTM Layout',
    phone: '+91 98860 77889',
    commissionPercent: 2.5,
    targetMonthlySales: 750000,
    currentSales: 580000,
    assignedChemists: 24
  },
  {
    id: 'SM-03',
    name: 'Nitin Shinde',
    routeArea: 'Zone 3 - Whitefield & Indiranagar',
    phone: '+91 98860 88990',
    commissionPercent: 2.5,
    targetMonthlySales: 900000,
    currentSales: 720000,
    assignedChemists: 32
  },
  {
    id: 'SM-04',
    name: 'Vikram Singh',
    routeArea: 'Zone 4 - Malleshwaram & Rajajinagar',
    phone: '+91 98860 99001',
    commissionPercent: 2.5,
    targetMonthlySales: 700000,
    currentSales: 610000,
    assignedChemists: 22
  }
];

const distributorSchemes = [
  {
    id: 'SCH-01',
    title: 'Antibiotics Monsoon Bonanza',
    applicableProduct: 'Augmentin 625 Duo Tablet',
    slab: '10 + 1 Free',
    discountBonus: '10% Free Bonus Units',
    validTill: '2027-12-31',
    status: 'ACTIVE'
  },
  {
    id: 'SCH-02',
    title: 'Gastro Fast-Movers Scheme',
    applicableProduct: 'Pan-D Capsule',
    slab: '10 + 1 Free',
    discountBonus: '10% Free Bonus Units',
    validTill: '2027-12-31',
    status: 'ACTIVE'
  },
  {
    id: 'SCH-03',
    title: 'Analgesic Bulk Volume Incentive',
    applicableProduct: 'Dolo 650 Tablet',
    slab: '20 + 2 Free',
    discountBonus: '10% Free Stock + 2% Cash Discount for 7 Days settlement',
    validTill: '2027-12-31',
    status: 'ACTIVE'
  }
];

app.get('/api/distributor/dashboard', (req, res) => {
  const totalOrders = purchaseOrders.length;
  const pendingOrders = purchaseOrders.filter(p => p.status === 'SENT_TO_SUPPLIER' || p.status === 'PLACED').length;
  const confirmedOrders = purchaseOrders.filter(p => p.status === 'ACCEPTED').length;
  const dispatchedOrders = purchaseOrders.filter(p => p.status === 'DISPATCHED' || p.status === 'INVOICED').length;
  const deliveredOrders = purchaseOrders.filter(p => p.status === 'INWARDED_COMPLETED').length;

  const totalSalesVal = purchaseOrders.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
  const totalReceivables = connectedRetailerList.reduce((sum, r) => sum + (Number(r.outstandingBalance) || 0), 0);
  const totalCreditLimit = connectedRetailerList.reduce((sum, r) => sum + (Number(r.creditLimit) || 0), 0);

  const catalogItems = distributorCatalogs['SUP-001'] || [];
  const totalUnits = catalogItems.reduce((sum, i) => sum + (Number(i.stockStrips) || 0), 0);
  const stockValuation = catalogItems.reduce((sum, i) => sum + ((Number(i.stockStrips) || 0) * (Number(i.wholesaleRate) || 0)), 0);

  res.json({
    kpis: {
      todaySales: totalSalesVal > 0 ? totalSalesVal : 83567.00,
      monthlySales: (totalSalesVal * 2.5) || 198450.00,
      totalSales: totalSalesVal || 83567.00,
      totalPurchases: Math.round(totalSalesVal * 0.78) || 62675.00,
      estimatedGrossProfit: Math.round(totalSalesVal * 0.22) || 20892.00,
      orders: {
        total: totalOrders || 3,
        pending: pendingOrders,
        confirmed: confirmedOrders,
        dispatched: dispatchedOrders,
        delivered: deliveredOrders
      },
      retailers: {
        activeCount: connectedRetailerList.length,
        outstandingReceivables: totalReceivables,
        totalCreditLimit: totalCreditLimit
      },
      inventory: {
        totalProducts: catalogItems.length || 10,
        totalBatches: 24,
        availableStockUnits: totalUnits || 4850,
        lowStockProducts: 0,
        nearExpiryBatches: 0,
        stockValuation: Math.round(stockValuation) || 845000
      },
      warehousesCount: distributorWarehouses.length
    }
  });
});

app.get('/api/distributor/profile', (req, res) => {
  res.json({
    tenant: {
      id: 'TNT-WHOLESALE-002',
      businessName: 'MedSource Pharma Distributors Pvt Ltd',
      gstin: '29AABCM8234M1Z5',
      phone: '+91 98860 12345',
      email: 'wholesale@pharmaseven.com',
      address: 'Plot 45, Peenya Industrial Area 2nd Stage, Bengaluru - 560058',
      city: 'Bengaluru',
      state: 'Karnataka'
    },
    profile: {
      businessId: 'DIST-29-MEDSOURCE',
      wholesaleDlNo20B: '20B-KA-BLR-7821',
      wholesaleDlNo21B: '21B-KA-BLR-7822',
      foodDrugLicense: 'FSSAI-11223344556677',
      taxRegType: 'Regular GST Wholesale',
      depots: distributorWarehouses.length,
      fieldReps: distributorSalesmen.length
    }
  });
});

app.get('/api/distributor/orders', (req, res) => {
  const mapped = purchaseOrders.map(po => {
    let mappedStatus = 'PLACED';
    if (po.status === 'SENT_TO_SUPPLIER') mappedStatus = 'PLACED';
    else if (po.status === 'ACCEPTED') mappedStatus = 'ACCEPTED';
    else if (po.status === 'INVOICED') mappedStatus = 'INVOICED';
    else if (po.status === 'DISPATCHED') mappedStatus = 'DISPATCHED';
    else if (po.status === 'INWARDED_COMPLETED') mappedStatus = 'GRN_VERIFIED';
    else mappedStatus = po.status;

    return {
      id: po.id,
      orderNumber: po.orderNumber,
      retailerTenantId: po.tenantId || 'TNT-RETAIL-001',
      retailerName: po.storeName || 'Sai Samarth Medical & General Stores',
      retailerPhone: po.supplierPhone || '+91 98765 43210',
      retailerAddress: 'Shop 4, Shanti Nagar, MG Road, Bengaluru 560001',
      retailerGstin: '29AABCS1429K1Z5',
      orderDate: po.orderDate,
      expectedDeliveryDate: po.expectedDeliveryDate,
      paymentTerms: po.paymentTerms || '30 Days Net',
      status: mappedStatus,
      invoiceNumber: po.supplierInvoiceNumber || '',
      invoiceDate: po.invoiceDate || '',
      eWayBillNumber: po.eWayBillNumber || '',
      transporterName: po.transporter ? po.transporter.split('(')[0].trim() : 'Apex Express Logistics',
      vehicleNumber: po.transporter && po.transporter.includes('(') ? po.transporter.replace(/.*\((.*)\).*/, '$1') : 'MH-12-RN-9988',
      lrNumber: po.lrNumber || (po.eWayBillNumber ? `LR-${po.eWayBillNumber.slice(-5)}` : ''),
      totalAmount: po.totalAmount,
      taxAmount: po.gstAmount || Math.round(po.totalAmount * 0.12 * 100) / 100,
      subTotal: po.taxableAmount || (po.totalAmount - (po.gstAmount || 0)),
      notes: po.notes || '',
      items: (po.items || []).map(it => ({
        id: it.medicineId,
        name: it.medicineName || it.name,
        quantity: it.quantity,
        freeQty: it.freeQuantity || it.freeQty || 0,
        batchNumber: it.batchNumber || 'BAT-2026',
        rate: it.purchasePrice || it.rate,
        mrp: it.mrp || (it.purchasePrice ? it.purchasePrice * 1.3 : 200),
        gstPercent: it.gstRate || 12,
        amount: it.amount
      }))
    };
  });
  res.json(mapped);
});

app.put('/api/distributor/orders/:id/status', (req, res) => {
  const po = purchaseOrders.find(p => p.id === req.params.id || p.orderNumber === req.params.id);
  if (!po) return res.status(404).json({ error: 'Order not found' });
  const { status } = req.body;
  if (status === 'ACCEPTED') po.status = 'ACCEPTED';
  else if (status === 'DELIVERED') po.status = 'INWARDED_COMPLETED';
  else po.status = status;
  persistStore();
  res.json({ success: true, order: po, message: `Order status updated to ${status}` });
});

app.post('/api/distributor/orders/:id/generate-invoice', (req, res) => {
  const po = purchaseOrders.find(p => p.id === req.params.id || p.orderNumber === req.params.id);
  if (!po) return res.status(404).json({ error: 'Order not found' });
  po.supplierInvoiceNumber = `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}`;
  po.invoiceDate = new Date().toISOString().slice(0, 10);
  if (!po.eWayBillNumber) po.eWayBillNumber = `241098234${Math.floor(100 + Math.random() * 900)}`;
  po.status = 'INVOICED';
  persistStore();
  res.json({
    success: true,
    order: po,
    invoiceNumber: po.supplierInvoiceNumber,
    message: `Wholesale GST Invoice #${po.supplierInvoiceNumber} generated & e-Way bill issued!`
  });
});

app.post('/api/distributor/orders/:id/dispatch', (req, res) => {
  const po = purchaseOrders.find(p => p.id === req.params.id || p.orderNumber === req.params.id);
  if (!po) return res.status(404).json({ error: 'Order not found' });
  const {
    transporterName = 'Apex Express Logistics',
    vehicleNumber = 'MH-12-RN-9988',
    lrNumber = `LR-PUN-${Math.floor(10000 + Math.random() * 90000)}`
  } = req.body;

  po.transporter = `${transporterName} (${vehicleNumber})`;
  po.lrNumber = lrNumber;
  if (!po.eWayBillNumber) po.eWayBillNumber = `241098234${Math.floor(100 + Math.random() * 900)}`;
  if (!po.supplierInvoiceNumber) po.supplierInvoiceNumber = `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}`;
  po.invoiceDate = new Date().toISOString().slice(0, 10);
  po.status = 'DISPATCHED';
  po.dispatchedAt = new Date().toISOString();
  persistStore();

  res.json({
    success: true,
    order: po,
    message: `Order dispatched with ${transporterName} (${vehicleNumber}) - LR #${lrNumber}.`
  });
});

app.get('/api/distributor/retailers', (req, res) => {
  res.json(connectedRetailerList);
});

app.get('/api/distributor/retailers/search', (req, res) => {
  const query = (req.query.q || '').toLowerCase();
  const results = [
    ...connectedRetailerList.map(r => ({ ...r, connectionStatus: 'ACTIVE' })),
    {
      id: 'TNT-RETAIL-004',
      businessId: 'TNT-RETAIL-004',
      businessName: 'Wellness Forever Chemist',
      ownerName: 'Vikas Sharma',
      phone: '+91 98860 33221',
      connectionStatus: 'AVAILABLE'
    },
    {
      id: 'TNT-RETAIL-005',
      businessId: 'TNT-RETAIL-005',
      businessName: 'MedPlus Pharmacy & Health Hub',
      ownerName: 'Anand Verma',
      phone: '+91 98860 44556',
      connectionStatus: 'AVAILABLE'
    }
  ].filter(r =>
    r.businessName.toLowerCase().includes(query) ||
    r.businessId.toLowerCase().includes(query) ||
    r.phone.includes(query)
  );
  res.json(results);
});

app.post('/api/distributor/retailers/connect', (req, res) => {
  const { retailerTenantId, creditLimit = 150000, creditDays = 30 } = req.body;
  const newConn = {
    retailerId: retailerTenantId || `TNT-RETAIL-${Math.floor(100 + Math.random() * 900)}`,
    businessId: retailerTenantId || `TNT-RETAIL-${Math.floor(100 + Math.random() * 900)}`,
    businessName: 'New Retail Chemist Partner',
    ownerName: 'Verified Pharmacist',
    phone: '+91 98860 77112',
    email: 'chemist@pharma.in',
    address: 'Bengaluru, Karnataka',
    dlNo: 'DL-20-KA-1199, DL-21-KA-1198',
    gstin: '29AAACH1234F1Z8',
    creditLimit: Number(creditLimit),
    creditDays: Number(creditDays),
    outstandingBalance: 0,
    status: 'ACTIVE',
    lastOrderDate: new Date().toISOString().slice(0, 10)
  };
  connectedRetailerList.push(newConn);
  res.json({ success: true, retailer: newConn, message: 'B2B Retailer Connection established successfully!' });
});

// -------------------------------------------------------------
// B2B CHEMIST REGISTRATION & MANAGEMENT
// -------------------------------------------------------------
app.post('/api/distributor/retailers/register', (req, res) => {
  try {
    const {
      businessName,
      ownerName,
      phone,
      email,
      address,
      city = 'Pune',
      state = 'Maharashtra',
      pincode = '411037',
      dlNo,
      gstin,
      retailerTenantId,
      creditLimit = 150000,
      creditDays = 30
    } = req.body;

    if (!businessName || !phone) {
      return res.status(400).json({ error: 'Business name and mobile phone are required.' });
    }

    const assignedTenantId = (retailerTenantId && retailerTenantId.trim())
      ? retailerTenantId.trim().toUpperCase()
      : `TNT-RETAIL-${Math.floor(100 + Math.random() * 900)}`;

    // Check if retailer already exists by ID or GSTIN
    let existing = connectedRetailerList.find(r =>
      (r.retailerId && r.retailerId.toUpperCase() === assignedTenantId) ||
      (r.businessId && r.businessId.toUpperCase() === assignedTenantId) ||
      (r.gstin && gstin && r.gstin.trim().toLowerCase() === gstin.trim().toLowerCase())
    );

    if (existing) {
      existing.businessName = businessName;
      existing.ownerName = ownerName || existing.ownerName;
      existing.phone = phone || existing.phone;
      existing.email = email || existing.email;
      existing.address = address ? `${address}, ${city} - ${pincode}` : existing.address;
      existing.city = city || existing.city;
      existing.state = state || existing.state;
      existing.dlNo = dlNo || existing.dlNo;
      existing.gstin = gstin || existing.gstin;
      existing.creditLimit = Number(creditLimit);
      existing.creditDays = Number(creditDays);
      existing.status = 'ACTIVE';
      persistStore();
      return res.json({
        success: true,
        retailer: existing,
        message: `B2B Chemist profile for ${businessName} updated & active!`
      });
    }

    const newChemist = {
      retailerId: assignedTenantId,
      businessId: assignedTenantId,
      retailerTenantId: assignedTenantId,
      businessName,
      ownerName: ownerName || 'Licensed Pharmacist',
      phone,
      email: email || 'chemist@pharmaseven.in',
      address: `${address || 'Shop 1, Market Area'}, ${city} - ${pincode}`,
      city,
      state,
      dlNo: dlNo || '20B-MH-PUN-9912, 21B-MH-PUN-9913',
      gstin: gstin || '27AABCS1429K1Z5',
      creditLimit: Number(creditLimit),
      creditDays: Number(creditDays),
      outstandingBalance: 0,
      availableCredit: Number(creditLimit),
      status: 'ACTIVE',
      registeredAt: new Date().toISOString(),
      lastOrderDate: new Date().toISOString().slice(0, 10)
    };

    connectedRetailerList.unshift(newChemist);

    // Also sync into distributorConnections
    const existingConn = distributorConnections.find(c => c.retailerTenantId === assignedTenantId && c.distributorId === 'SUP-001');
    if (!existingConn) {
      distributorConnections.unshift({
        id: `CONN-${Date.now().toString().slice(-4)}`,
        retailerTenantId: assignedTenantId,
        retailerStoreName: businessName,
        retailerGstin: newChemist.gstin,
        distributorId: 'SUP-001',
        distributorName: 'MedSource Pharma Distributors Pvt Ltd',
        distributorCode: 'DIST-29-MEDSOURCE',
        status: 'CONNECTED',
        connectedAt: new Date().toISOString(),
        creditLimit: Number(creditLimit),
        creditDays: Number(creditDays)
      });
    }

    logActivity(
      'Wholesale Admin',
      'B2B Chemist Registered',
      `Registered partner: ${businessName} (${assignedTenantId}) with Credit Limit ₹${creditLimit}`,
      'Retail Chemist Network'
    );
    persistStore();

    res.status(201).json({
      success: true,
      retailer: newChemist,
      message: `B2B Chemist partner ${businessName} registered successfully! ID: ${assignedTenantId} paired for auto-inward.`
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register chemist', message: err.message });
  }
});

// B2B Chemist Full Transaction & Invoice History
app.get('/api/distributor/retailers/:id/history', (req, res) => {
  const { id } = req.params;
  const ret = connectedRetailerList.find(r =>
    r.retailerId === id ||
    r.businessId === id ||
    r.id === id ||
    (r.businessName && r.businessName.toLowerCase() === id.toLowerCase())
  );

  const retTenantId = ret?.retailerId || ret?.businessId || id;
  const retName = ret?.businessName || '';

  const retOrders = purchaseOrders.filter(po =>
    po.tenantId === retTenantId ||
    (po.storeName && retName && po.storeName.toLowerCase().includes(retName.toLowerCase())) ||
    (po.retailerTenantId && po.retailerTenantId === retTenantId)
  );

  const totalSpent = retOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const totalInvoices = retOrders.filter(o => o.supplierInvoiceNumber).length;

  res.json({
    retailer: ret,
    orders: retOrders,
    totalOrders: retOrders.length,
    totalInvoices,
    totalSpent,
    outstandingBalance: ret?.outstandingBalance || 0,
    creditLimit: ret?.creditLimit || 150000,
    availableCredit: Math.max(0, (ret?.creditLimit || 150000) - (ret?.outstandingBalance || 0))
  });
});

// -------------------------------------------------------------
// KHATABOOK / UDHAR BAHI-KHATA SUITE ENDPOINTS
// -------------------------------------------------------------
app.get('/api/distributor/retailers/:id/khatabook', (req, res) => {
  try {
    const { id } = req.params;
    const ret = connectedRetailerList.find(r =>
      r.retailerId === id ||
      r.businessId === id ||
      r.id === id ||
      (r.businessName && r.businessName.toLowerCase() === id.toLowerCase())
    );

    if (!ret) {
      return res.status(404).json({ error: 'Chemist partner not found' });
    }

    const retTenantId = ret.retailerId || ret.businessId || id;
    const retName = ret.businessName || '';

    // Invoices from purchaseOrders (Debits - B2B Invoices)
    const retOrders = purchaseOrders.filter(po =>
      po.tenantId === retTenantId ||
      (po.storeName && retName && po.storeName.toLowerCase().includes(retName.toLowerCase())) ||
      (po.retailerTenantId && po.retailerTenantId === retTenantId)
    );

    // Payments from retailerPayments (Credits - Payment Receipts)
    const retPayments = retailerPayments.filter(p =>
      p.retailerId === retTenantId ||
      p.retailerId === id
    );

    // Build unified ledger entries
    const entries = [];

    const knownInvoicesTotal = retOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const knownPaymentsTotal = retPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const currentOutstanding = Number(ret.outstandingBalance) || 0;
    const openingBal = Math.max(0, Math.round((currentOutstanding + knownPaymentsTotal - knownInvoicesTotal) * 100) / 100);

    if (openingBal > 0) {
      entries.push({
        id: `OP-${retTenantId}`,
        date: '2026-11-01',
        type: 'OPENING',
        title: 'Opening Credit Balance',
        refNumber: 'OPENING-BAL',
        mode: 'Bahi-Khata Ledger',
        debit: openingBal,
        credit: 0,
        notes: 'Carried forward from previous billing cycle'
      });
    }

    retOrders.forEach(o => {
      entries.push({
        id: o.id || `INV-${o.supplierInvoiceNumber}`,
        date: (o.invoiceDate || o.orderDate || '').slice(0, 10) || '2026-11-15',
        type: 'INVOICE',
        title: `Wholesale Tax Invoice (#${o.supplierInvoiceNumber || o.orderNumber})`,
        refNumber: o.supplierInvoiceNumber || o.orderNumber,
        mode: o.paymentTerms || 'CreditLedger',
        debit: Number(o.totalAmount) || 0,
        credit: 0,
        notes: o.notes || `${o.items?.length || 1} SKUs Dispatched`
      });
    });

    retPayments.forEach(p => {
      entries.push({
        id: p.id,
        date: (p.paymentDate || '').slice(0, 10) || '2026-11-15',
        type: 'PAYMENT',
        title: `Payment Received (${p.paymentMode})`,
        refNumber: p.receiptNumber || p.referenceNumber || 'REC-ONLINE',
        mode: p.paymentMode || 'Cash',
        debit: 0,
        credit: Number(p.amount) || 0,
        notes: p.notes || `Reference: ${p.referenceNumber || 'N/A'}`
      });
    });

    // Chronological order
    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Compute running balance
    let runningBalance = 0;
    const ledger = entries.map(entry => {
      runningBalance = runningBalance + entry.debit - entry.credit;
      return {
        ...entry,
        balance: Math.round(runningBalance * 100) / 100
      };
    });

    const totalDebit = entries.reduce((s, e) => s + e.debit, 0);
    const totalCredit = entries.reduce((s, e) => s + e.credit, 0);

    res.json({
      success: true,
      retailer: {
        ...ret,
        creditLimit: Number(ret.creditLimit || 150000),
        outstandingBalance: Number(ret.outstandingBalance || 0),
        availableCredit: Math.max(0, (Number(ret.creditLimit || 150000) - (Number(ret.outstandingBalance || 0))))
      },
      summary: {
        totalDebit: Math.round(totalDebit * 100) / 100,
        totalCredit: Math.round(totalCredit * 100) / 100,
        netOutstanding: Math.round((Number(ret.outstandingBalance || 0)) * 100) / 100,
        creditLimit: Number(ret.creditLimit || 150000),
        availableCredit: Math.max(0, (Number(ret.creditLimit || 150000) - (Number(ret.outstandingBalance || 0))))
      },
      ledger
    });
  } catch (error) {
    console.error('Khatabook fetch error:', error);
    res.status(500).json({ error: 'Failed to load Khatabook ledger', message: error.message });
  }
});

// Record Payment Received from Chemist Partner
app.post('/api/distributor/retailers/:id/payments', (req, res) => {
  try {
    const { id } = req.params;
    const {
      amount,
      paymentDate = new Date().toISOString().slice(0, 10),
      paymentMode = 'Cash',
      referenceNumber = '',
      notes = ''
    } = req.body;

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'Valid payment amount is required.' });
    }

    const ret = connectedRetailerList.find(r =>
      r.retailerId === id ||
      r.businessId === id ||
      r.id === id ||
      (r.businessName && r.businessName.toLowerCase() === id.toLowerCase())
    );

    if (!ret) {
      return res.status(404).json({ error: 'Chemist partner not found' });
    }

    const retTenantId = ret.retailerId || ret.businessId || id;
    const receiptNumber = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const paymentRecord = {
      id: `REC-${Date.now().toString().slice(-4)}`,
      retailerId: retTenantId,
      retailerName: ret.businessName,
      receiptNumber,
      paymentDate,
      amount: numAmount,
      paymentMode,
      referenceNumber: referenceNumber || `${paymentMode}-${Date.now().toString().slice(-4)}`,
      notes: notes || `Payment received from ${ret.businessName}`,
      recordedBy: 'Wholesale Accounts Desk',
      createdAt: new Date().toISOString()
    };

    retailerPayments.unshift(paymentRecord);

    const oldBalance = Number(ret.outstandingBalance) || 0;
    ret.outstandingBalance = Math.max(0, Math.round((oldBalance - numAmount) * 100) / 100);
    ret.availableCredit = Math.max(0, (Number(ret.creditLimit || 150000) - ret.outstandingBalance));

    logActivity(
      'Wholesale Cashier',
      'Payment Received (Khatabook)',
      `Collected ₹${numAmount} from ${ret.businessName} via ${paymentMode} (Receipt #${receiptNumber}). Old Balance: ₹${oldBalance}, New Balance: ₹${ret.outstandingBalance}`,
      'Khatabook'
    );

    persistStore();

    res.json({
      success: true,
      message: `Payment of ₹${numAmount.toLocaleString('en-IN')} received successfully! Receipt #${receiptNumber}`,
      payment: paymentRecord,
      receiptNumber,
      retailer: ret,
      newOutstandingBalance: ret.outstandingBalance,
      availableCredit: ret.availableCredit
    });
  } catch (error) {
    console.error('Record payment error:', error);
    res.status(500).json({ error: 'Failed to record payment', message: error.message });
  }
});

// Update Credit Terms for Chemist
app.patch('/api/distributor/retailers/:id/credit', (req, res) => {
  const { id } = req.params;
  const { creditLimit, creditDays, status } = req.body;
  const ret = connectedRetailerList.find(r => r.retailerId === id || r.businessId === id || r.id === id);
  if (!ret) return res.status(404).json({ error: 'Chemist partner not found' });

  if (creditLimit !== undefined) ret.creditLimit = Number(creditLimit);
  if (creditDays !== undefined) ret.creditDays = Number(creditDays);
  if (status !== undefined) ret.status = status;

  persistStore();
  res.json({ success: true, retailer: ret, message: `Credit terms updated for ${ret.businessName}.` });
});

// Get Pending Connection Requests
app.get('/api/distributor/connection-requests', (req, res) => {
  const pending = distributorConnections.filter(c => c.status === 'PENDING_APPROVAL');
  res.json(pending);
});

// Accept Connection Request
app.post('/api/distributor/connection-requests/:id/accept', (req, res) => {
  const { id } = req.params;
  const { creditLimit = 150000, creditDays = 30 } = req.body;
  const conn = distributorConnections.find(c => c.id === id);
  if (!conn) return res.status(404).json({ error: 'Connection request not found' });

  conn.status = 'CONNECTED';
  conn.connectedAt = new Date().toISOString();
  conn.creditLimit = Number(creditLimit);
  conn.creditDays = Number(creditDays);

  let ret = connectedRetailerList.find(r => r.retailerId === conn.retailerTenantId || r.businessId === conn.retailerTenantId);
  if (!ret) {
    ret = {
      retailerId: conn.retailerTenantId,
      businessId: conn.retailerTenantId,
      retailerTenantId: conn.retailerTenantId,
      businessName: conn.retailerStoreName || 'Connected Chemist Partner',
      ownerName: conn.ownerName || 'Verified Pharmacist',
      phone: conn.phone || '+91 98860 12345',
      email: conn.email || 'chemist@pharma.in',
      address: conn.address || 'Pune, Maharashtra',
      dlNo: conn.dlNo || '20B-MH-PUN-9912, 21B-MH-PUN-9913',
      gstin: conn.retailerGstin || '27AABCS1429K1Z5',
      creditLimit: Number(creditLimit),
      creditDays: Number(creditDays),
      outstandingBalance: 0,
      availableCredit: Number(creditLimit),
      status: 'ACTIVE',
      lastOrderDate: new Date().toISOString().slice(0, 10)
    };
    connectedRetailerList.unshift(ret);
  } else {
    ret.status = 'ACTIVE';
    ret.creditLimit = Number(creditLimit);
    ret.creditDays = Number(creditDays);
  }

  logActivity('Wholesale Admin', 'Chemist Connection Accepted', `Approved partnership with ${conn.retailerStoreName} (Credit: ₹${creditLimit})`, 'Retail Chemist Network');
  persistStore();

  res.json({
    success: true,
    connection: conn,
    retailer: ret,
    message: `🤝 Connection request accepted for ${conn.retailerStoreName}! Credit limit of ₹${Number(creditLimit).toLocaleString('en-IN')} approved.`
  });
});

// Reject Connection Request
app.post('/api/distributor/connection-requests/:id/reject', (req, res) => {
  const { id } = req.params;
  const conn = distributorConnections.find(c => c.id === id);
  if (!conn) return res.status(404).json({ error: 'Connection request not found' });
  conn.status = 'REJECTED';
  persistStore();
  res.json({ success: true, message: `Connection request rejected.` });
});

app.get('/api/distributor/products', (req, res) => {
  const items = distributorCatalogs['SUP-001'] || [];
  const mapped = items.map(p => ({
    id: p.id,
    name: p.name,
    genericName: p.genericName,
    composition: p.genericName,
    manufacturer: p.distributorName ? p.distributorName.split(' ')[0] : 'GlaxoSmithKline',
    packSize: '10x10 Tablets',
    hsnCode: '30049099',
    gstRate: p.gstRate || 12,
    mrp: p.mrp || (p.wholesaleRate * 1.3),
    ptr: p.wholesaleRate || 168,
    scheme: p.scheme || '10 + 1 Free',
    availableStock: p.stockStrips || 450,
    stockBoxes: p.stockBoxes || 45,
    batches: [
      {
        batchNumber: p.batchNumber || 'BAT-2026',
        expiryDate: p.expiryDate || '2027-12-31',
        stock: p.stockStrips || 450
      }
    ]
  }));
  res.json(mapped);
});

app.put('/api/distributor/products/:id', (req, res) => {
  const { id } = req.params;
  const { ptr, scheme, availableStock } = req.body;
  const items = distributorCatalogs['SUP-001'] || [];
  const item = items.find(i => i.id === id || i.name.toLowerCase() === id.toLowerCase());
  if (!item) return res.status(404).json({ error: 'Product not found in wholesale catalog' });

  if (ptr !== undefined) item.wholesaleRate = Number(ptr);
  if (scheme !== undefined) item.scheme = scheme;
  if (availableStock !== undefined) {
    item.stockStrips = Number(availableStock);
    item.stockBoxes = Math.floor(item.stockStrips / 10);
  }
  item.updatedAt = new Date().toISOString();
  persistStore();
  res.json({ success: true, item, message: `Wholesale master updated for ${item.name}` });
});

app.get('/api/distributor/warehouses', (req, res) => {
  res.json(distributorWarehouses);
});

app.get('/api/distributor/salesmen', (req, res) => {
  res.json(distributorSalesmen);
});

app.get('/api/distributor/schemes', (req, res) => {
  res.json(distributorSchemes);
});

// -------------------------------------------------------------
// WHOLESALE POS BILL GENERATION & RETAILER AUTO-INWARD
// -------------------------------------------------------------
app.post('/api/distributor/pos-bill', (req, res) => {
  try {
    const {
      buyerType = 'CHEMIST',
      buyerName = 'Retail Chemist',
      buyerPhone = '',
      buyerGstin = '',
      buyerDlNo = '',
      buyerAddress = '',
      retailerTenantId,
      paymentMode = 'Cash',
      tenderedCash = 0,
      cashDiscountPercent = 0,
      isInterState = false,
      items = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Cannot generate wholesale bill with an empty cart.' });
    }

    let subTotal = 0;
    let totalTax = 0;
    let totalFreeUnits = 0;

    const processedItems = items.map((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const rate = Number(it.rate || it.ptr || it.purchasePrice) || 100;
      const discPct = Number(it.discountPercent) || 0;
      const freeQty = Number(it.freeQty || it.freeQuantity) || 0;
      const gstRate = Number(it.gstPercent || it.gstRate) || 12;
      const mrp = Number(it.mrp) || Math.round(rate * 1.3);

      const baseAmount = qty * rate;
      const discountVal = baseAmount * (discPct / 100);
      const taxableLine = baseAmount - discountVal;
      const taxLine = taxableLine * (gstRate / 100);

      subTotal += taxableLine;
      totalTax += taxLine;
      totalFreeUnits += freeQty;

      return {
        medicineId: it.medicineId || it.id || `MED-${idx + 1}`,
        name: it.name || it.medicineName || 'Medicine Formulation',
        genericName: it.genericName || it.composition || 'Active Salt',
        batchNumber: it.batchNumber || `BAT-2026-${idx + 1}`,
        expiryDate: it.expiryDate || '2028-12-31',
        packSize: it.packSize || '10x10 Tablets',
        quantity: qty,
        freeQty,
        freeQuantity: freeQty,
        rate,
        purchasePrice: rate,
        discountPercent: discPct,
        mrp,
        gstPercent: gstRate,
        gstRate: gstRate,
        taxableAmount: Math.round(taxableLine * 100) / 100,
        taxAmount: Math.round(taxLine * 100) / 100,
        totalAmount: Math.round((taxableLine + taxLine) * 100) / 100
      };
    });

    const cashDiscountAmount = Math.round(subTotal * (Number(cashDiscountPercent || 0) / 100) * 100) / 100;
    const taxableAmount = Math.round((subTotal - cashDiscountAmount) * 100) / 100;
    const rawGrandTotal = taxableAmount + totalTax;
    const grandTotal = Math.round(rawGrandTotal);
    const roundOff = Math.round((grandTotal - rawGrandTotal) * 100) / 100;

    const invoiceNumber = `WS-POS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoiceDate = new Date().toISOString().slice(0, 10);

    // 1. Deduct Stock from Wholesale Depot Catalog
    const catalog = distributorCatalogs['SUP-001'] || [];
    processedItems.forEach(it => {
      const catItem = catalog.find(c =>
        c.id === it.medicineId ||
        c.name.toLowerCase() === it.name.toLowerCase()
      );
      if (catItem) {
        catItem.stockStrips = Math.max(0, (catItem.stockStrips || 0) - (it.quantity + it.freeQty));
        catItem.stockBoxes = Math.floor(catItem.stockStrips / 10);
      }
    });

    // 2. Resolve Retail Chemist (PharmaSeven Retail User)
    let targetRetailer = null;
    if (retailerTenantId) {
      targetRetailer = connectedRetailerList.find(r => r.retailerId === retailerTenantId || r.businessId === retailerTenantId);
    }
    if (!targetRetailer && buyerGstin) {
      targetRetailer = connectedRetailerList.find(r => r.gstin && r.gstin.trim().toLowerCase() === buyerGstin.trim().toLowerCase());
    }
    if (!targetRetailer && buyerName) {
      targetRetailer = connectedRetailerList.find(r =>
        r.businessName.toLowerCase().includes(buyerName.toLowerCase()) ||
        buyerName.toLowerCase().includes(r.businessName.toLowerCase())
      );
    }

    const isConnectedChemist = buyerType === 'CHEMIST' || !!targetRetailer;
    const resolvedTenantId = targetRetailer?.retailerId || targetRetailer?.businessId || retailerTenantId || 'TNT-RETAIL-001';
    const finalChemistName = targetRetailer?.businessName || buyerName || 'Apex Community Chemist';

    let cashPaidAmount = 0;
    let creditRecordedAmount = 0;
    const prevBal = Number(targetRetailer?.outstandingBalance) || 0;

    let grnNumber = '';
    if (isConnectedChemist) {
      // 3. Auto-Inward Purchase with GRN for the Connected Retailer
      grnNumber = `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const retailPurchase = {
        id: `PUR-${Date.now().toString().slice(-4)}`,
        tenantId: resolvedTenantId,
        grnNumber,
        invoiceNumber,
        invoiceDate,
        supplierId: 'SUP-001',
        supplierName: 'MedSource Pharma Distributors Pvt Ltd',
        supplierGstin: '29AABCM8234M1Z5',
        totalAmount: grandTotal,
        taxableAmount,
        gstAmount: Math.round(totalTax * 100) / 100,
        paymentStatus: paymentMode === 'CreditLedger' ? 'CreditPending' : 'Paid',
        receivedBy: 'Direct Wholesale Inward',
        notes: `Auto-synced from Wholesale POS Bill #${invoiceNumber}`,
        itemCount: processedItems.length,
        items: processedItems.map(it => ({
          medicineId: it.medicineId,
          name: it.name,
          medicineName: it.name,
          batchNumber: it.batchNumber,
          expiryDate: it.expiryDate,
          quantity: it.quantity,
          freeQuantity: it.freeQty,
          rate: it.rate,
          purchasePrice: it.rate,
          mrp: it.mrp,
          gstPercent: it.gstPercent,
          gstRate: it.gstPercent,
          amount: it.totalAmount
        }))
      };
      purchases.unshift(retailPurchase);

      // 4. Auto-Inward into Retail Store Medicine & Batch Inventory
      processedItems.forEach(it => {
        const totalInwardQty = it.quantity + it.freeQty;
        let med = medicines.find(m => m.tenantId === resolvedTenantId && (
          (it.medicineId && m.id === it.medicineId) ||
          (it.name && m.name.toLowerCase() === it.name.toLowerCase())
        ));

        if (!med) {
          med = {
            id: it.medicineId || `MED-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
            tenantId: resolvedTenantId,
            name: it.name,
            category: 'Tablets / Capsules',
            composition: it.genericName || 'Standard Formulation',
            hsnCode: '30049099',
            prescriptionCategory: 'Schedule H',
            manufacturer: 'MedSource Pharma',
            mrp: it.mrp,
            rate: it.rate,
            gstPercent: it.gstPercent,
            discountPercent: 0,
            rackNumber: 'Rack A-Wholesale',
            totalStock: totalInwardQty
          };
          medicines.push(med);
        } else {
          med.totalStock = (Number(med.totalStock) || 0) + totalInwardQty;
          med.rate = it.rate;
          med.mrp = it.mrp;
        }

        const assignedMedId = med.id;
        let existingBatch = batches.find(b => b.tenantId === resolvedTenantId && b.batchNumber === it.batchNumber && b.medicineId === assignedMedId);
        if (!existingBatch) {
          existingBatch = batches.find(b => b.tenantId === resolvedTenantId && b.batchNumber === it.batchNumber);
        }

        if (existingBatch) {
          existingBatch.quantity = (Number(existingBatch.quantity) || 0) + totalInwardQty;
          existingBatch.purchasePrice = it.rate;
          existingBatch.mrp = it.mrp;
          existingBatch.status = 'Safe';
        } else {
          batches.unshift({
            id: `BAT-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
            tenantId: resolvedTenantId,
            medicineId: assignedMedId,
            medicineName: it.name,
            batchNumber: it.batchNumber,
            mfgDate: new Date().toISOString().slice(0, 10),
            expiryDate: it.expiryDate,
            quantity: totalInwardQty,
            purchasePrice: it.rate,
            mrp: it.mrp,
            branchId: 'BR-001',
            status: 'Safe'
          });
        }
      });

      // 5. Update Chemist Khatabook & Credit Ledger
      if (targetRetailer) {
        if (paymentMode === 'CreditLedger' || paymentMode === 'Khata') {
          creditRecordedAmount = grandTotal;
          targetRetailer.outstandingBalance = Math.round((prevBal + grandTotal) * 100) / 100;
          targetRetailer.lastOrderDate = invoiceDate;
        } else if (paymentMode === 'Split') {
          cashPaidAmount = Math.min(grandTotal, Math.max(0, Number(tenderedCash) || 0));
          creditRecordedAmount = Math.max(0, grandTotal - cashPaidAmount);
          targetRetailer.outstandingBalance = Math.round((prevBal + creditRecordedAmount) * 100) / 100;
          targetRetailer.lastOrderDate = invoiceDate;

          // If cash was paid in split, record payment receipt
          if (cashPaidAmount > 0) {
            const receiptNumber = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
            retailerPayments.unshift({
              id: `REC-${Date.now().toString().slice(-4)}`,
              retailerId: resolvedTenantId,
              retailerName: finalChemistName,
              receiptNumber,
              paymentDate: invoiceDate,
              amount: cashPaidAmount,
              paymentMode: 'Cash',
              referenceNumber: `SPLIT-CASH-INV-${invoiceNumber}`,
              notes: `Cash Received (Wholesale Invoice #${invoiceNumber})`,
              recordedBy: 'Wholesale POS Counter',
              createdAt: new Date().toISOString()
            });
          }
        }
        targetRetailer.availableCredit = Math.max(0, Math.round(((Number(targetRetailer.creditLimit) || 150000) - targetRetailer.outstandingBalance) * 100) / 100);
      }
    }

    // 6. Record Wholesale Order in Depot History
    const newPo = {
      id: `PO-${Date.now().toString().slice(-4)}`,
      orderNumber: `PO/WS-POS/${new Date().getFullYear()}/${Math.floor(1000 + Math.random() * 9000)}`,
      tenantId: resolvedTenantId,
      storeName: finalChemistName,
      supplierId: 'SUP-001',
      supplierName: 'MedSource Pharma Distributors Pvt Ltd',
      supplierGstin: '29AABCM8234M1Z5',
      supplierPhone: buyerPhone || '+91 98860 12345',
      orderDate: new Date().toISOString(),
      expectedDeliveryDate: invoiceDate,
      status: 'INWARDED_COMPLETED',
      supplierInvoiceNumber: invoiceNumber,
      invoiceDate,
      eWayBillNumber: grandTotal > 50000 ? `241098234${Math.floor(100 + Math.random() * 900)}` : '',
      transporter: 'Direct Wholesale Counter Delivery',
      dispatchedAt: new Date().toISOString(),
      paymentTerms: paymentMode === 'CreditLedger' ? 'Chemist Credit (30 Days)' : paymentMode,
      notes: `Wholesale POS Direct Sale - ${paymentMode}`,
      taxableAmount,
      gstAmount: Math.round(totalTax * 100) / 100,
      totalAmount: grandTotal,
      items: processedItems.map(it => ({
        medicineId: it.medicineId,
        medicineName: it.name,
        batchNumber: it.batchNumber,
        expiryDate: it.expiryDate,
        quantity: it.quantity,
        freeQuantity: it.freeQty,
        purchasePrice: it.rate,
        mrp: it.mrp,
        gstRate: it.gstPercent,
        amount: it.totalAmount
      }))
    };
    purchaseOrders.unshift(newPo);

    // 7. System Log & Persistence
    logActivity(
      'Wholesale POS Counter',
      'Wholesale POS Bill & Retailer Inward',
      `Wholesale Tax Invoice #${invoiceNumber} (₹${grandTotal}) issued to ${finalChemistName}. ${isConnectedChemist ? `Auto-inwarded to Retail Store with GRN #${grnNumber}` : 'Direct Walk-in Sale'}.`,
      'Wholesale'
    );
    persistStore();

    res.json({
      success: true,
      invoiceNumber,
      grnNumber,
      syncedToRetailer: isConnectedChemist,
      retailerName: finalChemistName,
      message: isConnectedChemist
        ? `Tax Invoice ${invoiceNumber} generated! Auto-inwarded to Chemist (${finalChemistName}) with GRN #${grnNumber} & live notification.`
        : `Wholesale Tax Invoice ${invoiceNumber} generated successfully!`,
      printData: {
        invoiceNumber,
        invoiceDate,
        buyerName: finalChemistName,
        buyerGstin,
        buyerDlNo,
        buyerAddress,
        buyerPhone,
        items: processedItems,
        subTotal,
        cashDiscountPercent,
        cashDiscountAmount,
        taxableAmount,
        cgst: isInterState ? 0 : totalTax / 2,
        sgst: isInterState ? 0 : totalTax / 2,
        igst: isInterState ? totalTax : 0,
        totalTax,
        roundOff,
        grandTotal,
        paymentMode,
        khatabook: {
          previousBalance: prevBal,
          billAmount: grandTotal,
          cashPaid: paymentMode === 'Split' ? cashPaidAmount : (paymentMode === 'Cash' || paymentMode === 'UPI' || paymentMode === 'BankTransfer' ? grandTotal : 0),
          creditAmount: (paymentMode === 'CreditLedger' || paymentMode === 'Khata') ? grandTotal : (paymentMode === 'Split' ? creditRecordedAmount : 0),
          closingBalance: targetRetailer ? targetRetailer.outstandingBalance : 0
        }
      }
    });
  } catch (error) {
    console.error('Error generating wholesale POS bill:', error);
    res.status(500).json({ success: false, error: error.message || 'Internal server error while generating wholesale bill.', message: error.message || 'Wholesale bill generation failed.' });
  }
});

app.post('/api/b2b/retailer/orders', (req, res) => {
  const {
    items = [],
    subTotal,
    taxAmount,
    totalAmount,
    autoDispatch = false,
    expectedDeliveryDate,
    paymentTerms = '30 Days Net',
    notes = 'Placed via B2B Wholesale Billing Desk',
    transporter = 'Apex Express Logistics (MH-12-RN-9988)'
  } = req.body;

  const retailerTenantId = req.query.tenantId || req.body.retailerTenantId || 'TNT-RETAIL-001';
  const retailerMatch = connectedRetailerList.find(r => r.retailerId === retailerTenantId || r.businessId === retailerTenantId);
  const storeName = retailerMatch ? retailerMatch.businessName : 'Sai Samarth Medical & General Stores';
  const storePhone = retailerMatch ? retailerMatch.phone : '+91 98860 12345';
  const storeGstin = retailerMatch ? retailerMatch.gstin : '29AABCS1429K1Z5';

  const poNum = `PO/SSM/26/${Math.floor(1000 + Math.random() * 9000)}`;
  const invNum = autoDispatch ? `INV/MED/26/${Math.floor(1000 + Math.random() * 9000)}` : '';
  const eWayNum = autoDispatch ? `241098234${Math.floor(100 + Math.random() * 900)}` : '';

  const processedItems = items.map((it, idx) => {
    const qty = Number(it.quantity) || 1;
    const rate = Number(it.rate || it.purchasePrice) || 100;
    const freeQty = Number(it.freeQty || it.freeQuantity) || 0;
    const gstRate = Number(it.gstPercent || it.gstRate) || 12;
    const mrp = Number(it.mrp) || Math.round(rate * 1.3);
    const lineBase = qty * rate;
    const lineGst = lineBase * (gstRate / 100);

    return {
      medicineId: it.medicineId || `MED-${idx + 1}`,
      medicineName: it.name || it.medicineName || 'Medicine Formulation',
      batchNumber: it.batchNumber || `BAT-${Date.now().toString().slice(-4)}${idx + 1}`,
      expiryDate: it.expiryDate || '2028-12-31',
      quantity: qty,
      freeQuantity: freeQty,
      purchasePrice: rate,
      mrp: mrp,
      gstRate: gstRate,
      amount: Math.round((lineBase + lineGst) * 100) / 100
    };
  });

  const calculatedSubtotal = subTotal || processedItems.reduce((acc, it) => acc + (it.quantity * it.purchasePrice), 0);
  const calculatedTax = taxAmount || processedItems.reduce((acc, it) => acc + (it.quantity * it.purchasePrice * (it.gstRate / 100)), 0);
  const calculatedTotal = totalAmount || (calculatedSubtotal + calculatedTax);

  const newPo = {
    id: `PO-${Date.now().toString().slice(-4)}`,
    orderNumber: poNum,
    tenantId: retailerTenantId,
    storeName,
    supplierId: 'SUP-001',
    supplierName: 'MedSource Pharma Distributors Pvt Ltd',
    supplierGstin: '29AABCM8234M1Z5',
    supplierPhone: storePhone,
    orderDate: new Date().toISOString(),
    expectedDeliveryDate: expectedDeliveryDate || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    status: autoDispatch ? 'DISPATCHED' : 'ACCEPTED',
    supplierInvoiceNumber: invNum,
    invoiceDate: autoDispatch ? new Date().toISOString().slice(0, 10) : '',
    eWayBillNumber: eWayNum,
    transporter: autoDispatch ? transporter : '',
    dispatchedAt: autoDispatch ? new Date().toISOString() : null,
    paymentTerms,
    notes,
    taxableAmount: Math.round(calculatedSubtotal * 100) / 100,
    gstAmount: Math.round(calculatedTax * 100) / 100,
    totalAmount: Math.round(calculatedTotal * 100) / 100,
    items: processedItems
  };

  purchaseOrders.unshift(newPo);
  persistStore();

  res.json({
    success: true,
    order: newPo,
    message: autoDispatch
      ? `Wholesale Order & GST Invoice #${invNum} generated & dispatched with e-Way Bill #${eWayNum}!`
      : `B2B Wholesale Order #${poNum} placed successfully for ${storeName}!`
  });
});

// -------------------------------------------------------------
// 8.5 PURCHASES & GRN INWARD ENTRY (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/purchases', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(purchases.filter(p => p.tenantId === tenantId));
});

app.post('/api/purchases', (req, res) => {
  const tenantId = getTenantId(req);
  const {
    invoiceNumber,
    invoiceDate,
    supplierId,
    supplierName,
    supplierGstin,
    totalAmount,
    taxableAmount,
    gstAmount,
    paymentStatus = 'Pending',
    receivedBy = 'Inventory Staff',
    items = []
  } = req.body;

  const newPurchase = {
    id: `PUR-${Date.now().toString().slice(-4)}`,
    tenantId,
    grnNumber: `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    invoiceNumber: invoiceNumber || `SUP-INV-${Date.now().toString().slice(-4)}`,
    invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
    supplierId,
    supplierName: supplierName || 'Distributor',
    supplierGstin: supplierGstin || '29AABCM8234M1Z5',
    totalAmount: Number(totalAmount) || 0,
    taxableAmount: Number(taxableAmount) || 0,
    gstAmount: Number(gstAmount) || 0,
    paymentStatus,
    itemCount: items.length || 1,
    receivedBy,
    items
  };

  purchases.unshift(newPurchase);

  // Inward batch stock into store inventory & auto-sync medicine master
  items.forEach(item => {
    const medName = (item.name || item.medicineName || '').trim();
    const qty = Number(item.quantity) || 0;
    const freeQty = Number(item.freeQuantity || item.freeQty) || 0;
    const totalInwardQty = qty + freeQty;

    // 1. Ensure medicine exists in store medicine master
    let med = medicines.find(m => m.tenantId === tenantId && (
      (item.medicineId && m.id === item.medicineId) ||
      (medName && m.name.toLowerCase() === medName.toLowerCase())
    ));

    if (!med && medName) {
      med = {
        id: item.medicineId || `MED-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
        tenantId,
        name: medName,
        category: item.category || 'Tablets / Capsules',
        composition: item.composition || item.genericName || 'Standard Formulation',
        hsnCode: item.hsnCode || '30049099',
        prescriptionCategory: item.prescriptionCategory || 'Schedule H',
        manufacturer: item.manufacturer || supplierName || 'Pharma Formulation',
        mrp: Number(item.mrp) || (Number(item.rate || item.purchasePrice) * 1.25) || 100,
        rate: Number(item.rate || item.purchasePrice) || 80,
        gstPercent: Number(item.gstPercent || item.gstRate) || 12,
        discountPercent: 0,
        rackNumber: item.rackNumber || 'Rack A-1',
        totalStock: totalInwardQty
      };
      medicines.push(med);
      logActivity('Inventory Staff', 'Medicine Auto-Created via GRN', `Auto-registered ${med.name} into store master from Purchase Entry`, 'Medicine Master');
    } else if (med) {
      if (item.mrp) med.mrp = Number(item.mrp);
      if (item.rate || item.purchasePrice) med.rate = Number(item.rate || item.purchasePrice);
      if (item.gstPercent || item.gstRate) med.gstPercent = Number(item.gstPercent || item.gstRate);
    }

    const assignedMedId = med ? med.id : (item.medicineId || `MED-${Date.now().toString().slice(-4)}`);

    // 2. Ensure batch exists in store batches
    const itemBatchNum = (item.batchNumber || `BAT-${Date.now().toString().slice(-4)}`).toUpperCase();
    let existingBatch = batches.find(b => b.tenantId === tenantId && b.batchNumber === itemBatchNum && b.medicineId === assignedMedId);
    if (!existingBatch) {
      existingBatch = batches.find(b => b.tenantId === tenantId && b.batchNumber === itemBatchNum);
    }

    if (existingBatch) {
      existingBatch.quantity += totalInwardQty;
      if (item.rate || item.purchasePrice) existingBatch.purchasePrice = Number(item.rate || item.purchasePrice);
      if (item.mrp) existingBatch.mrp = Number(item.mrp);
      existingBatch.status = 'Safe';
    } else {
      batches.unshift({
        id: `BAT-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
        tenantId,
        medicineId: assignedMedId,
        batchNumber: itemBatchNum,
        mfgDate: item.mfgDate || new Date().toISOString().slice(0, 10),
        expiryDate: item.expiryDate || '2028-12-31',
        quantity: totalInwardQty,
        purchasePrice: Number(item.rate || item.purchasePrice) || 0,
        mrp: Number(item.mrp) || (Number(item.rate || item.purchasePrice) * 1.25) || 100,
        branchId: 'BR-001',
        status: 'Safe'
      });
    }
  });

  if (paymentStatus !== 'Paid' && supplierId) {
    const supp = suppliers.find(s => s.tenantId === tenantId && (s.id === supplierId || s.name === supplierName));
    if (supp) {
      supp.outstandingPayables = (supp.outstandingPayables || 0) + Number(totalAmount);
    }
  }

  logActivity('Inventory Staff', 'GRN Inward Entry', `Inwarded GRN #${newPurchase.grnNumber} from ${supplierName} (₹${newPurchase.totalAmount})`, 'Purchases');
  persistStore();

  res.status(201).json({
    success: true,
    purchase: newPurchase,
    message: 'Purchase recorded and stock inwarded successfully'
  });
});

app.patch('/api/purchases/:id/payment', (req, res) => {
  const tenantId = getTenantId(req);
  const purchase = purchases.find(p => p.tenantId === tenantId && (p.id === req.params.id || p.grnNumber === req.params.id));
  if (!purchase) return res.status(404).json({ error: 'Purchase not found' });

  const { paymentStatus = 'Paid', paymentMode = 'Bank Transfer', reference = '' } = req.body;
  const previousStatus = purchase.paymentStatus;
  purchase.paymentStatus = paymentStatus;
  purchase.paymentMode = paymentMode;
  purchase.paymentReference = reference;
  purchase.paidDate = new Date().toISOString();

  if (previousStatus !== 'Paid' && paymentStatus === 'Paid' && purchase.supplierId) {
    const supp = suppliers.find(s => s.tenantId === tenantId && (s.id === purchase.supplierId || s.name === purchase.supplierName));
    if (supp) {
      supp.outstandingPayables = Math.max(0, (supp.outstandingPayables || 0) - purchase.totalAmount);
    }
  }

  logActivity('Accountant', 'Purchase Payment Recorded', `Paid ₹${purchase.totalAmount} for GRN #${purchase.grnNumber} via ${paymentMode}`, 'Purchases');
  persistStore();

  res.json({ success: true, purchase, message: `Payment recorded for GRN #${purchase.grnNumber}` });
});

// -------------------------------------------------------------
// 9. ACCOUNTS, GST & EXPENSES (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/accounts/summary', (req, res) => {
  const tenantId = getTenantId(req);
  const tenantInvoices = invoices.filter(inv => inv.tenantId === tenantId);
  const tenantExpenses = expenses.filter(exp => exp.tenantId === tenantId);

  const totalSales = tenantInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalCgst = tenantInvoices.reduce((sum, inv) => sum + inv.cgst, 0);
  const totalSgst = tenantInvoices.reduce((sum, inv) => sum + inv.sgst, 0);
  const totalExpenses = tenantExpenses.reduce((sum, exp) => sum + exp.amount, 0);

  res.json({
    grossSales: totalSales,
    totalCgst,
    totalSgst,
    totalGst: totalCgst + totalSgst,
    totalExpenses,
    netEstimatedProfit: totalSales * 0.22 - totalExpenses,
    hsnSummary: [
      { hsn: '30041010', description: 'Medicaments of Penicillins/Streptomycins', taxableVal: Math.round(totalSales * 0.25), cgst: Math.round(totalCgst * 0.25), sgst: Math.round(totalSgst * 0.25), totalTax: Math.round((totalCgst + totalSgst) * 0.25) },
      { hsn: '30049099', description: 'Other Medicaments (Alopathic formulary)', taxableVal: Math.round(totalSales * 0.55), cgst: Math.round(totalCgst * 0.55), sgst: Math.round(totalSgst * 0.55), totalTax: Math.round((totalCgst + totalSgst) * 0.55) },
      { hsn: '30049060', description: 'Paracetamol formulations & antipyretics', taxableVal: Math.round(totalSales * 0.20), cgst: Math.round(totalCgst * 0.20), sgst: Math.round(totalSgst * 0.20), totalTax: Math.round((totalCgst + totalSgst) * 0.20) }
    ],
    expenses: tenantExpenses
  });
});

app.post('/api/accounts/expenses', (req, res) => {
  const tenantId = getTenantId(req);
  const newExp = { id: `EXP-${Date.now().toString().slice(-4)}`, tenantId, date: new Date().toISOString().slice(0, 10), ...req.body };
  expenses.unshift(newExp);
  persistStore();
  logActivity('Accountant', 'Expense Recorded', `Recorded ₹${newExp.amount} for ${newExp.category}`, 'Accounts & GST');
  res.status(201).json(newExp);
});

// -------------------------------------------------------------
// 10. COMPLIANCE & SCHEDULE H / H1 REGISTER (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/compliance/schedule-h', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(scheduleHRegister.filter(s => s.tenantId === tenantId));
});

// Schedule X & NDPS Controlled Substances Register
app.get('/api/compliance/schedule-x', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(scheduleXRegister.filter(s => s.tenantId === tenantId));
});

app.post('/api/compliance/schedule-x', (req, res) => {
  const tenantId = getTenantId(req);
  const entry = {
    id: `SCHX-${Date.now().toString().slice(-4)}`,
    tenantId,
    date: new Date().toISOString().slice(0, 10),
    ...req.body
  };
  scheduleXRegister.unshift(entry);
  persistStore();
  logActivity('Pharmacist', 'Schedule X Dispensation Recorded', `Dispensed ${entry.dispensedQty} of ${entry.drugName} (Dr. ${entry.doctorName})`, 'Pharmacy Compliance');
  res.status(201).json(entry);
});

// Expired & Damaged Medicine Destruction Register
app.get('/api/compliance/expired-medicines', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(expiredMedicineRegister.filter(e => e.tenantId === tenantId));
});

app.post('/api/compliance/expired-medicines', (req, res) => {
  const tenantId = getTenantId(req);
  const entry = {
    id: `EXP-REG-${Date.now().toString().slice(-4)}`,
    tenantId,
    date: new Date().toISOString().slice(0, 10),
    ...req.body
  };
  expiredMedicineRegister.unshift(entry);
  persistStore();
  logActivity('Inventory Manager', 'Expired Stock Logged', `Logged ${entry.quantity} units of ${entry.medicineName} (${entry.status})`, 'Compliance');
  res.status(201).json(entry);
});

// FDA Inspection Checklist
app.get('/api/compliance/fda-checklist', (req, res) => {
  res.json(fdaInspectionChecklist);
});

app.post('/api/compliance/fda-checklist', (req, res) => {
  const { id, compliant, remarks } = req.body;
  const item = fdaInspectionChecklist.find(c => c.id === id);
  if (item) {
    if (typeof compliant === 'boolean') item.compliant = compliant;
    if (remarks) item.remarks = remarks;
  }
  res.json({ success: true, checklist: fdaInspectionChecklist });
});

// Government Notices (Verified Official Sources)
app.get('/api/compliance/notices', (req, res) => {
  res.json(governmentNotices);
});

// Compliance Documents Repository
app.get('/api/compliance/documents', (req, res) => {
  const tenantId = getTenantId(req);
  res.json(complianceDocuments.filter(d => d.tenantId === tenantId));
});

app.post('/api/compliance/documents', (req, res) => {
  const tenantId = getTenantId(req);
  const newDoc = {
    id: `DOC-${Date.now().toString().slice(-4)}`,
    tenantId,
    status: 'ACTIVE',
    ...req.body
  };
  complianceDocuments.unshift(newDoc);
  persistStore();
  logActivity('Compliance Officer', 'Regulatory Document Added', `Added ${newDoc.title} (${newDoc.licenseNumber})`, 'Document Management');
  res.status(201).json(newDoc);
});

// -------------------------------------------------------------
// 10.5 CA & ANNUAL FINANCIAL AUDIT REPORTS (TENANT-ISOLATED)
// -------------------------------------------------------------
app.get('/api/accounts/ca-audit', (req, res) => {
  const tenantId = getTenantId(req);
  const { fy = '2025-26' } = req.query;

  const tenantInvoices = invoices.filter(inv => inv.tenantId === tenantId);
  const tenantPurchases = purchases.filter(p => p.tenantId === tenantId);
  const tenantBatches = batches.filter(b => b.tenantId === tenantId);
  const tenantExpenses = expenses.filter(e => e.tenantId === tenantId);
  const tenantDistOrders = (purchaseOrders || []).filter(o => o.distributorTenantId === tenantId || o.retailerTenantId === tenantId || o.tenantId === tenantId);

  // Sales totals
  const retailSales = tenantInvoices.reduce((sum, inv) => sum + (Number(inv.grandTotal) || 0), 0);
  const wholesaleSales = tenantDistOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const grossSales = retailSales + wholesaleSales;

  // Purchases totals
  const totalPurchases = tenantPurchases.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
  const directFreight = Math.round(totalPurchases * 0.015); // 1.5% inward freight

  // Stock
  const openingStock = 185000.00;
  const closingStock = tenantBatches.reduce((sum, b) => sum + ((Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0)), 0);

  // Trading Account
  const costOfGoodsSold = openingStock + totalPurchases + directFreight - closingStock;
  const grossProfit = Math.max(0, grossSales - costOfGoodsSold);

  // Operational Expenses
  const totalOperatingExpenses = tenantExpenses.reduce((sum, exp) => sum + (Number(exp.amount) || 0), 0);
  const depreciation = 14200.00;
  const netProfitBeforeTax = Math.max(0, grossProfit - totalOperatingExpenses - depreciation);
  const provisionForTax = Math.round(netProfitBeforeTax * 0.25);
  const netProfitAfterTax = netProfitBeforeTax - provisionForTax;

  // Debtors & Creditors
  const sundryDebtors = Math.round(grossSales * 0.18);
  const sundryCreditors = Math.round(totalPurchases * 0.22);
  const cashInHand = 42500.00;
  const bankCurrentAccount = 385400.00;

  // Fixed Assets
  const fixedAssetsGross = 450000.00; // Shop AC, Refrigerator, POS Terminals, Racks
  const fixedAssetsNet = fixedAssetsGross - depreciation;

  // Liabilities
  const capitalAccount = 650000.00 + netProfitAfterTax;
  const dutiesAndTaxes = Math.round(grossSales * 0.04);

  res.json({
    financialYear: fy,
    businessName: req.query.businessName || 'PharmaSeven Enterprise',
    tradingAccount: {
      openingStock,
      totalPurchases,
      directFreight,
      grossSales,
      salesReturns: 0,
      closingStock,
      grossProfit
    },
    profitAndLoss: {
      grossProfit,
      otherIncomes: 2450.00,
      expensesBreakdown: tenantExpenses,
      totalOperatingExpenses,
      depreciation,
      netProfitBeforeTax,
      provisionForTax,
      netProfitAfterTax
    },
    balanceSheet: {
      assets: {
        fixedAssets: fixedAssetsNet,
        closingStock,
        sundryDebtors,
        cashInHand,
        bankCurrentAccount,
        totalAssets: fixedAssetsNet + closingStock + sundryDebtors + cashInHand + bankCurrentAccount
      },
      liabilities: {
        capitalAccount,
        sundryCreditors,
        dutiesAndTaxes,
        totalLiabilities: capitalAccount + sundryCreditors + dutiesAndTaxes
      }
    },
    trialBalance: [
      { account: 'Capital Account', debit: 0, credit: capitalAccount },
      { account: 'Fixed Assets (Net WDV)', debit: fixedAssetsNet, credit: 0 },
      { account: 'Opening Stock', debit: openingStock, credit: 0 },
      { account: 'Pharma Purchases', debit: totalPurchases, credit: 0 },
      { account: 'Sales Turnover', debit: 0, credit: grossSales },
      { account: 'Sundry Debtors', debit: sundryDebtors, credit: 0 },
      { account: 'Sundry Creditors', debit: 0, credit: sundryCreditors },
      { account: 'Operating Expenses', debit: totalOperatingExpenses, credit: 0 },
      { account: 'Bank & Cash Balance', debit: cashInHand + bankCurrentAccount, credit: 0 },
      { account: 'GST & Duties Payable', debit: 0, credit: dutiesAndTaxes }
    ],
    debtorsAging: [
      { bucket: '0 - 30 Days (Current)', amount: Math.round(sundryDebtors * 0.65), count: 8 },
      { bucket: '31 - 60 Days', amount: Math.round(sundryDebtors * 0.22), count: 3 },
      { bucket: '61 - 90 Days', amount: Math.round(sundryDebtors * 0.09), count: 2 },
      { bucket: '90+ Days (Overdue)', amount: Math.round(sundryDebtors * 0.04), count: 1 }
    ],
    creditorsAging: [
      { bucket: '0 - 30 Days', amount: Math.round(sundryCreditors * 0.70), count: 5 },
      { bucket: '31 - 60 Days', amount: Math.round(sundryCreditors * 0.25), count: 2 },
      { bucket: '60+ Days', amount: Math.round(sundryCreditors * 0.05), count: 1 }
    ],
    statutoryDisclaimer: 'Statutory CA Certification and Income Tax audit submission reserved for certified Chartered Accountants under Section 44AB of the Income Tax Act, 1961.'
  });
});

// -------------------------------------------------------------
// 10.6 GST & TAX REPORTS (GSTR-1, GSTR-3B, GSTR-2B, GSTR-9)
// -------------------------------------------------------------
app.get('/api/accounts/gst-tax', (req, res) => {
  const tenantId = getTenantId(req);
  const tenantInvoices = invoices.filter(inv => inv.tenantId === tenantId);
  const tenantPurchases = purchases.filter(p => p.tenantId === tenantId);
  const tenantDistOrders = (purchaseOrders || []).filter(o => o.distributorTenantId === tenantId || o.retailerTenantId === tenantId || o.tenantId === tenantId);

  // Outward B2C vs B2B
  const b2bInvoices = tenantDistOrders.map(o => ({
    invoiceNumber: o.invoiceNumber || o.orderNumber,
    date: (o.orderDate || '').slice(0, 10),
    buyerName: o.retailerName,
    buyerGstin: o.retailerGstin || '27AABCS1429K1Z5',
    placeOfSupply: '27-Maharashtra',
    taxable: Number(o.subTotal) || Math.round(o.totalAmount / 1.12),
    cgst: Math.round(((Number(o.taxAmount) || (o.totalAmount - (Number(o.subTotal) || Math.round(o.totalAmount / 1.12))))) / 2),
    sgst: Math.round(((Number(o.taxAmount) || (o.totalAmount - (Number(o.subTotal) || Math.round(o.totalAmount / 1.12))))) / 2),
    igst: 0,
    total: o.totalAmount,
    eWayBill: o.eWayBillNumber || (o.totalAmount > 50000 ? 'EWB-2026-MH' : 'Exempt')
  }));

  const totalB2bTaxable = b2bInvoices.reduce((s, i) => s + i.taxable, 0);
  const totalB2bCgst = b2bInvoices.reduce((s, i) => s + i.cgst, 0);
  const totalB2bSgst = b2bInvoices.reduce((s, i) => s + i.sgst, 0);

  const b2cSales = tenantInvoices.reduce((s, i) => s + (Number(i.grandTotal) || 0), 0);
  const b2cTaxable = Math.round(b2cSales / 1.12);
  const b2cCgst = Math.round((b2cSales - b2cTaxable) / 2);
  const b2cSgst = b2cSales - b2cTaxable - b2cCgst;

  // Inward Purchases ITC
  const totalPurchasesVal = tenantPurchases.reduce((s, p) => s + (Number(p.totalAmount) || 0), 0);
  const purchaseTaxable = Math.round(totalPurchasesVal / 1.12);
  const eligibleItcCgst = Math.round((totalPurchasesVal - purchaseTaxable) / 2);
  const eligibleItcSgst = totalPurchasesVal - purchaseTaxable - eligibleItcCgst;

  // Total Output Tax Liability
  const totalOutputCgst = totalB2bCgst + b2cCgst;
  const totalOutputSgst = totalB2bSgst + b2cSgst;
  const totalOutputGst = totalOutputCgst + totalOutputSgst;

  // Total Input Tax Credit
  const totalItc = eligibleItcCgst + eligibleItcSgst;
  const netGstPayable = Math.max(0, totalOutputGst - totalItc);

  res.json({
    gstr1: {
      b2bSupplies: b2bInvoices,
      b2cSmallSupplies: {
        pos: '27-Maharashtra',
        rate: 12,
        taxableValue: b2cTaxable,
        cgst: b2cCgst,
        sgst: b2cSgst,
        totalValue: b2cSales
      },
      hsnSummary: [
        { hsn: '30041010', description: 'Medicaments of Penicillins/Ampicillin', uqc: 'BOX', totalQty: 48, taxable: Math.round((totalB2bTaxable + b2cTaxable) * 0.28), cgst: Math.round(totalOutputCgst * 0.28), sgst: Math.round(totalOutputSgst * 0.28) },
        { hsn: '30049099', description: 'Other Medicaments (Allopathic dosage)', uqc: 'BOX', totalQty: 112, taxable: Math.round((totalB2bTaxable + b2cTaxable) * 0.52), cgst: Math.round(totalOutputCgst * 0.52), sgst: Math.round(totalOutputSgst * 0.52) },
        { hsn: '30049060', description: 'Paracetamol & Antipyretic formulations', uqc: 'STRIP', totalQty: 250, taxable: Math.round((totalB2bTaxable + b2cTaxable) * 0.20), cgst: Math.round(totalOutputCgst * 0.20), sgst: Math.round(totalOutputSgst * 0.20) }
      ],
      docSummary: {
        invoicesIssued: b2bInvoices.length + tenantInvoices.length,
        cancelledInvoices: 0,
        creditNotesIssued: 1
      }
    },
    gstr3b: {
      outwardTaxableSupplies: {
        taxable: totalB2bTaxable + b2cTaxable,
        cgst: totalOutputCgst,
        sgst: totalOutputSgst,
        igst: 0
      },
      eligibleItc: {
        allOtherItc: {
          taxable: purchaseTaxable,
          cgst: eligibleItcCgst,
          sgst: eligibleItcSgst
        },
        ineligibleItcBlocked: 0
      },
      netTaxPayable: {
        cgst: Math.max(0, totalOutputCgst - eligibleItcCgst),
        sgst: Math.max(0, totalOutputSgst - eligibleItcSgst),
        total: netGstPayable
      }
    },
    gstr2bReconciliation: [
      { supplierName: 'MedSource Pharma Distributors Pvt Ltd', gstin: '29AABCM8234M1Z5', invoiceNo: 'INV/MED/26/9041', date: '2026-11-10', taxable: purchaseTaxable, itcClaimed: eligibleItcCgst + eligibleItcSgst, gstr2bStatus: 'MATCHED' },
      { supplierName: 'Cipla Depot Logistics', gstin: '27AAACC1123J1Z8', invoiceNo: 'INV/CIP/26/4102', date: '2026-11-04', taxable: 18500, itcClaimed: 2220, gstr2bStatus: 'MATCHED' }
    ],
    itcLedger: {
      openingBalance: 12450.00,
      currentInwardCredit: totalItc,
      utilizedForOutputLiability: Math.min(totalOutputGst, totalItc + 12450),
      closingItcBalance: Math.max(0, (totalItc + 12450) - totalOutputGst)
    }
  });
});

// -------------------------------------------------------------
// 11. SYNC CENTER (OFFLINE-FIRST ARCHITECTURE)
// -------------------------------------------------------------
app.get('/api/sync/status', (req, res) => {
  res.json({
    online: true,
    lastSuccessfulSync: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    pendingTransactionsCount: syncQueue.length,
    failedRecords: [],
    syncEngineStatus: 'Healthy',
    cloudEndpoint: 'https://cloud-api.pharmaseven.codesseven.com/v1/sync'
  });
});

app.post('/api/sync/push', async (req, res) => {
  const { batchId, transactions = [], idempotencyKey } = req.body;
  let syncedInvoicesCount = 0;

  for (const record of transactions) {
    if (record.type === 'INVOICE' && record.payload) {
      const invPayload = record.payload;
      const invoiceNumber = invPayload.invoiceNumber;
      
      // Ensure idempotency: avoid inserting duplicate invoice
      const alreadyExists = invoices.some(i => 
        (invPayload.id && i.id === invPayload.id) || 
        (invoiceNumber && i.invoiceNumber === invoiceNumber)
      );

      if (!alreadyExists) {
        const tenantId = invPayload.tenantId || getTenantId(req) || 'TNT-RETAIL-001';
        const invoiceToSave = {
          ...invPayload,
          id: invPayload.id || `INV-OFFLINE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          tenantId,
          date: invPayload.date || record.timestamp || new Date().toISOString(),
          paymentStatus: invPayload.paymentStatus || 'Paid',
          isOfflineSynced: true,
          syncedAt: new Date().toISOString()
        };

        // Deduct inventory batch quantities if items are present
        if (Array.isArray(invoiceToSave.items)) {
          invoiceToSave.items.forEach(item => {
            const batch = batches.find(b => b.tenantId === tenantId && b.batchNumber === item.batchNumber);
            if (batch) {
              batch.quantity = Math.max(0, batch.quantity - (Number(item.quantity) || 1));
            }
          });
        }

        invoices.unshift(invoiceToSave);
        syncedInvoicesCount++;

        // Persist to native SQLite database
        try {
          if (dbManager && typeof dbManager.recordInvoice === 'function') {
            await dbManager.recordInvoice(invoiceToSave);
          }
        } catch (e) {
          console.warn('[SYNC ENGINE] SQLite invoice persist error:', e.message);
        }
      }
    }
  }

  if (syncedInvoicesCount > 0) {
    persistStore();
    logActivity('Offline Sync Engine', 'Offline Invoices Auto-Synced', `Successfully ingested ${syncedInvoicesCount} emergency offline invoices into server database`, 'Sync Center');
  }

  res.json({
    success: true,
    acknowledgedCount: transactions.length,
    syncedInvoicesCount,
    serverTimestamp: new Date().toISOString(),
    idempotencyKey
  });
});

// -------------------------------------------------------------
// 12. ADMIN, BRANCHES & USERS
// -------------------------------------------------------------
app.get('/api/admin/branches', (req, res) => res.json(branches));
app.get('/api/admin/users', (req, res) => res.json(users));
app.get('/api/admin/logs', (req, res) => res.json(activityLogs));

// -------------------------------------------------------------
// 12.5 DATABASE ENGINE HEALTH & CONNECTION STATUS (POSTGRESQL + SQLITE)
// -------------------------------------------------------------
app.get('/api/database/status', async (req, res) => {
  try {
    const status = await dbManager.getStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 13. STATIC FRONTEND ASSETS & SPA ROUTING (LIVE DEPLOYMENT READY)
// -------------------------------------------------------------
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const server = app.listen(PORT, async () => {
  console.log(`[PHARMA SEVEN] Backend Server running on port ${PORT}`);
  console.log(`Product: PHARMA SEVEN - A Product by CODESSEVEN`);
  console.log(`Architecture: Multi-Tenant Medical Store SaaS Platform`);

  // Initialize Dual-Engine Database (PostgreSQL + SQLite)
  try {
    await dbManager.initialize({ medicines, batches, customers, suppliers });
  } catch (err) {
    console.warn('[DATABASE] Database initialization notice:', err.message);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const fallbackPort = Number(PORT) + 1;
    console.warn(`[PHARMA SEVEN] Port ${PORT} in use. Attempting fallback port ${fallbackPort}...`);
    const fallbackServer = app.listen(fallbackPort, () => {
      console.log(`[PHARMA SEVEN] Backend Server running on fallback port ${fallbackPort}`);
      console.log(`Product: PHARMA SEVEN - A Product by CODESSEVEN`);
    });
    fallbackServer.on('error', (fallbackErr) => {
      console.error('[PHARMA SEVEN] Fallback server error:', fallbackErr.message);
    });
  } else {
    console.error('[PHARMA SEVEN] Server encountered error:', err.message);
  }
});
