# PHARMA SEVEN Windows Desktop v1.0.0 – Known Issues & External Requirements Report

## 1. Windows Authenticode Digital Code Signing (Pending Customer Certificate)
* **Observation:** During packaging on the build machine, `Windows SDK signtool.exe` and a commercial CA-issued EV/OV Code Signing Certificate (`.pfx` / Hardware Token) were not present (`scripts/sign-windows-exe.ps1` reported `"Windows SDK signtool.exe not found on this build host"`).
* **Impact:** `PharmaSeven_Setup_v1.0.0.exe` and `Pharma Seven.exe` are currently unsigned. On clean Windows 10/11 machines downloaded over the internet, **Microsoft Defender SmartScreen** may show *"Windows protected your PC → More info → Run anyway"*.
* **Resolution:** Before public internet distribution, obtain an **EV or OV Code Signing Certificate** (DigiCert / Sectigo / eMudhra), install the Windows 10/11 SDK, set `$env:SIGN_CERT_PFX` and `$env:SIGN_CERT_PASSWORD`, and run `scripts/sign-windows-exe.ps1`.

## 2. Live Government GSTN / NIC E-Invoice IRP External Integrations
* **Observation:** GSTR-1 / GSTR-3B JSON & CSV exports, variable tax slabs, HSN summary, GSTR-2B mismatch checks, and local SHA-256 E-Invoice IRN / E-Way draft generation are fully functional offline/locally.
* **Limitation:** Direct live push/pull against government **NIC IRP (E-Invoice Portal)** and **GSTN (GSTR-1/2B/3B Filing)** endpoints requires licensed **GSP (GST Suvidha Provider)** production API credentials & OTP/DSC authorization.

## 3. Auto-Update Hosting Endpoint
* **Observation:** The Desktop App checks `https://updates.pharmaseven.codesseven.com/latest.json` (or a custom URL configured in `desktop-config.json`) via `desktop:check-updates`.
* **Limitation:** Until the customer/vendor hosts their signed `latest.json` manifest and installer binary on HTTPS storage (e.g., S3 / Cloudflare R2 / GitHub Releases), offline standalone installations report *"Offline / Local Standalone Mode"* when checking for updates.

## 4. Clean Bare-Metal Windows VM Interactive Wizard Confirmation
* **Observation:** Automated QA verified the packaged `PharmaSeven_Setup_v1.0.0.exe` artifact, `Pharma Seven.exe` runtime (`--init-db-only`), embedded Node 24 backend, SQLite WAL, concurrency, corruption recovery, backup/verify, and expiry rules on the build host.
* **Remaining Verification:** Visual click-through of the interactive NSIS GUI dialogs and Add/Remove Programs uninstall flow on a separate wiped bare-metal Windows 10/11 VM should be signed off as a final pre-distribution smoke step by QA/Release Ops.
