# PHARMA SEVEN Cloud-First ERP + 24h Emergency POS – Final QA Report

**Test Date:** 2026-12-03  
**Installer Artifact:** `release\PharmaSeven_Setup_v1.0.0.exe` (`124,652,999` bytes / `118.9 MB`, Windows x64)  
**Desktop Binary:** `release\win-unpacked\Pharma Seven.exe` (Electron `45.6.0`, Embedded Node `24.23.0`)  
**Cloud Central Backend:** NestJS + PostgreSQL (`http://127.0.0.1:5000`)

---

## 1. Automated Verification Summary

| # | Verification Area | Measured / Observed Result | Status |
| :--- | :--- | :--- | :--- |
| 1 | Packaged EXE Emergency Vault Init (`--init-db-only`) | `ExitCode = 0`, created `pharmaseven_emergency.db` cleanly outside app folder | **PASS** |
| 2 | Cloud Central Health & Snapshot Caching | `GET /api/sync/status` (`200`), cached `19` medicines + server UTC timestamp | **PASS** |
| 3 | AES-256-GCM Encryption & Tenant Isolation | Plaintext absent from raw SQLite; cross-tenant query returned `0` items | **PASS** |
| 4 | Offline Commit, Restart Persistence, Clock Tamper & 24h Ceiling | Committed bill preserved; backward clock rollback triggered `clockTamperDetected = true`; `>= 24h` blocked new bills (`OFFLINE_24H_EXPIRED`) | **PASS** |
| 5 | Independent Subscription Expiry Check | Suspended/expired subscription blocked (`SUBSCRIPTION_EXPIRED_READ_ONLY`) while 24h offline timer remained active | **PASS** |
| 6 | Cloud Recovery Sync, Deduplication & Stock Conflicts | Synced `1`, replay skipped as `DUPLICATE_SKIPPED`, over-stock bill flagged `CONFLICT` without overwriting cloud | **PASS** |
| 7 | HMAC Tamper Detection on Disk Modification | Modified `payload_hmac` flagged immediately as `TAMPERED` | **PASS** |
| 8 | Existing Cloud PostgreSQL ERP Routes | `200 OK` on `/api/medicines`, `/api/invoices`, `/api/accounts/dashboard`, `/api/sync/status`, `/api/sync/emergency-snapshot` | **PASS** |

---

## 2. Honest Remaining Limitations & External Dependencies
* **Authenticode Code Signing:** `Windows SDK signtool.exe` and a CA-issued EV/OV `.pfx` certificate were not configured on this build host; `PharmaSeven_Setup_v1.0.0.exe` requires signing via `scripts/sign-windows-exe.ps1` prior to public download.
* **Mobile Cloud-Only Enforcement Scope:** No separate React Native native Android/iOS repository exists in this workspace; cloud-only enforcement (`requiresCloudLockScreen` blocking all offline ERP & POS when `!isDesktopElectron`) is implemented directly in the React application (`SyncContext.tsx`, `App.tsx`, `POSBillingPage.tsx`) covering mobile/WebView user agents, Capacitor, and ReactNativeWebView wrappers.
* **Interactive GUI Walkthrough:** Clean bare-metal Windows VM NSIS click-through and live Electron UI simulation of network disconnect/reconnect should be visually signed off by QA Ops alongside the automated tests above.
