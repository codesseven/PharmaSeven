// PHARMA SEVEN - Centralized Security Secrets & Input Guardrails Helper
// Authoritative configuration & SSRF/XSS/Crypto helpers used across guards and services.

import * as crypto from 'crypto';

const DEV_FALLBACK_JWT_SECRET = 'CODESSEVEN_SUPER_ADMIN_JWT_SECRET_8819';
const DEV_FALLBACK_LICENSE_SECRET = 'CODESSEVEN_ENTERPRISE_PHARMA_OFFLINE_SECRET_KEY_9921';

let warnedInsecureJwt = false;
let warnedInsecureLicense = false;

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function getJwtSecret(): string {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (isProductionRuntime()) {
    if (!configured || configured === DEV_FALLBACK_JWT_SECRET || configured.length < 24) {
      throw new Error(
        'FATAL_SECURITY_CONFIG: Production runtime requires a strong unique JWT_SECRET (>= 24 chars).'
      );
    }
    return configured;
  }
  if (!configured || configured === DEV_FALLBACK_JWT_SECRET) {
    if (!warnedInsecureJwt) {
      warnedInsecureJwt = true;
      console.warn('[SECURITY WARNING] Using default development JWT_SECRET. Set a strong JWT_SECRET before production deployment.');
    }
    return DEV_FALLBACK_JWT_SECRET;
  }
  return configured;
}

export function getLicenseSecret(): string {
  const configured = String(process.env.PHARMASEVEN_LICENSE_MASTER_SECRET || '').trim();
  if (isProductionRuntime()) {
    if (
      configured &&
      configured !== DEV_FALLBACK_LICENSE_SECRET &&
      configured !== DEV_FALLBACK_JWT_SECRET &&
      configured.length >= 24
    ) {
      return configured;
    }
    // Derive a unique domain-separated production secret from JWT_SECRET when
    // PHARMASEVEN_LICENSE_MASTER_SECRET is not explicitly provisioned (e.g. Render blueprint).
    const jwtSecret = getJwtSecret();
    return crypto
      .createHmac('sha256', jwtSecret)
      .update('PHARMASEVEN_LICENSE_MASTER_DERIVED_V1')
      .digest('hex');
  }
  if (!configured || configured === DEV_FALLBACK_LICENSE_SECRET) {
    if (!warnedInsecureLicense) {
      warnedInsecureLicense = true;
      console.warn('[SECURITY WARNING] Using default development PHARMASEVEN_LICENSE_MASTER_SECRET.');
    }
    return configured || DEV_FALLBACK_LICENSE_SECRET;
  }
  return configured;
}

export function getWebhookSecret(): string {
  return String(process.env.CODESSEVEN_WEBHOOK_SECRET || '').trim() || getLicenseSecret();
}

export function signLicenseKeySignature(licenseKey: string): string {
  return crypto.createHmac('sha256', getLicenseSecret()).update(String(licenseKey).trim().toUpperCase()).digest('hex');
}

export function verifyLicenseKeySignature(licenseKey: string, storedSignature?: string | null): boolean {
  if (!storedSignature) return false;
  const cleanKey = String(licenseKey).trim().toUpperCase();
  const candidates = [
    crypto.createHmac('sha256', getLicenseSecret()).update(cleanKey).digest('hex'),
    crypto.createHmac('sha256', getJwtSecret()).update(cleanKey).digest('hex'),
    crypto.createHmac('sha256', DEV_FALLBACK_JWT_SECRET).update(cleanKey).digest('hex'),
    crypto.createHmac('sha256', DEV_FALLBACK_LICENSE_SECRET).update(cleanKey).digest('hex')
  ];
  const targetBuf = Buffer.from(storedSignature, 'utf8');
  return candidates.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    return sigBuf.length === targetBuf.length && crypto.timingSafeEqual(sigBuf, targetBuf);
  });
}

export function assertSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('INVALID_URL: Malformed external URL.');
  }
  if (parsed.protocol !== 'https:' && (isProductionRuntime() || parsed.protocol !== 'http:')) {
    throw new Error('INVALID_URL_PROTOCOL: Only HTTPS URLs are permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^fe80:|^fc00:|^fd00:/i.test(host)
  ) {
    throw new Error('SSRF_BLOCKED: Private, loopback, or metadata network targets are forbidden.');
  }
  return parsed;
}

export function generateSecureOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateSecureRandomToken(bytes = 4): string {
  return crypto.randomBytes(bytes).toString('hex').toUpperCase();
}
