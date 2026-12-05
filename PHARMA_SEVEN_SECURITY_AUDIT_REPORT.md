# PHARMA SEVEN – SECURITY AUDIT REPORT

**Date:** 2026-12-05  
**Target:** PHARMA SEVEN Multi-Tenant SaaS Pharmacy ERP (`backend/`, `client/`, `electron/`, `Dockerfile`)  
**Verification Run:** `backend/dist/src/main.js` on `127.0.0.1:5097` (`task-1507` + `SPOT_CHECK`)

---

## 1. Security Control Verification Matrix

| Control Area | Vulnerability Addressed | Remediation Implemented | Observed Result | Status |
| --- | --- | --- | --- | --- |
| **Password & Backdoor Auth** | Empty password bypass, `Codesseven@2026`, `Pharma@2026`, `.includes('codesseven')`, `OwnerPassword2026!` | Strict `bcrypt.compare` in `auth.service.ts`, `subadmin.service.ts`, `superadmin.service.ts` | Empty pwd `401`; backdoors `401`; SubAdmin bypass `401`; wrong SuperAdmin pwd `401` | **FIXED** *(Dev DB seed `admin@codesseven.com` must still be rotated)* |
| **JWT Signing & Guard Enforcement** | `jwt.decode()` without signature verification; unguarded `superadmin` / `distributor` / `retailer/b2b` routes | `TenantGuard`, `SuperAdminGuard`, centralized `getJwtSecret()`, active user/tenant/device checks | `GET /api/distributor/all` `401`; `GET /api/b2b/retailer/orders` `401`; `GET /api/super-admin/search/omni` `401` | **PASS** |
| **Multi-Tenant Isolation (IDOR Prevention)** | Spoofable `x-tenant-id`, `?tenantId=` query overrides, silent defaults (`TNT-RETAIL-001`, `TNT-WHOL-2665`, `findFirst`) | `TenantGuard` + `@CurrentTenant()` + verified `req.tenantId` in `distributor.controller.ts`, `sectors.controller.ts`, `partners.service.ts`, `sync.service.ts` | Spoofed `x-tenant-id` (`403`); spoofed `?tenantId=` on `/distributor/profile` (`403 FORBIDDEN_TENANT_ACCESS`); cross-tenant `switch-business` (`403`) | **FIXED** |
| **License & OTP Integrity** | Forged license activation, auto-provisioned 365-day licenses, hardcoded `'789012'` OTP, stubbed 2FA `{ verified: true }` | `signLicenseKeySignature`/`verifyLicenseKeySignature`, CSPRNG `generateSecureOtp()`, `verifyTwoFactorChallenge()`, HMAC `paymentWebhook` verification | Fake license `PS-FAKE-9999-XXXX` (`400`); wrong OTP `789012` (`400`); failed 2FA `000000` (`401`) | **FIXED** |
| **Brute-Force Rate Limiting & HTTP Headers** | Unlimited auth attempts, unbounded `rateLimitMap` memory growth, missing security headers, permissive CORS in prod | `15` attempts/min shield + map pruning on login/forgot-password routes, OWASP headers (`nosniff`, `SAMEORIGIN`, HSTS on TLS, `X-Powered-By` stripped), `ALLOWED_ORIGINS` prod whitelist | `/api/auth/forgot-password` burst returned HTTP `429` (`rateLimiter429: true`) | **PASS** |
| **SSRF & Archive Bomb Protection** | Arbitrary internal URL fetch via AI gateway config; unbounded ZIP/XLSX memory expansion | `assertSafeExternalUrl()` blocking `localhost`/`127.*`/`169.254.*`/RFC1918; `MAX_ENTRY_BYTES=8MB`, `MAX_TOTAL_BYTES=24MB`, max 150 entries in `ai-attachments.service.ts` | `assertSafeExternalUrl('http://127.0.0.1:8080/secret')` blocked (`ssrfBlocked: true`) | **FIXED** |
| **Backup Path Traversal & Integrity** | Unconstrained backup file paths, unverified backup claims | Confined `/api/desktop/backup` & `verify` to `this.backupDir`; Electron WAL checkpoint + `VACUUM INTO` + SHA-256 + `PRAGMA integrity_check` | `POST /api/desktop/backup` (`201`) + verify returned `valid: true`, `tableCount: 61`, 64-char SHA-256 | **FIXED** |
| **Client XSS, Formula Injection & Data Leaks** | Raw `document.write` HTML injection, `new RegExp(search)` DoS/crash, CSV formula injection, external `api.qrserver.com` UPI leak | `client/src/utils/securityHelpers.ts` (`escapeHtml`, `escapeRegExp`, `sanitizeCsvCell`); offline `qrcode` DataURL generation; dev-only demo login buttons | Vite build `0` errors; `test-upi-and-receipt-terms.js` offline QR verified | **FIXED** |
| **Electron IPC & Container Hardening** | Permissive IPC origins, `will-navigate` exposure, Docker running as root | `assertLocalSender(evt)`, `webSecurity: true`, navigation whitelist in `electron/main.cjs`; non-root `USER node` + DB healthcheck in `Dockerfile` | Desktop `.exe` + ASAR packaged (`DESKTOP_BUILD_EXIT=0`) | **FIXED** |

---

## 2. Residual Security Risks & Required Operations Actions

1. **Rotate Pre-Seeded SuperAdmin Credentials (`OPEN-001` — HIGH):**
   During testing (`task-1463`), `POST /api/super-admin/auth/login` with `admin@codesseven.com` / `Codesseven@2026` returned `200` because the **database seed row** still held the dev bcrypt hash, whereas any wrong password returned `401`. Before public launch, reset the password hash for `admin@codesseven.com` and any demo SubAdmin/Tenant accounts using strong unique passwords.
2. **Production Runtime Secrets (HIGH):**
   Default non-prod fallback strings are safe ONLY for local dev/test. Production containers MUST set high-entropy random secrets (`>= 32 bytes`) for `JWT_SECRET`, `PHARMASEVEN_LICENSE_MASTER_SECRET`, and `CODESSEVEN_WEBHOOK_SECRET`.
3. **Production CORS & TLS (HIGH):**
   Set `NODE_ENV=production` and an explicit comma-separated `ALLOWED_ORIGINS` (HTTPS domain(s) only), terminated behind HTTPS/TLS reverse proxy (Nginx/Caddy/Cloudflare/Render).
4. **Windows Code Signing (MEDIUM):**
   `release/PharmaSeven_Setup_v1.0.0.exe` and `release/win-unpacked/Pharma Seven.exe` were built without a code-signing certificate (`signing is skipped`). Sign installers with an Authenticode certificate before customer distribution.
5. **External Gateway Live Validation (BLOCKED):**
   Live Razorpay webhook HMAC replay, external AI provider TLS validation, and SMTP/SMS/WhatsApp credential secret storage are **BLOCKED** pending staging merchant credentials.
