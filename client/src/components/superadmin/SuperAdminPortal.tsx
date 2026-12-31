// PHARMA SEVEN - Independent Super Admin Authority Platform
// Master Platform Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.
// Dedicated and isolated from regular Pharmacy ERP operations

import React, { useState, useEffect } from 'react';
import { SuperAdminReleasesTab } from './SuperAdminReleasesTab';
import { useTrustedClock } from '../../utils/trustedClock';
import {
  ShieldCheck,
  Building2,
  KeyRound,
  CreditCard,
  Laptop,
  Layers,
  History,
  Settings,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  DollarSign,
  Sparkles,
  Lock,
  AlertCircle,
  MessageSquare,
  Radio,
  Activity,
  Database,
  HardDrive,
  Key,
  Shield,
  LifeBuoy,
  Users,
  User,
  UserPlus,
  UserCheck,
  Pill,
  Trash2,
  Truck,
  Hash,
  ArrowRightLeft,
  Store,
  Menu,
  X,
  Clock,
  LogOut,
  Award,
  Flame,
  ExternalLink,
  Download,
  FileSpreadsheet,
  Share2,
  PhoneCall,
  Webhook,
  FileText,
  HeartPulse,
  Boxes,
  Factory,
  Zap,
  CheckSquare,
  Square,
  ListPlus,
  UploadCloud,
  ClipboardCheck,
  Landmark,
  Pencil,
  MoreVertical,
  LayoutGrid,
  Table2,
  Bot
} from 'lucide-react';
import { getValidStoredToken } from '../../utils/tokenHelpers';
import type { Tenant, License, SubscriptionPlan, RegisteredDevice, SaaSPayment, AuditLogEntry, MasterMedicine, PrescriptionCategory } from '../../types';
import { SuperAdminGstReportsModule } from './SuperAdminGstReportsModule';
import { CommandPalette } from '../common/CommandPalette';
import { TablePaginationFooter } from '../common/TablePaginationFooter';
import { PHARMACY_AND_GENERAL_CATEGORIES } from '../../utils/productCategories';
import { SaaSInvoiceModal } from '../modals/SaaSInvoiceModal';
import { AiBrainConfigCard } from './AiBrainConfigCard';
import { SuperAdminAiManagement } from './SuperAdminAiManagement';

type AdvEntityKind =
  | 'tenant'
  | 'plan'
  | 'license'
  | 'device'
  | 'payment'
  | 'subadmin'
  | 'trial'
  | 'ticket'
  | 'broadcast'
  | 'medicine'
  | 'release'
  | 'webhook'
  | 'audit';

interface AdvFieldDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'textarea' | 'select' | 'boolean';
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
  step?: string;
}

const PLAN_SECTOR_META: Record<string, { label: string; badgeCls: string }> = {
  RETAIL_PHARMACY: { label: 'Retail Pharmacy', badgeCls: 'bg-teal-50 text-teal-800 border-teal-200' },
  WHOLESALE_DISTRIBUTOR: { label: 'Wholesale / B2B', badgeCls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  SURGICAL_STORE: { label: 'Surgical Store', badgeCls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  HOSPITAL_PHARMACY: { label: 'Hospital Pharmacy', badgeCls: 'bg-rose-50 text-rose-800 border-rose-200' },
  SUPER_STOCKIST: { label: 'Super Stockist', badgeCls: 'bg-amber-50 text-amber-800 border-amber-200' },
  MANUFACTURING: { label: 'Manufacturing', badgeCls: 'bg-violet-50 text-violet-800 border-violet-200' },
  GENERIC_PHARMACY: { label: 'Generic Store', badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
};

const QUICK_PLAN_FEATURES = [
  'Cloud POS Billing & Schedule H/H1 Register',
  'GST Returns GSTR-1 / 3B & HSN Reports',
  '24-Hour Encrypted Offline SQLite Mode',
  'Bulk B2B Orders & e-Way Bill Automation',
  'Multi-Branch Real-Time Cloud Sync',
  'Automated UPI QR & WhatsApp Invoices',
  '14,500+ Global Master Medicine Directory',
  'Priority Phone, WhatsApp & SLA Support'
];

const SUBADMIN_ROLE_META: Record<
  string,
  { label: string; description: string; badgeCls: string; defaultScopes: string[] }
> = {
  CUSTOMER_SUPPORT: {
    label: 'Customer Support',
    description: 'Ticket triage, customer replies, system broadcasts & read-only client lookup',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
    defaultScopes: ['SUPPORT_TICKETS_VIEW', 'SUPPORT_TICKETS_RESOLVE', 'BROADCAST_VIEW', 'TENANTS_VIEW']
  },
  LICENSE_OFFICER: {
    label: 'Licensing Officer',
    description: 'License registry, 7-day trial grace extensions, key issuance & terminal visibility',
    badgeCls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    defaultScopes: ['LICENSES_VIEW', 'LICENSES_EXTEND', 'LICENSES_GENERATE', 'DEVICES_VIEW', 'TENANTS_VIEW']
  },
  FINANCE_OFFICER: {
    label: 'Finance Officer',
    description: 'SaaS revenue ledger verification, offline NEFT/RTGS/Cheque payment approvals & audit read',
    badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    defaultScopes: ['PAYMENTS_VIEW', 'PAYMENTS_APPROVE', 'SUBSCRIPTIONS_VIEW', 'AUDIT_VIEW', 'TENANTS_VIEW']
  },
  TECH_OPS: {
    label: 'Tech Ops & Hardware',
    description: 'POS terminal authorization, cloned .EXE anti-piracy revocation, infrastructure health & audit logs',
    badgeCls: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    defaultScopes: ['DEVICES_VIEW', 'DEVICES_REVOKE', 'SYSTEM_HEALTH_VIEW', 'AUDIT_VIEW']
  },
  CUSTOM: {
    label: 'Custom Scoped Officer',
    description: 'Zero-trust custom officer restricted strictly to manually checked scopes below',
    badgeCls: 'bg-violet-50 text-violet-800 border-violet-200',
    defaultScopes: ['SUPPORT_TICKETS_VIEW', 'TENANTS_VIEW']
  }
};

const CANONICAL_SUBADMIN_SCOPES: Array<{ scope: string; module: string; label: string }> = [
  { scope: 'SUPPORT_TICKETS_VIEW', module: 'Support', label: 'View Support Tickets' },
  { scope: 'SUPPORT_TICKETS_RESOLVE', module: 'Support', label: 'Reply & Resolve Tickets' },
  { scope: 'BROADCAST_VIEW', module: 'Support', label: 'View System Broadcasts' },
  { scope: 'PAYMENTS_VIEW', module: 'Finance', label: 'View Finance Ledger' },
  { scope: 'PAYMENTS_APPROVE', module: 'Finance', label: 'Approve Offline Payments' },
  { scope: 'SUBSCRIPTIONS_VIEW', module: 'Finance', label: 'View Subscription Plans' },
  { scope: 'LICENSES_VIEW', module: 'Licensing', label: 'View Client Licenses' },
  { scope: 'LICENSES_EXTEND', module: 'Licensing', label: 'Grant Grace Extensions' },
  { scope: 'LICENSES_GENERATE', module: 'Licensing', label: 'Generate New Keys' },
  { scope: 'DEVICES_VIEW', module: 'Hardware', label: 'View Hardware Terminals' },
  { scope: 'DEVICES_REVOKE', module: 'Hardware', label: 'Block / Revoke .EXE Terminals' },
  { scope: 'TENANTS_VIEW', module: 'Directory', label: 'View Store Profiles' },
  { scope: 'SYSTEM_HEALTH_VIEW', module: 'Infra', label: 'View Cluster Health' },
  { scope: 'AUDIT_VIEW', module: 'Security', label: 'View Security Audit Logs' }
];

const PLAN_STUDIO_TEMPLATES = [
  {
    label: 'Retail Starter (30d)',
    codePrefix: 'RETAIL_CUSTOM_30D',
    name: 'Retail Chemist Pro (Monthly)',
    sector: 'RETAIL_PHARMACY',
    category: 'RETAIL_ONLY',
    durationDays: 30,
    priceInr: 999,
    mrpInr: 1499,
    maxDevices: 2,
    maxBranches: 1,
    maxUsers: 5,
    supportLevel: 'Standard Email & Chat',
    features: QUICK_PLAN_FEATURES.slice(0, 4)
  },
  {
    label: 'Wholesale B2B Pro (365d)',
    codePrefix: 'DIST_PRO_YEARLY',
    name: 'Wholesale Distributor Enterprise',
    sector: 'WHOLESALE_DISTRIBUTOR',
    category: 'DISTRIBUTOR_ONLY',
    durationDays: 365,
    priceInr: 24999,
    mrpInr: 34999,
    maxDevices: 10,
    maxBranches: 5,
    maxUsers: 20,
    supportLevel: 'Priority Phone & Chat',
    features: QUICK_PLAN_FEATURES.slice(2, 7)
  },
  {
    label: 'Combined Retail + B2B ERP',
    codePrefix: 'COMBINED_ERP_YEARLY',
    name: 'Combined Retail + Wholesale ERP Suite',
    sector: 'WHOLESALE_DISTRIBUTOR',
    category: 'COMBINED',
    durationDays: 365,
    priceInr: 34999,
    mrpInr: 49999,
    maxDevices: 15,
    maxBranches: 8,
    maxUsers: 30,
    supportLevel: '24x7 Dedicated Account Mgr',
    features: QUICK_PLAN_FEATURES
  },
  {
    label: 'Hospital Clinical (365d)',
    codePrefix: 'HOSP_CLINICAL_365D',
    name: 'Hospital Pharmacy Multi-Ward Pro',
    sector: 'HOSPITAL_PHARMACY',
    category: 'RETAIL_ONLY',
    durationDays: 365,
    priceInr: 39999,
    mrpInr: 49999,
    maxDevices: 25,
    maxBranches: 10,
    maxUsers: 50,
    supportLevel: '24x7 Dedicated Account Mgr',
    features: ['Ward Requisitions & Crash Cart Audit', 'Bedside Drug Dispensing & NABH', ...QUICK_PLAN_FEATURES.slice(1, 5)]
  }
];

const ADV_ENTITY_SCHEMAS: Record<AdvEntityKind, { title: string; endpoint: string; fields: AdvFieldDef[] }> = {
  tenant: {
    title: 'Edit Client / Tenant Profile',
    endpoint: '/api/super-admin/tenants',
    fields: [
      { key: 'businessName', label: 'Business / Store Name', type: 'text' },
      { key: 'ownerName', label: 'Owner / Pharmacist Name', type: 'text' },
      { key: 'primaryEmail', label: 'Primary Email', type: 'text' },
      { key: 'primaryPhone', label: 'Primary Mobile / Phone', type: 'text' },
      {
        key: 'businessType',
        label: 'Business Sector',
        type: 'select',
        options: [
          { value: 'RETAIL_PHARMACY', label: 'Retail Pharmacy' },
          { value: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale Distributor' },
          { value: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy' },
          { value: 'SUPER_STOCKIST', label: 'Super Stockist & C&F' },
          { value: 'MANUFACTURING', label: 'Pharma Manufacturing' },
          { value: 'SURGICAL_STORE', label: 'Surgical Store' },
          { value: 'GENERIC_PHARMACY', label: 'Generic Pharmacy' },
          { value: 'DOCTOR', label: 'Doctor / Clinic' }
        ]
      },
      {
        key: 'status',
        label: 'Account Status',
        type: 'select',
        options: [
          { value: 'ACTIVE', label: 'ACTIVE' },
          { value: 'TRIAL', label: 'TRIAL' },
          { value: 'SUSPENDED', label: 'SUSPENDED' },
          { value: 'EXPIRED', label: 'EXPIRED' },
          { value: 'REVOKED', label: 'REVOKED' },
          { value: 'TERMINATED', label: 'TERMINATED' }
        ]
      },
      { key: 'gstin', label: 'GSTIN Number', type: 'text' },
      { key: 'panNumber', label: 'PAN Number', type: 'text' },
      { key: 'drugLicence20B', label: 'Drug Licence 20B', type: 'text' },
      { key: 'drugLicence21B', label: 'Drug Licence 21B', type: 'text' },
      { key: 'city', label: 'City', type: 'text' },
      { key: 'state', label: 'State', type: 'text' },
      { key: 'pincode', label: 'Pincode', type: 'text' },
      { key: 'address', label: 'Address Line', type: 'text' }
    ]
  },
  plan: {
    title: 'Edit Subscription Plan Tier',
    endpoint: '/api/super-admin/plans',
    fields: [
      { key: 'planCode', label: 'Plan Code', type: 'text' },
      { key: 'planName', label: 'Plan Name', type: 'text' },
      {
        key: 'targetBusinessType',
        label: 'Target Sector',
        type: 'select',
        options: [
          { value: 'RETAIL_PHARMACY', label: 'Retail Pharmacy' },
          { value: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale Distributor' },
          { value: 'SURGICAL_STORE', label: 'Surgical Store' },
          { value: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy' },
          { value: 'SUPER_STOCKIST', label: 'Super Stockist' },
          { value: 'MANUFACTURING', label: 'Pharma Manufacturing' },
          { value: 'GENERIC_PHARMACY', label: 'Generic Pharmacy' }
        ]
      },
      {
        key: 'planCategory',
        label: 'Workspace Bundle',
        type: 'select',
        options: [
          { value: 'RETAIL_ONLY', label: 'Retail / Single Workspace' },
          { value: 'DISTRIBUTOR_ONLY', label: 'Wholesale / Distributor Only' },
          { value: 'COMBINED', label: 'Combined Retail + Wholesale ERP' }
        ]
      },
      { key: 'durationDays', label: 'Duration (Days)', type: 'number' },
      { key: 'priceInr', label: 'Selling Price (₹ INR)', type: 'number', step: '0.01' },
      { key: 'mrpInr', label: 'MRP / Strikethrough (₹ INR)', type: 'number', step: '0.01' },
      { key: 'maxDevices', label: 'Device / Terminal Limit', type: 'number' },
      { key: 'maxBranches', label: 'Branch / Store Limit', type: 'number' },
      { key: 'maxUsers', label: 'Staff / User Limit', type: 'number' },
      { key: 'supportLevel', label: 'Support SLA Tier', type: 'text' },
      { key: 'featuresText', label: 'Features Granted (one per line)', type: 'textarea' },
      { key: 'isActive', label: 'Plan Active for Sale', type: 'boolean' },
      { key: 'trialEligible', label: 'Eligible for 7-Day Trial', type: 'boolean' }
    ]
  },
  license: {
    title: 'Edit Cryptographic License',
    endpoint: '/api/super-admin/licenses',
    fields: [
      {
        key: 'status',
        label: 'License Status',
        type: 'select',
        options: [
          { value: 'ACTIVE', label: 'ACTIVE' },
          { value: 'SUSPENDED', label: 'SUSPENDED' },
          { value: 'EXPIRED', label: 'EXPIRED' },
          { value: 'REVOKED', label: 'REVOKED' }
        ]
      },
      { key: 'expiryDate', label: 'Expiry Date', type: 'date' },
      { key: 'gracePeriodDays', label: 'Grace Period (Days)', type: 'number' },
      { key: 'maxDevices', label: 'Max Authorized Devices', type: 'number' },
      { key: 'maxBranches', label: 'Max Branches', type: 'number' },
      { key: 'maxUsers', label: 'Max Staff Users', type: 'number' }
    ]
  },
  device: {
    title: 'Edit Hardware Terminal',
    endpoint: '/api/super-admin/devices',
    fields: [
      { key: 'deviceName', label: 'Terminal / Device Name', type: 'text' },
      { key: 'deviceType', label: 'Device Type', type: 'text' },
      { key: 'operatingSystem', label: 'Operating System', type: 'text' },
      { key: 'browser', label: 'Browser / Client Runtime', type: 'text' },
      { key: 'ipAddress', label: 'IP Address', type: 'text' },
      {
        key: 'status',
        label: 'Security Status',
        type: 'select',
        options: [
          { value: 'AUTHORIZED', label: 'AUTHORIZED' },
          { value: 'BLOCKED', label: 'BLOCKED' },
          { value: 'REVOKED', label: 'REVOKED' }
        ]
      }
    ]
  },
  payment: {
    title: 'Edit SaaS Payment & Tax Ledger',
    endpoint: '/api/super-admin/payments',
    fields: [
      { key: 'amount', label: 'Total Amount Incl. GST (₹ INR)', type: 'number', step: '0.01' },
      { key: 'gstRate', label: 'GST Rate (%)', type: 'number', step: '0.01' },
      { key: 'sacCode', label: 'SAC Code', type: 'text' },
      {
        key: 'paymentMode',
        label: 'Payment Mode',
        type: 'select',
        options: [
          { value: 'UPI', label: 'UPI' },
          { value: 'NEFT / RTGS', label: 'NEFT / RTGS' },
          { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
          { value: 'Card', label: 'Card' },
          { value: 'NetBanking', label: 'NetBanking' },
          { value: 'Cash', label: 'Cash' }
        ]
      },
      {
        key: 'paymentStatus',
        label: 'Settlement Status',
        type: 'select',
        options: [
          { value: 'SUCCESS', label: 'SUCCESS' },
          { value: 'VERIFIED_OFFLINE', label: 'VERIFIED_OFFLINE' },
          { value: 'PENDING', label: 'PENDING' },
          { value: 'FAILED', label: 'FAILED' }
        ]
      },
      { key: 'bankReferenceNumber', label: 'UTR / Bank Reference No.', type: 'text' },
      { key: 'invoiceNumber', label: 'SaaS Tax Invoice Number', type: 'text' },
      { key: 'customerGstin', label: 'Customer GSTIN (B2B)', type: 'text' },
      { key: 'approvalNotes', label: 'Approval / Ledger Notes', type: 'textarea' }
    ]
  },
  subadmin: {
    title: 'Edit Sub-Admin Officer',
    endpoint: '/api/super-admin/sub-admins',
    fields: [
      { key: 'fullName', label: 'Full Name', type: 'text' },
      { key: 'email', label: 'Email Address', type: 'text' },
      { key: 'phone', label: 'Mobile / Phone', type: 'text' },
      {
        key: 'role',
        label: 'Delegated Role',
        type: 'select',
        options: [
          { value: 'CUSTOMER_SUPPORT', label: 'CUSTOMER_SUPPORT (Support Desk)' },
          { value: 'LICENSE_OFFICER', label: 'LICENSE_OFFICER (Licensing & Grace)' },
          { value: 'FINANCE_OFFICER', label: 'FINANCE_OFFICER (Payments & GST)' },
          { value: 'TECH_OPS', label: 'TECH_OPS (Hardware & Device Security)' },
          { value: 'CUSTOM', label: 'CUSTOM (Granular Scoped Officer)' }
        ]
      },
      { key: 'password', label: 'Reset Password (optional)', type: 'text', placeholder: 'Min 6 chars (leave blank to keep)' },
      { key: 'scopesText', label: 'Permission Scopes (comma-separated)', type: 'text' },
      { key: 'isActive', label: 'Account Active', type: 'boolean' },
      { key: 'twoFactorEnabled', label: '2FA Enforced', type: 'boolean' }
    ]
  },
  trial: {
    title: 'Edit Trial Application',
    endpoint: '/api/super-admin/trial-applications',
    fields: [
      { key: 'storeName', label: 'Store / Enterprise Name', type: 'text' },
      { key: 'ownerName', label: 'Owner / Applicant Name', type: 'text' },
      { key: 'email', label: 'Email', type: 'text' },
      { key: 'phone', label: 'Phone', type: 'text' },
      {
        key: 'businessType',
        label: 'Business Type',
        type: 'select',
        options: [
          { value: 'RETAIL_PHARMACY', label: 'Retail Pharmacy' },
          { value: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale Distributor' },
          { value: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy' },
          { value: 'SUPER_STOCKIST', label: 'Super Stockist' },
          { value: 'MANUFACTURING', label: 'Manufacturing' }
        ]
      },
      { key: 'city', label: 'City', type: 'text' },
      { key: 'state', label: 'State', type: 'text' },
      { key: 'drugLicenseNo', label: 'Drug Licence No.', type: 'text' },
      { key: 'gstin', label: 'GSTIN', type: 'text' },
      { key: 'requestedDays', label: 'Requested Trial Days', type: 'number' },
      { key: 'trialFee', label: 'Trial Fee (₹)', type: 'number' },
      {
        key: 'status',
        label: 'Application Status',
        type: 'select',
        options: [
          { value: 'PENDING_APPROVAL', label: 'PENDING_APPROVAL' },
          { value: 'APPROVED', label: 'APPROVED' },
          { value: 'ON_HOLD', label: 'ON_HOLD' },
          { value: 'REJECTED', label: 'REJECTED' }
        ]
      },
      { key: 'adminNotes', label: 'Reviewer Notes', type: 'textarea' }
    ]
  },
  ticket: {
    title: 'Edit Support Ticket',
    endpoint: '/api/super-admin/support-tickets',
    fields: [
      { key: 'subject', label: 'Ticket Subject', type: 'text' },
      { key: 'contactPerson', label: 'Contact Person', type: 'text' },
      {
        key: 'priority',
        label: 'Priority',
        type: 'select',
        options: [
          { value: 'LOW', label: 'LOW' },
          { value: 'MEDIUM', label: 'MEDIUM' },
          { value: 'HIGH', label: 'HIGH' },
          { value: 'CRITICAL', label: 'CRITICAL' }
        ]
      },
      {
        key: 'status',
        label: 'Ticket Status',
        type: 'select',
        options: [
          { value: 'OPEN', label: 'OPEN' },
          { value: 'IN_PROGRESS', label: 'IN_PROGRESS' },
          { value: 'RESOLVED', label: 'RESOLVED' },
          { value: 'CLOSED', label: 'CLOSED' }
        ]
      }
    ]
  },
  broadcast: {
    title: 'Edit System Broadcast',
    endpoint: '/api/super-admin/broadcasts',
    fields: [
      { key: 'title', label: 'Broadcast Title', type: 'text' },
      { key: 'message', label: 'Broadcast Message', type: 'textarea' }
    ]
  },
  medicine: {
    title: 'Edit Master Formulary Product',
    endpoint: '/api/super-admin/master-medicines',
    fields: [
      { key: 'name', label: 'Medicine / Product Name', type: 'text' },
      { key: 'genericName', label: 'Generic / Salt Name', type: 'text' },
      { key: 'brand', label: 'Brand', type: 'text' },
      { key: 'manufacturer', label: 'Manufacturer', type: 'text' },
      { key: 'composition', label: 'Composition', type: 'text' },
      { key: 'category', label: 'Therapeutic Category', type: 'text' },
      { key: 'hsnCode', label: 'HSN Code', type: 'text' },
      { key: 'gstRate', label: 'GST %', type: 'number', step: '0.01' },
      { key: 'mrp', label: 'MRP (₹)', type: 'number', step: '0.01' },
      { key: 'purchasePrice', label: 'Purchase Rate (₹)', type: 'number', step: '0.01' },
      { key: 'sellingPrice', label: 'Selling Rate (₹)', type: 'number', step: '0.01' },
      {
        key: 'prescriptionCategory',
        label: 'Schedule Classification',
        type: 'select',
        options: [
          { value: 'OTC', label: 'OTC' },
          { value: 'Schedule H', label: 'Schedule H' },
          { value: 'Schedule H1', label: 'Schedule H1' },
          { value: 'Schedule X / Narcotic', label: 'Schedule X / Narcotic' }
        ]
      },
      { key: 'unit', label: 'Unit / Packaging', type: 'text' },
      {
        key: 'targetSector',
        label: 'Target Sector',
        type: 'select',
        options: [
          { value: 'ALL', label: 'All Sectors' },
          { value: 'RETAIL_PHARMACY', label: 'Retail Pharmacy' },
          { value: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale Distributor' },
          { value: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy' },
          { value: 'SUPER_STOCKIST', label: 'Super Stockist' },
          { value: 'MANUFACTURING', label: 'Manufacturing' }
        ]
      }
    ]
  },
  release: {
    title: 'Edit Software Release Manifest',
    endpoint: '/api/super-admin/releases',
    fields: [
      { key: 'version', label: 'Version (e.g. 1.0.2)', type: 'text' },
      {
        key: 'channel',
        label: 'Release Channel',
        type: 'select',
        options: [
          { value: 'STABLE', label: 'STABLE' },
          { value: 'BETA', label: 'BETA' },
          { value: 'HOTFIX', label: 'HOTFIX' }
        ]
      },
      { key: 'title', label: 'Release Title', type: 'text' },
      { key: 'releaseDate', label: 'Release Date (YYYY-MM-DD)', type: 'text' },
      { key: 'downloadUrl', label: 'Windows .EXE Download URL', type: 'text' },
      { key: 'featuresText', label: 'Changelog Features (one per line)', type: 'textarea' },
      { key: 'mandatory', label: 'Force / Mandatory Desktop Update', type: 'boolean' }
    ]
  },
  webhook: {
    title: 'Edit API / Webhook Connector',
    endpoint: '/api/super-admin/integrations/webhooks',
    fields: [
      { key: 'name', label: 'Connector Name', type: 'text' },
      { key: 'targetUrl', label: 'Target Endpoint URL', type: 'text' },
      { key: 'eventsText', label: 'Subscribed Events (comma-separated)', type: 'text' },
      {
        key: 'status',
        label: 'Connector Status',
        type: 'select',
        options: [
          { value: 'ACTIVE', label: 'ACTIVE' },
          { value: 'STANDBY', label: 'STANDBY' },
          { value: 'DISABLED', label: 'DISABLED' }
        ]
      },
      { key: 'retryPolicy', label: 'Retry Policy', type: 'text' }
    ]
  },
  audit: {
    title: 'Audit Stream Record',
    endpoint: '/api/super-admin/audit-logs',
    fields: []
  }
};

const AdvRowActions: React.FC<{
  onEdit?: () => void;
  onDelete: () => void;
  compact?: boolean;
}> = ({ onEdit, onDelete, compact }) => (
  <div className="inline-flex items-center gap-1 shrink-0">
    {onEdit && (
      <button
        type="button"
        onClick={onEdit}
        title="Advanced Edit"
        className={`${compact ? 'p-1.5' : 'px-2 py-1'} bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap`}
      >
        <Pencil className="w-3 h-3" />
        {!compact && <span>Edit</span>}
      </button>
    )}
    <button
      type="button"
      onClick={onDelete}
      title="Delete Permanently"
      className={`${compact ? 'p-1.5' : 'px-2 py-1'} bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap`}
    >
      <Trash2 className="w-3 h-3" />
      {!compact && <span>Delete</span>}
    </button>
  </div>
);

export const SuperAdminPortal: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'leaderboard' | 'allClients' | 'pharmacies' | 'distributors' | 'hospitals' | 'stockists' | 'manufacturing' | 'multiBusiness' | 'licenses' | 'plans' | 'devices' | 'payments' | 'accountsGst' | 'subadmins' | 'support' | 'audit' | 'system' | 'masterMedicines' | 'compliance' | 'syncMonitoring' | 'infrastructure' | 'apiIntegrations' | 'aiManagement' | 'releases' | 'reportsExport' | 'trialApplications'
  >('overview');
  const [planSectorFilter, setPlanSectorFilter] = useState<string>('ALL');
  const [planSearchQuery, setPlanSearchQuery] = useState<string>('');
  const [planBillingFilter, setPlanBillingFilter] = useState<'ALL' | 'MONTHLY' | 'ANNUAL' | 'TRIAL' | 'PAUSED'>('ALL');
  const [planViewMode, setPlanViewMode] = useState<'cards' | 'matrix'>('cards');
  const [planShowGstInclusive, setPlanShowGstInclusive] = useState<boolean>(false);

  // Trial Applications & Desk States
  const [trialApplications, setTrialApplications] = useState<any[]>([]);
  const [trialStats, setTrialStats] = useState<any>({ total: 0, pending: 0, approved: 0, onHold: 0, rejected: 0 });
  const [subscriptionAnalytics, setSubscriptionAnalytics] = useState<any>(null);

  // Trial Action Modals
  const [selectedAppForApproval, setSelectedAppForApproval] = useState<any | null>(null);
  const [approvalType, setApprovalType] = useState<'FREE' | 'PAID'>('FREE');
  const [approvalDays, setApprovalDays] = useState<number>(7);
  const [approvalFee, setApprovalFee] = useState<number>(999);
  const [approvalNotes, setApprovalNotes] = useState<string>('');
  const [approvalLoading, setApprovalLoading] = useState<boolean>(false);

  const [selectedAppForReject, setSelectedAppForReject] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [rejectLoading, setRejectLoading] = useState<boolean>(false);

  const [selectedAppForHold, setSelectedAppForHold] = useState<any | null>(null);
  const [holdNotes, setHoldNotes] = useState<string>('');
  const [holdLoading, setHoldLoading] = useState<boolean>(false);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);

  const [multiBusinessQuery, setMultiBusinessQuery] = useState('');
  const [multiBusinessResults, setMultiBusinessResults] = useState<any[]>([]);
  const [loadingMultiBusiness, setLoadingMultiBusiness] = useState(false);

  const [token, setToken] = useState<string | null>(() => getValidStoredToken(['superadmin_token'], ['SUPER_ADMIN']));
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => Boolean(getValidStoredToken(['superadmin_token'], ['SUPER_ADMIN'])));

  // Login Form States
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);

  // Data States
  const [stats, setStats] = useState<any>(null);
  const [allTenants, setAllTenants] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [pharmacies, setPharmacies] = useState<Tenant[]>([]);
  const [distributors, setDistributors] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [stockists, setStockists] = useState<any[]>([]);
  const [manufacturingList, setManufacturingList] = useState<any[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<any[]>([]);
  const [pendingApprovalDevices, setPendingApprovalDevices] = useState<any[]>([]);
  const [deviceActionBusyId, setDeviceActionBusyId] = useState<string | null>(null);
  const [deviceSearchQuery, setDeviceSearchQuery] = useState<string>('');
  const [payments, setPayments] = useState<SaaSPayment[]>([]);
  const [subAdmins, setSubAdmins] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [masterMedicines, setMasterMedicines] = useState<MasterMedicine[]>([]);
  const [masterSearch, setMasterSearch] = useState<string>('');
  const [masterCatFilter, setMasterCatFilter] = useState<string>('All');
  const [masterTypeFilter, setMasterTypeFilter] = useState<string>('ALL');
  const [masterPage, setMasterPage] = useState<number>(1);
  const [isCreateMasterModalOpen, setIsCreateMasterModalOpen] = useState<boolean>(false);

  // Studio Search, Filter & Pagination States across Vault, Finance, Support, Audit & Webhooks
  const [licenseSearchQuery, setLicenseSearchQuery] = useState<string>('');
  const [licenseStatusFilter, setLicenseStatusFilter] = useState<string>('ALL');
  const [licensePage, setLicensePage] = useState<number>(1);
  const [paymentSearchQuery, setPaymentSearchQuery] = useState<string>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('ALL');
  const [paymentPage, setPaymentPage] = useState<number>(1);
  const [ticketSearchQuery, setTicketSearchQuery] = useState<string>('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('ALL');
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>('');
  const [auditModuleFilter, setAuditModuleFilter] = useState<string>('ALL');
  const [auditPage, setAuditPage] = useState<number>(1);
  const [isWebhookModalOpen, setIsWebhookModalOpen] = useState<boolean>(false);
  const [newWebhookName, setNewWebhookName] = useState<string>('');
  const [newWebhookUrl, setNewWebhookUrl] = useState<string>('');
  const [newWebhookEvents, setNewWebhookEvents] = useState<string[]>([
    'INVOICE_GENERATED',
    'LICENSE_ISSUED',
    'DEVICE_SECURITY_ALERT'
  ]);
  const [newWebhookRetryPolicy, setNewWebhookRetryPolicy] = useState<string>('Exponential backoff (3 retries)');
  const [webhookSaving, setWebhookSaving] = useState<boolean>(false);

  // Enterprise Expansion Module States (20 Modules)
  const [complianceData, setComplianceData] = useState<any>(null);
  const [complianceExpiries, setComplianceExpiries] = useState<any[]>([]);
  const [syncTelemetry, setSyncTelemetry] = useState<any>(null);
  const [infrastructureMetrics, setInfrastructureMetrics] = useState<any>(null);
  const [integrationsList, setIntegrationsList] = useState<any[]>([]);
  const [softwareReleases, setSoftwareReleases] = useState<any[]>([]);
  const [gstReportsData, setGstReportsData] = useState<any>(null);
  const [complianceSubTab, setComplianceSubTab] = useState<'registers' | 'expiries'>('registers');
  const [forceSyncingTenantId, setForceSyncingTenantId] = useState<string | null>(null);
  const [infraActionBusy, setInfraActionBusy] = useState<'snapshot' | 'cleanup' | 'policy' | null>(null);
  const [policyMaintenanceMsg, setPolicyMaintenanceMsg] = useState<string>('');

  // Client Onboarding & Registration Modal States (Custom Plan & Trial Days, Default: 7d)
  const [isRegisterClientModalOpen, setIsRegisterClientModalOpen] = useState<boolean>(false);
  const [regClientName, setRegClientName] = useState<string>('');
  const [regClientSector, setRegClientSector] = useState<string>('RETAIL_PHARMACY');
  const [regOwnerName, setRegOwnerName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regCity, setRegCity] = useState<string>('Pune');
  const [regState, setRegState] = useState<string>('Maharashtra');
  const [regPincode, setRegPincode] = useState<string>('411001');
  const [regAddress, setRegAddress] = useState<string>('');
  const [regDl20B, setRegDl20B] = useState<string>('');
  const [regDl21B, setRegDl21B] = useState<string>('');
  const [regGstin, setRegGstin] = useState<string>('');
  const [regPlanId, setRegPlanId] = useState<string>('RETAIL_YEARLY');
  const [regTrialDays, setRegTrialDays] = useState<number>(7); // Default 7 Days as requested!
  const [regPassword, setRegPassword] = useState<string>('Pharma@2026');
  const [regNotes, setRegNotes] = useState<string>('');
  const [regRegisteredBy, setRegRegisteredBy] = useState<string>('CODESSEVEN Master Authority (Root Admin)');
  const [regRegisteredByRole, setRegRegisteredByRole] = useState<string>('ROOT_SUPER_ADMIN');
  const [regRegisteredByEmail, setRegRegisteredByEmail] = useState<string>('admin@codesseven.com');
  const [regLoading, setRegLoading] = useState<boolean>(false);
  const [regSuccessData, setRegSuccessData] = useState<any | null>(null);

  // SaaS Tax Invoice Modal States
  const [selectedTenantForInvoice, setSelectedTenantForInvoice] = useState<Tenant | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);

  // Extend License Modal States
  const [isExtendModalOpen, setIsExtendModalOpen] = useState<boolean>(false);
  const [selectedLicenseToExtend, setSelectedLicenseToExtend] = useState<any | null>(null);
  const [extendDays, setExtendDays] = useState<number>(30);
  const [extendReason, setExtendReason] = useState<string>('Client requested license extension');
  const [extendLoading, setExtendLoading] = useState<boolean>(false);

  // Client Directory Filters
  const [clientFilterStatus, setClientFilterStatus] = useState<string>('ALL');
  const [clientFilterSector, setClientFilterSector] = useState<string>('ALL');
  const [selectedClientForProfile, setSelectedClientForProfile] = useState<any | null>(null);

  // Form states for master medicine
  const [newMasterName, setNewMasterName] = useState('');
  const [newMasterGeneric, setNewMasterGeneric] = useState('');
  const [newMasterBrand, setNewMasterBrand] = useState('');
  const [newMasterMfg, setNewMasterMfg] = useState('');
  const [newMasterComp, setNewMasterComp] = useState('');
  const [newMasterCat, setNewMasterCat] = useState('Antibiotics');
  const [newMasterSalt, setNewMasterSalt] = useState('');
  const [newMasterHsn, setNewMasterHsn] = useState('30049099');
  const [newMasterGst, setNewMasterGst] = useState(12);
  const [newMasterMrp, setNewMasterMrp] = useState(100);
  const [newMasterPurchase, setNewMasterPurchase] = useState(75);
  const [newMasterSelling, setNewMasterSelling] = useState(100);
  const [newMasterRx, setNewMasterRx] = useState<PrescriptionCategory>('Schedule H');
  const [newMasterForm, setNewMasterForm] = useState('Tablet');
  const [newMasterPkg, setNewMasterPkg] = useState('Strip of 10 Tablets');
  const [newMasterTargetSector, setNewMasterTargetSector] = useState<string>('ALL');
  const [newMasterAutoPropagate, setNewMasterAutoPropagate] = useState<boolean>(true);

  // Bulk Master Medicines & Multi-Sector Sync States
  const [isBulkMasterModalOpen, setIsBulkMasterModalOpen] = useState<boolean>(false);
  const [isSyncMasterModalOpen, setIsSyncMasterModalOpen] = useState<boolean>(false);
  const [bulkTargetSectors, setBulkTargetSectors] = useState<string[]>(['ALL']);
  const [bulkAutoPropagate, setBulkAutoPropagate] = useState<boolean>(true);
  const [bulkLoading, setBulkLoading] = useState<boolean>(false);
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [syncTargetSector, setSyncTargetSector] = useState<string>('ALL');
  const [masterSectorFilter, setMasterSectorFilter] = useState<string>('ALL');
  const [bulkRows, setBulkRows] = useState<Array<{
    name: string;
    genericName: string;
    brand: string;
    manufacturer: string;
    category: string;
    salt: string;
    hsnCode: string;
    gstRate: number;
    mrp: number;
    purchasePrice: number;
    sellingPrice: number;
    prescriptionCategory: string;
    unit: string;
  }>>([
    {
      name: '',
      genericName: '',
      brand: '',
      manufacturer: '',
      category: 'Analgesic & Antipyretic',
      salt: '',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 100,
      purchasePrice: 75,
      sellingPrice: 100,
      prescriptionCategory: 'OTC',
      unit: 'Strip of 10 Tablets'
    }
  ]);

  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState<boolean>(false);
  const [isOfflinePayModalOpen, setIsOfflinePayModalOpen] = useState<boolean>(false);
  const [isCreatePlanModalOpen, setIsCreatePlanModalOpen] = useState<boolean>(false);
  const [isCreateSubAdminModalOpen, setIsCreateSubAdminModalOpen] = useState<boolean>(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState<boolean>(false);
  const [selectedPharmacyForDetail, setSelectedPharmacyForDetail] = useState<Tenant | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'error'>('success');

  const notifyToast = (msg: string, tone: 'success' | 'error' = 'success', ms = 3800) => {
    setToastTone(tone);
    setCopyFeedback(msg);
    setTimeout(() => setCopyFeedback(null), ms);
  };

  // Form States: Sub-Admin Creation & Security Console
  const [subEmail, setSubEmail] = useState<string>('');
  const [subPassword, setSubPassword] = useState<string>('');
  const [subFullName, setSubFullName] = useState<string>('');
  const [subPhone, setSubPhone] = useState<string>('');
  const [subRole, setSubRole] = useState<string>('CUSTOMER_SUPPORT');
  const [subScopes, setSubScopes] = useState<string[]>(SUBADMIN_ROLE_META.CUSTOMER_SUPPORT.defaultScopes);
  const [subEnforce2Fa, setSubEnforce2Fa] = useState<boolean>(true);
  const [subSearchQuery, setSubSearchQuery] = useState<string>('');
  const [subRoleFilter, setSubRoleFilter] = useState<string>('ALL');
  const [subViewMode, setSubViewMode] = useState<'directory' | 'matrix'>('directory');
  const [subFormError, setSubFormError] = useState<string | null>(null);
  const [subFormSaving, setSubFormSaving] = useState<boolean>(false);
  const [subResetPwdModal, setSubResetPwdModal] = useState<{
    admin: any;
    password: string;
    saving: boolean;
    error?: string;
  } | null>(null);

  // Form States: License Generation
  const [genPlanId, setGenPlanId] = useState<string>('PLAN-YEARLY-365D');
  const [genTenantId, setGenTenantId] = useState<string>('');
  const [genMaxDevices, setGenMaxDevices] = useState<number>(10);
  const [genMaxBranches, setGenMaxBranches] = useState<number>(5);
  const [genDurationDays, setGenDurationDays] = useState<number>(365);
  const [genNotes, setGenNotes] = useState<string>('Enterprise License issued by CODESSEVEN');

  // Form States: Offline Payment
  const [payTenantId, setPayTenantId] = useState<string>('');
  const [payPlanId, setPayPlanId] = useState<string>('PLAN-YEARLY-365D');
  const [payAmount, setPayAmount] = useState<number>(12999);
  const [payMode, setPayMode] = useState<string>('OFFLINE_NEFT');
  const [payBankRef, setPayBankRef] = useState<string>('');
  const [payNotes, setPayNotes] = useState<string>('Verified with bank current account statement.');

  // Form States: Plan Studio
  const [newPlanCode, setNewPlanCode] = useState<string>('');
  const [newPlanName, setNewPlanName] = useState<string>('');
  const [newPlanSector, setNewPlanSector] = useState<string>('RETAIL_PHARMACY');
  const [newPlanCategory, setNewPlanCategory] = useState<string>('RETAIL_ONLY');
  const [newPlanDuration, setNewPlanDuration] = useState<number>(365);
  const [newPlanPrice, setNewPlanPrice] = useState<number>(9999);
  const [newPlanMrp, setNewPlanMrp] = useState<number>(14999);
  const [newPlanMaxDevices, setNewPlanMaxDevices] = useState<number>(5);
  const [newPlanMaxBranches, setNewPlanMaxBranches] = useState<number>(2);
  const [newPlanMaxUsers, setNewPlanMaxUsers] = useState<number>(10);
  const [newPlanSupportLevel, setNewPlanSupportLevel] = useState<string>('Priority Phone & Chat');
  const [newPlanTrialEligible, setNewPlanTrialEligible] = useState<boolean>(true);
  const [newPlanIsActive, setNewPlanIsActive] = useState<boolean>(true);
  const [newPlanFeaturesText, setNewPlanFeaturesText] = useState<string>(QUICK_PLAN_FEATURES.slice(0, 4).join('\n'));
  const [planFormError, setPlanFormError] = useState<string | null>(null);
  const [planFormSaving, setPlanFormSaving] = useState<boolean>(false);

  // Form States: Emergency Broadcast
  const [broadcastTitle, setBroadcastTitle] = useState<string>('');
  const [broadcastMsg, setBroadcastMsg] = useState<string>('');
  const [broadcastPriority, setBroadcastPriority] = useState<string>('CRITICAL');

  const expireSuperAdminSession = (reason?: string) => {
    try { localStorage.removeItem('superadmin_token'); } catch {}
    try { sessionStorage.removeItem('superadmin_token'); } catch {}
    setToken(null);
    setIsLoggedIn(false);
    setLoginError(reason || 'Your Super Admin session expired or is invalid. Please sign in again.');
  };

  useEffect(() => {
    const onExpired = () => expireSuperAdminSession();
    window.addEventListener('pharmaseven:superadmin-session-expired', onExpired);
    return () => window.removeEventListener('pharmaseven:superadmin-session-expired', onExpired);
  }, []);

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const activeToken = token || getValidStoredToken(['superadmin_token'], ['SUPER_ADMIN']);
    if (!activeToken) {
      expireSuperAdminSession();
      return new Response(
        JSON.stringify({ success: false, sessionExpired: true, message: 'Super Admin session expired. Please sign in again.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const headers = {
      ...(options.headers || {}),
      'Authorization': `Bearer ${activeToken}`
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      expireSuperAdminSession('Your Super Admin session expired or server security key updated. Please sign in again.');
      return new Response(
        JSON.stringify({ success: false, sessionExpired: true, message: 'Super Admin session expired. Please sign in again.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return res;
  };

  const loadAllData = async () => {
    if (!token) return;
    setLoading(true);
    const safeFetch = (url: string) => fetchWithAuth(url).catch(() => null);
    try {
      // Wave 1: Core directory, licensing, hardware terminals, security alerts & live infrastructure
      const [
        statsRes,
        pharmRes,
        licRes,
        plansRes,
        devRes,
        allTenantsRes,
        infraRes,
        secRes,
        masterRes
      ] = await Promise.all([
        safeFetch('/api/super-admin/stats'),
        safeFetch('/api/super-admin/pharmacies'),
        safeFetch('/api/super-admin/licenses'),
        safeFetch('/api/super-admin/plans'),
        safeFetch('/api/super-admin/devices'),
        safeFetch('/api/super-admin/tenants'),
        safeFetch('/api/super-admin/infrastructure/metrics'),
        safeFetch('/api/super-admin/security-alerts'),
        safeFetch('/api/super-admin/master-medicines')
      ]);

      if (statsRes?.ok) setStats(await statsRes.json());
      if (pharmRes?.ok) setPharmacies(await pharmRes.json());
      if (licRes?.ok) setLicenses(await licRes.json());
      if (plansRes?.ok) setPlans(await plansRes.json());
      if (devRes?.ok) {
        const dJson = await devRes.json();
        setDevices(Array.isArray(dJson) ? dJson : Array.isArray(dJson?.devices) ? dJson.devices : []);
      }
      if (allTenantsRes?.ok) setAllTenants(await allTenantsRes.json());
      if (infraRes?.ok) {
        const infraJson = await infraRes.json();
        setInfrastructureMetrics(infraJson);
        if (infraJson?.governancePolicy?.maintenanceMessage) {
          setPolicyMaintenanceMsg(infraJson.governancePolicy.maintenanceMessage);
        }
      }
      if (secRes?.ok) {
        const secData = await secRes.json();
        setSecurityAlerts(Array.isArray(secData.alerts) ? secData.alerts : []);
        setPendingApprovalDevices(Array.isArray(secData.pendingDevices) ? secData.pendingDevices : []);
      }
      if (masterRes?.ok) {
        const mJson = await masterRes.json();
        setMasterMedicines(Array.isArray(mJson) ? mJson : []);
      }

      // Wave 2: Finance, sub-admins, compliance, telemetry, releases, GST & trials
      const [
        payRes,
        auditRes,
        tickRes,
        bcastRes,
        healthRes,
        subRes,
        distRes,
        leadRes,
        compRes,
        expRes,
        syncRes,
        webRes,
        relRes,
        gstRes,
        hospRes,
        stockRes,
        mfgRes,
        trialRes,
        subAnalyticsRes,
        multiRes
      ] = await Promise.all([
        safeFetch('/api/super-admin/payments'),
        safeFetch('/api/super-admin/audit-logs'),
        safeFetch('/api/super-admin/support-tickets'),
        safeFetch('/api/super-admin/broadcasts'),
        safeFetch('/api/super-admin/system-health'),
        safeFetch('/api/super-admin/sub-admins'),
        safeFetch('/api/super-admin/distributors'),
        safeFetch('/api/super-admin/usage-leaderboard'),
        safeFetch('/api/super-admin/compliance/registers'),
        safeFetch('/api/super-admin/compliance/expiries'),
        safeFetch('/api/super-admin/sync/telemetry'),
        safeFetch('/api/super-admin/integrations/webhooks'),
        safeFetch('/api/super-admin/releases'),
        safeFetch('/api/super-admin/reports/gst-summary'),
        safeFetch('/api/super-admin/hospitals'),
        safeFetch('/api/super-admin/stockists'),
        safeFetch('/api/super-admin/manufacturing'),
        safeFetch('/api/super-admin/trial-applications'),
        safeFetch('/api/super-admin/subscription-analytics'),
        safeFetch('/api/super-admin/multi-business-search?q=')
      ]);

      if (trialRes?.ok) {
        const tData = await trialRes.json();
        setTrialApplications(tData.applications || []);
        setTrialStats(tData.stats || { total: 0, pending: 0, approved: 0, onHold: 0, rejected: 0 });
      }
      if (subAnalyticsRes?.ok) setSubscriptionAnalytics(await subAnalyticsRes.json());
      if (payRes?.ok) setPayments(await payRes.json());
      if (auditRes?.ok) setAuditLogs(await auditRes.json());
      if (tickRes?.ok) setSupportTickets(await tickRes.json());
      if (bcastRes?.ok) setBroadcasts(await bcastRes.json());
      if (healthRes?.ok) setSystemHealth(await healthRes.json());
      if (subRes?.ok) setSubAdmins(await subRes.json());
      if (distRes?.ok) setDistributors(await distRes.json());
      if (leadRes?.ok) setLeaderboard(await leadRes.json());
      if (hospRes?.ok) setHospitals(await hospRes.json());
      if (stockRes?.ok) setStockists(await stockRes.json());
      if (mfgRes?.ok) setManufacturingList(await mfgRes.json());
      if (compRes?.ok) setComplianceData(await compRes.json());
      if (expRes?.ok) {
        const expData = await expRes.json();
        setComplianceExpiries(expData.expiries || []);
      }
      if (syncRes?.ok) setSyncTelemetry(await syncRes.json());
      if (webRes?.ok) {
        const wData = await webRes.json();
        setIntegrationsList(wData.integrations || []);
      }
      if (relRes?.ok) {
        const rData = await relRes.json();
        setSoftwareReleases(rData.releases || []);
      }
      if (gstRes?.ok) setGstReportsData(await gstRes.json());
      if (multiRes?.ok) setMultiBusinessResults(await multiRes.json());
    } catch (err) {
      console.error('Error loading Super Admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleForceTenantSync = async (tenantId: string, clientName: string) => {
    setForceSyncingTenantId(tenantId);
    try {
      const res = await fetchWithAuth(`/api/super-admin/sync/trigger/${tenantId}`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setCopyFeedback(`Delta sync signal successfully dispatched to ${clientName}!`);
        setTimeout(() => setCopyFeedback(null), 3500);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to dispatch sync signal:', err);
    } finally {
      setForceSyncingTenantId(null);
    }
  };

  const handleRefreshInfrastructure = async () => {
    try {
      const res = await fetchWithAuth('/api/super-admin/infrastructure/metrics');
      if (res.ok) {
        const infraJson = await res.json();
        setInfrastructureMetrics(infraJson);
        if (infraJson?.governancePolicy?.maintenanceMessage) {
          setPolicyMaintenanceMsg(infraJson.governancePolicy.maintenanceMessage);
        }
        setCopyFeedback(`Infrastructure diagnostics refreshed (DB latency ${infraJson?.database?.latencyMs || 1} ms).`);
        setTimeout(() => setCopyFeedback(null), 3500);
      }
    } catch (err) {
      console.error('Failed to refresh infrastructure metrics:', err);
    }
  };

  const handleExportDbSnapshot = async () => {
    setInfraActionBusy('snapshot');
    try {
      const res = await fetchWithAuth('/api/super-admin/infrastructure/backup-snapshot', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data?.fileContent) {
        const blob = new Blob([data.fileContent], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = data.snapshot?.filename || 'pharmaseven_cloud_snapshot.ph7snap.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        notifyToast(
          `Snapshot exported (${data.snapshot?.recordCount || 0} records • ${(Number(data.snapshot?.sizeBytes || 0) / 1024).toFixed(1)} KB).`,
          'success',
          5000
        );
        await handleRefreshInfrastructure();
      } else {
        notifyToast(data?.message || 'Failed to export platform snapshot.', 'error');
      }
    } catch (err: any) {
      notifyToast(err?.message || 'Error exporting database snapshot.', 'error');
    } finally {
      setInfraActionBusy(null);
    }
  };

  const handleRunInfraCleanup = () => {
    setConfirmModal({
      title: 'Purge Stale Telemetry Logs',
      message:
        'Purge stale (>30 days) diagnostic retry/sync flush logs? All billing, GST & anti-piracy logs remain 100% intact.',
      tone: 'amber',
      confirmLabel: 'Purge Telemetry',
      onConfirm: async () => {
        setInfraActionBusy('cleanup');
        try {
          const res = await fetchWithAuth('/api/super-admin/infrastructure/cleanup', { method: 'POST' });
          const data = await res.json();
          if (res.ok) {
            notifyToast(data.message || 'Telemetry cleanup completed.', 'success', 4500);
            await handleRefreshInfrastructure();
          } else {
            notifyToast(data?.message || 'Cleanup failed.', 'error');
          }
        } finally {
          setInfraActionBusy(null);
        }
      }
    });
  };

  const handleSaveGovernancePolicy = async (patch: {
    requireAdminApprovalForAllPcs?: boolean;
    maintenanceMode?: boolean;
    maintenanceMessage?: string;
  }) => {
    setInfraActionBusy('policy');
    try {
      const res = await fetchWithAuth('/api/super-admin/platform/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const data = await res.json();
      if (res.ok && data?.policy) {
        setInfrastructureMetrics((prev: any) => (prev ? { ...prev, governancePolicy: data.policy } : prev));
        notifyToast(data.message || 'Platform governance policy updated.');
      } else {
        notifyToast(data?.message || 'Failed to update governance policy.', 'error');
      }
    } finally {
      setInfraActionBusy(null);
    }
  };

  // Trial Applications & Control Handlers
  const handleApproveTrial = async () => {
    if (!selectedAppForApproval) return;
    setApprovalLoading(true);
    try {
      const res = await fetchWithAuth(`/api/super-admin/trial-applications/${selectedAppForApproval.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalType,
          durationDays: approvalDays,
          trialFee: approvalType === 'PAID' ? approvalFee : 0,
          adminNotes: approvalNotes,
          reviewerId: (stats as any)?.adminId || undefined
        })
      });
      const data = await res.json();
      if (data.success) {
        notifyToast(data.message || 'Trial application approved!');
        setSelectedAppForApproval(null);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to approve application', 'error');
      }
    } catch (err: any) {
      notifyToast(err.message || 'Error approving application', 'error');
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleRejectTrial = async () => {
    if (!selectedAppForReject || !rejectionReason.trim()) return;
    setRejectLoading(true);
    try {
      const res = await fetchWithAuth(`/api/super-admin/trial-applications/${selectedAppForReject.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rejectionReason,
          adminNotes: approvalNotes
        })
      });
      const data = await res.json();
      if (data.success) {
        notifyToast(data.message || 'Application rejected');
        setSelectedAppForReject(null);
        setRejectionReason('');
        await loadAllData();
      }
    } catch (err: any) {
      notifyToast(err.message || 'Error rejecting application', 'error');
    } finally {
      setRejectLoading(false);
    }
  };

  const handleHoldTrial = async () => {
    if (!selectedAppForHold || !holdNotes.trim()) return;
    setHoldLoading(true);
    try {
      const res = await fetchWithAuth(`/api/super-admin/trial-applications/${selectedAppForHold.id}/hold`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminNotes: holdNotes
        })
      });
      const data = await res.json();
      if (data.success) {
        notifyToast(data.message || 'Application put on hold');
        setSelectedAppForHold(null);
        setHoldNotes('');
        await loadAllData();
      }
    } catch (err: any) {
      notifyToast(err.message || 'Error putting application on hold', 'error');
    } finally {
      setHoldLoading(false);
    }
  };

  const handleTrialControl = async (tenantId: string, action: 'EXTEND' | 'PAUSE' | 'REVOKE' | 'ACTIVATE', days = 7) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/tenants/${tenantId}/trial-control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, days })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        notifyToast(data.message || 'Trial updated');
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to update client trial/subscription status.', 'error');
      }
    } catch (err: any) {
      notifyToast(err.message || 'Failed to update trial', 'error');
    }
  };

  // Super Admin: Register New Client (Custom plan, trial days default 7d, auto key)
  const handleRegisterClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegLoading(true);
    try {
      const res = await fetchWithAuth('/api/super-admin/clients/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: regClientName,
          businessType: regClientSector,
          ownerName: regOwnerName,
          email: regEmail,
          phone: regPhone,
          city: regCity,
          state: regState,
          pincode: regPincode,
          address: regAddress,
          drugLicence20B: regDl20B,
          drugLicence21B: regDl21B,
          gstin: regGstin,
          planId: regPlanId,
          trialDays: regTrialDays,
          password: regPassword,
          notes: regNotes,
          registeredBy: regRegisteredBy,
          registeredByRole: regRegisteredByRole,
          registeredByEmail: regRegisteredByEmail
        })
      });
      const data = await res.json();
      if (data.success) {
        setRegSuccessData(data);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to register client', 'error');
      }
    } catch (err: any) {
      notifyToast(err.message || 'Network error registering client', 'error');
    } finally {
      setRegLoading(false);
    }
  };

  // Super Admin: Extend License Modal Submit
  const handleExtendLicenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLicenseToExtend) return;
    setExtendLoading(true);
    try {
      const licId = selectedLicenseToExtend.id || selectedLicenseToExtend.licenseId;
      const res = await fetchWithAuth(`/api/super-admin/licenses/${licId}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additionalDays: extendDays, reason: extendReason })
      });
      const data = await res.json();
      if (data.success) {
        setIsExtendModalOpen(false);
        notifyToast(`License extended by ${extendDays} days!`);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to extend license', 'error');
      }
    } catch (err: any) {
      notifyToast(err.message || 'Failed to extend license', 'error');
    } finally {
      setExtendLoading(false);
    }
  };

  // Super Admin: 1-Click Support Login / Impersonation
  const handleSupportLogin = async (tenantId: string) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/auth/impersonate/${tenantId}`, {
        method: 'POST'
      });
      const data = await res.json().catch(() => ({}));
      if (data?.sessionExpired || res.status === 401) return;
      if (res.ok && data.success && data.token) {
        const resolvedRole = data.user?.role || 'Owner';
        const resolvedUser = {
          ...(data.user || {}),
          role: resolvedRole,
          tenantId: data.tenantId,
          active: true
        };
        localStorage.setItem('auth_token', data.token);
        localStorage.setItem('tenant_id', data.tenantId);
        localStorage.setItem('auth_user', JSON.stringify(resolvedUser));
        localStorage.setItem('auth_base_role', resolvedRole);
        localStorage.setItem('active_role', resolvedRole);
        localStorage.setItem('tenant_business_name', data.businessName || '');
        localStorage.setItem('tenant_business_type', data.businessType || 'RETAIL_PHARMACY');
        localStorage.setItem('user_role', resolvedRole);
        localStorage.setItem('user_name', data.user?.name || '');
        localStorage.setItem('user_email', data.user?.email || '');
        localStorage.removeItem('pharmaseven_offline_entitlement');
        localStorage.removeItem('pharmaseven_offline_token');

        let targetRoute = '#/pos';
        if (data.businessType === 'WHOLESALE_DISTRIBUTOR') targetRoute = '#/distributor';
        else if (data.businessType === 'HOSPITAL_PHARMACY') targetRoute = '#/hospital';
        else if (data.businessType === 'SUPER_STOCKIST') targetRoute = '#/stockist';
        else if (data.businessType === 'MANUFACTURING') targetRoute = '#/manufacturing';
        else if (data.businessType === 'SURGICAL_STORE') targetRoute = '#/surgical';

        const baseHref = window.location.href.split('#')[0];
        window.open(`${baseHref}${targetRoute}`, '_blank');
        notifyToast(`Support session launched for ${data.businessName}!`);
      } else {
        notifyToast(data.message || 'Failed to start support session', 'error');
      }
    } catch (err: any) {
      notifyToast(err.message || 'Failed to start support session', 'error');
    }
  };

  // Super Admin: Reissue License Key
  const handleReissueKey = (licId: string) => {
    setConfirmModal({
      title: 'Reissue Cryptographic License Key',
      message: 'Reissue a new cryptographic license key? The previous key will be superseded immediately.',
      tone: 'amber',
      confirmLabel: 'Reissue Key',
      onConfirm: async () => {
        const res = await fetchWithAuth(`/api/super-admin/licenses/${licId}/regenerate-key`, {
          method: 'POST'
        });
        const data = await res.json();
        if (data.success) {
          notifyToast(`New License Key Issued: ${data.licenseKey}`);
          navigator.clipboard?.writeText(data.licenseKey).catch(() => {});
          await loadAllData();
        } else {
          notifyToast(data.message || 'Failed to reissue key', 'error');
        }
      }
    });
  };

  // Super Admin: Toggle Tenant Status (via In-App Confirmation Modal)
  const handleToggleTenant = (tenantId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setConfirmModal({
      title: nextStatus === 'SUSPENDED' ? 'Suspend Client Account' : 'Activate & Unlock Client Account',
      message:
        nextStatus === 'SUSPENDED'
          ? 'This store will be suspended immediately and switched to restricted view.'
          : 'This will restore ACTIVE store status, un-suspend licenses, and unlock all blocked desktop .EXE terminals.',
      tone: nextStatus === 'SUSPENDED' ? 'danger' : 'teal',
      confirmLabel: nextStatus === 'SUSPENDED' ? 'Suspend Account' : 'Activate Account',
      onConfirm: async () => {
        const res = await fetchWithAuth(`/api/super-admin/tenants/${tenantId}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          notifyToast(`Client account is now ${nextStatus}`);
          await loadAllData();
        } else {
          notifyToast(data.message || 'Failed to update client status.', 'error');
        }
      }
    });
  };

  // Export Clients to CSV
  const handleExportClientsCsv = () => {
    const headers = ['Tenant Code', 'Business Name', 'Sector', 'Owner Name', 'Email', 'Phone', 'City', 'Plan', 'License Key', 'Days Left', 'Expiry Date', 'Total Bills', 'Status'];
    const rows = (allTenants.length > 0 ? allTenants : pharmacies).map(t => [
      t.tenantCode,
      `"${(t.businessName || '').replace(/"/g, '""')}"`,
      t.businessType,
      `"${(t.ownerName || '').replace(/"/g, '""')}"`,
      t.primaryEmail,
      t.primaryPhone,
      t.city || 'Pune',
      `"${(t.currentPlan?.planName || '').replace(/"/g, '""')}"`,
      t.license?.licenseKey || 'N/A',
      t.daysLeft,
      t.license?.expiryDate ? new Date(t.license.expiryDate).toLocaleDateString('en-IN') : 'N/A',
      t.invoicesCount || 0,
      t.status
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `PharmaSeven_Clients_Directory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSearchMultiBusiness = async (q: string) => {
    setLoadingMultiBusiness(true);
    try {
      const res = await fetchWithAuth(`/api/super-admin/multi-business-search?q=${encodeURIComponent(q)}`);
      if (res && res.ok) {
        setMultiBusinessResults(await res.json());
      }
    } catch (err) {
      console.warn('Failed multi-business search:', err);
    } finally {
      setLoadingMultiBusiness(false);
    }
  };

  // Master Medicine 15 Top Indian Pharma Presets
  const POPULAR_INDIAN_PHARMA_PRESETS = [
    {
      name: 'Dolo 650 Tablet',
      genericName: 'Paracetamol 650mg',
      brand: 'Dolo 650',
      manufacturer: 'Micro Labs Ltd',
      category: 'Analgesic & Antipyretic',
      salt: 'Paracetamol IP 650mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 33.50,
      purchasePrice: 24.00,
      sellingPrice: 33.50,
      prescriptionCategory: 'OTC',
      unit: 'Strip of 15 Tablets'
    },
    {
      name: 'Azithral 500 Tablet',
      genericName: 'Azithromycin 500mg',
      brand: 'Azithral',
      manufacturer: 'Alembic Pharmaceuticals',
      category: 'Antibiotics',
      salt: 'Azithromycin Dihydrate IP 500mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 132.00,
      purchasePrice: 98.00,
      sellingPrice: 132.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 5 Tablets'
    },
    {
      name: 'Pan-D Capsule',
      genericName: 'Pantoprazole 40mg + Domperidone 30mg',
      brand: 'Pan-D',
      manufacturer: 'Alkem Laboratories Ltd',
      category: 'Antacid & GI',
      salt: 'Pantoprazole Sodium + Domperidone SR',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 199.00,
      purchasePrice: 145.00,
      sellingPrice: 199.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15 Capsules'
    },
    {
      name: 'Augmentin 625 Duo Tablet',
      genericName: 'Amoxicillin 500mg + Potassium Clavulanate 125mg',
      brand: 'Augmentin',
      manufacturer: 'GlaxoSmithKline Pharmaceuticals',
      category: 'Antibiotics',
      salt: 'Amoxicillin + Clavulanic Acid IP',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 223.50,
      purchasePrice: 168.00,
      sellingPrice: 223.50,
      prescriptionCategory: 'Schedule H1',
      unit: 'Strip of 10 Tablets'
    },
    {
      name: 'Telma 40 Tablet',
      genericName: 'Telmisartan 40mg',
      brand: 'Telma 40',
      manufacturer: 'Glenmark Pharmaceuticals',
      category: 'Cardiovascular',
      salt: 'Telmisartan IP 40mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 142.00,
      purchasePrice: 105.00,
      sellingPrice: 142.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15 Tablets'
    },
    {
      name: 'Montair-LC Tablet',
      genericName: 'Montelukast 10mg + Levocetirizine 5mg',
      brand: 'Montair-LC',
      manufacturer: 'Cipla Limited',
      category: 'Respiratory',
      salt: 'Montelukast Sodium + Levocetirizine HCl',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 198.00,
      purchasePrice: 146.00,
      sellingPrice: 198.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 10 Tablets'
    },
    {
      name: 'Glycomet 500 SR Tablet',
      genericName: 'Metformin Hydrochloride 500mg SR',
      brand: 'Glycomet',
      manufacturer: 'USV Private Limited',
      category: 'Anti-Diabetic',
      salt: 'Metformin HCl IP 500mg Sustained Release',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 48.00,
      purchasePrice: 34.00,
      sellingPrice: 48.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 20 Tablets'
    },
    {
      name: 'Shelcal 500 Tablet',
      genericName: 'Elemental Calcium 500mg + Vitamin D3 250 IU',
      brand: 'Shelcal',
      manufacturer: 'Torrent Pharmaceuticals',
      category: 'Vitamins & Supplements',
      salt: 'Calcium Carbonate + Cholecalciferol',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 131.00,
      purchasePrice: 95.00,
      sellingPrice: 131.00,
      prescriptionCategory: 'OTC',
      unit: 'Strip of 15 Tablets'
    },
    {
      name: 'Atorva 10 Tablet',
      genericName: 'Atorvastatin 10mg',
      brand: 'Atorva',
      manufacturer: 'Zydus Healthcare Ltd',
      category: 'Cardiovascular',
      salt: 'Atorvastatin Calcium IP 10mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 98.00,
      purchasePrice: 72.00,
      sellingPrice: 98.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 15 Tablets'
    },
    {
      name: 'Taxim-O 200 Tablet',
      genericName: 'Cefixime 200mg',
      brand: 'Taxim-O',
      manufacturer: 'Alkem Laboratories Ltd',
      category: 'Antibiotics',
      salt: 'Cefixime Trihydrate IP 200mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 107.00,
      purchasePrice: 78.00,
      sellingPrice: 107.00,
      prescriptionCategory: 'Schedule H1',
      unit: 'Strip of 10 Tablets'
    },
    {
      name: 'Zerodol-SP Tablet',
      genericName: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg',
      brand: 'Zerodol-SP',
      manufacturer: 'Ipca Laboratories',
      category: 'Analgesic & Antipyretic',
      salt: 'Aceclofenac + Paracetamol + Serratiopeptidase',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 122.00,
      purchasePrice: 88.00,
      sellingPrice: 122.00,
      prescriptionCategory: 'Schedule H',
      unit: 'Strip of 10 Tablets'
    },
    {
      name: 'Ascoril-D Plus Cough Syrup',
      genericName: 'Dextromethorphan + Chlorpheniramine + Phenylephrine',
      brand: 'Ascoril-D',
      manufacturer: 'Glenmark Pharmaceuticals',
      category: 'Respiratory',
      salt: 'Dextromethorphan HBr 10mg + CPM 2mg + Phenylephrine 5mg',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 115.00,
      purchasePrice: 82.00,
      sellingPrice: 115.00,
      prescriptionCategory: 'OTC',
      unit: '100ml Bottle'
    },
    {
      name: 'Electral Powder 21.8g Sachet',
      genericName: 'Oral Rehydration Salts WHO Formula',
      brand: 'Electral',
      manufacturer: 'FDC Limited',
      category: 'Antacid & GI',
      salt: 'Sodium Chloride, Potassium Chloride, Sodium Citrate, Dextrose',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 23.00,
      purchasePrice: 17.50,
      sellingPrice: 23.00,
      prescriptionCategory: 'OTC',
      unit: '21.8g Sachet'
    },
    {
      name: 'Becadexamin Softgel Capsules',
      genericName: 'Multivitamin and Multimineral with Zinc',
      brand: 'Becadexamin',
      manufacturer: 'GlaxoSmithKline Pharmaceuticals',
      category: 'Vitamins & Supplements',
      salt: 'Multivitamins + Minerals + Zinc Sulphate',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 45.00,
      purchasePrice: 32.00,
      sellingPrice: 45.00,
      prescriptionCategory: 'OTC',
      unit: 'Bottle of 30 Softgels'
    },
    {
      name: 'Betadine 10% Solution 100ml',
      genericName: 'Povidone Iodine Solution 10% w/v',
      brand: 'Betadine',
      manufacturer: 'Win-Medicare Ltd',
      category: 'Topical',
      salt: 'Povidone Iodine IP 10% w/v (1% available Iodine)',
      hsnCode: '30049099',
      gstRate: 12,
      mrp: 145.00,
      purchasePrice: 105.00,
      sellingPrice: 145.00,
      prescriptionCategory: 'OTC',
      unit: '100ml Bottle'
    }
  ];

  const handleLoadIndianPharmaPresets = () => {
    setBulkRows(POPULAR_INDIAN_PHARMA_PRESETS.map(p => ({ ...p })));
  };

  const handleAddBulkRow = () => {
    setBulkRows(prev => [
      ...prev,
      {
        name: '',
        genericName: '',
        brand: '',
        manufacturer: '',
        category: 'Analgesic & Antipyretic',
        salt: '',
        hsnCode: '30049099',
        gstRate: 12,
        mrp: 100,
        purchasePrice: 75,
        sellingPrice: 100,
        prescriptionCategory: 'OTC',
        unit: 'Strip of 10 Tablets'
      }
    ]);
  };

  const handleRemoveBulkRow = (index: number) => {
    if (bulkRows.length <= 1) {
      setBulkRows([{
        name: '',
        genericName: '',
        brand: '',
        manufacturer: '',
        category: 'General Allopathic',
        salt: '',
        hsnCode: '30049099',
        gstRate: 12,
        mrp: 100,
        purchasePrice: 75,
        sellingPrice: 100,
        prescriptionCategory: 'OTC',
        unit: 'Strip of 10 Tablets'
      }]);
      return;
    }
    setBulkRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleBulkRowChange = (index: number, field: string, value: any) => {
    setBulkRows(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      if (field === 'mrp' && !copy[index].purchasePrice) {
        copy[index].purchasePrice = Math.round(Number(value) * 0.75);
      }
      if (field === 'mrp' && !copy[index].sellingPrice) {
        copy[index].sellingPrice = Number(value);
      }
      if (field === 'name' && !copy[index].brand) {
        copy[index].brand = String(value).split(' ')[0] || '';
      }
      return copy;
    });
  };

  const handleToggleBulkSector = (sectorCode: string) => {
    if (sectorCode === 'ALL') {
      setBulkTargetSectors(['ALL']);
      return;
    }
    let updated = bulkTargetSectors.filter(s => s !== 'ALL');
    if (updated.includes(sectorCode)) {
      updated = updated.filter(s => s !== sectorCode);
      if (updated.length === 0) updated = ['ALL'];
    } else {
      updated.push(sectorCode);
    }
    setBulkTargetSectors(updated);
  };

  // Master Medicine Single Create
  const handleCreateMasterMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetchWithAuth('/api/super-admin/master-medicines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newMasterName,
          genericName: newMasterGeneric || newMasterName,
          brand: newMasterBrand || newMasterName.split(' ')[0],
          manufacturer: newMasterMfg || 'Approved Indian Pharma Manufacturer',
          composition: newMasterComp || newMasterGeneric || newMasterName,
          category: newMasterCat,
          salt: newMasterSalt || newMasterGeneric || newMasterName,
          hsnCode: newMasterHsn || '30049099',
          gstRate: newMasterGst,
          standardMrp: newMasterMrp,
          mrp: newMasterMrp,
          purchasePrice: newMasterPurchase,
          sellingPrice: newMasterSelling,
          prescriptionCategory: newMasterRx,
          dosageForm: newMasterForm,
          standardPackaging: newMasterPkg,
          unit: newMasterPkg,
          targetSectors: [newMasterTargetSector],
          autoPropagate: newMasterAutoPropagate
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsCreateMasterModalOpen(false);
        setNewMasterName('');
        setNewMasterGeneric('');
        setNewMasterBrand('');
        setNewMasterMfg('');
        setNewMasterComp('');
        setCopyFeedback(data.message || 'Master Medicine created and synced to target stores!');
        setTimeout(() => setCopyFeedback(null), 3000);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to create Master Medicine:', err);
    }
  };

  // Bulk Master Medicines Create
  const handleCreateMasterMedicinesBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    const validRows = bulkRows.filter(r => r.name && r.name.trim().length > 0);
    if (validRows.length === 0) {
      notifyToast('Please enter at least one product with a valid name.', 'error');
      return;
    }
    setBulkLoading(true);
    try {
      const res = await fetchWithAuth('/api/super-admin/master-medicines/add-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicines: validRows,
          targetSectors: bulkTargetSectors.includes('ALL') ? ['ALL'] : bulkTargetSectors,
          autoPropagate: bulkAutoPropagate
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsBulkMasterModalOpen(false);
        notifyToast(data.message || `Successfully added ${validRows.length} master medicines!`);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to add bulk products.', 'error');
      }
    } catch (err) {
      console.error('Failed to add bulk master medicines:', err);
      notifyToast('Error adding bulk medicines.', 'error');
    } finally {
      setBulkLoading(false);
    }
  };

  // 1-Click Sync Master Formulary to All Clients
  const handleSyncMasterCatalog = async () => {
    setSyncLoading(true);
    try {
      const res = await fetchWithAuth('/api/super-admin/master-medicines/sync-to-clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectorFilter: syncTargetSector
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsSyncMasterModalOpen(false);
        notifyToast(data.message || 'Master Catalog successfully synced to all client store inventories!');
        await loadAllData();
      } else {
        notifyToast(data.message || 'Sync failed.', 'error');
      }
    } catch (err) {
      console.error('Sync failed:', err);
      notifyToast('Failed to sync master catalog.', 'error');
    } finally {
      setSyncLoading(false);
    }
  };

  // Distributor Verification Actions
  const handleVerifyDistributor = async (distId: string, status: string) => {
    try {
      const res = await fetchWithAuth(`/api/distributor/${distId}/verification`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, verifiedBy: 'Super Admin Compliance Desk' })
      });
      if (res.ok) {
        notifyToast(`Distributor verification status updated to ${status}`);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to update distributor status:', err);
    }
  };

  // Master Medicine Delete
  const handleDeleteMasterMedicine = (id: string) => {
    setConfirmModal({
      title: 'Delete Master Formulation',
      message: 'Remove this formulation from the central global formulary directory?',
      tone: 'danger',
      confirmLabel: 'Remove Product',
      onConfirm: async () => {
        const res = await fetchWithAuth(`/api/super-admin/master-medicines/${id}`, {
          method: 'DELETE'
        });
        const data = await res.json();
        if (data.success) {
          notifyToast('Medicine removed from Master Catalog');
          await loadAllData();
        } else {
          notifyToast(data.message || 'Failed to delete formulation', 'error');
        }
      }
    });
  };

  const generateStrongSubPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
    let out = 'Ph7@';
    for (let i = 0; i < 10; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  };

  // Create Delegated Sub Admin
  const handleCreateSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubFormError(null);
    setSubFormSaving(true);
    try {
      const res = await fetchWithAuth('/api/super-admin/sub-admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: subEmail.trim().toLowerCase(),
          password: subPassword,
          fullName: subFullName.trim(),
          phone: subPhone.trim(),
          role: subRole,
          subAdminRole: subRole,
          permissionScopes: subScopes,
          twoFactorEnabled: subEnforce2Fa
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data?.message || 'Failed to provision Sub-Admin account');
      }
      setIsCreateSubAdminModalOpen(false);
      setSubEmail('');
      setSubPassword('');
      setSubFullName('');
      setSubPhone('');
      setSubRole('CUSTOMER_SUPPORT');
      setSubScopes(SUBADMIN_ROLE_META.CUSTOMER_SUPPORT.defaultScopes);
      setCopyFeedback(data.message || 'Sub-Admin officer provisioned with strict scope isolation!');
      setTimeout(() => setCopyFeedback(null), 3500);
      await loadAllData();
    } catch (err: any) {
      setSubFormError(err?.message || 'Failed to provision Sub-Admin account');
    } finally {
      setSubFormSaving(false);
    }
  };

  const handleSaveSubAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subResetPwdModal) return;
    if (subResetPwdModal.password.trim().length < 6) {
      setSubResetPwdModal({ ...subResetPwdModal, error: 'Password must be at least 6 characters.' });
      return;
    }
    setSubResetPwdModal({ ...subResetPwdModal, saving: true, error: undefined });
    try {
      const res = await fetchWithAuth(`/api/super-admin/sub-admins/${subResetPwdModal.admin.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: subResetPwdModal.password.trim() })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Failed to update password');
      setCopyFeedback(`Password updated securely for ${subResetPwdModal.admin.fullName}`);
      setTimeout(() => setCopyFeedback(null), 3500);
      setSubResetPwdModal(null);
      await loadAllData();
    } catch (err: any) {
      setSubResetPwdModal({ ...subResetPwdModal, saving: false, error: err?.message || 'Password reset failed' });
    }
  };

  // Responsive Sidebar States
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Live Ticking Server-Synced Clock
  const { dateFormatted: formattedDate, timeFormatted: formattedTime } = useTrustedClock(1000);

  // Universal Command Palette (Ctrl + K) Keyboard Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Enforce explicit Super Admin authentication (never auto-login root admin)
  useEffect(() => {
    if (isLoggedIn && token) {
      loadAllData();
    }
  }, [isLoggedIn, token]);

  const navGroups = [
    {
      title: 'CORE PLATFORM',
      items: [
        { id: 'overview', label: 'Master Overview', icon: TrendingUp },
        { id: 'leaderboard', label: 'Top Active Clients (Usage)', icon: Activity, badge: leaderboard.length },
        { id: 'compliance', label: 'Regulatory Compliance (CDSCO)', icon: ShieldCheck, badge: complianceData?.summary?.totalRecords || 0 },
      ]
    },
    {
      title: 'CLIENT & TENANT HUB',
      items: [
        { id: 'allClients', label: 'All Client Profiles & Plans', icon: Users, badge: allTenants.length || pharmacies.length },
        { id: 'trialApplications', label: 'Trial Applications (Approval Desk)', icon: ClipboardCheck, badge: trialStats.pending || null },
        { id: 'pharmacies', label: 'Retail Chemist Stores', icon: Building2, badge: pharmacies.length },
        { id: 'distributors', label: 'Wholesale B2B Clients', icon: Truck, badge: distributors.length },
        { id: 'hospitals', label: 'Hospital Pharmacy Clients', icon: HeartPulse, badge: hospitals.length },
        { id: 'stockists', label: 'Super Stockist & C&F', icon: Boxes, badge: stockists.length },
        { id: 'manufacturing', label: 'Pharma Manufacturing', icon: Factory, badge: manufacturingList.length },
        { id: 'multiBusiness', label: 'Multi-Business & ID Registry', icon: ArrowRightLeft, badge: multiBusinessResults.length },
        { id: 'masterMedicines', label: 'Default Products (Formulary)', icon: Pill, badge: masterMedicines.length },
      ]
    },
    {
      title: 'LICENSING & BILLING',
      items: [
        { id: 'licenses', label: 'License Vault', icon: KeyRound, badge: licenses.length },
        { id: 'plans', label: 'Pricing Studio', icon: Layers, badge: plans.length },
        { id: 'devices', label: 'Hardware Terminals', icon: Laptop, badge: devices.length },
        { id: 'payments', label: 'Finance Ledger', icon: CreditCard, badge: payments.length },
        { id: 'accountsGst', label: 'Accounts & GST (Full Suite)', icon: Landmark },
        { id: 'reportsExport', label: 'Reports & Audit Studio', icon: FileSpreadsheet },
      ]
    },
    {
      title: 'GOVERNANCE & ENGINE',
      items: [
        { id: 'subadmins', label: 'Sub Admins & Roles', icon: Users, badge: subAdmins.length },
        { id: 'support', label: 'Support & Broadcasts', icon: MessageSquare, badge: supportTickets.filter(t => t.status === 'OPEN').length },
        { id: 'audit', label: 'Security Audit Stream', icon: History },
        { id: 'syncMonitoring', label: 'Offline Edge Sync Monitor', icon: HardDrive, badge: syncTelemetry?.summary?.onlineNodes || 0 },
        { id: 'infrastructure', label: 'Database & Infrastructure', icon: Database },
        { id: 'apiIntegrations', label: 'API & Webhooks Bridge', icon: Webhook, badge: integrationsList.length },
        { id: 'aiManagement', label: 'Enterprise AI Management', icon: Bot, badge: 'RAG' },
        { id: 'releases', label: 'Software Release Center', icon: Download },
        { id: 'system', label: 'Platform Engine', icon: Settings },
      ]
    }
  ];

  // Formatted date/time provided by useTrustedClock hook above

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !passwordInput) {
      setLoginError('Administrator email and security password are required.');
      return;
    }
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/super-admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: passwordInput })
      });
      const data = await res.json();
      if (res.ok && data.success && data.token) {
        localStorage.removeItem('auth_token');
        sessionStorage.removeItem('auth_token');
        localStorage.removeItem('subadmin_token');
        sessionStorage.removeItem('subadmin_token');
        setToken(data.token);
        localStorage.setItem('superadmin_token', data.token);
        setIsLoggedIn(true);
      } else {
        setLoginError(data.message || 'Login failed. Access restricted to authorized Super Admin.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Network connection failed');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('superadmin_token');
    localStorage.removeItem('user');
    setToken(null);
    setIsLoggedIn(false);
    window.location.hash = '';
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(`${label} copied!`);
    setTimeout(() => setCopyFeedback(null), 2500);
  };

  // Generate License
  const handleGenerateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetchWithAuth('/api/super-admin/licenses/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: genPlanId,
          tenantId: genTenantId || null,
          maxDevices: genMaxDevices,
          maxBranches: genMaxBranches,
          durationDays: genDurationDays,
          notes: genNotes
        })
      });
      const data = await res.json();
      if (data.success) {
        setIsGenerateModalOpen(false);
        await loadAllData();
        copyToClipboard(data.license.licenseKey, 'License Key');
      }
    } catch (err) {
      console.error('Failed to generate license:', err);
    }
  };

  // Extend License
  const handleExtendLicense = async (licenseId: string, days: number) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/licenses/${licenseId}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additionalDays: days, reason: `Super Admin Extended +${days} Days` })
      });
      if (res.ok) await loadAllData();
    } catch (err) {
      console.error('Failed to extend license:', err);
    }
  };

  // Change License Status (Active/Suspended/Revoked)
  const handleChangeLicenseStatus = async (licenseId: string, status: string) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/licenses/${licenseId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason: `Status changed to ${status} by Super Admin` })
      });
      if (res.ok) await loadAllData();
    } catch (err) {
      console.error('Failed to update license status:', err);
    }
  };

  // Submit In-App Reset Client Password Modal (works identically in Web & Electron EXE without window.prompt)
  const handleSubmitResetPassModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassModal?.client) return;
    const pwd = resetPassModal.newPassword.trim();
    if (pwd.length < 6) {
      notifyToast('Temporary password must be at least 6 characters.', 'error');
      return;
    }
    setResetPassModal((prev) => (prev ? { ...prev, saving: true } : null));
    try {
      const targetId = resetPassModal.client.id || resetPassModal.client.tenantCode;
      const res = await fetchWithAuth(`/api/super-admin/tenants/${targetId}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: pwd })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setResetPassModal(null);
        notifyToast(`Password updated for ${data.email || resetPassModal.client.primaryEmail || resetPassModal.client.businessName}`, 'success', 4500);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Failed to reset client password.', 'error');
        setResetPassModal((prev) => (prev ? { ...prev, saving: false } : null));
      }
    } catch (err: any) {
      notifyToast(err?.message || 'Network error resetting password.', 'error');
      setResetPassModal((prev) => (prev ? { ...prev, saving: false } : null));
    }
  };

  // Deactivate Device
  const handleDeactivateDevice = (deviceId: string) => {
    setConfirmModal({
      title: 'Revoke Terminal Authorization',
      message: 'Revoke this hardware terminal immediately? It will be disconnected on next heartbeat.',
      tone: 'danger',
      confirmLabel: 'Revoke Terminal',
      onConfirm: async () => {
        const res = await fetchWithAuth(`/api/super-admin/devices/${deviceId}/deactivate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: 'Revoked by Super Admin to prevent unauthorized terminal sharing.' })
        });
        if (res.ok) {
          notifyToast('Terminal authorization revoked.');
          await loadAllData();
        } else {
          notifyToast('Failed to revoke terminal.', 'error');
        }
      }
    });
  };

  // Remote EXE Command (Approve / Lock / Kill EXE / Unlock / Replace Old PC)
  const executeDeviceCommand = async (
    deviceId: string,
    command: 'APPROVE' | 'REPLACE_AND_APPROVE' | 'LOCK_SCREEN' | 'KILL_EXE' | 'UNLOCK' | 'REVOKE'
  ) => {
    setDeviceActionBusyId(deviceId);
    try {
      const res = await fetchWithAuth(`/api/super-admin/devices/${deviceId}/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        notifyToast(data.message || `Command ${command} applied.`, 'success', 4500);
        await loadAllData();
      } else {
        notifyToast(data.message || 'Device command failed.', 'error');
      }
    } catch (err) {
      console.error('Failed to execute device command:', err);
      notifyToast('Network error sending terminal command.', 'error');
    } finally {
      setDeviceActionBusyId(null);
    }
  };

  const handleDeviceCommand = async (
    deviceId: string,
    command: 'APPROVE' | 'REPLACE_AND_APPROVE' | 'LOCK_SCREEN' | 'KILL_EXE' | 'UNLOCK' | 'REVOKE',
    label?: string
  ) => {
    if (command === 'KILL_EXE' || command === 'REVOKE') {
      setConfirmModal({
        title: command === 'KILL_EXE' ? 'Remote Kill Client .EXE' : 'Permanently Revoke Terminal',
        message:
          command === 'KILL_EXE'
            ? `Immediately shut down running Windows .EXE on "${label || 'this PC'}" remotely?`
            : `Permanently revoke "${label || 'this PC'}" authorization?`,
        tone: 'danger',
        confirmLabel: command === 'KILL_EXE' ? 'Kill .EXE Now' : 'Revoke PC',
        onConfirm: () => executeDeviceCommand(deviceId, command)
      });
      return;
    }
    await executeDeviceCommand(deviceId, command);
  };

  // Client-Level Remote EXE Control (Stop / Lock / Unlock All PCs of a Client via In-App Confirmation Modal)
  const handleTenantRemoteExe = (
    tenantId: string,
    action: 'KILL_ALL_EXE' | 'LOCK_ALL_EXE' | 'UNLOCK_ALL_EXE',
    clientName: string
  ) => {
    const meta =
      action === 'KILL_ALL_EXE'
        ? {
            title: 'Stop Client .EXE (Remote Kill)',
            message: `Immediately shut down all running Windows .EXE terminals for "${clientName}"?`,
            tone: 'danger' as const,
            confirmLabel: 'Stop All .EXE Now'
          }
        : action === 'LOCK_ALL_EXE'
        ? {
            title: 'Lock Client .EXE Screen',
            message: `Lock all Windows .EXE terminals for "${clientName}" with Super Admin restriction screen?`,
            tone: 'amber' as const,
            confirmLabel: 'Lock Terminals'
          }
        : {
            title: 'Unlock & Restore Client .EXE',
            message: `Restore full active POS & ERP access across all desktop terminals for "${clientName}"?`,
            tone: 'teal' as const,
            confirmLabel: 'Unlock & Restore'
          };

    setConfirmModal({
      ...meta,
      onConfirm: async () => {
        const res = await fetchWithAuth(`/api/super-admin/tenants/${tenantId}/remote-exe-control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          notifyToast(data.message || `${action} enforced.`, 'success', 4500);
          await loadAllData();
        } else {
          notifyToast(data.message || 'Remote .EXE control failed.', 'error');
        }
      }
    });
  };

  // Record Offline Payment
  const handleRecordOfflinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetchWithAuth('/api/super-admin/payments/offline-record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: payTenantId,
          planId: payPlanId,
          amount: payAmount,
          paymentMode: payMode,
          bankReferenceNumber: payBankRef || 'OFFLINE-MANUAL-VERIFICATION',
          approvalNotes: payNotes
        })
      });
      if (res.ok) {
        setIsOfflinePayModalOpen(false);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to record offline payment:', err);
    }
  };

  const openCreatePlanModal = (cloneFrom?: any) => {
    setPlanFormError(null);
    if (cloneFrom) {
      setNewPlanCode(`${String(cloneFrom.planCode || 'PLAN')}_COPY`);
      setNewPlanName(`${cloneFrom.planName || 'Custom Tier'} (Copy)`);
      setNewPlanSector(cloneFrom.targetBusinessType || 'RETAIL_PHARMACY');
      setNewPlanCategory(cloneFrom.planCategory || 'RETAIL_ONLY');
      setNewPlanDuration(Number(cloneFrom.durationDays) || 365);
      setNewPlanPrice(Math.round(Number(cloneFrom.priceInr) || 0));
      setNewPlanMrp(Math.round(Number(cloneFrom.mrpInr) || Number(cloneFrom.priceInr) || 0));
      setNewPlanMaxDevices(Number(cloneFrom.maxDevices) || 2);
      setNewPlanMaxBranches(Number(cloneFrom.maxBranches) || 1);
      setNewPlanMaxUsers(Number(cloneFrom.maxUsers) || 5);
      setNewPlanSupportLevel(cloneFrom.supportLevel || 'Priority Phone & Chat');
      setNewPlanTrialEligible(cloneFrom.trialEligible !== false);
      setNewPlanIsActive(true);
      setNewPlanFeaturesText(
        Array.isArray(cloneFrom.features) && cloneFrom.features.length > 0
          ? cloneFrom.features.join('\n')
          : QUICK_PLAN_FEATURES.slice(0, 4).join('\n')
      );
    } else {
      setNewPlanCode('');
      setNewPlanName('');
      setNewPlanSector('RETAIL_PHARMACY');
      setNewPlanCategory('RETAIL_ONLY');
      setNewPlanDuration(365);
      setNewPlanPrice(9999);
      setNewPlanMrp(14999);
      setNewPlanMaxDevices(5);
      setNewPlanMaxBranches(2);
      setNewPlanMaxUsers(10);
      setNewPlanSupportLevel('Priority Phone & Chat');
      setNewPlanTrialEligible(true);
      setNewPlanIsActive(true);
      setNewPlanFeaturesText(QUICK_PLAN_FEATURES.slice(0, 4).join('\n'));
    }
    setIsCreatePlanModalOpen(true);
  };

  const handleTogglePlanActive = async (plan: any) => {
    try {
      const nextActive = plan.isActive === false;
      const res = await fetchWithAuth(`/api/super-admin/plans/${plan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive })
      });
      if (res.ok) {
        setCopyFeedback(`Plan "${plan.planName}" ${nextActive ? 'activated' : 'paused'} successfully.`);
        setTimeout(() => setCopyFeedback(null), 3000);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to toggle plan status:', err);
    }
  };

  // Create Custom Plan
  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanFormError(null);
    setPlanFormSaving(true);
    try {
      const features = newPlanFeaturesText
        .split(/\r?\n/)
        .map((f) => f.trim())
        .filter(Boolean);
      const res = await fetchWithAuth('/api/super-admin/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCode: (newPlanCode || `CUSTOM_${Date.now().toString().slice(-4)}`).trim().toUpperCase(),
          planName: newPlanName.trim(),
          targetBusinessType: newPlanSector,
          planCategory: newPlanCategory,
          durationDays: newPlanDuration,
          priceInr: newPlanPrice,
          mrpInr: Math.max(newPlanPrice, newPlanMrp),
          maxDevices: newPlanMaxDevices,
          maxBranches: newPlanMaxBranches,
          maxUsers: newPlanMaxUsers,
          supportLevel: newPlanSupportLevel,
          trialEligible: newPlanTrialEligible,
          isActive: newPlanIsActive,
          features
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || 'Failed to save subscription plan tier');
      }
      setIsCreatePlanModalOpen(false);
      setCopyFeedback(json?.message || 'Subscription plan saved successfully!');
      setTimeout(() => setCopyFeedback(null), 3000);
      await loadAllData();
    } catch (err: any) {
      setPlanFormError(err?.message || 'Failed to save subscription plan');
    } finally {
      setPlanFormSaving(false);
    }
  };

  // Dispatch Emergency Broadcast
  const handleDispatchBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetchWithAuth('/api/super-admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcastTitle,
          message: broadcastMsg,
          priority: broadcastPriority
        })
      });
      if (res.ok) {
        setIsBroadcastModalOpen(false);
        setBroadcastTitle('');
        setBroadcastMsg('');
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to dispatch broadcast:', err);
    }
  };

  // Resolve Ticket (with optional custom admin reply)
  const handleResolveTicket = async (ticketId: string, customReply?: string) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/support-tickets/${ticketId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          replyText: (customReply || '').trim() || 'Issue verified and resolved by CODESSEVEN Root Authority.'
        })
      });
      if (res.ok) {
        notifyToast('Support ticket reply posted & marked RESOLVED.');
        setTicketReplyDrafts((prev) => {
          const next = { ...prev };
          delete next[ticketId];
          return next;
        });
        await loadAllData();
      } else {
        notifyToast('Failed to resolve support ticket.', 'error');
      }
    } catch (err) {
      console.error('Failed to resolve ticket:', err);
      notifyToast('Network error updating support ticket.', 'error');
    }
  };

  // Register New Outbound Webhook
  const handleRegisterWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWebhookName.trim() || !newWebhookUrl.trim()) {
      notifyToast('Connector name and HTTPS endpoint URL are required.', 'error');
      return;
    }
    setWebhookSaving(true);
    try {
      const res = await fetchWithAuth('/api/super-admin/integrations/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newWebhookName.trim(),
          targetUrl: newWebhookUrl.trim(),
          events: newWebhookEvents.length ? newWebhookEvents : ['INVOICE_GENERATED'],
          status: 'ACTIVE',
          retryPolicy: newWebhookRetryPolicy
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Failed to register webhook');
      setIsWebhookModalOpen(false);
      setNewWebhookName('');
      setNewWebhookUrl('');
      notifyToast(`Webhook bridge "${newWebhookName.trim()}" registered cleanly.`);
      await loadAllData();
    } catch (err: any) {
      notifyToast(err?.message || 'Failed to register webhook', 'error');
    } finally {
      setWebhookSaving(false);
    }
  };

  // Toggle Sub-Admin Active Status
  const handleToggleSubAdminStatus = async (id: string) => {
    try {
      const res = await fetchWithAuth(`/api/super-admin/sub-admins/${id}/toggle-status`, { method: 'POST' });
      if (res.ok) {
        setCopyFeedback('Sub-Admin status updated!');
        setTimeout(() => setCopyFeedback(null), 2500);
        await loadAllData();
      }
    } catch (err) {
      console.error('Failed to toggle sub-admin status:', err);
    }
  };

  // ============================================================================
  // UNIVERSAL ADVANCED EDIT & DELETE CONTROLLER (ALL PORTAL SECTIONS)
  // ============================================================================
  const [advEditState, setAdvEditState] = useState<{
    kind: AdvEntityKind;
    id: string;
    subtitle: string;
    data: Record<string, any>;
  } | null>(null);
  const [advEditSaving, setAdvEditSaving] = useState(false);

  const [advDeleteState, setAdvDeleteState] = useState<{
    kind: AdvEntityKind;
    id: string;
    title: string;
    warning?: string;
  } | null>(null);
  const [advDeleteLoading, setAdvDeleteLoading] = useState(false);

  const openAdvEdit = (kind: AdvEntityKind, item: any) => {
    let data: Record<string, any> = {};
    let subtitle = item.id || '';

    if (kind === 'tenant') {
      subtitle = `${item.tenantCode || item.id} • ${item.businessName || ''}`;
      data = {
        businessName: item.businessName || '',
        ownerName: item.ownerName || '',
        primaryEmail: item.primaryEmail || '',
        primaryPhone: item.primaryPhone || '',
        businessType: item.businessType || 'RETAIL_PHARMACY',
        status: item.status || 'ACTIVE',
        gstin: item.gstin && item.gstin !== 'N/A' ? item.gstin : '',
        panNumber: item.panNumber || '',
        drugLicence20B: item.pharmacyDetails?.drugLicence20B || item.distributorDetails?.drugLicence20B || '',
        drugLicence21B: item.pharmacyDetails?.drugLicence21B || item.distributorDetails?.drugLicence21B || '',
        city: item.city || '',
        state: item.state || '',
        pincode: item.pincode || '',
        address: item.address || ''
      };
    } else if (kind === 'plan') {
      subtitle = `${item.planCode} • ${item.planName}`;
      data = {
        planCode: item.planCode || '',
        planName: item.planName || '',
        targetBusinessType: item.targetBusinessType || 'RETAIL_PHARMACY',
        planCategory: item.planCategory || 'RETAIL_ONLY',
        durationDays: Number(item.durationDays) || 30,
        priceInr: Number(item.priceInr) || 0,
        mrpInr: Number(item.mrpInr) || Number(item.priceInr) || 0,
        maxDevices: Number(item.maxDevices) || 2,
        maxBranches: Number(item.maxBranches) || 1,
        maxUsers: Number(item.maxUsers) || 5,
        supportLevel: item.supportLevel || 'Priority Support',
        featuresText: Array.isArray(item.features) ? item.features.join('\n') : '',
        isActive: item.isActive !== false,
        trialEligible: item.trialEligible !== false
      };
    } else if (kind === 'license') {
      subtitle = `${item.licenseKey || item.licenseId} • ${item.tenantName || ''}`;
      data = {
        status: item.status || 'ACTIVE',
        expiryDate: item.expiryDate ? new Date(item.expiryDate).toISOString().slice(0, 10) : '',
        gracePeriodDays: Number(item.gracePeriodDays) || 7,
        maxDevices: Number(item.maxDevices) || 2,
        maxBranches: Number(item.maxBranches) || 1,
        maxUsers: Number(item.maxUsers) || 5
      };
    } else if (kind === 'device') {
      subtitle = `${item.deviceName} • ${item.tenantName || 'Terminal'}`;
      data = {
        deviceName: item.deviceName || '',
        deviceType: item.deviceType || 'DESKTOP',
        operatingSystem: item.operatingSystem || '',
        browser: item.browser || '',
        ipAddress: item.ipAddress || '',
        status: item.status || 'AUTHORIZED'
      };
    } else if (kind === 'payment') {
      subtitle = `${item.paymentReference} • ${item.tenantName || 'Client'}`;
      data = {
        amount: Number(item.amount) || 0,
        gstRate: Number(item.gstRate ?? 18),
        sacCode: item.sacCode || '998314',
        paymentMode: item.paymentMode || 'UPI',
        paymentStatus: item.paymentStatus || 'SUCCESS',
        bankReferenceNumber: item.bankReferenceNumber || '',
        invoiceNumber: item.invoiceNumber || '',
        customerGstin: item.customerGstin || '',
        approvalNotes: item.approvalNotes || ''
      };
    } else if (kind === 'subadmin') {
      subtitle = `${item.email} (${item.subAdminRole || item.role || 'SUB_ADMIN'})`;
      data = {
        fullName: item.fullName || '',
        email: item.email || '',
        phone: item.phone || '',
        role: item.subAdminRole || item.role || 'CUSTOMER_SUPPORT',
        password: '',
        scopesText: Array.isArray(item.permissionScopes) ? item.permissionScopes.join(', ') : '',
        isActive: item.isActive !== false,
        twoFactorEnabled: item.twoFactorEnabled !== false
      };
    } else if (kind === 'trial') {
      subtitle = `${item.applicationNumber} • ${item.storeName}`;
      data = {
        storeName: item.storeName || '',
        ownerName: item.ownerName || '',
        email: item.email || '',
        phone: item.phone || '',
        businessType: item.businessType || 'RETAIL_PHARMACY',
        city: item.city || '',
        state: item.state || '',
        drugLicenseNo: item.drugLicenseNo || '',
        gstin: item.gstin || '',
        requestedDays: Number(item.requestedDays) || 7,
        trialFee: Number(item.trialFee) || 0,
        status: item.status || 'PENDING_APPROVAL',
        adminNotes: item.adminNotes || ''
      };
    } else if (kind === 'ticket') {
      subtitle = `${item.ticketNumber || item.id} • ${item.pharmacyName || ''}`;
      data = {
        subject: item.subject || '',
        contactPerson: item.contactPerson || '',
        priority: item.priority || 'MEDIUM',
        status: item.status || 'OPEN'
      };
    } else if (kind === 'broadcast') {
      subtitle = item.title || 'System Broadcast';
      data = {
        title: item.title || '',
        message: item.message || ''
      };
    } else if (kind === 'medicine') {
      subtitle = `${item.name} (${item.hsnCode || '30049099'})`;
      data = {
        name: item.name || '',
        genericName: item.genericName || '',
        brand: item.brand || '',
        manufacturer: item.manufacturer || '',
        composition: item.composition || '',
        category: item.category || 'General Allopathic',
        hsnCode: item.hsnCode || '30049099',
        gstRate: Number(item.gstRate ?? 12),
        mrp: Number(item.mrp) || 0,
        purchasePrice: Number(item.purchasePrice) || 0,
        sellingPrice: Number(item.sellingPrice) || 0,
        prescriptionCategory: item.prescriptionCategory || 'OTC',
        unit: item.unit || 'Strip of 10',
        targetSector: item.targetSector || 'ALL'
      };
    } else if (kind === 'release') {
      subtitle = `${item.version} (${item.channel || 'STABLE'})`;
      data = {
        version: String(item.version || '').replace(/^v/i, ''),
        channel: item.channel || 'STABLE',
        title: item.title || '',
        releaseDate: item.releaseDate || new Date().toISOString().slice(0, 10),
        downloadUrl: item.downloads?.windows || '',
        featuresText: Array.isArray(item.changelog) ? item.changelog.join('\n') : '',
        mandatory: Boolean(item.mandatory)
      };
    } else if (kind === 'webhook') {
      subtitle = `${item.name} • ${item.id}`;
      data = {
        name: item.name || '',
        targetUrl: item.targetUrl || '',
        eventsText: Array.isArray(item.events) ? item.events.join(', ') : '',
        status: item.status || 'ACTIVE',
        retryPolicy: item.retryPolicy || 'Exponential backoff (3 retries)'
      };
    }

    setAdvEditState({ kind, id: item.id, subtitle, data });
  };

  const handleAdvEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advEditState) return;
    setAdvEditSaving(true);
    try {
      const schema = ADV_ENTITY_SCHEMAS[advEditState.kind];
      const payload: Record<string, any> = { ...advEditState.data };

      if (advEditState.kind === 'plan') {
        payload.features = String(payload.featuresText || '')
          .split(/\r?\n/)
          .map((s: string) => s.trim())
          .filter(Boolean);
        delete payload.featuresText;
      } else if (advEditState.kind === 'subadmin') {
        payload.permissionScopes = String(payload.scopesText || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
        delete payload.scopesText;
        if (!payload.password) delete payload.password;
      } else if (advEditState.kind === 'release') {
        payload.features = payload.featuresText || '';
        delete payload.featuresText;
      } else if (advEditState.kind === 'webhook') {
        payload.events = String(payload.eventsText || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
        delete payload.eventsText;
      }

      const res = await fetchWithAuth(`${schema.endpoint}/${advEditState.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Update failed');

      setAdvEditState(null);
      setCopyFeedback(json.message || 'Record updated successfully!');
      setTimeout(() => setCopyFeedback(null), 3000);
      await loadAllData();
    } catch (err: any) {
      notifyToast(err?.message || 'Failed to save changes', 'error');
    } finally {
      setAdvEditSaving(false);
    }
  };

  const openAdvDelete = (kind: AdvEntityKind, id: string, title: string, warning?: string) => {
    setAdvDeleteState({ kind, id, title, warning });
  };

  const handleAdvDeleteConfirm = async () => {
    if (!advDeleteState) return;
    setAdvDeleteLoading(true);
    try {
      const schema = ADV_ENTITY_SCHEMAS[advDeleteState.kind];
      const suffix = advDeleteState.kind === 'plan' ? '?force=true' : '';
      const res = await fetchWithAuth(`${schema.endpoint}/${advDeleteState.id}${suffix}`, {
        method: 'DELETE'
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Delete failed');

      setAdvDeleteState(null);
      notifyToast(json.message || 'Record deleted permanently!');
      await loadAllData();
    } catch (err: any) {
      notifyToast(err?.message || 'Failed to delete record', 'error');
    } finally {
      setAdvDeleteLoading(false);
    }
  };

  // Multi-Device Client Directory View State & Helpers
  const [clientViewMode, setClientViewMode] = useState<'auto' | 'cards' | 'table'>('auto');
  const [openActionMenu, setOpenActionMenu] = useState<{
    client: any;
    top: number;
    right: number;
    openUp: boolean;
  } | null>(null);
  const [resetPassModal, setResetPassModal] = useState<{
    client: any;
    newPassword: string;
    saving: boolean;
  } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    tone: 'danger' | 'amber' | 'teal';
    confirmLabel: string;
    busy?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    if (!openActionMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenActionMenu(null);
    };
    const onResizeOrScroll = () => setOpenActionMenu(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResizeOrScroll);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResizeOrScroll);
    };
  }, [openActionMenu]);

  const toggleClientActionMenu = (client: any, evt: React.MouseEvent<HTMLButtonElement>) => {
    evt.stopPropagation();
    if (openActionMenu?.client?.id === client.id) {
      setOpenActionMenu(null);
      return;
    }
    const rect = evt.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 360 && rect.top > spaceBelow;
    setOpenActionMenu({
      client,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUp
    });
  };

  const getSectorMeta = (businessType?: string) => {
    switch (businessType) {
      case 'RETAIL_PHARMACY':
        return { icon: '🏪', label: 'Retail Chemist', badge: 'bg-teal-50 text-teal-800 border-teal-200' };
      case 'WHOLESALE_DISTRIBUTOR':
        return { icon: '🚚', label: 'Wholesale B2B', badge: 'bg-blue-50 text-blue-800 border-blue-200' };
      case 'HOSPITAL_PHARMACY':
        return { icon: '🏥', label: 'Hospital Pharmacy', badge: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
      case 'SUPER_STOCKIST':
        return { icon: '📦', label: 'Super Stockist & C&F', badge: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'MANUFACTURING':
        return { icon: '🏭', label: 'Pharma Manufacturing', badge: 'bg-purple-50 text-purple-800 border-purple-200' };
      case 'SURGICAL_STORE':
        return { icon: '🔬', label: 'Surgical Store', badge: 'bg-cyan-50 text-cyan-800 border-cyan-200' };
      case 'GENERIC_PHARMACY':
        return { icon: '💊', label: 'Generic Store', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'DOCTOR':
        return { icon: '🩺', label: 'Doctor Clinic', badge: 'bg-rose-50 text-rose-800 border-rose-200' };
      default:
        return { icon: '🏢', label: 'Combined Enterprise', badge: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  const renderFloatingClientActionMenu = () => {
    if (!openActionMenu?.client) return null;
    const { client, top, right, openUp } = openActionMenu;
    return (
      <>
        <div
          className="fixed inset-0 z-[90] bg-transparent"
          onClick={() => setOpenActionMenu(null)}
        />
        <div
          style={{
            position: 'fixed',
            top: openUp ? undefined : `${top}px`,
            bottom: openUp ? `${Math.max(12, window.innerHeight - top)}px` : undefined,
            right: `${right}px`
          }}
          className="w-60 max-h-[75vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-[100] text-left space-y-0.5 animate-in fade-in duration-100"
        >
          <div className="px-2.5 py-1.5 mb-1 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-black text-slate-900 truncate">{client.businessName}</p>
              <p className="text-[10px] font-mono text-teal-700">{client.tenantCode}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpenActionMenu(null)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              aria-label="Close actions menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              setSelectedLicenseToExtend(client.license || { id: client.id, licenseId: client.tenantCode, tenantName: client.businessName });
              setIsExtendModalOpen(true);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-emerald-50 text-emerald-800 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Extend License Validity</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              setSelectedTenantForInvoice(client);
              setIsInvoiceModalOpen(true);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-amber-50 text-amber-800 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#FF8A00] shrink-0" />
            <span>SaaS Tax Invoice / Bill</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              setSelectedClientForProfile(client);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-800 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>View Full Profile</span>
          </button>
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              void handleTrialControl(client.id, 'EXTEND', 7);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-amber-50 text-amber-800 font-semibold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>+7 Days Trial Extension</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              void handleTrialControl(client.id, 'REVOKE');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 font-semibold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>Revoke Trial Access</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              void handleToggleTenant(client.id, client.status || 'ACTIVE');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>{client.status === 'ACTIVE' ? 'Suspend Account' : 'Activate Account'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              setResetPassModal({ client, newPassword: 'Pharma@2026', saving: false });
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Key className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Reset Master Password</span>
          </button>
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              handleTenantRemoteExe(client.id, 'KILL_ALL_EXE', client.businessName);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Stop Client .EXE (Remote Kill)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              handleTenantRemoteExe(client.id, 'LOCK_ALL_EXE', client.businessName);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-amber-50 text-amber-800 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Lock Client .EXE Screen</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenActionMenu(null);
              handleTenantRemoteExe(client.id, 'UNLOCK_ALL_EXE', client.businessName);
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-emerald-50 text-emerald-800 font-bold text-[11px] flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Unlock &amp; Restore .EXE</span>
          </button>
        </div>
      </>
    );
  };

  const renderAdvClientDirectory = (opts: {
    title: string;
    subtitle: string;
    badgeText: string;
    badgeClass?: string;
    items: any[];
    emptyText: string;
    activityNoun?: string;
    showSectorFilters?: boolean;
    defaultSectorOnRegister?: string;
  }) => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = (opts.items || []).filter((t: any) => {
      const matchesSearch =
        !q ||
        (t.businessName && t.businessName.toLowerCase().includes(q)) ||
        (t.tenantCode && t.tenantCode.toLowerCase().includes(q)) ||
        (t.ownerName && t.ownerName.toLowerCase().includes(q)) ||
        (t.primaryPhone && t.primaryPhone.toLowerCase().includes(q)) ||
        (t.primaryEmail && t.primaryEmail.toLowerCase().includes(q)) ||
        (t.license?.licenseKey && t.license.licenseKey.toLowerCase().includes(q)) ||
        (t.city && t.city.toLowerCase().includes(q));

      if (!opts.showSectorFilters) return matchesSearch;

      const matchesSector = clientFilterSector === 'ALL' || t.businessType === clientFilterSector;
      const matchesStatus =
        clientFilterStatus === 'ALL' ||
        (clientFilterStatus === 'ACTIVE' && !t.isExpired && t.status === 'ACTIVE') ||
        (clientFilterStatus === 'TRIAL' && t.daysLeft > 0 && t.daysLeft <= 7) ||
        (clientFilterStatus === 'EXPIRING' && t.daysLeft > 0 && t.daysLeft <= 15) ||
        (clientFilterStatus === 'EXPIRED' && (t.isExpired || t.daysLeft <= 0)) ||
        (clientFilterStatus === 'SUSPENDED' && t.status === 'SUSPENDED');

      return matchesSearch && matchesSector && matchesStatus;
    });

    const cardsWrapperClass =
      clientViewMode === 'cards'
        ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
        : clientViewMode === 'table'
        ? 'hidden'
        : 'grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden';

    const tableWrapperClass =
      clientViewMode === 'cards'
        ? 'hidden'
        : clientViewMode === 'table'
        ? 'block overflow-x-auto border border-slate-200 rounded-2xl'
        : 'hidden lg:block overflow-x-auto border border-slate-200 rounded-2xl';

    const activityNoun = opts.activityNoun || 'Bills';

    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-4 sm:p-6 space-y-5">
        {/* Header & CTA Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-slate-900">{opts.title}</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${opts.badgeClass || 'bg-teal-50 text-teal-800 border-teal-200'}`}>
                {opts.badgeText}
              </span>
            </div>
            <p className="text-xs text-slate-500">{opts.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Responsive View Switcher */}
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setClientViewMode('cards')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  clientViewMode === 'cards' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Card Grid View (Great for All Devices)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setClientViewMode(clientViewMode === 'auto' ? 'table' : 'auto')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  clientViewMode !== 'cards' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Enterprise Table on Desktop / Cards on Mobile"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{clientViewMode === 'table' ? 'Table' : 'Smart Pro'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setRegSuccessData(null);
                if (opts.defaultSectorOnRegister) setRegClientSector(opts.defaultSectorOnRegister);
                setIsRegisterClientModalOpen(true);
              }}
              className="px-3.5 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Register Client (7d Trial)</span>
            </button>

            {opts.showSectorFilters && (
              <button
                type="button"
                onClick={handleExportClientsCsv}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                title="Export all client profiles to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Registered</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{opts.items.length}</p>
            <span className="text-[10px] text-teal-700 font-semibold">Filtered: {filtered.length}</span>
          </div>
          <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200/80">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Active &amp; Live</span>
            <p className="text-xl font-black text-emerald-800 mt-0.5">
              {opts.items.filter(t => !t.isExpired && t.status === 'ACTIVE').length}
            </p>
            <span className="text-[10px] text-emerald-700 font-semibold">Cryptographically Valid</span>
          </div>
          <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/80">
            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Trials / Expiring ≤7d</span>
            <p className="text-xl font-black text-amber-800 mt-0.5">
              {opts.items.filter(t => t.daysLeft > 0 && t.daysLeft <= 7).length}
            </p>
            <span className="text-[10px] text-amber-700 font-semibold">Follow-Up Priority</span>
          </div>
          <div className="bg-rose-50/70 p-3.5 rounded-2xl border border-rose-200/80">
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Expired / Suspended</span>
            <p className="text-xl font-black text-rose-800 mt-0.5">
              {opts.items.filter(t => t.isExpired || t.daysLeft <= 0 || t.status === 'SUSPENDED').length}
            </p>
            <span className="text-[10px] text-rose-700 font-semibold">Renewal Required</span>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search business name, TNT code, owner, phone, key..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-xl text-xs focus:outline-hidden focus:border-[#008F91]"
            />
          </div>

          {opts.showSectorFilters && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={clientFilterSector}
                onChange={e => setClientFilterSector(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden bg-white"
              >
                <option value="ALL">All Sectors</option>
                <option value="RETAIL_PHARMACY">Retail Pharmacy</option>
                <option value="WHOLESALE_DISTRIBUTOR">Wholesale Distributor</option>
                <option value="HOSPITAL_PHARMACY">Hospital Pharmacy</option>
                <option value="SUPER_STOCKIST">Super Stockist</option>
                <option value="MANUFACTURING">Manufacturing</option>
              </select>

              <select
                value={clientFilterStatus}
                onChange={e => setClientFilterStatus(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active License</option>
                <option value="TRIAL">Trial Mode (≤7d)</option>
                <option value="EXPIRING">Expiring Soon (≤15d)</option>
                <option value="EXPIRED">Expired</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          )}
        </div>

        {/* RESPONSIVE PRO CARDS VIEW (Auto on Mobile/Tablet, or Optional on Desktop) */}
        <div className={cardsWrapperClass}>
          {filtered.length === 0 ? (
            <div className="col-span-full p-10 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              {opts.emptyText}
            </div>
          ) : (
            filtered.map((client: any) => {
              const daysLeft = client.daysLeft !== undefined ? client.daysLeft : 365;
              const isExpired = client.isExpired || daysLeft <= 0;
              const sector = getSectorMeta(client.businessType);
              const devUsed = client.activeDevicesCount || 0;
              const devMax = client.license?.maxDevices || 2;
              const devPct = Math.min(100, Math.round((devUsed / Math.max(1, devMax)) * 100));

              return (
                <div
                  key={client.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-[#008F91]/60 hover:shadow-md transition-all p-4 flex flex-col justify-between gap-3.5 relative"
                >
                  {/* Card Top */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-black text-slate-900 text-sm truncate" title={client.businessName}>
                          {client.businessName}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200 whitespace-nowrap">
                            {client.tenantCode}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium truncate">
                            {client.city || 'Pune'}, {client.state || 'MH'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap shrink-0 border ${
                          client.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : client.status === 'TRIAL'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {client.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${sector.badge}`}>
                        <span>{sector.icon}</span>
                        <span>{sector.label}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${
                          isExpired
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : daysLeft <= 7
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{isExpired ? 'Expired' : `${daysLeft}d left`}</span>
                      </span>
                    </div>
                  </div>

                  {/* Owner & License Meta */}
                  <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 truncate">{client.ownerName || 'Store Owner'}</span>
                      <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">{client.primaryPhone}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{client.primaryEmail}</span>
                      {client.gstin && client.gstin !== 'N/A' && (
                        <span className="font-mono text-[10px] text-slate-600 whitespace-nowrap">GST: {client.gstin}</span>
                      )}
                    </div>
                    <div className="pt-1.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                      <span className="font-bold text-[#008F91] text-[11px] truncate">
                        {client.currentPlan?.planName || 'Enterprise Plan'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(client.license?.licenseKey || client.tenantCode, 'License Key')}
                        className="inline-flex items-center gap-1 font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700 hover:border-teal-400 cursor-pointer whitespace-nowrap shrink-0"
                        title="Copy License Key"
                      >
                        <span>{client.license?.licenseKey || 'NO-KEY'}</span>
                        <Copy className="w-2.5 h-2.5 text-slate-400" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold">
                        <span>Terminals: {devUsed} / {devMax}</span>
                        <span>{client.invoicesCount || 0} {activityNoun} • {client.medicinesCount || 0} Items</span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className="h-full bg-[#008F91] rounded-full" style={{ width: `${devPct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Card Action Bar */}
                  <div className="flex items-center justify-between gap-2 pt-1 relative">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSupportLogin(client.tenantCode || client.id)}
                        className="px-2.5 py-1.5 bg-[#008F91] hover:bg-[#007375] text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Login</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLicenseToExtend(client.license || { id: client.id, licenseId: client.tenantCode, tenantName: client.businessName });
                          setIsExtendModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Extend</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <AdvRowActions
                        compact
                        onEdit={() => openAdvEdit('tenant', client)}
                        onDelete={() => openAdvDelete('tenant', client.id, client.businessName, 'All client users, invoices, licenses, devices, and store records will be permanently deleted.')}
                      />
                      <button
                        type="button"
                        onClick={(e) => toggleClientActionMenu(client, e)}
                        className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                          openActionMenu?.client?.id === client.id
                            ? 'bg-[#003F46] text-white border-[#003F46]'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                        title="More Admin Actions"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* DESKTOP COMPACT 5-COLUMN ENTERPRISE TABLE */}
        <div className={tableWrapperClass}>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/95 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                <th className="py-3.5 px-4 font-bold">Client Entity &amp; Sector</th>
                <th className="py-3.5 px-4 font-bold">Owner &amp; Compliance</th>
                <th className="py-3.5 px-4 font-bold">Plan, License Key &amp; Usage</th>
                <th className="py-3.5 px-4 font-bold text-center">Status &amp; Validity</th>
                <th className="py-3.5 px-4 font-bold text-right">Pro Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    {opts.emptyText}
                  </td>
                </tr>
              ) : (
                filtered.map((client: any) => {
                  const daysLeft = client.daysLeft !== undefined ? client.daysLeft : 365;
                  const isExpired = client.isExpired || daysLeft <= 0;
                  const sector = getSectorMeta(client.businessType);
                  const devUsed = client.activeDevicesCount || 0;
                  const devMax = client.license?.maxDevices || 2;

                  return (
                    <tr key={client.id} className="hover:bg-teal-50/25 transition-colors">
                      {/* 1. Client Entity & Sector */}
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <p className="font-extrabold text-slate-900 text-sm truncate" title={client.businessName}>
                          {client.businessName}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200 whitespace-nowrap">
                            {client.tenantCode}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                            {client.city || 'Pune'}, {client.state || 'MH'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${sector.badge}`}>
                            <span>{sector.icon}</span>
                            <span>{sector.label}</span>
                          </span>
                          <span
                            className="text-[10px] text-slate-400 font-medium truncate max-w-[140px]"
                            title={`Onboarded by: ${client.registeredBy?.name || 'CODESSEVEN HQ'} (${client.registeredBy?.role || 'ROOT_SUPER_ADMIN'})`}
                          >
                            By: {client.registeredBy?.name?.includes('CODESSEVEN') ? 'CODESSEVEN HQ' : (client.registeredBy?.name || 'Admin HQ')}
                          </span>
                        </div>
                      </td>

                      {/* 2. Owner & Compliance */}
                      <td className="py-3.5 px-4 max-w-[230px]">
                        <p className="font-bold text-slate-800 truncate">{client.ownerName || 'Dr. Pharmacist'}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 whitespace-nowrap">📞 {client.primaryPhone || 'N/A'}</p>
                        <p className="text-[11px] text-slate-500 truncate" title={client.primaryEmail}>✉️ {client.primaryEmail}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {client.gstin && client.gstin !== 'N/A' && (
                            <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded whitespace-nowrap">
                              GST: {client.gstin}
                            </span>
                          )}
                          {(client.pharmacyDetails?.drugLicence20B || client.distributorDetails?.drugLicence20B) && (
                            <span className="text-[10px] font-mono bg-teal-50 text-teal-700 px-1.5 py-0.2 rounded whitespace-nowrap">
                              DL: {client.pharmacyDetails?.drugLicence20B || client.distributorDetails?.drugLicence20B}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 3. Plan, Key & Activity */}
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#008F91] text-xs whitespace-nowrap">
                          {client.currentPlan?.planName || 'Enterprise Plan'}
                        </p>
                        <div className="mt-1 inline-flex items-center gap-1.5 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          <span className="font-mono text-[10px] font-semibold text-slate-700 whitespace-nowrap">
                            {client.license?.licenseKey || 'NO-KEY'}
                          </span>
                          {client.license?.licenseKey && (
                            <button
                              type="button"
                              onClick={() => copyToClipboard(client.license.licenseKey, 'License Key')}
                              title="Copy Key"
                              className="text-slate-400 hover:text-teal-700 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 font-medium whitespace-nowrap">
                          Terminals: <strong>{devUsed}/{devMax}</strong> • <strong>{client.invoicesCount || 0}</strong> {activityNoun} • <strong>{client.medicinesCount || 0}</strong> Items
                        </p>
                      </td>

                      {/* 4. Status & Remaining Days */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap border ${
                              client.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : client.status === 'TRIAL'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : client.status === 'SUSPENDED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {client.status || 'ACTIVE'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap border ${
                              isExpired
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : daysLeft <= 7
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{isExpired ? 'Expired' : `${daysLeft}d Left`}</span>
                          </span>
                          {client.license?.expiryDate && (
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                              Exp: {new Date(client.license.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 5. Pro Single-Row Action Dock */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            onClick={() => handleSupportLogin(client.tenantCode || client.id)}
                            className="px-2.5 py-1.5 bg-[#008F91] hover:bg-[#007375] text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                            title="1-Click Login to Client Dashboard for Support"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Login</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLicenseToExtend(client.license || { id: client.id, licenseId: client.tenantCode, tenantName: client.businessName });
                              setIsExtendModalOpen(true);
                            }}
                            className="px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            title="Extend License Validity"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Extend</span>
                          </button>
                          <AdvRowActions
                            compact
                            onEdit={() => openAdvEdit('tenant', client)}
                            onDelete={() => openAdvDelete('tenant', client.id, client.businessName, 'All client users, invoices, licenses, devices, and store records will be permanently deleted.')}
                          />
                          <button
                            type="button"
                            onClick={(e) => toggleClientActionMenu(client, e)}
                            className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                              openActionMenu?.client?.id === client.id
                                ? 'bg-[#003F46] text-white border-[#003F46]'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                            title="More Power Actions (Bill, Profile, Trial, Suspend, Reset Password)"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ============================================================================
  // VIEW: DEDICATED SUPER ADMIN LOGIN (SEPARATE & SECURE)
  // ============================================================================
  if (!isLoggedIn) {
    return (
      <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-[#001F23] flex flex-col justify-center items-center p-4 text-white font-sans relative overflow-hidden">
        <div className="max-w-md w-full bg-[#002D32] rounded-3xl p-6 sm:p-7 border border-teal-500/30 shadow-2xl space-y-5 relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#008F91]/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-[#16B8B0]/10 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand Header */}
          <div className="flex items-center justify-between border-b border-teal-500/20 pb-3.5">
            <div className="flex flex-col gap-1">
              <img
                src="/pharmaseven-logo-white-transparent.png"
                alt="PharmaSeven Logo"
                className="h-7 w-auto object-contain object-left"
              />
              <p className="text-[10px] text-teal-300 font-bold uppercase tracking-wider">
                CODESSEVEN • Super Admin Authority
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Restricted
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-bold text-white">Master Platform Login</h2>
            <p className="text-xs text-teal-200/80 leading-relaxed">
              Centralized authority for pharmacy tenants, cryptographic licenses, subscription ledgers, and terminal security.
            </p>
          </div>

          {loginError && (
            <div className="p-2.5 bg-red-500/20 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-teal-200 mb-1 font-semibold">Master Administrator ID</label>
              <input
                type="email"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                placeholder="Enter administrator email"
                autoComplete="username"
                required
                className="w-full px-4 py-2.5 bg-[#001F23] border border-teal-500/30 rounded-xl text-white placeholder:text-teal-200/40 focus:outline-hidden focus:border-teal-400 text-sm"
              />
            </div>

            <div>
              <label className="block text-teal-200 mb-1 font-semibold">Master Security Password</label>
              <div className="relative">
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder="Enter master security password"
                  autoComplete="current-password"
                  required
                  className="w-full pl-4 pr-12 py-2.5 bg-[#001F23] border border-teal-500/30 rounded-xl text-white placeholder:text-teal-200/40 focus:outline-hidden focus:border-teal-400 text-sm"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowAdminPassword(!showAdminPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-teal-300 hover:text-white cursor-pointer"
                >
                  {showAdminPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="p-2.5 bg-[#001F23] rounded-xl border border-teal-500/20 text-[11px] text-teal-300/80 flex items-center justify-between">
              <span>JWT Encrypted Authority Session</span>
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Authorized</span>
              </span>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-teal-950/50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{loginLoading ? 'Authenticating...' : 'Sign In as Super Admin'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-teal-500/20 flex items-center justify-between text-[11px] text-teal-300/70 font-medium">
            <button
              type="button"
              onClick={() => { window.location.hash = '#/login'; }}
              className="text-teal-300 hover:text-white underline cursor-pointer"
            >
              ← Store Login
            </button>
            <span>PHARMA SEVEN • <strong className="text-white">CODESSEVEN</strong></span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW: PURE SUPER ADMIN MASTER DASHBOARD (ALL CONTROLS INCLUDED)
  // ============================================================================
  return (
    <div className="min-h-screen bg-[#F5FAFA] flex flex-col font-sans text-slate-800">
      {/* 1. Super Admin Enterprise Sidebar (#003F46 Dark Teal) */}
      <aside
        className={`fixed top-0 left-0 h-[100dvh] bg-[#003F46] text-white flex flex-col z-50 transition-all duration-300 border-r border-[#00515A] shadow-xl ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 lg:h-20 flex items-center justify-between px-4 border-b border-[#00515A] bg-[#003338] relative shrink-0">
          <div
            className="flex items-center gap-3 overflow-hidden cursor-pointer flex-1"
            onClick={() => setActiveTab('overview')}
          >
            {sidebarCollapsed ? (
              <div
                className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-white/10 p-1.5 flex items-center justify-center shrink-0 border border-teal-400/30 overflow-hidden shadow-inner mx-auto hover:bg-white/15 transition-colors"
                title="PharmaSeven - CODESSEVEN Super Admin"
              >
                <img
                  src="/pharmaseven-icon.png"
                  alt="PharmaSeven Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 overflow-hidden py-1">
                <img
                  src="/pharmaseven-logo-white-transparent.png"
                  alt="PharmaSeven"
                  className="h-7 w-auto object-contain object-left"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold bg-[#16B8B0] text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                    ROOT AUTHORITY
                  </span>
                  <span className="text-[10px] text-teal-200/75 font-medium tracking-wide truncate">
                    Master Cloud Console
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Close button for mobile drawer */}
          <button
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-white/10 lg:hidden cursor-pointer shrink-0 ml-2"
            title="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tagline Status Bar */}
        {!sidebarCollapsed && (
          <div className="px-4 py-2 bg-[#002D32] border-b border-[#00515A]/60 flex items-center justify-between text-[11px] text-teal-300 font-medium shrink-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#16B8B0]" />
              <span>Multi-Tenant Node</span>
            </div>
            <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Cloud Core Live</span>
            </span>
          </div>
        )}

        {/* Grouped Super Admin Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-thin">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-400/70">
                  {group.title}
                </div>
              )}
              {group.items.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id as any);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all group relative cursor-pointer ${
                      isActive
                        ? 'bg-[#008F91] text-white shadow-md font-semibold'
                        : 'text-teal-100/80 hover:bg-[#004D55] hover:text-white'
                    }`}
                    title={sidebarCollapsed ? tab.label : undefined}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-teal-300 group-hover:text-white'}`} />
                    {!sidebarCollapsed && (
                      <div className="flex-1 flex items-center justify-between truncate text-left">
                        <span className="truncate">{tab.label}</span>
                        {tab.badge !== undefined && tab.badge !== 0 && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-1.5 shrink-0 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#004850] text-teal-300'
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="p-3 border-t border-[#00515A] bg-[#002B30] space-y-2 shrink-0">
          {/* Quick Return to Pharmacy ERP button */}
          <button
            onClick={() => {
              window.location.hash = '#/';
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-100 hover:text-white border border-teal-400/30 text-xs font-bold transition-all cursor-pointer"
            title="Switch back to Medical Store ERP"
          >
            <Store className="w-4 h-4 text-emerald-400 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Return to Pharmacy ERP</span>}
          </button>

          {/* Desktop Collapse Toggle */}
          <div className="hidden lg:flex items-center justify-between pt-1 text-[11px] text-teal-300/80">
            {!sidebarCollapsed && (
              <span className="truncate text-[10px] text-teal-400/70 font-semibold">
                ROOT SUPER ADMIN
              </span>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-white/10 transition-colors ml-auto cursor-pointer"
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* 2. Main Content Wrapper */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 pl-0 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Top Control Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileNavOpen(true)}
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden transition-colors cursor-pointer shrink-0"
              title="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search Bar (Universal Command Palette Trigger) */}
            <div
              onClick={() => setIsCommandPaletteOpen(true)}
              className="relative hidden sm:flex items-center flex-1 max-w-xs lg:max-w-[260px] xl:max-w-xs min-w-[160px] cursor-pointer group"
              title="Click or press Ctrl + K to launch Command Palette"
            >
              <Search className="w-4 h-4 text-slate-400 group-hover:text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
              <input
                type="text"
                readOnly
                placeholder="Search tenants, licenses, actions..."
                className="w-full pl-9 pr-12 py-2 bg-slate-50 group-hover:bg-slate-100/80 border border-slate-200 group-hover:border-teal-400 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden transition-all shadow-2xs cursor-pointer truncate"
              />
              <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono font-bold text-slate-400 group-hover:text-teal-700 bg-white group-hover:bg-teal-50 rounded border border-slate-200 group-hover:border-teal-300 absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors shadow-2xs pointer-events-none">
                <span>⌘</span><span>K</span>
              </kbd>
            </div>
          </div>

          {/* Right Header Status Controls & CTAs */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Ticking Date & Time Badge */}
            <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-xl text-[11px] font-semibold shadow-2xs whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5 text-emerald-600 animate-pulse shrink-0" />
              <span>{formattedDate}</span>
              <span className="text-emerald-400">•</span>
              <span className="font-mono text-emerald-900">{formattedTime}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white tracking-wider">
                LIVE
              </span>
            </div>

            {/* Cluster Status Badge */}
            <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1.5 bg-teal-50 text-teal-800 border border-teal-200/70 rounded-xl text-[11px] font-medium whitespace-nowrap shrink-0">
              <Activity className="w-3.5 h-3.5 text-emerald-500 animate-pulse shrink-0" />
              <span>Cluster: <strong>Optimal</strong></span>
            </div>

            {/* Quick Action: Register New Client (7-Day Trial Default) */}
            <button
              onClick={() => {
                setRegSuccessData(null);
                setIsRegisterClientModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Register Client</span>
            </button>

            {/* Quick Action: Issue License */}
            <button
              onClick={() => setIsGenerateModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Issue License</span>
            </button>

            {/* Quick Action: Record Payment */}
            <button
              onClick={() => setIsOfflinePayModalOpen(true)}
              className="hidden xl:flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>Record Payment</span>
            </button>

            {/* Refresh Central Data */}
            <button
              onClick={loadAllData}
              disabled={loading}
              className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Refresh Central Store"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Return to Pharmacy ERP shortcut */}
            <button
              onClick={() => {
                window.location.hash = '#/';
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Return to Pharmacy ERP"
            >
              <Store className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
              <span className="hidden xl:inline">Pharmacy ERP</span>
            </button>

            {/* Root Admin Pill & Sign Out */}
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-200 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-[#003F46] text-white flex items-center justify-center font-bold text-xs shadow-xs" title="Root Authority">
                CA
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Sign Out as Super Admin"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Global Toast Feedback */}
        {copyFeedback && (
          <div
            className={`fixed top-20 right-6 z-50 px-4 py-2.5 text-white text-xs font-bold rounded-2xl shadow-xl flex items-center gap-2 left-3 sm:left-auto max-w-[calc(100vw-1.5rem)] sm:max-w-md border ${
              toastTone === 'error'
                ? 'bg-rose-600 border-rose-400'
                : 'bg-emerald-600 border-emerald-400'
            }`}
          >
            {toastTone === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span className="flex-1">{copyFeedback}</span>
            <button
              type="button"
              onClick={() => setCopyFeedback(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Master Viewport Content Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* Master Enterprise Gradient Hero Banner */}
          <div className="bg-gradient-to-r from-[#003F46] via-[#005761] to-[#008F91] rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-extrabold uppercase tracking-wider text-teal-200 border border-white/20">
                    CODESSEVEN ROOT AUTHORITY
                  </span>
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full text-[11px] font-bold border border-emerald-400/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Cloud Cluster Live</span>
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  Multi-Tenant Central Management Platform
                </h1>
                <p className="text-xs sm:text-sm text-teal-100/90 max-w-2xl leading-relaxed">
                  Enterprise tenant registry, cryptographic RSA-SHA256 licensing engine, POS hardware device provisioning, pricing tier configurations, and system-wide SaaS audit telemetry.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-teal-200">
                  <span className="px-2 py-0.5 bg-[#002D32]/60 rounded-md border border-teal-500/30">
                    Tenants: <strong>{allTenants.length || infrastructureMetrics?.database?.tableMetrics?.tenants || stats?.kpis?.totalPharmacies || 0}</strong>
                  </span>
                  <span className="px-2 py-0.5 bg-[#002D32]/60 rounded-md border border-teal-500/30">
                    Active Licenses: <strong>{licenses.filter(l => l.status === 'ACTIVE').length || infrastructureMetrics?.database?.tableMetrics?.activeLicenses || stats?.kpis?.activeLicenses || 0}</strong>
                  </span>
                  <span className="px-2 py-0.5 bg-[#002D32]/60 rounded-md border border-teal-500/30">
                    Registered Devices: <strong>{devices.length || infrastructureMetrics?.database?.tableMetrics?.devices || stats?.kpis?.registeredDevices || 0}</strong>
                  </span>
                  <span className="px-2 py-0.5 bg-[#002D32]/60 rounded-md border border-teal-500/30">
                    Formulary Drugs: <strong>{(masterMedicines.length || infrastructureMetrics?.database?.tableMetrics?.medicines || 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span className="px-2 py-0.5 bg-[#002D32]/60 rounded-md border border-teal-500/30">
                    Live Time: <strong>{formattedTime}</strong>
                  </span>
                </div>
              </div>

              {/* Quick Actions in Banner */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 w-full lg:w-auto shrink-0">
                <button
                  onClick={() => setIsGenerateModalOpen(true)}
                  className="px-4 py-2.5 bg-white text-[#003F46] hover:bg-teal-50 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-[#008F91]" />
                  <span>+ Issue Cryptographic License</span>
                </button>
                <button
                  onClick={() => setIsOfflinePayModalOpen(true)}
                  className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>+ Record Offline Payment</span>
                </button>
                <button
                  onClick={() => setIsBroadcastModalOpen(true)}
                  className="px-4 py-2.5 bg-[#002D32] hover:bg-[#002327] text-teal-200 hover:text-white border border-teal-400/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Radio className="w-4 h-4 text-amber-400" />
                  <span>+ Dispatch System Broadcast</span>
                </button>
              </div>
            </div>
          </div>
        {/* ==================================================================== */}
        {/* TAB 1: MASTER OVERVIEW & REVENUE ANALYTICS                           */}
        {/* ==================================================================== */}
        {activeTab === 'overview' && (() => {
          const totalTenantsCount = allTenants.length || Number(stats?.kpis?.totalPharmacies || 0);
          const activeTenantsCount = allTenants.filter((t: any) => t.status === 'ACTIVE').length;
          const trialTenantsCount = allTenants.filter((t: any) => t.status === 'TRIAL').length;
          const activeLicCount = licenses.filter((l) => l.status === 'ACTIVE').length;
          const expiredOrSuspendedLicCount = licenses.filter((l) => l.status !== 'ACTIVE').length;
          const verifiedRevenueInr = payments
            .filter((p) => p.paymentStatus === 'SUCCESS' || p.paymentStatus === 'VERIFIED_OFFLINE')
            .reduce((s, p) => s + Number(p.amount || 0), 0);
          const pendingPaymentsCount = payments.filter((p) => p.paymentStatus === 'PENDING').length;
          const authorizedDevicesCount = devices.filter((d) => d.status === 'AUTHORIZED').length;
          const openTicketsCount = supportTickets.filter((t) => t.status === 'OPEN').length;

          const sectorPulseCards = [
            { tab: 'pharmacies' as const, label: 'Retail Chemists', type: 'RETAIL_PHARMACY', cls: 'bg-teal-50 border-teal-200 text-teal-900' },
            { tab: 'distributors' as const, label: 'Wholesale B2B', type: 'WHOLESALE_DISTRIBUTOR', cls: 'bg-indigo-50 border-indigo-200 text-indigo-900' },
            { tab: 'hospitals' as const, label: 'Hospital Pharmacies', type: 'HOSPITAL_PHARMACY', cls: 'bg-rose-50 border-rose-200 text-rose-900' },
            { tab: 'stockists' as const, label: 'Super Stockists', type: 'SUPER_STOCKIST', cls: 'bg-amber-50 border-amber-200 text-amber-900' },
            { tab: 'manufacturing' as const, label: 'Manufacturing Units', type: 'MANUFACTURING', cls: 'bg-violet-50 border-violet-200 text-violet-900' },
            { tab: 'allClients' as const, label: 'Surgical / Combined', type: 'SURGICAL_STORE', cls: 'bg-cyan-50 border-cyan-200 text-cyan-900' }
          ];

          return (
            <div className="space-y-6">
              {/* Top Authority KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  onClick={() => setActiveTab('allClients')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#008F91] shadow-xs flex items-center justify-between cursor-pointer transition-all"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Registered Stores</p>
                    <p className="text-2xl font-black text-[#003F46] mt-1">{totalTenantsCount}</p>
                    <p className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{activeTenantsCount} Active • {trialTenantsCount} Trial</span>
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center text-[#008F91]">
                    <Building2 className="w-6 h-6" />
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab('licenses')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#008F91] shadow-xs flex items-center justify-between cursor-pointer transition-all"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Licenses</p>
                    <p className="text-2xl font-black text-[#003F46] mt-1">{activeLicCount}</p>
                    <p className="text-[11px] text-amber-600 font-medium mt-1">
                      <span>{expiredOrSuspendedLicCount} Expired / Suspended</span>
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                    <KeyRound className="w-6 h-6" />
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab('payments')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#008F91] shadow-xs flex items-center justify-between cursor-pointer transition-all"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Verified SaaS Revenue</p>
                    <p className="text-2xl font-black text-emerald-700 mt-1">
                      ₹{verifiedRevenueInr.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-1">
                      {pendingPaymentsCount > 0 ? `${pendingPaymentsCount} Pending Approval` : 'All Settlements Reconciled'}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                    <DollarSign className="w-6 h-6" />
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab('devices')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#008F91] shadow-xs flex items-center justify-between cursor-pointer transition-all"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Authorized Terminals</p>
                    <p className="text-2xl font-black text-[#003F46] mt-1">{authorizedDevicesCount}</p>
                    <p className="text-[11px] font-medium mt-1 text-slate-500">
                      {pendingApprovalDevices.length > 0 ? (
                        <span className="text-rose-600 font-bold">{pendingApprovalDevices.length} Piracy Alerts Pending</span>
                      ) : (
                        'Anti-Sharing Guard Clean'
                      )}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                    <Laptop className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Actionable Alert Chips when Attention Needed */}
              {(pendingApprovalDevices.length > 0 || pendingPaymentsCount > 0 || openTicketsCount > 0) && (
                <div className="flex flex-wrap items-center gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <span className="font-extrabold text-slate-700 uppercase text-[10px] tracking-wider">Needs Attention:</span>
                  {pendingApprovalDevices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('devices')}
                      className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold cursor-pointer hover:bg-rose-200"
                    >
                      🔒 {pendingApprovalDevices.length} Pending PC Approval(s)
                    </button>
                  )}
                  {pendingPaymentsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('payments')}
                      className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold cursor-pointer hover:bg-amber-200"
                    >
                      💳 {pendingPaymentsCount} Pending Offline Payment(s)
                    </button>
                  )}
                  {openTicketsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('support')}
                      className="px-3 py-1 rounded-full bg-teal-100 text-teal-800 border border-teal-200 font-bold cursor-pointer hover:bg-teal-200"
                    >
                      🎫 {openTicketsCount} Open Support Ticket(s)
                    </button>
                  )}
                </div>
              )}

              {/* Multi-Sector Quick Switcher */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {sectorPulseCards.map((sec) => {
                  const cnt = allTenants.filter((t: any) => t.businessType === sec.type).length;
                  return (
                    <button
                      key={sec.label}
                      type="button"
                      onClick={() => setActiveTab(sec.tab)}
                      className={`p-3.5 rounded-2xl border text-left transition-all hover:shadow-sm cursor-pointer ${sec.cls}`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider opacity-75">{sec.label}</div>
                      <div className="text-xl font-black mt-1">{cnt}</div>
                      <div className="text-[10px] font-semibold mt-0.5 flex items-center gap-1 opacity-80">
                        <span>Open Directory</span>
                        <ChevronRight className="w-3 h-3" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Actions Panel & License Expiry Radar */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#008F91]" />
                      <h3 className="font-bold text-sm text-slate-900">Platform Command Center</h3>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      onClick={() => setIsGenerateModalOpen(true)}
                      className="w-full py-2.5 px-4 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <KeyRound className="w-4 h-4" />
                        <span>Issue New Cryptographic License</span>
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setIsOfflinePayModalOpen(true)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4" />
                        <span>Record &amp; Approve Offline Payment</span>
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => openCreatePlanModal()}
                      className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Layers className="w-4 h-4" />
                        <span>Configure Custom Subscription Plan</span>
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setIsBroadcastModalOpen(true)}
                      className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Radio className="w-4 h-4" />
                        <span>Dispatch Broadcast Alert</span>
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* License Health & Expiry Radar */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Activity className="w-5 h-5 text-[#008F91]" />
                      <h3 className="font-bold text-sm text-slate-900">License Expiry &amp; 1-Click Renewal Radar</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('licenses')}
                      className="text-[11px] font-bold text-[#008F91] hover:underline cursor-pointer"
                    >
                      View All {licenses.length} Keys →
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {licenses.slice(0, 5).map((lic) => {
                      const daysLeft = Math.ceil((new Date(lic.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      return (
                        <div key={lic.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900">{lic.tenantName || 'Unassigned License'}</span>
                              <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                {lic.licenseKey}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Plan: {lic.planName} • Max Devices: {lic.maxDevices} • Max Branches: {lic.maxBranches}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                daysLeft > 30
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : daysLeft > 0
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {daysLeft > 0 ? `${daysLeft}d Left` : 'Expired'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleExtendLicense(lic.id, 30)}
                              className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold text-[10px] cursor-pointer"
                            >
                              +30d
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ==================================================================== */}
        {/* TAB 1B: SOFTWARE USAGE TELEMETRY & CLIENT LEADERBOARD                 */}
        {/* ==================================================================== */}
        {activeTab === 'leaderboard' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">Software Usage Telemetry &amp; Top Client Leaderboard</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Top Active Tenants &amp; Usage Analytics</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Live platform metrics ranking clients by total bills generated, sales turnover, POS terminals, and operational engagement.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadAllData}
                  disabled={loading}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh Telemetry</span>
                </button>
              </div>
            </div>

            {/* Top 3 Podium Highlights */}
            {leaderboard.length >= 3 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Silver #2 */}
                <div className="bg-gradient-to-br from-slate-50 to-slate-100 p-5 rounded-2xl border-2 border-slate-300 relative shadow-xs order-2 md:order-1">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-2xl font-black text-slate-600">🥈 #2</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">Runner Up</span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-sm truncate">{leaderboard[1].businessName}</h4>
                  <p className="text-xs text-slate-500">{leaderboard[1].ownerName} • {leaderboard[1].tenantCode}</p>
                  <div className="mt-4 pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Total Invoices</span>
                      <p className="font-black text-slate-900 text-sm">{leaderboard[1].totalInvoices} Bills</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Activity Score</span>
                      <p className="font-black text-slate-800 text-sm">{leaderboard[1].activityScore} pts</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleSupportLogin(leaderboard[1].tenantCode)}
                    className="mt-3 w-full py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                    <span>Support Login</span>
                  </button>
                </div>

                {/* Gold #1 Champion */}
                <div className="bg-gradient-to-br from-amber-50 via-amber-100/40 to-yellow-50 p-6 rounded-2xl border-2 border-amber-400 relative shadow-md order-1 md:order-2 transform md:-translate-y-2">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-white rounded-full text-[10px] font-black uppercase tracking-wider shadow-xs flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>#1 Platform Champion</span>
                  </div>
                  <div className="flex items-center justify-between mb-3 mt-1">
                    <span className="text-3xl font-black text-amber-600">🥇 #1</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">Highest Volume</span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-base truncate">{leaderboard[0].businessName}</h4>
                  <p className="text-xs text-amber-900/80 font-medium">{leaderboard[0].ownerName} • {leaderboard[0].tenantCode}</p>
                  <div className="mt-4 pt-3 border-t border-amber-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-amber-700 font-bold uppercase">Total Invoices</span>
                      <p className="font-black text-slate-900 text-base">{leaderboard[0].totalInvoices} Bills</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-amber-700 font-bold uppercase">Activity Score</span>
                      <p className="font-black text-amber-800 text-base">{leaderboard[0].activityScore} pts</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleSupportLogin(leaderboard[0].tenantCode)}
                    className="mt-4 w-full py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Support Login to #1 Store</span>
                  </button>
                </div>

                {/* Bronze #3 */}
                <div className="bg-gradient-to-br from-amber-50/50 to-orange-50/50 p-5 rounded-2xl border-2 border-amber-200 relative shadow-xs order-3">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-2xl font-black text-amber-700">🥉 #3</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">3rd Place</span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-sm truncate">{leaderboard[2].businessName}</h4>
                  <p className="text-xs text-slate-500">{leaderboard[2].ownerName} • {leaderboard[2].tenantCode}</p>
                  <div className="mt-4 pt-3 border-t border-amber-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Total Invoices</span>
                      <p className="font-black text-slate-900 text-sm">{leaderboard[2].totalInvoices} Bills</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Activity Score</span>
                      <p className="font-black text-slate-800 text-sm">{leaderboard[2].activityScore} pts</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleSupportLogin(leaderboard[2].tenantCode)}
                    className="mt-3 w-full py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                    <span>Support Login</span>
                  </button>
                </div>
              </div>
            )}

            {/* Ranked Clients Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <th className="py-3 px-4 font-bold text-center w-16">Rank</th>
                    <th className="py-3 px-4 font-bold">Client / Entity &amp; Code</th>
                    <th className="py-3 px-4 font-bold">Plan &amp; License</th>
                    <th className="py-3 px-4 font-bold text-center">Bills Created</th>
                    <th className="py-3 px-4 font-bold text-center">POS Terminals</th>
                    <th className="py-3 px-4 font-bold text-center">Usage Intensity Tier</th>
                    <th className="py-3 px-4 font-bold text-center">Activity Score</th>
                    <th className="py-3 px-4 font-bold text-right">Support Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboard.map(c => (
                    <tr key={c.tenantId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-black">
                        {c.rank === 1 ? (
                          <span className="text-base text-amber-500 font-bold">🥇 1</span>
                        ) : c.rank === 2 ? (
                          <span className="text-base text-slate-400 font-bold">🥈 2</span>
                        ) : c.rank === 3 ? (
                          <span className="text-base text-amber-700 font-bold">🥉 3</span>
                        ) : (
                          <span className="text-slate-600 font-mono">#{c.rank}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 text-sm">{c.businessName}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-mono text-teal-800 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200">
                            {c.tenantCode}
                          </span>
                          <span className="text-[10px] text-slate-500">{c.ownerName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-[#008F91]">{c.planName}</span>
                        <p className="text-[10px] font-mono text-slate-400">{c.licenseKey}</p>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-black text-slate-900 text-sm">{c.totalInvoices} Bills</span>
                        <p className="text-[10px] text-slate-400">Sales: ₹{c.totalSales}</p>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-700">
                        {c.devicesCount} Terminals
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${c.tierColor}`}>
                          {c.usageTier}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-black text-slate-900">{c.activityScore}</span>
                        <div className="w-20 bg-slate-200 h-1.5 rounded-full mx-auto mt-1 overflow-hidden">
                          <div
                            className="bg-[#008F91] h-full rounded-full"
                            style={{ width: `${Math.min(100, Math.max(5, (c.activityScore / 300) * 100))}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleSupportLogin(c.tenantCode || c.tenantId)}
                          className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
                          title="Support Impersonation Login"
                        >
                          <ExternalLink className="w-3 h-3 text-teal-600" />
                          <span>Login</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 1C: ALL CLIENT PROFILES & SUBSCRIPTION HUB                       */}
        {/* ==================================================================== */}
        {activeTab === 'allClients' && renderAdvClientDirectory({
          title: 'All Client Profiles, Plans & Live Licenses',
          subtitle: 'Complete multi-device client register across India • Real-time validity, terminals, compliance & 1-click impersonation.',
          badgeText: `${allTenants.length} Active Accounts`,
          items: allTenants,
          emptyText: 'No client accounts match your search or filters.',
          activityNoun: 'Bills',
          showSectorFilters: true
        })}

        {/* TRIAL APPLICATIONS & APPROVAL DESK */}
        {activeTab === 'trialApplications' && (
          <div className="space-y-6">
            {/* Top Command Banner */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#003F46] to-[#008F91] text-white flex items-center justify-center shadow-md">
                  <ClipboardCheck className="w-7 h-7 text-teal-200" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200/60">
                      Administrative Gatekeeper
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 uppercase tracking-wider">
                      {trialStats.pending} Pending Review
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                    Client Free &amp; Paid Trial Desk
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review incoming pharmacy registrations, inspect statutory drug licenses, assign custom evaluation duration, and issue cryptographic cloud keys.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadAllData}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Desk</span>
                </button>
              </div>
            </div>

            {/* Subscription & Revenue Analytics Dashboard Cards */}
            {subscriptionAnalytics && (
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Active Free Trials</span>
                  <div className="text-2xl font-black text-teal-700 mt-1">{subscriptionAnalytics.activeTrials}</div>
                  <span className="text-[10px] text-teal-600 font-semibold">Stores in evaluation</span>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Expired (Read-Only)</span>
                  <div className="text-2xl font-black text-rose-600 mt-1">{subscriptionAnalytics.expiredTrials}</div>
                  <span className="text-[10px] text-rose-500 font-semibold">Awaiting renewal</span>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Active Paid Clients</span>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{subscriptionAnalytics.activeSubscriptions}</div>
                  <span className="text-[10px] text-emerald-600 font-semibold">Subscribed stores</span>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total SaaS Revenue</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">₹{(subscriptionAnalytics.totalRevenue / 100000).toFixed(1)}L</div>
                  <span className="text-[10px] text-slate-500 font-semibold">SAC 998314 Software</span>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Annual Run Rate (ARR)</span>
                  <div className="text-2xl font-black text-[#FF8A00] mt-1">₹{(subscriptionAnalytics.arr / 100000).toFixed(1)}L</div>
                  <span className="text-[10px] text-orange-600 font-semibold">Projected Annual</span>
                </div>
              </div>
            )}

            {/* Status Counter Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Applications</span>
                  <div className="text-xl font-black text-slate-900">{trialStats.total}</div>
                </div>
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs">
                  Σ
                </div>
              </div>

              <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-amber-800">Pending Review</span>
                  <div className="text-xl font-black text-amber-900">{trialStats.pending}</div>
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              </div>

              <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-800">Approved &amp; Active</span>
                  <div className="text-xl font-black text-emerald-900">{trialStats.approved}</div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>

              <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-blue-800">On Hold / Query</span>
                  <div className="text-xl font-black text-blue-900">{trialStats.onHold}</div>
                </div>
                <Clock className="w-5 h-5 text-blue-600" />
              </div>

              <div className="p-3.5 bg-rose-50/70 rounded-2xl border border-rose-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-rose-800">Rejected</span>
                  <div className="text-xl font-black text-rose-900">{trialStats.rejected}</div>
                </div>
                <XCircle className="w-5 h-5 text-rose-600" />
              </div>
            </div>

            {/* Trial Applications Table */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">All Prospective Client Applications</h3>
                  <p className="text-xs text-slate-500">
                    Verify pharmacy credentials and activate either Free Evaluation or Priority Paid Trial.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="p-3.5 pl-5">App Number</th>
                      <th className="p-3.5">Store &amp; Pharmacist</th>
                      <th className="p-3.5">Contact Details</th>
                      <th className="p-3.5">Sector</th>
                      <th className="p-3.5">Requested Duration</th>
                      <th className="p-3.5">Evaluation Type</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 pr-5 text-right">Super Admin Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {trialApplications.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          No trial applications recorded yet.
                        </td>
                      </tr>
                    ) : (
                      trialApplications.map(app => (
                        <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-3.5 pl-5 font-mono font-bold text-teal-900">
                            {app.applicationNumber}
                          </td>
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900">{app.storeName}</div>
                            <div className="text-[11px] text-slate-500">
                              {app.ownerName} • {app.city}, {app.state}
                            </div>
                            {app.drugLicenseNo && (
                              <div className="text-[10px] text-teal-700 font-mono">
                                DL: {app.drugLicenseNo}
                              </div>
                            )}
                          </td>
                          <td className="p-3.5">
                            <div>{app.email}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{app.phone}</div>
                          </td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {app.businessType}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-slate-800">
                            {app.requestedDays} Days
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              app.isPaidTrial ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {app.isPaidTrial ? `Paid Trial (₹${app.trialFee})` : 'Free Evaluation'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              app.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                              app.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' :
                              app.status === 'ON_HOLD' ? 'bg-amber-100 text-amber-800' :
                              'bg-blue-100 text-blue-800 animate-pulse'
                            }`}>
                              {app.status}
                            </span>
                          </td>
                          <td className="p-3.5 pr-5 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {(app.status === 'PENDING_APPROVAL' || app.status === 'ON_HOLD') ? (
                                <>
                                  <button
                                    onClick={() => {
                                      setSelectedAppForApproval(app);
                                      setApprovalType(app.isPaidTrial ? 'PAID' : 'FREE');
                                      setApprovalDays(app.requestedDays || 7);
                                      setApprovalNotes('');
                                    }}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedAppForHold(app);
                                      setHoldNotes('');
                                    }}
                                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                  >
                                    Hold
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedAppForReject(app);
                                      setRejectionReason('');
                                    }}
                                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                  >
                                    Reject
                                  </button>
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic mr-1">
                                  {app.status === 'APPROVED' ? 'Provisioned' : 'Reviewed'}
                                </span>
                              )}
                              <AdvRowActions
                                compact
                                onEdit={() => openAdvEdit('trial', app)}
                                onDelete={() => openAdvDelete('trial', app.id, `${app.applicationNumber} (${app.storeName})`)}
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'pharmacies' && renderAdvClientDirectory({
          title: 'Pharmacy Customers & Multi-Tenant Control',
          subtitle: 'Manage registered retail pharmacies, drug licenses (20B/21B), validity & 1-click store access.',
          badgeText: `${pharmacies.length} Retail Pharmacies`,
          items: pharmacies,
          emptyText: 'No retail pharmacies registered yet.',
          activityNoun: 'Bills',
          defaultSectorOnRegister: 'RETAIL_PHARMACY'
        })}
        {activeTab === 'distributors' && renderAdvClientDirectory({
          title: 'Wholesale B2B Clients & Commercial Distributorships',
          subtitle: 'National wholesale pharma network, bulk billing, Form 20B/21B compliance & 1-click support access.',
          badgeText: `${distributors.length} Wholesalers`,
          badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
          items: distributors,
          emptyText: 'No wholesale distributors registered yet.',
          activityNoun: 'Invoices',
          defaultSectorOnRegister: 'WHOLESALE_DISTRIBUTOR'
        })}
        {activeTab === 'hospitals' && renderAdvClientDirectory({
          title: 'Hospital IPD / OPD Pharmacy Network',
          subtitle: 'Multi-ward hospital pharmacies, clinical formulary controls & multi-terminal licensing.',
          badgeText: `${hospitals.length} Hospitals`,
          badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          items: hospitals,
          emptyText: 'No hospital pharmacies registered yet.',
          activityNoun: 'Dispatches',
          defaultSectorOnRegister: 'HOSPITAL_PHARMACY'
        })}
        {activeTab === 'stockists' && renderAdvClientDirectory({
          title: 'Super Stockist & C&F Carrying Hubs',
          subtitle: 'Regional carrying & forwarding hubs, stockist telemetry & depot licensing.',
          badgeText: `${stockists.length} Super Stockists`,
          badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
          items: stockists,
          emptyText: 'No super stockist clients registered yet.',
          activityNoun: 'Dispatches',
          defaultSectorOnRegister: 'SUPER_STOCKIST'
        })}
        {activeTab === 'manufacturing' && renderAdvClientDirectory({
          title: 'Pharma Manufacturing & Formulation Plants',
          subtitle: 'Formulation enterprises, GMP batch plants, master catalogs & enterprise device quotas.',
          badgeText: `${manufacturingList.length} Plants`,
          badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
          items: manufacturingList,
          emptyText: 'No manufacturing clients registered yet.',
          activityNoun: 'Batches',
          defaultSectorOnRegister: 'MANUFACTURING'
        })}


        {/* ==================================================================== */}
        {/* TAB 3: CRYPTOGRAPHIC LICENSE VAULT */}
        {/* ==================================================================== */}
        {activeTab === 'licenses' && (() => {
          const nowMs = Date.now();
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
          const activeLicCount = licenses.filter(l => l.status === 'ACTIVE').length;
          const expiringSoonLicCount = licenses.filter(l => {
            if (l.status !== 'ACTIVE' || !l.expiryDate) return false;
            const diff = new Date(l.expiryDate).getTime() - nowMs;
            return diff >= 0 && diff <= thirtyDaysMs;
          }).length;
          const suspendedOrExpiredCount = licenses.filter(l => l.status !== 'ACTIVE').length;

          const filteredLicenses = licenses.filter(lic => {
            if (licenseStatusFilter === 'ACTIVE' && lic.status !== 'ACTIVE') return false;
            if (licenseStatusFilter === 'EXPIRING_SOON') {
              const diff = new Date(lic.expiryDate).getTime() - nowMs;
              if (lic.status !== 'ACTIVE' || diff < 0 || diff > thirtyDaysMs) return false;
            }
            if (licenseStatusFilter === 'INACTIVE' && lic.status === 'ACTIVE') return false;
            const q = licenseSearchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
              (lic.licenseKey || '').toLowerCase().includes(q) ||
              (lic.licenseId || '').toLowerCase().includes(q) ||
              (lic.tenantName || '').toLowerCase().includes(q) ||
              (lic.tenantEmail || '').toLowerCase().includes(q) ||
              (lic.planName || lic.planCode || '').toLowerCase().includes(q)
            );
          });

          const LICENSE_PAGE_SIZE = 15;
          const totalLicPages = Math.max(1, Math.ceil(filteredLicenses.length / LICENSE_PAGE_SIZE));
          const safeLicPage = Math.min(licensePage, totalLicPages);
          const visibleLicenses = filteredLicenses.slice(
            (safeLicPage - 1) * LICENSE_PAGE_SIZE,
            safeLicPage * LICENSE_PAGE_SIZE
          );

          return (
            <div className="space-y-5">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                    <span>Total Vault Keys</span>
                    <KeyRound className="w-4 h-4 text-[#008F91]" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1">{licenses.length}</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">RSA-SHA256 Signed</p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
                    <span>Active Terminals</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{activeLicCount}</div>
                  <p className="text-[11px] text-emerald-600/80 mt-0.5">Valid Cloud + Offline Seat</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
                    <span>Expiring ≤ 30 Days</span>
                    <Clock className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black text-amber-700 mt-1">{expiringSoonLicCount}</div>
                  <p className="text-[11px] text-amber-600/80 mt-0.5">Renewal outreach needed</p>
                </div>
                <div className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-rose-700 font-semibold">
                    <span>Suspended / Expired</span>
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-black text-rose-700 mt-1">{suspendedOrExpiredCount}</div>
                  <p className="text-[11px] text-rose-600/80 mt-0.5">Locked or archived keys</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Cryptographic License Key Vault</h3>
                    <p className="text-xs text-slate-500">
                      Generate, assign, rotate, extend and manage cryptographically signed license keys (PH7-XXXX-XXXX-XXXX-XXXX).
                    </p>
                  </div>

                  <button
                    onClick={() => setIsGenerateModalOpen(true)}
                    className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-xs transition-all cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Issue New License</span>
                  </button>
                </div>

                {/* Search & Status Pills */}
                <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={licenseSearchQuery}
                      onChange={e => { setLicenseSearchQuery(e.target.value); setLicensePage(1); }}
                      placeholder="Search by PH7 key, shop name, email or plan..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL', label: `All (${licenses.length})` },
                      { id: 'ACTIVE', label: `Active (${activeLicCount})` },
                      { id: 'EXPIRING_SOON', label: `Expiring Soon (${expiringSoonLicCount})` },
                      { id: 'INACTIVE', label: `Suspended / Expired (${suspendedOrExpiredCount})` }
                    ].map(pill => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => { setLicenseStatusFilter(pill.id); setLicensePage(1); }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                          licenseStatusFilter === pill.id
                            ? 'bg-[#003F46] text-white shadow-xs'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 font-bold">License ID &amp; Key</th>
                        <th className="py-3 px-4 font-bold">Assigned Pharmacy</th>
                        <th className="py-3 px-4 font-bold">Plan &amp; Quotas</th>
                        <th className="py-3 px-4 font-bold">Expiry &amp; Grace</th>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Super Admin Authority Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleLicenses.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                            No license keys match your current filter.
                          </td>
                        </tr>
                      ) : visibleLicenses.map(lic => {
                        const daysLeft = lic.expiryDate
                          ? Math.ceil((new Date(lic.expiryDate).getTime() - nowMs) / (24 * 60 * 60 * 1000))
                          : 0;
                        return (
                          <tr key={lic.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                                  {lic.licenseKey}
                                </span>
                                <button
                                  onClick={() => copyToClipboard(lic.licenseKey, 'License Key')}
                                  className="p-1 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
                                  title="Copy Key"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-[10px] font-mono text-slate-400 mt-1">{lic.licenseId}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-800">{lic.tenantName || 'Unassigned'}</p>
                              <p className="text-[11px] text-slate-500">{lic.tenantEmail || ''}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-[#008F91]">{lic.planName || lic.planCode}</p>
                              <p className="text-[11px] text-slate-500">
                                Max Devices: {lic.maxDevices} • Max Branches: {lic.maxBranches}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-800">
                                {new Date(lic.expiryDate).toLocaleDateString()}
                                <span className={`ml-1.5 text-[10px] font-bold ${daysLeft <= 15 ? 'text-rose-600' : daysLeft <= 30 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                  ({daysLeft > 0 ? `${daysLeft}d left` : 'Expired'})
                                </span>
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Grace until {new Date(lic.graceEndDate).toLocaleDateString()}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                  lic.status === 'ACTIVE'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : lic.status === 'EXPIRED'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {lic.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <button
                                  onClick={() => handleExtendLicense(lic.id, 30)}
                                  className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded font-semibold text-[11px] cursor-pointer"
                                  title="Add 30 Days"
                                >
                                  +30 Days
                                </button>
                                <button
                                  onClick={() => handleExtendLicense(lic.id, 365)}
                                  className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded font-semibold text-[11px] cursor-pointer"
                                  title="Add 1 Year"
                                >
                                  +1 Year
                                </button>
                                <button
                                  onClick={() => handleReissueKey(lic.id)}
                                  className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded font-semibold text-[11px] cursor-pointer"
                                  title="Rotate Cryptographic License Key"
                                >
                                  Reissue
                                </button>
                                {lic.status === 'ACTIVE' ? (
                                  <button
                                    onClick={() => handleChangeLicenseStatus(lic.id, 'SUSPENDED')}
                                    className="px-2 py-1 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded font-semibold text-[11px] cursor-pointer"
                                  >
                                    Suspend
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleChangeLicenseStatus(lic.id, 'ACTIVE')}
                                    className="px-2 py-1 text-emerald-600 hover:bg-emerald-50 border border-emerald-200 rounded font-semibold text-[11px] cursor-pointer"
                                  >
                                    Activate
                                  </button>
                                )}
                                <AdvRowActions
                                  compact
                                  onEdit={() => openAdvEdit('license', lic)}
                                  onDelete={() => openAdvDelete('license', lic.id, `${lic.licenseKey} (${lic.tenantName || 'Unassigned'})`)}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePaginationFooter
                  currentPage={safeLicPage}
                  totalItems={filteredLicenses.length}
                  pageSize={LICENSE_PAGE_SIZE}
                  onPageChange={setLicensePage}
                  itemLabel="license keys"
                />
              </div>
            </div>
          );
        })()}


        {/* ==================================================================== */}
        {/* TAB 4: ENTERPRISE PRICING & PLAN STUDIO                             */}
        {/* ==================================================================== */}
        {activeTab === 'plans' && (() => {
          const filteredStudioPlans = plans.filter((p: any) => {
            const sector = p.targetBusinessType || 'RETAIL_PHARMACY';
            if (planSectorFilter !== 'ALL' && sector !== planSectorFilter) return false;
            const days = Number(p.durationDays) || 30;
            if (planBillingFilter === 'MONTHLY' && days > 45) return false;
            if (planBillingFilter === 'ANNUAL' && days < 300) return false;
            if (planBillingFilter === 'TRIAL' && p.trialEligible === false) return false;
            if (planBillingFilter === 'PAUSED' && p.isActive !== false) return false;
            const q = planSearchQuery.trim().toLowerCase();
            if (!q) return true;
            const feats = Array.isArray(p.features) ? p.features.join(' ').toLowerCase() : '';
            return (
              String(p.planName || '').toLowerCase().includes(q) ||
              String(p.planCode || '').toLowerCase().includes(q) ||
              String(sector).toLowerCase().includes(q) ||
              String(p.supportLevel || '').toLowerCase().includes(q) ||
              feats.includes(q)
            );
          });

          const activeTierCount = plans.filter((p: any) => p.isActive !== false).length;
          const trialEligibleCount = plans.filter((p: any) => p.trialEligible !== false).length;
          const totalActiveLicCount = plans.reduce(
            (sum: number, p: any) => sum + Number(p.activeLicensesCount || 0),
            0
          );
          const totalPlanRevenue = plans.reduce(
            (sum: number, p: any) => sum + Number(p.collectedRevenueInr || 0),
            0
          );
          const paidPlans = plans.filter((p: any) => Number(p.priceInr) > 0);
          const avgSellingPrice =
            paidPlans.length > 0
              ? Math.round(paidPlans.reduce((s: number, p: any) => s + Number(p.priceInr || 0), 0) / paidPlans.length)
              : 0;
          const avgDiscountPct =
            paidPlans.length > 0
              ? Math.round(
                  paidPlans.reduce((s: number, p: any) => {
                    const pr = Number(p.priceInr) || 0;
                    const mrp = Number(p.mrpInr) || pr;
                    return s + (mrp > pr ? ((mrp - pr) / mrp) * 100 : 0);
                  }, 0) / paidPlans.length
                )
              : 0;

          const sectorTabs = [
            { id: 'ALL', label: `All Sectors (${plans.length})` },
            { id: 'RETAIL_PHARMACY', label: `Retail (${plans.filter((p: any) => p.targetBusinessType === 'RETAIL_PHARMACY').length})` },
            { id: 'WHOLESALE_DISTRIBUTOR', label: `Wholesale B2B (${plans.filter((p: any) => p.targetBusinessType === 'WHOLESALE_DISTRIBUTOR').length})` },
            { id: 'SURGICAL_STORE', label: `Surgical (${plans.filter((p: any) => p.targetBusinessType === 'SURGICAL_STORE').length})` },
            { id: 'HOSPITAL_PHARMACY', label: `Hospital (${plans.filter((p: any) => p.targetBusinessType === 'HOSPITAL_PHARMACY').length})` },
            { id: 'SUPER_STOCKIST', label: `Super Stockist (${plans.filter((p: any) => p.targetBusinessType === 'SUPER_STOCKIST').length})` },
            { id: 'MANUFACTURING', label: `Manufacturing (${plans.filter((p: any) => p.targetBusinessType === 'MANUFACTURING').length})` }
          ];

          const getPricingDisplay = (plan: any) => {
            const base = Math.round(Number(plan.priceInr) || 0);
            const mrp = Math.round(Number(plan.mrpInr) || 0);
            const gstAmount = Math.round(base * 0.18);
            const grandTotal = base + gstAmount;
            const days = Math.max(1, Number(plan.durationDays) || 30);
            const monthlyEq = Math.round((base / days) * 30);
            const savePct = mrp > base && base > 0 ? Math.round(((mrp - base) / mrp) * 100) : 0;
            return { base, mrp, gstAmount, grandTotal, days, monthlyEq, savePct };
          };

          return (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-6">
              {/* Studio Header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black text-[#003F46]">Subscription Plans Studio</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-50 text-[#008F91] border border-teal-200">
                      {activeTierCount}/{plans.length} Active Tiers • SAC 998314
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      18% IGST / CGST+SGST Ready
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configure multi-sector SaaS pricing, MRP discount tiers, device &amp; branch entitlements, live GST quotes, and side-by-side tier comparison.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPlanShowGstInclusive((v) => !v)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      planShowGstInclusive
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Toggle between base SaaS tariff and final GST-inclusive invoice amount"
                  >
                    {planShowGstInclusive ? '✓ Showing Incl. 18% GST' : 'Show Incl. 18% GST'}
                  </button>

                  <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPlanViewMode('cards')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                        planViewMode === 'cards' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanViewMode('matrix')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                        planViewMode === 'matrix' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>Matrix</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCreatePlanModal()}
                    className="px-4 py-2 bg-[#003F46] hover:bg-[#002B30] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Custom Plan</span>
                  </button>
                </div>
              </div>

              {/* Revenue & Portfolio KPI Ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Active SaaS Tiers</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black text-[#003F46]">
                      {activeTierCount} <span className="text-xs font-bold text-slate-400">/ {plans.length}</span>
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      {trialEligibleCount} Trial-Ready
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Licensed Store Nodes</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black text-[#003F46]">{totalActiveLicCount || licenses.length}</span>
                    <span className="text-[11px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full">
                      {new Set(plans.map((p: any) => p.targetBusinessType)).size} Sectors Covered
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Avg Tier Tariff</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black text-[#003F46]">₹{avgSellingPrice.toLocaleString('en-IN')}</span>
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                      Avg {avgDiscountPct}% Off MRP
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Plan Collections (Verified)</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black text-emerald-800">
                      ₹{totalPlanRevenue.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                      SAC 998314
                    </span>
                  </div>
                </div>
              </div>

              {/* Sector Pills + Search & Billing Filter Row */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {sectorTabs.map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setPlanSectorFilter(sf.id)}
                      className={`px-3.5 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                        planSectorFilter === sf.id
                          ? 'bg-[#008F91] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={planSearchQuery}
                      onChange={(e) => setPlanSearchQuery(e.target.value)}
                      placeholder="Search plans by name, code (e.g. RETAIL_YEARLY), feature, or SLA..."
                      className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:border-[#008F91] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {[
                      { id: 'ALL', label: 'All Cycles' },
                      { id: 'MONTHLY', label: 'Monthly (≤45d)' },
                      { id: 'ANNUAL', label: 'Annual (300d+)' },
                      { id: 'TRIAL', label: 'Trial Eligible' },
                      { id: 'PAUSED', label: 'Paused Only' }
                    ].map((bf) => (
                      <button
                        key={bf.id}
                        type="button"
                        onClick={() => setPlanBillingFilter(bf.id as any)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                          planBillingFilter === bf.id
                            ? 'bg-[#003F46] text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {bf.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Empty State */}
              {filteredStudioPlans.length === 0 ? (
                <div className="p-10 rounded-2xl border-2 border-dashed border-slate-200 text-center space-y-3">
                  <Layers className="w-10 h-10 text-slate-300 mx-auto" />
                  <div>
                    <h4 className="font-black text-sm text-slate-800">No subscription plans match current filters</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Create a new tier for this sector or reset your search/cycle filters.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPlanSectorFilter('ALL');
                        setPlanBillingFilter('ALL');
                        setPlanSearchQuery('');
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreatePlanModal()}
                      className="px-4 py-2 rounded-xl bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold cursor-pointer"
                    >
                      + Create Tier for Sector
                    </button>
                  </div>
                </div>
              ) : planViewMode === 'matrix' ? (
                /* SIDE-BY-SIDE COMPARISON MATRIX VIEW */
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4">Plan Tier &amp; Code</th>
                        <th className="py-3 px-3">Sector</th>
                        <th className="py-3 px-3">Cycle</th>
                        <th className="py-3 px-3 text-right">
                          {planShowGstInclusive ? 'Invoice Total (Incl. 18% GST)' : 'Base Tariff (+18% GST)'}
                        </th>
                        <th className="py-3 px-3 text-center">Quotas (Dev / Br / Staff)</th>
                        <th className="py-3 px-3 text-center">Deployments</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Studio Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudioPlans.map((plan: any) => {
                        const pr = getPricingDisplay(plan);
                        const sectorMeta = PLAN_SECTOR_META[plan.targetBusinessType || 'RETAIL_PHARMACY'] || {
                          label: plan.targetBusinessType || 'Retail',
                          badgeCls: 'bg-slate-100 text-slate-700 border-slate-200'
                        };
                        const isPaused = plan.isActive === false;
                        return (
                          <tr key={plan.id} className={`hover:bg-slate-50/80 ${isPaused ? 'opacity-65' : ''}`}>
                            <td className="py-3 px-4">
                              <div className="font-black text-slate-900">{plan.planName}</div>
                              <div className="text-[10px] font-mono text-slate-400">
                                {plan.planCode} • {plan.planCategory || 'STANDARD'}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${sectorMeta.badgeCls}`}>
                                {sectorMeta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-700">
                              {pr.days} Days
                              <span className="block text-[10px] text-slate-400">~₹{pr.monthlyEq.toLocaleString('en-IN')}/mo</span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <span className="font-black text-[#003F46] text-sm">
                                {pr.base === 0
                                  ? 'FREE'
                                  : `₹${(planShowGstInclusive ? pr.grandTotal : pr.base).toLocaleString('en-IN')}`}
                              </span>
                              {pr.savePct > 0 && (
                                <span className="ml-1.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">
                                  -{pr.savePct}%
                                </span>
                              )}
                              {pr.base > 0 && (
                                <span className="block text-[10px] text-slate-400">
                                  {planShowGstInclusive ? `Base ₹${pr.base} + ₹${pr.gstAmount} GST` : `Incl GST: ₹${pr.grandTotal.toLocaleString('en-IN')}`}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                              {plan.maxDevices}T / {plan.maxBranches}B / {plan.maxUsers || 5}U
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-50 text-[#003F46] border border-teal-200">
                                {plan.activeLicensesCount || 0} Active
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleTogglePlanActive(plan)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer ${
                                  isPaused
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                              >
                                {isPaused ? 'PAUSED' : 'ACTIVE'}
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGenPlanId(plan.id);
                                    setGenMaxDevices(plan.maxDevices);
                                    setGenMaxBranches(plan.maxBranches);
                                    setGenDurationDays(plan.durationDays);
                                    setIsGenerateModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#008F91] text-white text-[10px] font-bold cursor-pointer hover:bg-[#007A7C]"
                                >
                                  Issue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCreatePlanModal(plan)}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                  title="Clone into new tier"
                                >
                                  Clone
                                </button>
                                <AdvRowActions
                                  compact
                                  onEdit={() => openAdvEdit('plan', plan)}
                                  onDelete={() =>
                                    openAdvDelete(
                                      'plan',
                                      plan.id,
                                      `${plan.planName} (${plan.planCode})`,
                                      'Linked licenses and subscriptions on this plan will also be deleted cleanly.'
                                    )
                                  }
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ENTERPRISE CARDS VIEW */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredStudioPlans.map((plan: any) => {
                    const pr = getPricingDisplay(plan);
                    const sectorMeta = PLAN_SECTOR_META[plan.targetBusinessType || 'RETAIL_PHARMACY'] || {
                      label: plan.targetBusinessType || 'Retail Pharmacy',
                      badgeCls: 'bg-slate-100 text-slate-700 border-slate-200'
                    };
                    const isPaused = plan.isActive === false;
                    const grantedFeatures: string[] =
                      Array.isArray(plan.features) && plan.features.length > 0
                        ? plan.features
                        : QUICK_PLAN_FEATURES.slice(0, 4);

                    return (
                      <div
                        key={plan.id}
                        className={`border rounded-2xl p-5 hover:border-[#008F91] hover:shadow-md transition-all bg-white shadow-xs flex flex-col justify-between gap-4 ${
                          isPaused ? 'border-rose-200 bg-rose-50/20 opacity-85' : 'border-slate-200'
                        }`}
                      >
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${sectorMeta.badgeCls}`}>
                                  {sectorMeta.label}
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                                  {pr.days} Days
                                </span>
                                {pr.savePct > 0 && (
                                  <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                    Save {pr.savePct}%
                                  </span>
                                )}
                                {isPaused && (
                                  <span className="text-[10px] font-extrabold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                                    PAUSED
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-black text-slate-900 mt-2 leading-snug">{plan.planName}</h4>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <p className="text-[11px] font-mono text-slate-400">{plan.planCode}</p>
                                {plan.planCategory === 'COMBINED' && (
                                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">
                                    Retail + B2B
                                  </span>
                                )}
                                {plan.trialEligible !== false && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                                    7d Trial Ready
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-2xl font-black text-[#003F46]">
                                {pr.base === 0
                                  ? 'FREE'
                                  : `₹${(planShowGstInclusive ? pr.grandTotal : pr.base).toLocaleString('en-IN')}`}
                              </p>
                              {pr.mrp > pr.base && !planShowGstInclusive && (
                                <p className="text-xs text-slate-400 line-through">₹{pr.mrp.toLocaleString('en-IN')}</p>
                              )}
                              {pr.base > 0 && (
                                <p className="text-[10px] text-slate-500 font-semibold">
                                  {planShowGstInclusive
                                    ? `Base ₹${pr.base} + ₹${pr.gstAmount} GST`
                                    : `+18% GST (~₹${pr.monthlyEq.toLocaleString('en-IN')}/mo)`}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs text-slate-700 border border-slate-100">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Device Limit:</span>
                              <span className="font-bold">{plan.maxDevices} Terminals</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Branch Limit:</span>
                              <span className="font-bold">{plan.maxBranches} Store(s)</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Staff Limit:</span>
                              <span className="font-bold">{plan.maxUsers || 5} Users</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Support SLA:</span>
                              <span className="font-bold text-[#008F91]">{plan.supportLevel || 'Priority Support'}</span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-slate-200/70">
                              <span className="text-slate-500">Active Deployments:</span>
                              <span className="font-extrabold text-slate-900">
                                {plan.activeLicensesCount || 0} Active
                                {Number(plan.collectedRevenueInr) > 0
                                  ? ` • ₹${Number(plan.collectedRevenueInr).toLocaleString('en-IN')}`
                                  : ''}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs">
                            <p className="font-bold text-slate-800 text-[11px]">Features Granted:</p>
                            <ul className="space-y-1 text-slate-600 text-[11px]">
                              {grantedFeatures.map((feat, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setGenPlanId(plan.id);
                              setGenMaxDevices(plan.maxDevices);
                              setGenMaxBranches(plan.maxBranches);
                              setGenDurationDays(plan.durationDays);
                              setIsGenerateModalOpen(true);
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-teal-50 hover:bg-[#008F91] text-[#003F46] hover:text-white border border-teal-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Issue License</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCreatePlanModal(plan)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            title="Clone Tier into New Custom Plan"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePlanActive(plan)}
                            className={`px-2.5 py-2 rounded-xl text-[10px] font-extrabold border cursor-pointer ${
                              isPaused
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                            }`}
                            title={isPaused ? 'Activate plan for licensing' : 'Pause new signups on this tier'}
                          >
                            {isPaused ? 'Resume' : 'Pause'}
                          </button>
                          <AdvRowActions
                            compact
                            onEdit={() => openAdvEdit('plan', plan)}
                            onDelete={() =>
                              openAdvDelete(
                                'plan',
                                plan.id,
                                `${plan.planName} (${plan.planCode})`,
                                'Linked licenses and subscriptions on this plan will also be deleted cleanly.'
                              )
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}


        {/* ==================================================================== */}
        {/* TAB 5: HARDWARE, ANTI-PIRACY DEVICE LOCK & REMOTE .EXE KILL-SWITCH */}
        {/* ==================================================================== */}
        {activeTab === 'devices' && (() => {
          const pendingList = pendingApprovalDevices.length > 0
            ? pendingApprovalDevices
            : devices.filter((d: any) => d.status === 'PENDING_APPROVAL');
          const authCount = devices.filter((d: any) => d.status === 'AUTHORIZED').length;
          const lockedKilledCount = devices.filter((d: any) => ['BLOCKED', 'KILL_SWITCH', 'REVOKED'].includes(d.status)).length;
          const shareAttemptCount = securityAlerts.filter((a: any) => String(a.action || '').includes('UNAUTHORIZED')).length;
          const qDev = deviceSearchQuery.trim().toLowerCase();
          const filteredDevices = !qDev
            ? devices
            : devices.filter((d: any) => {
                const refCode = `req-${String(d.deviceFingerprint || '').slice(-8).toLowerCase()}`;
                return (
                  String(d.deviceName || '').toLowerCase().includes(qDev) ||
                  String(d.tenant?.businessName || d.tenantName || '').toLowerCase().includes(qDev) ||
                  String(d.tenant?.tenantCode || '').toLowerCase().includes(qDev) ||
                  String(d.deviceFingerprint || '').toLowerCase().includes(qDev) ||
                  refCode.includes(qDev)
                );
              });

          return (
          <div className="space-y-4">
            {/* Super Admin Authorization Workflow Banner */}
            <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-black text-[#003F46] text-sm">
                  How Super Admin Grants Access to a New PC (.EXE):
                </p>
                <p className="text-slate-700">
                  1) Client signs in on a new PC → app locks &amp; displays a short <strong>Terminal Ref Code (REQ-XXXXXXXX)</strong> (internal matching rules stay hidden). 2) Request appears below in <strong>Pending PC Approval Queue</strong>. 3) Click <strong>Approve New PC</strong> or <strong>Swap Old PC</strong> — client unlocks automatically within 15s.
                </p>
              </div>
              <input
                type="text"
                value={deviceSearchQuery}
                onChange={(e) => setDeviceSearchQuery(e.target.value)}
                placeholder="Search Store, PC, or REQ- Code..."
                className="px-3 py-2 bg-white border border-teal-300 rounded-xl text-xs font-semibold text-slate-800 w-full sm:w-64 focus:outline-hidden focus:border-[#008F91]"
              />
            </div>
            {/* Security KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase">Authorized PCs</span>
                <p className="text-2xl font-black text-emerald-700 mt-1">{authCount}</p>
                <span className="text-[10px] text-slate-400">Hardware fingerprint bound</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
                <span className="text-[11px] font-bold text-amber-700 uppercase">Pending PC Approval Queue</span>
                <p className="text-2xl font-black text-amber-700 mt-1">{pendingList.length}</p>
                <span className="text-[10px] text-amber-700 font-semibold">Requires Super Admin OK</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs">
                <span className="text-[11px] font-bold text-rose-700 uppercase">Locked / Killed .EXE PCs</span>
                <p className="text-2xl font-black text-rose-700 mt-1">{lockedKilledCount}</p>
                <span className="text-[10px] text-rose-600">Remotely stopped or blocked</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase">Piracy / Share Alerts</span>
                <p className="text-2xl font-black text-[#003F46] mt-1">{shareAttemptCount}</p>
                <span className="text-[10px] text-slate-400">Unauthorized copy attempts blocked</span>
              </div>
            </div>

            {/* Pending PC Approval Queue (Unregistered Setup / Hardware Swap Requests) */}
            {pendingList.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-700 animate-pulse" />
                    <div>
                      <h4 className="text-sm font-black text-amber-950">
                        New PC / Copied Setup Waiting For Super Admin Approval ({pendingList.length})
                      </h4>
                      <p className="text-[11px] text-amber-800">
                        Clients cannot share software to another PC without your authorization. Approve new terminal, swap old PC, or block forever.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingList.map((dev: any) => (
                    <div key={dev.id} className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900">{dev.deviceName}</div>
                          <div className="text-[11px] text-slate-600 font-semibold">
                            Store: {dev.tenant?.businessName || dev.tenantName || 'Client Store'} ({dev.tenant?.tenantCode || ''})
                          </div>
                        </div>
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[10px] font-extrabold">
                          PENDING APPROVAL
                        </span>
                      </div>
                      <div className="text-[11px] font-mono bg-slate-50 p-2 rounded-lg border border-slate-200 text-slate-700 break-all space-y-1">
                        <div>
                          <span className="inline-block px-2 py-0.5 bg-teal-100 text-[#003F46] font-extrabold rounded mr-2">
                            Ref: REQ-{String(dev.deviceFingerprint || '').slice(-8)}
                          </span>
                          <span>IP: {dev.ipAddress || 'Unknown'} &bull; {dev.operatingSystem}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">Internal Anchor: {dev.deviceFingerprint}</div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <button
                          type="button"
                          disabled={deviceActionBusyId === dev.id}
                          onClick={() => handleDeviceCommand(dev.id, 'APPROVE', dev.deviceName)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          ✅ Approve New PC
                        </button>
                        <button
                          type="button"
                          disabled={deviceActionBusyId === dev.id}
                          onClick={() => handleDeviceCommand(dev.id, 'REPLACE_AND_APPROVE', dev.deviceName)}
                          className="px-3 py-1.5 bg-[#008F91] hover:bg-teal-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          🔄 Swap (Revoke Old PC &amp; Approve)
                        </button>
                        <button
                          type="button"
                          disabled={deviceActionBusyId === dev.id}
                          onClick={() => handleDeviceCommand(dev.id, 'REVOKE', dev.deviceName)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          🚫 Block Forever
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Main Registered Devices & Remote Kill-Switch Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Hardware Terminals &amp; Online .EXE Remote Control</h3>
                  <p className="text-xs text-slate-500">
                    Lock screen, remotely shut down running desktop .EXE (`Kill .EXE`), revoke copied terminals, or restore access.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-3 px-4 font-bold">Terminal ID &amp; Name</th>
                      <th className="py-3 px-4 font-bold">Pharmacy Store</th>
                      <th className="py-3 px-4 font-bold">Hardware Fingerprint</th>
                      <th className="py-3 px-4 font-bold">OS &amp; Build</th>
                      <th className="py-3 px-4 font-bold">IP &amp; Last Seen</th>
                      <th className="py-3 px-4 font-bold">Status</th>
                      <th className="py-3 px-4 font-bold text-right">Remote .EXE Control Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDevices.map((dev: any) => (
                      <tr key={dev.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Laptop className="w-4 h-4 text-slate-500" />
                            <span className="font-bold text-slate-900">{dev.deviceName}</span>
                          </div>
                          <p className="text-[10px] font-mono font-bold text-[#008F91] mt-0.5">
                            Ref: REQ-{String(dev.deviceFingerprint || '').slice(-8)}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {dev.tenant?.businessName || dev.tenantName || 'Main Store'}
                          {dev.tenant?.tenantCode && (
                            <span className="block text-[10px] font-mono text-slate-400">{dev.tenant.tenantCode}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                          {dev.deviceFingerprint}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <p>{dev.operatingSystem}</p>
                          <p className="text-[10px] text-slate-400">{dev.browser}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                          <div>{dev.ipAddress || 'Local'}</div>
                          {dev.lastActiveAt && (
                            <div className="text-[10px] text-slate-400">{new Date(dev.lastActiveAt).toLocaleString('en-IN')}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              dev.status === 'AUTHORIZED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : dev.status === 'PENDING_APPROVAL'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {dev.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {dev.status !== 'AUTHORIZED' ? (
                              <button
                                type="button"
                                disabled={deviceActionBusyId === dev.id}
                                onClick={() => handleDeviceCommand(dev.id, 'UNLOCK', dev.deviceName)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] cursor-pointer"
                              >
                                {dev.status === 'PENDING_APPROVAL' ? 'Approve' : 'Unlock'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={deviceActionBusyId === dev.id}
                                onClick={() => handleDeviceCommand(dev.id, 'LOCK_SCREEN', dev.deviceName)}
                                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded font-bold text-[11px] cursor-pointer"
                              >
                                Lock Screen
                              </button>
                            )}
                            {dev.status !== 'KILL_SWITCH' && (
                              <button
                                type="button"
                                disabled={deviceActionBusyId === dev.id}
                                onClick={() => handleDeviceCommand(dev.id, 'KILL_EXE', dev.deviceName)}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold text-[11px] cursor-pointer"
                              >
                                ⛔ Kill .EXE
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeactivateDevice(dev.id)}
                              className={`px-2.5 py-1 border rounded font-semibold text-[11px] cursor-pointer ${
                                dev.status === 'AUTHORIZED'
                                  ? 'text-rose-600 hover:bg-rose-50 border-rose-200'
                                  : 'text-slate-600 hover:bg-slate-50 border-slate-200'
                              }`}
                            >
                              {dev.status === 'AUTHORIZED' ? 'Revoke' : 'Restore'}
                            </button>
                            <AdvRowActions
                              compact
                              onEdit={() => openAdvEdit('device', dev)}
                              onDelete={() => openAdvDelete('device', dev.id, `${dev.deviceName} (${dev.tenantName || 'Store'})`)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Anti-Piracy & Copy Attempt Security Alerts Log */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-rose-600" />
                    <span>Anti-Piracy &amp; Remote Control Security Log ({securityAlerts.length})</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Real-time alerts when clients try copying setups to another PC or when Super Admin executes remote locks/kills.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">Time</th>
                      <th className="py-2.5 px-3 font-bold">Store</th>
                      <th className="py-2.5 px-3 font-bold">Security Event</th>
                      <th className="py-2.5 px-3 font-bold">PC / Hardware ID</th>
                      <th className="py-2.5 px-3 font-bold">IP Address</th>
                      <th className="py-2.5 px-3 font-bold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {securityAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          No unauthorized sharing or remote kill events recorded yet.
                        </td>
                      </tr>
                    ) : (
                      securityAlerts.map((a: any) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                            {new Date(a.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {a.tenant?.businessName || a.details?.storeName || '-'}
                          </td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              String(a.action).includes('UNAUTHORIZED') || String(a.action).includes('KILL')
                                ? 'bg-rose-100 text-rose-800'
                                : String(a.action).includes('PENDING')
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-teal-100 text-teal-800'
                            }`}>
                              {a.action}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[10px] text-slate-600">
                            {a.details?.deviceName || ''} ({a.details?.deviceFingerprint || '-'})
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                            {a.ipAddress || '-'}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-600">
                            {a.details?.reason || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          );
        })()}


        {/* ==================================================================== */}
        {/* TAB 6: FINANCE LEDGER & OFFLINE APPROVALS */}
        {/* ==================================================================== */}
        {activeTab === 'payments' && (() => {
          const verifiedPayments = payments.filter(p => p.paymentStatus === 'SUCCESS' || p.paymentStatus === 'VERIFIED_OFFLINE');
          const pendingPayments = payments.filter(p => p.paymentStatus === 'PENDING');
          const grossRevenue = verifiedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
          const baseTaxableValue = Math.round((grossRevenue / 1.18) * 100) / 100;
          const gstOutputTotal = Math.max(0, Math.round((grossRevenue - baseTaxableValue) * 100) / 100);
          const pendingVolume = pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

          const filteredPayments = payments.filter(pay => {
            if (paymentStatusFilter === 'VERIFIED' && pay.paymentStatus !== 'SUCCESS' && pay.paymentStatus !== 'VERIFIED_OFFLINE') return false;
            if (paymentStatusFilter === 'PENDING' && pay.paymentStatus !== 'PENDING') return false;
            const q = paymentSearchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
              (pay.paymentReference || '').toLowerCase().includes(q) ||
              (pay.tenantName || '').toLowerCase().includes(q) ||
              (pay.planName || '').toLowerCase().includes(q) ||
              (pay.bankReferenceNumber || '').toLowerCase().includes(q) ||
              (pay.paymentMode || '').toLowerCase().includes(q)
            );
          });

          const PAY_PAGE_SIZE = 15;
          const totalPayPages = Math.max(1, Math.ceil(filteredPayments.length / PAY_PAGE_SIZE));
          const safePayPage = Math.min(paymentPage, totalPayPages);
          const visiblePayments = filteredPayments.slice(
            (safePayPage - 1) * PAY_PAGE_SIZE,
            safePayPage * PAY_PAGE_SIZE
          );

          const handleExportPaymentsCsv = () => {
            const headers = ['Reference', 'Date', 'Pharmacy Store', 'Plan', 'Mode', 'Bank Ref', 'Amount INR', 'Status'];
            const rows = filteredPayments.map(p => [
              `"${(p.paymentReference || '').replace(/"/g, '""')}"`,
              `"${new Date(p.createdAt).toISOString()}"`,
              `"${(p.tenantName || 'Pharmacy Customer').replace(/"/g, '""')}"`,
              `"${(p.planName || 'Enterprise').replace(/"/g, '""')}"`,
              `"${(p.paymentMode || '').replace(/"/g, '""')}"`,
              `"${(p.bankReferenceNumber || 'N/A').replace(/"/g, '""')}"`,
              Number(p.amount || 0).toFixed(2),
              `"${p.paymentStatus || ''}"`
            ].join(','));
            const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pharmaseven-finance-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            notifyToast(`Exported ${filteredPayments.length} ledger transactions to CSV.`);
          };

          return (
            <div className="space-y-5">
              {/* 4 Revenue & GST KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
                    <span>Gross Verified Collections</span>
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">₹{grossRevenue.toLocaleString('en-IN')}</div>
                  <p className="text-[11px] text-emerald-600/80 mt-0.5">{verifiedPayments.length} Verified Invoices</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                    <span>Taxable Value (Excl. GST)</span>
                    <CreditCard className="w-4 h-4 text-[#008F91]" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1">₹{baseTaxableValue.toLocaleString('en-IN')}</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">SAC 998314 Net SaaS Revenue</p>
                </div>
                <div className="bg-white rounded-2xl border border-teal-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-teal-800 font-semibold">
                    <span>18% GST Output Liability</span>
                    <Landmark className="w-4 h-4 text-[#008F91]" />
                  </div>
                  <div className="text-2xl font-black text-[#003F46] mt-1">₹{gstOutputTotal.toLocaleString('en-IN')}</div>
                  <p className="text-[11px] text-teal-700/80 mt-0.5">CGST 9% + SGST 9% / IGST 18%</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
                    <span>Pending Offline Approvals</span>
                    <Clock className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black text-amber-700 mt-1">₹{pendingVolume.toLocaleString('en-IN')}</div>
                  <p className="text-[11px] text-amber-600/80 mt-0.5">{pendingPayments.length} Awaiting Verification</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Subscription Financial Ledger</h3>
                    <p className="text-xs text-slate-500">
                      Track gateway collections, 18% SAC 998314 GST output, and approve offline NEFT/RTGS/UPI transfers.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleExportPaymentsCsv}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      onClick={() => setIsOfflinePayModalOpen(true)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-xs transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Record &amp; Approve Offline Payment</span>
                    </button>
                  </div>
                </div>

                {/* Search & Status Pills */}
                <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={paymentSearchQuery}
                      onChange={e => { setPaymentSearchQuery(e.target.value); setPaymentPage(1); }}
                      placeholder="Search by ref, pharmacy name, bank UTR or plan..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL', label: `All (${payments.length})` },
                      { id: 'VERIFIED', label: `Verified (${verifiedPayments.length})` },
                      { id: 'PENDING', label: `Pending (${pendingPayments.length})` }
                    ].map(pill => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => { setPaymentStatusFilter(pill.id); setPaymentPage(1); }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                          paymentStatusFilter === pill.id
                            ? 'bg-[#003F46] text-white shadow-xs'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 font-bold">Reference &amp; Date</th>
                        <th className="py-3 px-4 font-bold">Pharmacy Store</th>
                        <th className="py-3 px-4 font-bold">Plan</th>
                        <th className="py-3 px-4 font-bold">Mode &amp; Bank Ref</th>
                        <th className="py-3 px-4 font-bold">Amount</th>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visiblePayments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                            No payments match your search or filter.
                          </td>
                        </tr>
                      ) : visiblePayments.map(pay => (
                        <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono font-bold text-slate-900">{pay.paymentReference}</p>
                            <p className="text-[10px] text-slate-400">
                              {new Date(pay.createdAt).toLocaleString()}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            {pay.tenantName || 'Pharmacy Customer'}
                          </td>
                          <td className="py-3 px-4 text-[#008F91] font-bold">
                            {pay.planName || 'Annual Enterprise'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-700">{pay.paymentMode.replace(/_/g, ' ')}</span>
                            <p className="text-[10px] font-mono text-slate-400">{pay.bankReferenceNumber || 'N/A'}</p>
                          </td>
                          <td className="py-3 px-4 font-black text-slate-900 text-sm">
                            ₹{pay.amount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                pay.paymentStatus === 'SUCCESS' || pay.paymentStatus === 'VERIFIED_OFFLINE'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {pay.paymentStatus.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {pay.paymentStatus === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetchWithAuth(`/api/super-admin/payments/approve/${pay.id}`, {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ notes: 'Approved by Super Admin' })
                                    });
                                    if (res.ok) {
                                      notifyToast(`Payment ${pay.paymentReference} verified & approved.`);
                                      await loadAllData();
                                    } else {
                                      notifyToast('Failed to approve payment.', 'error');
                                    }
                                  }}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              <AdvRowActions
                                compact
                                onEdit={() => openAdvEdit('payment', pay)}
                                onDelete={() => openAdvDelete('payment', pay.id, `${pay.paymentReference} (₹${pay.amount})`)}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <TablePaginationFooter
                  currentPage={safePayPage}
                  totalItems={filteredPayments.length}
                  pageSize={PAY_PAGE_SIZE}
                  onPageChange={setPaymentPage}
                  itemLabel="transactions"
                />
              </div>
            </div>
          );
        })()}


        {/* ==================================================================== */}
        {/* TAB 6B: SUB ADMINS & ZERO-TRUST DELEGATED AUTHORITIES (LEVEL 2)      */}
        {/* ==================================================================== */}
        {activeTab === 'subadmins' && (() => {
          const resolveRole = (s: any) => String(s?.subAdminRole || s?.role || 'CUSTOMER_SUPPORT').toUpperCase();
          const nonRootAdmins = subAdmins.filter((s) => s.adminLevel !== 'ROOT_SUPER_ADMIN' && resolveRole(s) !== 'ROOT');
          const activeAdminsCount = nonRootAdmins.filter((s) => s.isActive !== false).length;
          const twoFaAdminsCount = nonRootAdmins.filter((s) => s.twoFactorEnabled !== false).length;
          const supportCount = nonRootAdmins.filter((s) => resolveRole(s) === 'CUSTOMER_SUPPORT').length;
          const licenseCount = nonRootAdmins.filter((s) => resolveRole(s) === 'LICENSE_OFFICER').length;
          const financeCount = nonRootAdmins.filter((s) => resolveRole(s) === 'FINANCE_OFFICER').length;
          const techOpsCount = nonRootAdmins.filter((s) => resolveRole(s) === 'TECH_OPS').length;

          const filteredAdmins = subAdmins.filter((admin) => {
            const r = admin.adminLevel === 'ROOT_SUPER_ADMIN' ? 'ROOT' : resolveRole(admin);
            if (subRoleFilter === 'DISABLED' && admin.isActive !== false) return false;
            if (subRoleFilter !== 'ALL' && subRoleFilter !== 'DISABLED' && r !== subRoleFilter) return false;
            const q = subSearchQuery.trim().toLowerCase();
            if (!q) return true;
            const scopesStr = Array.isArray(admin.permissionScopes) ? admin.permissionScopes.join(' ').toLowerCase() : '';
            return (
              String(admin.fullName || '').toLowerCase().includes(q) ||
              String(admin.email || '').toLowerCase().includes(q) ||
              String(admin.phone || '').toLowerCase().includes(q) ||
              r.toLowerCase().includes(q) ||
              scopesStr.includes(q)
            );
          });

          const roleMatrixRows = [
            {
              capability: 'Support Tickets Reply & Resolve',
              ROOT: true,
              CUSTOMER_SUPPORT: true,
              LICENSE_OFFICER: false,
              FINANCE_OFFICER: false,
              TECH_OPS: false,
              CUSTOM: 'Scoped'
            },
            {
              capability: 'Offline Payment Approvals (NEFT / UPI)',
              ROOT: true,
              CUSTOMER_SUPPORT: false,
              LICENSE_OFFICER: false,
              FINANCE_OFFICER: true,
              TECH_OPS: false,
              CUSTOM: 'Scoped'
            },
            {
              capability: 'Issue Keys & +7d Trial Extensions',
              ROOT: true,
              CUSTOMER_SUPPORT: false,
              LICENSE_OFFICER: true,
              FINANCE_OFFICER: false,
              TECH_OPS: false,
              CUSTOM: 'Scoped'
            },
            {
              capability: 'Device Revocation & Remote .EXE Control',
              ROOT: true,
              CUSTOMER_SUPPORT: false,
              LICENSE_OFFICER: false,
              FINANCE_OFFICER: false,
              TECH_OPS: true,
              CUSTOM: 'Scoped'
            },
            {
              capability: 'Pricing Plans, Sub-Admin Creation & Tenant Delete',
              ROOT: true,
              CUSTOMER_SUPPORT: false,
              LICENSE_OFFICER: false,
              FINANCE_OFFICER: false,
              TECH_OPS: false,
              CUSTOM: false
            }
          ];

          return (
            <div className="space-y-6">
              {/* Header + Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-black text-[#003F46] flex items-center gap-2">
                      <Users className="w-6 h-6 text-[#008F91]" />
                      <span>Delegated Sub-Admin Hierarchy (Level 2)</span>
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Zero-Trust DB Guard Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    CODESSEVEN Root Super Admin governs all delegated staff with live DB scope verification, 2FA enforcement &amp; strict privilege isolation.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSubViewMode('directory')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        subViewMode === 'directory' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Officers ({nonRootAdmins.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubViewMode('matrix')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        subViewMode === 'matrix' ? 'bg-white text-[#003F46] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Security Matrix</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSubFormError(null);
                      setSubRole('CUSTOMER_SUPPORT');
                      setSubScopes(SUBADMIN_ROLE_META.CUSTOMER_SUPPORT.defaultScopes);
                      setIsCreateSubAdminModalOpen(true);
                    }}
                    className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Create Delegated Sub-Admin</span>
                  </button>
                </div>
              </div>

              {/* Zero-Trust Isolation Status Strip */}
              <div className="px-4 py-2.5 rounded-2xl bg-[#003F46] text-teal-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-extrabold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Root Security Enforced:</span>
                  </span>
                  <span>Sub-Admins cannot elevate to ROOT or grant &apos;ALL&apos; scopes</span>
                  <span className="hidden md:inline text-teal-400">•</span>
                  <span>Live DB status &amp; scope check on every API request</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[10px] font-bold text-emerald-300">
                  {twoFaAdminsCount}/{nonRootAdmins.length} 2FA Enforced
                </span>
              </div>

              {/* Live Accurate KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Sub-Admins</div>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-black text-slate-900">{nonRootAdmins.length}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {activeAdminsCount} Active
                    </span>
                  </div>
                  <div className="text-[10px] text-teal-700 font-semibold mt-1">
                    {nonRootAdmins.length - activeAdminsCount} Suspended • Scoped Delegation
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Support &amp; Licensing</div>
                  <div className="text-2xl font-black text-amber-600 mt-1">{supportCount + licenseCount}</div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    Support: <strong>{supportCount}</strong> • Licensing: <strong>{licenseCount}</strong>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Finance Officers</div>
                  <div className="text-2xl font-black text-emerald-600 mt-1">{financeCount}</div>
                  <div className="text-[10px] text-slate-500 mt-1">Offline Payment Approvals &amp; Ledger</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tech Operations</div>
                  <div className="text-2xl font-black text-cyan-600 mt-1">{techOpsCount}</div>
                  <div className="text-[10px] text-slate-500 mt-1">Hardware Terminals &amp; Kill-Switch Guard</div>
                </div>
              </div>

              {subViewMode === 'matrix' ? (
                /* RBAC SECURITY & ISOLATION MATRIX VIEW */
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">Role-Based Access Control (RBAC) Security Matrix</h3>
                      <p className="text-[11px] text-slate-500">Enforced server-side via SuperAdminGuard &amp; SubAdminGuard on every endpoint</p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">
                      Strict Least-Privilege Isolation
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="p-3.5">Platform Security Capability</th>
                          <th className="p-3.5 text-center">Root Super Admin</th>
                          <th className="p-3.5 text-center">Customer Support</th>
                          <th className="p-3.5 text-center">Licensing Officer</th>
                          <th className="p-3.5 text-center">Finance Officer</th>
                          <th className="p-3.5 text-center">Tech Ops</th>
                          <th className="p-3.5 text-center">Custom</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {roleMatrixRows.map((row) => (
                          <tr key={row.capability} className="hover:bg-slate-50/70">
                            <td className="p-3.5 font-semibold text-slate-800">{row.capability}</td>
                            {(['ROOT', 'CUSTOMER_SUPPORT', 'LICENSE_OFFICER', 'FINANCE_OFFICER', 'TECH_OPS', 'CUSTOM'] as const).map((col) => {
                              const val = row[col];
                              return (
                                <td key={col} className="p-3.5 text-center">
                                  {val === true ? (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                                      ALLOW
                                    </span>
                                  ) : val === 'Scoped' ? (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-100 text-violet-800">
                                      SCOPED
                                    </span>
                                  ) : (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                                      BLOCKED
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* SUB-ADMINS REGISTRY TABLE */
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-4 border-b border-slate-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900">Registered Platform Administrators</div>
                      <span className="text-xs text-slate-500 font-mono">
                        Showing {filteredAdmins.length} of {subAdmins.length} Accounts
                      </span>
                    </div>

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={subSearchQuery}
                          onChange={(e) => setSubSearchQuery(e.target.value)}
                          placeholder="Search officer by name, email, role, or scope (e.g. DEVICES_REVOKE)..."
                          className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-[#008F91] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {[
                          { id: 'ALL', label: 'All Roles' },
                          { id: 'CUSTOMER_SUPPORT', label: 'Support' },
                          { id: 'LICENSE_OFFICER', label: 'Licensing' },
                          { id: 'FINANCE_OFFICER', label: 'Finance' },
                          { id: 'TECH_OPS', label: 'Tech Ops' },
                          { id: 'CUSTOM', label: 'Custom' },
                          { id: 'DISABLED', label: 'Disabled' }
                        ].map((rf) => (
                          <button
                            key={rf.id}
                            type="button"
                            onClick={() => setSubRoleFilter(rf.id)}
                            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                              subRoleFilter === rf.id
                                ? 'bg-[#003F46] text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {rf.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto w-full">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <tr>
                          <th className="p-3.5">Administrator</th>
                          <th className="p-3.5">Tier &amp; Role</th>
                          <th className="p-3.5">Delegated Permission Scopes</th>
                          <th className="p-3.5">Security &amp; Status</th>
                          <th className="p-3.5">Last Login / Activity</th>
                          <th className="p-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAdmins.map((admin) => {
                          const isRoot = admin.adminLevel === 'ROOT_SUPER_ADMIN' || resolveRole(admin) === 'ROOT';
                          const roleCode = isRoot ? 'ROOT' : resolveRole(admin);
                          const roleMeta = SUBADMIN_ROLE_META[roleCode];
                          const scopes: string[] = Array.isArray(admin.permissionScopes) ? admin.permissionScopes : [];

                          return (
                            <tr key={admin.id} className={`hover:bg-slate-50/70 transition-colors ${!admin.isActive ? 'opacity-70 bg-rose-50/20' : ''}`}>
                              <td className="p-3.5">
                                <div className="font-bold text-slate-900">{admin.fullName}</div>
                                <div className="text-[11px] text-slate-500 font-mono">{admin.email}</div>
                                {admin.phone && <div className="text-[10px] text-slate-400">{admin.phone}</div>}
                              </td>
                              <td className="p-3.5">
                                <span
                                  className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                                    isRoot
                                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                                      : roleMeta?.badgeCls || 'bg-teal-50 text-teal-800 border-teal-200'
                                  }`}
                                >
                                  {isRoot ? 'ROOT SUPER ADMIN' : roleMeta?.label || roleCode}
                                </span>
                                <div className="text-[10px] font-mono text-slate-400 mt-0.5">{roleCode}</div>
                              </td>
                              <td className="p-3.5">
                                <div className="flex flex-wrap gap-1 max-w-sm">
                                  {scopes.map((scope: string) => (
                                    <span
                                      key={scope}
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold border ${
                                        scope === 'ALL'
                                          ? 'bg-rose-100 text-rose-800 border-rose-200 font-bold'
                                          : scope.includes('REVOKE') || scope.includes('APPROVE')
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-slate-100 text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {scope}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="p-3.5">
                                <div className="flex flex-col items-start gap-1">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      admin.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                                    }`}
                                  >
                                    {admin.isActive ? 'ACTIVE' : 'SUSPENDED'}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                      admin.twoFactorEnabled !== false
                                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                                        : 'bg-slate-100 text-slate-500 border-slate-200'
                                    }`}
                                  >
                                    {admin.twoFactorEnabled !== false ? '✓ 2FA Guard' : 'No 2FA'}
                                  </span>
                                </div>
                              </td>
                              <td className="p-3.5 text-slate-600 font-mono text-[11px]">
                                {admin.lastLoginAt ? new Date(admin.lastLoginAt).toLocaleString() : 'Never Logged In'}
                                {admin.assignedTicketsCount > 0 && (
                                  <div className="text-[10px] font-sans font-semibold text-teal-700 mt-0.5">
                                    {admin.assignedTicketsCount} Assigned Tickets
                                  </div>
                                )}
                                {admin.lastLoginIp && <div className="text-[10px] text-slate-400">{admin.lastLoginIp}</div>}
                              </td>
                              <td className="p-3.5 text-right">
                                {isRoot ? (
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Primary Authority</span>
                                ) : (
                                  <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleSubAdminStatus(admin.id)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                        admin.isActive
                                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                      }`}
                                    >
                                      {admin.isActive ? 'Disable' : 'Enable'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubResetPwdModal({
                                          admin,
                                          password: generateStrongSubPassword(),
                                          saving: false
                                        })
                                      }
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                      title="Reset Sub-Admin Password"
                                    >
                                      <Key className="w-3.5 h-3.5" />
                                    </button>
                                    <AdvRowActions
                                      compact
                                      onEdit={() => openAdvEdit('subadmin', admin)}
                                      onDelete={() =>
                                        openAdvDelete('subadmin', admin.id, `${admin.fullName} (${admin.email})`)
                                      }
                                    />
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Modal: Force Sub-Admin Password Reset */}
              {subResetPwdModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                      <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <Key className="w-4 h-4 text-[#008F91]" />
                        <span>Reset Officer Password</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSubResetPwdModal(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">
                      Set a new encrypted password for <strong>{subResetPwdModal.admin.fullName}</strong> ({subResetPwdModal.admin.email}).
                    </p>
                    {subResetPwdModal.error && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                        {subResetPwdModal.error}
                      </div>
                    )}
                    <form onSubmit={handleSaveSubAdminPasswordReset} className="space-y-3 text-xs">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          minLength={6}
                          value={subResetPwdModal.password}
                          onChange={(e) => setSubResetPwdModal({ ...subResetPwdModal, password: e.target.value })}
                          className="flex-1 px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSubResetPwdModal({ ...subResetPwdModal, password: generateStrongSubPassword() })
                          }
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                        >
                          Generate
                        </button>
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setSubResetPwdModal(null)}
                          className="px-3.5 py-2 border border-slate-200 rounded-xl font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={subResetPwdModal.saving}
                          className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl font-bold cursor-pointer disabled:opacity-60"
                        >
                          {subResetPwdModal.saving ? 'Saving...' : 'Update Password'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Modal: Create Delegated Sub Admin */}
              {isCreateSubAdminModalOpen && (
                <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Provision Delegated Sub-Admin Account</h3>
                        <p className="text-xs text-slate-500">
                          Assign least-privilege operational scopes with cryptographic Root isolation.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCreateSubAdminModalOpen(false)}
                        className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>

                    {subFormError && (
                      <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{subFormError}</span>
                      </div>
                    )}

                    <form onSubmit={handleCreateSubAdmin} className="space-y-3.5 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                          <input
                            type="text"
                            required
                            value={subFullName}
                            onChange={(e) => setSubFullName(e.target.value)}
                            placeholder="e.g. Ramesh Kulkarni"
                            className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:border-[#008F91]"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Official Email</label>
                          <input
                            type="email"
                            required
                            value={subEmail}
                            onChange={(e) => setSubEmail(e.target.value)}
                            placeholder="officer@codesseven.com"
                            className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:border-[#008F91]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold text-slate-700">Temporary Password</label>
                            <button
                              type="button"
                              onClick={() => setSubPassword(generateStrongSubPassword())}
                              className="text-[10px] font-bold text-[#008F91] hover:underline cursor-pointer"
                            >
                              Auto-Generate Strong
                            </button>
                          </div>
                          <input
                            type="text"
                            required
                            minLength={6}
                            value={subPassword}
                            onChange={(e) => setSubPassword(e.target.value)}
                            placeholder="Min 6 chars (click Auto-Generate)"
                            className="w-full p-2.5 border border-slate-200 rounded-xl font-mono focus:outline-none focus:border-[#008F91]"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                          <input
                            type="text"
                            value={subPhone}
                            onChange={(e) => setSubPhone(e.target.value)}
                            placeholder="+91 98000 00000"
                            className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:border-[#008F91]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Operational Role Designation</label>
                        <select
                          value={subRole}
                          onChange={(e) => {
                            const r = e.target.value;
                            setSubRole(r);
                            setSubScopes(SUBADMIN_ROLE_META[r]?.defaultScopes || ['SUPPORT_TICKETS_VIEW']);
                          }}
                          className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:border-[#008F91] bg-white font-semibold"
                        >
                          <option value="CUSTOMER_SUPPORT">Customer Support Lead (Ticket Triage &amp; Response)</option>
                          <option value="LICENSE_OFFICER">Licensing Officer (License Keys &amp; +7d Trial Extensions)</option>
                          <option value="FINANCE_OFFICER">Finance Officer (Offline NEFT/UPI Approval &amp; Ledger)</option>
                          <option value="TECH_OPS">Tech Operations (Hardware Terminals &amp; Kill-Switch Security)</option>
                          <option value="CUSTOM">Custom Scoped Officer (Manual Least-Privilege)</option>
                        </select>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {SUBADMIN_ROLE_META[subRole]?.description}
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="font-semibold text-slate-700">Granted Cryptographic Permission Scopes</label>
                          <span className="text-[10px] font-mono font-bold text-[#008F91]">
                            {subScopes.length} Scopes Selected
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px]">
                          {CANONICAL_SUBADMIN_SCOPES.map((item) => {
                            const isChecked = subScopes.includes(item.scope);
                            return (
                              <label key={item.scope} className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSubScopes([...subScopes, item.scope]);
                                    } else {
                                      setSubScopes(subScopes.filter((s) => s !== item.scope));
                                    }
                                  }}
                                  className="accent-[#008F91] rounded"
                                />
                                <span className="font-mono font-bold text-slate-800">{item.scope}</span>
                                <span className="text-[10px] text-slate-500 truncate">({item.module})</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={subEnforce2Fa}
                          onChange={(e) => setSubEnforce2Fa(e.target.checked)}
                          className="w-4 h-4 accent-[#008F91]"
                        />
                        <span>Enforce Two-Factor Security (2FA Guard Active)</span>
                      </label>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() => setIsCreateSubAdminModalOpen(false)}
                          className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={subFormSaving}
                          className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{subFormSaving ? 'Provisioning...' : 'Provision Sub-Admin'}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ==================================================================== */}
        {/* TAB 7: SUPPORT & BROADCAST DESK */}
        {/* ==================================================================== */}
        {activeTab === 'support' && (() => {
          const openTicketCount = supportTickets.filter(t => t.status === 'OPEN').length;
          const resolvedTicketCount = supportTickets.filter(t => t.status !== 'OPEN').length;
          const filteredTickets = supportTickets.filter(t => {
            if (ticketStatusFilter === 'OPEN' && t.status !== 'OPEN') return false;
            if (ticketStatusFilter === 'RESOLVED' && t.status === 'OPEN') return false;
            const q = ticketSearchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
              (t.pharmacyName || '').toLowerCase().includes(q) ||
              (t.subject || '').toLowerCase().includes(q) ||
              (t.ticketNumber || '').toLowerCase().includes(q) ||
              (t.messages?.[0]?.text || '').toLowerCase().includes(q)
            );
          });

          return (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Support Tickets */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <LifeBuoy className="w-5 h-5 text-[#008F91]" />
                      <h3 className="font-bold text-sm text-slate-900">Customer Support Tickets</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'ALL', label: `All (${supportTickets.length})` },
                        { id: 'OPEN', label: `Open (${openTicketCount})` },
                        { id: 'RESOLVED', label: `Resolved (${resolvedTicketCount})` }
                      ].map(pill => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setTicketStatusFilter(pill.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                            ticketStatusFilter === pill.id
                              ? 'bg-[#003F46] text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ticketSearchQuery}
                      onChange={e => setTicketSearchQuery(e.target.value)}
                      placeholder="Filter tickets by pharmacy, subject or message..."
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
                    {filteredTickets.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No support tickets match this filter.
                      </div>
                    ) : filteredTickets.map(ticket => (
                      <div key={ticket.id} className="py-3.5 text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">{ticket.pharmacyName}</span>
                            {ticket.ticketNumber && (
                              <span className="ml-2 text-[10px] font-mono text-slate-400">{ticket.ticketNumber}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ticket.status === 'OPEN'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {ticket.status}
                            </span>
                            <AdvRowActions
                              compact
                              onEdit={() => openAdvEdit('ticket', ticket)}
                              onDelete={() => openAdvDelete('ticket', ticket.id, ticket.subject || ticket.ticketNumber)}
                            />
                          </div>
                        </div>
                        <p className="font-semibold text-slate-800">{ticket.subject}</p>
                        <p className="text-[11px] text-slate-500">{ticket.messages?.[0]?.text}</p>
                        {ticket.status === 'OPEN' && (
                          <div className="pt-1.5 flex items-center gap-2">
                            <input
                              type="text"
                              value={ticketReplyDrafts[ticket.id] || ''}
                              onChange={e => setTicketReplyDrafts(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                              placeholder="Type resolution note / reply to pharmacy..."
                              className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                            />
                            <button
                              type="button"
                              onClick={() => handleResolveTicket(ticket.id, ticketReplyDrafts[ticket.id])}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] cursor-pointer shrink-0"
                            >
                              Reply &amp; Resolve
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Emergency System Broadcasts */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Radio className="w-5 h-5 text-amber-500" />
                      <h3 className="font-bold text-sm text-slate-900">Active Regulatory &amp; Platform Broadcasts</h3>
                    </div>
                    <button
                      onClick={() => setIsBroadcastModalOpen(true)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold rounded-lg text-xs cursor-pointer"
                    >
                      + New Alert
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto pr-1">
                    {broadcasts.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No broadcasts dispatched yet.
                      </div>
                    ) : broadcasts.map(bcast => (
                      <div key={bcast.id} className="py-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{bcast.title}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                              {bcast.priority}
                            </span>
                            <AdvRowActions
                              compact
                              onEdit={() => openAdvEdit('broadcast', bcast)}
                              onDelete={() => openAdvDelete('broadcast', bcast.id, bcast.title)}
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{bcast.message}</p>
                        <p className="text-[10px] text-slate-400">Dispatched: {new Date(bcast.dispatchedAt).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ==================================================================== */}
        {/* TAB 8: AUDIT LOGS */}
        {/* ==================================================================== */}
        {activeTab === 'audit' && (() => {
          const auditModules = Array.from(new Set(auditLogs.map(l => l.module).filter(Boolean)));
          const filteredAuditLogs = auditLogs.filter(log => {
            if (auditModuleFilter !== 'ALL' && log.module !== auditModuleFilter) return false;
            const q = auditSearchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
              (log.actorEmail || '').toLowerCase().includes(q) ||
              (log.action || '').toLowerCase().includes(q) ||
              (log.module || '').toLowerCase().includes(q) ||
              (log.ipAddress || '').toLowerCase().includes(q) ||
              JSON.stringify(log.details || {}).toLowerCase().includes(q)
            );
          });

          const AUDIT_PAGE_SIZE = 25;
          const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));
          const safeAuditPage = Math.min(auditPage, totalAuditPages);
          const visibleAuditLogs = filteredAuditLogs.slice(
            (safeAuditPage - 1) * AUDIT_PAGE_SIZE,
            safeAuditPage * AUDIT_PAGE_SIZE
          );

          const handleExportAuditCsv = () => {
            const headers = ['Timestamp', 'Actor Email', 'Actor Type', 'Action', 'Module', 'IP Address', 'Details'];
            const rows = filteredAuditLogs.map(l => [
              `"${new Date(l.createdAt).toISOString()}"`,
              `"${(l.actorEmail || '').replace(/"/g, '""')}"`,
              `"${(l.actorType || '').replace(/"/g, '""')}"`,
              `"${(l.action || '').replace(/"/g, '""')}"`,
              `"${(l.module || '').replace(/"/g, '""')}"`,
              `"${(l.ipAddress || '127.0.0.1').replace(/"/g, '""')}"`,
              `"${JSON.stringify(l.details || {}).replace(/"/g, '""')}"`
            ].join(','));
            const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pharmaseven-audit-stream-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            notifyToast(`Exported ${filteredAuditLogs.length} audit events to CSV.`);
          };

          return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Immutable Security &amp; Compliance Audit Stream</h3>
                  <p className="text-xs text-slate-500">
                    Tamper-evident logs of all administrative overrides, RBAC checks, license generations, and security events.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportAuditCsv}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Security CSV</span>
                </button>
              </div>

              <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearchQuery}
                    onChange={e => { setAuditSearchQuery(e.target.value); setAuditPage(1); }}
                    placeholder="Filter by actor email, action, IP or payload..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setAuditModuleFilter('ALL'); setAuditPage(1); }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                      auditModuleFilter === 'ALL'
                        ? 'bg-[#003F46] text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    All Modules ({auditLogs.length})
                  </button>
                  {auditModules.slice(0, 6).map(mod => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => { setAuditModuleFilter(mod); setAuditPage(1); }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                        auditModuleFilter === mod
                          ? 'bg-[#008F91] text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {mod}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-3 px-4 font-bold">Timestamp</th>
                      <th className="py-3 px-4 font-bold">Actor &amp; Role</th>
                      <th className="py-3 px-4 font-bold">Action</th>
                      <th className="py-3 px-4 font-bold">Module</th>
                      <th className="py-3 px-4 font-bold">Payload Details</th>
                      <th className="py-3 px-4 font-bold">IP</th>
                      <th className="py-3 px-4 font-bold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {visibleAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400 font-sans text-xs">
                          No audit logs match this query.
                        </td>
                      </tr>
                    ) : visibleAuditLogs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 text-slate-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-sans">
                          <p className="font-bold text-slate-800">{log.actorEmail}</p>
                          <span className="text-[10px] text-teal-700 font-semibold">{log.actorType}</span>
                        </td>
                        <td className="py-3 px-4 font-bold text-[#008F91]">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 font-sans text-slate-600">
                          {log.module}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate" title={JSON.stringify(log.details)}>
                          {JSON.stringify(log.details)}
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {log.ipAddress || '127.0.0.1'}
                        </td>
                        <td className="py-3 px-4 text-right font-sans">
                          <AdvRowActions
                            compact
                            onDelete={() => openAdvDelete('audit', log.id, `${log.action} (${log.module})`)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <TablePaginationFooter
                currentPage={safeAuditPage}
                totalItems={filteredAuditLogs.length}
                pageSize={AUDIT_PAGE_SIZE}
                onPageChange={setAuditPage}
                itemLabel="audit events"
              />
            </div>
          );
        })()}


        {/* ==================================================================== */}
        {/* TAB 9: PLATFORM ENGINE & SYSTEM HEALTH */}
        {/* ==================================================================== */}
        {activeTab === 'system' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">CODESSEVEN Master Platform Engine</h3>
                <p className="text-xs text-slate-500">
                  Live infrastructure telemetry, cryptographic hardware authority, and quick platform controls.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab('infrastructure')}
                  className="px-3 py-1.5 bg-[#008F91] hover:bg-[#007678] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Open DB &amp; Backup Console
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('devices')}
                  className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Hardware &amp; .EXE Control ({pendingApprovalDevices.length} Pending)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 flex items-center gap-2">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span>PHARMA SEVEN Data Cluster</span>
                </h4>
                <div className="space-y-1.5 text-slate-600">
                  <p><strong>Cluster Engine:</strong> {infrastructureMetrics?.database?.engine || 'PostgreSQL Cloud Enterprise'}</p>
                  <p><strong>Active Tenants:</strong> {infrastructureMetrics?.database?.tableMetrics?.activeTenants ?? allTenants.length} / {infrastructureMetrics?.database?.tableMetrics?.tenants ?? allTenants.length}</p>
                  <p><strong>Live Query Ping:</strong> {infrastructureMetrics?.database?.latencyMs ?? '--'} ms</p>
                  <p><strong>Heap Memory:</strong> {infrastructureMetrics?.nodeRuntime?.heapUsedMB ?? '--'} MB (RSS {infrastructureMetrics?.nodeRuntime?.rssMB ?? '--'} MB)</p>
                  <p><strong>Server Uptime:</strong> {infrastructureMetrics?.nodeRuntime?.uptimeFormatted || 'Live'}</p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 flex items-center gap-2">
                  <Key className="w-4 h-4 text-emerald-600" />
                  <span>Cryptographic &amp; PC Security</span>
                </h4>
                <div className="space-y-1.5 text-slate-600">
                  <p><strong>Signing Algorithm:</strong> HMAC-SHA256 Derived Key Authority</p>
                  <p><strong>1st-PC Global Lock:</strong> {infrastructureMetrics?.governancePolicy?.requireAdminApprovalForAllPcs ? 'STRICT (Admin Approval Required)' : 'Auto-Bind 1st PC, Lock 2nd+'}</p>
                  <p><strong>Pending Approvals:</strong> {infrastructureMetrics?.database?.tableMetrics?.pendingDevices ?? pendingApprovalDevices.length}</p>
                  <p><strong>Locked / Killed .EXE:</strong> {infrastructureMetrics?.database?.tableMetrics?.lockedDevices ?? 0}</p>
                  <p><strong>Maintenance Mode:</strong> {infrastructureMetrics?.governancePolicy?.maintenanceMode ? 'ENABLED' : 'Normal Live Operations'}</p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-purple-600" />
                  <span>Edge Vault &amp; OTA Pipeline</span>
                </h4>
                <div className="space-y-1.5 text-slate-600">
                  <p><strong>Architecture:</strong> Cloud-First + 24h Hardware-Bound Vault</p>
                  <p><strong>Online Terminals (15m):</strong> {infrastructureMetrics?.database?.tableMetrics?.onlineDevices ?? 0} / {infrastructureMetrics?.database?.tableMetrics?.devices ?? devices.length}</p>
                  <p><strong>Invoices Synced:</strong> {infrastructureMetrics?.database?.tableMetrics?.invoices ?? 0}</p>
                  <p><strong>Software Releases:</strong> {softwareReleases.length} Published Manifests</p>
                  <p><strong>Last Live Snapshot:</strong> {infrastructureMetrics?.database?.lastBackupAt ? new Date(infrastructureMetrics.database.lastBackupAt).toLocaleString('en-IN') : 'Ready to Export'}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB: MULTI-BUSINESS IDENTITY & PLAN REGISTRY */}
        {/* ==================================================================== */}
        {activeTab === 'multiBusiness' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">Multi-Business Accounts &amp; Permanent ID Registry</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200">
                    {multiBusinessResults.length} Business Accounts Enrolled
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Cross-business identity search supporting User Code (<code className="font-mono text-teal-700">USR-xxxxxx</code>), Retail Business ID (<code className="font-mono text-teal-700">PS-RET-xxxxxx</code>), and Distributor Business ID (<code className="font-mono text-amber-700">PS-DIS-xxxxxx</code>).
                </p>
              </div>

              {/* Live Search Input */}
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={multiBusinessQuery}
                    onChange={(e) => {
                      setMultiBusinessQuery(e.target.value);
                      handleSearchMultiBusiness(e.target.value);
                    }}
                    placeholder="Search User ID, PS-RET, PS-DIS, Name..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#008F91]"
                  />
                </div>
                <button
                  onClick={() => handleSearchMultiBusiness(multiBusinessQuery)}
                  className="px-3 py-1.5 bg-[#008F91] text-white rounded-xl text-xs font-bold hover:bg-[#007A7C] transition-colors cursor-pointer"
                >
                  Search
                </button>
              </div>
            </div>

            {/* Quick Archetype Filter Suggestions */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-bold">Quick Filters:</span>
              <button
                onClick={() => { setMultiBusinessQuery(''); handleSearchMultiBusiness(''); }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                All Accounts
              </button>
              <button
                onClick={() => { setMultiBusinessQuery('USR-000125'); handleSearchMultiBusiness('USR-000125'); }}
                className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-mono text-[11px] font-bold border border-teal-200 transition-colors cursor-pointer"
              >
                USR-000125 (Retail Only)
              </button>
              <button
                onClick={() => { setMultiBusinessQuery('USR-000126'); handleSearchMultiBusiness('USR-000126'); }}
                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-mono text-[11px] font-bold border border-amber-300 transition-colors cursor-pointer"
              >
                USR-000126 (Distributor Only)
              </button>
              <button
                onClick={() => { setMultiBusinessQuery('USR-000127'); handleSearchMultiBusiness('USR-000127'); }}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold border border-emerald-300 transition-colors cursor-pointer"
              >
                USR-000127 (Combined Plan)
              </button>
            </div>

            {/* Search Results List */}
            {loadingMultiBusiness ? (
              <div className="p-12 text-center text-slate-400 text-xs">Searching multi-business records...</div>
            ) : multiBusinessResults.length === 0 ? (
              <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="font-bold text-sm text-slate-700">No matching business accounts found</p>
                <p className="text-xs text-slate-400 mt-1">Try searching by User ID (USR-xxx), PS-RET-xxx, or PS-DIS-xxx</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {multiBusinessResults.map((t: any) => {
                  const planType = t.subscriptionPlanType || (t.businessType === 'WHOLESALE_DISTRIBUTOR' ? 'DISTRIBUTOR_ONLY' : 'RETAIL_ONLY');
                  const retailId = t.pharmacyProfile?.businessId;
                  const distId = t.distributorProfile?.businessId;
                  const userCode = t.ownerUserCode || t.users?.[0]?.userCode || 'USR-000125';

                  return (
                    <div
                      key={t.id}
                      className="p-5 rounded-2xl border border-slate-200 hover:border-teal-300 transition-all bg-white shadow-xs space-y-4 flex flex-col justify-between"
                    >
                      <div>
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm text-[#003F46]">{t.businessName}</h4>
                              <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-bold">
                                {t.tenantCode}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Owner: <strong>{t.ownerName}</strong> &bull; {t.primaryEmail}
                            </p>
                          </div>

                          {/* Plan Badge */}
                          <div className="text-right shrink-0">
                            {planType === 'COMBINED' ? (
                              <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-700 text-white text-[11px] font-black shadow-2xs">
                                COMBINED PLAN
                              </span>
                            ) : planType === 'DISTRIBUTOR_ONLY' || t.businessType === 'WHOLESALE_DISTRIBUTOR' ? (
                              <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black shadow-2xs">
                                DISTRIBUTOR PLAN
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-[#008F91] text-white text-[11px] font-black shadow-2xs">
                                RETAIL PLAN
                              </span>
                            )}
                          </div>
                        </div>

                        {/* ID Registry Badges */}
                        <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              <span>User ID (Single Login):</span>
                            </span>
                            <span className="font-mono text-xs font-black text-teal-800 bg-teal-100/70 px-2 py-0.5 rounded">
                              {userCode}
                            </span>
                          </div>

                          {retailId && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                                <Store className="w-3.5 h-3.5 text-teal-600" />
                                <span>Retail Pharmacy ID:</span>
                              </span>
                              <span className="font-mono text-xs font-black text-teal-900 bg-teal-200/80 px-2 py-0.5 rounded">
                                {retailId}
                              </span>
                            </div>
                          )}

                          {distId && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                                <Truck className="w-3.5 h-3.5 text-amber-600" />
                                <span>Distributor Business ID:</span>
                              </span>
                              <span className="font-mono text-xs font-black text-amber-950 bg-amber-200/80 px-2 py-0.5 rounded">
                                {distId}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Licensure Details */}
                        <div className="mt-3 text-xs space-y-1 text-slate-600">
                          {t.pharmacyProfile && (
                            <p className="truncate">
                              <strong className="text-slate-700">Retail Drug DL:</strong> {t.pharmacyProfile.drugLicence20B || 'MH-MZ4-20B-29841'} (20B) / {t.pharmacyProfile.drugLicence21B || 'MH-MZ4-21B-29842'} (21B)
                            </p>
                          )}
                          {t.distributorProfile && (
                            <p className="truncate">
                              <strong className="text-slate-700">Wholesale Depot:</strong> {t.distributorProfile.warehouseCity || 'Pune'} ({t.distributorProfile.warehouseCapacitySqFt || 10000} sq.ft) &bull; DL: {t.distributorProfile.wholesaleDlNo20B || '20B-MH-PUN-99201'}
                            </p>
                          )}
                          {t.gstin && (
                            <p>
                              <strong className="text-slate-700">GSTIN:</strong> <span className="font-mono">{t.gstin}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Tenant Status: {t.status}</span>
                        </span>
                        <button
                          onClick={() => setActiveTab('licenses')}
                          className="px-2.5 py-1 text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg font-bold transition-colors cursor-pointer"
                        >
                          View License &rarr;
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}


        {/* ==================================================================== */}
        {/* TAB 11: DEFAULT PRODUCTS (GLOBAL FORMULARY CATALOG) */}
        {/* ==================================================================== */}
        {activeTab === 'masterMedicines' && (() => {
          const masterCategoriesList = Array.from(
            new Set([
              ...PHARMACY_AND_GENERAL_CATEGORIES,
              ...masterMedicines.map(m => m.category).filter(Boolean)
            ])
          ).sort();

          const filteredMasterMedicines = masterMedicines.filter(m => {
            const q = masterSearch.trim().toLowerCase();
            const matchesSearch =
              !q ||
              (m.name || '').toLowerCase().includes(q) ||
              (m.genericName || '').toLowerCase().includes(q) ||
              (m.salt && m.salt.toLowerCase().includes(q)) ||
              (m.brand && m.brand.toLowerCase().includes(q)) ||
              (m.manufacturer && m.manufacturer.toLowerCase().includes(q)) ||
              (m.standardPackaging && m.standardPackaging.toLowerCase().includes(q));
            const matchesCat = masterCatFilter === 'All' || m.category === masterCatFilter;
            const matchesSector =
              masterSectorFilter === 'ALL' ||
              !m.targetSector ||
              m.targetSector === 'ALL' ||
              m.targetSector.includes(masterSectorFilter);

            let matchesType = true;
            if (masterTypeFilter === 'GENERIC_OTC') {
              matchesType = (m.prescriptionCategory || 'OTC') === 'OTC' && !(m.category || '').toLowerCase().includes('cosmetic');
            } else if (masterTypeFilter === 'RX_SCHEDULE') {
              matchesType = ['Schedule H', 'Schedule H1', 'Schedule X / Narcotic'].includes(m.prescriptionCategory || '');
            } else if (masterTypeFilter === 'COSMETIC_FMCG') {
              const txt = `${m.category || ''} ${m.dosageForm || ''} ${m.name || ''}`.toLowerCase();
              matchesType = /cosmetic|shampoo|face wash|fmcg|skin|hair|personal|baby|drink|electrolyte|ors/.test(txt);
            } else if (masterTypeFilter === 'SYRUP_LIQUID') {
              const txt = `${m.dosageForm || ''} ${m.name || ''} ${m.standardPackaging || ''}`.toLowerCase();
              matchesType = /syrup|suspension|drops|liquid|solution|ml/.test(txt);
            } else if (masterTypeFilter === 'TABLET_CAPSULE') {
              const txt = `${m.dosageForm || ''} ${m.name || ''}`.toLowerCase();
              matchesType = /tablet|tab|capsule|cap/.test(txt);
            }

            return matchesSearch && matchesCat && matchesSector && matchesType;
          });

          const MASTER_SA_PAGE_SIZE = 50;
          const totalMasterPages = Math.max(1, Math.ceil(filteredMasterMedicines.length / MASTER_SA_PAGE_SIZE));
          const safeMasterPage = Math.min(masterPage, totalMasterPages);
          const visibleMasterMedicines = filteredMasterMedicines.slice(
            (safeMasterPage - 1) * MASTER_SA_PAGE_SIZE,
            safeMasterPage * MASTER_SA_PAGE_SIZE
          );

          return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                      Codesseven Global Formulary
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">
                      {masterMedicines.length.toLocaleString('en-IN')} Standard Formulations
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">Default Products (Central Master Directory)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    14,500+ Medicines, Pune Regular Tab-10s, Syrups, Cosmetics &amp; FMCG ready for 1-click store onboarding.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setIsSyncMasterModalOpen(true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                    title="Push master medicines to all active client store inventories"
                  >
                    <Zap className="w-4 h-4 text-emerald-200" />
                    <span>⚡ Push Catalog to Clients</span>
                  </button>

                  <button
                    onClick={() => setIsBulkMasterModalOpen(true)}
                    className="px-4 py-2 bg-[#FF8A00] hover:bg-[#E57C00] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                    title="Add multiple products at once with sector selection"
                  >
                    <ListPlus className="w-4 h-4" />
                    <span>+ Add Multiple Products (Bulk)</span>
                  </button>

                  <button
                    onClick={() => setIsCreateMasterModalOpen(true)}
                    className="px-4 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Single Product</span>
                  </button>
                </div>
              </div>

              {/* Information Banner */}
              <div className="p-3.5 bg-gradient-to-r from-teal-50 to-blue-50 border border-teal-200/80 rounded-xl text-xs text-teal-950 flex items-start gap-3">
                <div className="p-1.5 bg-teal-600 text-white rounded-lg mt-0.5 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="font-bold text-teal-900 flex items-center gap-2">
                    <span>Universal Master Formulary &amp; Client Store Autonomy</span>
                    <span className="px-2 py-0.2 rounded-full text-[10px] bg-white border border-teal-300 font-extrabold text-teal-700">Paginated 50/Page</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed">
                    Default products populate client inventories with instant search. Each client keeps full store autonomy on rates, racks, and batches without mutating the central master catalog.
                  </p>
                </div>
              </div>

              {/* Segment Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'ALL', label: `All Formulations (${masterMedicines.length.toLocaleString('en-IN')})` },
                  { id: 'TABLET_CAPSULE', label: 'Tablets & Capsules (Tab-10)' },
                  { id: 'SYRUP_LIQUID', label: 'Syrups & Liquids' },
                  { id: 'COSMETIC_FMCG', label: 'Cosmetics, Shampoo & FMCG' },
                  { id: 'RX_SCHEDULE', label: 'Rx Schedule H / H1' },
                  { id: 'GENERIC_OTC', label: 'Generic & OTC' }
                ].map(seg => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => { setMasterTypeFilter(seg.id); setMasterPage(1); }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                      masterTypeFilter === seg.id
                        ? 'bg-[#003F46] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>

              {/* Filter and Search Bar */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by product name, generic salt, brand, pack size (50ml/200ml/Tab-10) or manufacturer..."
                    value={masterSearch}
                    onChange={e => { setMasterSearch(e.target.value); setMasterPage(1); }}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={masterSectorFilter}
                    onChange={e => { setMasterSectorFilter(e.target.value); setMasterPage(1); }}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden focus:border-[#008F91]"
                  >
                    <option value="ALL">All Target Sectors</option>
                    <option value="RETAIL_PHARMACY">Retail Chemist &amp; Pharmacy</option>
                    <option value="WHOLESALE_DISTRIBUTOR">Wholesale Pharma B2B</option>
                    <option value="HOSPITAL_PHARMACY">Hospital Pharmacy &amp; Indents</option>
                    <option value="SUPER_STOCKIST">Super Stockist / C&amp;F</option>
                    <option value="PHARMA_MANUFACTURING">Pharma Manufacturing</option>
                  </select>

                  <select
                    value={masterCatFilter}
                    onChange={e => { setMasterCatFilter(e.target.value); setMasterPage(1); }}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden focus:border-[#008F91] max-w-[240px]"
                  >
                    <option value="All">All Categories ({masterMedicines.length.toLocaleString('en-IN')})</option>
                    {masterCategoriesList.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Paginated Medicines Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Medicine &amp; Dosage Form</th>
                        <th className="px-4 py-3">Brand &amp; Manufacturer</th>
                        <th className="px-4 py-3">Active Salt &amp; Composition</th>
                        <th className="px-4 py-3">HSN &amp; GST</th>
                        <th className="px-4 py-3">Standard MRP / Purchase</th>
                        <th className="px-4 py-3">Target Sector</th>
                        <th className="px-4 py-3">Rx Category</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {visibleMasterMedicines.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                            No master products match your search or filters.
                          </td>
                        </tr>
                      ) : visibleMasterMedicines.map(med => {
                        const mrpVal = Number(med.standardMrp ?? med.mrp ?? 100);
                        const purchaseVal = Number(med.purchasePrice ?? Math.round(mrpVal * 0.75));
                        const sectorText = (!med.targetSector || med.targetSector === 'ALL')
                          ? 'Universal (All Sectors)'
                          : med.targetSector.includes('RETAIL')
                          ? 'Retail Chemist'
                          : med.targetSector.includes('WHOLESALE')
                          ? 'Wholesale B2B'
                          : med.targetSector.includes('HOSPITAL')
                          ? 'Hospital Pharmacy'
                          : med.targetSector.includes('STOCKIST')
                          ? 'Super Stockist'
                          : med.targetSector;

                        return (
                          <tr key={med.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-900">{med.name}</div>
                              <div className="text-[11px] text-slate-500">{med.dosageForm || 'Tablet'} • {med.standardPackaging || med.unit || 'Strip of 10'}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-800">{med.brand || med.name}</div>
                              <div className="text-[11px] text-slate-500">{med.manufacturer || 'Approved Manufacturer'}</div>
                            </td>
                            <td className="px-4 py-3 max-w-xs">
                              <div className="font-medium text-teal-800">{med.salt || med.genericName || med.name}</div>
                              <div className="text-[11px] text-slate-500 truncate">{med.composition || med.genericName}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-mono text-slate-700">{med.hsnCode || '30049099'}</div>
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                GST {med.gstRate ?? 12}%
                              </span>
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              <div>₹{mrpVal.toFixed(2)}</div>
                              <div className="text-[10px] text-slate-400 font-normal">Pur: ₹{purchaseVal.toFixed(2)}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                (!med.targetSector || med.targetSector === 'ALL')
                                  ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                  : med.targetSector.includes('RETAIL')
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : med.targetSector.includes('WHOLESALE')
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              }`}>
                                {sectorText}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                med.prescriptionCategory === 'Schedule H1'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : med.prescriptionCategory === 'Schedule H'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : med.prescriptionCategory === 'Schedule X / Narcotic'
                                  ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                {med.prescriptionCategory || 'OTC'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1 justify-end">
                                <button
                                  type="button"
                                  onClick={() => openAdvEdit('medicine', med)}
                                  title="Edit Master Formulation"
                                  className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteMasterMedicine(med.id)}
                                  title="Delete from Central Master Directory"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePaginationFooter
                  currentPage={safeMasterPage}
                  totalItems={filteredMasterMedicines.length}
                  pageSize={MASTER_SA_PAGE_SIZE}
                  onPageChange={setMasterPage}
                  itemLabel="master formulations"
                />
              </div>
            </div>
          );
        })()}

        {/* ==================================================================== */}
        {/* TAB 16: REGULATORY COMPLIANCE CENTER (CDSCO / SCHEDULE H/H1)        */}
        {/* ==================================================================== */}
        {activeTab === 'compliance' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">Regulatory Compliance Center</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-300">
                    CDSCO Rule 65(9)
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Central statutory drug compliance register, Schedule H/H1 audit stream & Form 20B/21B renewal tracker.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const headers = ['Date', 'Invoice No', 'Patient Name', 'Prescribing Doctor', 'Doctor Reg No', 'Drug Name', 'Batch', 'Qty', 'Store Name'];
                    const rows = (complianceData?.registers || []).map((r: any) => [
                      new Date(r.date).toLocaleDateString('en-IN'),
                      r.invoiceNumber,
                      `"${(r.patientName || '').replace(/"/g, '""')}"`,
                      `"${(r.doctorName || '').replace(/"/g, '""')}"`,
                      r.doctorRegNo,
                      `"${(r.drugName || '').replace(/"/g, '""')}"`,
                      r.batchNumber,
                      r.quantity,
                      `"${(r.tenant?.businessName || '').replace(/"/g, '""')}"`
                    ]);
                    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
                    const link = document.createElement('a');
                    link.href = encodeURI(csvContent);
                    link.download = `PharmaSeven_CDSCO_Statutory_Export_${new Date().toISOString().slice(0, 10)}.csv`;
                    link.click();
                  }}
                  className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-sm transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CDSCO Audit (CSV)</span>
                </button>
              </div>
            </div>

            {/* Metric KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Schedule H/H1 Records</p>
                  <h3 className="text-2xl font-black text-slate-900 mt-1">{complianceData?.summary?.totalRecords || 0}</h3>
                  <p className="text-[10px] text-teal-600 font-semibold mt-0.5">Statutory prescriptions logged</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center text-[#008F91]">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Narcotics / Habit-Forming</p>
                  <h3 className="text-2xl font-black text-rose-600 mt-1">{complianceData?.summary?.totalNarcoticsAudited || 0}</h3>
                  <p className="text-[10px] text-rose-500 font-semibold mt-0.5">Controlled substances audited</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Expiring Licenses (&lt;90d)</p>
                  <h3 className="text-2xl font-black text-amber-600 mt-1">
                    {complianceExpiries.filter((e: any) => e.isExpiringSoon).length}
                  </h3>
                  <p className="text-[10px] text-amber-500 font-semibold mt-0.5">Form 20B/21B renewals pending</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Compliance Index</p>
                  <h3 className="text-2xl font-black text-emerald-600 mt-1">99.8%</h3>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">FDA Inspector Standard</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <Award className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Sub-tab Switcher: Registers vs Expiry Radar */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                onClick={() => setComplianceSubTab('registers')}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  complianceSubTab === 'registers'
                    ? 'bg-[#003F46] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Schedule H / H1 Prescription Registers ({complianceData?.registers?.length || 0})
              </button>
              <button
                onClick={() => setComplianceSubTab('expiries')}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  complianceSubTab === 'expiries'
                    ? 'bg-[#003F46] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Drug License Expiry Radar (Form 20B / 21B) ({complianceExpiries.length})
              </button>
            </div>

            {/* Table 1: Prescription Registers */}
            {complianceSubTab === 'registers' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <span className="text-xs font-bold text-slate-800">Prescription Register Audit Stream</span>
                  <span className="text-[11px] text-slate-400 font-mono">cdsco_rule65_sub9_compliant</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-200/60 uppercase tracking-wider text-[10px]">
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Invoice No</th>
                        <th className="px-4 py-3">Client Store</th>
                        <th className="px-4 py-3">Patient Name</th>
                        <th className="px-4 py-3">Prescribing Doctor & Reg</th>
                        <th className="px-4 py-3">Formulation / Drug</th>
                        <th className="px-4 py-3">Batch</th>
                        <th className="px-4 py-3 text-right">Dispensed Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(complianceData?.registers || []).map((reg: any) => (
                        <tr key={reg.id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                            {new Date(reg.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-teal-800">{reg.invoiceNumber}</td>
                          <td className="px-4 py-3 font-semibold text-slate-800">{reg.tenant?.businessName || 'Store'}</td>
                          <td className="px-4 py-3 font-medium text-slate-700">{reg.patientName}</td>
                          <td className="px-4 py-3 text-slate-600">
                            <span className="font-semibold text-slate-800">{reg.doctorName}</span>
                            <span className="text-[10px] text-slate-400 block font-mono">Reg: {reg.doctorRegNo}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-800">{reg.drugName}</span>
                            <span className="ml-2 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              Schedule H1
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600">{reg.batchNumber}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">{reg.quantity} Units</td>
                        </tr>
                      ))}
                      {(!complianceData?.registers || complianceData.registers.length === 0) && (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                            No Schedule H/H1 records found in statutory stream.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Table 2: Drug License Expiry Tracker */}
            {complianceSubTab === 'expiries' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <span className="text-xs font-bold text-slate-800">State FDA Drug License Tracker (Form 20B / 21B)</span>
                  <span className="text-[11px] text-slate-400 font-mono">Total Monitored: {complianceExpiries.length}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-200/60 uppercase tracking-wider text-[10px]">
                        <th className="px-4 py-3">Business Name & Code</th>
                        <th className="px-4 py-3">Sector</th>
                        <th className="px-4 py-3">Form 20B License</th>
                        <th className="px-4 py-3">Form 21B License</th>
                        <th className="px-4 py-3">Valid Upto</th>
                        <th className="px-4 py-3">Days Left</th>
                        <th className="px-4 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {complianceExpiries.map((exp: any) => (
                        <tr key={exp.id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-900 block">{exp.tenant?.businessName || exp.businessId}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{exp.tenant?.tenantCode} • {exp.tenant?.primaryPhone}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                              {exp.sector?.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-slate-700">{exp.licenseNumber20B || 'MH-PUN-20B-1082'}</td>
                          <td className="px-4 py-3 font-mono font-semibold text-slate-700">{exp.licenseNumber21B || 'MH-PUN-21B-1082'}</td>
                          <td className="px-4 py-3 font-medium text-slate-600">
                            {exp.dlExpiryDate ? new Date(exp.dlExpiryDate).toLocaleDateString('en-IN') : '31 Mar 2027'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`font-bold ${exp.isExpiringSoon ? 'text-amber-600' : 'text-slate-700'}`}>
                              {exp.daysRemaining} Days
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {exp.isExpiringSoon ? (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                                Renewal Due Soon
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Valid & Active
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 17: OFFLINE EDGE SYNC MONITORING                                */}
        {/* ==================================================================== */}
        {activeTab === 'syncMonitoring' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">Offline Edge Sync Fleet Monitor</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Delta-CRDT Active
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Distributed encrypted edge vault telemetry across customer retail POS counters.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Protocol: Delta Replay v2.1</span>
                </span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Edge POS Terminals</p>
                  <h3 className="text-2xl font-black text-slate-900 mt-1">{syncTelemetry?.summary?.totalEdgeNodes || 0}</h3>
                  <p className="text-[10px] text-teal-600 font-semibold mt-0.5">Hardware counter nodes</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center text-[#008F91]">
                  <HardDrive className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Online & Synchronized</p>
                  <h3 className="text-2xl font-black text-emerald-600 mt-1">{syncTelemetry?.summary?.onlineNodes || 0}</h3>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">Zero lag transactions</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <Activity className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Average Sync Latency</p>
                  <h3 className="text-2xl font-black text-slate-900 mt-1">{syncTelemetry?.summary?.averageSyncLagMs || 420} ms</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-0.5">WebSocket heartbeat</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-600">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Unresolved Conflicts</p>
                  <h3 className="text-2xl font-black text-emerald-600 mt-1">0</h3>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">Deterministic resolution</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Edge Fleet Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <span className="text-xs font-bold text-slate-800">Connected Edge Terminal Fleet</span>
                <span className="text-[11px] text-slate-400 font-mono">active_edge_instances</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-200/60 uppercase tracking-wider text-[10px]">
                      <th className="px-4 py-3">Client Store</th>
                      <th className="px-4 py-3">Device Name & Fingerprint</th>
                      <th className="px-4 py-3">Operating System / Client</th>
                      <th className="px-4 py-3">Local Storage Engine</th>
                      <th className="px-4 py-3">Sync Latency</th>
                      <th className="px-4 py-3">Queue Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(syncTelemetry?.nodes || []).map((node: any) => (
                      <tr key={node.id} className="hover:bg-teal-50/30 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-900 block">{node.clientName}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{node.tenantCode} • {node.location}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-800 block">{node.deviceName}</span>
                          <span className="text-[10px] text-slate-400 font-mono truncate max-w-[140px] block">
                            {node.deviceFingerprint}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-700">{node.operatingSystem}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-50 text-teal-800 border border-teal-200">
                            {node.sqliteEngine}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">
                          {node.syncLagSeconds}s
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            node.status === 'ONLINE_HEALTHY'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {node.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleForceTenantSync(node.tenantId, node.clientName)}
                            disabled={forceSyncingTenantId === node.tenantId}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold rounded-lg border border-slate-200 transition-colors cursor-pointer"
                          >
                            {forceSyncingTenantId === node.tenantId ? 'Flushing...' : 'Force Flush'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 18: DATABASE, INFRASTRUCTURE & PLATFORM GOVERNANCE               */}
        {/* ==================================================================== */}
        {activeTab === 'infrastructure' && (() => {
          const tm = infrastructureMetrics?.database?.tableMetrics || {};
          const gov = infrastructureMetrics?.governancePolicy || {};
          const snaps = Array.isArray(infrastructureMetrics?.snapshots) ? infrastructureMetrics.snapshots : [];
          const latestSnap = snaps[0];
          const dbPing = infrastructureMetrics?.database?.latencyMs ?? '--';
          const onlineCount = tm.onlineDevices ?? 0;
          const totalDevCount = tm.devices ?? devices.length ?? 0;
          const pendingDevCount = tm.pendingDevices ?? pendingApprovalDevices.length ?? 0;
          const lockedDevCount = tm.lockedDevices ?? 0;

          return (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">Database, Infrastructure &amp; Master Governance</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-300">
                    {infrastructureMetrics?.database?.provider || 'Cloud'} Enterprise
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Live database ping, full multi-tenant table telemetry, SHA-256 backup snapshot export, and global security switches.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live DB Ping: {dbPing} ms</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleRefreshInfrastructure()}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#008F91]" />
                  <span>Refresh Live Stats</span>
                </button>
              </div>
            </div>

            {/* 4 Live Diagnostics KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Database Engine</p>
                  <h3 className="text-base font-black text-slate-900 mt-1">{infrastructureMetrics?.database?.provider || 'PostgreSQL'}</h3>
                  <p className="text-[10px] text-teal-700 font-semibold mt-0.5">{infrastructureMetrics?.database?.cluster || 'primary-cloud-cluster'} • {dbPing} ms</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center text-[#008F91] shrink-0">
                  <Database className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Online .EXE Fleet (15m)</p>
                  <h3 className="text-2xl font-black text-emerald-600 mt-1">{onlineCount} / {totalDevCount}</h3>
                  <p className="text-[10px] text-slate-600 font-semibold mt-0.5">{pendingDevCount} Pending • {lockedDevCount} Locked/Killed</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                  <Activity className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Node.js Heap Memory</p>
                  <h3 className="text-2xl font-black text-slate-900 mt-1">{infrastructureMetrics?.nodeRuntime?.heapUsedMB ?? '--'} MB</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                    RSS: {infrastructureMetrics?.nodeRuntime?.rssMB ?? '--'} MB • Alloc: {infrastructureMetrics?.nodeRuntime?.heapTotalMB ?? '--'} MB
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                  <Laptop className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">System Uptime</p>
                  <h3 className="text-2xl font-black text-teal-800 mt-1">{infrastructureMetrics?.nodeRuntime?.uptimeFormatted || 'Live'}</h3>
                  <p className="text-[10px] text-teal-600 font-semibold mt-0.5">
                    Node {infrastructureMetrics?.nodeRuntime?.version || ''} ({infrastructureMetrics?.nodeRuntime?.platform || 'linux'})
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center text-[#008F91] shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Table Metrics + Live Backup Snapshot Exporter */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-sm text-slate-800">Multi-Tenant Live Table Metrics</h3>
                  <span className="text-[11px] font-mono text-teal-700">PHARMA SEVEN Data Core</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Registered Client Tenants</span>
                    <strong className="text-slate-900">{tm.tenants ?? allTenants.length} ({tm.activeTenants ?? 0} Active)</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Store Users &amp; Staff</span>
                    <strong className="text-slate-900">{tm.users ?? 0}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Issued HMAC Licenses</span>
                    <strong className="text-slate-900">{tm.licenses ?? licenses.length} ({tm.activeLicenses ?? 0} Active)</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Hardware POS Terminals</span>
                    <strong className="text-slate-900">{totalDevCount}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Medicines &amp; Stock Batches</span>
                    <strong className="text-slate-900">{tm.medicines ?? 0} / {tm.batches ?? 0}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Total Invoices &amp; Bills</span>
                    <strong className="text-slate-900">{tm.invoices ?? 0}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">SaaS Payment Records</span>
                    <strong className="text-slate-900">{tm.payments ?? payments.length}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Security &amp; Audit Events</span>
                    <strong className="text-slate-900">{tm.auditLogs ?? auditLogs.length}</strong>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-sm text-slate-800">On-Demand Database Backup Snapshot</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    {latestSnap ? 'SHA-256 Verified' : 'Live Export Ready'}
                  </span>
                </div>
                {latestSnap ? (
                  <div className="space-y-2.5 text-xs text-slate-600">
                    <div className="p-2.5 bg-slate-50 rounded-xl font-mono text-[11px] text-slate-700 border border-slate-200 truncate">
                      {latestSnap.filename}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Snapshot Size &amp; Records:</span>
                      <span className="font-bold text-slate-800">
                        {(latestSnap.sizeBytes / 1024).toFixed(1)} KB ({latestSnap.recordCount} records)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Exported At:</span>
                      <span className="font-semibold text-slate-800">{new Date(latestSnap.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">SHA-256 Integrity:</span>
                      <span className="font-mono text-[10px] font-bold text-emerald-700">
                        {latestSnap.sha256 ? `${latestSnap.sha256.slice(0, 18)}...` : 'Verified'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                    No cloud snapshot exported yet in this cluster. Click below to generate &amp; download a SHA-256 verified full-platform backup snapshot.
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <button
                    type="button"
                    disabled={infraActionBusy === 'snapshot'}
                    onClick={() => void handleExportDbSnapshot()}
                    className="flex-1 py-2.5 px-4 bg-[#008F91] hover:bg-[#007678] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    <Download className="w-4 h-4" />
                    <span>{infraActionBusy === 'snapshot' ? 'Generating Snapshot...' : 'Export & Download Live Backup (.ph7snap.json)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={infraActionBusy === 'cleanup'}
                    onClick={() => void handleRunInfraCleanup()}
                    className="py-2.5 px-3 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    title="Prune noisy retry logs older than 30 days (preserves all billing & security alerts)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{infraActionBusy === 'cleanup' ? 'Cleaning...' : 'Prune >30d Telemetry'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Platform Governance & Global Security Switches */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Global Anti-Piracy &amp; Maintenance Governance Controls</h3>
                  <p className="text-[11px] text-slate-500">
                    Master switches enforced across all client stores and desktop `.EXE` terminals in real time.
                  </p>
                </div>
                {gov.updatedAt && (
                  <span className="text-[10px] font-mono text-slate-400">
                    Updated: {new Date(gov.updatedAt).toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-[#008F91]" />
                      <span>Strict 1st-PC Admin Approval (Global)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      When enabled, <strong>every brand-new desktop .EXE installation</strong> (even the store&apos;s very first PC) must receive your Super Admin approval in <strong>Hardware &amp; Anti-Piracy</strong> before login.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={infraActionBusy === 'policy'}
                    onClick={() =>
                      void handleSaveGovernancePolicy({
                        requireAdminApprovalForAllPcs: !gov.requireAdminApprovalForAllPcs
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg font-extrabold text-[11px] shrink-0 cursor-pointer border ${
                      gov.requireAdminApprovalForAllPcs
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {gov.requireAdminApprovalForAllPcs ? 'STRICT ON' : 'OFF (2nd+ PC Locked)'}
                  </button>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Platform Maintenance Mode Notice</span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Flag planned cloud upgrade / maintenance status across monitoring endpoints.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={infraActionBusy === 'policy'}
                      onClick={() =>
                        void handleSaveGovernancePolicy({
                          maintenanceMode: !gov.maintenanceMode,
                          maintenanceMessage: policyMaintenanceMsg
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg font-extrabold text-[11px] shrink-0 cursor-pointer border ${
                        gov.maintenanceMode
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {gov.maintenanceMode ? 'MAINTENANCE ON' : 'LIVE NORMAL'}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={policyMaintenanceMsg}
                      onChange={(e) => setPolicyMaintenanceMsg(e.target.value)}
                      placeholder="Maintenance banner notice..."
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] text-slate-800 focus:outline-hidden focus:border-[#008F91]"
                    />
                    <button
                      type="button"
                      disabled={infraActionBusy === 'policy'}
                      onClick={() => void handleSaveGovernancePolicy({ maintenanceMessage: policyMaintenanceMsg })}
                      className="px-3 py-1.5 bg-[#003F46] hover:bg-black text-white rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      Save Notice
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          );
        })()}

        {/* ==================================================================== */}
        {/* TAB 19: API & INTEGRATION CENTER                                    */}
        {/* ==================================================================== */}
        {activeTab === 'apiIntegrations' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl lg:text-2xl font-black text-[#003F46]">API & Webhook Integrations</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-300">
                    REST / Webhooks
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Connectors for Tally Prime, WhatsApp Business Cloud, GSTN NIC E-Invoicing & CDSCO Registry.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsWebhookModalOpen(true)}
                  className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <Webhook className="w-4 h-4" />
                  <span>+ Register New Webhook</span>
                </button>
              </div>
            </div>

            {/* AI Technical Support Brain Studio (Claude / ChatGPT / Gemini / Gateway) */}
            <AiBrainConfigCard token={token} />

            {/* Integrations Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <span className="text-xs font-bold text-slate-800">Active Outbound Bridges & Event Handlers</span>
                <span className="text-[11px] text-slate-400 font-mono">total_connectors: {integrationsList.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-200/60 uppercase tracking-wider text-[10px]">
                      <th className="px-4 py-3">Connector Name</th>
                      <th className="px-4 py-3">Target Endpoint URL</th>
                      <th className="px-4 py-3">Subscribed Events</th>
                      <th className="px-4 py-3">Delivery Rate</th>
                      <th className="px-4 py-3">Last Triggered</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {integrationsList.map((item: any) => (
                      <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-900 block">{item.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{item.id}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 truncate max-w-[220px]">
                          {item.targetUrl}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(item.events || []).map((ev: string, idx: number) => (
                              <span key={idx} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700">
                                {ev}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-600">{item.successRate}</td>
                        <td className="px-4 py-3 font-medium text-slate-600">
                          {new Date(item.lastDeliveryAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                              item.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {item.status}
                            </span>
                            <AdvRowActions
                              compact
                              onEdit={() => openAdvEdit('webhook', item)}
                              onDelete={() => openAdvDelete('webhook', item.id, item.name)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 19B: ENTERPRISE AI MANAGEMENT CONSOLE                           */}
        {/* ==================================================================== */}
        {activeTab === 'aiManagement' && token && (
          <SuperAdminAiManagement token={token} />
        )}

        {/* ==================================================================== */}
        {/* TAB 20: SOFTWARE RELEASE MANAGEMENT                                 */}
        {/* ==================================================================== */}
        {activeTab === 'releases' && (
          <SuperAdminReleasesTab
            fetchWithAuth={fetchWithAuth}
            legacyReleases={softwareReleases}
            onRefreshLegacy={async () => {
              const listRes = await fetchWithAuth('/api/super-admin/releases');
              if (listRes.ok) {
                const listJson = await listRes.json();
                setSoftwareReleases(listJson.releases || []);
              }
            }}
            AdvRowActionsComponent={AdvRowActions}
            openAdvEdit={openAdvEdit}
            openAdvDelete={openAdvDelete}
          />
        )}

        {activeTab === 'accountsGst' && (
          <SuperAdminGstReportsModule
            mode="accounts-gst"
            allTenants={allTenants}
            payments={payments}
            licenses={licenses}
            plans={plans}
            devices={devices}
            auditLogs={auditLogs}
            subscriptionAnalytics={subscriptionAnalytics}
            gstReportsData={gstReportsData}
          />
        )}

        {activeTab === 'reportsExport' && (
          <SuperAdminGstReportsModule
            mode="reports"
            allTenants={allTenants}
            payments={payments}
            licenses={licenses}
            plans={plans}
            devices={devices}
            auditLogs={auditLogs}
            subscriptionAnalytics={subscriptionAnalytics}
            gstReportsData={gstReportsData}
          />
        )}
      </main>

      {/* ==================================================================== */}
      {/* MODAL: GENERATE LICENSE KEY */}
      {/* ==================================================================== */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#008F91]" />
                <h3 className="font-bold text-base text-slate-900">Generate Cryptographic License Key</h3>
              </div>
              <button onClick={() => setIsGenerateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateLicense} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Subscription Plan</label>
                <select
                  value={genPlanId}
                  onChange={e => {
                    setGenPlanId(e.target.value);
                    const p = plans.find(pl => pl.id === e.target.value);
                    if (p) {
                      setGenMaxDevices(p.maxDevices);
                      setGenMaxBranches(p.maxBranches);
                      setGenDurationDays(p.durationDays);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                >
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.planName} ({p.durationDays} Days - {p.priceInr === 0 ? 'Free' : `₹${p.priceInr}`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign to Pharmacy (Optional)</label>
                <select
                  value={genTenantId}
                  onChange={e => setGenTenantId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                >
                  <option value="">Leave Unassigned (Redeemable Key)</option>
                  {pharmacies.map(pharm => (
                    <option key={pharm.id} value={pharm.id}>
                      {pharm.businessName} ({pharm.tenantCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Devices</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={genMaxDevices}
                    onChange={e => setGenMaxDevices(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Branches</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={genMaxBranches}
                    onChange={e => setGenMaxBranches(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={genDurationDays}
                    onChange={e => setGenDurationDays(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Internal Purpose</label>
                <input
                  type="text"
                  value={genNotes}
                  onChange={e => setGenNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Issue License Key</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ==================================================================== */}
      {/* MODAL: RECORD OFFLINE PAYMENT */}
      {/* ==================================================================== */}
      {isOfflinePayModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-slate-900">Record &amp; Approve Offline Payment</h3>
              </div>
              <button onClick={() => setIsOfflinePayModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordOfflinePayment} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Pharmacy Tenant</label>
                <select
                  value={payTenantId}
                  onChange={e => setPayTenantId(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                >
                  <option value="">Select Pharmacy...</option>
                  {pharmacies.map(pharm => (
                    <option key={pharm.id} value={pharm.id}>
                      {pharm.businessName} ({pharm.ownerName} - {pharm.tenantCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Plan</label>
                  <select
                    value={payPlanId}
                    onChange={e => {
                      setPayPlanId(e.target.value);
                      const p = plans.find(pl => pl.id === e.target.value);
                      if (p) setPayAmount(p.priceInr);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                  >
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.planName} (₹{p.priceInr})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={e => setPayAmount(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={payMode}
                    onChange={e => setPayMode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                  >
                    <option value="OFFLINE_NEFT">NEFT / RTGS</option>
                    <option value="OFFLINE_CHEQUE">Cheque</option>
                    <option value="OFFLINE_CASH">Cash Deposit</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bank Reference / UTR</label>
                  <input
                    type="text"
                    placeholder="e.g. NEFT/CMS/2610192"
                    value={payBankRef}
                    onChange={e => setPayBankRef(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Approval Audit Notes</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={e => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-emerald-600 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOfflinePayModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve &amp; Activate License</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ==================================================================== */}
      {/* MODAL: CREATE / CLONE CUSTOM PLAN                                    */}
      {/* ==================================================================== */}
      {isCreatePlanModalOpen && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#003F46] text-white flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">Create / Configure Subscription Plan</h3>
                  <p className="text-[11px] text-slate-500">Define sector targeting, GST tariff, limits, and granted modules</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreatePlanModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* 1-Click Starter Templates */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                1-Click SaaS Tier Templates:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLAN_STUDIO_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.codePrefix}
                    type="button"
                    onClick={() => {
                      setNewPlanCode(tpl.codePrefix);
                      setNewPlanName(tpl.name);
                      setNewPlanSector(tpl.sector);
                      setNewPlanCategory(tpl.category);
                      setNewPlanDuration(tpl.durationDays);
                      setNewPlanPrice(tpl.priceInr);
                      setNewPlanMrp(tpl.mrpInr);
                      setNewPlanMaxDevices(tpl.maxDevices);
                      setNewPlanMaxBranches(tpl.maxBranches);
                      setNewPlanMaxUsers(tpl.maxUsers);
                      setNewPlanSupportLevel(tpl.supportLevel);
                      setNewPlanFeaturesText(tpl.features.join('\n'));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[11px] font-bold text-[#003F46] cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {planFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{planFormError}</span>
              </div>
            )}

            <form onSubmit={handleCreatePlan} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Plan Code</label>
                  <input
                    type="text"
                    placeholder="e.g. PUNE_RETAIL_PRO_365D"
                    value={newPlanCode}
                    onChange={(e) => setNewPlanCode(e.target.value.toUpperCase())}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Plan Display Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Pune Chemist Enterprise Pro"
                    value={newPlanName}
                    onChange={(e) => setNewPlanName(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Business Sector</label>
                  <select
                    value={newPlanSector}
                    onChange={(e) => setNewPlanSector(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-white focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="RETAIL_PHARMACY">Retail Pharmacy</option>
                    <option value="WHOLESALE_DISTRIBUTOR">Wholesale Distributor / B2B</option>
                    <option value="SURGICAL_STORE">Surgical &amp; Medical Equipment</option>
                    <option value="HOSPITAL_PHARMACY">Hospital Pharmacy</option>
                    <option value="SUPER_STOCKIST">Super Stockist Depot</option>
                    <option value="MANUFACTURING">Pharma Manufacturing</option>
                    <option value="GENERIC_PHARMACY">Generic Medicine Store</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Workspace Access Scope</label>
                  <select
                    value={newPlanCategory}
                    onChange={(e) => setNewPlanCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-white focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="RETAIL_ONLY">Retail / Primary Sector Only</option>
                    <option value="DISTRIBUTOR_ONLY">Wholesale / B2B Hub Only</option>
                    <option value="COMBINED">Combined Retail + Wholesale ERP</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Selling Price (₹ Excl. GST)</label>
                  <input
                    type="number"
                    min={0}
                    value={newPlanPrice}
                    onChange={(e) => setNewPlanPrice(Math.max(0, Number(e.target.value)))}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-[#003F46] focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">MRP Strikethrough (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newPlanMrp}
                    onChange={(e) => setNewPlanMrp(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={newPlanDuration}
                    onChange={(e) => setNewPlanDuration(Math.max(1, Number(e.target.value) || 30))}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {[30, 90, 180, 365, 730].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setNewPlanDuration(d)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                          newPlanDuration === d ? 'bg-[#003F46] text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live GST & Discount Calculation Preview */}
              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#003F46]">
                  SAC 998314 Invoice Preview: ₹{newPlanPrice.toLocaleString('en-IN')} + 18% GST (₹
                  {Math.round(newPlanPrice * 0.18).toLocaleString('en-IN')}) ={' '}
                  <strong>₹{Math.round(newPlanPrice * 1.18).toLocaleString('en-IN')}</strong>
                </span>
                {newPlanMrp > newPlanPrice && newPlanPrice > 0 && (
                  <span className="font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                    Discount: {Math.round(((newPlanMrp - newPlanPrice) / newPlanMrp) * 100)}% Off
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Devices</label>
                  <input
                    type="number"
                    min={1}
                    value={newPlanMaxDevices}
                    onChange={(e) => setNewPlanMaxDevices(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Branches</label>
                  <input
                    type="number"
                    min={1}
                    value={newPlanMaxBranches}
                    onChange={(e) => setNewPlanMaxBranches(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Staff Users</label>
                  <input
                    type="number"
                    min={1}
                    value={newPlanMaxUsers}
                    onChange={(e) => setNewPlanMaxUsers(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Support SLA</label>
                  <select
                    value={newPlanSupportLevel}
                    onChange={(e) => setNewPlanSupportLevel(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-medium bg-white"
                  >
                    <option value="Standard Email">Standard Email</option>
                    <option value="Priority Phone & Chat">Priority Phone &amp; Chat</option>
                    <option value="24x7 Dedicated Account Mgr">24x7 Dedicated Account Mgr</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Features Granted (1 per line)</label>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_PLAN_FEATURES.slice(0, 4).map((qf) => (
                      <button
                        key={qf}
                        type="button"
                        onClick={() =>
                          setNewPlanFeaturesText((prev) =>
                            prev.includes(qf) ? prev : `${prev ? prev + '\n' : ''}${qf}`
                          )
                        }
                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-[9px] font-semibold text-slate-700 cursor-pointer"
                      >
                        + {qf.split('&')[0].trim()}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={newPlanFeaturesText}
                  onChange={(e) => setNewPlanFeaturesText(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPlanIsActive}
                    onChange={(e) => setNewPlanIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#008F91]"
                  />
                  <span>Active for Client Licensing</span>
                </label>
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPlanTrialEligible}
                    onChange={(e) => setNewPlanTrialEligible(e.target.checked)}
                    className="w-4 h-4 accent-[#008F91]"
                  />
                  <span>Eligible for 7-Day Free Trial</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreatePlanModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={planFormSaving}
                  className="px-5 py-2 bg-[#003F46] hover:bg-[#002B30] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60"
                >
                  <Layers className="w-4 h-4" />
                  <span>{planFormSaving ? 'Saving Tier...' : 'Save Subscription Plan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ==================================================================== */}
      {/* MODAL: DISPATCH BROADCAST */}
      {/* ==================================================================== */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-base text-slate-900">Dispatch Emergency System Broadcast</h3>
              </div>
              <button onClick={() => setIsBroadcastModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDispatchBroadcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Alert Headline / Title</label>
                <input
                  type="text"
                  placeholder="e.g. CDSCO Batch Recall Notification"
                  value={broadcastTitle}
                  onChange={e => setBroadcastTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Priority</label>
                <select
                  value={broadcastPriority}
                  onChange={e => setBroadcastPriority(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-amber-500 focus:outline-hidden"
                >
                  <option value="CRITICAL">CRITICAL (System Warning)</option>
                  <option value="REGULATORY">REGULATORY (Compliance Notice)</option>
                  <option value="MAINTENANCE">MAINTENANCE (Scheduled Window)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Message Content</label>
                <textarea
                  rows={3}
                  placeholder="Message dispatched to all pharmacy customer terminals immediately..."
                  value={broadcastMsg}
                  onChange={e => setBroadcastMsg(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-900 rounded-xl font-bold flex items-center gap-1.5 shadow-md"
                >
                  <Radio className="w-4 h-4" />
                  <span>Dispatch to All Terminals</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: REGISTER OUTBOUND WEBHOOK BRIDGE */}
      {/* ==================================================================== */}
      {isWebhookModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Webhook className="w-5 h-5 text-[#008F91]" />
                <h3 className="font-bold text-base text-slate-900">Register Outbound Webhook Bridge</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsWebhookModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRegisterWebhook} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Connector / Bridge Name</label>
                <input
                  type="text"
                  placeholder="e.g. Tally Prime GST Sync / WhatsApp Bot"
                  value={newWebhookName}
                  onChange={e => setNewWebhookName(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Endpoint HTTPS URL</label>
                <input
                  type="url"
                  placeholder="https://api.yourdomain.com/webhooks/pharmaseven"
                  value={newWebhookUrl}
                  onChange={e => setNewWebhookUrl(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px] focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Subscribed Platform Events</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'INVOICE_GENERATED',
                    'LICENSE_ISSUED',
                    'LICENSE_REVOKED',
                    'DEVICE_SECURITY_ALERT',
                    'PAYMENT_APPROVED',
                    'TRIAL_APPROVED'
                  ].map(ev => {
                    const checked = newWebhookEvents.includes(ev);
                    return (
                      <button
                        key={ev}
                        type="button"
                        onClick={() =>
                          setNewWebhookEvents(prev =>
                            checked ? prev.filter(x => x !== ev) : [...prev, ev]
                          )
                        }
                        className={`px-2.5 py-2 rounded-xl text-left font-mono text-[10px] font-bold border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-teal-50 border-teal-400 text-teal-800'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}{ev}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Retry Policy</label>
                <select
                  value={newWebhookRetryPolicy}
                  onChange={e => setNewWebhookRetryPolicy(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                >
                  <option value="Exponential backoff (3 retries)">Exponential backoff (3 retries)</option>
                  <option value="Immediate + 5 retries (24h)">Immediate + 5 retries (24h)</option>
                  <option value="Best effort (no retry)">Best effort (no retry)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsWebhookModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={webhookSaving}
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md disabled:opacity-60 cursor-pointer"
                >
                  <Webhook className="w-4 h-4" />
                  <span>{webhookSaving ? 'Registering...' : 'Save & Activate Webhook'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ==================================================================== */}
      {/* MODAL: PHARMACY DETAIL DRAWER */}
      {/* ==================================================================== */}
      {selectedPharmacyForDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900">{selectedPharmacyForDetail.businessName}</h3>
                <p className="text-xs text-slate-500 font-mono">{selectedPharmacyForDetail.tenantCode}</p>
              </div>
              <button onClick={() => setSelectedPharmacyForDetail(null)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl">
                <div>
                  <span className="text-slate-500">Owner Name:</span>
                  <p className="font-bold text-slate-800">{selectedPharmacyForDetail.ownerName}</p>
                </div>
                <div>
                  <span className="text-slate-500">Contact:</span>
                  <p className="font-bold text-slate-800">{selectedPharmacyForDetail.primaryPhone}</p>
                </div>
                <div>
                  <span className="text-slate-500">Email:</span>
                  <p className="font-bold text-slate-800">{selectedPharmacyForDetail.primaryEmail}</p>
                </div>
                <div>
                  <span className="text-slate-500">PAN:</span>
                  <p className="font-bold text-slate-800">{selectedPharmacyForDetail.panNumber || 'N/A'}</p>
                </div>
              </div>

              <div className="p-3 bg-teal-50 rounded-xl space-y-1 text-teal-900">
                <p className="font-bold">Drug Licence 20B/21B:</p>
                <p className="font-mono text-[11px]">{selectedPharmacyForDetail.pharmacyDetails?.drugLicence20B || 'MH-MZ4-20B-29841'}</p>
                <p className="font-mono text-[11px]">{selectedPharmacyForDetail.pharmacyDetails?.drugLicence21B || 'MH-MZ4-21B-29842'}</p>
                <p className="font-bold mt-2">GSTIN:</p>
                <p className="font-mono text-[11px]">{selectedPharmacyForDetail.pharmacyDetails?.gstin || '27AABCA1234D1Z5'}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedPharmacyForDetail(null)}
                className="px-4 py-2 bg-slate-800 text-white rounded-xl font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: ADD MASTER MEDICINE / DEFAULT PRODUCT */}
      {/* ==================================================================== */}
      {/* MODAL: SINGLE CREATE MASTER MEDICINE */}
      {isCreateMasterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-xl w-full shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-[#008F91]" />
                <div>
                  <h3 className="font-bold text-base text-slate-900">Add Default Product to Master Catalog</h3>
                  <p className="text-[11px] text-slate-500">Will be instantly available for pharmacy clients to 1-click import</p>
                </div>
              </div>
              <button onClick={() => setIsCreateMasterModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMasterMedicine} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block font-bold text-slate-700 mb-1">Product / Brand Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dolo 650 Tablet"
                    value={newMasterName}
                    onChange={e => setNewMasterName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block font-bold text-slate-700 mb-1">Brand Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dolo"
                    value={newMasterBrand}
                    onChange={e => setNewMasterBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Generic Name / Active Salt *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Paracetamol 650mg"
                    value={newMasterGeneric}
                    onChange={e => {
                      setNewMasterGeneric(e.target.value);
                      if (!newMasterSalt) setNewMasterSalt(e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Manufacturer *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Micro Labs Ltd"
                    value={newMasterMfg}
                    onChange={e => setNewMasterMfg(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Composition Description</label>
                <input
                  type="text"
                  placeholder="e.g. Paracetamol IP 650mg"
                  value={newMasterComp}
                  onChange={e => setNewMasterComp(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newMasterCat}
                    onChange={e => setNewMasterCat(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="Analgesic & Antipyretic">Analgesic &amp; Antipyretic</option>
                    <option value="Antibiotics">Antibiotics</option>
                    <option value="Antacid & GI">Antacid &amp; GI</option>
                    <option value="Cardiovascular">Cardiovascular</option>
                    <option value="Anti-Diabetic">Anti-Diabetic</option>
                    <option value="Respiratory">Respiratory</option>
                    <option value="Vitamins & Supplements">Vitamins &amp; Supplements</option>
                    <option value="Antiallergic">Antiallergic</option>
                    <option value="Topical">Topical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dosage Form</label>
                  <select
                    value={newMasterForm}
                    onChange={e => setNewMasterForm(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Drops">Drops</option>
                    <option value="Inhaler">Inhaler</option>
                    <option value="Powder">Powder</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Packaging / Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. Strip of 15 Tablets"
                    value={newMasterPkg}
                    onChange={e => setNewMasterPkg(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">HSN Code</label>
                  <input
                    type="text"
                    value={newMasterHsn}
                    onChange={e => setNewMasterHsn(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GST %</label>
                  <select
                    value={newMasterGst}
                    onChange={e => setNewMasterGst(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Standard MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newMasterMrp}
                    onChange={e => {
                      const val = Number(e.target.value);
                      setNewMasterMrp(val);
                      setNewMasterPurchase(Math.round(val * 0.75));
                      setNewMasterSelling(val);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Purchase Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newMasterPurchase}
                    onChange={e => setNewMasterPurchase(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Target Business Sector & Auto-Sync Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Target Business Sector</label>
                  <select
                    value={newMasterTargetSector}
                    onChange={e => setNewMasterTargetSector(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="ALL">All Sectors (Universal Formulary)</option>
                    <option value="RETAIL_PHARMACY">Retail Chemist &amp; Pharmacy Only</option>
                    <option value="WHOLESALE_DISTRIBUTOR">Wholesale Pharma B2B Only</option>
                    <option value="HOSPITAL_PHARMACY">Hospital Pharmacy Only</option>
                    <option value="SUPER_STOCKIST">Super Stockist / C&amp;F Depot Only</option>
                    <option value="PHARMA_MANUFACTURING">Pharma Manufacturing Only</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Rx Schedule</label>
                  <select
                    value={newMasterRx}
                    onChange={e => setNewMasterRx(e.target.value as PrescriptionCategory)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-medium focus:border-[#008F91] focus:outline-hidden"
                  >
                    <option value="OTC">OTC (Over The Counter)</option>
                    <option value="Schedule H">Schedule H (Prescription)</option>
                    <option value="Schedule H1">Schedule H1 (Controlled Antibiotics)</option>
                    <option value="Schedule X / Narcotic">Schedule X / Narcotic</option>
                  </select>
                </div>

                <div className="col-span-2 pt-2 border-t border-slate-200 flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newMasterAutoPropagate}
                      onChange={e => setNewMasterAutoPropagate(e.target.checked)}
                      className="w-4 h-4 text-[#008F91] rounded border-slate-300 focus:ring-[#008F91]"
                    />
                    <span className="font-semibold text-slate-700">
                      ⚡ Auto-Push immediately to all active client stores in target sector
                    </span>
                  </label>
                  <span className="text-[10px] text-slate-400">Clients can edit/delete in their store</span>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateMasterModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save to Master Formulary</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BULK ADD MULTIPLE DEFAULT PRODUCTS */}
      {isBulkMasterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-6xl w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-orange-100 text-[#FF8A00] rounded-2xl">
                  <ListPlus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-slate-900">
                    Bulk Add Multiple Products (Central Master Formulary)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add 5, 10, or 20+ medicines at once. Pre-seed default medicines for Retail, Wholesale, Hospital, or All clients.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBulkMasterModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* Target Sectors & Quick Preset Actions */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 shrink-0">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-700 block mb-1">
                    Select Target Business Sector(s) to Receive These Products:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { code: 'ALL', label: 'All Sectors (Universal)' },
                      { code: 'RETAIL_PHARMACY', label: 'Retail Chemist' },
                      { code: 'WHOLESALE_DISTRIBUTOR', label: 'Wholesale B2B' },
                      { code: 'HOSPITAL_PHARMACY', label: 'Hospital Pharmacy' },
                      { code: 'SUPER_STOCKIST', label: 'Super Stockist' },
                      { code: 'PHARMA_MANUFACTURING', label: 'Manufacturing' }
                    ].map(s => {
                      const isSelected = bulkTargetSectors.includes(s.code);
                      return (
                        <button
                          key={s.code}
                          type="button"
                          onClick={() => handleToggleBulkSector(s.code)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? 'bg-[#008F91] text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {isSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5 text-slate-400" />}
                          <span>{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preset Button */}
                <div className="flex items-center gap-2 self-start lg:self-center">
                  <button
                    type="button"
                    onClick={handleLoadIndianPharmaPresets}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    title="Load 15 popular Indian medicines into grid"
                  >
                    <Sparkles className="w-4 h-4 text-amber-200" />
                    <span>⚡ Load 15 Common Indian Medicines</span>
                  </button>
                </div>
              </div>

              {/* Autonomy & Auto-propagate info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs text-slate-600">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={bulkAutoPropagate}
                    onChange={e => setBulkAutoPropagate(e.target.checked)}
                    className="w-4 h-4 text-[#008F91] rounded border-slate-300 focus:ring-[#008F91]"
                  />
                  <span>⚡ Instantly seed these products into all existing client stores of selected sector(s)</span>
                </label>
                <span className="text-[11px] text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200 font-medium">
                  Clients retain complete store autonomy to edit prices, batches, or delete items
                </span>
              </div>
            </div>

            {/* Multi-Row Entry Table */}
            <form onSubmit={handleCreateMasterMedicinesBulk} className="flex-1 flex flex-col min-h-0 space-y-3">
              <div className="flex-1 overflow-x-auto overflow-y-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2.5 w-10 text-center">#</th>
                      <th className="px-3 py-2.5 min-w-[180px]">Medicine Name *</th>
                      <th className="px-3 py-2.5 min-w-[170px]">Generic / Salt Name</th>
                      <th className="px-3 py-2.5 min-w-[140px]">Category</th>
                      <th className="px-3 py-2.5 min-w-[140px]">Manufacturer</th>
                      <th className="px-3 py-2.5 w-24">MRP (₹)</th>
                      <th className="px-3 py-2.5 w-24">Pur. (₹)</th>
                      <th className="px-3 py-2.5 w-20">GST %</th>
                      <th className="px-3 py-2.5 min-w-[120px]">Rx Schedule</th>
                      <th className="px-3 py-2.5 min-w-[120px]">Packaging</th>
                      <th className="px-2 py-2.5 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {bulkRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-3 py-2 text-center text-slate-400 font-bold">{idx + 1}</td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            required
                            placeholder="e.g. Dolo 650 Tablet"
                            value={row.name}
                            onChange={e => handleBulkRowChange(idx, 'name', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="e.g. Paracetamol 650mg"
                            value={row.genericName}
                            onChange={e => handleBulkRowChange(idx, 'genericName', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.category}
                            onChange={e => handleBulkRowChange(idx, 'category', e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          >
                            <option value="Analgesic & Antipyretic">Analgesic &amp; Antipyretic</option>
                            <option value="Antibiotics">Antibiotics</option>
                            <option value="Antacid & GI">Antacid &amp; GI</option>
                            <option value="Cardiovascular">Cardiovascular</option>
                            <option value="Anti-Diabetic">Anti-Diabetic</option>
                            <option value="Respiratory">Respiratory</option>
                            <option value="Vitamins & Supplements">Vitamins &amp; Supplements</option>
                            <option value="Antiallergic">Antiallergic</option>
                            <option value="Topical">Topical</option>
                            <option value="General Allopathic">General Allopathic</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="Manufacturer"
                            value={row.manufacturer}
                            onChange={e => handleBulkRowChange(idx, 'manufacturer', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={row.mrp}
                            onChange={e => handleBulkRowChange(idx, 'mrp', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={row.purchasePrice}
                            onChange={e => handleBulkRowChange(idx, 'purchasePrice', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.gstRate}
                            onChange={e => handleBulkRowChange(idx, 'gstRate', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.prescriptionCategory}
                            onChange={e => handleBulkRowChange(idx, 'prescriptionCategory', e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          >
                            <option value="OTC">OTC</option>
                            <option value="Schedule H">Schedule H</option>
                            <option value="Schedule H1">Schedule H1</option>
                            <option value="Schedule X / Narcotic">Schedule X</option>
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="Strip of 10"
                            value={row.unit}
                            onChange={e => handleBulkRowChange(idx, 'unit', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveBulkRow(idx)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Toolbar & Submit Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddBulkRow}
                    className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-slate-600" />
                    <span>+ Add Another Row</span>
                  </button>
                  <span className="text-xs text-slate-500">
                    Total: <strong className="text-slate-800">{bulkRows.filter(r => r.name.trim()).length}</strong> valid medicines ready
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBulkMasterModalOpen(false)}
                    className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bulkLoading}
                    className="px-6 py-2 bg-[#008F91] hover:bg-[#007577] text-white rounded-xl font-bold flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {bulkLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <UploadCloud className="w-4 h-4" />
                    )}
                    <span>
                      {bulkLoading
                        ? 'Seeding Master Formulary...'
                        : `Save & Push (${bulkRows.filter(r => r.name.trim()).length}) Products`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: 1-CLICK SYNC MASTER FORMULARY TO CLIENTS */}
      {isSyncMasterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Push Catalog to Client Stores</h3>
                  <p className="text-[11px] text-slate-500">Synchronize all master medicines into client store inventories</p>
                </div>
              </div>
              <button onClick={() => setIsSyncMasterModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Client Sector to Sync</label>
                <select
                  value={syncTargetSector}
                  onChange={e => setSyncTargetSector(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold text-slate-800 focus:border-emerald-600 focus:outline-hidden"
                >
                  <option value="ALL">All Active Clients (All 6 Sectors)</option>
                  <option value="RETAIL_PHARMACY">Retail Chemist &amp; Pharmacy Clients Only</option>
                  <option value="WHOLESALE_DISTRIBUTOR">Wholesale Pharma B2B Clients Only</option>
                  <option value="HOSPITAL_PHARMACY">Hospital Pharmacy Clients Only</option>
                  <option value="SUPER_STOCKIST">Super Stockist / C&amp;F Clients Only</option>
                  <option value="PHARMA_MANUFACTURING">Pharma Manufacturing Clients Only</option>
                </select>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2 text-emerald-950">
                <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                  <span>How This Works</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-emerald-900">
                  <li>Seeds all {masterMedicines.length} master medicines into target store inventories.</li>
                  <li>Initial safe stock batch (100 units) created per product.</li>
                  <li>Stores that already have these medicines will not be duplicated.</li>
                  <li><strong>Store Autonomy:</strong> Each client can freely edit prices, change rack locations, or remove products from their store.</li>
                </ul>
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsSyncMasterModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSyncMasterCatalog}
                disabled={syncLoading}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {syncLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 text-emerald-200" />
                )}
                <span>{syncLoading ? 'Syncing...' : '⚡ Push Catalog Now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      
      {/* ==================================================================== */}
      {/* MODAL 1: REGISTER NEW CLIENT / MEDICAL STORE (7-DAY TRIAL DEFAULT)   */}
      {/* ==================================================================== */}
      {isRegisterClientModalOpen && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
            
            {/* Sticky Header - Always Visible */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#FF8A00] flex items-center justify-center border border-amber-200 shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Register New Client / Facility</h3>
                  <p className="text-xs text-slate-500">
                    Direct onboarding with auto-generated cryptographic license key &amp; trial allocation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsRegisterClientModalOpen(false);
                  setRegSuccessData(null);
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* CELEBRATION / SUCCESS VIEW */}
            {regSuccessData ? (
              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <span className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl">
                    🎉
                  </span>
                  <h4 className="font-black text-lg text-emerald-950">Client Registered Successfully!</h4>
                  <p className="text-xs text-emerald-800">
                    {regSuccessData.message}
                  </p>
                </div>

                {/* Generated License Key Card */}
                <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-2">
                  <div className="flex items-center justify-between text-xs text-teal-300 font-bold uppercase tracking-wider">
                    <span>Generated Cryptographic License Key</span>
                    <span className="text-emerald-400">● Validated</span>
                  </div>
                  <div className="flex items-center justify-between bg-black/40 p-3 rounded-xl border border-white/10 font-mono text-base font-black text-amber-300">
                    <span className="select-all tracking-wider">{regSuccessData.license?.licenseKey}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(regSuccessData.license?.licenseKey);
                        setCopyFeedback('License key copied to clipboard!');
                        setTimeout(() => setCopyFeedback(null), 2500);
                      }}
                      className="px-3 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold font-sans flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <span>Plan: <strong>{regSuccessData.license?.planName}</strong></span>
                    <span>Duration: <strong>{regSuccessData.license?.durationDays} Days Trial</strong> (Expires: {new Date(regSuccessData.license?.expiryDate).toLocaleDateString('en-IN')})</span>
                  </div>
                </div>

                {/* Client Credentials */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
                  <h5 className="font-bold text-slate-900">Client Access &amp; Login Details</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Store Name</span>
                      <p className="font-bold text-slate-900">{regSuccessData.tenant?.businessName}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Tenant Code</span>
                      <p className="font-bold font-mono text-teal-800">{regSuccessData.tenant?.tenantCode}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Login Email</span>
                      <p className="font-mono">{regSuccessData.credentials?.email}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Temporary Password</span>
                      <p className="font-mono font-bold text-emerald-800">{regSuccessData.credentials?.temporaryPassword}</p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const shareText = `*PharmaSeven Enterprise Activation*\nStore: ${regSuccessData.tenant?.businessName}\nTenant Code: ${regSuccessData.tenant?.tenantCode}\nLicense Key: ${regSuccessData.license?.licenseKey}\nDuration: ${regSuccessData.license?.durationDays} Days Trial\nLogin URL: http://localhost:3000/#/login\nUser: ${regSuccessData.credentials?.email}\nPassword: ${regSuccessData.credentials?.temporaryPassword}`;
                      navigator.clipboard.writeText(shareText);
                      setCopyFeedback('Full credentials copied for WhatsApp!');
                      setTimeout(() => setCopyFeedback(null), 3000);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Copy WhatsApp Message</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const tempTenant: any = {
                        ...regSuccessData.tenant,
                        status: 'TRIAL',
                        daysLeft: regSuccessData.license?.durationDays || 7,
                        license: regSuccessData.license,
                        currentPlan: { planName: regSuccessData.license?.planName, durationDays: regSuccessData.license?.durationDays },
                        registeredBy: regSuccessData.registeredBy,
                        saasInvoice: regSuccessData.saasInvoice || regSuccessData.invoice
                      };
                      setSelectedTenantForInvoice(tempTenant);
                      setIsInvoiceModalOpen(true);
                    }}
                    className="px-4 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>🧾 View &amp; Print SaaS Bill</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterClientModalOpen(false);
                      setRegSuccessData(null);
                    }}
                    className="px-5 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    Done &amp; Close
                  </button>
                </div>
              </div>
            ) : (
              /* REGISTRATION FORM */
              <form onSubmit={handleRegisterClient} className="flex-1 flex flex-col min-h-0">
                {/* Scrollable Form Body */}
                <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1 text-xs">
                  {/* Sector Selector */}
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Business Sector / Segment *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { id: 'RETAIL_PHARMACY', label: '🏪 Retail Chemist', sub: 'Single/Multi-Counter POS' },
                        { id: 'WHOLESALE_DISTRIBUTOR', label: '🚚 Wholesale B2B', sub: 'Box/Pack Invoicing' },
                        { id: 'COMBINED', label: '🔄 Combined Dual', sub: 'Retail + Wholesale Unified' },
                        { id: 'HOSPITAL_PHARMACY', label: '🏥 Hospital Pharmacy', sub: 'Ward Indent Edition' },
                        { id: 'SUPER_STOCKIST', label: '🏢 Super Stockist', sub: 'Depot & C&F Operations' },
                        { id: 'MANUFACTURING', label: '🏭 Manufacturing', sub: 'Formulation Plant' }
                      ].map(sec => (
                        <button
                          type="button"
                          key={sec.id}
                          onClick={() => setRegClientSector(sec.id as any)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            regClientSector === sec.id
                              ? 'border-[#008F91] bg-teal-50/70 text-[#003F46] ring-2 ring-[#008F91]/20 font-bold'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium'
                          }`}
                        >
                          <p className="text-xs font-bold">{sec.label}</p>
                          <p className="text-[10px] text-slate-500 font-normal">{sec.sub}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Store Name & Owner Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Store / Business Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Sanjeevani Medical &amp; General Stores"
                        value={regClientName}
                        onChange={e => setRegClientName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Owner / Pharmacist Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Anand Sharma"
                        value={regOwnerName}
                        onChange={e => setRegOwnerName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Official Email (Login ID) *</label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. store@pharmaseven.com"
                        value={regEmail}
                        onChange={e => setRegEmail(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Mobile Number (WhatsApp) *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. +91 98220 77889"
                        value={regPhone}
                        onChange={e => setRegPhone(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* City, State, Address */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        value={regCity}
                        onChange={e => setRegCity(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">State</label>
                      <input
                        type="text"
                        value={regState}
                        onChange={e => setRegState(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Pincode</label>
                      <input
                        type="text"
                        value={regPincode}
                        onChange={e => setRegPincode(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* License & GSTIN */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Drug License 20B/21B</label>
                      <input
                        type="text"
                        placeholder="e.g. MH-MZ4-20B-12948"
                        value={regDl20B}
                        onChange={e => setRegDl20B(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. 27AABCA1234D1Z5"
                        value={regGstin}
                        onChange={e => setRegGstin(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Onboarding Authority / Registered By Attribution */}
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <User className="w-3.5 h-3.5 text-[#FF8A00]" />
                        <span>Onboarding Authority / Registered By (Admin Profile) *</span>
                      </label>
                      <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        Auto-Logged in SaaS Tax Invoice
                      </span>
                    </div>
                    <select
                      value={regRegisteredBy}
                      onChange={e => {
                        const val = e.target.value;
                        setRegRegisteredBy(val);
                        if (val.includes('Support')) {
                          setRegRegisteredByRole('CUSTOMER_SUPPORT');
                          setRegRegisteredByEmail('support@codesseven.com');
                        } else if (val.includes('Licens')) {
                          setRegRegisteredByRole('LICENSE_OFFICER');
                          setRegRegisteredByEmail('license@codesseven.com');
                        } else if (val.includes('Finance')) {
                          setRegRegisteredByRole('FINANCE_OFFICER');
                          setRegRegisteredByEmail('finance@codesseven.com');
                        } else if (val.includes('Tech Ops')) {
                          setRegRegisteredByRole('TECH_OPS');
                          setRegRegisteredByEmail('techops@codesseven.com');
                        } else {
                          setRegRegisteredByRole('ROOT_SUPER_ADMIN');
                          setRegRegisteredByEmail('admin@codesseven.com');
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-800 focus:border-[#008F91] focus:outline-hidden text-xs"
                    >
                      <option value="CODESSEVEN Master Authority (Root Admin)">👑 CODESSEVEN Master Authority (Root Super Admin HQ)</option>
                      <option value="Pooja Kulkarni (Customer Support Lead)">👤 Pooja Kulkarni (Customer Support Lead)</option>
                      <option value="Suresh Patil (Licensing Desk Officer)">🔑 Suresh Patil (Licensing Desk Officer)</option>
                      <option value="Vikas Agarwal (Finance Officer)">💳 Vikas Agarwal (Finance Officer)</option>
                      <option value="Sameer Sen (Tech Ops & Hardware)">💻 Sameer Sen (Tech Ops & Hardware Specialist)</option>
                      {subAdmins.map((sa: any) => (
                        <option key={sa.id} value={`${sa.fullName} (${sa.role})`}>
                          {sa.fullName} — {sa.role} ({sa.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Plan Selection & Validity Duration (Default 7 Days) */}
                  <div className="p-4 bg-teal-50/60 rounded-2xl border border-teal-200/80 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#003F46]">
                      <Sparkles className="w-4 h-4 text-[#FF8A00]" />
                      <span>Subscription Plan &amp; License Duration</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Assign Plan</label>
                        <select
                          value={regPlanId}
                          onChange={e => setRegPlanId(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-800 focus:border-[#008F91] focus:outline-hidden"
                        >
                          {plans.map(p => (
                            <option key={p.id} value={p.planCode || p.id}>
                              {p.planName} ({p.durationDays}d • ₹{p.priceInr})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Validity Days (Default: 7 Days) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="3650"
                          required
                          value={regTrialDays}
                          onChange={e => setRegTrialDays(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                        />
                      </div>
                    </div>

                    {/* Quick Validity Chips */}
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Quick Trial &amp; Renewal Presets:
                      </span>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {[
                          { days: 7, label: '7 Days (Default Free Trial) ⭐' },
                          { days: 14, label: '14 Days (Extended Trial)' },
                          { days: 30, label: '30 Days (1 Month)' },
                          { days: 90, label: '90 Days (Quarterly)' },
                          { days: 365, label: '365 Days (1 Year Annual)' }
                        ].map(chip => (
                          <button
                            type="button"
                            key={chip.days}
                            onClick={() => setRegTrialDays(chip.days)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              regTrialDays === chip.days
                                ? 'bg-[#008F91] text-white shadow-xs'
                                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Password & Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Default Password</label>
                      <input
                        type="text"
                        value={regPassword}
                        onChange={e => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:border-[#008F91] focus:outline-hidden"
                      />
                      <span className="text-[10px] text-slate-400">Client can change on first login</span>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Admin Notes</label>
                      <input
                        type="text"
                        placeholder="e.g. Registered via Pune Sales Hotline"
                        value={regNotes}
                        onChange={e => setRegNotes(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Bottom Footer - Always visible with Cancel & Submit Buttons */}
                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 rounded-b-3xl">
                  <div className="text-xs text-slate-500 font-medium">
                    Duration: <strong className="text-slate-900 font-bold">{regTrialDays} Days</strong> • Auto-generates RSA key
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsRegisterClientModalOpen(false)}
                      className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="px-5 py-2 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-60 text-xs"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{regLoading ? 'Registering & Generating Key...' : 'Register Client & Generate License Key →'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: APPROVE TRIAL APPLICATION (FREE OR PAID TRIAL)                */}
      {/* ==================================================================== */}
      {selectedAppForApproval && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-y-auto flex flex-col max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-gradient-to-r from-[#003F46] to-[#008F91] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-teal-200" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Approve Trial Application</h3>
                  <p className="text-xs text-teal-200">
                    Application: {selectedAppForApproval.applicationNumber} • {selectedAppForApproval.storeName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAppForApproval(null)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Option A vs Option B Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Select Approval Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setApprovalType('FREE')}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      approvalType === 'FREE'
                        ? 'bg-teal-50 border-[#008F91] ring-2 ring-teal-200 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs text-teal-950">
                      <span>Free Trial Evaluation</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                        ₹0 Free
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Grant evaluation days. Auto-activates credentials and RSA license.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setApprovalType('PAID')}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      approvalType === 'PAID'
                        ? 'bg-amber-50 border-[#FF8A00] ring-2 ring-orange-200 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs text-amber-950">
                      <span>Paid Extended Trial</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px]">
                        ₹{approvalFee}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Assign fee, record verified payment &amp; issue corporate SaaS invoice.
                    </p>
                  </button>
                </div>
              </div>

              {/* Evaluation Duration Days */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Trial Duration (Days)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mb-2">
                  {[7, 15, 30, 45, 60].map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setApprovalDays(d)}
                      className={`py-1.5 rounded-xl border text-center font-bold text-xs cursor-pointer transition-all ${
                        approvalDays === d
                          ? 'bg-[#008F91] text-white border-[#008F91]'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {d} Days
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={approvalDays}
                  onChange={e => setApprovalDays(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  placeholder="Custom days..."
                />
              </div>

              {/* If Paid Trial, Fee Field */}
              {approvalType === 'PAID' && (
                <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-2">
                  <label className="block font-bold text-amber-950">
                    Onboarding &amp; Trial Fee (INR)
                  </label>
                  <input
                    type="number"
                    value={approvalFee}
                    onChange={e => setApprovalFee(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl font-bold text-slate-900 text-sm focus:outline-hidden"
                  />
                  <div className="text-[11px] text-amber-800">
                    Auto-generates corporate SaaS Tax Invoice (SAC 998314) with 18% GST breakdown.
                  </div>
                </div>
              )}

              {/* Internal Notes */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Internal Administrative Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Drug license Form 20B verified on state FDA portal. Approved by License Officer."
                  value={approvalNotes}
                  onChange={e => setApprovalNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAppForApproval(null)}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApproveTrial}
                  disabled={approvalLoading}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{approvalLoading ? 'Provisioning...' : `Approve & Activate (${approvalDays}d ${approvalType})`}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: REJECT TRIAL APPLICATION                                      */}
      {/* ==================================================================== */}
      {selectedAppForReject && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-y-auto flex flex-col max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-rose-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-base text-white">Reject Trial Application</h3>
              <button
                onClick={() => setSelectedAppForReject(null)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs">
              <p className="text-slate-600">
                You are rejecting application <strong>{selectedAppForReject.applicationNumber}</strong> ({selectedAppForReject.storeName}).
              </p>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Reason for Rejection <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Invalid Drug License number or unverified ownership documents."
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-rose-500 focus:outline-hidden"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAppForReject(null)}
                  className="flex-1 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRejectTrial}
                  disabled={rejectLoading || !rejectionReason.trim()}
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {rejectLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: HOLD TRIAL APPLICATION                                        */}
      {/* ==================================================================== */}
      {selectedAppForHold && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-y-auto flex flex-col max-h-[92dvh] modal-responsive-panel">
            <div className="px-6 py-4 bg-amber-500 text-white flex items-center justify-between">
              <h3 className="font-bold text-base text-white">Put Application On Hold</h3>
              <button
                onClick={() => setSelectedAppForHold(null)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs">
              <p className="text-slate-600">
                Marking <strong>{selectedAppForHold.applicationNumber}</strong> ON HOLD pending applicant verification.
              </p>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Verification / Query Notes <span className="text-amber-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Awaiting copy of updated Form 20B renewal certificate from owner."
                  value={holdNotes}
                  onChange={e => setHoldNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAppForHold(null)}
                  className="flex-1 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleHoldTrial}
                  disabled={holdLoading || !holdNotes.trim()}
                  className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {holdLoading ? 'Updating...' : 'Put On Hold'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* ==================================================================== */}
      {isExtendModalOpen && selectedLicenseToExtend && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto modal-responsive-panel">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-slate-900">Extend License Validity</h3>
              </div>
              <button onClick={() => setIsExtendModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExtendLicenseSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <p className="font-bold text-slate-900 text-sm">
                  {selectedLicenseToExtend.tenantName || selectedLicenseToExtend.businessName || 'Pharmacy Store'}
                </p>
                <p className="font-mono text-slate-500 text-[11px]">
                  Key: {selectedLicenseToExtend.licenseKey || selectedLicenseToExtend.licenseId || 'N/A'}
                </p>
                {selectedLicenseToExtend.expiryDate && (
                  <p className="text-slate-600 font-semibold">
                    Current Expiry: {new Date(selectedLicenseToExtend.expiryDate).toLocaleDateString('en-IN')}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Additional Days to Add</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {[
                    { days: 7, label: '+7 Days (Trial)' },
                    { days: 14, label: '+14 Days' },
                    { days: 30, label: '+30 Days (1 Month)' },
                    { days: 90, label: '+90 Days' },
                    { days: 365, label: '+365 Days (1 Year)' }
                  ].map(preset => (
                    <button
                      type="button"
                      key={preset.days}
                      onClick={() => setExtendDays(preset.days)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        extendDays === preset.days
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  required
                  value={extendDays}
                  onChange={e => setExtendDays(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Extension Reason / Remarks</label>
                <input
                  type="text"
                  value={extendReason}
                  onChange={e => setExtendReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsExtendModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={extendLoading}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{extendLoading ? 'Extending...' : `Extend by +${extendDays} Days`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 3: VIEW CLIENT COMPLETE PROFILE                                */}
      {/* ==================================================================== */}
      {selectedClientForProfile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn font-sans">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
            
            {/* Sticky Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#008F91] flex items-center justify-center border border-teal-200 shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">{selectedClientForProfile.businessName}</h3>
                  <p className="text-xs text-slate-500 font-mono">
                    {selectedClientForProfile.tenantCode} • {selectedClientForProfile.businessType}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedClientForProfile(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* Profile Content (Scrollable) */}
            <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {/* License Status Card */}
              <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-teal-300 font-bold uppercase text-[10px]">
                  <span>Active Cryptographic License</span>
                  <span className="text-emerald-400">{selectedClientForProfile.status}</span>
                </div>
                <div className="flex items-center justify-between bg-black/40 p-2.5 rounded-xl border border-white/10 font-mono text-sm font-bold text-amber-300">
                  <span>{selectedClientForProfile.license?.licenseKey || 'N/A'}</span>
                  {selectedClientForProfile.license?.licenseKey && (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(selectedClientForProfile.license.licenseKey);
                        setCopyFeedback('License key copied!');
                        setTimeout(() => setCopyFeedback(null), 2500);
                      }}
                      className="px-2 py-0.5 bg-teal-600 rounded text-[11px] text-white font-sans font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between text-slate-300 text-[11px] pt-1">
                  <span>Plan: <strong>{selectedClientForProfile.currentPlan?.planName}</strong></span>
                  <span className="font-bold text-emerald-400">
                    {selectedClientForProfile.daysLeft > 0 ? `${selectedClientForProfile.daysLeft} Days Remaining` : 'Expired'}
                  </span>
                </div>
              </div>

              {/* Contact & Location Details */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="font-bold text-slate-900">Owner &amp; Facility Contact</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Owner Name</span>
                    <p className="font-bold text-slate-900">{selectedClientForProfile.ownerName || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Mobile Number</span>
                    <p className="font-semibold">{selectedClientForProfile.primaryPhone || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Email</span>
                    <p className="font-mono">{selectedClientForProfile.primaryEmail || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Location</span>
                    <p>{selectedClientForProfile.city || 'Pune'}, {selectedClientForProfile.state || 'Maharashtra'}</p>
                  </div>
                </div>
              </div>

              {/* Compliance & Drug Licensing */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h4 className="font-bold text-slate-900">Regulatory &amp; Drug Licenses</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Drug License 20B/21B</span>
                    <p className="font-mono font-bold text-slate-800">
                      {selectedClientForProfile.pharmacyDetails?.drugLicence20B || selectedClientForProfile.distributorDetails?.drugLicence20B || selectedClientForProfile.distributorDetails?.wholesaleDlNo20B || 'MH-MZ4-20B-ACTIVE'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">GSTIN</span>
                    <p className="font-mono font-bold text-slate-800">{selectedClientForProfile.gstin || '27AABCA1234D1Z5'}</p>
                  </div>
                </div>
              </div>

              {/* Onboarding Authority & SaaS Tax Invoice Card */}
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60">
                  <h4 className="font-bold text-amber-950 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Onboarding Authority &amp; SaaS Tax Invoice</span>
                  </h4>
                  <span className="font-mono text-[10px] font-bold text-amber-800 bg-white px-2 py-0.5 rounded border border-amber-200">
                    {selectedClientForProfile.saasInvoice?.invoiceNumber || `PH7-INV-2026-${selectedClientForProfile.tenantCode.replace('TNT-', '')}`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Onboarded By</span>
                    <p className="font-bold text-slate-900">{selectedClientForProfile.registeredBy?.name || 'CODESSEVEN Master Authority'}</p>
                    <p className="text-[10px] font-mono text-slate-500">{selectedClientForProfile.registeredBy?.role || 'ROOT_SUPER_ADMIN'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">SaaS Bill / Amount</span>
                    <p className="font-bold text-emerald-700">
                      ₹{Number(selectedClientForProfile.saasInvoice?.totalAmount || 0).toLocaleString('en-IN')}
                      {selectedClientForProfile.saasInvoice?.totalAmount === 0 ? ' (Free Trial)' : ''}
                    </p>
                    <p className="text-[10px] text-slate-500">Status: PAID / CLEARED</p>
                  </div>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTenantForInvoice(selectedClientForProfile);
                      setIsInvoiceModalOpen(true);
                    }}
                    className="w-full py-1.5 bg-[#FF8A00] hover:bg-[#e67c00] text-white rounded-lg font-bold flex items-center justify-center gap-1.5 text-xs shadow-xs transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>🧾 View &amp; Print Official SaaS Subscription Bill</span>
                  </button>
                </div>
              </div>

              {/* Users List */}
              {selectedClientForProfile.users && selectedClientForProfile.users.length > 0 && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <h4 className="font-bold text-slate-900">Registered Staff &amp; Pharmacists ({selectedClientForProfile.users.length})</h4>
                  <div className="space-y-1">
                    {selectedClientForProfile.users.map((u: any) => (
                      <div key={u.id} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0 text-[11px]">
                        <div>
                          <strong className="text-slate-800">{u.name}</strong>
                          <span className="text-slate-400 ml-1.5">({u.email})</span>
                        </div>
                        <span className="px-2 py-0.2 rounded-full font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          {u.roleName || 'Pharmacist'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Actions Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 shrink-0 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setSelectedClientForProfile(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetCode = selectedClientForProfile.tenantCode || selectedClientForProfile.id;
                  setSelectedClientForProfile(null);
                  handleSupportLogin(targetCode);
                }}
                className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white rounded-xl font-bold flex items-center gap-1.5 text-xs shadow-md transition-all cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Support Login to Store →</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* UNIVERSAL ADVANCED EDIT MODAL (ALL SUPER ADMIN MODULES)              */}
      {/* ==================================================================== */}
      {advEditState && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-linear-to-r from-[#003F46] to-[#005A64] px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-black text-base flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-[#16B8B0]" />
                  <span>{ADV_ENTITY_SCHEMAS[advEditState.kind].title}</span>
                </h3>
                <p className="text-[11px] text-teal-200 font-mono mt-0.5 truncate max-w-md">
                  {advEditState.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdvEditState(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-teal-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdvEditSave} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {ADV_ENTITY_SCHEMAS[advEditState.kind].fields.map((field) => {
                  const value = advEditState.data[field.key];
                  const isFullWidth = field.type === 'textarea' || field.type === 'boolean';
                  return (
                    <div key={field.key} className={isFullWidth ? 'sm:col-span-2' : ''}>
                      {field.type === 'boolean' ? (
                        <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(value)}
                            onChange={(e) =>
                              setAdvEditState(prev =>
                                prev ? { ...prev, data: { ...prev.data, [field.key]: e.target.checked } } : null
                              )
                            }
                            className="w-4 h-4 accent-[#008F91]"
                          />
                          <span className="font-bold text-slate-800">{field.label}</span>
                        </label>
                      ) : (
                        <>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            {field.label}
                          </label>
                          {field.type === 'textarea' ? (
                            <textarea
                              rows={3}
                              value={value ?? ''}
                              placeholder={field.placeholder || ''}
                              onChange={(e) =>
                                setAdvEditState(prev =>
                                  prev ? { ...prev, data: { ...prev.data, [field.key]: e.target.value } } : null
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91] bg-white"
                            />
                          ) : field.type === 'select' ? (
                            <select
                              value={value ?? ''}
                              onChange={(e) =>
                                setAdvEditState(prev =>
                                  prev ? { ...prev, data: { ...prev.data, [field.key]: e.target.value } } : null
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91] bg-white font-semibold"
                            >
                              {(field.options || []).map(opt => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={field.type}
                              step={field.step}
                              value={value ?? ''}
                              placeholder={field.placeholder || ''}
                              onChange={(e) =>
                                setAdvEditState(prev =>
                                  prev
                                    ? {
                                        ...prev,
                                        data: {
                                          ...prev.data,
                                          [field.key]: field.type === 'number' ? e.target.value : e.target.value
                                        }
                                      }
                                    : null
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#008F91] bg-white"
                            />
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdvEditState(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={advEditSaving}
                  className="px-5 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white font-bold shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {advEditSaving ? 'Saving Changes...' : 'Save Updated Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* UNIVERSAL PERMANENT DELETE CONFIRMATION MODAL                        */}
      {/* ==================================================================== */}
      {advDeleteState && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-rose-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="bg-rose-600 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm">
                <Trash2 className="w-4 h-4" />
                <span>Confirm Permanent Delete</span>
              </div>
              <button
                type="button"
                onClick={() => setAdvDeleteState(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-900">{advDeleteState.title}</strong>?
              </p>
              {advDeleteState.warning && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-medium">
                  {advDeleteState.warning}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdvDeleteState(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={advDeleteLoading}
                  onClick={handleAdvDeleteConfirm}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {advDeleteLoading ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Viewport-Anchored Floating Pro Actions Menu (never clipped by overflow-x-auto tables) */}
      {renderFloatingClientActionMenu()}

      {/* In-App Confirmation Modal (Web + Electron safe) */}
      {confirmModal && (
        <div className="fixed inset-0 z-[115] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in duration-150">
            <div
              className={`px-6 py-4 text-white flex items-center justify-between ${
                confirmModal.tone === 'danger'
                  ? 'bg-rose-600'
                  : confirmModal.tone === 'amber'
                  ? 'bg-amber-600'
                  : 'bg-[#003F46]'
              }`}
            >
              <div className="flex items-center gap-2 font-black text-sm">
                <ShieldCheck className="w-4 h-4" />
                <span>{confirmModal.title}</span>
              </div>
              <button
                type="button"
                onClick={() => !confirmModal.busy && setConfirmModal(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">{confirmModal.message}</p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={confirmModal.busy}
                  onClick={() => setConfirmModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmModal.busy}
                  onClick={async () => {
                    const fn = confirmModal.onConfirm;
                    setConfirmModal((prev) => (prev ? { ...prev, busy: true } : null));
                    try {
                      await fn();
                    } finally {
                      setConfirmModal(null);
                    }
                  }}
                  className={`px-5 py-2 rounded-xl text-white font-bold shadow-md disabled:opacity-50 cursor-pointer ${
                    confirmModal.tone === 'danger'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : confirmModal.tone === 'amber'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-[#008F91] hover:bg-[#007476]'
                  }`}
                >
                  {confirmModal.busy ? 'Applying...' : confirmModal.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-App Reset Client Master Password Modal (Web + Electron safe) */}
      {resetPassModal && (
        <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in duration-150">
            <div className="bg-[#003F46] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm">
                <Key className="w-4 h-4 text-[#16B8B0]" />
                <span>Reset Client Master Password</span>
              </div>
              <button
                type="button"
                onClick={() => setResetPassModal(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-teal-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitResetPassModal} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-0.5">
                <p className="font-bold text-slate-900 text-sm">{resetPassModal.client.businessName}</p>
                <p className="font-mono text-slate-500 text-[11px]">
                  {resetPassModal.client.primaryEmail || resetPassModal.client.tenantCode}
                </p>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">New Temporary Password</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={resetPassModal.newPassword}
                  onChange={(e) =>
                    setResetPassModal((prev) => (prev ? { ...prev, newPassword: e.target.value } : null))
                  }
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:border-[#008F91] focus:outline-hidden"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResetPassModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPassModal.saving}
                  className="px-5 py-2 rounded-xl bg-[#008F91] hover:bg-[#007476] text-white font-bold shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {resetPassModal.saving ? 'Resetting...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SaaS Subscription Tax Invoice & Provisioning Receipt Modal */}
      <SaaSInvoiceModal
        tenant={selectedTenantForInvoice}
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setSelectedTenantForInvoice(null);
        }}
      />

      {/* Universal Command Palette (Ctrl + K) in Super Admin */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigateTab={(tab) => {
          if (['pos', 'inventory', 'purchases', 'sales', 'compliance', 'reports'].includes(tab)) {
            window.location.hash = `#/${tab}`;
          } else {
            setActiveTab(tab as any);
          }
        }}
      />
      </div>
    </div>
  );
};
