// PHARMA SEVEN - Multi-Tenant Authentication & Medical Store Identity Context
// A Product by CODESSEVEN | Tagline: Smart Pharmacy. Smarter Business.

import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, Role, PharmacyProfile } from '../types';
import {
  CLIENT_SESSION_ID,
  clearAllApiCache,
  fastCachedGet,
  notifyLocalMutation,
  realtimeSync,
  shouldUseFastGetCache,
  useRealtimeRefresh
} from '../utils/realtimeClient';
import { ingestTrustedServerResponse, startTrustedClockBackgroundSync } from '../utils/trustedClock';
import { getValidStoredToken } from '../utils/tokenHelpers';

export const CANONICAL_TENANT_ROLES: Role[] = [
  'Owner',
  'Branch Manager',
  'Pharmacist',
  'Billing Staff',
  'Accountant',
  'Inventory Manager'
];

export function normalizeClientRole(rawRole?: string | null): Role {
  const lower = String(rawRole || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  if (!lower) return 'Billing Staff';
  if (lower === 'super admin' || lower === 'superadmin' || lower === 'root super admin') return 'Super Admin';
  if (lower === 'owner' || lower === 'store owner' || lower === 'proprietor' || lower === 'admin') return 'Owner';
  if (lower === 'branch manager' || lower === 'store manager' || lower === 'manager') return 'Branch Manager';
  if (lower === 'pharmacist' || lower === 'registered pharmacist' || lower === 'chemist') return 'Pharmacist';
  if (lower === 'billing staff' || lower === 'billing cashier' || lower === 'cashier' || lower === 'billing' || lower === 'staff' || lower === 'salesman') return 'Billing Staff';
  if (lower === 'accountant' || lower === 'finance' || lower === 'accounts') return 'Accountant';
  if (lower === 'inventory manager' || lower === 'inventory' || lower === 'stock manager' || lower === 'warehouse manager') return 'Inventory Manager';
  return 'Billing Staff';
}

export const TAB_PERMISSION_MAP: Record<string, string> = {
  dashboard: 'dashboard',
  pos: 'pos',
  wholesale_pos: 'pos',
  b2b_orders: 'b2b_orders',
  sales: 'sales',
  purchase: 'purchases',
  purchases: 'purchases',
  inventory: 'inventory',
  medicines: 'medicines',
  batches: 'batches',
  customers: 'customers',
  retailers: 'retailers',
  catalog: 'catalog',
  suppliers: 'suppliers',
  pharmacies: 'suppliers',
  warehouses: 'warehouses',
  accounts: 'accounts',
  reports: 'reports',
  compliance: 'compliance',
  sync: 'sync',
  admin: 'admin',
  settings: 'settings',
  subscription: 'subscription',
  new_rx: 'dashboard',
  patients: 'dashboard',
  prescriptions: 'dashboard',
  ai_assistant: 'dashboard'
};

export function getTabPermission(tab: string): string {
  return TAB_PERMISSION_MAP[tab] || tab;
}

interface AuthContextType {
  user: User | null;
  activeRole: Role;
  baseRole: Role;
  tenantId: string;
  storeProfile: PharmacyProfile;
  isAuthenticated: boolean;
  is2FAVerified: boolean;
  login: (identifier: string, password?: string, rememberMe?: boolean) => Promise<{ success: boolean; message?: string; redirectRoute?: string }>;
  logout: () => void;
  switchRole: (role: Role) => void;
  switchTenant: (newTenantId: string) => void;
  updateStoreProfile: (profile: Partial<PharmacyProfile>) => Promise<boolean>;
  refreshPolicies: () => Promise<void>;
  verify2FA: (code: string) => boolean;
  hasPermission: (module: string) => boolean;
}

const defaultProfiles: Record<string, PharmacyProfile> = {
  'TNT-RETAIL-001': {
    tenantId: 'TNT-RETAIL-001',
    storeName: 'Sai Samarth Medical & General Stores',
    tagline: 'Smart Pharmacy. 24x7 Chemist & Druggist.',
    logoUrl: '/pharmaseven-logo-color.jpg',
    printCustomLogo: true,
    drugLicence20B: 'MH-MZ4-20B-29841',
    drugLicence21B: 'MH-MZ4-21B-29842',
    drugLicenceValidUpto: '2028-12-31',
    gstin: '27AABCA1234D1Z5',
    fssaiNumber: '11521034000189',
    pharmacistInCharge: 'Dr. Suresh V. Deshmukh, M.Pharm',
    pharmacistCouncilReg: 'MSPC/2012/78412',
    phone: '+91 98201 11222',
    whatsappNumber: '+91 98201 11222',
    email: 'admin@apexcare.com',
    address: 'Shop No. 4-5, Sai Plaza, Near Apollo Clinic, FC Road, Shivaji Nagar',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411005',
    upiId: 'saisamarth@okaxis',
    upiPayeeName: 'Sai Samarth Medical & General Stores',
    upiDynamicAmount: true,
    printUpiQrOnA4: true,
    printUpiQrOnThermal: true,
    showUpiQrOnPos: true,
    defaultPaymentMethod: 'Cash',
    receiptCustomTerms: '1. Medicines once sold will only be accepted within 7 days with intact strip/packaging.\n2. Prescription is mandatory for Schedule H & H1 medications as per Drugs & Cosmetics Act.\n3. Cold-chain / Refrigerated items (Insulin, Vaccines) cannot be returned.\n4. Please check expiry date, batch number & MRP before leaving the counter.\n5. Subject to Pune jurisdiction only.',
    thermalHeader: 'Free Home Delivery across Pune city | Call/WhatsApp: +91 98201 11222',
    thermalFooter: 'Medicines once sold cannot be returned without original cash memo & batch verification.',
    returnPolicyTerms: 'Goods once sold will only be accepted within 7 days with intact strip/packaging.',
    returnPolicyDays: 7,
    receiptJurisdiction: 'Subject to Pune Jurisdiction',
    showDoctorOnReceipt: true,
    showPharmacistOnReceipt: true,
    showGstBreakupOnThermal: true
  },
  'TNT-RETAIL-002': {
    tenantId: 'TNT-RETAIL-002',
    storeName: 'Apollo Chemist & Druggist',
    tagline: 'Trusted Healthcare & Genuine Medicines Since 2010',
    logoUrl: '',
    printCustomLogo: true,
    drugLicence20B: 'MH-MUM-20B-67210',
    drugLicence21B: 'MH-MUM-21B-67211',
    drugLicenceValidUpto: '2029-06-30',
    gstin: '27BAPLC4567M1Z2',
    fssaiNumber: '11519012000456',
    pharmacistInCharge: 'Rajesh Khanna, B.Pharm',
    pharmacistCouncilReg: 'MSPC/2018/99120',
    phone: '+91 98202 22333',
    whatsappNumber: '+91 98202 22333',
    email: 'apollo@gmail.com',
    address: '12, Marine Arcade, Near Lilavati Hospital, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    upiId: 'apollomed@icici',
    upiPayeeName: 'Apollo Chemist',
    upiDynamicAmount: true,
    printUpiQrOnA4: true,
    printUpiQrOnThermal: true,
    showUpiQrOnPos: true,
    defaultPaymentMethod: 'Cash',
    receiptCustomTerms: '1. Prescription required for Schedule H & H1 medications.\n2. Return accepted within 3 days with original bill.\n3. No return on opened bottles or strips.\n4. Subject to Mumbai Jurisdiction.',
    thermalHeader: 'Hospital Discount 10% on Chronic Medicines | Dial 1800-APOLLO',
    thermalFooter: 'Prescription required for Schedule H & H1 medications.',
    returnPolicyTerms: 'Return accepted within 3 days with bill.',
    returnPolicyDays: 3,
    receiptJurisdiction: 'Subject to Mumbai Jurisdiction',
    showDoctorOnReceipt: true,
    showPharmacistOnReceipt: true,
    showGstBreakupOnThermal: true
  },
  'TNT-RETAIL-003': {
    tenantId: 'TNT-RETAIL-003',
    storeName: 'Shree Ganesh Chemist & Super Store',
    tagline: 'Your Family Chemist | Authentic & Affordable Medicines',
    logoUrl: '',
    printCustomLogo: true,
    drugLicence20B: 'MH-NAG-20B-33101',
    drugLicence21B: 'MH-NAG-21B-33102',
    drugLicenceValidUpto: '2027-09-30',
    gstin: '27CGASH7890N1Z9',
    fssaiNumber: '11520045000789',
    pharmacistInCharge: 'Ganesh Joshi, D.Pharm',
    pharmacistCouncilReg: 'MSPC/2020/55319',
    phone: '+91 98203 33444',
    whatsappNumber: '+91 98203 33444',
    email: 'ganesh@gmail.com',
    address: 'Plot 88, Central Avenue, Wardhaman Nagar',
    city: 'Nagpur',
    state: 'Maharashtra',
    pincode: '440008',
    upiId: 'shreeganesh@upi',
    upiPayeeName: 'Shree Ganesh Chemist',
    upiDynamicAmount: true,
    printUpiQrOnA4: true,
    printUpiQrOnThermal: true,
    showUpiQrOnPos: true,
    defaultPaymentMethod: 'Cash',
    receiptCustomTerms: '1. Goods once sold are non-refundable except manufacturing defects.\n2. Doctor prescription required for Schedule H drugs.\n3. Subject to Nagpur Jurisdiction.',
    thermalHeader: 'Special 15% Discount on Senior Citizen Life-Saving Drugs',
    thermalFooter: 'Thank you for your visit. Wishing you speedy recovery!',
    returnPolicyTerms: 'Goods once sold are non-refundable except manufacturing defects.',
    returnPolicyDays: 0,
    receiptJurisdiction: 'Subject to Nagpur Jurisdiction',
    showDoctorOnReceipt: true,
    showPharmacistOnReceipt: true,
    showGstBreakupOnThermal: true
  },
  'TNT-WHOLESALE-002': {
    tenantId: 'TNT-WHOLESALE-002',
    storeName: 'MedVantage Wholesale Pharma Distributors',
    tagline: 'Authorized C&F Pharma Distributor & B2B Logistics Hub',
    logoUrl: '',
    printCustomLogo: true,
    drugLicence20B: 'MH-PUN-20B-48190',
    drugLicence21B: 'MH-PUN-21B-48191',
    drugLicenceValidUpto: '2029-12-31',
    gstin: '27BBBCM9876K1Z3',
    fssaiNumber: '11522014000321',
    pharmacistInCharge: 'Ramanathan Krishnan',
    pharmacistCouncilReg: 'MSPC/2010/44120',
    phone: '+91 98112 44331',
    whatsappNumber: '+91 98112 44331',
    email: 'wholesale@pharmaseven.com',
    address: 'Warehouse 4-B, Marketyard Logistics Park, Gultekdi',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411037',
    upiId: 'medvantage@icici',
    upiPayeeName: 'MedVantage Wholesale Pharma',
    upiDynamicAmount: true,
    printUpiQrOnA4: true,
    printUpiQrOnThermal: false,
    showUpiQrOnPos: false,
    defaultPaymentMethod: 'Credit',
    receiptCustomTerms: '1. Wholesale supply strictly against Drug Licence Form 20B/21B.\n2. Payment terms: 30 Days Net from date of invoice.\n3. Goods once dispatched under valid e-Way bill cannot be recalled.\n4. Subject to Pune jurisdiction.',
    thermalHeader: 'B2B Wholesale Tax Invoice',
    thermalFooter: 'Thank you for your business.',
    returnPolicyTerms: 'Breakage/Expiry returns accepted as per company policy.',
    returnPolicyDays: 15,
    receiptJurisdiction: 'Subject to Pune Jurisdiction',
    showDoctorOnReceipt: false,
    showPharmacistOnReceipt: true,
    showGstBreakupOnThermal: true
  }
};

const defaultUser: User = {
  id: 'USR-001',
  name: 'Dr. Suresh Deshmukh',
  email: 'admin@apexcare.com',
  role: 'Owner',
  branchId: 'BR-001',
  phone: '+91 98201 11222',
  active: true,
  regNo: 'MSPC/2012/78412'
};

// Automatic global fetch interceptor + Millisecond Micro-Cache + Request Coalescing + Multi-PC Mutation Broadcast
if (typeof window !== 'undefined' && !window.__pharmaseven_fetch_patched) {
  const originalFetch = window.fetch;
  (window as any).__pharmasevenOriginalFetch = originalFetch;
  const timedFetch = (inp: RequestInfo | URL, reqInit?: RequestInit) => {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    return originalFetch(inp, reqInit).then(async (res) => {
      try {
        const u = typeof inp === 'string' ? inp : inp instanceof Request ? inp.url : String(inp);
        const lowerU = u.toLowerCase();
        if (lowerU.includes('/api/')) {
          const rtt = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
          ingestTrustedServerResponse(res, rtt);

          const isAuthEndpoint =
            lowerU.includes('/api/auth/login') ||
            lowerU.includes('/api/auth/forgot-password') ||
            lowerU.includes('/api/auth/reset-password') ||
            lowerU.includes('/api/tenant/register') ||
            lowerU.includes('/api/tenant/login') ||
            lowerU.includes('/api/super-admin/auth/') ||
            lowerU.includes('/api/sub-admin/auth/');

          if (res.status === 401 && !isAuthEndpoint) {
            let reason = 'Your session has expired. Please sign in again.';
            let isTokenIssue = true;
            try {
              const body = await res.clone().json();
              if (body?.sessionExpired) isTokenIssue = false;
              else if (body?.message) reason = String(body.message);
            } catch {}
            if (isTokenIssue) {
              if (lowerU.includes('/api/super-admin/')) {
                window.dispatchEvent(new CustomEvent('pharmaseven:superadmin-session-expired', { detail: { message: reason } }));
              } else if (lowerU.includes('/api/sub-admin/')) {
                window.dispatchEvent(new CustomEvent('pharmaseven:subadmin-session-expired', { detail: { message: reason } }));
              } else if (localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token')) {
                window.dispatchEvent(new CustomEvent('pharmaseven:session-expired', { detail: { message: reason } }));
              }
            }
          }
        }
      } catch {}
      return res;
    });
  };
  startTrustedClockBackgroundSync();
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const resolveActiveTenantId = (): string => {
      const explicit = localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id');
      if (explicit) return explicit;
      try {
        const rawUser = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
        const parsed = rawUser ? JSON.parse(rawUser) : null;
        if (parsed?.tenantId) return String(parsed.tenantId);
      } catch {}
      return 'TNT-RETAIL-001';
    };
    const activeTenantId = resolveActiveTenantId();
    const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const lowerUrlStr = urlStr.toLowerCase();
    const authToken = lowerUrlStr.includes('/api/super-admin/')
      ? getValidStoredToken(['superadmin_token'], ['SUPER_ADMIN'])
      : lowerUrlStr.includes('/api/sub-admin/')
      ? getValidStoredToken(['subadmin_token'], ['SUB_ADMIN', 'SUPER_ADMIN'])
      : getValidStoredToken(['auth_token', 'superadmin_token', 'subadmin_token']);
    const modifiedInit: RequestInit = { ...(init || {}) };
    const headers = new Headers(modifiedInit.headers || {});
    if (activeTenantId && !headers.has('x-tenant-id')) {
      headers.set('x-tenant-id', activeTenantId);
    }
    if (authToken && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
    if (!headers.has('x-client-session-id')) {
      headers.set('x-client-session-id', CLIENT_SESSION_ID);
    }
    const authUserStr = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
    if (authUserStr) {
      try {
        const u = JSON.parse(authUserStr);
        if (u.email && !headers.has('x-user-email')) headers.set('x-user-email', u.email);
        if (u.id && !headers.has('x-user-id')) headers.set('x-user-id', u.id);
      } catch {}
    }
    modifiedInit.headers = headers;

    const method = String(modifiedInit.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();

    if (method === 'GET' && shouldUseFastGetCache(urlStr, modifiedInit)) {
      return fastCachedGet(activeTenantId, urlStr, () => timedFetch(input, modifiedInit));
    }

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && urlStr.includes('/api/')) {
      const lowerUrl = urlStr.toLowerCase();
      const isRenewalOrAuthExempt =
        lowerUrl.includes('/api/tenant/purchase-plan') ||
        lowerUrl.includes('/api/tenant/payments/') ||
        lowerUrl.includes('/api/tenant/activate-license') ||
        lowerUrl.includes('/api/tenant/activate-trial') ||
        lowerUrl.includes('/api/tenant/switch-workspace') ||
        lowerUrl.includes('/api/tenant/switch-business') ||
        lowerUrl.includes('/api/auth/') ||
        lowerUrl.includes('/api/trial-application') ||
        lowerUrl.includes('/api/super-admin/') ||
        lowerUrl.includes('/api/desktop/');

      const lockState = (window as any).__pharmaLicenseLock;
      if (lockState?.locked && !isRenewalOrAuthExempt) {
        const msg =
          lockState.message ||
          'Your subscription has expired. Software is in view-only mode until you renew or activate a license key.';
        window.dispatchEvent(
          new CustomEvent('pharmaseven:subscription-locked', {
            detail: { status: lockState.status || 'EXPIRED', message: msg, url: urlStr }
          })
        );
        return Promise.resolve(
          new Response(
            JSON.stringify({
              statusCode: 403,
              error: 'SUBSCRIPTION_EXPIRED_READ_ONLY',
              licenseStatus: lockState.status || 'EXPIRED',
              message: msg
            }),
            {
              status: 403,
              statusText: 'Forbidden',
              headers: { 'Content-Type': 'application/json' }
            }
          )
        );
      }

      return timedFetch(input, modifiedInit).then(async (res) => {
        if (res.status === 403 && !isRenewalOrAuthExempt) {
          try {
            const payload = await res.clone().json();
            if (payload?.error === 'SUBSCRIPTION_EXPIRED_READ_ONLY') {
              window.dispatchEvent(
                new CustomEvent('pharmaseven:subscription-locked', {
                  detail: {
                    status: payload.licenseStatus || 'EXPIRED',
                    message: payload.message,
                    url: urlStr
                  }
                })
              );
            }
          } catch {}
        }
        if (res.ok && !urlStr.includes('/api/auth/') && !urlStr.includes('/api/ai/')) {
          notifyLocalMutation(urlStr, method);
        }
        return res;
      });
    }

    return timedFetch(input, modifiedInit);
  };
  window.__pharmaseven_fetch_patched = true;
}

declare global {
  interface Window {
    __pharmaseven_fetch_patched?: boolean;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tenantId, setTenantId] = useState<string>(() => {
    const stored = localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id');
    if (stored) return stored;
    try {
      const rawUser = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
      const parsed = rawUser ? JSON.parse(rawUser) : null;
      if (parsed?.tenantId) return String(parsed.tenantId);
    } catch {}
    return 'TNT-RETAIL-001';
  });

  const [storeProfile, setStoreProfile] = useState<PharmacyProfile>(() => {
    const saved = localStorage.getItem(`store_profile_${tenantId}`);
    if (saved) {
      try { return JSON.parse(saved); } catch {}
    }
    return defaultProfiles[tenantId] || defaultProfiles['TNT-RETAIL-001'];
  });

  // Strict Authentication: null user and false authenticated state on fresh start
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            ...parsed,
            name: parsed.name || parsed.fullName || (typeof parsed.email === 'string' ? parsed.email.split('@')[0] : '') || 'Authorized User',
            role: normalizeClientRole(parsed.role)
          };
        }
      } catch {}
    }
    return null;
  });

  const [baseRole, setBaseRole] = useState<Role>(() => {
    const savedBase = localStorage.getItem('auth_base_role') || sessionStorage.getItem('auth_base_role');
    if (savedBase) return normalizeClientRole(savedBase);
    if (user?.role) return normalizeClientRole(user.role);
    return 'Owner';
  });

  const [activeRole, setActiveRole] = useState<Role>(() => {
    if (user?.role) return normalizeClientRole(user.role);
    return 'Owner';
  });

  const [rbacOverrides, setRbacOverrides] = useState<Record<string, string[]> | null>(() => {
    try {
      const cached = localStorage.getItem('tenant_rbac_overrides');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const refreshPolicies = async () => {
    try {
      const res = await fetch('/api/tenant/policies');
      if (res.ok) {
        const data = await res.json();
        if (data?.rbacOverrides && typeof data.rbacOverrides === 'object') {
          setRbacOverrides(data.rbacOverrides);
          localStorage.setItem('tenant_rbac_overrides', JSON.stringify(data.rbacOverrides));
        } else {
          setRbacOverrides(null);
          localStorage.removeItem('tenant_rbac_overrides');
        }
      }
    } catch {
      // ignore offline
    }
  };

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(getValidStoredToken(['auth_token', 'superadmin_token', 'subadmin_token']));
  });

  const [is2FAVerified, setIs2FAVerified] = useState<boolean>(() => {
    return Boolean(getValidStoredToken(['auth_token']));
  });

  // Fetch store profile from server for current tenant
  const fetchStoreProfile = async (targetTenantId: string) => {
    try {
      const res = await fetch(`/api/tenant/store-profile?tenantId=${targetTenantId}`, {
        headers: { 'x-tenant-id': targetTenantId }
      });
      if (res.ok) {
        const data = await res.json();
        const effectiveTid = data?.tenantId || targetTenantId;
        if (data?.tenantId && data.tenantId !== targetTenantId) {
          setTenantId(data.tenantId);
          localStorage.setItem('tenant_id', data.tenantId);
        }
        setStoreProfile(data);
        localStorage.setItem(`store_profile_${effectiveTid}`, JSON.stringify(data));
      }
    } catch {
      // Fallback to local pre-seed
      const local = defaultProfiles[targetTenantId] || defaultProfiles['TNT-RETAIL-001'];
      setStoreProfile(local);
    }
  };

  useEffect(() => {
    if (isAuthenticated && getValidStoredToken(['auth_token'])) {
      fetchStoreProfile(tenantId);
      refreshPolicies();
    }
  }, [tenantId, isAuthenticated]);

  useEffect(() => {
    const onSessionExpired = () => {
      try {
        sessionStorage.setItem('auth_session_notice', 'Your previous session expired or was reset. Please sign in again.');
      } catch {}
      logout();
    };
    window.addEventListener('pharmaseven:session-expired', onSessionExpired);
    return () => window.removeEventListener('pharmaseven:session-expired', onSessionExpired);
  }, []);

  const switchTenant = (newTenantId: string) => {
    clearAllApiCache();
    setTenantId(newTenantId);
    localStorage.setItem('tenant_id', newTenantId);

    // If profile exists locally or in pre-seed, apply immediately
    const profile = defaultProfiles[newTenantId] || defaultProfiles['TNT-RETAIL-001'];
    setStoreProfile(profile);

    // Update user display
    if (user) {
      setUser({
        ...user,
        name: profile.pharmacistInCharge.split(',')[0],
        email: profile.email,
        phone: profile.phone
      });
    }

    fetchStoreProfile(newTenantId);
  };

  const clearStoredAuthSession = () => {
    const keys = [
      'auth_token',
      'superadmin_token',
      'subadmin_token',
      'subadmin_user',
      'auth_user',
      'auth_base_role',
      'tenant_id',
      'tenant_business_type',
      'tenant_business_name',
      'tenant_rbac_overrides',
      'pharmaseven_offline_entitlement',
      'pharmaseven_offline_token'
    ];
    for (const k of keys) {
      try { localStorage.removeItem(k); } catch {}
      try { sessionStorage.removeItem(k); } catch {}
    }
  };

  const login = async (
    identifier: string,
    password?: string,
    rememberMe: boolean = true
  ): Promise<{ success: boolean; message?: string; redirectRoute?: string; errorCode?: string; requestCode?: string }> => {
    const cleanId = String(identifier || '').trim();
    const maxAttempts = 2;
    let lastError = 'Unable to connect to authentication server.';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: cleanId, password })
        });

        const rawText = await res.text();
        let data: any = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText);
          } catch {
            data = {};
          }
        }

        const isWakeUp = res.status >= 500 || data?.error === 'CLOUD_AUTH_WAKING_UP';
        if (isWakeUp && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 2500));
          continue;
        }

        if (!res.ok || !data.success) {
          return {
            success: false,
            errorCode: data?.error,
            requestCode: data?.requestCode,
            message:
              data.message ||
              (res.status >= 500
                ? `Cloud server returned HTTP ${res.status}. If server is waking up, please wait a few seconds and try Sign In again.`
                : 'Invalid credentials. Please verify your email/mobile and password.')
          };
        }

        clearStoredAuthSession();
        const storage = rememberMe ? localStorage : sessionStorage;

        // 1. Root Super Admin
        if (data.accountType === 'SUPER_ADMIN') {
          const adminUser: User = {
            id: data.user.id,
            name: data.user.name || data.user.fullName || 'CODESSEVEN Master Admin',
            email: data.user.email,
            role: 'Super Admin',
            branchId: 'ALL',
            phone: data.user.phone || '+91 99999 00000',
            active: true
          };
          storage.setItem('superadmin_token', data.token);
          storage.setItem('auth_token', data.token);
          storage.setItem('auth_user', JSON.stringify({ ...data.user, ...adminUser }));

          setUser(adminUser);
          setActiveRole('Super Admin');
          setIsAuthenticated(true);
          setIs2FAVerified(true);
          window.location.hash = '#/super-admin';
          return { success: true, redirectRoute: 'super-admin' };
        }

        // 2. Sub Admin
        if (data.accountType === 'SUB_ADMIN') {
          storage.setItem('subadmin_token', data.token);
          storage.setItem('auth_token', data.token);
          storage.setItem('subadmin_user', JSON.stringify(data.user));
          storage.setItem('auth_user', JSON.stringify(data.user));

          const subUser: User = {
            id: data.user.id,
            name: data.user.name || data.user.fullName || 'Sub Admin Officer',
            email: data.user.email,
            role: 'Branch Manager',
            branchId: 'HQ-01',
            phone: data.user.phone || '',
            active: true
          };
          setUser(subUser);
          setActiveRole('Branch Manager');
          setIsAuthenticated(true);
          setIs2FAVerified(true);
          window.location.hash = '#/sub-admin';
          return { success: true, redirectRoute: 'sub-admin' };
        }

        // 3. Regular Tenant / Pharmacy / Distributor / Hospital Store
        const assignedTenantId = data.tenant?.id || data.user?.tenantId || 'TNT-RETAIL-001';
        const resolvedBusinessType =
          data.tenant?.businessType ||
          data.user?.businessType ||
          (assignedTenantId === 'TNT-WHOLESALE-002' ? 'WHOLESALE_DISTRIBUTOR' : 'RETAIL_PHARMACY');
        storage.setItem('auth_token', data.token);
        storage.setItem('tenant_id', assignedTenantId);
        storage.setItem('tenant_business_type', resolvedBusinessType);
        if (data.tenant?.businessName) {
          storage.setItem('tenant_business_name', data.tenant.businessName);
        }
        const resolvedRole = normalizeClientRole(data.user.role);
        const normalizedUserPayload = { ...data.user, role: resolvedRole };
        storage.setItem('auth_user', JSON.stringify(normalizedUserPayload));
        storage.setItem('auth_base_role', resolvedRole);

        setTenantId(assignedTenantId);
        const tenantUser: User = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: resolvedRole,
          branchId: data.user.branchId || 'BR-001',
          phone: data.user.phone || '',
          regNo: data.user.regNo || undefined,
          active: true
        };
        setUser(tenantUser);
        setBaseRole(resolvedRole);
        setActiveRole(resolvedRole);
        setIsAuthenticated(true);
        setIs2FAVerified(true);

        if (data.tenant?.profile) {
          setStoreProfile((prev) => ({
            ...prev,
            ...data.tenant.profile,
            tenantId: assignedTenantId,
            storeName: data.tenant.businessName || prev.storeName
          }));
        } else {
          fetchStoreProfile(assignedTenantId);
        }

        try {
          (window as any)?.pharmaDesktop?.registerSecuritySession?.(assignedTenantId, data.token);
        } catch {}

        window.location.hash = '#/dashboard';
        return { success: true, redirectRoute: 'dashboard' };
      } catch (err: any) {
        lastError = err?.message || 'Unable to connect to authentication server.';
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
      }
    }

    return { success: false, message: lastError };
  };

  useEffect(() => {
    if (isAuthenticated && tenantId) {
      realtimeSync.start(tenantId);
    } else {
      realtimeSync.stop();
    }
  }, [isAuthenticated, tenantId]);

  useRealtimeRefresh(['settings', 'profile', 'admin'], () => {
    if (isAuthenticated && tenantId) {
      void fetchStoreProfile(tenantId);
      void refreshPolicies();
    }
  });

  const logout = () => {
    realtimeSync.stop();
    try {
      (window as any)?.pharmaDesktop?.registerSecuritySession?.('', '');
    } catch {}
    clearAllApiCache();
    setUser(null);
    setBaseRole('Owner');
    setIsAuthenticated(false);
    setIs2FAVerified(false);
    clearStoredAuthSession();
    if (typeof window !== 'undefined') {
      (window as any).__pharmaLicenseLock = { locked: false, status: 'ACTIVE', message: '' };
    }
    window.location.hash = '';
  };

  const switchRole = (role: Role) => {
    if (baseRole !== 'Owner' && baseRole !== 'Super Admin') {
      return;
    }
    const nextRole = normalizeClientRole(role);
    setActiveRole(nextRole);
    if (user) {
      setUser({ ...user, role: nextRole });
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pharmaseven:role-changed', { detail: { role: nextRole } }));
    }
  };

  const updateStoreProfile = async (profileData: Partial<PharmacyProfile>): Promise<boolean> => {
    try {
      const merged = { ...storeProfile, ...profileData, tenantId };
      setStoreProfile(merged);
      localStorage.setItem(`store_profile_${tenantId}`, JSON.stringify(merged));

      const res = await fetch('/api/tenant/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify(merged)
      });
      return res.ok;
    } catch (e) {
      console.error('Failed to save store profile to cloud:', e);
      return false;
    }
  };

  const verify2FA = (code: string) => {
    const clean = String(code || '').trim();
    if (/^\d{6}$/.test(clean)) {
      setIs2FAVerified(true);
      return true;
    }
    return false;
  };

  // Enterprise Role-Based Access Control Matrix (Reads saved overrides + statutory defaults)
  const hasPermission = (module: string): boolean => {
    const effectiveRole = normalizeClientRole(activeRole);
    if (effectiveRole === 'Super Admin' || effectiveRole === 'Owner') return true;

    const overrideMap: Record<string, string> = {
      pos: 'pos',
      discount_override: 'discount_override',
      compliance: 'compliance',
      purchases: 'purchases',
      medicines: 'medicines',
      batches: 'batches',
      inventory: 'batches',
      accounts: 'accounts',
      admin: 'admin'
    };

    const overrideKey = overrideMap[module];
    if (rbacOverrides && overrideKey && Array.isArray(rbacOverrides[overrideKey])) {
      return rbacOverrides[overrideKey].map(r => normalizeClientRole(r)).includes(effectiveRole);
    }

    switch (module) {
      case 'dashboard':
        return true;
      case 'pos':
        return ['Branch Manager', 'Pharmacist', 'Billing Staff'].includes(effectiveRole);
      case 'b2b_orders':
        return ['Branch Manager', 'Pharmacist', 'Billing Staff'].includes(effectiveRole);
      case 'retailers':
        return ['Branch Manager', 'Billing Staff', 'Accountant'].includes(effectiveRole);
      case 'catalog':
        return ['Branch Manager', 'Pharmacist', 'Billing Staff', 'Inventory Manager'].includes(effectiveRole);
      case 'warehouses':
        return ['Branch Manager', 'Inventory Manager'].includes(effectiveRole);
      case 'discount_override':
        return ['Branch Manager'].includes(effectiveRole);
      case 'medicines':
        return ['Branch Manager', 'Pharmacist', 'Inventory Manager'].includes(effectiveRole);
      case 'batches':
      case 'inventory':
        return ['Branch Manager', 'Pharmacist', 'Inventory Manager'].includes(effectiveRole);
      case 'purchases':
        return ['Branch Manager', 'Accountant', 'Inventory Manager'].includes(effectiveRole);
      case 'sales':
        return ['Branch Manager', 'Pharmacist', 'Billing Staff', 'Accountant'].includes(effectiveRole);
      case 'customers':
        return ['Branch Manager', 'Pharmacist', 'Billing Staff'].includes(effectiveRole);
      case 'suppliers':
        return ['Branch Manager', 'Accountant', 'Inventory Manager'].includes(effectiveRole);
      case 'accounts':
        return ['Branch Manager', 'Accountant'].includes(effectiveRole);
      case 'reports':
        return ['Branch Manager', 'Accountant', 'Pharmacist'].includes(effectiveRole);
      case 'compliance':
        return ['Branch Manager', 'Pharmacist'].includes(effectiveRole);
      case 'sync':
      case 'settings':
        return true;
      case 'admin':
      case 'subscription':
        return false;
      default:
        return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeRole,
        baseRole,
        tenantId,
        storeProfile,
        isAuthenticated,
        is2FAVerified,
        login,
        logout,
        switchRole,
        switchTenant,
        updateStoreProfile,
        refreshPolicies,
        verify2FA,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
