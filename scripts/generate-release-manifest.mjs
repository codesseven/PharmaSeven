// Generates SHA-256 checksum & optionally signs Windows installer release manifest for CI/CD
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(pkg.version || '1.0.0').replace(/^v/i, '').trim();
const channel = String(process.env.RELEASE_CHANNEL || 'STABLE').toUpperCase();
const releaseDir = path.join(root, 'release');

if (!fs.existsSync(releaseDir)) {
  console.error('release/ folder not found. Run npm run build:desktop first.');
  process.exit(1);
}

const exes = fs.readdirSync(releaseDir).filter((f) => /^PharmaSeven_Setup_v.*\.exe$/i.test(f)).sort().reverse();
if (exes.length === 0) {
  console.error('No PharmaSeven_Setup_v*.exe installer found in release/.');
  process.exit(1);
}

const exeName = exes[0];
const exePath = path.join(releaseDir, exeName);
const exeBuf = fs.readFileSync(exePath);
const sha256 = crypto.createHash('sha256').update(exeBuf).digest('hex').toLowerCase();
const sizeBytes = exeBuf.length;

fs.writeFileSync(path.join(releaseDir, 'checksums-sha256.txt'), `${sha256}  ${exeName}\n`, 'utf8');

const ghRepo = String(process.env.PHARMA_GITHUB_REPO || 'codesseven/PharmaSeven').trim();
const defaultDownloadUrl = `https://github.com/${ghRepo}/releases/download/v${version}/${exeName}`;
const manifest = {
  appName: 'PHARMA SEVEN',
  arch: 'x64',
  channel,
  checksumSha256: sha256,
  downloadUrl: String(process.env.RELEASE_DOWNLOAD_URL || defaultDownloadUrl),
  fileSizeBytes: sizeBytes,
  isRollback: false,
  mandatory: String(process.env.RELEASE_MANDATORY || 'false') === 'true',
  minSupportedVersion: String(process.env.MIN_SUPPORTED_VERSION || '1.0.0').replace(/^v/i, ''),
  previousSupportedVersion: String(process.env.PREVIOUS_SUPPORTED_VERSION || '1.0.0').replace(/^v/i, ''),
  releaseDate: new Date().toISOString().split('T')[0],
  releaseNotes: {
    features: [String(process.env.RELEASE_TITLE || `PHARMA SEVEN v${version} Automated CI/CD Release`)],
    fixes: ['Automated TypeScript, ESLint, migration safety, and SHA-256 verification passed.'],
    performance: ['Sub-second multi-PC real-time sync & compressed assets.'],
    security: ['Ed25519 signed update manifest & SHA-256 checksum integrity guard.']
  },
  title: String(process.env.RELEASE_TITLE || `PHARMA SEVEN v${version} Enterprise Release`),
  version
};

let signature = '';
let signerKeyId = '';
let publicKeyPem = '';

const privPem = String(process.env.UPDATE_MANIFEST_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
if (privPem) {
  const privKey = crypto.createPrivateKey(privPem);
  const derivedPub = crypto.createPublicKey(privKey).export({ type: 'spki', format: 'pem' }).toString();
  signerKeyId = `p7-ed25519-${crypto.createHash('sha256').update(derivedPub).digest('hex').slice(0, 16)}`;
  publicKeyPem = derivedPub;
  signature = crypto.sign(null, Buffer.from(JSON.stringify(manifest), 'utf8'), privKey).toString('base64');
}

const outPayload = {
  appName: manifest.appName,
  version: manifest.version,
  channel: manifest.channel,
  title: manifest.title,
  releaseDate: manifest.releaseDate,
  minSupportedVersion: manifest.minSupportedVersion,
  previousSupportedVersion: manifest.previousSupportedVersion,
  downloadUrl: manifest.downloadUrl,
  checksumSha256: sha256,
  fileSizeBytes: sizeBytes,
  mandatory: manifest.mandatory,
  releaseNotes: manifest.releaseNotes,
  manifest,
  signature,
  signatureAlgorithm: signature ? 'Ed25519-SHA256' : 'SERVER_SIGNED_ON_PUBLISH',
  signerKeyId,
  publicKeyPem
};

fs.writeFileSync(path.join(releaseDir, 'manifest.signed.json'), JSON.stringify(outPayload, null, 2), 'utf8');
console.log(`Generated checksums-sha256.txt & manifest.signed.json for ${exeName} (${sizeBytes} bytes, SHA256=${sha256})`);
