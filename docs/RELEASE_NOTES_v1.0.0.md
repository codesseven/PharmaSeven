# PHARMA SEVEN Cloud-First ERP + 24h Emergency POS – Release Notes (v1.0.0)

**Release Date:** 2026-12-03  
**Package Artifact:** `release\PharmaSeven_Setup_v1.0.0.exe` (Windows x64)  
**Authority:** CODESSEVEN  

---

## Architecture & Key Capabilities
1. **Cloud-First Central PostgreSQL ERP:**
   * All authorized ERP modules (Retail, Wholesale/B2B, Hospital Multi-Ward, Stockist, Manufacturing, Surgical, Doctor, Purchases, Inventory, Accounts & Double-Entry GST, Compliance, CRM, Admin/SuperAdmin/SubAdmin) operate exclusively through the centralized NestJS + PostgreSQL Cloud REST API when online.
2. **24-Hour Emergency Offline POS – Windows Desktop ONLY:**
   * Automatically activates when Cloud connectivity is lost on Windows Desktop terminals (`Pharma Seven.exe`).
   * Strictly restricts the application to **Emergency POS Billing + Cached Product Search + Cached Price/Tax + Stale Stock Snapshot Banner + Invoice Printing** — locking out all other ERP modules (`503 OFFLINE_RESTRICTED_DESKTOP_POS_ONLY`).
   * Enforces a persistent, HMAC-sealed, anti-clock-tampering **24-hour ceiling** across app restarts and Windows reboots. Blocks new offline billing after 24 hours while preserving all committed offline bills.
   * Encrypts local SQLite emergency storage with **AES-256-GCM + Windows DPAPI (`safeStorage`)** and HMAC integrity checks.
3. **Android / iOS / Web Cloud-Only Policy:**
   * Disables offline operation and offline POS on mobile/web clients; displays a dedicated connectivity screen whenever internet/cloud is unavailable.
4. **Validated Cloud Recovery & Conflict Reporting:**
   * Automatically uploads pending offline bills upon reconnection via unique `txId` + `idempotencyKey`, validates cloud stock/pricing versions, detects duplicates & stock conflicts without silent overwrites, generates a **Synchronization Report**, and unlocks full ERP only after recovery clears.
5. **Custom Enterprise NSIS Installer (`PharmaSeven_Setup_v1.0.0.exe`):**
   * Installs binaries cleanly into `C:\Program Files\Pharma Seven\` separately from customer Emergency POS database storage (`D:\PharmaSevenData\` → fallback `E:\` → `C:\ProgramData\PharmaSeven\Data`), and preserves pending offline bills unconditionally across upgrades and uninstalls.
