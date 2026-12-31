// PHARMA SEVEN – Client JWT Structural & Expiry Guard Helpers

export interface DecodedJwtPayload {
  exp?: number;
  iat?: number;
  role?: string;
  email?: string;
  tenantId?: string;
  [key: string]: unknown;
}

export function parseJwtPayload(token?: string | null): DecodedJwtPayload | null {
  try {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const parts = raw.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const jsonStr = decodeURIComponent(
      atob(b64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonStr);
    return parsed && typeof parsed === 'object' ? (parsed as DecodedJwtPayload) : null;
  } catch {
    return null;
  }
}

export function isJwtExpiredOrInvalid(token?: string | null, expectedRoles?: string[]): boolean {
  const payload = parseJwtPayload(token);
  if (!payload) return true;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now() + 5000) {
    return true;
  }
  if (expectedRoles && expectedRoles.length > 0) {
    const roleUpper = String(payload.role || '').toUpperCase();
    if (!expectedRoles.includes(roleUpper)) return true;
  }
  return false;
}

export function getValidStoredToken(keys: string[], expectedRoles?: string[]): string | null {
  for (const key of keys) {
    for (const store of [localStorage, sessionStorage]) {
      try {
        const val = store.getItem(key);
        if (!val) continue;
        if (isJwtExpiredOrInvalid(val, expectedRoles)) {
          store.removeItem(key);
          continue;
        }
        return val;
      } catch {
        // ignore storage errors
      }
    }
  }
  return null;
}
