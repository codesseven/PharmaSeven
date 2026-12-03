# PHARMA SEVEN – Backup, Integrity Verification & Disaster Recovery Guide

## 1. Automated & Manual Backup Strategy
All backups use SQLite's online transactional **`VACUUM INTO`** engine (`createSqliteAtomicBackup` in `backend/src/prisma/sqlite-bootstrap.ts`), guaranteeing a consistent snapshot even while POS billing counters are actively writing transactions.

Every backup produces three files:
1. `PharmaSeven_<TAG>_<TIMESTAMP>.db` — Full consistent SQLite database snapshot.
2. `PharmaSeven_<TAG>_<TIMESTAMP>.db.sha256` — Cryptographic SHA-256 checksum sidecar.
3. `PharmaSeven_<TAG>_<TIMESTAMP>.db.meta.json` — Timestamp, byte size, table count, and verification metadata.

### Backup Schedules & Locations
* **Scheduled Automatic Backup:** Runs every 6 hours automatically while PHARMA SEVEN Desktop runs (`<DataDir>\backups\PharmaSeven_SCHEDULED_*.db`).
* **On-Demand & System Tray Backup:** Available from **Settings → Desktop Database Storage, Atomic Backup & Cloud Sync Governance → Backup Now** or System Tray → **Create Verified Backup Now**.
* **External Drive Backup:** Click **External Drive Backup** inside Settings to save a verified snapshot directly onto a USB pendrive, external HDD, or secondary partition.

## 2. Backup Integrity Verification
* Click **Verify SHA-256** beside any snapshot in **Settings**, or invoke `POST /api/desktop/backup/verify`.
* The verifier opens the backup read-only, runs `PRAGMA integrity_check;`, verifies table count (`>= 10` tables), and validates the SHA-256 hash against the `.sha256` file.

## 3. Safe Database Restore Procedure
1. Open **Settings → Desktop Database Storage, Atomic Backup & Cloud Sync Governance** (Main Owner only).
2. Click **Restore** next to any verified backup snapshot.
3. PHARMA SEVEN automatically:
   * Verifies the target snapshot (`PRAGMA integrity_check` + SHA-256).
   * Takes a **Pre-Restore Safety Snapshot** (`PRE_RESTORE_SAFETY`) of your current database.
   * Stops the local NestJS service gracefully (`SIGTERM`).
   * Cleans stale `-wal` / `-shm` files and copies the verified snapshot to `pharmaseven.db`.
   * Restarts the background service and reloads the application UI.

## 4. Automatic Corruption Recovery
If sudden hardware failure corrupts `pharmaseven.db`, PHARMA SEVEN quarantines the damaged file into `<DataDir>\backups\corrupt_<timestamp>.db`, locates the newest SHA-256 valid snapshot, and restores operations automatically on startup.
