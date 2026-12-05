// PHARMA SEVEN - Enterprise MedVision File Data Migration Studio
// Multi-file & ZIP upload, drag-and-drop, interactive column mapping, merge strategies,
// sample template, error CSV export, automatic Desktop .ph7bak safety backup, and audit history.

import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  SlidersHorizontal,
  History,
  Trash2,
  ShieldCheck
} from 'lucide-react';
import { appConfirm } from '../common/GlobalDialogHost';
import { sanitizeCsvCell } from '../../utils/securityHelpers';

type DatasetType = 'AUTO' | 'INVENTORY' | 'CUSTOMERS' | 'SUPPLIERS' | 'SALES' | 'PURCHASES';
type MergeStrategy = 'SET' | 'ADD' | 'SKIP';

interface UploadedFileEntry {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  sizeBytes: number;
}

interface MedvisionMigrationPanelProps {
  storeName: string;
  branchId?: string;
}

const MAPPABLE_FIELDS: Record<Exclude<DatasetType, 'AUTO'>, { key: string; label: string }[]> = {
  INVENTORY: [
    { key: 'name', label: 'Medicine / Item Name' },
    { key: 'batchNumber', label: 'Batch No' },
    { key: 'expiryDate', label: 'Expiry Date' },
    { key: 'quantity', label: 'Closing Stock Qty' },
    { key: 'mrp', label: 'MRP' },
    { key: 'purchasePrice', label: 'Purchase Rate / PTR' },
    { key: 'sellingPrice', label: 'Selling Price' },
    { key: 'gstRate', label: 'GST %' },
    { key: 'hsnCode', label: 'HSN Code' },
    { key: 'manufacturer', label: 'Company / Mfg' },
    { key: 'schedule', label: 'Schedule (H/H1/OTC)' }
  ],
  CUSTOMERS: [
    { key: 'partyName', label: 'Customer / Party Name' },
    { key: 'phone', label: 'Mobile / Phone' },
    { key: 'outstanding', label: 'Outstanding / Khata Bal' },
    { key: 'creditLimit', label: 'Credit Limit' },
    { key: 'gstin', label: 'GSTIN' },
    { key: 'address', label: 'Address' }
  ],
  SUPPLIERS: [
    { key: 'partyName', label: 'Supplier / Distributor Name' },
    { key: 'phone', label: 'Phone / Contact' },
    { key: 'outstanding', label: 'Payable Balance' },
    { key: 'gstin', label: 'GSTIN' },
    { key: 'drugLicenceNo', label: 'Drug License (20B/21B)' }
  ],
  SALES: [
    { key: 'invoiceNumber', label: 'Bill / Invoice No' },
    { key: 'billDate', label: 'Invoice Date' },
    { key: 'partyName', label: 'Patient / Customer Name' },
    { key: 'doctorName', label: 'Doctor Name' },
    { key: 'grandTotal', label: 'Grand Total' },
    { key: 'taxAmount', label: 'GST Amount' },
    { key: 'paymentMethod', label: 'Payment Mode' }
  ],
  PURCHASES: [
    { key: 'invoiceNumber', label: 'Supplier Bill No' },
    { key: 'billDate', label: 'Bill Date' },
    { key: 'partyName', label: 'Supplier Name' },
    { key: 'grandTotal', label: 'Total Amount' },
    { key: 'taxAmount', label: 'GST Amount' }
  ]
};

export const MedvisionMigrationPanel: React.FC<MedvisionMigrationPanelProps> = ({ storeName, branchId }) => {
  const [files, setFiles] = useState<UploadedFileEntry[]>([]);
  const [globalDataType, setGlobalDataType] = useState<DatasetType>('AUTO');
  const [mergeStrategy, setMergeStrategy] = useState<MergeStrategy>('SET');
  const [dataTypesByFile, setDataTypesByFile] = useState<Record<string, DatasetType>>({});
  const [columnMappingsByFile, setColumnMappingsByFile] = useState<Record<string, Record<string, string>>>({});
  const [previewData, setPreviewData] = useState<any>(null);
  const [activeDatasetIdx, setActiveDatasetIdx] = useState(0);
  const [showMappingEditor, setShowMappingEditor] = useState(false);
  const [commitResult, setCommitResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/sync/migrate/medvision/history');
      if (res.ok) {
        const list = await res.json();
        setHistory(Array.isArray(list) ? list : []);
      }
    } catch {
      // Ignore silent load errors
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const runBatchPreview = useCallback(
    async (
      targetFiles: UploadedFileEntry[],
      nextGlobalType = globalDataType,
      nextFileTypes = dataTypesByFile,
      nextMappings = columnMappingsByFile
    ) => {
      if (targetFiles.length === 0) {
        setPreviewData(null);
        return;
      }
      setBusy(true);
      setErrorMsg('');
      setCommitResult(null);
      try {
        const res = await fetch('/api/sync/migrate/medvision/preview-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: targetFiles,
            dataType: nextGlobalType,
            branchId,
            mergeStrategy,
            dataTypesByFile: nextFileTypes,
            columnMappingsByFile: nextMappings
          })
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.message || `Unable to preview MedVision files (HTTP ${res.status})`);
        }
        setPreviewData(body);
        setActiveDatasetIdx(0);
      } catch (err: any) {
        setPreviewData(null);
        setErrorMsg(err?.message || 'Failed parsing uploaded MedVision file(s).');
      } finally {
        setBusy(false);
      }
    },
    [branchId, columnMappingsByFile, dataTypesByFile, globalDataType, mergeStrategy]
  );

  const readSelectedFiles = async (fileList: FileList | File[] | null) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    setErrorMsg('');
    const oversize = incoming.find((f) => f.size > 12 * 1024 * 1024);
    if (oversize) {
      setErrorMsg(`File '${oversize.name}' exceeds 12 MB limit.`);
      return;
    }

    const readOne = (file: File) =>
      new Promise<UploadedFileEntry>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          resolve({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            dataBase64: base64,
            sizeBytes: file.size
          });
        };
        reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
        reader.readAsDataURL(file);
      });

    try {
      const encoded = await Promise.all(incoming.map(readOne));
      const merged = [...files];
      for (const item of encoded) {
        const idx = merged.findIndex((x) => x.fileName === item.fileName);
        if (idx >= 0) merged[idx] = item;
        else merged.push(item);
      }
      setFiles(merged);
      await runBatchPreview(merged);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error reading selected files.');
    }
  };

  const handleCommitMigration = async () => {
    if (!files.length || !previewData?.totalValidRows) return;

    const ok = await appConfirm(
      `Migrate ${previewData.totalValidRows} MedVision record(s) across ${previewData.totalFiles} dataset(s) into ${storeName}?\n\nMerge Strategy: ${
        mergeStrategy === 'SET'
          ? 'Update / Set Exact Values'
          : mergeStrategy === 'ADD'
            ? 'Add Stock & Ledger Balances'
            : 'Skip Existing Records Only'
      }`,
      { title: 'Confirm MedVision Data Migration', confirmLabel: 'Migrate Data Safely', tone: 'info' }
    );
    if (!ok) return;

    setBusy(true);
    setErrorMsg('');
    try {
      // Automatic safety snapshot when running inside Windows Desktop (.exe)
      const desktopApi = (window as any).pharmaDesktop;
      if (desktopApi?.isElectron && desktopApi?.createBackup) {
        try {
          await desktopApi.createBackup();
        } catch {
          // Non-fatal if emergency vault isn't active yet
        }
      }

      const res = await fetch('/api/sync/migrate/medvision/commit-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files,
          dataType: globalDataType,
          branchId,
          mergeStrategy,
          dataTypesByFile,
          columnMappingsByFile
        })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.message || `Migration commit failed (HTTP ${res.status})`);
      }

      setCommitResult(body);
      window.dispatchEvent(new CustomEvent('pharmaseven:data-migrated', { detail: body }));
      await loadHistory();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Migration transaction failed cleanly without partial writes.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSampleTemplate = () => {
    const csv = [
      'ItemName,BatchNo,ExpDate,ClosingQty,MRP,PTR,GST%,HSN,Company,Schedule,Rack',
      'Dolo 650mg Tablet,MV-101,08/28,120,33.50,24.10,12,30049099,Micro Labs,OTC,A-12',
      'Augmentin 625 Duo,MV-205,11-2027,45,223.00,165.00,12,30041090,GSK Pharma,H,B-04'
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MedVision_Inventory_Sample_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSkippedReport = (ds: any) => {
    if (!Array.isArray(ds?.skippedDetails) || ds.skippedDetails.length === 0) return;
    const rows = [
      ['File', 'Excel/CSV Row #', 'Skip Reason', 'Raw Data'].map(sanitizeCsvCell).join(','),
      ...ds.skippedDetails.map((s: any) =>
        [ds.fileName, String(s.rowNumber), s.reason, s.rawPreview].map(sanitizeCsvCell).join(',')
      )
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MedVision_Skipped_${ds.fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeDs = previewData?.datasets?.[activeDatasetIdx] || null;

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Database className="w-5 h-5 text-[#008F91]" />
            <h3 className="font-bold text-sm text-slate-900">MedVision Multi-File Migration &amp; Import Studio</h3>
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 text-[10px] font-bold">
              CSV • XLSX • XLS • DBF • ZIP • JSON
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Migrate MedVision Medicines, Batches, Customers (Khata), Suppliers, Sales &amp; Purchase ledgers into{' '}
            <strong>{storeName}</strong> with custom column mapping.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadSampleTemplate}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-xl border border-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Sample CSV Template</span>
        </button>
      </div>

      {/* CONTROLS & DRAG-DROP ZONE */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void readSelectedFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
          dragOver ? 'border-[#008F91] bg-teal-50/60' : 'border-slate-200 bg-slate-50/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={globalDataType}
              onChange={(e) => {
                const nextType = e.target.value as DatasetType;
                setGlobalDataType(nextType);
                if (files.length) void runBatchPreview(files, nextType, dataTypesByFile, columnMappingsByFile);
              }}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#008F91]"
            >
              <option value="AUTO">Auto-Detect (MedVision)</option>
              <option value="INVENTORY">Medicines &amp; Batch Stock</option>
              <option value="CUSTOMERS">Customers &amp; Khata Balances</option>
              <option value="SUPPLIERS">Suppliers &amp; Distributors</option>
              <option value="SALES">Historical Sales Bills</option>
              <option value="PURCHASES">Purchase / GRN Entries</option>
            </select>

            <select
              value={mergeStrategy}
              onChange={(e) => setMergeStrategy(e.target.value as MergeStrategy)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#008F91]"
            >
              <option value="SET">Overwrite / Update Existing</option>
              <option value="ADD">Add Qty / Balance to Existing</option>
              <option value="SKIP">Skip Existing Records Only</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {files.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  setPreviewData(null);
                  setCommitResult(null);
                  setErrorMsg('');
                  setDataTypesByFile({});
                  setColumnMappingsByFile({});
                }}
                className="px-3 py-2 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}

            <label className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs">
              <Upload className="w-4 h-4" />
              <span>{busy ? 'Processing...' : 'Select / Drop MedVision Files'}</span>
              <input
                type="file"
                multiple
                accept=".csv,.xlsx,.xls,.dbf,.json,.txt,.tsv,.zip"
                disabled={busy}
                onChange={(e) => {
                  void readSelectedFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          Tip: You can drop multiple MedVision exports at once (e.g. <code>ITEM.DBF</code> + <code>PARTY.CSV</code> +{' '}
          <code>STOCK.XLS</code>) or a single zipped <code>MedVision_Backup.zip</code>.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {commitResult && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-extrabold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>MedVision Migration Committed • Batch Ref: {commitResult.refBatchNo}</span>
            </p>
            <span className="px-2 py-0.5 rounded bg-white text-emerald-800 font-bold text-[10px] border border-emerald-200">
              Strategy: {commitResult.mergeStrategy}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
            <div className="bg-white/80 rounded-lg p-2 border border-emerald-200/70">
              Medicines: <strong>+{commitResult.stats.medicinesCreated}</strong> / upd {commitResult.stats.medicinesUpdated}
            </div>
            <div className="bg-white/80 rounded-lg p-2 border border-emerald-200/70">
              Batches: <strong>+{commitResult.stats.batchesCreated}</strong> / upd {commitResult.stats.batchesUpdated}
            </div>
            <div className="bg-white/80 rounded-lg p-2 border border-emerald-200/70">
              Customers: <strong>+{commitResult.stats.customersCreated}</strong> / upd {commitResult.stats.customersUpdated}
            </div>
            <div className="bg-white/80 rounded-lg p-2 border border-emerald-200/70">
              Suppliers: <strong>+{commitResult.stats.suppliersCreated}</strong> / upd {commitResult.stats.suppliersUpdated}
            </div>
            <div className="bg-white/80 rounded-lg p-2 border border-emerald-200/70">
              Bills/GRN: <strong>+{commitResult.stats.invoicesCreated + commitResult.stats.purchasesCreated}</strong>
            </div>
          </div>
        </div>
      )}

      {/* MULTI-DATASET PREVIEW & INTERACTIVE COLUMN MAPPING */}
      {previewData && !commitResult && activeDs && (
        <div className="border border-slate-200 rounded-2xl bg-slate-50/70 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {previewData.datasets.map((ds: any, idx: number) => (
                <button
                  key={`${ds.fileName}-${idx}`}
                  type="button"
                  onClick={() => setActiveDatasetIdx(idx)}
                  className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 border cursor-pointer ${
                    idx === activeDatasetIdx
                      ? 'bg-[#003F46] text-white border-[#003F46]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{ds.fileName}</span>
                  <span className="opacity-80 text-[10px]">({ds.validRows})</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy || !previewData.totalValidRows}
              onClick={() => void handleCommitMigration()}
              className="px-4 py-2 bg-[#003F46] hover:bg-[#002f35] text-white font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>
                {busy
                  ? 'Migrating Atomically...'
                  : `Migrate ${previewData.totalValidRows} Records (${previewData.totalFiles} File${previewData.totalFiles > 1 ? 's' : ''})`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200/80">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-700">Format: {activeDs.format}</span>
              <span className="text-slate-300">|</span>
              <span className="font-bold text-slate-600">Target Module:</span>
              <select
                value={dataTypesByFile[activeDs.fileName] || activeDs.detectedType}
                onChange={(e) => {
                  const nextMap = { ...dataTypesByFile, [activeDs.fileName]: e.target.value as DatasetType };
                  setDataTypesByFile(nextMap);
                  void runBatchPreview(files, globalDataType, nextMap, columnMappingsByFile);
                }}
                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-[#003F46]"
              >
                <option value="INVENTORY">Inventory &amp; Batches</option>
                <option value="CUSTOMERS">Customers &amp; Khata</option>
                <option value="SUPPLIERS">Suppliers &amp; Distributors</option>
                <option value="SALES">Sales Bills</option>
                <option value="PURCHASES">Purchases / GRN</option>
              </select>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                {activeDs.validRows} Ready
              </span>
              {activeDs.skippedCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleDownloadSkippedReport(activeDs)}
                  className="px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[10px] cursor-pointer"
                >
                  {activeDs.skippedCount} Skipped (Download Report)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowMappingEditor((v) => !v)}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showMappingEditor ? 'Hide Column Mapping' : 'Edit Column Mapping'}</span>
            </button>
          </div>

          {showMappingEditor && (
            <div className="bg-white p-3 rounded-xl border border-teal-200 space-y-2">
              <p className="font-bold text-[#003F46] text-[11px]">
                Custom Column Mapping for {activeDs.fileName} (Select Source File Header per PHARMA SEVEN Field)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(MAPPABLE_FIELDS[(activeDs.detectedType as Exclude<DatasetType, 'AUTO'>) || 'INVENTORY'] || []).map((fld) => {
                  const fileMap = columnMappingsByFile[activeDs.fileName] || {};
                  const currentVal = fileMap[fld.key] ?? activeDs.columnMapping?.[fld.key] ?? '';
                  return (
                    <label key={fld.key} className="block space-y-0.5">
                      <span className="text-[10px] font-bold text-slate-500">{fld.label}</span>
                      <select
                        value={currentVal}
                        onChange={(e) => {
                          const nextForFile = { ...fileMap, [fld.key]: e.target.value };
                          const nextAll = { ...columnMappingsByFile, [activeDs.fileName]: nextForFile };
                          setColumnMappingsByFile(nextAll);
                          void runBatchPreview(files, globalDataType, dataTypesByFile, nextAll);
                        }}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-800"
                      >
                        <option value="">— Auto / Default —</option>
                        {(activeDs.headers || []).map((hdr: string) => (
                          <option key={hdr} value={hdr}>
                            {hdr}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {Array.isArray(activeDs.sampleRows) && activeDs.sampleRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto max-h-52">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    {activeDs.detectedType === 'INVENTORY' ? (
                      <>
                        <th className="px-2.5 py-1.5">Medicine / Item</th>
                        <th className="px-2.5 py-1.5">Batch</th>
                        <th className="px-2.5 py-1.5">Expiry</th>
                        <th className="px-2.5 py-1.5 text-right">Qty</th>
                        <th className="px-2.5 py-1.5 text-right">MRP</th>
                        <th className="px-2.5 py-1.5 text-right">PTR</th>
                        <th className="px-2.5 py-1.5 text-right">GST%</th>
                      </>
                    ) : activeDs.detectedType === 'SALES' || activeDs.detectedType === 'PURCHASES' ? (
                      <>
                        <th className="px-2.5 py-1.5">Invoice / Bill No</th>
                        <th className="px-2.5 py-1.5">Date</th>
                        <th className="px-2.5 py-1.5">Party</th>
                        <th className="px-2.5 py-1.5 text-right">Taxable</th>
                        <th className="px-2.5 py-1.5 text-right">Total</th>
                      </>
                    ) : (
                      <>
                        <th className="px-2.5 py-1.5">Party Name</th>
                        <th className="px-2.5 py-1.5">Phone</th>
                        <th className="px-2.5 py-1.5">GSTIN</th>
                        <th className="px-2.5 py-1.5 text-right">Balance</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeDs.sampleRows.slice(0, 6).map((row: any, rIdx: number) => (
                    <tr key={rIdx}>
                      {activeDs.detectedType === 'INVENTORY' ? (
                        <>
                          <td className="px-2.5 py-1.5 font-semibold text-slate-800">{row.name}</td>
                          <td className="px-2.5 py-1.5 font-mono">{row.batchNumber}</td>
                          <td className="px-2.5 py-1.5">{new Date(row.expiryDate).toLocaleDateString('en-IN')}</td>
                          <td className="px-2.5 py-1.5 text-right font-bold">{row.quantity}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">₹{Number(row.mrp || 0).toFixed(2)}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">₹{Number(row.purchasePrice || 0).toFixed(2)}</td>
                          <td className="px-2.5 py-1.5 text-right">{row.gstRate}%</td>
                        </>
                      ) : activeDs.detectedType === 'SALES' || activeDs.detectedType === 'PURCHASES' ? (
                        <>
                          <td className="px-2.5 py-1.5 font-mono font-bold text-slate-800">{row.invoiceNumber}</td>
                          <td className="px-2.5 py-1.5">{new Date(row.date || row.invoiceDate).toLocaleDateString('en-IN')}</td>
                          <td className="px-2.5 py-1.5">{row.customerName || row.supplierName}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">₹{Number(row.taxableAmount || 0).toFixed(2)}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono font-bold">₹{Number(row.grandTotal ?? row.totalAmount ?? 0).toFixed(2)}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-2.5 py-1.5 font-semibold text-slate-800">{row.name}</td>
                          <td className="px-2.5 py-1.5 font-mono">{row.phone}</td>
                          <td className="px-2.5 py-1.5 font-mono">{row.gstin || '—'}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">
                            ₹{Number(row.outstandingBalance ?? row.outstandingPayables ?? 0).toFixed(2)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PERSISTED MIGRATION AUDIT HISTORY */}
      {history.length > 0 && (
        <div className="pt-2 border-t border-slate-100">
          <p className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#008F91]" />
            <span>Recent MedVision Migrations ({history.length})</span>
          </p>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {history.slice(0, 5).map((h) => {
              const det = h.details || {};
              const dsCount = Array.isArray(det.datasetSummaries) ? det.datasetSummaries.length : 1;
              return (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px]">
                  <span className="font-mono font-bold text-[#003F46]">
                    {det.refBatchNo || 'MIG'} • {dsCount} file(s) ({det.mergeStrategy || 'SET'})
                  </span>
                  <span className="text-slate-500">
                    {new Date(h.createdAt).toLocaleString('en-IN')} • {h.actorEmail}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
