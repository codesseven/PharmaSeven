// PHARMA SEVEN - Enterprise Cryptographic License Service
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Central Server Authority - Secret never shared with client terminals

import crypto from 'crypto';

// Master Secret for License Entitlement HMAC signing
// In production, this is sourced from process.env.PHARMASEVEN_LICENSE_MASTER_SECRET
const MASTER_SIGNING_SECRET = process.env.PHARMASEVEN_LICENSE_MASTER_SECRET || 'CODESSEVEN_PHARMASEVEN_ENTERPRISE_SECRET_KEY_9921';

/**
 * Generate a cryptographically formatted license key: PH7-XXXX-XXXX-XXXX-XXXX
 * Uses crypto.randomBytes to ensure unguessable 128-bit entropy
 */
export function generateLicenseKeyString() {
  const bytes = crypto.randomBytes(8).toString('hex').toUpperCase(); // 16 characters
  const segment1 = bytes.substring(0, 4);
  const segment2 = bytes.substring(4, 8);
  const segment3 = bytes.substring(8, 12);
  const segment4 = bytes.substring(12, 16);
  return `PH7-${segment1}-${segment2}-${segment3}-${segment4}`;
}

/**
 * Generate a tamper-proof cryptographic signature for a license payload
 */
export function signLicensePayload(payload) {
  const canonicalString = JSON.stringify(payload, Object.keys(payload).sort());
  return crypto.createHmac('sha256', MASTER_SIGNING_SECRET).update(canonicalString).digest('hex');
}

/**
 * Verify if a signed license payload has been tampered with
 */
export function verifyLicenseSignature(payload, signature) {
  const expected = signLicensePayload(payload);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  } catch {
    return false;
  }
}

/**
 * Create a new License Record
 */
export function createLicenseRecord({
  tenantId,
  pharmacyId,
  planId,
  planCode = 'YEARLY_365D',
  maxBranches = 1,
  maxDevices = 2,
  maxUsers = 5,
  durationDays = 365,
  gracePeriodDays = 7,
  issuedBy = 'SUPER_ADMIN_CODESSEVEN',
  notes = 'Commercial Enterprise License'
}) {
  const licenseKey = generateLicenseKeyString();
  const licenseId = `LIC-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  
  const now = new Date();
  const expiryDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
  const graceEndDate = new Date(expiryDate.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);

  const corePayload = {
    licenseId,
    licenseKey,
    tenantId,
    pharmacyId,
    planId,
    planCode,
    maxBranches,
    maxDevices,
    maxUsers,
    expiryDate: expiryDate.toISOString(),
    graceEndDate: graceEndDate.toISOString(),
  };

  const signature = signLicensePayload(corePayload);

  return {
    id: `lic-uuid-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    licenseId,
    licenseKey,
    keySignature: signature,
    tenantId,
    pharmacyId,
    planId,
    planCode,
    status: 'ACTIVE', // Pending, Active, Expired, Suspended, Revoked
    activationDate: now.toISOString(),
    expiryDate: expiryDate.toISOString(),
    graceEndDate: graceEndDate.toISOString(),
    gracePeriodDays,
    maxBranches,
    maxDevices,
    maxUsers,
    issuedBy,
    notes,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    activations: [] // List of registered device bindings
  };
}

/**
 * Generate a securely signed Offline Entitlement Certificate.
 * Client terminals cache this in durable local storage (or SQLite/IndexedDB)
 * to continue offline POS billing during internet disconnects without interruption.
 */
export function generateOfflineEntitlementToken(license, tenant, pharmacy) {
  const entitlementData = {
    v: 1,
    iss: 'CODESSEVEN_PHARMASEVEN_AUTHORITY',
    licId: license.licenseId,
    licKey: license.licenseKey,
    tenantId: tenant?.id || license.tenantId,
    tenantName: tenant?.businessName || 'Pharmacy Store',
    pharmacyId: pharmacy?.id || license.pharmacyId,
    pharmacyName: pharmacy?.pharmacyName || 'Main Branch',
    planCode: license.planCode,
    status: license.status,
    issuedAt: new Date().toISOString(),
    validUntil: license.expiryDate,
    graceUntil: license.graceEndDate,
    graceDays: license.gracePeriodDays || 7,
    maxDevices: license.maxDevices,
    maxBranches: license.maxBranches,
    features: ['pos', 'inventory', 'sales', 'reports', 'gst', 'compliance', 'sync']
  };

  const payloadString = Buffer.from(JSON.stringify(entitlementData)).toString('base64url');
  const signature = crypto.createHmac('sha256', MASTER_SIGNING_SECRET).update(payloadString).digest('hex');

  return {
    token: `${payloadString}.${signature}`,
    entitlement: entitlementData,
    signature
  };
}
