// PHARMA SEVEN - Offline License Entitlement Engine
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import type { OfflineEntitlement } from '../types';
import { getTrustedDate } from '../utils/trustedClock';

const STORAGE_KEY = 'pharmaseven_offline_entitlement';
const TOKEN_KEY = 'pharmaseven_offline_token';

export interface LicenseValidationResult {
  isValid: boolean;
  canOperateBilling: boolean;
  status: 'ACTIVE' | 'OFFLINE_GRACE' | 'EXPIRED' | 'UNLICENSED' | 'REVOKED' | 'SUSPENDED';
  message: string;
  daysRemaining: number;
  graceDaysRemaining: number;
  entitlement: OfflineEntitlement | null;
}

/**
 * Cache signed offline entitlement token in durable browser storage
 */
export function cacheOfflineEntitlement(tokenString: string, entitlementData: OfflineEntitlement): void {
  try {
    localStorage.setItem(TOKEN_KEY, tokenString);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entitlementData));
  } catch (e) {
    console.error('Failed to cache offline license entitlement:', e);
  }
}

export function clearOfflineEntitlement(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Retrieve cached offline entitlement
 */
export function getCachedOfflineEntitlement(): OfflineEntitlement | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Perform local offline validation against cached cryptographic entitlement.
 * This runs locally on POS terminals even if the internet drops to zero connectivity.
 */
export function validateOfflineEntitlement(expectedTenantId?: string): LicenseValidationResult {
  const entitlement = getCachedOfflineEntitlement();
  const rawToken = localStorage.getItem(TOKEN_KEY);

  if (!entitlement || !rawToken) {
    return {
      isValid: false,
      canOperateBilling: false,
      status: 'UNLICENSED',
      message: 'No active license found on this terminal. Please connect online or enter a valid license key.',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      entitlement: null
    };
  }

  if (
    expectedTenantId &&
    entitlement.tenantId &&
    String(entitlement.tenantId).trim().toUpperCase() !== String(expectedTenantId).trim().toUpperCase()
  ) {
    return {
      isValid: false,
      canOperateBilling: false,
      status: 'UNLICENSED',
      message: 'Cached license belongs to a different store account. Syncing entitlement...',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      entitlement: null
    };
  }

  // Token signature structure check (payload.signature)
  const parts = rawToken.split('.');
  if (parts.length !== 2 || !parts[1]) {
    return {
      isValid: false,
      canOperateBilling: false,
      status: 'REVOKED',
      message: 'License cryptographic signature invalid or tampered with.',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      entitlement: null
    };
  }

  const entStatus = String(entitlement.status || 'ACTIVE').toUpperCase();
  if (entStatus === 'SUSPENDED') {
    return {
      isValid: false,
      canOperateBilling: false,
      status: 'SUSPENDED',
      message: 'Store subscription suspended. Software is locked in view-only mode.',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      entitlement
    };
  }
  if (entStatus === 'REVOKED' || entStatus === 'TERMINATED') {
    return {
      isValid: false,
      canOperateBilling: false,
      status: 'REVOKED',
      message: 'License key revoked. Software is locked in view-only mode until a valid license key is activated.',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      entitlement
    };
  }

  const now = getTrustedDate();
  const validUntil = new Date(entitlement.validUntil);
  const msPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((validUntil.getTime() - now.getTime()) / msPerDay);

  if (entStatus !== 'EXPIRED' && now <= validUntil) {
    return {
      isValid: true,
      canOperateBilling: true,
      status: 'ACTIVE',
      message: `License Active (${daysRemaining} days remaining). Offline POS billing enabled.`,
      daysRemaining: Math.max(0, daysRemaining),
      graceDaysRemaining: 0,
      entitlement
    };
  }

  // Strict expiry: immediately lock editing/billing while keeping data view-only & printable
  return {
    isValid: false,
    canOperateBilling: false,
    status: 'EXPIRED',
    message: 'Subscription expired. View-only mode active until renewed.',
    daysRemaining: 0,
    graceDaysRemaining: 0,
    entitlement
  };
}
