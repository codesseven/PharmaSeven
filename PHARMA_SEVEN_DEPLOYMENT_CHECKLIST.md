# PHARMA SEVEN – FINAL PRODUCTION DEPLOYMENT CHECKLIST

**Target Version:** `1.0.0`  
**Pre-Audit Checkpoint Commit (`git stash create`):** `975919a48cec345009beec85a0ac22b6bde864ea`  
**Status Legend:** `PASS` | `BLOCKED` | `NOT TESTED`

---

## 1. Pre-Deployment Gate Summary

| Stage | Gate | Status | Notes / Action Required |
| --- | --- | --- | --- |
| **Code & Build** | Client `tsc -b && vite build` | **PASS** | Exited `0` (`dist/index.html`, `3,809.10 kB` main bundle). |
| **Code & Build** | Backend `tsc -p tsconfig.build.json` | **PASS** | Exited `0` (`backend/dist/src/main.js`). |
| **Code & Build** | Desktop Electron NSIS Packaging (`npm run build:desktop`) | **PASS** | Produced `release\PharmaSeven_Setup_v1.0.0.exe` (`119.2 MB`) & `release\win-unpacked\Pharma Seven.exe` (`238.54 MB`). Unsigned binary. |
| **Security** | Rotate DB seed SuperAdmin & demo credentials | **BLOCKED** | Must rotate `admin@codesseven.com` (`Codesseven@2026` hash currently in dev DB) and remove/disable demo tenant accounts before cutover. |
| **Infrastructure** | Configure Production Secrets & Environment | **BLOCKED** | Provision `DATABASE_URL`, `JWT_SECRET`, `PHARMASEVEN_LICENSE_MASTER_SECRET`, `CODESSEVEN_WEBHOOK_SECRET`, `NODE_ENV=production`, `ALLOWED_ORIGINS`. |
| **AI & Messaging** | Provision Cloud LLM, Razorpay, SMTP, SMS, WhatsApp Keys | **BLOCKED** | Currently unconfigured (`activeProviders: []`). |
| **Hardware & GUI** | Final UAT with Live Thermal Printer, Scanner & Signed Installer | **NOT TESTED** | Test on clean target Windows PC using USB HID scanner (`CR/Enter` suffix) and ESC/POS printer after signing `.exe`. |

---

## 2. Step-by-Step Production Environment Setup

### A. Required Environment Variables (Cloud Backend / `Dockerfile`)
- [ ] `NODE_ENV=production`
- [ ] `PORT=5000`
- [ ] `DATABASE_URL=postgresql://<user>:<strong-password>@<db-host>:5432/pharmaseven?sslmode=require`
- [ ] `ALLOWED_ORIGINS=https://app.yourdomain.com,https://admin.yourdomain.com`
- [ ] `JWT_SECRET=<64-char hex random secret>`
- [ ] `PHARMASEVEN_LICENSE_MASTER_SECRET=<64-char hex random secret>`
- [ ] `CODESSEVEN_WEBHOOK_SECRET=<64-char hex random secret>`
- [ ] `PHARMA_CLOUD_URL=https://api.yourdomain.com`
- [ ] Optional Third-Party Keys:
  - [ ] `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` (for live AI Support Brain)
  - [ ] `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (or active payment provider keys)
  - [ ] SMTP / SMS OTP / WhatsApp Business provider credentials

### B. Database Migration & Initial Data Hygiene
- [ ] Run Prisma migrations on empty/staging PostgreSQL: `npx --prefix backend prisma migrate deploy` (never `prisma db push --force-reset` on live customer data).
- [ ] Verify backup volume / automated daily `pg_dump` + offsite encrypted snapshot retention (>= 30 days) + test restore drill.
- [ ] Rotate password hash for `admin@codesseven.com` in `super_admins` table immediately after initial migration/seed.
- [ ] Confirm demo tenants (`admin@apexcare.com`, `wholesale@pharmaseven.com`, etc.) are removed or marked inactive in production.

### C. Cloud Server & Reverse Proxy Cutover
- [ ] Deploy container built from updated `Dockerfile` (runs as non-root `USER node`, persistent `/var/lib/pharmaseven`, healthcheck against `/api/database/status`).
- [ ] Enable HTTPS/TLS 1.2+ on reverse proxy / load balancer with HSTS enabled.
- [ ] Verify `/api/database/status` returns `databaseConnected: true` and `NODE_ENV=production` blocks unapproved CORS origins.
- [ ] Verify SuperAdmin login works with new rotated credentials and returns `401` on old defaults.

### D. Desktop Application Distribution (`Windows`)
- [ ] Sign `release\win-unpacked\Pharma Seven.exe` and `release\PharmaSeven_Setup_v1.0.0.exe` with Authenticode / EV Code Signing Certificate (`CSC_LINK` + `CSC_KEY_PASSWORD` before `npm run build:desktop`).
- [ ] Test clean install on a sandbox Windows 10/11 machine without dev Node/Postgres installed.
- [ ] Verify online sync (`/api/sync/status`), offline emergency billing snapshot, 24h offline timer, backup creation/SHA-256 verification, and hardware barcode/thermal printer output (`F2` POS checkout).
