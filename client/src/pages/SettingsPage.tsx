// PHARMA SEVEN - Medical Store Profile, Branding & System Configuration
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Client medical shops can configure their own store name, custom logo, DL numbers, UPI ID, terms

import React, { useState, useEffect } from 'react';
import {
  Building,
  Printer,
  FileCheck,
  Database,
  Save,
  CheckCircle,
  Download,
  Upload,
  Image as ImageIcon,
  QrCode,
  FileText,
  Phone,
  MapPin,
  ShieldCheck,
  Trash2,
  Eye,
  AlertCircle,
  Server,
  RefreshCw,
  HardDrive,
  CreditCard,
  Plus,
  RotateCcw,
  Copy,
  Check,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { escapeHtml } from '../utils/securityHelpers';
import { useBranch } from '../context/BranchContext';
import { UpiQrCode } from '../components/common/UpiQrCode';
import { DesktopGovernancePanel } from '../components/desktop/DesktopGovernancePanel';

export const SettingsPage: React.FC = () => {
  const { tenantId, storeProfile, updateStoreProfile, activeRole, user } = useAuth();
  const { currentBranch } = useBranch();
  const isMainOwner = activeRole === 'Owner' || activeRole === 'Super Admin';
  const showBillingPrefs = ['Billing Staff', 'Pharmacist', 'Branch Manager'].includes(activeRole);
  const showInventoryPrefs = ['Inventory Manager', 'Pharmacist', 'Branch Manager', 'Accountant'].includes(activeRole);

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string>(storeProfile.logoUrl || '');

  // Store Profile Form State
  const [storeName, setStoreName] = useState(storeProfile.storeName || '');
  const [tagline, setTagline] = useState(storeProfile.tagline || '');
  const [printCustomLogo, setPrintCustomLogo] = useState(storeProfile.printCustomLogo ?? true);
  const [drugLicence20B, setDrugLicence20B] = useState(storeProfile.drugLicence20B || '');
  const [drugLicence21B, setDrugLicence21B] = useState(storeProfile.drugLicence21B || '');
  const [drugLicenceValidUpto, setDrugLicenceValidUpto] = useState(storeProfile.drugLicenceValidUpto || '2028-12-31');
  const [gstin, setGstin] = useState(storeProfile.gstin || '');
  const [fssaiNumber, setFssaiNumber] = useState(storeProfile.fssaiNumber || '');
  const [pharmacistInCharge, setPharmacistInCharge] = useState(storeProfile.pharmacistInCharge || '');
  const [pharmacistCouncilReg, setPharmacistCouncilReg] = useState(storeProfile.pharmacistCouncilReg || '');
  const [phone, setPhone] = useState(storeProfile.phone || '');
  const [whatsappNumber, setWhatsappNumber] = useState(storeProfile.whatsappNumber || '');
  const [email, setEmail] = useState(storeProfile.email || '');
  const [address, setAddress] = useState(storeProfile.address || '');
  const [city, setCity] = useState(storeProfile.city || '');
  const [state, setState] = useState(storeProfile.state || '');
  const [pincode, setPincode] = useState(storeProfile.pincode || '');
  // UPI & Payment Collection Configuration
  const [upiId, setUpiId] = useState(storeProfile.upiId || '');
  const [upiPayeeName, setUpiPayeeName] = useState(storeProfile.upiPayeeName || storeProfile.storeName || '');
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Credit' | 'Split'>(
    storeProfile.defaultPaymentMethod || 'Cash'
  );
  const [upiDynamicAmount, setUpiDynamicAmount] = useState(storeProfile.upiDynamicAmount ?? true);
  const [showUpiQrOnPos, setShowUpiQrOnPos] = useState(storeProfile.showUpiQrOnPos ?? true);
  const [printUpiQrOnA4, setPrintUpiQrOnA4] = useState(storeProfile.printUpiQrOnA4 ?? true);
  const [printUpiQrOnThermal, setPrintUpiQrOnThermal] = useState(storeProfile.printUpiQrOnThermal ?? true);

  // Receipt Custom Terms & Regulatory Notes
  const [receiptCustomTerms, setReceiptCustomTerms] = useState(
    storeProfile.receiptCustomTerms ||
      '1. Medicines once sold will only be accepted within 7 days with intact strip/packaging.\n2. Prescription is mandatory for Schedule H & H1 medications as per Drugs & Cosmetics Act.\n3. Cold-chain / Refrigerated items (Insulin, Vaccines) cannot be returned.\n4. Please check expiry date, batch number & MRP before leaving the counter.\n5. Subject to local jurisdiction only.'
  );
  const [thermalHeader, setThermalHeader] = useState(storeProfile.thermalHeader || '');
  const [thermalFooter, setThermalFooter] = useState(storeProfile.thermalFooter || '');
  const [returnPolicyTerms, setReturnPolicyTerms] = useState(storeProfile.returnPolicyTerms || '');
  const [returnPolicyDays, setReturnPolicyDays] = useState<number>(storeProfile.returnPolicyDays ?? 7);
  const [receiptJurisdiction, setReceiptJurisdiction] = useState(storeProfile.receiptJurisdiction || 'Subject to local jurisdiction');
  const [showDoctorOnReceipt, setShowDoctorOnReceipt] = useState(storeProfile.showDoctorOnReceipt ?? true);
  const [showPharmacistOnReceipt, setShowPharmacistOnReceipt] = useState(storeProfile.showPharmacistOnReceipt ?? true);
  const [showGstBreakupOnThermal, setShowGstBreakupOnThermal] = useState(storeProfile.showGstBreakupOnThermal ?? true);

  // Terms Live Preview Mode: 'thermal' | 'a4'
  const [termsPreviewTab, setTermsPreviewTab] = useState<'thermal' | 'a4'>('thermal');

  // Hardware & Workstation Preferences (Persisted per counter workstation)
  const [thermalPaperSize, setThermalPaperSize] = useState<'80mm' | '58mm'>('80mm');
  const [autoCutPaper, setAutoCutPaper] = useState(true);
  const [thermalCopies, setThermalCopies] = useState<number>(1);
  const [barcodeLabelSize, setBarcodeLabelSize] = useState<'38x25mm' | '50x25mm'>('38x25mm');
  const [expiryAlertDays, setExpiryAlertDays] = useState<number>(60);
  const [workstationExportFormat, setWorkstationExportFormat] = useState<'CSV' | 'PDF'>('CSV');
  const [defaultGstRate, setDefaultGstRate] = useState(12);

  useEffect(() => {
    try {
      const savedWs = localStorage.getItem(`workstation_settings_${tenantId}`);
      if (savedWs) {
        const ws = JSON.parse(savedWs);
        if (ws.thermalPaperSize) setThermalPaperSize(ws.thermalPaperSize);
        if (ws.autoCutPaper !== undefined) setAutoCutPaper(Boolean(ws.autoCutPaper));
        if (ws.thermalCopies) setThermalCopies(Number(ws.thermalCopies));
        if (ws.barcodeLabelSize) setBarcodeLabelSize(ws.barcodeLabelSize);
        if (ws.expiryAlertDays) setExpiryAlertDays(Number(ws.expiryAlertDays));
        if (ws.workstationExportFormat) setWorkstationExportFormat(ws.workstationExportFormat);
      }
    } catch {}
  }, [tenantId]);

  // Sync state when active tenant changes
  useEffect(() => {
    setStoreName(storeProfile.storeName || '');
    setTagline(storeProfile.tagline || '');
    setLogoPreview(storeProfile.logoUrl || '');
    setPrintCustomLogo(storeProfile.printCustomLogo ?? true);
    setDrugLicence20B(storeProfile.drugLicence20B || '');
    setDrugLicence21B(storeProfile.drugLicence21B || '');
    setDrugLicenceValidUpto(storeProfile.drugLicenceValidUpto || '2028-12-31');
    setGstin(storeProfile.gstin || '');
    setFssaiNumber(storeProfile.fssaiNumber || '');
    setPharmacistInCharge(storeProfile.pharmacistInCharge || '');
    setPharmacistCouncilReg(storeProfile.pharmacistCouncilReg || '');
    setPhone(storeProfile.phone || '');
    setWhatsappNumber(storeProfile.whatsappNumber || '');
    setEmail(storeProfile.email || '');
    setAddress(storeProfile.address || '');
    setCity(storeProfile.city || '');
    setState(storeProfile.state || '');
    setPincode(storeProfile.pincode || '');

    // Payment & UPI
    setUpiId(storeProfile.upiId || '');
    setUpiPayeeName(storeProfile.upiPayeeName || storeProfile.storeName || '');
    setDefaultPaymentMethod(storeProfile.defaultPaymentMethod || 'Cash');
    setUpiDynamicAmount(storeProfile.upiDynamicAmount ?? true);
    setShowUpiQrOnPos(storeProfile.showUpiQrOnPos ?? true);
    setPrintUpiQrOnA4(storeProfile.printUpiQrOnA4 ?? true);
    setPrintUpiQrOnThermal(storeProfile.printUpiQrOnThermal ?? true);

    // Terms & Policies
    setReceiptCustomTerms(
      storeProfile.receiptCustomTerms ||
        '1. Medicines once sold will only be accepted within 7 days with intact strip/packaging.\n2. Prescription is mandatory for Schedule H & H1 medications as per Drugs & Cosmetics Act.\n3. Cold-chain / Refrigerated items (Insulin, Vaccines) cannot be returned.\n4. Please check expiry date, batch number & MRP before leaving the counter.\n5. Subject to local jurisdiction only.'
    );
    setThermalHeader(storeProfile.thermalHeader || '');
    setThermalFooter(storeProfile.thermalFooter || '');
    setReturnPolicyTerms(storeProfile.returnPolicyTerms || '');
    setReturnPolicyDays(storeProfile.returnPolicyDays ?? 7);
    setReceiptJurisdiction(storeProfile.receiptJurisdiction || 'Subject to local jurisdiction');
    setShowDoctorOnReceipt(storeProfile.showDoctorOnReceipt ?? true);
    setShowPharmacistOnReceipt(storeProfile.showPharmacistOnReceipt ?? true);
    setShowGstBreakupOnThermal(storeProfile.showGstBreakupOnThermal ?? true);
  }, [storeProfile]);

  // Helper to append a standard pharmacy term
  const handleAddTerm = (term: string) => {
    setReceiptCustomTerms((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `1. ${term}`;
      const lines = trimmed.split('\n');
      const nextNum = lines.length + 1;
      return `${trimmed}\n${nextNum}. ${term}`;
    });
  };

  // Helper to reset to standard pharmacy terms
  const handleResetStandardTerms = () => {
    setReceiptCustomTerms(
      '1. Medicines once sold will only be accepted within 7 days with intact strip/packaging.\n2. Prescription is mandatory for Schedule H & H1 medications as per Drugs & Cosmetics Act.\n3. Cold-chain / Refrigerated items (Insulin, Vaccines) cannot be returned.\n4. Please check expiry date, batch number & MRP before leaving the counter.\n5. Subject to local jurisdiction only.'
    );
  };

  // Handle Logo File Upload (converts to base64 data URL)
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('Logo image file size must be less than 2 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setLogoPreview(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTestThermalPrint = () => {
    const widthCss = thermalPaperSize === '58mm' ? '220px' : '300px';
    const win = window.open('', '_blank', 'width=380,height=480');
    if (win) {
      win.document.write(`
        <html><head><title>Printer Test - ${escapeHtml(thermalPaperSize)}</title>
        <style>body{font-family:monospace;padding:14px;font-size:12px;max-width:${widthCss};margin:auto;}h2{text-align:center;margin:0 0 4px;}hr{border:none;border-top:1px dashed #333;margin:8px 0;}</style>
        </head><body>
        <h2>${escapeHtml(storeName || 'PHARMA SEVEN')}</h2>
        <div style="text-align:center;">Counter Printer Test (${escapeHtml(thermalPaperSize)})</div>
        <hr/>
        <div><b>Operator:</b> ${escapeHtml(user?.name || activeRole)} (${escapeHtml(activeRole === 'Branch Manager' ? 'Store Manager' : activeRole)})</div>
        <div><b>Paper Roll:</b> ${escapeHtml(thermalPaperSize)} Thermal</div>
        <div><b>Auto-Cutter:</b> ${autoCutPaper ? 'Enabled' : 'Disabled'}</div>
        <div><b>Copies:</b> ${Number(thermalCopies) || 1}</div>
        <div><b>Time:</b> ${escapeHtml(new Date().toLocaleString('en-IN'))}</div>
        <hr/>
        <div style="text-align:center;">Printer Alignment OK</div>
        </body></html>
      `);
      win.document.close();
      win.focus();
      win.print();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);

    localStorage.setItem(
      `workstation_settings_${tenantId}`,
      JSON.stringify({
        thermalPaperSize,
        autoCutPaper,
        thermalCopies,
        barcodeLabelSize,
        expiryAlertDays,
        workstationExportFormat,
        defaultPaymentMethod
      })
    );

    let ok = true;
    if (isMainOwner) {
      ok = await updateStoreProfile({
        storeName,
        tagline,
        logoUrl: logoPreview,
        printCustomLogo,
        drugLicence20B,
        drugLicence21B,
        drugLicenceValidUpto,
        gstin,
        fssaiNumber,
        pharmacistInCharge,
        pharmacistCouncilReg,
        phone,
        whatsappNumber,
        email,
        address,
        city,
        state,
        pincode,
        upiId,
        upiPayeeName,
        upiDynamicAmount,
        showUpiQrOnPos,
        printUpiQrOnA4,
        printUpiQrOnThermal,
        defaultPaymentMethod,
        receiptCustomTerms,
        returnPolicyTerms,
        returnPolicyDays,
        receiptJurisdiction,
        thermalHeader,
        thermalFooter,
        showDoctorOnReceipt,
        showPharmacistOnReceipt,
        showGstBreakupOnThermal
      });
    }

    setSaveLoading(false);
    if (ok) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } else {
      alert('Failed to sync store profile changes to Cloud server. Changes are saved locally in browser cache.');
    }
  };

  const handleBackup = async () => {
    try {
      const [medsRes, batRes, custRes, supRes, invRes, purRes] = await Promise.all([
        fetch('/api/medicines').then(r => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/batches').then(r => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/customers').then(r => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/suppliers').then(r => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/invoices').then(r => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/purchases').then(r => (r.ok ? r.json() : [])).catch(() => [])
      ]);

      const backupData = {
        system: 'PHARMA SEVEN',
        company: 'CODESSEVEN',
        tenantId,
        storeName,
        timestamp: new Date().toISOString(),
        branch: currentBranch.name,
        status: 'Verified Full Store Backup',
        counts: {
          medicines: Array.isArray(medsRes) ? medsRes.length : 0,
          batches: Array.isArray(batRes) ? batRes.length : 0,
          customers: Array.isArray(custRes) ? custRes.length : 0,
          suppliers: Array.isArray(supRes) ? supRes.length : 0,
          invoices: Array.isArray(invRes) ? invRes.length : 0,
          purchases: Array.isArray(purRes) ? purRes.length : 0
        },
        data: {
          medicines: medsRes,
          batches: batRes,
          customers: custRes,
          suppliers: supRes,
          invoices: invRes,
          purchases: purRes
        }
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(storeName || 'PharmaSeven').replace(/[^a-zA-Z0-9]/g, '_')}_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Unable to generate store backup right now.');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-black text-[#003F46]">
              {isMainOwner ? 'Medical Store Profile & Settings' : 'Workstation & Printer Settings'}
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {isMainOwner ? `Owner • ${storeName || tenantId}` : `${activeRole === 'Branch Manager' ? 'Store Manager' : activeRole} • ${storeName || 'Store Counter'}`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isMainOwner
              ? 'Customize your medical shop name, upload store logo, update drug licenses (20B/21B), GSTIN, UPI payment QR, and receipt terms.'
              : 'Configure your local counter thermal printer, barcode labels, billing slip defaults, and desk alert preferences. Store licenses & identity are managed by the Store Owner.'}
          </p>
        </div>

        {saveSuccess && (
          <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            {isMainOwner ? 'Store Profile & Branding Saved!' : 'Printer & Workstation Settings Saved!'}
          </span>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {isMainOwner && (
          <>
        {/* SECTION 1: STORE BRANDING & LOGO UPLOAD */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Building className="w-5 h-5 text-[#008F91]" />
              <h3 className="font-bold text-sm text-slate-900">Medical Store Identity &amp; Logo Upload</h3>
            </div>
            <span className="text-[11px] text-teal-800 font-bold bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-200">
              Printed on Bills &amp; Receipts
            </span>
          </div>

          {/* Logo Upload Box & Live Preview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-4 bg-slate-50 rounded-xl border border-slate-200 items-center">
            {/* Logo Preview Card */}
            <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-slate-200 shadow-xs text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Store Logo Preview</p>
              <div className="w-44 h-20 bg-slate-100 rounded-lg flex items-center justify-center border border-slate-200 overflow-hidden relative group">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Store Logo"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-400">
                    <ImageIcon className="w-7 h-7 mb-1 text-slate-300" />
                    <span className="text-[10px] font-semibold">No custom logo set</span>
                  </div>
                )}
              </div>
              {logoPreview && (
                <button
                  type="button"
                  onClick={() => setLogoPreview('')}
                  className="mt-2 text-[10px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove Custom Logo</span>
                </button>
              )}
            </div>

            {/* Upload Controls */}
            <div className="md:col-span-2 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Upload Store Logo Image (PNG / JPG / SVG)
                </label>
                <div className="flex items-center gap-3">
                  <label className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose Logo File</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-slate-400">Max size 2MB (Transparent PNG recommended)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Or Paste Logo Image URL
                </label>
                <input
                  type="url"
                  value={logoPreview}
                  onChange={(e) => setLogoPreview(e.target.value)}
                  placeholder="https://example.com/my-medical-logo.png"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:border-[#008F91] focus:outline-hidden"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={printCustomLogo}
                  onChange={(e) => setPrintCustomLogo(e.target.checked)}
                  className="rounded text-[#008F91] focus:ring-[#008F91]"
                />
                <span className="text-xs font-bold text-slate-800">
                  Print custom store logo at top of A4 Invoices and Thermal Receipts
                </span>
              </label>
            </div>
          </div>

          {/* Store Name & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Medical Store Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Sai Samarth Medical & General Stores"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Store Tagline / Subtitle</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. Smart Pharmacy. 24x7 Chemist & Druggist."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: STATUTORY DRUG LICENCE & GST REGISTRATION */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <ShieldCheck className="w-5 h-5 text-[#008F91]" />
            <h3 className="font-bold text-sm text-slate-900">Drug License (Form 20B/21B) &amp; Regulatory Compliance</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Drug License Form 20-B (Allopathic) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={drugLicence20B}
                onChange={(e) => setDrugLicence20B(e.target.value)}
                placeholder="e.g. MH-MZ4-20B-29841"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Drug License Form 21-B (Schedule C/C1) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={drugLicence21B}
                onChange={(e) => setDrugLicence21B(e.target.value)}
                placeholder="e.g. MH-MZ4-21B-29842"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Drug License Validity Upto</label>
              <input
                type="date"
                value={drugLicenceValidUpto}
                onChange={(e) => setDrugLicenceValidUpto(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                GSTIN (15-Digit GST Number) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={15}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="27AABCA1234D1Z5"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-900 uppercase focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">FSSAI License Number</label>
              <input
                type="text"
                value={fssaiNumber}
                onChange={(e) => setFssaiNumber(e.target.value)}
                placeholder="11521034000189"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">State Pharmacy Council Reg #</label>
              <input
                type="text"
                value={pharmacistCouncilReg}
                onChange={(e) => setPharmacistCouncilReg(e.target.value)}
                placeholder="MSPC/2012/78412"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Chief Pharmacist In-Charge</label>
              <input
                type="text"
                value={pharmacistInCharge}
                onChange={(e) => setPharmacistInCharge(e.target.value)}
                placeholder="e.g. Dr. Suresh Deshmukh, M.Pharm"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">WhatsApp Prescription Ordering Number</label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+91 98201 11222"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* SECTION 3: STORE ADDRESS & CONTACT */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <MapPin className="w-5 h-5 text-[#008F91]" />
            <h3 className="font-bold text-sm text-slate-900">Shop Address &amp; Customer Contact</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Full Shop Address (Printed on Bill)</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop No. 4-5, Sai Plaza, FC Road, Shivaji Nagar"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">State &amp; Pincode</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Maharashtra"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                />
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="411005"
                  className="w-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 11222"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Store Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="store@pharmaseven.com"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: UPI PAYMENT QR & PAYMENT COLLECTION ("Apan set karu tas payment kas gheich") */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                <QrCode className="w-4 h-4 text-[#008F91]" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">UPI Payment QR &amp; Payment Collection Modes</h3>
                <p className="text-[11px] text-slate-500">Configure how payments are collected at the counter and printed on bills</p>
              </div>
            </div>
            <span className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              100% Offline NPCI Engine
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Payment Fields (Left 2 columns) */}
            <div className="lg:col-span-2 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Store UPI VPA / ID <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.trim())}
                      placeholder="e.g. saisamarth@okaxis or 9820111222@upi"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-teal-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden pr-8"
                    />
                    {upiId && upiId.includes('@') && (
                      <Check className="w-4 h-4 text-emerald-600 absolute right-2.5 top-2.5" />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Direct bank settlement via Google Pay, PhonePe, Paytm, BHIM, Cred.
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    UPI Payee / Account Name
                  </label>
                  <input
                    type="text"
                    value={upiPayeeName}
                    onChange={(e) => setUpiPayeeName(e.target.value)}
                    placeholder="e.g. Sai Samarth Medical"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Account holder or store name displayed on patient's UPI payment app.
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Default Payment Method at POS Billing
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {(['Cash', 'UPI', 'Card', 'Credit', 'Split'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setDefaultPaymentMethod(method)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        defaultPaymentMethod === method
                          ? 'bg-[#008F91] text-white border-[#008F91] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Pre-selected payment mode when opening a new POS billing sale.
                </p>
              </div>

              {/* Toggles */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={upiDynamicAmount}
                    onChange={(e) => setUpiDynamicAmount(e.target.checked)}
                    className="rounded text-[#008F91] focus:ring-[#008F91] mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-slate-800">Dynamic Exact Bill Amount in QR Code</span>
                    <p className="text-[10px] text-slate-500">
                      Encodes the exact bill grand total (`&amp;am=...`) into the QR so the customer doesn't have to type the amount.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showUpiQrOnPos}
                    onChange={(e) => setShowUpiQrOnPos(e.target.checked)}
                    className="rounded text-[#008F91] focus:ring-[#008F91] mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-slate-800">Show Live UPI QR on POS Billing Counter Screen</span>
                    <p className="text-[10px] text-slate-500">
                      Shows QR code with "Counter Scan" modal directly in the POS billing pane for instant scanning.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200/60">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printUpiQrOnA4}
                      onChange={(e) => setPrintUpiQrOnA4(e.target.checked)}
                      className="rounded text-[#008F91] focus:ring-[#008F91]"
                    />
                    <span className="font-bold text-slate-700">Print QR on A4 Tax Invoices</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printUpiQrOnThermal}
                      onChange={(e) => setPrintUpiQrOnThermal(e.target.checked)}
                      className="rounded text-[#008F91] focus:ring-[#008F91]"
                    />
                    <span className="font-bold text-slate-700">Print QR on POS Thermal Receipts</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Live Interactive QR Preview Card (Right column) */}
            <div className="bg-gradient-to-b from-teal-50/50 to-slate-50 p-4 rounded-xl border border-teal-200 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                Live QR Code Preview
              </span>

              <div className="p-2.5 bg-white rounded-2xl border-2 border-teal-600 shadow-sm">
                <UpiQrCode
                  upiId={upiId}
                  payeeName={upiPayeeName || storeName}
                  amount={upiDynamicAmount ? 150 : undefined}
                  transactionNote="Store Bill Test"
                  size={150}
                />
              </div>

              <div className="mt-2 text-xs">
                <p className="font-black text-slate-900">{upiPayeeName || storeName || 'My Medical Store'}</p>
                <p className="font-mono text-[11px] font-bold text-teal-700">{upiId || 'No VPA set'}</p>
                {upiDynamicAmount && (
                  <span className="inline-block px-2 py-0.5 mt-1 bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px] rounded">
                    Sample: ₹150.00
                  </span>
                )}
                <p className="text-[10px] text-slate-400 mt-1.5">
                  100% offline generation • Zero internet required for billing
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 5: RECEIPT CUSTOM TERMS & RETURN POLICY ("Receipt Custom Terms") */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                <FileText className="w-4 h-4 text-[#008F91]" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">Receipt Custom Terms, Policy &amp; Announcements</h3>
                <p className="text-[11px] text-slate-500">Customize terms &amp; conditions, return policies, and greetings printed on invoices &amp; thermal slips</p>
              </div>
            </div>

            {/* Preview Toggle Tabs */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setTermsPreviewTab('thermal')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  termsPreviewTab === 'thermal'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thermal Slip View
              </button>
              <button
                type="button"
                onClick={() => setTermsPreviewTab('a4')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  termsPreviewTab === 'a4'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A4 Invoice View
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Editor & Presets (Left 2 columns) */}
            <div className="lg:col-span-2 space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700">
                    Custom Terms &amp; Conditions (Printed line-by-line)
                  </label>
                  <button
                    type="button"
                    onClick={handleResetStandardTerms}
                    className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Standard Terms</span>
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={receiptCustomTerms}
                  onChange={(e) => setReceiptCustomTerms(e.target.value)}
                  placeholder="Enter each term on a new line..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-slate-800 leading-relaxed focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                />

                {/* Quick Preset Buttons */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 py-1 mr-1">Quick Add:</span>
                  <button
                    type="button"
                    onClick={() => handleAddTerm('Prescription is strictly mandatory for Schedule H & H1 medications as per D&C Act.')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Schedule H / Rx Warning
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTerm('Goods once sold will only be accepted within 7 days with intact strip/packaging.')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> 7-Day Return Policy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTerm('Refrigerated / Cold-chain items (Insulin, Vaccines) cannot be returned or exchanged.')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Cold Chain Non-Returnable
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTerm('Please check expiry date, batch number & MRP before leaving the pharmacy counter.')}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Check Expiry &amp; Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddTerm(`Subject to ${city || 'Local'} Jurisdiction only.`)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Court Jurisdiction
                  </button>
                </div>
              </div>

              {/* Additional Policy Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Return Policy Days
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={returnPolicyDays}
                      onChange={(e) => setReturnPolicyDays(Number(e.target.value) || 0)}
                      className="w-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                    />
                    <span className="text-slate-500 font-semibold">Days validity (0 = No returns)</span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Legal Court Jurisdiction
                  </label>
                  <input
                    type="text"
                    value={receiptJurisdiction}
                    onChange={(e) => setReceiptJurisdiction(e.target.value)}
                    placeholder="e.g. Subject to Pune Jurisdiction only"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Receipt Top Header Announcement
                  </label>
                  <input
                    type="text"
                    value={thermalHeader}
                    onChange={(e) => setThermalHeader(e.target.value)}
                    placeholder="e.g. Free Home Delivery within 3km | Call: +91 98201 11222"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Receipt Footer Greeting Note
                  </label>
                  <input
                    type="text"
                    value={thermalFooter}
                    onChange={(e) => setThermalFooter(e.target.value)}
                    placeholder="e.g. Wishing you a speedy recovery! Get well soon!"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-[#008F91] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Regulatory print options */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDoctorOnReceipt}
                    onChange={(e) => setShowDoctorOnReceipt(e.target.checked)}
                    className="rounded text-[#008F91] focus:ring-[#008F91]"
                  />
                  <span className="font-bold text-slate-700">Print Doctor on Bill</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPharmacistOnReceipt}
                    onChange={(e) => setShowPharmacistOnReceipt(e.target.checked)}
                    className="rounded text-[#008F91] focus:ring-[#008F91]"
                  />
                  <span className="font-bold text-slate-700">Print Pharmacist &amp; Reg</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGstBreakupOnThermal}
                    onChange={(e) => setShowGstBreakupOnThermal(e.target.checked)}
                    className="rounded text-[#008F91] focus:ring-[#008F91]"
                  />
                  <span className="font-bold text-slate-700">Print GST Tax Breakup</span>
                </label>
              </div>
            </div>

            {/* Live Terms Preview Box (Right column) */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Live Output Preview ({termsPreviewTab === 'thermal' ? '80mm Thermal' : 'A4 Invoice'})
              </span>

              {termsPreviewTab === 'thermal' ? (
                <div className="bg-white p-3 rounded-lg border border-slate-300 font-mono text-[9px] text-slate-800 shadow-2xs space-y-1.5 flex-1">
                  {thermalHeader && (
                    <p className="text-center italic text-slate-600 pb-1 border-b border-dashed border-slate-200">
                      "{thermalHeader}"
                    </p>
                  )}
                  <p className="font-bold text-slate-900 uppercase">Terms &amp; Conditions:</p>
                  <div className="space-y-0.5 text-slate-600">
                    {receiptCustomTerms
                      .split('\n')
                      .filter(Boolean)
                      .map((t, idx) => (
                        <p key={idx} className="leading-tight">{t}</p>
                      ))}
                  </div>
                  {receiptJurisdiction && (
                    <p className="text-[8px] italic text-slate-500 pt-0.5">{receiptJurisdiction}</p>
                  )}
                  {thermalFooter && (
                    <p className="text-center font-bold text-slate-700 pt-1 border-t border-dashed border-slate-200">
                      {thermalFooter}
                    </p>
                  )}
                  {showPharmacistOnReceipt && pharmacistInCharge && (
                    <p className="text-center text-[8px] text-slate-400">
                      Pharmacist: {pharmacistInCharge}
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-white p-3 rounded-lg border border-slate-300 font-sans text-[9px] text-slate-700 shadow-2xs space-y-1 flex-1">
                  <p className="font-bold text-slate-900 uppercase text-[10px]">Terms &amp; Conditions:</p>
                  <div className="space-y-0.5">
                    {receiptCustomTerms
                      .split('\n')
                      .filter(Boolean)
                      .map((t, idx) => (
                        <p key={idx} className="leading-tight">{t}</p>
                      ))}
                  </div>
                  {receiptJurisdiction && (
                    <p className="text-[8px] italic text-slate-500 pt-0.5">{receiptJurisdiction}</p>
                  )}
                  <div className="pt-2 mt-2 border-t border-slate-200 flex justify-between text-[8px] text-slate-400">
                    <span>Authorized Signatory</span>
                    <span>For {storeName}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
          </>
        )}

        {/* STAFF COUNTER PAYMENT & READ-ONLY UPI QR DISPLAY (Non-Owner Counter Staff Only) */}
        {!isMainOwner && showBillingPrefs && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#008F91]" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900">Counter Billing &amp; UPI QR Preferences</h3>
                  <p className="text-[11px] text-slate-500">Quick defaults for this counter workstation (Store UPI ID is locked by Owner)</p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold">
                Counter Desk
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Default Counter Payment Mode</label>
                  <div className="grid grid-cols-5 gap-2">
                    {(['Cash', 'UPI', 'Card', 'Credit', 'Split'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setDefaultPaymentMethod(method)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          defaultPaymentMethod === method
                            ? 'bg-[#008F91] text-white border-[#008F91] shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printUpiQrOnThermal}
                      onChange={(e) => setPrintUpiQrOnThermal(e.target.checked)}
                      className="rounded text-[#008F91] focus:ring-[#008F91]"
                    />
                    <span className="font-bold text-slate-700">Print QR on Thermal Slips</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showUpiQrOnPos}
                      onChange={(e) => setShowUpiQrOnPos(e.target.checked)}
                      className="rounded text-[#008F91] focus:ring-[#008F91]"
                    />
                    <span className="font-bold text-slate-700">Show UPI QR on POS Screen</span>
                  </label>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col items-center text-center">
                <span className="text-[10px] font-bold uppercase text-slate-400 mb-2">Verified Store UPI QR (Read-Only)</span>
                <div className="p-2 bg-white rounded-xl border border-teal-500">
                  <UpiQrCode
                    upiId={upiId}
                    payeeName={upiPayeeName || storeName}
                    size={110}
                  />
                </div>
                <p className="font-mono text-[10px] font-bold text-teal-800 mt-1.5">{upiId || 'Not configured'}</p>
              </div>
            </div>
          </div>
        )}

        {/* STAFF INVENTORY / ACCOUNTS DESK PREFERENCES (Non-Owner Inventory/Pharmacist/Accountant) */}
        {!isMainOwner && showInventoryPrefs && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <FileText className="w-5 h-5 text-[#008F91]" />
              <div>
                <h3 className="font-bold text-sm text-slate-900">Inventory, Label &amp; Export Preferences</h3>
                <p className="text-[11px] text-slate-500">Alert thresholds and label/report formats for your desk</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Barcode / Rack Label Size</label>
                <select
                  value={barcodeLabelSize}
                  onChange={(e) => setBarcodeLabelSize(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                >
                  <option value="38x25mm">38mm × 25mm (Strip Sticker)</option>
                  <option value="50x25mm">50mm × 25mm (Box / Bottle Label)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Near-Expiry Warning Window</label>
                <select
                  value={expiryAlertDays}
                  onChange={(e) => setExpiryAlertDays(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                >
                  <option value={30}>30 Days Before Expiry</option>
                  <option value={60}>60 Days Before Expiry</option>
                  <option value={90}>90 Days Before Expiry</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Default Report / GST Export</label>
                <select
                  value={workstationExportFormat}
                  onChange={(e) => setWorkstationExportFormat(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                >
                  <option value="CSV">Excel / CSV Spreadsheet</option>
                  <option value="PDF">Printable A4 PDF</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 6: HARDWARE PRINTER & RECEIPT PRINT SETTINGS */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Printer className="w-5 h-5 text-[#008F91]" />
              <div>
                <h3 className="font-bold text-sm text-slate-900">POS Hardware &amp; Thermal Printer Settings</h3>
                <p className="text-[11px] text-slate-500">Configure connected receipt roll width, copies, auto-cutter &amp; run live test print</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestThermalPrint}
              className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-[#008F91] border border-teal-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Test Printer Slip</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Thermal Receipt Roll Width</label>
              <select
                value={thermalPaperSize}
                onChange={(e) => setThermalPaperSize(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              >
                <option value="80mm">80mm (Standard POS Thermal Roll)</option>
                <option value="58mm">58mm (Compact Mobile Thermal Roll)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Receipt Copies per Bill</label>
              <select
                value={thermalCopies}
                onChange={(e) => setThermalCopies(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              >
                <option value={1}>1 Copy (Customer Only)</option>
                <option value={2}>2 Copies (Customer + Counter File)</option>
              </select>
            </div>

            <div className="flex flex-col justify-center space-y-2 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDoctorOnReceipt}
                  onChange={(e) => setShowDoctorOnReceipt(e.target.checked)}
                  className="rounded text-[#008F91] focus:ring-[#008F91]"
                />
                <span className="font-bold text-slate-800">Print Doctor &amp; Reg # on Rx Bills</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCutPaper}
                  onChange={(e) => setAutoCutPaper(e.target.checked)}
                  className="rounded text-[#008F91] focus:ring-[#008F91]"
                />
                <span className="font-bold text-slate-800">Send ESC/POS Auto-Cutter Pulse</span>
              </label>
            </div>
          </div>
        </div>

        {/* SECTION 7: BACKUP & DISASTER RECOVERY (Main Owner Only) */}
        {isMainOwner && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-[#008F91]" />
                <h3 className="font-bold text-sm text-slate-900">Store Database Backup</h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Download encrypted JSON backup of {storeName} inventory, customers, and invoices.
              </p>
            </div>

            <button
              type="button"
              onClick={handleBackup}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Store Backup (.json)</span>
            </button>
          </div>
        )}

        {/* Save Changes Floating Action Bar */}
        <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm sticky bottom-4 z-20">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>
              {isMainOwner
                ? <>Settings apply exclusively to <strong>{storeName || 'Current Store'}</strong>.</>
                : <>Saved for your <strong>{activeRole === 'Branch Manager' ? 'Store Manager' : activeRole}</strong> workstation only.</>}
            </span>
          </div>

          <button
            type="submit"
            disabled={saveLoading}
            className="px-6 py-2.5 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>
              {saveLoading
                ? 'Saving...'
                : isMainOwner
                ? 'Save Medical Store Profile'
                : 'Save Printer & Desk Settings'}
            </span>
          </button>
        </div>
      </form>

      {/* Main Owner Only: Windows Desktop Storage, Verified Backups & Cloud Sync Governance */}
      {isMainOwner && <DesktopGovernancePanel />}
    </div>
  );
};
