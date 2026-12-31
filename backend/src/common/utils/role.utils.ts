// PHARMA SEVEN – Canonical Store & Enterprise Role Normalization Utilities

export const CANONICAL_TENANT_ROLES = [
  'Owner',
  'Branch Manager',
  'Pharmacist',
  'Billing Staff',
  'Accountant',
  'Inventory Manager'
] as const;

export type CanonicalTenantRole = (typeof CANONICAL_TENANT_ROLES)[number];

/**
 * Normalize legacy or display role aliases into canonical PharmaSeven RBAC role names.
 * Unknown non-empty role names safely default to least-privilege 'Billing Staff'.
 */
export function normalizeTenantRole(rawRole?: string | null): string {
  const raw = String(rawRole || '').trim();
  const lower = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!lower) return 'Billing Staff';

  if (lower === 'super admin' || lower === 'superadmin' || lower === 'root super admin') {
    return 'Super Admin';
  }
  if (lower === 'sub admin' || lower === 'subadmin') {
    return 'SUB_ADMIN';
  }
  if (lower === 'owner' || lower === 'store owner' || lower === 'proprietor' || lower === 'admin') {
    return 'Owner';
  }
  if (lower === 'branch manager' || lower === 'store manager' || lower === 'manager') {
    return 'Branch Manager';
  }
  if (lower === 'pharmacist' || lower === 'registered pharmacist' || lower === 'chemist') {
    return 'Pharmacist';
  }
  if (lower === 'billing staff' || lower === 'billing cashier' || lower === 'cashier' || lower === 'billing' || lower === 'staff' || lower === 'salesman') {
    return 'Billing Staff';
  }
  if (lower === 'accountant' || lower === 'finance' || lower === 'accounts') {
    return 'Accountant';
  }
  if (lower === 'inventory manager' || lower === 'inventory' || lower === 'stock manager' || lower === 'warehouse manager') {
    return 'Inventory Manager';
  }
  return 'Billing Staff';
}

export function isStrictOwnerOrSuperAdmin(role?: string | null): boolean {
  const norm = normalizeTenantRole(role);
  return norm === 'Owner' || norm === 'Super Admin';
}
