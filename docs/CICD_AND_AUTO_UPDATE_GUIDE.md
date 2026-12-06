# PHARMA SEVEN – Enterprise CI/CD & Secure Auto-Update Guide

## 1. End-to-End Automation Architecture
```text
VS Code Code Update -> git push origin main
  ├── .github/workflows/ci.yml
  │     └── TypeScript Check + ESLint + Prisma Migration Safety Guard + Frontend/Backend Build + Automated Tests
  ├── .github/workflows/deploy-website.yml
  │     └── Builds React SPA -> Deploys to Vercel / Netlify / Render -> HTTP Health Check (supports commit rollback)
  ├── .github/workflows/deploy-backend.yml
  │     └── Builds NestJS API -> Non-destructive `prisma migrate deploy` -> Zero-downtime API Deploy -> Health Checks
  ├── .github/workflows/build-windows-desktop.yml
  │     └── Builds NSIS Setup `.exe` -> Signs Authenticode (`SIGN_CERT_PFX_BASE64`) -> SHA-256 & Ed25519 Manifest
  └── .github/workflows/release-desktop-update.yml (production environment approval gate)
        └── Publishes GitHub Release + Registers Signed Manifest on `POST /api/updates/ci/publish`
              └── Installed Windows Clients Detect Update -> Verify Signature & SHA-256 -> Resume Download ->
                  Check Active POS Billing Lock -> Backup Encrypted SQLite Vault -> Safe Reinstall / Rollback
```

## 2. GitHub Repository Secrets & Variables Guide

### Repository Secrets (`Settings -> Secrets and variables -> Actions -> Secrets`)
| Secret Name | Purpose |
| :--- | :--- |
| `CI_UPDATE_PUBLISH_SECRET` | Shared HMAC/token authenticating `.github/workflows/release-desktop-update.yml` to `POST /api/updates/ci/publish`. |
| `UPDATE_MANIFEST_PRIVATE_KEY` | Ed25519 PKCS8 private key (newlines escaped as `\n` or multiline PEM) for signing release manifests. Never commit to Git or client! |
| `PRODUCTION_DATABASE_URL` | PostgreSQL connection string used by `deploy-backend.yml` for `npx prisma migrate deploy`. |
| `RENDER_DEPLOY_HOOK_URL` | Render/Cloud deploy webhook (or use `WEB_DEPLOY_HOOK_URL` + `BACKEND_DEPLOY_HOOK_URL`). |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Optional standalone Vercel frontend deployment credentials. |
| `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | Optional standalone Netlify frontend deployment credentials. |
| `DEPLOY_SSH_HOST`, `DEPLOY_SSH_USER`, `DEPLOY_SSH_KEY` | Optional VPS PM2 SSH zero-downtime deployment credentials. |
| `SIGN_CERT_PFX_BASE64`, `SIGN_CERT_PASSWORD` | Base64-encoded OV/EV Authenticode `.pfx` certificate + password for Windows SmartScreen trust. |

### Repository Variables (`Settings -> Secrets and variables -> Actions -> Variables`)
| Variable Name | Default / Example |
| :--- | :--- |
| `CLOUD_API_BASE_URL` | `https://pharmaseven-erp.onrender.com` |
| `WEB_PRODUCTION_URL` | `https://pharmaseven-erp.onrender.com` |
| `DEPLOY_APP_PATH` | `/opt/pharmaseven` |

## 3. Generating Ed25519 Manifest Signing Keys (One-Time Setup)
```bash
node -e "const c=require('crypto');const k=c.generateKeyPairSync('ed25519',{publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});console.log('PRIVATE:\n'+k.privateKey);console.log('PUBLIC:\n'+k.publicKey);"
```
- Put `PRIVATE` in Cloud Server env `UPDATE_MANIFEST_PRIVATE_KEY` AND GitHub Secret `UPDATE_MANIFEST_PRIVATE_KEY`.
- Put `PUBLIC` in Cloud Server env `UPDATE_MANIFEST_PUBLIC_KEY` and (optionally for strict key pinning) desktop build env `PHARMA_UPDATE_PUBLIC_KEY`.

## 4. Production Hosting Setup
- **Monolithic Cloud Hosting (Render / Docker):** Uses `Dockerfile`, `render.yaml`, and `scripts/cloud-boot.cjs` (runs `prisma migrate deploy` non-destructively and serves NestJS API + React SPA on port `5000`).
- **Separate Web + API + NGINX:** Use `deploy/vercel.json` for SPA edge hosting, `deploy/ecosystem.config.cjs` (`pm2 start deploy/ecosystem.config.cjs`), and `deploy/nginx.conf.example` (preserves HTTP `Range` passthrough for resumable `.exe` downloads and disables proxy buffering for SSE multi-PC sync).

## 5. Rollback & Approval Workflow
- **Super Admin Portal -> Enterprise Release & Auto-Update Center:**
  - Switch between `STABLE` and `BETA` channels.
  - Stage releases with **Stage for Approval First** (`PENDING_APPROVAL`) and promote via **Approve & Go Live**.
  - Instant **Rollback Here** promotes any prior stable version to active production with signed rollback manifest.
- **Automated Crash Guard on Client PCs:** If an update fails to boot twice (`bootAttempts >= 2`), Electron automatically restores the prior UI bundle while keeping SQLite vaults (`db/pharmaseven.db`, `db/pharmaseven_emergency.db`) untouched.

## 6. Client Store Installation & Automatic Updates
1. First installation: Run `PharmaSeven_Setup_v1.0.0.exe`, enter authorized Installation Secret Key (`PHARMA7-SECRET-2026`), and select customer data drive (`D:\PharmaSevenData` or default `ProgramData`).
2. Ongoing updates: Whenever updates are pushed to `main` or published in Super Admin Portal:
   - App checks `GET /api/updates/windows/latest` on startup, focus, reconnect, and every 3 minutes.
   - Cloud UI updates stage silently in background (`Restart to Update ->` pill in top bar).
   - Native EXE updates display **PHARMA SEVEN UPDATE AVAILABLE** with categorized What's New notes, **Update Now**, **Remind Me Later**, **View Release Notes**, resumable download progress, SHA-256 + signature checks, and active POS billing protection (never interrupts an open cart).
   - Subsequent updates never re-prompt for the Installation Secret Key and preserve all local SQLite data.
