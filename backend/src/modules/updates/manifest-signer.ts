import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface CanonicalUpdateManifest {
  appName: string;
  arch: string;
  channel: string;
  checksumSha256: string;
  downloadUrl: string;
  fileSizeBytes: number;
  isRollback: boolean;
  mandatory: boolean;
  minSupportedVersion: string;
  previousSupportedVersion: string;
  releaseDate: string;
  releaseNotes: {
    features: string[];
    fixes: string[];
    performance: string[];
    security: string[];
  };
  title: string;
  version: string;
}

interface KeyMaterial {
  privateKeyPem: string;
  publicKeyPem: string;
  keyId: string;
}

let cachedKeys: KeyMaterial | null = null;

function resolveServerKeyFile(): string {
  const dataDir =
    process.env.PHARMA_DATA_DIR ||
    path.join(process.env.PROGRAMDATA || process.env.LOCALAPPDATA || process.cwd(), 'PharmaSeven', 'keys');
  const dir = dataDir.endsWith('keys') ? dataDir : path.join(dataDir, 'keys');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'release-signing.ed25519.json');
}

function normalizePem(raw: string): string {
  return String(raw || '')
    .replace(/\\n/g, '\n')
    .trim();
}

export function getOrInitSigningKeys(): KeyMaterial {
  if (cachedKeys) return cachedKeys;

  const envPriv = normalizePem(process.env.UPDATE_MANIFEST_PRIVATE_KEY || '');
  const envPub = normalizePem(process.env.UPDATE_MANIFEST_PUBLIC_KEY || '');
  if (envPriv) {
    const privObj = crypto.createPrivateKey(envPriv);
    const derivedPub = envPub || crypto.createPublicKey(privObj).export({ type: 'spki', format: 'pem' }).toString();
    const keyId = crypto.createHash('sha256').update(derivedPub).digest('hex').slice(0, 16);
    cachedKeys = {
      privateKeyPem: envPriv,
      publicKeyPem: derivedPub,
      keyId: `p7-ed25519-${keyId}`
    };
    return cachedKeys;
  }

  // Persist server-local Ed25519 keypair outside the repository so private keys never sit in Git or client bundles
  const keyFile = resolveServerKeyFile();
  try {
    if (fs.existsSync(keyFile)) {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
      if (parsed?.privateKeyPem && parsed?.publicKeyPem && parsed?.keyId) {
        cachedKeys = parsed;
        return cachedKeys!;
      }
    }
  } catch {
    // Regenerate cleanly if unreadable
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const keyId = `p7-ed25519-${crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 16)}`;
  const mat: KeyMaterial = { privateKeyPem: privateKey, publicKeyPem: publicKey, keyId };

  try {
    fs.writeFileSync(keyFile, JSON.stringify(mat, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Fallback to in-memory key if read-only container
  }

  cachedKeys = mat;
  return mat;
}

export function buildCanonicalManifest(input: Partial<CanonicalUpdateManifest> & { version: string }): CanonicalUpdateManifest {
  const cleanVer = String(input.version || '1.0.0').replace(/^v/i, '').trim();
  const rn = input.releaseNotes || { features: [], fixes: [], performance: [], security: [] };
  return {
    appName: String(input.appName || 'PHARMA SEVEN'),
    arch: String(input.arch || 'x64'),
    channel: String(input.channel || 'STABLE').toUpperCase(),
    checksumSha256: String(input.checksumSha256 || '').toLowerCase().trim(),
    downloadUrl: String(input.downloadUrl || '').trim(),
    fileSizeBytes: Number(input.fileSizeBytes || 0),
    isRollback: Boolean(input.isRollback),
    mandatory: Boolean(input.mandatory),
    minSupportedVersion: String(input.minSupportedVersion || '1.0.0').replace(/^v/i, '').trim(),
    previousSupportedVersion: String(input.previousSupportedVersion || '1.0.0').replace(/^v/i, '').trim(),
    releaseDate: String(input.releaseDate || new Date().toISOString().split('T')[0]),
    releaseNotes: {
      features: Array.isArray(rn.features) ? rn.features.map(String) : [],
      fixes: Array.isArray(rn.fixes) ? rn.fixes.map(String) : [],
      performance: Array.isArray(rn.performance) ? rn.performance.map(String) : [],
      security: Array.isArray(rn.security) ? rn.security.map(String) : []
    },
    title: String(input.title || `PHARMA SEVEN v${cleanVer}`).trim(),
    version: cleanVer
  };
}

export function serializeCanonicalManifest(manifest: CanonicalUpdateManifest): string {
  const stable = buildCanonicalManifest(manifest);
  return JSON.stringify(stable);
}

export function signCanonicalManifest(manifest: CanonicalUpdateManifest): {
  manifest: CanonicalUpdateManifest;
  signature: string;
  signatureAlgorithm: string;
  signerKeyId: string;
  publicKeyPem: string;
} {
  const canonical = buildCanonicalManifest(manifest);
  const payload = Buffer.from(serializeCanonicalManifest(canonical), 'utf8');
  const keys = getOrInitSigningKeys();
  const signature = crypto.sign(null, payload, crypto.createPrivateKey(keys.privateKeyPem)).toString('base64');
  return {
    manifest: canonical,
    signature,
    signatureAlgorithm: 'Ed25519-SHA256',
    signerKeyId: keys.keyId,
    publicKeyPem: keys.publicKeyPem
  };
}

export function verifyCanonicalManifestSignature(
  manifest: CanonicalUpdateManifest,
  signatureBase64: string,
  publicKeyPem: string
): boolean {
  try {
    if (!signatureBase64 || !publicKeyPem) return false;
    const payload = Buffer.from(serializeCanonicalManifest(manifest), 'utf8');
    return crypto.verify(null, payload, crypto.createPublicKey(publicKeyPem), Buffer.from(signatureBase64, 'base64'));
  } catch {
    return false;
  }
}
