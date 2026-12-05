-- CreateTable
CREATE TABLE "SuperAdmin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "adminLevel" TEXT NOT NULL DEFAULT 'ROOT_SUPER_ADMIN',
    "subAdminRole" TEXT NOT NULL DEFAULT 'ROOT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT true,
    "twoFactorSecret" TEXT,
    "lastLoginAt" DATETIME,
    "lastLoginIp" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SubAdmin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "role" TEXT NOT NULL DEFAULT 'CUSTOMER_SUPPORT',
    "permissionScopes" JSONB NOT NULL DEFAULT ["SUPPORT_TICKETS_VIEW", "SUPPORT_TICKETS_RESOLVE"],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SubAdmin_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "SuperAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orgCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerEmail" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "phone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT,
    "tenantCode" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "brandName" TEXT,
    "tradeName" TEXT,
    "businessType" TEXT NOT NULL DEFAULT 'RETAIL_PHARMACY',
    "primaryEmail" TEXT NOT NULL,
    "primaryPhone" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "panNumber" TEXT,
    "cinNumber" TEXT,
    "gstin" TEXT,
    "status" TEXT NOT NULL DEFAULT 'TRIAL',
    "subscriptionPlanType" TEXT DEFAULT 'RETAIL_ONLY',
    "ownerUserCode" TEXT,
    "suspensionReason" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Tenant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Pharmacy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "businessId" TEXT,
    "drugLicence20B" TEXT,
    "drugLicence21B" TEXT,
    "drugLicenceValidUpto" DATETIME,
    "fssaiNumber" TEXT,
    "pharmacistInCharge" TEXT,
    "pharmacistCouncilReg" TEXT,
    "logoUrl" TEXT,
    "upiId" TEXT,
    "thermalHeader" TEXT,
    "thermalFooter" TEXT,
    "returnPolicyTerms" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Pharmacy_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Distributor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "businessId" TEXT,
    "wholesaleDlNo" TEXT,
    "wholesaleDlNo20B" TEXT,
    "wholesaleDlNo21B" TEXT,
    "fssaiNumber" TEXT,
    "panNumber" TEXT,
    "bankName" TEXT,
    "bankAccountNumber" TEXT,
    "bankIfsc" TEXT,
    "bankBranch" TEXT,
    "warehouseAddress" TEXT,
    "warehouseCity" TEXT,
    "warehouseState" TEXT,
    "warehousePincode" TEXT,
    "warehouseCapacitySqFt" INTEGER DEFAULT 5000,
    "verificationStatus" TEXT NOT NULL DEFAULT 'APPROVED',
    "verifiedAt" DATETIME,
    "verifiedBy" TEXT,
    "rejectionReason" TEXT,
    "defaultCreditDays" INTEGER NOT NULL DEFAULT 30,
    "defaultRoute" TEXT,
    "ewayUsername" TEXT,
    "transporterId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Distributor_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "B2BConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "distributorTenantId" TEXT NOT NULL,
    "retailerTenantId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "requestedBy" TEXT NOT NULL DEFAULT 'DISTRIBUTOR',
    "creditLimit" REAL NOT NULL DEFAULT 100000.00,
    "creditDays" INTEGER NOT NULL DEFAULT 30,
    "pricingCategory" TEXT NOT NULL DEFAULT 'Standard B2B',
    "outstandingBalance" REAL NOT NULL DEFAULT 0.00,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "B2BConnection_distributorTenantId_fkey" FOREIGN KEY ("distributorTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BConnection_retailerTenantId_fkey" FOREIGN KEY ("retailerTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "B2BOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "distributorTenantId" TEXT NOT NULL,
    "retailerTenantId" TEXT NOT NULL,
    "retailerName" TEXT NOT NULL,
    "retailerGstin" TEXT,
    "retailerAddress" TEXT,
    "retailerPhone" TEXT,
    "orderDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PLACED',
    "subTotal" REAL NOT NULL DEFAULT 0.00,
    "taxAmount" REAL NOT NULL DEFAULT 0.00,
    "discountAmount" REAL NOT NULL DEFAULT 0.00,
    "totalAmount" REAL NOT NULL DEFAULT 0.00,
    "rejectionReason" TEXT,
    "transporterName" TEXT,
    "vehicleNumber" TEXT,
    "lrNumber" TEXT,
    "dispatchedAt" DATETIME,
    "deliveredAt" DATETIME,
    "itemsJson" JSONB NOT NULL DEFAULT [],
    "invoiceNumber" TEXT,
    "grnNumber" TEXT,
    "salesmanName" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "B2BOrder_distributorTenantId_fkey" FOREIGN KEY ("distributorTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BOrder_retailerTenantId_fkey" FOREIGN KEY ("retailerTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "B2BGRN" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "grnNumber" TEXT NOT NULL,
    "orderId" TEXT,
    "orderNumber" TEXT NOT NULL,
    "invoiceNumber" TEXT,
    "distributorTenantId" TEXT NOT NULL,
    "retailerTenantId" TEXT NOT NULL,
    "distributorName" TEXT NOT NULL,
    "receivedDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedBy" TEXT NOT NULL DEFAULT 'Store Pharmacist',
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "itemsJson" JSONB NOT NULL DEFAULT [],
    "totalAcceptedAmount" REAL NOT NULL DEFAULT 0.00,
    "totalDiscrepancyAmount" REAL NOT NULL DEFAULT 0.00,
    "discrepancyReason" TEXT,
    "retailerNotes" TEXT,
    "inwardedToStock" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "B2BGRN_distributorTenantId_fkey" FOREIGN KEY ("distributorTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BGRN_retailerTenantId_fkey" FOREIGN KEY ("retailerTenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WholesaleScheme" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "schemeName" TEXT NOT NULL,
    "medicineName" TEXT NOT NULL,
    "schemeType" TEXT NOT NULL DEFAULT 'BUY_X_GET_Y_FREE',
    "buyQuantity" INTEGER NOT NULL DEFAULT 10,
    "freeQuantity" INTEGER NOT NULL DEFAULT 1,
    "discountPercent" REAL NOT NULL DEFAULT 0.00,
    "minOrderValue" REAL NOT NULL DEFAULT 0.00,
    "startDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" DATETIME NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WholesaleScheme_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Warehouse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "warehouseCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "capacitySqFt" INTEGER NOT NULL DEFAULT 5000,
    "managerName" TEXT NOT NULL,
    "managerPhone" TEXT NOT NULL,
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Warehouse_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Salesman" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "routeArea" TEXT,
    "targetMonthlySales" REAL NOT NULL DEFAULT 500000.00,
    "commissionPercent" REAL NOT NULL DEFAULT 2.50,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Salesman_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Hospital" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "hospitalRegNo" TEXT,
    "totalBeds" INTEGER NOT NULL DEFAULT 50,
    "nabhAccredited" BOOLEAN NOT NULL DEFAULT false,
    "hasIcuDispensary" BOOLEAN NOT NULL DEFAULT true,
    "hasOtsDispensary" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Hospital_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GenericPharmacy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "drugLicence20B" TEXT,
    "drugLicence21B" TEXT,
    "pharmacistInCharge" TEXT,
    "genericSubstitutionsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultDiscountPct" REAL NOT NULL DEFAULT 20.0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GenericPharmacy_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "branchCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "isMainBranch" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Branch_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userCode" TEXT,
    "organizationId" TEXT,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "roleId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "roleName" TEXT NOT NULL DEFAULT 'Billing Staff',
    "phone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BusinessMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "roleName" TEXT NOT NULL DEFAULT 'Billing Staff',
    "permissions" JSONB NOT NULL DEFAULT [],
    "assignedWorkspaces" JSONB DEFAULT ["RETAIL"],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BusinessMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BusinessMember_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BusinessMember_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "expenseCode" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMode" TEXT NOT NULL DEFAULT 'Cash',
    "remarks" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Expense_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Expense_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StockTransfer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "transferNumber" TEXT NOT NULL,
    "sourceBranchId" TEXT NOT NULL,
    "targetBranchId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dispatchDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receiveDate" DATETIME,
    "notes" TEXT,
    "itemsJson" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockTransfer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StockTransfer_sourceBranchId_fkey" FOREIGN KEY ("sourceBranchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StockTransfer_targetBranchId_fkey" FOREIGN KEY ("targetBranchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Role_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SubscriptionPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planCode" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "targetBusinessType" TEXT NOT NULL DEFAULT 'RETAIL_PHARMACY',
    "planCategory" TEXT NOT NULL DEFAULT 'RETAIL_ONLY',
    "durationDays" INTEGER NOT NULL DEFAULT 365,
    "priceInr" REAL NOT NULL,
    "mrpInr" REAL NOT NULL,
    "maxBranches" INTEGER NOT NULL DEFAULT 1,
    "maxDevices" INTEGER NOT NULL DEFAULT 2,
    "maxUsers" INTEGER NOT NULL DEFAULT 5,
    "supportLevel" TEXT NOT NULL DEFAULT 'Standard Email',
    "trialEligible" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "features" JSONB NOT NULL DEFAULT [],
    "allowedModules" JSONB NOT NULL DEFAULT [],
    "allowedWorkspaces" JSONB NOT NULL DEFAULT ["RETAIL"],
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "License" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "licenseId" TEXT NOT NULL,
    "licenseKey" TEXT NOT NULL,
    "keySignature" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "businessType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "activationDate" DATETIME,
    "expiryDate" DATETIME NOT NULL,
    "graceEndDate" DATETIME NOT NULL,
    "gracePeriodDays" INTEGER NOT NULL DEFAULT 7,
    "maxBranches" INTEGER NOT NULL DEFAULT 1,
    "maxDevices" INTEGER NOT NULL DEFAULT 2,
    "maxUsers" INTEGER NOT NULL DEFAULT 5,
    "issuedBy" TEXT NOT NULL DEFAULT 'CODESSEVEN_ROOT',
    "customEntitlements" JSONB NOT NULL DEFAULT {},
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "License_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "License_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "planCategory" TEXT NOT NULL DEFAULT 'RETAIL_ONLY',
    "activeWorkspace" TEXT NOT NULL DEFAULT 'RETAIL',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Subscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paymentReference" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "paymentMode" TEXT NOT NULL,
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "bankReferenceNumber" TEXT,
    "invoiceNumber" TEXT,
    "sacCode" TEXT DEFAULT '998314',
    "baseAmount" REAL,
    "cgst" REAL,
    "sgst" REAL,
    "igst" REAL,
    "gstRate" REAL DEFAULT 18.00,
    "customerGstin" TEXT,
    "invoiceDate" DATETIME,
    "receiptData" JSONB,
    "approvedById" TEXT,
    "approvalNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" DATETIME,
    CONSTRAINT "Payment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "SuperAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "deviceFingerprint" TEXT NOT NULL,
    "deviceName" TEXT NOT NULL,
    "deviceType" TEXT NOT NULL DEFAULT 'DESKTOP',
    "operatingSystem" TEXT,
    "browser" TEXT,
    "ipAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AUTHORIZED',
    "registeredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Device_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Medicine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "genericName" TEXT,
    "brand" TEXT,
    "manufacturer" TEXT,
    "composition" TEXT,
    "category" TEXT NOT NULL,
    "salt" TEXT,
    "hsnCode" TEXT NOT NULL,
    "gstRate" REAL NOT NULL DEFAULT 12.0,
    "mrp" REAL NOT NULL,
    "purchasePrice" REAL NOT NULL,
    "sellingPrice" REAL NOT NULL,
    "barcode" TEXT,
    "rackNumber" TEXT,
    "prescriptionCategory" TEXT NOT NULL DEFAULT 'OTC',
    "status" TEXT NOT NULL DEFAULT 'Active',
    "minStockLevel" INTEGER NOT NULL DEFAULT 10,
    "unit" TEXT NOT NULL DEFAULT 'Strip of 10',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Medicine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "medicineId" TEXT NOT NULL,
    "branchId" TEXT,
    "batchNumber" TEXT NOT NULL,
    "mfgDate" DATETIME NOT NULL,
    "expiryDate" DATETIME NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "purchasePrice" REAL NOT NULL,
    "mrp" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Safe',
    "isQuarantined" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Batch_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Batch_medicineId_fkey" FOREIGN KEY ("medicineId") REFERENCES "Medicine" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Batch_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "alternatePhone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "dob" DATETIME,
    "gender" TEXT,
    "customerType" TEXT NOT NULL DEFAULT 'Regular',
    "creditLimit" REAL NOT NULL DEFAULT 5000.00,
    "outstandingBalance" REAL NOT NULL DEFAULT 0.00,
    "allergies" TEXT,
    "gstin" TEXT,
    "notes" TEXT,
    "doctorName" TEXT,
    "doctorRegNo" TEXT,
    "discountPercent" REAL NOT NULL DEFAULT 0.00,
    "isWalkinConverted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactPerson" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "gstin" TEXT,
    "drugLicenceNo" TEXT,
    "outstandingPayables" REAL NOT NULL DEFAULT 0.00,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Supplier_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "customerId" TEXT,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "doctorName" TEXT,
    "doctorRegNo" TEXT,
    "subTotal" REAL NOT NULL,
    "discountTotal" REAL NOT NULL DEFAULT 0.00,
    "taxableAmount" REAL NOT NULL,
    "cgst" REAL NOT NULL,
    "sgst" REAL NOT NULL,
    "igst" REAL NOT NULL DEFAULT 0.00,
    "roundOff" REAL NOT NULL DEFAULT 0.00,
    "grandTotal" REAL NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "paymentStatus" TEXT NOT NULL DEFAULT 'Paid',
    "cashierName" TEXT,
    "pharmacistName" TEXT,
    "itemsJson" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Invoice_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Invoice_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Doctor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "regNo" TEXT,
    "specialization" TEXT,
    "clinicAddress" TEXT,
    "commissionPercent" REAL NOT NULL DEFAULT 0.00,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Doctor_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Prescription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT,
    "doctorId" TEXT,
    "doctorName" TEXT,
    "doctorRegNo" TEXT,
    "patientName" TEXT NOT NULL,
    "patientAge" INTEGER,
    "diagnosis" TEXT,
    "medicinesJson" JSONB NOT NULL,
    "prescriptionDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "imageUrl" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Prescription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Prescription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Prescription_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesReturn" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT,
    "invoiceId" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "customerId" TEXT,
    "customerName" TEXT,
    "returnDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL,
    "condition" TEXT NOT NULL DEFAULT 'Saleable',
    "refundMode" TEXT NOT NULL DEFAULT 'Cash',
    "itemsJson" JSONB NOT NULL,
    "refundAmount" REAL NOT NULL,
    "restocked" BOOLEAN NOT NULL DEFAULT true,
    "processedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalesReturn_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SalesReturn_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesReturn_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesReturn_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerPayment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "paymentNumber" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "referenceNo" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "previousBalance" REAL NOT NULL,
    "newBalance" REAL NOT NULL,
    "notes" TEXT,
    "receivedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CustomerPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "supplierId" TEXT,
    "grnNumber" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "invoiceDate" DATETIME NOT NULL,
    "taxableAmount" REAL NOT NULL,
    "gstAmount" REAL NOT NULL,
    "totalAmount" REAL NOT NULL,
    "paymentStatus" TEXT NOT NULL DEFAULT 'Pending',
    "receivedBy" TEXT,
    "itemsJson" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Purchase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduleHRegister" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "patientName" TEXT NOT NULL,
    "patientAddress" TEXT,
    "doctorName" TEXT NOT NULL,
    "doctorRegNo" TEXT NOT NULL,
    "drugName" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "pharmacistSign" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduleHRegister_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "superAdminId" TEXT,
    "actorEmail" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AuditLog_superAdminId_fkey" FOREIGN KEY ("superAdminId") REFERENCES "SuperAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "superAdminId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_superAdminId_fkey" FOREIGN KEY ("superAdminId") REFERENCES "SuperAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ticketNumber" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "businessType" TEXT NOT NULL,
    "contactPerson" TEXT,
    "subject" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "assignedAdminId" TEXT,
    "messages" JSONB NOT NULL DEFAULT [],
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "SupportTicket_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SupportTicket_assignedAdminId_fkey" FOREIGN KEY ("assignedAdminId") REFERENCES "SubAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TrialApplication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "applicationNumber" TEXT NOT NULL,
    "storeName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "businessType" TEXT NOT NULL DEFAULT 'RETAIL_PHARMACY',
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "drugLicenseNo" TEXT,
    "gstin" TEXT,
    "requestedDays" INTEGER NOT NULL DEFAULT 7,
    "isPaidTrial" BOOLEAN NOT NULL DEFAULT false,
    "trialFee" REAL NOT NULL DEFAULT 0.00,
    "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "adminNotes" TEXT,
    "rejectionReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" DATETIME,
    "tenantId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TrialApplication_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TrialApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "SuperAdmin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DoctorProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "businessId" TEXT,
    "fullName" TEXT NOT NULL,
    "regNo" TEXT NOT NULL,
    "councilName" TEXT DEFAULT 'State Medical Council',
    "specialization" TEXT NOT NULL DEFAULT 'General Physician',
    "degrees" TEXT NOT NULL DEFAULT 'MBBS, MD',
    "clinicName" TEXT,
    "clinicAddress" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'APPROVED',
    "digitalSignatureUrl" TEXT,
    "consultationFee" REAL NOT NULL DEFAULT 500.00,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DoctorProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HospitalWard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "wardCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "wardType" TEXT NOT NULL DEFAULT 'GENERAL',
    "totalBeds" INTEGER NOT NULL DEFAULT 20,
    "occupiedBeds" INTEGER NOT NULL DEFAULT 0,
    "inChargeName" TEXT NOT NULL,
    "inChargePhone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HospitalWard_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WardStock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "wardId" TEXT NOT NULL,
    "medicineId" TEXT NOT NULL,
    "medicineName" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "expiryDate" DATETIME NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minStockLevel" INTEGER NOT NULL DEFAULT 5,
    "isLasa" BOOLEAN NOT NULL DEFAULT false,
    "isEmergency" BOOLEAN NOT NULL DEFAULT false,
    "shelf" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WardStock_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WardStock_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "HospitalWard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WardRequisition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requisitionNumber" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "wardId" TEXT,
    "wardName" TEXT NOT NULL,
    "patientBedNumber" TEXT NOT NULL,
    "patientUhid" TEXT,
    "patientName" TEXT,
    "doctorInCharge" TEXT NOT NULL,
    "requestedBy" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'ROUTINE',
    "status" TEXT NOT NULL DEFAULT 'DISPENSED',
    "itemsCount" INTEGER NOT NULL DEFAULT 1,
    "itemsJson" JSONB NOT NULL DEFAULT [],
    "dispensedAt" DATETIME,
    "dispensedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WardRequisition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WardRequisition_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "HospitalWard" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StockLedger" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "movementType" TEXT NOT NULL,
    "warehouseId" TEXT,
    "wardId" TEXT,
    "medicineId" TEXT,
    "medicineName" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceNumber" TEXT,
    "performedBy" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccountGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "parentGroup" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountGroup_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LedgerAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "subCategory" TEXT,
    "partyType" TEXT,
    "partyId" TEXT,
    "openingBalance" REAL NOT NULL DEFAULT 0.00,
    "openingType" TEXT NOT NULL DEFAULT 'DR',
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LedgerAccount_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LedgerAccount_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "AccountGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccountingVoucher" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "voucherType" TEXT NOT NULL,
    "voucherDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "financialYear" TEXT NOT NULL DEFAULT 'FY 2026-27',
    "branchId" TEXT,
    "costCentre" TEXT,
    "narration" TEXT NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "sourceKey" TEXT,
    "totalDebit" REAL NOT NULL,
    "totalCredit" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'POSTED',
    "reversedVoucherId" TEXT,
    "tdsAmount" REAL NOT NULL DEFAULT 0.00,
    "tdsSection" TEXT,
    "createdBy" TEXT NOT NULL DEFAULT 'System Auto-Post',
    "approvedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountingVoucher_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "entryDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "financialYear" TEXT NOT NULL DEFAULT 'FY 2026-27',
    "branchId" TEXT,
    "debitAmount" REAL NOT NULL DEFAULT 0.00,
    "creditAmount" REAL NOT NULL DEFAULT 0.00,
    "partyName" TEXT,
    "narration" TEXT,
    "isReconciled" BOOLEAN NOT NULL DEFAULT false,
    "reconciledDate" DATETIME,
    "bankRefNumber" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LedgerEntry_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LedgerEntry_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "AccountingVoucher" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LedgerEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "LedgerAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "ifscCode" TEXT NOT NULL,
    "branchName" TEXT,
    "accountType" TEXT NOT NULL DEFAULT 'CURRENT',
    "openingBalance" REAL NOT NULL DEFAULT 0.00,
    "upiId" TEXT,
    "ledgerAccountId" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BankAccount_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CostCentreBudget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "recordType" TEXT NOT NULL DEFAULT 'COST_CENTRE',
    "financialYear" TEXT NOT NULL DEFAULT 'FY 2026-27',
    "branchId" TEXT,
    "allocatedAmt" REAL NOT NULL DEFAULT 0.00,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CostCentreBudget_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FinancialYearConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "fyCode" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "closedBy" TEXT,
    "closedAt" DATETIME,
    "closingNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FinancialYearConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GstProfileConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "gstin" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "tradeName" TEXT,
    "stateCode" TEXT NOT NULL DEFAULT '27',
    "stateName" TEXT NOT NULL DEFAULT 'Maharashtra',
    "registrationType" TEXT NOT NULL DEFAULT 'REGULAR',
    "filingFrequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "eInvoiceEnabled" BOOLEAN NOT NULL DEFAULT false,
    "eWayThreshold" REAL NOT NULL DEFAULT 50000.00,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GstProfileConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GstFilingRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "returnType" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL DEFAULT 'FY 2026-27',
    "gstin" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',
    "arnOrIrn" TEXT,
    "taxableTotal" REAL NOT NULL DEFAULT 0.00,
    "taxTotal" REAL NOT NULL DEFAULT 0.00,
    "itcClaimed" REAL NOT NULL DEFAULT 0.00,
    "netPaid" REAL NOT NULL DEFAULT 0.00,
    "payloadJson" JSONB,
    "filedBy" TEXT,
    "filedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GstFilingRecord_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIAgentConfiguration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeKey" TEXT NOT NULL DEFAULT 'GLOBAL',
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "activeProvider" TEXT NOT NULL DEFAULT 'openai',
    "activeModel" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    "fallbackProvidersJson" JSONB NOT NULL DEFAULT ["claude","gemini","gateway"],
    "systemPrompt" TEXT,
    "defaultLanguage" TEXT NOT NULL DEFAULT 'en',
    "voiceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "streamingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "attachmentsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 20,
    "dailyTokenCapPerTenant" INTEGER NOT NULL DEFAULT 250000,
    "rolePermissionsJson" JSONB NOT NULL DEFAULT {},
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AIConversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "userId" TEXT,
    "ownerEmail" TEXT,
    "title" TEXT NOT NULL DEFAULT 'New AI Support Chat',
    "businessType" TEXT,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "lastMessageAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AIConversation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "provider" TEXT,
    "model" TEXT,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" REAL NOT NULL DEFAULT 0.000000,
    "attachmentsJson" JSONB NOT NULL DEFAULT [],
    "toolCallsJson" JSONB NOT NULL DEFAULT [],
    "ragCitationsJson" JSONB NOT NULL DEFAULT [],
    "isPartial" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIKnowledgeDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "title" TEXT NOT NULL,
    "moduleTag" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "sourceType" TEXT NOT NULL DEFAULT 'MANUAL',
    "visibility" TEXT NOT NULL DEFAULT 'TENANT_SAFE',
    "content" TEXT NOT NULL,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AIKnowledgeDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIKnowledgeChunk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "keywords" TEXT NOT NULL DEFAULT '',
    "embeddingJson" JSONB,
    "tokenEstimate" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIKnowledgeChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "AIKnowledgeDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AISupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ticketNumber" TEXT NOT NULL,
    "tenantId" TEXT,
    "userId" TEXT,
    "conversationId" TEXT,
    "businessType" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "subject" TEXT NOT NULL,
    "issueDescription" TEXT NOT NULL,
    "conversationSummary" TEXT,
    "errorDetails" TEXT,
    "attachmentsJson" JSONB NOT NULL DEFAULT [],
    "diagnosticsJson" JSONB NOT NULL DEFAULT {},
    "priority" TEXT NOT NULL DEFAULT 'HIGH',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "assignedAdminEmail" TEXT,
    "resolutionHistory" JSONB NOT NULL DEFAULT [],
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "AISupportTicket_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AISupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AISupportTicket_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIToolExecution" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversationId" TEXT,
    "tenantId" TEXT,
    "userId" TEXT,
    "userRole" TEXT,
    "toolName" TEXT NOT NULL,
    "inputJson" JSONB NOT NULL DEFAULT {},
    "outputSummary" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIToolExecution_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIToolExecution_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIUsageLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "userId" TEXT,
    "conversationId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" REAL NOT NULL DEFAULT 0.000000,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIUsageLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AIUsageLog_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIFeedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "userId" TEXT,
    "conversationId" TEXT,
    "messageId" TEXT NOT NULL,
    "rating" TEXT NOT NULL,
    "comment" TEXT,
    "topic" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIFeedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AIFeedback_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AIFeedback_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AIMessage" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SuperAdmin_email_key" ON "SuperAdmin"("email");

-- CreateIndex
CREATE INDEX "SuperAdmin_email_isActive_idx" ON "SuperAdmin"("email", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SubAdmin_email_key" ON "SubAdmin"("email");

-- CreateIndex
CREATE INDEX "SubAdmin_email_isActive_idx" ON "SubAdmin"("email", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_orgCode_key" ON "Organization"("orgCode");

-- CreateIndex
CREATE INDEX "Organization_ownerEmail_idx" ON "Organization"("ownerEmail");

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_tenantCode_key" ON "Tenant"("tenantCode");

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_primaryEmail_key" ON "Tenant"("primaryEmail");

-- CreateIndex
CREATE INDEX "Tenant_businessType_status_idx" ON "Tenant"("businessType", "status");

-- CreateIndex
CREATE INDEX "Tenant_organizationId_idx" ON "Tenant"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Pharmacy_tenantId_key" ON "Pharmacy"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Distributor_tenantId_key" ON "Distributor"("tenantId");

-- CreateIndex
CREATE INDEX "B2BConnection_distributorTenantId_idx" ON "B2BConnection"("distributorTenantId");

-- CreateIndex
CREATE INDEX "B2BConnection_retailerTenantId_idx" ON "B2BConnection"("retailerTenantId");

-- CreateIndex
CREATE UNIQUE INDEX "B2BConnection_distributorTenantId_retailerTenantId_key" ON "B2BConnection"("distributorTenantId", "retailerTenantId");

-- CreateIndex
CREATE UNIQUE INDEX "B2BOrder_orderNumber_key" ON "B2BOrder"("orderNumber");

-- CreateIndex
CREATE INDEX "B2BOrder_distributorTenantId_status_idx" ON "B2BOrder"("distributorTenantId", "status");

-- CreateIndex
CREATE INDEX "B2BOrder_retailerTenantId_status_idx" ON "B2BOrder"("retailerTenantId", "status");

-- CreateIndex
CREATE INDEX "B2BOrder_orderNumber_idx" ON "B2BOrder"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "B2BGRN_grnNumber_key" ON "B2BGRN"("grnNumber");

-- CreateIndex
CREATE INDEX "B2BGRN_retailerTenantId_idx" ON "B2BGRN"("retailerTenantId");

-- CreateIndex
CREATE INDEX "B2BGRN_distributorTenantId_idx" ON "B2BGRN"("distributorTenantId");

-- CreateIndex
CREATE INDEX "WholesaleScheme_tenantId_isActive_idx" ON "WholesaleScheme"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Warehouse_tenantId_warehouseCode_key" ON "Warehouse"("tenantId", "warehouseCode");

-- CreateIndex
CREATE UNIQUE INDEX "Hospital_tenantId_key" ON "Hospital"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "GenericPharmacy_tenantId_key" ON "GenericPharmacy"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_tenantId_branchCode_key" ON "Branch"("tenantId", "branchCode");

-- CreateIndex
CREATE INDEX "User_tenantId_isActive_idx" ON "User"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "User_organizationId_idx" ON "User"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "User_tenantId_email_key" ON "User"("tenantId", "email");

-- CreateIndex
CREATE INDEX "BusinessMember_userId_isActive_idx" ON "BusinessMember"("userId", "isActive");

-- CreateIndex
CREATE INDEX "BusinessMember_tenantId_isActive_idx" ON "BusinessMember"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessMember_userId_tenantId_key" ON "BusinessMember"("userId", "tenantId");

-- CreateIndex
CREATE INDEX "Expense_tenantId_date_idx" ON "Expense"("tenantId", "date");

-- CreateIndex
CREATE INDEX "StockTransfer_tenantId_status_idx" ON "StockTransfer"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "StockTransfer_tenantId_transferNumber_key" ON "StockTransfer"("tenantId", "transferNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Role_tenantId_name_key" ON "Role"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RolePermission_roleId_permissionId_key" ON "RolePermission"("roleId", "permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPlan_planCode_key" ON "SubscriptionPlan"("planCode");

-- CreateIndex
CREATE UNIQUE INDEX "License_licenseId_key" ON "License"("licenseId");

-- CreateIndex
CREATE UNIQUE INDEX "License_licenseKey_key" ON "License"("licenseKey");

-- CreateIndex
CREATE INDEX "License_licenseKey_idx" ON "License"("licenseKey");

-- CreateIndex
CREATE INDEX "License_tenantId_status_idx" ON "License"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Subscription_tenantId_status_idx" ON "Subscription"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_paymentReference_key" ON "Payment"("paymentReference");

-- CreateIndex
CREATE INDEX "Payment_tenantId_paymentStatus_idx" ON "Payment"("tenantId", "paymentStatus");

-- CreateIndex
CREATE INDEX "Device_tenantId_status_idx" ON "Device"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Device_tenantId_deviceFingerprint_key" ON "Device"("tenantId", "deviceFingerprint");

-- CreateIndex
CREATE INDEX "Medicine_tenantId_barcode_idx" ON "Medicine"("tenantId", "barcode");

-- CreateIndex
CREATE INDEX "Medicine_tenantId_name_idx" ON "Medicine"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Batch_tenantId_expiryDate_idx" ON "Batch"("tenantId", "expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_tenantId_medicineId_batchNumber_key" ON "Batch"("tenantId", "medicineId", "batchNumber");

-- CreateIndex
CREATE INDEX "Customer_tenantId_name_idx" ON "Customer"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Customer_tenantId_phone_idx" ON "Customer"("tenantId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_tenantId_phone_key" ON "Customer"("tenantId", "phone");

-- CreateIndex
CREATE INDEX "Supplier_tenantId_name_idx" ON "Supplier"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_idempotencyKey_key" ON "Invoice"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Invoice_tenantId_date_idx" ON "Invoice"("tenantId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_tenantId_invoiceNumber_key" ON "Invoice"("tenantId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "Doctor_tenantId_name_idx" ON "Doctor"("tenantId", "name");

-- CreateIndex
CREATE INDEX "Doctor_tenantId_regNo_idx" ON "Doctor"("tenantId", "regNo");

-- CreateIndex
CREATE INDEX "Prescription_tenantId_patientName_idx" ON "Prescription"("tenantId", "patientName");

-- CreateIndex
CREATE INDEX "SalesReturn_tenantId_returnNumber_idx" ON "SalesReturn"("tenantId", "returnNumber");

-- CreateIndex
CREATE INDEX "SalesReturn_tenantId_invoiceNumber_idx" ON "SalesReturn"("tenantId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "CustomerPayment_tenantId_customerId_idx" ON "CustomerPayment"("tenantId", "customerId");

-- CreateIndex
CREATE INDEX "Purchase_tenantId_invoiceDate_idx" ON "Purchase"("tenantId", "invoiceDate");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_tenantId_grnNumber_key" ON "Purchase"("tenantId", "grnNumber");

-- CreateIndex
CREATE INDEX "ScheduleHRegister_tenantId_date_idx" ON "ScheduleHRegister"("tenantId", "date");

-- CreateIndex
CREATE INDEX "AuditLog_actorEmail_createdAt_idx" ON "AuditLog"("actorEmail", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_module_idx" ON "AuditLog"("tenantId", "module");

-- CreateIndex
CREATE INDEX "Notification_tenantId_isRead_idx" ON "Notification"("tenantId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_ticketNumber_key" ON "SupportTicket"("ticketNumber");

-- CreateIndex
CREATE INDEX "SupportTicket_tenantId_status_idx" ON "SupportTicket"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TrialApplication_applicationNumber_key" ON "TrialApplication"("applicationNumber");

-- CreateIndex
CREATE INDEX "TrialApplication_status_businessType_idx" ON "TrialApplication"("status", "businessType");

-- CreateIndex
CREATE INDEX "TrialApplication_email_idx" ON "TrialApplication"("email");

-- CreateIndex
CREATE UNIQUE INDEX "DoctorProfile_tenantId_key" ON "DoctorProfile"("tenantId");

-- CreateIndex
CREATE INDEX "HospitalWard_tenantId_wardType_idx" ON "HospitalWard"("tenantId", "wardType");

-- CreateIndex
CREATE UNIQUE INDEX "HospitalWard_tenantId_wardCode_key" ON "HospitalWard"("tenantId", "wardCode");

-- CreateIndex
CREATE INDEX "WardStock_tenantId_wardId_idx" ON "WardStock"("tenantId", "wardId");

-- CreateIndex
CREATE UNIQUE INDEX "WardStock_wardId_medicineId_batchNumber_key" ON "WardStock"("wardId", "medicineId", "batchNumber");

-- CreateIndex
CREATE UNIQUE INDEX "WardRequisition_requisitionNumber_key" ON "WardRequisition"("requisitionNumber");

-- CreateIndex
CREATE INDEX "WardRequisition_tenantId_status_idx" ON "WardRequisition"("tenantId", "status");

-- CreateIndex
CREATE INDEX "WardRequisition_tenantId_priority_idx" ON "WardRequisition"("tenantId", "priority");

-- CreateIndex
CREATE INDEX "StockLedger_tenantId_medicineId_idx" ON "StockLedger"("tenantId", "medicineId");

-- CreateIndex
CREATE INDEX "StockLedger_tenantId_movementType_idx" ON "StockLedger"("tenantId", "movementType");

-- CreateIndex
CREATE INDEX "AccountGroup_tenantId_nature_idx" ON "AccountGroup"("tenantId", "nature");

-- CreateIndex
CREATE UNIQUE INDEX "AccountGroup_tenantId_code_key" ON "AccountGroup"("tenantId", "code");

-- CreateIndex
CREATE INDEX "LedgerAccount_tenantId_nature_idx" ON "LedgerAccount"("tenantId", "nature");

-- CreateIndex
CREATE INDEX "LedgerAccount_tenantId_subCategory_idx" ON "LedgerAccount"("tenantId", "subCategory");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerAccount_tenantId_code_key" ON "LedgerAccount"("tenantId", "code");

-- CreateIndex
CREATE INDEX "AccountingVoucher_tenantId_voucherType_voucherDate_idx" ON "AccountingVoucher"("tenantId", "voucherType", "voucherDate");

-- CreateIndex
CREATE INDEX "AccountingVoucher_tenantId_financialYear_idx" ON "AccountingVoucher"("tenantId", "financialYear");

-- CreateIndex
CREATE UNIQUE INDEX "AccountingVoucher_tenantId_sourceKey_key" ON "AccountingVoucher"("tenantId", "sourceKey");

-- CreateIndex
CREATE INDEX "LedgerEntry_tenantId_accountId_entryDate_idx" ON "LedgerEntry"("tenantId", "accountId", "entryDate");

-- CreateIndex
CREATE INDEX "LedgerEntry_tenantId_financialYear_idx" ON "LedgerEntry"("tenantId", "financialYear");

-- CreateIndex
CREATE INDEX "BankAccount_tenantId_isActive_idx" ON "BankAccount"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CostCentreBudget_tenantId_code_financialYear_key" ON "CostCentreBudget"("tenantId", "code", "financialYear");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialYearConfig_tenantId_fyCode_key" ON "FinancialYearConfig"("tenantId", "fyCode");

-- CreateIndex
CREATE UNIQUE INDEX "GstProfileConfig_tenantId_gstin_key" ON "GstProfileConfig"("tenantId", "gstin");

-- CreateIndex
CREATE INDEX "GstFilingRecord_tenantId_returnType_period_idx" ON "GstFilingRecord"("tenantId", "returnType", "period");

-- CreateIndex
CREATE UNIQUE INDEX "AIAgentConfiguration_scopeKey_key" ON "AIAgentConfiguration"("scopeKey");

-- CreateIndex
CREATE INDEX "AIConversation_tenantId_userId_isArchived_lastMessageAt_idx" ON "AIConversation"("tenantId", "userId", "isArchived", "lastMessageAt");

-- CreateIndex
CREATE INDEX "AIConversation_ownerEmail_idx" ON "AIConversation"("ownerEmail");

-- CreateIndex
CREATE INDEX "AIMessage_conversationId_createdAt_idx" ON "AIMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "AIKnowledgeDocument_tenantId_moduleTag_isApproved_isActive_idx" ON "AIKnowledgeDocument"("tenantId", "moduleTag", "isApproved", "isActive");

-- CreateIndex
CREATE INDEX "AIKnowledgeChunk_documentId_idx" ON "AIKnowledgeChunk"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "AIKnowledgeChunk_documentId_chunkIndex_key" ON "AIKnowledgeChunk"("documentId", "chunkIndex");

-- CreateIndex
CREATE UNIQUE INDEX "AISupportTicket_ticketNumber_key" ON "AISupportTicket"("ticketNumber");

-- CreateIndex
CREATE INDEX "AISupportTicket_tenantId_status_createdAt_idx" ON "AISupportTicket"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AISupportTicket_status_priority_idx" ON "AISupportTicket"("status", "priority");

-- CreateIndex
CREATE INDEX "AIToolExecution_tenantId_toolName_createdAt_idx" ON "AIToolExecution"("tenantId", "toolName", "createdAt");

-- CreateIndex
CREATE INDEX "AIToolExecution_status_idx" ON "AIToolExecution"("status");

-- CreateIndex
CREATE INDEX "AIUsageLog_tenantId_createdAt_idx" ON "AIUsageLog"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageLog_status_createdAt_idx" ON "AIUsageLog"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AIFeedback_tenantId_rating_createdAt_idx" ON "AIFeedback"("tenantId", "rating", "createdAt");

-- CreateIndex
CREATE INDEX "AIFeedback_messageId_idx" ON "AIFeedback"("messageId");

