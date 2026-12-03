// PHARMA SEVEN - Cloud-Only REST Client for iOS & Android
// Strict Policy: Zero local offline ERP or offline POS billing on mobile devices.

import * as SecureStore from 'expo-secure-store';
import * as Network from 'expo-network';

const KEY_CLOUD_URL = 'pharma_cloud_url';
const KEY_AUTH_SESSION = 'pharma_auth_session';

export interface MobileSession {
  token: string;
  tenantId: string;
  businessName: string;
  businessType: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    branchName?: string;
  };
}

let memoryCloudUrl = 'https://pharmaseven-erp.onrender.com';
let memorySession: MobileSession | null = null;
let onCloudDisconnectedListener: (() => void) | null = null;

export function setOnCloudDisconnected(cb: (() => void) | null) {
  onCloudDisconnectedListener = cb;
}

export async function getCloudUrl(): Promise<string> {
  try {
    const saved = await SecureStore.getItemAsync(KEY_CLOUD_URL);
    if (saved) {
      memoryCloudUrl = saved.replace(/\/+$/, '');
      return memoryCloudUrl;
    }
  } catch {
    // ignore
  }
  return memoryCloudUrl;
}

export async function setCloudUrl(url: string): Promise<string> {
  const clean = url.trim().replace(/\/+$/, '');
  memoryCloudUrl = clean;
  try {
    await SecureStore.setItemAsync(KEY_CLOUD_URL, clean);
  } catch {
    // ignore
  }
  return clean;
}

export async function saveSession(session: MobileSession): Promise<void> {
  memorySession = session;
  try {
    await SecureStore.setItemAsync(KEY_AUTH_SESSION, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export async function loadSession(): Promise<MobileSession | null> {
  if (memorySession) return memorySession;
  try {
    const raw = await SecureStore.getItemAsync(KEY_AUTH_SESSION);
    if (raw) {
      memorySession = JSON.parse(raw);
      return memorySession;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function clearSession(): Promise<void> {
  memorySession = null;
  try {
    await SecureStore.deleteItemAsync(KEY_AUTH_SESSION);
  } catch {
    // ignore
  }
}

export async function checkCloudConnectivity(): Promise<{
  online: boolean;
  serverTimeUtc?: string;
  error?: string;
}> {
  try {
    const net = await Network.getNetworkStateAsync();
    if (net.isConnected === false || net.isInternetReachable === false) {
      return { online: false, error: 'Device network / Wi-Fi / Cellular data disconnected.' };
    }
  } catch {
    // Continue to HTTP reachability check
  }

  const base = await getCloudUrl();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${base}/api/sync/status`, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      if (json.online === false) {
        return { online: false, error: 'PHARMA SEVEN Cloud server unavailable.' };
      }
      return { online: true, serverTimeUtc: json.serverTimeUtc };
    }
    return { online: false, error: `Cloud server returned HTTP ${res.status}` };
  } catch (err: any) {
    return { online: false, error: err?.message || 'Unable to reach Central Cloud API server.' };
  }
}

export async function cloudFetch<T = any>(
  path: string,
  options: { method?: string; body?: any } = {}
): Promise<T> {
  const base = await getCloudUrl();
  const sess = await loadSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (sess?.tenantId) headers['x-tenant-id'] = sess.tenantId;
  if (sess?.token) headers['Authorization'] = `Bearer ${sess.token}`;

  let res: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    res = await fetch(`${base}/api${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
    clearTimeout(timer);
  } catch (netErr: any) {
    // Cloud connectivity lost during live request -> enforce Mobile Cloud-Only Lock immediately
    if (onCloudDisconnectedListener) onCloudDisconnectedListener();
    throw new Error(`CLOUD_UNREACHABLE: ${netErr?.message || 'Internet connection lost.'}`);
  }

  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    throw new Error(json?.message || json?.error || `HTTP ${res.status}`);
  }
  return json as T;
}

export async function loginToCloud(identifier: string, password: string): Promise<MobileSession> {
  const data = await cloudFetch<any>('/auth/login', {
    method: 'POST',
    body: { identifier, password }
  });
  const sess: MobileSession = {
    token: data.token,
    tenantId: data.tenant?.id || data.user?.tenantId,
    businessName: data.tenant?.businessName || 'Pharmacy Store',
    businessType: data.tenant?.businessType || 'RETAIL_PHARMACY',
    user: data.user
  };
  await saveSession(sess);
  return sess;
}
