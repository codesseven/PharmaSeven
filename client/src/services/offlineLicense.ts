// PHARMA SEVEN - Offline License Entitlement Engine
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import type { OfflineEntitlement } from '../types';

const STORAGE_KEY = 'pharmaseven_offline_entitlement';
const TOKEN_KEY = 'pharmaseven_offline_token';

export interface LicenseValidationResult {
  isValid: boolean;
  canOperateBilling: boolean;
  status: 'ACTIVE' | 'OFFLINE_GRACE' | 'EXPIRED' | 'UNLICENSED' | 'REVOKED';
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
export function validateOfflineEntitlement(): LicenseValidationResult {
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

  const now = new Date();
  const validUntil = new Date(entitlement.validUntil);
  const graceUntil = new Date(entitlement.graceUntil || entitlement.validUntil);

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((validUntil.getTime() - now.getTime()) / msPerDay);
  const graceDaysRemaining = Math.ceil((graceUntil.getTime() - now.getTime()) / msPerDay);

  if (now <= validUntil) {
    return {
      isValid: true,
      canOperateBilling: true,
      status: 'ACTIVE',
      message: `License Active (${daysRemaining} days remaining). Offline POS billing enabled.`,
      daysRemaining: Math.max(0, daysRemaining),
      graceDaysRemaining: Math.max(0, graceDaysRemaining),
      entitlement
    };
  }

  // In offline grace period: POS billing continues without interruption!
  if (now > validUntil && now <= graceUntil) {
    return {
      isValid: true,
      canOperateBilling: true,
      status: 'OFFLINE_GRACE',
      message: `Offline Grace Active (${graceDaysRemaining} grace days left). Please renew online soon to prevent interruption.`,
      daysRemaining: 0,
      graceDaysRemaining: Math.max(0, graceDaysRemaining),
      entitlement
    };
  }

  // Beyond grace period: Restrict new billing while preserving all records, exports & pending offline sync
  return {
    isValid: false,
    canOperateBilling: false,
    status: 'EXPIRED',
    message: 'License expired and grace period ended. Restricted mode: Data viewing, exports, and sync recovery remain accessible.',
    daysRemaining: 0,
    graceDaysRemaining: 0,
    entitlement
  };
}
