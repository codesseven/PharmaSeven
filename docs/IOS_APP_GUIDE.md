# PHARMA SEVEN – iOS & Cross-Platform Mobile Application Guide

**Bundle Identifier (iOS):** `com.codesseven.pharmaseven`  
**Android Package:** `com.codesseven.pharmaseven`  
**Architecture Mode:** Strict **100% Cloud-First** (Zero Offline POS, Zero Offline SQLite on Mobile)

---

## 1. Mandatory Cloud-Only Mobile Architecture

Per the PHARMA SEVEN enterprise architecture rules:

- **Live Cloud Connectivity Required:** The iOS and Android app communicates exclusively with the Central Cloud NestJS + PostgreSQL server (`/api/*`).
- **No Offline Mobile Storage / No Offline POS:** Unlike the Windows Desktop Electron application (which supports a 24-hour encrypted Emergency Offline POS mode), mobile clients (`iPhone`, `iPad`, and `Android`) intentionally contain **no** offline SQLite database, **no** offline invoice queue, and **no** cached offline billing mode.
- **Automatic Connectivity Lock (`ConnectivityLockScreen`):**
  - App startup, foreground resume (`AppState`), a 15-second heartbeat (`GET /api/sync/status`), and any API network exception immediately trigger `ConnectivityLockScreen`.
  - When internet or Cloud API access is unreachable, all ERP screens (POS, Inventory, Accounts, GST, Settings) are locked until live connectivity to the Cloud server returns.
- **iOS Secure Keychain Storage (`expo-secure-store`):** Only the authenticated session (`Bearer` JWT token, tenant ID, user profile) and configurable Cloud Server URL are persisted in encrypted iOS Keychain storage.

---

## 2. Included Mobile Modules (`mobile/`)

| Tab / Screen | File | Live Cloud Endpoints |
|---|---|---|
| **Connectivity Lock** | `src/screens/ConnectivityLockScreen.tsx` | `GET /api/sync/status` (blocks all operations when offline) |
| **Cloud Login** | `src/screens/LoginScreen.tsx` | `POST /api/auth/login` (supports Retail, Wholesale/B2B, Hospital presets & custom Cloud URL) |
| **Home Dashboard** | `src/screens/DashboardScreen.tsx` | `GET /api/accounts/dashboard`, `GET /api/invoices` |
| **Cloud POS Billing** | `src/screens/PosBillingScreen.tsx` | `GET /api/pos/search`, `POST /api/pos/checkout` (batch stock + Schedule H/H1 Doctor Reg No validation) |
| **Stock & Inventory** | `src/screens/InventoryScreen.tsx` | `GET /api/medicines` |
| **GST & Accounts** | `src/screens/AccountsGstScreen.tsx` | `GET /api/accounts/financial-reports` (Trial Balance Dr=Cr, P&L), `GET /api/accounts/gst-dashboard` (GSTR-3B) |
| **Store & License** | `src/screens/SettingsScreen.tsx` | `GET /api/tenant/my-license`, Cloud URL management, Sign Out |

---

## 3. Running Live on iPhone / iPad via Expo Go (From Windows)

You can test the live PHARMA SEVEN iOS app directly on any physical iPhone or iPad connected to the same Wi-Fi / hotspot as your backend server:

1. Ensure the Central Cloud NestJS backend is running on port `5000` (bound to `0.0.0.0:5000`):
   ```powershell
   cd backend
   npm run start:prod
   ```
2. Start Expo Metro bundler inside `mobile/`:
   ```powershell
   cd mobile
   npx expo start
   ```
3. Install **Expo Go** from the Apple App Store on your iPhone or iPad and scan the terminal QR code.
4. On the iOS app **Cloud Server URL** field (Login or Connectivity Lock screen), set your server LAN or public HTTPS URL, for example:
   ```text
   http://172.20.10.5:5000
   ```
   *(Replace with your production `https://` Cloud API domain when deployed to Cloud infrastructure.)*

---

## 4. Building Production `.ipa` for Apple App Store / Ad-Hoc Distribution

Because Apple requires `Xcode` + macOS code-signing toolchains to compile and sign native `.ipa` binaries, Windows cannot natively compile an `.ipa` locally. Use either **Expo EAS Cloud Build** (works directly from Windows) or **macOS Xcode**:

### Option A: Apple TestFlight via Expo EAS Cloud Build (Recommended from Windows)
Pre-configured via `mobile/eas.json` (`development`, `preview`, `production` + `submit.production.ios`) and `ITSAppUsesNonExemptEncryption: false` in `mobile/app.json` (avoids TestFlight Export Compliance pauses):
```powershell
cd mobile
npm install -g eas-cli
eas login
npm run build:testflight
```
1. Sign in with your **Expo account** (`eas login`) and your **Apple Developer Program** account when prompted by EAS (with Apple 2FA).
2. EAS compiles and signs the `.ipa` on Apple cloud runners and automatically submits it to **App Store Connect → TestFlight**.
3. Open **App Store Connect → Apps → Pharma Seven (`com.codesseven.pharmaseven`) → TestFlight**, add your iPhone Apple ID under **Internal Testing** or **External Testing**, and install **TestFlight** from the App Store on your iPhone.
4. Already built an `.ipa` earlier and only need to re-upload to TestFlight? Run `npm run submit:ios`.
- **Test on Simulator without Paid Developer Account:** `eas build --platform ios --profile development`

### Option B: Local Native Build on macOS with Xcode
```bash
cd mobile
npm install
npx expo prebuild --platform ios
cd ios && pod install
open PharmaSeven.xcworkspace
```
Then select your **Apple Team**, **Provisioning Profile**, and choose **Product → Archive** in Xcode to export the `.ipa`.
