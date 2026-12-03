# PHARMA SEVEN – Free Cloud Trial Deployment Guide (₹0 Testing → Easy Paid Upgrade)

Deploy the entire **PHARMA SEVEN Cloud ERP (Web App + Central API + Cloud Database)** live on an **HTTPS URL** at **zero cost** for trial testing, and upgrade later without changing a single line of code.

> **Important Note on Free Tier:**  
> Free web hosting (`Render Free`) puts the server to sleep after **15 minutes of inactivity**. The first request after sleep takes ~30–50 seconds to wake up. Once your testing is complete, switching to Render's Paid Starter plan (\$7/mo) or a Linux VPS removes sleep immediately with zero code changes.

---

## Step 1: Create Free Cloud Database (No Credit Card Required)
1. Go to **https://neon.tech** (or **https://supabase.com**) and sign in with GitHub/Google.
2. Create a new project (e.g. `pharmaseven-trial`, Region: **Singapore** or **Mumbai**).
3. Copy the **Connection String (`DATABASE_URL`)** — looks like:
   ```text
   postgresql://user:password@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

---

## Step 2: Push Code to GitHub (Safe `.gitignore` Pre-Configured)
A clean `.gitignore` is already created so `node_modules/`, `release/` EXEs, and local `.env` secrets are **not** uploaded:
```powershell
cd C:\Users\Admin\Desktop\PharmaSeven
git init
git add .
git commit -m "PHARMA SEVEN cloud-ready release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/pharmaseven.git
git push -u origin main
```

---

## Step 3: Deploy Free Live HTTPS Server on Render.com (No Credit Card Needed)
The workspace already includes [`render.yaml`](../render.yaml), [`Dockerfile`](../Dockerfile), and [`scripts/cloud-boot.cjs`](../scripts/cloud-boot.cjs) (which automatically creates tables & seeds starter accounts on first startup — no manual SSH required!).

1. Go to **https://dashboard.render.com** and sign in with GitHub.
2. Click **New + → Blueprint** (or **Web Service**) and select your `pharmaseven` repository.
3. Render automatically reads `render.yaml` (`plan: free`, `runtime: docker`, `healthCheckPath: /api/sync/status`).
4. Paste your **`DATABASE_URL`** from Step 1 when prompted (`JWT_SECRET` is auto-generated).
5. Click **Deploy**. After the build completes (~5–8 min on first build), Render gives you a live **HTTPS URL**, for example:
   ```text
   https://pharmaseven-erp.onrender.com
   ```

---

## Step 4: Connect All Clients to Your Live Free Trial URL

1. **Web ERP + Camera Barcode Scanner (Desktop & Mobile Browser):**  
   Open `https://pharmaseven-erp.onrender.com` in Chrome or Safari. Because it uses **HTTPS**, Optical Camera Barcode Scanning works on both PC and phones!
2. **Windows Desktop EXE (`PharmaSeven_Setup_v1.0.0.exe`):**  
   Open Desktop **Sync Center → Cloud API URL** (or set `PHARMA_CLOUD_URL`) to `https://pharmaseven-erp.onrender.com`. When internet drops, the 24h Desktop Emergency POS automatically takes over.
3. **iPhone / Android Mobile App (`mobile/`):**  
   In `Expo Go` (`mobile/`) **Cloud Server URL** box, enter `https://pharmaseven-erp.onrender.com` and log in (`admin@apexcare.com` / `Pharma@2026`).

---

## Step 5: Moving From Free Trial → Paid Production
Once trial testing is complete:
- **Zero-migration upgrade on Render:** Switch Service Instance from `Free` → `Starter (\$7/mo)` or `Standard` (always-on, no sleep, keeps exact same URL & database).
- **Or move to VPS (Hostinger/AWS/DigitalOcean):** Deploy using the same `Dockerfile` (`docker build -t pharmaseven . && docker run -d -p 5000:5000 --env-file backend/.env pharmaseven`) behind Nginx + Let's Encrypt HTTPS.
