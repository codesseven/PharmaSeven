// PHARMA SEVEN - Enterprise In-Memory & Persistent Data Store
// A Product by CODESSEVEN

export const defaultBranches = [
  { id: 'BR-001', name: 'Downtown Flagship', code: 'DF-01', address: '14, Commercial Plaza, Brigade Road, Bengaluru', phone: '+91 80 4123 9081', isMain: true, gstNumber: '29ABCDE1234F1Z5', dlNumber: 'KA-B1-20B-7821, KA-B1-21B-7822' },
  { id: 'BR-002', name: 'Apollo Crossing Branch', code: 'AC-02', address: '88, Hospital Corridor, Bannerghatta Road, Bengaluru', phone: '+91 80 4155 8820', isMain: false, gstNumber: '29ABCDE1234F1Z5', dlNumber: 'KA-B2-20B-9012, KA-B2-21B-9013' },
  { id: 'BR-003', name: 'Metro Health Hub', code: 'MH-03', address: 'Shop 12, Metro Station Concourse, Indiranagar, Bengaluru', phone: '+91 80 4188 3311', isMain: false, gstNumber: '29ABCDE1234F1Z5', dlNumber: 'KA-B3-20B-4321, KA-B3-21B-4322' },
];

export const defaultUsers = [
  { id: 'USR-001', name: 'Dr. Suresh Varma', email: 'admin@pharmaseven.codesseven.com', role: 'Super Admin', branchId: 'BR-001', phone: '+91 98450 11223', active: true },
  { id: 'USR-002', name: 'Kavita Nair, B.Pharm', email: 'pharmacist@pharmaseven.codesseven.com', role: 'Pharmacist', branchId: 'BR-001', phone: '+91 98450 22334', active: true, regNo: 'KSPC/2018/48912' },
  { id: 'USR-003', name: 'Rahul Deshmukh', email: 'billing@pharmaseven.codesseven.com', role: 'Billing Staff', branchId: 'BR-001', phone: '+91 98450 33445', active: true },
  { id: 'USR-004', name: 'Ananya Roy', email: 'inventory@pharmaseven.codesseven.com', role: 'Inventory Manager', branchId: 'BR-001', phone: '+91 98450 44556', active: true },
  { id: 'USR-005', name: 'Manish Chawla, CA', email: 'accountant@pharmaseven.codesseven.com', role: 'Accountant', branchId: 'BR-001', phone: '+91 98450 55667', active: true },
  { id: 'USR-006', name: 'Vikramaditya Rao', email: 'manager@pharmaseven.codesseven.com', role: 'Branch Manager', branchId: 'BR-002', phone: '+91 98450 66778', active: true },
];

export const defaultMedicines = [
  {
    id: 'MED-001',
    name: 'Augmentin 625 Duo Tablet',
    genericName: 'Amoxicillin and Potassium Clavulanate Tablets IP',
    brand: 'Augmentin',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
    category: 'Antibiotics',
    salt: 'Amoxicillin + Clavulanate',
    hsnCode: '30041010',
    gstRate: 12,
    mrp: 223.50,
    purchasePrice: 172.00,
    sellingPrice: 205.00,
    barcode: '8901030829145',
    rackNumber: 'A1-04',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 25,
    unit: 'Strip of 10'
  },
  {
    id: 'MED-002',
    name: 'Pan-D Capsule',
    genericName: 'Pantoprazole Gastro-resistant and Domperidone Prolonged-release Capsules IP',
    brand: 'Pan-D',
    manufacturer: 'Alkem Laboratories Ltd',
    composition: 'Pantoprazole 40mg + Domperidone 30mg',
    category: 'Gastrointestinal',
    salt: 'Pantoprazole + Domperidone',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 199.00,
    purchasePrice: 142.00,
    sellingPrice: 180.00,
    barcode: '8901234567890',
    rackNumber: 'B2-01',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 30,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-003',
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
    id: 'MED-004',
    name: 'Azithral 500 Tablet',
    genericName: 'Azithromycin Tablets IP 500mg',
    brand: 'Azithral',
    manufacturer: 'Alembic Pharmaceuticals Ltd',
    composition: 'Azithromycin 500mg',
    category: 'Antibiotics',
    salt: 'Azithromycin',
    hsnCode: '30041010',
    gstRate: 12,
    mrp: 132.00,
    purchasePrice: 98.00,
    sellingPrice: 120.00,
    barcode: '8901030718224',
    rackNumber: 'A2-08',
    prescriptionCategory: 'Schedule H1',
    status: 'Active',
    minStockLevel: 20,
    unit: 'Strip of 5'
  },
  {
    id: 'MED-005',
    name: 'Telma-H Tablet',
    genericName: 'Telmisartan and Hydrochlorothiazide Tablets IP',
    brand: 'Telma-H',
    manufacturer: 'Glenmark Pharmaceuticals Ltd',
    composition: 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg',
    category: 'Cardiovascular',
    salt: 'Telmisartan + Hydrochlorothiazide',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 285.00,
    purchasePrice: 210.00,
    sellingPrice: 260.00,
    barcode: '8901148209122',
    rackNumber: 'C1-03',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 20,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-006',
    name: 'Glycomet-GP 2 Tablet',
    genericName: 'Metformin Hydrochloride (SR) and Glimepiride Tablets IP',
    brand: 'Glycomet-GP',
    manufacturer: 'USV Private Limited',
    composition: 'Glimepiride 2mg + Metformin 500mg SR',
    category: 'Diabetic Care',
    salt: 'Glimepiride + Metformin',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 145.00,
    purchasePrice: 105.00,
    sellingPrice: 132.00,
    barcode: '8901328901234',
    rackNumber: 'C2-05',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 25,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-007',
    name: 'Montair-LC Tablet',
    genericName: 'Montelukast Sodium and Levocetirizine Hydrochloride Tablets IP',
    brand: 'Montair-LC',
    manufacturer: 'Cipla Ltd',
    composition: 'Montelukast 10mg + Levocetirizine 5mg',
    category: 'Respiratory',
    salt: 'Montelukast + Levocetirizine',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 210.00,
    purchasePrice: 155.00,
    sellingPrice: 190.00,
    barcode: '8901117189028',
    rackNumber: 'B1-12',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 20,
    unit: 'Strip of 10'
  },
  {
    id: 'MED-008',
    name: 'Shelcal 500 Tablet',
    genericName: 'Calcium and Vitamin D3 Tablets IP',
    brand: 'Shelcal',
    manufacturer: 'Torrent Pharmaceuticals Ltd',
    composition: 'Calcium Carbonate 1250mg + Vitamin D3 250 IU',
    category: 'Vitamins & Minerals',
    salt: 'Calcium + Cholecalciferol',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 131.00,
    purchasePrice: 95.00,
    sellingPrice: 118.00,
    barcode: '8901234987654',
    rackNumber: 'D1-02',
    prescriptionCategory: 'OTC',
    status: 'Active',
    minStockLevel: 30,
    unit: 'Strip of 15'
  },
  {
    id: 'MED-009',
    name: 'Tramazac 50mg Capsule',
    genericName: 'Tramadol Hydrochloride Capsules IP',
    brand: 'Tramazac',
    manufacturer: 'Zydus Healthcare Ltd',
    composition: 'Tramadol HCl 50mg',
    category: 'Analgesics & Opioids',
    salt: 'Tramadol',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 82.00,
    purchasePrice: 58.00,
    sellingPrice: 75.00,
    barcode: '8901234678129',
    rackNumber: 'LOCK-01',
    prescriptionCategory: 'Schedule H1',
    status: 'Active',
    minStockLevel: 10,
    unit: 'Strip of 10'
  },
  {
    id: 'MED-010',
    name: 'Asthalin Inhaler 100mcg',
    genericName: 'Salbutamol Inhalation Aerosol IP',
    brand: 'Asthalin',
    manufacturer: 'Cipla Ltd',
    composition: 'Salbutamol 100mcg per actuation (200 MDI doses)',
    category: 'Respiratory',
    salt: 'Salbutamol',
    hsnCode: '30049099',
    gstRate: 12,
    mrp: 165.00,
    purchasePrice: 120.00,
    sellingPrice: 150.00,
    barcode: '8901117189999',
    rackNumber: 'B3-04',
    prescriptionCategory: 'Schedule H',
    status: 'Active',
    minStockLevel: 15,
    unit: 'Canister'
  }
];

export const defaultBatches = [
  { id: 'BAT-001', medicineId: 'MED-001', batchNumber: 'AUG24B10', mfgDate: '2024-06-01', expiryDate: '2026-05-31', quantity: 64, purchasePrice: 172.00, mrp: 223.50, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-002', medicineId: 'MED-002', batchNumber: 'PND24A02', mfgDate: '2024-04-15', expiryDate: '2026-03-31', quantity: 82, purchasePrice: 142.00, mrp: 199.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-003', medicineId: 'MED-003', batchNumber: 'DLO24F18', mfgDate: '2024-07-01', expiryDate: '2027-06-30', quantity: 120, purchasePrice: 24.00, mrp: 33.60, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-004', medicineId: 'MED-004', batchNumber: 'AZT24C05', mfgDate: '2024-03-01', expiryDate: '2026-02-28', quantity: 18, purchasePrice: 98.00, mrp: 132.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-005', medicineId: 'MED-005', batchNumber: 'TEL23H04', mfgDate: '2023-08-01', expiryDate: '2026-11-20', quantity: 6, purchasePrice: 210.00, mrp: 285.00, branchId: 'BR-001', status: 'Near Expiry' }, // Within 10 days
  { id: 'BAT-006', medicineId: 'MED-006', batchNumber: 'GLY23K09', mfgDate: '2023-10-10', expiryDate: '2026-12-15', quantity: 12, purchasePrice: 105.00, mrp: 145.00, branchId: 'BR-001', status: 'Near Expiry' }, // Within 35 days
  { id: 'BAT-007', medicineId: 'MED-007', batchNumber: 'MON23D01', mfgDate: '2023-04-01', expiryDate: '2026-10-15', quantity: 5, purchasePrice: 155.00, mrp: 210.00, branchId: 'BR-001', status: 'Expired' }, // Expired last month
  { id: 'BAT-008', medicineId: 'MED-008', batchNumber: 'SHL24J12', mfgDate: '2024-09-01', expiryDate: '2026-08-31', quantity: 95, purchasePrice: 95.00, mrp: 131.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-009', medicineId: 'MED-009', batchNumber: 'TRM24M03', mfgDate: '2024-05-15', expiryDate: '2026-04-30', quantity: 24, purchasePrice: 58.00, mrp: 82.00, branchId: 'BR-001', status: 'Safe' },
  { id: 'BAT-010', medicineId: 'MED-010', batchNumber: 'AST24L08', mfgDate: '2024-08-20', expiryDate: '2026-07-31', quantity: 38, purchasePrice: 120.00, mrp: 165.00, branchId: 'BR-001', status: 'Safe' },
];

export const defaultCustomers = [
  { id: 'CUST-001', name: 'Rajesh Kumar Sharma', phone: '+91 98765 43210', email: 'rajesh.sharma@gmail.com', address: '402, Green Glen Layout, Bellandur, Bengaluru', outstandingBalance: 1250.00, creditLimit: 5000.00, allergies: 'Penicillin allergy noted', gstin: '' },
  { id: 'CUST-002', name: 'Dr. Priya Venkatraman', phone: '+91 98401 23456', email: 'dr.priya.v@healthclinic.org', address: '12, 4th Cross, Malleshwaram, Bengaluru', outstandingBalance: 0.00, creditLimit: 25000.00, allergies: 'None', gstin: '29AABCP9876A1Z3' },
  { id: 'CUST-003', name: 'Amitabha Sengupta', phone: '+91 98203 45678', email: 'asengupta@rediffmail.com', address: '8B, Diamond District, Old Airport Rd, Bengaluru', outstandingBalance: 450.00, creditLimit: 3000.00, allergies: 'Aspirin sensitive', gstin: '' },
  { id: 'CUST-004', name: 'Sunita Verma', phone: '+91 98112 34567', email: 'sunita.v@outlook.com', address: '55, 1st Main, Koramangala 4th Block, Bengaluru', outstandingBalance: 0.00, creditLimit: 2000.00, allergies: 'None', gstin: '' },
];

export const defaultSuppliers = [
  { id: 'SUP-001', name: 'MedSource Pharma Distributors Pvt Ltd', contactPerson: 'Anil Agarwal', phone: '+91 98860 12345', email: 'orders@medsourcepharma.in', address: 'Plot 45, Peenya Industrial Area 2nd Stage, Bengaluru 560058', gstin: '29AABCM8234M1Z5', drugLicence: 'DL-20B-KA-7821, DL-21B-KA-7822', outstandingPayables: 45800.00, paymentTerms: '30 Days Net' },
  { id: 'SUP-002', name: 'Alkem Health Logistics LLP', contactPerson: 'Deepak Patel', phone: '+91 98860 67890', email: 'sales.south@alkemlogistics.com', address: 'No 18, Transport Street, Kalasipalyam, Bengaluru 560002', gstin: '29AACCA1289K1ZR', drugLicence: 'DL-20B-KA-9012, DL-21B-KA-9013', outstandingPayables: 28400.00, paymentTerms: '15 Days Net' },
  { id: 'SUP-003', name: 'Cipla Genuine Depot', contactPerson: 'Ramesh Hegde', phone: '+91 98860 99887', email: 'depot.bangalore@cipla.com', address: 'Warehouse 4, Electronic City Phase 1, Bengaluru 560100', gstin: '29AAACS4590P1ZN', drugLicence: 'DL-20B-KA-4321, DL-21B-KA-4322', outstandingPayables: 12200.00, paymentTerms: 'Cash / 7 Days' },
];

export const defaultInvoices = [
  {
    id: 'INV-2026-1089',
    invoiceNumber: 'PS/DF/26/1089',
    date: '2026-11-11T19:42:00Z',
    branchId: 'BR-001',
    branchName: 'Downtown Flagship',
    customerId: 'CUST-001',
    customerName: 'Rajesh Kumar Sharma',
    customerPhone: '+91 98765 43210',
    doctorName: 'Dr. S. K. Gupta, MD',
    doctorRegNo: 'KMC-41290',
    items: [
      { medicineId: 'MED-001', name: 'Augmentin 625 Duo Tablet', batchNumber: 'AUG24B10', expiryDate: '2026-05-31', quantity: 2, mrp: 223.50, rate: 205.00, discountPercent: 5, gstPercent: 12, amount: 389.50 },
      { medicineId: 'MED-002', name: 'Pan-D Capsule', batchNumber: 'PND24A02', expiryDate: '2026-03-31', quantity: 1, mrp: 199.00, rate: 180.00, discountPercent: 5, gstPercent: 12, amount: 171.00 },
      { medicineId: 'MED-003', name: 'Dolo 650 Tablet', batchNumber: 'DLO24F18', expiryDate: '2027-06-30', quantity: 2, mrp: 33.60, rate: 31.00, discountPercent: 0, gstPercent: 12, amount: 62.00 }
    ],
    subTotal: 622.50,
    discountTotal: 29.52,
    taxableAmount: 592.98,
    cgst: 35.58,
    sgst: 35.58,
    igst: 0.00,
    roundOff: 0.14,
    grandTotal: 664.00,
    paymentMethod: 'UPI',
    paymentStatus: 'Paid',
    cashierName: 'Rahul Deshmukh',
    pharmacistName: 'Kavita Nair, B.Pharm',
    prescriptionRequired: true
  },
  {
    id: 'INV-2026-1088',
    invoiceNumber: 'PS/DF/26/1088',
    date: '2026-11-11T18:15:00Z',
    branchId: 'BR-001',
    branchName: 'Downtown Flagship',
    customerId: 'CUST-004',
    customerName: 'Sunita Verma',
    customerPhone: '+91 98112 34567',
    doctorName: '',
    doctorRegNo: '',
    items: [
      { medicineId: 'MED-008', name: 'Shelcal 500 Tablet', batchNumber: 'SHL24J12', expiryDate: '2026-08-31', quantity: 2, mrp: 131.00, rate: 118.00, discountPercent: 10, gstPercent: 12, amount: 212.40 },
      { medicineId: 'MED-003', name: 'Dolo 650 Tablet', batchNumber: 'DLO24F18', expiryDate: '2027-06-30', quantity: 1, mrp: 33.60, rate: 31.00, discountPercent: 0, gstPercent: 12, amount: 31.00 }
    ],
    subTotal: 267.00,
    discountTotal: 23.60,
    taxableAmount: 243.40,
    cgst: 14.60,
    sgst: 14.60,
    igst: 0.00,
    roundOff: 0.40,
    grandTotal: 273.00,
    paymentMethod: 'Cash',
    paymentStatus: 'Paid',
    cashierName: 'Rahul Deshmukh',
    pharmacistName: 'Kavita Nair, B.Pharm',
    prescriptionRequired: false
  }
];

export const defaultScheduleHRegister = [
  {
    id: 'SCH-001',
    invoiceNumber: 'PS/DF/26/1089',
    date: '2026-11-11',
    patientName: 'Rajesh Kumar Sharma',
    patientAddress: '402, Green Glen Layout, Bellandur, Bengaluru',
    patientPhone: '+91 98765 43210',
    doctorName: 'Dr. S. K. Gupta, MD (Med)',
    doctorRegNo: 'KMC-41290',
    doctorAddress: 'Gupta Medical Clinic, Indiranagar, Bengaluru',
    medicineName: 'Augmentin 625 Duo Tablet',
    batchNumber: 'AUG24B10',
    quantityDispensed: 20, // 2 strips of 10
    pharmacistName: 'Kavita Nair, B.Pharm (Reg: KSPC/2018/48912)',
    prescriptionCategory: 'Schedule H'
  },
  {
    id: 'SCH-002',
    invoiceNumber: 'PS/DF/26/1084',
    date: '2026-11-10',
    patientName: 'Amitabha Sengupta',
    patientAddress: '8B, Diamond District, Old Airport Rd, Bengaluru',
    patientPhone: '+91 98203 45678',
    doctorName: 'Dr. Ramesh Babu, MS, MCh',
    doctorRegNo: 'KMC-38821',
    doctorAddress: 'Apollo Speciality Hospitals, Bengaluru',
    medicineName: 'Azithral 500 Tablet',
    batchNumber: 'AZT24C05',
    quantityDispensed: 5, // 1 strip of 5
    pharmacistName: 'Kavita Nair, B.Pharm (Reg: KSPC/2018/48912)',
    prescriptionCategory: 'Schedule H1'
  }
];

export const defaultActivityLogs = [
  { id: 'LOG-001', timestamp: '2026-11-11T20:55:00Z', user: 'Rahul Deshmukh (Billing Staff)', action: 'Invoice Generated', details: 'Bill #PS/DF/26/1089 for ₹664.00 (Customer: Rajesh Kumar)', module: 'POS' },
  { id: 'LOG-002', timestamp: '2026-11-11T19:30:00Z', user: 'Kavita Nair (Pharmacist)', action: 'Rx Dispensation Logged', details: 'Schedule H Register updated for Augmentin 625 (Dr. S. K. Gupta)', module: 'Compliance' },
  { id: 'LOG-003', timestamp: '2026-11-11T18:10:00Z', user: 'Ananya Roy (Inventory)', action: 'Stock Quarantine Action', details: 'Batch MON23D01 (Montair-LC) moved to Expired Quarantine rack', module: 'Batch & Expiry' },
  { id: 'LOG-004', timestamp: '2026-11-11T16:00:00Z', user: 'Dr. Suresh Varma (Super Admin)', action: 'Tax Rules Verified', details: 'GST HSN rate table verified against CBIC circular 2026/pharma', module: 'Accounts & GST' },
  { id: 'LOG-005', timestamp: '2026-11-11T14:22:00Z', user: 'System Sync Engine', action: 'Offline Batch Synced', details: 'Sync key #SYNC-2026-881 processed 14 pending offline tickets', module: 'Sync Center' },
];

export const defaultExpenses = [
  { id: 'EXP-001', date: '2026-11-10', category: 'Cold Chain & Refrigeration Electricity', amount: 4800.00, paymentMode: 'Bank Transfer', notes: 'Walk-in vaccine & insulin cold room cooling backup', approvedBy: 'Dr. Suresh Varma' },
  { id: 'EXP-002', date: '2026-11-08', category: 'Pharmacy Packing & Thermal Rolls', amount: 1650.00, paymentMode: 'UPI', notes: '80mm BPA-free thermal rolls (50 units) + recyclable tamper-evident bags', approvedBy: 'Rahul Deshmukh' },
  { id: 'EXP-003', date: '2026-11-05', category: 'Drug Inspector Licence Verification Audit', amount: 3500.00, paymentMode: 'NEFT', notes: 'Statutory compliance renewal fee Form 20B/21B', approvedBy: 'Dr. Suresh Varma' },
];

export const defaultGovernmentNotices = [
  {
    id: 'NOTIF-001',
    title: 'Mandatory Digital Temperature Log & Cold-Chain Compliance for Vaccines and Biologicals',
    department: 'Food and Drugs Administration, Maharashtra (FDA)',
    refNumber: 'FDA/MHA/CIRC/2026/041',
    date: '2026-11-15',
    effectiveDate: '2026-12-01',
    category: 'Pharmacy Compliance',
    description: 'All wholesale distributors and retail chemists storing Schedule C/C1 biologicals, insulins, vaccines and sera must maintain automated calibrated temperature logs (2°C to 8°C) with battery backup. Inspection verification will be strictly enforced under Rule 64 & Rule 65.',
    sourceUrl: 'https://fda.maharashtra.gov.in',
    pdfUrl: '/documents/FDA_Circular_ColdChain_2026.pdf',
    severity: 'HIGH'
  },
  {
    id: 'NOTIF-002',
    title: 'Nationwide Class-II Drug Recall: Pantoprazole 40mg Injection Batch #PT24K09',
    department: 'Central Drugs Standard Control Organization (CDSCO)',
    refNumber: 'CDSCO/HQ/ALERT/2026/18',
    date: '2026-11-12',
    effectiveDate: '2026-11-12',
    category: 'Drug Recall',
    description: 'Immediate quarantine and recall of Batch #PT24K09 due to reported sub-potent dissolution results during routine state laboratory testing. All stocks must be returned to C&F depot within 14 days with credit note adjustment.',
    sourceUrl: 'https://cdsco.gov.in',
    pdfUrl: '/documents/CDSCO_Drug_Recall_PT24K09.pdf',
    severity: 'CRITICAL'
  },
  {
    id: 'NOTIF-003',
    title: 'Clarification on Input Tax Credit (ITC) Reversal on Expired / Damaged Medicines Returned',
    department: 'Central Board of Indirect Taxes and Customs (CBIC) - GST Policy Wing',
    refNumber: 'CBIC/GST/CIRC/219/09/2026',
    date: '2026-10-28',
    effectiveDate: '2026-10-28',
    category: 'GST & Tax',
    description: 'Under Section 17(5)(h) of the CGST Act, where expired medicines are destroyed by distributor/retailer, ITC must be reversed. If returned through commercial Credit Note under Section 34, tax adjustment is permissible subject to GSTR-1/GSTR-3B sync.',
    sourceUrl: 'https://cbic.gov.in',
    pdfUrl: '/documents/CBIC_Circular_Pharma_ITC_2026.pdf',
    severity: 'MEDIUM'
  },
  {
    id: 'NOTIF-004',
    title: 'Section 43B(h) Income Tax MSME Timely Settlement for Pharmaceutical Procurement',
    department: 'Central Board of Direct Taxes (CBDT), Ministry of Finance',
    refNumber: 'CBDT/IT/43BH/PHARMA/2026/02',
    date: '2026-10-15',
    effectiveDate: '2026-04-01',
    category: 'Income Tax',
    description: 'Payments to registered Micro & Small Enterprise pharma suppliers must be settled within 45 days (with agreement) or 15 days (without agreement) to claim deduction in financial year computation.',
    sourceUrl: 'https://incometaxindia.gov.in',
    pdfUrl: '/documents/CBDT_43Bh_Pharma_Guidelines.pdf',
    severity: 'MEDIUM'
  },
  {
    id: 'NOTIF-005',
    title: 'Mandatory Online Annual Retention Fee Submission for Drug Licenses (Form 20/21/20B/21B)',
    department: 'Food and Drugs Administration, Maharashtra (FDA)',
    refNumber: 'FDA/MHA/DL-RENEW/2026/102',
    date: '2026-09-30',
    effectiveDate: '2026-10-01',
    category: 'License Renewal',
    description: 'Chemists and wholesalers due for five-year drug license retention fee in FY 2026-27 must complete online portal filing and pharmacist registration validation at least 60 days prior to license anniversary.',
    sourceUrl: 'https://fda.maharashtra.gov.in',
    pdfUrl: '/documents/FDA_Retention_Fee_Notice_2026.pdf',
    severity: 'HIGH'
  },
  {
    id: 'NOTIF-006',
    title: 'CDSCO Monthly Not-of-Standard-Quality (NSQ) Drug Alert & Quarantine Directive',
    department: 'Central Drugs Standard Control Organization (CDSCO)',
    refNumber: 'CDSCO/ALERT/NSQ/2026/05',
    date: '2026-09-18',
    effectiveDate: '2026-09-18',
    category: 'Drug Ban / NSQ',
    description: 'Monthly national drug surveillance report declared 14 batches of antibiotics and analgesics as Not-of-Standard-Quality. All stockists and retailers instructed to cease sale and freeze batches in ERP systems.',
    sourceUrl: 'https://cdsco.gov.in',
    pdfUrl: '/documents/CDSCO_NSQ_Monthly_Alert_2026.pdf',
    severity: 'HIGH'
  }
];

export const defaultComplianceDocuments = [
  {
    id: 'DOC-001',
    title: 'Retail Drug License Form 20 (Allopathic Non-Specified)',
    docType: 'Drug License Form 20',
    licenseNumber: 'MH-MZ4-20-182945',
    issueDate: '2022-04-10',
    expiryDate: '2027-04-09',
    issuingAuthority: 'Assistant Commissioner & Licensing Authority, FDA Maharashtra',
    status: 'ACTIVE',
    renewalWindow: '60 Days Prior',
    fileUrl: '/docs/Form_20_License.pdf'
  },
  {
    id: 'DOC-002',
    title: 'Retail Drug License Form 21 (Schedule C and C1 Biologicals)',
    docType: 'Drug License Form 21',
    licenseNumber: 'MH-MZ4-21-182946',
    issueDate: '2022-04-10',
    expiryDate: '2027-04-09',
    issuingAuthority: 'Assistant Commissioner & Licensing Authority, FDA Maharashtra',
    status: 'ACTIVE',
    renewalWindow: '60 Days Prior',
    fileUrl: '/docs/Form_21_License.pdf'
  },
  {
    id: 'DOC-003',
    title: 'Wholesale Drug License Form 20B (Wholesale Non-Specified)',
    docType: 'Drug License Form 20B',
    licenseNumber: 'MH-MZ4-20B-182947',
    issueDate: '2023-01-15',
    expiryDate: '2028-01-14',
    issuingAuthority: 'Joint Commissioner (HQ), FDA Maharashtra',
    status: 'ACTIVE',
    renewalWindow: '90 Days Prior',
    fileUrl: '/docs/Form_20B_Wholesale.pdf'
  },
  {
    id: 'DOC-004',
    title: 'Wholesale Drug License Form 21B (Wholesale Schedule C & C1)',
    docType: 'Drug License Form 21B',
    licenseNumber: 'MH-MZ4-21B-182948',
    issueDate: '2023-01-15',
    expiryDate: '2028-01-14',
    issuingAuthority: 'Joint Commissioner (HQ), FDA Maharashtra',
    status: 'ACTIVE',
    renewalWindow: '90 Days Prior',
    fileUrl: '/docs/Form_21B_Wholesale.pdf'
  },
  {
    id: 'DOC-005',
    title: 'GST Registration Certificate (Form GST REG-06)',
    docType: 'GST Certificate',
    licenseNumber: '27AABCS1429K1Z5',
    issueDate: '2021-07-01',
    expiryDate: 'PERPETUAL',
    issuingAuthority: 'Government of India / State of Maharashtra',
    status: 'ACTIVE',
    renewalWindow: 'Annual Return Only',
    fileUrl: '/docs/GST_REG_06.pdf'
  },
  {
    id: 'DOC-006',
    title: 'Pharmacist Council Registration Certificate',
    docType: 'Pharmacist Certificate',
    licenseNumber: 'MSPC/2019/58291',
    issueDate: '2019-06-20',
    expiryDate: '2029-12-31',
    issuingAuthority: 'Maharashtra State Pharmacy Council',
    status: 'ACTIVE',
    renewalWindow: 'Annual Renewal',
    fileUrl: '/docs/MSPC_Registration.pdf'
  },
  {
    id: 'DOC-007',
    title: 'Fire Safety NOC & Municipal Trade License',
    docType: 'Trade & Fire NOC',
    licenseNumber: 'PMC/FIRE/2026/891',
    issueDate: '2026-01-10',
    expiryDate: '2027-01-09',
    issuingAuthority: 'Pune Municipal Corporation Fire Department',
    status: 'ACTIVE',
    renewalWindow: '30 Days Prior',
    fileUrl: '/docs/Fire_NOC_2026.pdf'
  },
  {
    id: 'DOC-008',
    title: 'Annual CA Statutory Audit Report & Tax Audit (3CA/3CD)',
    docType: 'CA Financial Audit',
    licenseNumber: 'CA/AUD/2024-25/088',
    issueDate: '2025-09-25',
    expiryDate: 'PERPETUAL',
    issuingAuthority: 'M/s S. P. Deshmukh & Associates, Chartered Accountants',
    status: 'ACTIVE',
    renewalWindow: 'FY Cycle',
    fileUrl: '/docs/CA_Audit_Report_2024_25.pdf'
  }
];

export const defaultScheduleXRegister = [
  {
    id: 'SCHX-001',
    date: '2026-11-20',
    drugName: 'Alprazolam 0.5mg Tablet',
    batchNumber: 'ALP24H01',
    openingBalance: 120,
    inwardQty: 0,
    dispensedQty: 10,
    closingBalance: 110,
    patientName: 'Sunil Kulkarni',
    patientAddress: 'Flat 12, Mayur Vihar, Pune',
    doctorName: 'Dr. Vivek Ranade, MD (Psychiatry)',
    doctorRegNo: 'MMC-67210',
    prescriptionDate: '2026-11-20',
    invoiceNumber: 'INV-2026-0891',
    pharmacistName: 'Kavita Nair, B.Pharm',
    cabinetVerified: true
  },
  {
    id: 'SCHX-002',
    date: '2026-11-18',
    drugName: 'Clonazepam 0.5mg Tablet',
    batchNumber: 'CLO24J14',
    openingBalance: 90,
    inwardQty: 50,
    dispensedQty: 15,
    closingBalance: 125,
    patientName: 'Meenakshi Iyer',
    patientAddress: 'B-4, Kalyani Nagar, Pune',
    doctorName: 'Dr. Anita Joshi, MD (Neuro)',
    doctorRegNo: 'MMC-55412',
    prescriptionDate: '2026-11-18',
    invoiceNumber: 'INV-2026-0872',
    pharmacistName: 'Kavita Nair, B.Pharm',
    cabinetVerified: true
  }
];

export const defaultExpiredMedicineRegister = [
  {
    id: 'EXP-REG-001',
    date: '2026-11-10',
    medicineName: 'Montair-LC Kid Syrup',
    genericName: 'Montelukast + Levocetirizine Syrup',
    batchNumber: 'MON23D01',
    manufacturer: 'Cipla Limited',
    expiryDate: '2026-10-31',
    quantity: 12,
    acquisitionCost: 960.00,
    status: 'QUARANTINED',
    witnessName: 'Ananya Roy (Inventory)',
    inspectorNotes: 'Moved to dedicated locked Red Quarantine Bin pending manufacturer replacement credit note.',
    creditNoteRef: 'CN-CIPLA-PENDING'
  },
  {
    id: 'EXP-REG-002',
    date: '2026-10-25',
    medicineName: 'Cefixime 200mg Tablet',
    genericName: 'Cefixime Tablets IP 200mg',
    batchNumber: 'CFX23C12',
    manufacturer: 'Alkem Laboratories Ltd',
    expiryDate: '2026-09-30',
    quantity: 20,
    acquisitionCost: 1450.00,
    status: 'SUPPLIER_RETURNED',
    witnessName: 'Dr. Suresh Varma',
    inspectorNotes: 'Handed over to Alkem distributor delivery agent against official Return Acknowledgement Voucher.',
    creditNoteRef: 'CN-ALK-2026-041'
  }
];

export const defaultFdaInspectionChecklist = [
  { id: 'CHK-01', item: 'Display of Original Drug Licenses (Form 20/21/20B/21B) in conspicuous premises', category: 'Licensing', compliant: true, remarks: 'Mounted in glass frame behind counter.' },
  { id: 'CHK-02', item: 'Registered Pharmacist physically present during operating hours (Reg No displayed)', category: 'Staffing', compliant: true, remarks: 'Kavita Nair, Reg MSPC/2019/58291 verified.' },
  { id: 'CHK-03', item: 'Schedule H and H1 Registers maintained with doctor reg no, patient details & signature', category: 'Registers', compliant: true, remarks: 'Digital + physical backup verified.' },
  { id: 'CHK-04', item: 'Cold Storage equipment functional with calibrated temperature indicator (2°C to 8°C)', category: 'Storage', compliant: true, remarks: 'Temperature maintained at 4.2°C.' },
  { id: 'CHK-05', item: 'Separate segregated & clearly labeled "Quarantine / Expired Goods Not for Sale" rack', category: 'Storage', compliant: true, remarks: 'Red quarantine bin locked.' },
  { id: 'CHK-06', item: 'Computerized sales invoices with batch number, expiry date & doctor name', category: 'Invoicing', compliant: true, remarks: 'Form 20/21 compliant billing active.' },
  { id: 'CHK-07', item: 'Genuine purchase invoices with supplier GSTIN and drug license number records', category: 'Purchases', compliant: true, remarks: 'Supplier DL 20B/21B recorded on GRN.' },
  { id: 'CHK-08', item: 'Pest control and rodent control contract & treatment certificates up to date', category: 'Hygiene', compliant: true, remarks: 'Quarterly pest audit done on 01-Nov-2026.' },
  { id: 'CHK-09', item: 'Schedule X / NDPS stock stored in separate double-lock almirah with dedicated key custody', category: 'Controlled Drugs', compliant: true, remarks: 'Double-lock verified by in-charge.' },
  { id: 'CHK-10', item: 'Clean disposal records for broken, contaminated and expired pharmaceuticals', category: 'Disposal', compliant: true, remarks: 'Disposal register maintained.' }
];
