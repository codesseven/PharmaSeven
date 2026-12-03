# PHARMA SEVEN – Cloud-First Database Architecture & 24h Emergency POS Vault

## 1. Primary Cloud-First Architecture
* **Central Cloud Database:** **PostgreSQL** (`backend/prisma/schema.prisma`) accessed via centralized **NestJS REST APIs** (`backend/src/`).
* **Online Operations:** All ERP modules (POS, Purchases, Inventory, Wholesale/B2B, Hospital Multi-Ward, Accounts & GST, Compliance, Customers, Suppliers, CRM, Admin, Super Admin, Sub Admin) read and write live PostgreSQL data only when internet & Cloud connectivity are active.
* **Mobile Clients (Android / iOS):** 100% Cloud-dependent. No local offline database or offline billing is permitted on mobile devices; loss of connectivity renders a dedicated connectivity lock screen.

## 2. Desktop-ONLY 24-Hour Encrypted Emergency Offline POS Database
When internet/Cloud connectivity drops on an authorized Windows Desktop Electron terminal (`electron/main.cjs` + `electron/emergency-offline.cjs`):
* **Location (Isolated from App Folder):** `<DataDir>\db\pharmaseven_emergency.db` (Default `D:\PharmaSevenData\db\pharmaseven_emergency.db` -> `E:\` -> `C:\ProgramData\PharmaSeven\Data`), initialized via Node 24 `node:sqlite` (`WAL`, `synchronous = FULL`).
* **Encryption & Integrity:** Catalog cache, pending offline bills, and timer state are encrypted at rest with **AES-256-GCM** (keys protected via Windows DPAPI `safeStorage`) and sealed with **HMAC-SHA256** verification (`TAMPER_DETECTED` if modified).
* **Tables Inside `pharmaseven_emergency.db`:**
  1. `emergency_timer_state`: Persistent 24-hour (`86,400,000 ms`) timer sealed with HMAC and backed up to `.timer_seal.json`.
  2. `emergency_catalog_cache`: Per-tenant cached POS product search, selling prices, tax rates, and stock snapshot timestamp (`staleWarning: true`).
  3. `emergency_offline_bills`: Committed offline invoices with unique `tx_id`, `idempotency_key`, `status` (`PENDING | SYNCED | CONFLICT | FAILED`), `retry_count`, and conflict error metadata.
  4. `emergency_audit_log`: Encrypted immutable log of offline activation, bill commits, clock tamper attempts, 24h lock events, and sync recovery batches.

## 3. Trusted 24-Hour Timer & Clock-Tampering Defense
* Persists accumulated elapsed offline milliseconds across Electron restarts and Windows reboots (`os.uptime()` monotonic delta + forward wall-clock progression).
* Backward Windows system clock rollbacks (`> 2 minutes`) trigger `clockTamperDetected`, append `CLOCK_TAMPER_DETECTED` audit entries, and advance monotonically without resetting or extending the 24-hour ceiling.
* At `24h 00m`, new offline billing is rejected (`OFFLINE_24H_EXPIRED`), while already committed bills remain safely encrypted until Cloud recovery completes.
* Subscription/license expiration is evaluated independently (`SUBSCRIPTION_EXPIRED_READ_ONLY`).

## 4. Cloud Recovery & Synchronization
On reconnection (`POST /api/sync/push`):
* Validates tenant isolation (`TENANT_ISOLATION_VIOLATION` rejection).
* Deduplicates via `idempotencyKey` (`DUPLICATE_SKIPPED`).
* Detects invoice number collisions and insufficient PostgreSQL batch stock (`CONFLICT` — never silently overwriting cloud records).
* Generates a structured **Synchronization Report** (`SYNCED`, `DUPLICATE_SKIPPED`, `CONFLICT`, `FAILED`) and keeps full ERP locked until recovery conflicts/pending bills are resolved.
