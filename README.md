# PHARMA SEVEN – Complete Enterprise Pharmacy ERP Software
> **A Product by CODESSEVEN**  
> *Tagline: Smart Pharmacy. Smarter Business.*

---

## 🏥 Overview
**PHARMA SEVEN** is a premium, modern, production-grade Pharmacy ERP and Point of Sale (POS) software suite engineered by **CODESSEVEN**. Designed specifically for retail pharmacies, multi-branch pharmacy chains, and hospital formulary dispensaries operating under statutory Indian drug and tax regulations (CDSCO / Drugs & Cosmetics Act 1940 / CBIC GST Rules).

---

## 🎨 Official Brand Identity & Theme
- **Product Name**: PHARMA SEVEN
- **Company**: CODESSEVEN
- **Official Brand Logos**: Embedded `/pharmaseven-logo-color.jpg` & `/pharmaseven-logo-white.jpg`
- **UI Colour Theme**:
  - Primary Teal: `#008F91`
  - Dark Teal Sidebar: `#003F46`
  - Secondary Teal: `#16B8B0`
  - Background: `#F5FAFA`
  - Card Background: `#FFFFFF`
  - Primary Text: `#172B35`
  - Secondary Text: `#64748B`
  - Success: `#16A36A` | Warning: `#F59E0B` | Danger: `#EF4444` | Info: `#3984D6`

---

## 🚀 Key Modules Built

### 1. Executive Dashboard
- **Real-Time KPIs**: Today's Sales, Today's Purchases, Total Stock Valuation (Cost vs Retail), In-Stock SKUs.
- **Stock Health & Expiry Alerts**: Real-time counter of low-stock items (< reorder level), near-expiry items (< 90 days), and expired stock.
- **Interactive Visualizations**: Recharts Area & Bar charts for 7-day sales trends and therapeutic formulary donut distribution.
- **Recent Invoices Stream**: Live invoice list with instant 80mm thermal receipt and standard A4 tax invoice print triggers.

### 2. High-Speed POS Billing
- **Fast Medicine & Barcode Search**: Instant barcode scanner support and typeahead search across Brand, Salt, Composition and EAN barcodes.
- **Batch & Expiry Safeguards**: Prevents dispensing expired medicine batches with immediate red-flag warnings.
- **Multi-Payment Checkout**: Cash (with tendered cash and change calculator), UPI (with dynamic QR preview), Card, and Patient Credit.
- **Bill Hold & Resume**: Multi-tab billing support to attend multiple walk-in patients simultaneously.
- **Prescription Enforcement**: Mandatory doctor name and registration number validation whenever Schedule H or Schedule H1 drugs are in the cart.
- **Dual Printing Engines**: 
  - 80mm High-Speed POS Thermal Receipt.
  - Standard A4 GST Tax Invoice with Drug Licences (DL 20B/21B).

### 3. Medicine Master Catalog
- Full therapeutic formulary with Brand Name, Generic Composition, Salt, Category, Manufacturer, HSN Code, GST Rate, MRP, Purchase Price, Selling Price, Barcode, Rack/Shelf Location, and Prescription Schedule (OTC, Schedule H, Schedule H1, Narcotic).
- Complete CRUD operations, real-time filters by category and prescription schedule.

### 4. Batch & Expiry Management
- Batch tracking per medicine with Batch Number, Manufacturing Date, Expiry Date, Available Stock, Cost and MRP.
- Expiry categorization: Safe, Near Expiry (< 90 days), Immediate Danger (< 30 days), Expired.
- 1-Click "Quarantine Expired Stock" workflow with automatic segregation.

### 5. Inventory & Stock Operations
- Real-time stock counts across racks.
- Stock Adjustments with audit reasons (Physical count discrepancy, damaged/breakage, sample promotion).
- Reorder Management with automatic low-stock alerts.
- Inter-Branch Stock Transfers between store locations.

### 6. Purchase Entry (GRN) & Vendor Invoicing
- Goods Received Notes (GRN) inward recording.
- Supplier invoice matching with batch allocation.
- Inward stock updates with purchase rates and GST splits.

### 7. Sales Management & Returns Register
- Complete GST Sales register with date range and payment mode filters.
- Sales Return workflow with credit note generation and automatic batch restock.

### 8. Customer & Patient Directory
- Customer profiles with contact information and credit limits.
- Known Drug Allergy alerts (e.g. Penicillin allergy, Aspirin sensitivity).
- Credit balance tracking and 1-click settlement.

### 9. Certified Drug Suppliers
- Wholesale distributor profiles with GSTIN and Drug Licences (DL 20B/21B).
- Outstanding payables and payment terms tracking.

### 10. Accounts, GST & Profit and Loss
- GSTR-1 Table 12 HSN Summary (HSN 30041010, 30049099, 30049060).
- CGST, SGST, IGST automated tax breakdowns.
- Statement of Profit & Loss (Revenue, COGS, Gross Margin, Operating Expenses, Net Operating Profit).
- Day Book & Cash Till reconciliation.

### 11. Reports & Business Intelligence
- 6-Month sales, purchase, and gross profit growth trajectories.
- Top fast-moving medicines ranked by turnover and margin contribution.
- 1-Click CSV / Excel export and printable PDF reports.

### 12. Pharmacy Compliance & Drugs Act Registers
- Statutory Drug Licences (Form 20, 20B, 21, 21B, FSSAI, PCI Registered Pharmacist credentials).
- Schedule H & Schedule H1 Dispensation Register (Patient name & address, Doctor name & Reg No, Drug, Batch, Pharmacist signature).
- Inspection-ready regulatory reports.

### 13. Sync Center (Offline-First Resilience)
- Real-time online/offline network monitor with simulator toggle.
- Durable local transaction queue with cryptographically unique idempotency keys.
- Automatic background synchronization and manual push with server acknowledgement.

### 14. Administration & Role-Based Access Control (RBAC)
- Multi-Branch Management (Downtown Flagship, Apollo Crossing, Metro Health Hub).
- Role permissions matrix: Super Admin, Owner, Branch Manager, Pharmacist, Billing Staff, Accountant, Inventory Manager.
- System activity audit trail.
- Two-Factor Authentication (2FA) policy enforcement.

---

## 🛠️ Architecture & Tech Stack
- **Frontend**: React.js + TypeScript + Tailwind CSS
- **Icons**: Lucide React
- **Charts & Visualizations**: Recharts
- **Backend API**: Node.js + Express.js REST API
- **Ports**:
  - Client Application: `http://localhost:3000`
  - Backend API: `http://localhost:5000`

---

## 🏃 Quick Start Guide

### 1. Start the Backend API Server
```bash
cd server
npm start
```
*Server runs on port 5000.*

### 2. Start the Frontend Client
```bash
cd client
npm run preview
# Or for dev mode with HMR:
npm run dev
```
*Client opens on `http://localhost:3000`.*

---
*PHARMA SEVEN – Built by CODESSEVEN.*
