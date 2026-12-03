# PHARMA SEVEN Smart Pharmacy ERP – Windows Desktop Installation Guide (v1.0.0)

**Authority:** CODESSEVEN  
**Product:** PHARMA SEVEN Enterprise Pharmacy ERP (Windows Desktop Edition)  
**Installer Package:** `PharmaSeven_Setup_v1.0.0.exe`

---

## 1. Before You Begin
* Ensure the computer runs **Windows 10 or Windows 11 (64-bit)**.
* You do **NOT** need Node.js, npm, PostgreSQL, Docker, or any developer software installed. All runtime dependencies (Chromium/Electron, Node 24 runtime, NestJS API engine, React UI, and SQLite engine) are bundled inside `PharmaSeven_Setup_v1.0.0.exe`.
* Administrator privileges are requested once during installation so PHARMA SEVEN can install into `C:\Program Files\Pharma Seven\` and set read/write permissions on your chosen customer data drive.

---

## 2. Step-by-Step Installation Wizard
1. Double-click **`PharmaSeven_Setup_v1.0.0.exe`**.
2. **Welcome Screen:** Review the overview and click **Next**.
3. **Application Directory:** Default path is **`C:\Program Files\Pharma Seven\`**. You may change this path if needed.
4. **Database & Backup Storage Selection:**
   * The wizard automatically recommends **`D:\PharmaSevenData\`** (if `D:` exists), otherwise **`E:\PharmaSevenData\`**, or **`C:\ProgramData\PharmaSeven\Data`**.
   * You may click **Browse...** to select any dedicated local drive or folder.
   * **Important Protection Rule:** The installer strictly blocks placing customer databases inside `C:\Program Files\Pharma Seven\` so application updates or uninstalls never endanger pharmacy records.
5. **Installation & Automatic Database Initialization:**
   * Installer copies application binaries, creates `\db`, `\backups`, `\logs`, and `\exports` folders inside your chosen data directory, sets Windows user permissions, and runs **`Pharma Seven.exe --init-db-only`** to initialize all 56 SQLite database tables with WAL journaling enabled.
6. **Finish:** Keep **"Launch PHARMA SEVEN Smart Pharmacy ERP now"** checked (or launch anytime from the **Desktop** or **Start Menu → Pharma Seven** shortcut).

---

## 3. Upgrades & Uninstallation
* **Upgrading:** Running a newer `PharmaSeven_Setup_vX.Y.Z.exe` reads the existing `HKLM\Software\PharmaSeven\DataDir` registry path and preserves your customer database, backups, and settings automatically.
* **Uninstalling:** Removing PHARMA SEVEN from **Windows Settings → Apps** uninstalls program files from `C:\Program Files\Pharma Seven\`. The uninstaller **keeps your customer database intact by default** and prompts with an explicit **Yes/No confirmation** (defaulting to **No**) before ever deleting your Data Folder.
