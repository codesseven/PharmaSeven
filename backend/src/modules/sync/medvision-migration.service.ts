// PHARMA SEVEN - Enterprise MedVision & Pharmacy ERP Data Migration Service
// Supports single files, multi-file uploads, and multi-sheet ZIP archives across:
// CSV, TSV, Excel (.xlsx), HTML/SpreadsheetML (.xls), dBASE (.dbf), and JSON exports.
// Supports Inventory/Batches, Customers/Khata, Suppliers, Historical Sales Invoices, and Purchase Entries
// with interactive column mapping, merge strategies (SET / ADD / SKIP), per-row error reporting, and audit history.

import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import * as zlib from 'zlib';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';

export type MigrationDatasetType = 'AUTO' | 'INVENTORY' | 'CUSTOMERS' | 'SUPPLIERS' | 'SALES' | 'PURCHASES';
export type ConcreteMigrationType = Exclude<MigrationDatasetType, 'AUTO'>;
export type MigrationMergeStrategy = 'SET' | 'ADD' | 'SKIP';

export interface MedvisionUploadPayload {
  fileName: string;
  mimeType?: string;
  dataBase64: string;
  dataType?: MigrationDatasetType;
  branchId?: string;
  mergeStrategy?: MigrationMergeStrategy;
  columnMapping?: Record<string, string>;
}

export interface MedvisionBatchUploadPayload {
  files: MedvisionUploadPayload[];
  dataType?: MigrationDatasetType;
  branchId?: string;
  mergeStrategy?: MigrationMergeStrategy;
  columnMappingsByFile?: Record<string, Record<string, string>>;
  dataTypesByFile?: Record<string, MigrationDatasetType>;
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_ROWS_PER_MIGRATION = 15000;

function stripBase64DataUrl(raw: string): string {
  const s = String(raw || '').trim();
  const match = s.match(/^data:[^;]+;base64,([\s\S]+)$/i);
  return (match ? match[1] : s).replace(/\s+/g, '');
}

function decodeXmlEntities(s: string): string {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/gi, ' ');
}

function stripTags(s: string): string {
  return decodeXmlEntities(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function extractZipEntriesBounded(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;
  let totalDecompressed = 0;
  const MAX_ENTRY_BYTES = 8 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 24 * 1024 * 1024;

  while (offset + 30 < buf.length && entries.size < 150) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const flags = buf.readUInt16LE(offset + 6);
    const compression = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const uncompSize = buf.readUInt32LE(offset + 22);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const dataStart = offset + 30 + nameLen + extraLen;
    if (dataStart + compSize > buf.length) break;

    const name = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    if ((flags & 0x08) === 0 && compSize > 0 && uncompSize <= MAX_ENTRY_BYTES) {
      const slice = buf.subarray(dataStart, dataStart + compSize);
      try {
        const content =
          compression === 8
            ? zlib.inflateRawSync(slice, { maxOutputLength: MAX_ENTRY_BYTES })
            : compression === 0
              ? slice
              : null;
        if (content && totalDecompressed + content.length <= MAX_TOTAL_BYTES) {
          totalDecompressed += content.length;
          entries.set(name, content);
        }
      } catch {
        // Skip invalid entry
      }
    }
    offset = dataStart + compSize;
  }
  return entries;
}

function parseDelimitedText(text: string): Record<string, string>[] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const first = lines[0];
  const commaCount = (first.match(/,/g) || []).length;
  const tabCount = (first.match(/\t/g) || []).length;
  const pipeCount = (first.match(/\|/g) || []).length;
  const semiCount = (first.match(/;/g) || []).length;
  let sep = ',';
  if (tabCount > commaCount && tabCount >= pipeCount) sep = '\t';
  else if (pipeCount > commaCount && pipeCount > tabCount) sep = '|';
  else if (semiCount > commaCount && semiCount > tabCount) sep = ';';

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h, idx) => h || `Column_${idx + 1}`);
  const rows: Record<string, string>[] = [];
  for (let r = 1; r < lines.length && rows.length < MAX_ROWS_PER_MIGRATION; r++) {
    const cells = splitRow(lines[r]);
    if (cells.every((c) => !c)) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = cells[c] ?? '';
    }
    rows.push(obj);
  }
  return rows;
}

function parseHtmlOrXmlXls(text: string): Record<string, string>[] | null {
  const trimmed = text.trim();
  // 1. HTML Table (.xls exported by MedVision / Tally / Marg)
  if (/<table[\s>]/i.test(trimmed) && /<tr[\s>]/i.test(trimmed)) {
    const matrix: string[][] = [];
    for (const trM of trimmed.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = Array.from(trM[1].matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi)).map((c) => stripTags(c[2]));
      if (cells.some((x) => x)) matrix.push(cells);
      if (matrix.length > MAX_ROWS_PER_MIGRATION) break;
    }
    // Skip leading banner/title single-cell rows until header row with >=2 columns
    const hdrIdx = matrix.findIndex((r) => r.filter(Boolean).length >= 2);
    if (hdrIdx < 0 || hdrIdx + 1 >= matrix.length) return [];
    const headers = matrix[hdrIdx].map((h, i) => h || `Column_${i + 1}`);
    const out: Record<string, string>[] = [];
    for (let i = hdrIdx + 1; i < matrix.length; i++) {
      const obj: Record<string, string> = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = matrix[i][c] ?? '';
      }
      out.push(obj);
    }
    return out;
  }

  // 2. Excel 2003 XML SpreadsheetML (<Workbook><Worksheet><Table><Row><Cell><Data>...)
  if (/<Workbook[\s>]/i.test(trimmed) && /<Row[\s>]/i.test(trimmed)) {
    const matrix: string[][] = [];
    for (const rowM of trimmed.matchAll(/<Row\b[^>]*>([\s\S]*?)<\/Row>/gi)) {
      const rowArr: string[] = [];
      for (const cellM of rowM[1].matchAll(/<Cell\b([^>]*)>([\s\S]*?)<\/Cell>/gi)) {
        const idxM = cellM[1].match(/ss:Index="(\d+)"/i);
        const dataM = cellM[2].match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
        const targetIdx = idxM ? Math.max(0, Number(idxM[1]) - 1) : rowArr.length;
        rowArr[targetIdx] = dataM ? decodeXmlEntities(dataM[1]).trim() : '';
      }
      if (rowArr.some((x) => x)) matrix.push(rowArr);
      if (matrix.length > MAX_ROWS_PER_MIGRATION) break;
    }
    if (matrix.length < 2) return [];
    const headers = matrix[0].map((h, i) => h || `Column_${i + 1}`);
    const out: Record<string, string>[] = [];
    for (let i = 1; i < matrix.length; i++) {
      const obj: Record<string, string> = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = (matrix[i][c] ?? '').trim();
      }
      out.push(obj);
    }
    return out;
  }

  return null;
}

function parseXlsxBuffer(buf: Buffer): Record<string, string>[] {
  const entries = extractZipEntriesBounded(buf);
  const sharedStringsXml = entries.get('xl/sharedStrings.xml')?.toString('utf8') || '';
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    for (const m of sharedStringsXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const chunks = Array.from(m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)).map((t) => decodeXmlEntities(t[1]));
      sharedStrings.push(chunks.join(''));
    }
  }

  const sheetEntry = Array.from(entries.entries())
    .filter(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => a[0].localeCompare(b[0]))[0];
  if (!sheetEntry) return [];

  const xml = sheetEntry[1].toString('utf8');
  const colIndexFromRef = (ref: string): number => {
    const letters = (ref.match(/^[A-Z]+/i) || [''])[0].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  };

  const matrix: string[][] = [];
  for (const rowM of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowArr: string[] = [];
    for (const cM of rowM[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cM[1];
      const refM = attrs.match(/\br="([A-Z]+\d+)"/i);
      const tM = attrs.match(/\bt="([^"]+)"/i);
      const valM = cM[2].match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
      const inlineM = cM[2].match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
      let val = '';
      if (tM && tM[1] === 's' && valM) {
        val = sharedStrings[Number(valM[1])] ?? '';
      } else if (inlineM) {
        val = decodeXmlEntities(inlineM[1]);
      } else if (valM) {
        val = decodeXmlEntities(valM[1]);
      }
      const cIdx = refM ? colIndexFromRef(refM[1]) : rowArr.length;
      rowArr[cIdx] = String(val).trim();
    }
    if (rowArr.some((x) => x)) matrix.push(rowArr);
    if (matrix.length > MAX_ROWS_PER_MIGRATION) break;
  }
  if (matrix.length < 2) return [];
  const headers = matrix[0].map((h, i) => (h && h.trim()) || `Column_${i + 1}`);
  const out: Record<string, string>[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (matrix[i][c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

function parseDbfBuffer(buf: Buffer): Record<string, string>[] {
  if (buf.length < 34) return [];
  const numRecords = buf.readUInt32LE(4);
  const headerLength = buf.readUInt16LE(8);
  const recordLength = buf.readUInt16LE(10);
  if (headerLength < 33 || recordLength < 1 || headerLength > buf.length) return [];

  const fields: { name: string; type: string; len: number }[] = [];
  let offset = 32;
  while (offset + 32 <= headerLength && buf[offset] !== 0x0d) {
    const rawName = buf.subarray(offset, offset + 11).toString('ascii').replace(/\0.*$/, '').trim();
    const type = String.fromCharCode(buf[offset + 11]);
    const len = buf[offset + 16];
    if (rawName && len > 0) {
      fields.push({ name: rawName, type, len });
    }
    offset += 32;
  }
  if (fields.length === 0) return [];

  const rows: Record<string, string>[] = [];
  const maxRecs = Math.min(numRecords, MAX_ROWS_PER_MIGRATION);
  for (let i = 0; i < maxRecs; i++) {
    const recStart = headerLength + i * recordLength;
    if (recStart + recordLength > buf.length) break;
    if (buf[recStart] === 0x2a) continue;
    let cursor = recStart + 1;
    const obj: Record<string, string> = {};
    for (const f of fields) {
      if (cursor + f.len > recStart + recordLength) break;
      const rawVal = buf.subarray(cursor, cursor + f.len).toString('utf8').replace(/\0/g, '').trim();
      if (f.type === 'D' && /^\d{8}$/.test(rawVal)) {
        obj[f.name] = `${rawVal.slice(0, 4)}-${rawVal.slice(4, 6)}-${rawVal.slice(6, 8)}`;
      } else {
        obj[f.name] = rawVal;
      }
      cursor += f.len;
    }
    rows.push(obj);
  }
  return rows;
}

function parseJsonRows(text: string): { typeHint?: MigrationDatasetType; rows: Record<string, any>[] } {
  const parsed = JSON.parse(text);
  if (Array.isArray(parsed)) return { rows: parsed.slice(0, MAX_ROWS_PER_MIGRATION) };
  if (parsed && typeof parsed === 'object') {
    const dataBlock = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (Array.isArray(dataBlock.medicines) && dataBlock.medicines.length > 0) return { typeHint: 'INVENTORY', rows: dataBlock.medicines.slice(0, MAX_ROWS_PER_MIGRATION) };
    if (Array.isArray(dataBlock.items) && dataBlock.items.length > 0) return { typeHint: 'INVENTORY', rows: dataBlock.items.slice(0, MAX_ROWS_PER_MIGRATION) };
    if (Array.isArray(dataBlock.customers) && dataBlock.customers.length > 0) return { typeHint: 'CUSTOMERS', rows: dataBlock.customers.slice(0, MAX_ROWS_PER_MIGRATION) };
    if (Array.isArray(dataBlock.suppliers) && dataBlock.suppliers.length > 0) return { typeHint: 'SUPPLIERS', rows: dataBlock.suppliers.slice(0, MAX_ROWS_PER_MIGRATION) };
    if (Array.isArray(dataBlock.invoices) && dataBlock.invoices.length > 0) return { typeHint: 'SALES', rows: dataBlock.invoices.slice(0, MAX_ROWS_PER_MIGRATION) };
    if (Array.isArray(dataBlock.purchases) && dataBlock.purchases.length > 0) return { typeHint: 'PURCHASES', rows: dataBlock.purchases.slice(0, MAX_ROWS_PER_MIGRATION) };
    for (const v of Object.values(dataBlock)) {
      if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') {
        return { rows: (v as Record<string, any>[]).slice(0, MAX_ROWS_PER_MIGRATION) };
      }
    }
  }
  return { rows: [] };
}

function normKey(k: string): string {
  return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const FIELD_ALIASES: Record<string, string[]> = {
  // Inventory
  name: ['ItemName', 'Item Name', 'ProductName', 'Product Name', 'MedicineName', 'Medicine Name', 'Medicine', 'Product', 'Particulars', 'Description', 'DrugName', 'Name', 'ITNAME', 'PNAME', 'Aushadhi'],
  batchNumber: ['BatchNo', 'Batch No', 'BatchNumber', 'Batch', 'BNo', 'LotNo', 'BATCH', 'BATNO'],
  expiryDate: ['ExpiryDate', 'Expiry Date', 'ExpDate', 'Exp Date', 'Expiry', 'Exp', 'EXPDT', 'EXPIRY'],
  quantity: ['ClosingQty', 'ClQty', 'ClosingStock', 'Stock', 'Qty', 'Quantity', 'Balance', 'Units', 'STOCK', 'QTY', 'Shillak'],
  mrp: ['MRP', 'M.R.P', 'MaxRetailPrice', 'RetailPrice'],
  purchasePrice: ['PurchaseRate', 'PurRate', 'PTR', 'PTS', 'CostRate', 'LandingCost', 'Rate', 'PRATE', 'Kharedi'],
  sellingPrice: ['SaleRate', 'SellingPrice', 'SRate', 'RetailRate', 'Rate', 'Vikri'],
  gstRate: ['GSTRate', 'GSTPercent', 'GST%', 'GST', 'TaxPercent', 'Tax'],
  hsnCode: ['HSNCode', 'HSN', 'HSNNo'],
  manufacturer: ['Manufacturer', 'Company', 'Mfg', 'CompanyName', 'Brand', 'COMP'],
  genericName: ['GenericName', 'Generic', 'Salt', 'Composition', 'Molecular'],
  category: ['Category', 'PackType', 'Formulation', 'Group'],
  rackNumber: ['RackNumber', 'Rack', 'Shelf', 'Location'],
  barcode: ['Barcode', 'EAN', 'ScanCode', 'ItemCode'],
  schedule: ['PrescriptionCategory', 'Schedule', 'DrugSchedule', 'Sch'],
  // Party / Ledger
  partyName: ['CustomerName', 'Customer Name', 'PatientName', 'SupplierName', 'Supplier Name', 'DistributorName', 'VendorName', 'PartyName', 'Party Name', 'Name', 'PNAME', 'SNAME'],
  phone: ['Phone', 'Mobile', 'MobileNo', 'Contact', 'Tel', 'MOBILE', 'PHONE'],
  outstanding: ['OutstandingBalance', 'OutstandingPayables', 'Outstanding', 'ClosingBalance', 'Balance', 'Due', 'Payable', 'OpeningBalance', 'BAL'],
  creditLimit: ['CreditLimit', 'Limit', 'MaxCredit'],
  gstin: ['GSTIN', 'GSTNo'],
  drugLicenceNo: ['DrugLicenceNo', 'DrugLicenseNo', 'DLNo', 'DL20B', 'LicenceNo'],
  address: ['Address', 'City', 'Location', 'ADD1'],
  // Bills (Sales / Purchases)
  invoiceNumber: ['InvoiceNumber', 'InvoiceNo', 'InvNo', 'BillNo', 'BillNumber', 'VoucherNo', 'GRNNo', 'VNO'],
  billDate: ['InvoiceDate', 'BillDate', 'Date', 'VoucherDate', 'VDT'],
  grandTotal: ['GrandTotal', 'NetAmount', 'TotalAmount', 'BillAmount', 'Amount', 'Total', 'NETAMT'],
  taxAmount: ['TaxAmount', 'GSTAmount', 'TotalGST', 'Tax', 'GST'],
  paymentMethod: ['PaymentMethod', 'PaymentMode', 'Mode', 'PayMode'],
  doctorName: ['DoctorName', 'Doctor', 'RefBy', 'DRNAME']
};

function resolveAutoMapping(headers: string[], overrideMapping?: Record<string, string>): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [fieldKey, aliases] of Object.entries(FIELD_ALIASES)) {
    const manualHeader = overrideMapping?.[fieldKey];
    if (manualHeader && headers.includes(manualHeader)) {
      resolved[fieldKey] = manualHeader;
      continue;
    }
    for (const alias of aliases) {
      const t = normKey(alias);
      const found = headers.find((h) => normKey(h) === t);
      if (found) {
        resolved[fieldKey] = found;
        break;
      }
    }
  }
  return resolved;
}

function getMappedVal(row: Record<string, any>, mapping: Record<string, string>, fieldKey: string): string {
  const col = mapping[fieldKey];
  if (col && row[col] !== undefined && row[col] !== null && String(row[col]).trim() !== '') {
    return String(row[col]).trim();
  }
  return '';
}

function parseNum(raw: string, fallback = 0): number {
  const cleaned = String(raw || '').replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseMedvisionDate(raw: string, fallbackOffsetDays = 365): Date {
  const s = String(raw || '').trim();
  const fallback = new Date(Date.now() + fallbackOffsetDays * 86400000);
  if (!s) return fallback;

  if (/^\d{5}$/.test(s)) {
    const serial = Number(s);
    if (serial > 25569 && serial < 70000) {
      return new Date((serial - 25569) * 86400000);
    }
  }

  const mmyy = s.match(/^(\d{1,2})[/-](\d{2}|\d{4})$/);
  if (mmyy) {
    const mo = Math.min(12, Math.max(1, Number(mmyy[1])));
    const yr = mmyy[2].length === 2 ? 2000 + Number(mmyy[2]) : Number(mmyy[2]);
    return new Date(yr, mo, 0);
  }

  const ddmmyyyy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (ddmmyyyy) {
    const d = Number(ddmmyyyy[1]);
    const mo = Number(ddmmyyyy[2]);
    const yr = ddmmyyyy[3].length === 2 ? 2000 + Number(ddmmyyyy[3]) : Number(ddmmyyyy[3]);
    if (mo >= 1 && mo <= 12) return new Date(yr, mo - 1, Math.max(1, Math.min(31, d)));
  }

  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? fallback : parsed;
}

@Injectable()
export class MedvisionMigrationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private extractDatasetsFromUpload(upload: MedvisionUploadPayload): {
    sourceFileName: string;
    format: string;
    rows: Record<string, any>[];
    typeHint?: MigrationDatasetType;
    warnings: string[];
  }[] {
    const fileName = String(upload?.fileName || 'medvision-export').trim();
    const cleanB64 = stripBase64DataUrl(upload?.dataBase64 || '');
    if (!cleanB64) throw new BadRequestException('UPLOAD_EMPTY: Please select a valid MedVision export file.');

    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length === 0) throw new BadRequestException('UPLOAD_EMPTY: Uploaded file is empty.');
    if (buf.length > MAX_UPLOAD_BYTES) throw new BadRequestException('UPLOAD_TOO_LARGE: Maximum file size is 12 MB.');

    const ext = path.extname(fileName).toLowerCase();
    if (ext === '.ph7bak' || (buf.length >= 8 && buf.subarray(0, 8).toString('ascii') === 'PH7BAK01')) {
      throw new BadRequestException('PH7BAK_USE_RESTORE: This is a PHARMA SEVEN encrypted vault backup (.ph7bak). Restore it via Desktop Governance panel below.');
    }

    if (ext === '.zip') {
      const entries = extractZipEntriesBounded(buf);
      const validFiles = Array.from(entries.entries()).filter(
        ([name]) => /\.(csv|tsv|txt|xlsx|xls|dbf|json)$/i.test(name) && !name.startsWith('__MACOSX')
      );
      if (validFiles.length === 0) {
        throw new BadRequestException('ZIP_NO_SUPPORTED_DATA: ZIP archive contains no supported MedVision CSV/XLSX/XLS/DBF/JSON files.');
      }
      const combined: ReturnType<MedvisionMigrationService['extractDatasetsFromUpload']> = [];
      for (const [entryName, entryBuf] of validFiles) {
        const sub = this.extractDatasetsFromUpload({
          fileName: entryName,
          dataBase64: entryBuf.toString('base64'),
          dataType: upload.dataType,
          columnMapping: upload.columnMapping
        });
        for (const item of sub) {
          item.warnings.unshift(`Extracted '${entryName}' from ZIP archive '${fileName}'.`);
          combined.push(item);
        }
      }
      return combined;
    }

    if (ext === '.xlsx') {
      return [{ sourceFileName: fileName, format: 'Excel (.xlsx)', rows: parseXlsxBuffer(buf), warnings: [] }];
    }
    if (ext === '.dbf') {
      return [{ sourceFileName: fileName, format: 'MedVision dBASE (.dbf)', rows: parseDbfBuffer(buf), warnings: [] }];
    }
    if (ext === '.json') {
      const res = parseJsonRows(buf.toString('utf8'));
      return [{ sourceFileName: fileName, format: 'JSON Export (.json)', rows: res.rows, typeHint: res.typeHint, warnings: [] }];
    }

    const rawText = buf.toString('utf8');
    if (rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
      try {
        const res = parseJsonRows(rawText);
        if (res.rows.length > 0) return [{ sourceFileName: fileName, format: 'JSON Export', rows: res.rows, typeHint: res.typeHint, warnings: [] }];
      } catch {
        // Fallback to HTML / delimited
      }
    }

    const htmlRows = parseHtmlOrXmlXls(rawText);
    if (htmlRows !== null) {
      return [{ sourceFileName: fileName, format: `MedVision Excel Table (${ext || '.xls'})`, rows: htmlRows, warnings: [] }];
    }

    return [{ sourceFileName: fileName, format: ext ? `Delimited (${ext})` : 'CSV / Text', rows: parseDelimitedText(rawText), warnings: [] }];
  }

  private detectDatasetType(
    fileName: string,
    headers: string[],
    requested?: MigrationDatasetType,
    hint?: MigrationDatasetType
  ): ConcreteMigrationType {
    if (requested && requested !== 'AUTO') return requested;
    if (hint && hint !== 'AUTO') return hint;

    const joined = `${normKey(fileName)} ${headers.map(normKey).join(' ')}`;
    if (/(invoicenumber|invno|billno|billnumber|voucherno|grandtotal|netamount|netamt|doctor)/.test(joined) && !/(closingqty|openingstock|mrp)/.test(joined)) {
      if (/(purchase|grn|supplier|vendor|distributor)/.test(joined)) return 'PURCHASES';
      return 'SALES';
    }
    if (/(supplier|vendor|distributor|payables|druglicen[cs]e|dlno|sname)/.test(joined) && !/(mrp|batch|expiry|qty|closingstock|itname|itemname)/.test(joined)) {
      return 'SUPPLIERS';
    }
    if (/(customer|patient|khata|creditlimit|receivable|outstanding|partyname|custname|mobile|bal\b)/.test(joined) && !/(mrp|batch|expiry|itemname|medicinename|itname|closingqty|stock)/.test(joined)) {
      return 'CUSTOMERS';
    }
    return 'INVENTORY';
  }

  private normalizeDatasetRows(
    rows: Record<string, any>[],
    datasetType: ConcreteMigrationType,
    headers: string[],
    overrideMapping?: Record<string, string>
  ) {
    const columnMapping = resolveAutoMapping(headers, overrideMapping);
    const normalized: any[] = [];
    const skippedDetails: { rowNumber: number; reason: string; rawPreview: string }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (datasetType === 'INVENTORY') {
        const name = getMappedVal(r, columnMapping, 'name');
        if (!name) {
          skippedDetails.push({ rowNumber: i + 2, reason: 'Missing Medicine / Item Name', rawPreview: JSON.stringify(r).slice(0, 120) });
          continue;
        }
        const batchNumber =
          getMappedVal(r, columnMapping, 'batchNumber') ||
          `MV-${new Date().getFullYear().toString().slice(-2)}-${String(i + 1).padStart(4, '0')}`;
        const expiryDate = parseMedvisionDate(getMappedVal(r, columnMapping, 'expiryDate'), 365);
        const qty = Math.max(0, Math.round(parseNum(getMappedVal(r, columnMapping, 'quantity'), 0)));
        const mrp = Math.max(0.01, parseNum(getMappedVal(r, columnMapping, 'mrp'), 0));
        const pur = Math.max(0, parseNum(getMappedVal(r, columnMapping, 'purchasePrice'), mrp * 0.72));
        const sell = Math.max(0.01, parseNum(getMappedVal(r, columnMapping, 'sellingPrice'), mrp));
        const gstRate = parseNum(getMappedVal(r, columnMapping, 'gstRate'), 12);
        const hsnCode = getMappedVal(r, columnMapping, 'hsnCode') || '30049099';
        const manufacturer = getMappedVal(r, columnMapping, 'manufacturer') || 'MedVision Migrated';
        const genericName = getMappedVal(r, columnMapping, 'genericName') || name;
        const category = getMappedVal(r, columnMapping, 'category') || 'Tablet';
        const rackNumber = getMappedVal(r, columnMapping, 'rackNumber');
        const barcode = getMappedVal(r, columnMapping, 'barcode');
        const scheduleRaw = getMappedVal(r, columnMapping, 'schedule');
        let prescriptionCategory = 'OTC';
        if (/h1/i.test(scheduleRaw)) prescriptionCategory = 'Schedule H1';
        else if (/\bh\b/i.test(scheduleRaw)) prescriptionCategory = 'Schedule H';
        else if (/narc|x\b/i.test(scheduleRaw)) prescriptionCategory = 'Narcotic';

        normalized.push({
          name,
          genericName,
          manufacturer,
          category,
          hsnCode,
          gstRate,
          mrp,
          purchasePrice: pur,
          sellingPrice: sell,
          rackNumber: rackNumber || null,
          barcode: barcode || null,
          prescriptionCategory,
          batchNumber,
          expiryDate: expiryDate.toISOString(),
          quantity: qty
        });
      } else if (datasetType === 'CUSTOMERS') {
        const name = getMappedVal(r, columnMapping, 'partyName');
        const phone = (getMappedVal(r, columnMapping, 'phone').replace(/\s+/g, '') || `MV-${String(i + 1).padStart(8, '0')}`).slice(0, 20);
        if (!name) {
          skippedDetails.push({ rowNumber: i + 2, reason: 'Missing Customer / Party Name', rawPreview: JSON.stringify(r).slice(0, 120) });
          continue;
        }
        normalized.push({
          name,
          phone,
          address: getMappedVal(r, columnMapping, 'address') || null,
          gstin: getMappedVal(r, columnMapping, 'gstin') ? getMappedVal(r, columnMapping, 'gstin').slice(0, 15).toUpperCase() : null,
          creditLimit: Math.max(0, parseNum(getMappedVal(r, columnMapping, 'creditLimit'), 5000)),
          outstandingBalance: Math.max(0, parseNum(getMappedVal(r, columnMapping, 'outstanding'), 0))
        });
      } else if (datasetType === 'SUPPLIERS') {
        const name = getMappedVal(r, columnMapping, 'partyName');
        const phone = (getMappedVal(r, columnMapping, 'phone') || `MV-SUP-${String(i + 1).padStart(4, '0')}`).slice(0, 20);
        if (!name) {
          skippedDetails.push({ rowNumber: i + 2, reason: 'Missing Supplier / Vendor Name', rawPreview: JSON.stringify(r).slice(0, 120) });
          continue;
        }
        normalized.push({
          name,
          phone,
          gstin: getMappedVal(r, columnMapping, 'gstin') ? getMappedVal(r, columnMapping, 'gstin').slice(0, 15).toUpperCase() : null,
          drugLicenceNo: getMappedVal(r, columnMapping, 'drugLicenceNo') || null,
          outstandingPayables: Math.max(0, parseNum(getMappedVal(r, columnMapping, 'outstanding'), 0))
        });
      } else if (datasetType === 'SALES') {
        const invoiceNumber = getMappedVal(r, columnMapping, 'invoiceNumber') || `MV-INV-${String(i + 1).padStart(5, '0')}`;
        const grandTotal = Math.max(0, parseNum(getMappedVal(r, columnMapping, 'grandTotal'), 0));
        if (grandTotal <= 0 && !getMappedVal(r, columnMapping, 'invoiceNumber')) {
          skippedDetails.push({ rowNumber: i + 2, reason: 'Missing Invoice Number and Net Amount', rawPreview: JSON.stringify(r).slice(0, 120) });
          continue;
        }
        const taxAmount = Math.max(0, parseNum(getMappedVal(r, columnMapping, 'taxAmount'), Number(((grandTotal * 12) / 112).toFixed(2))));
        const taxableAmount = Number(Math.max(0, grandTotal - taxAmount).toFixed(2));
        normalized.push({
          invoiceNumber,
          date: parseMedvisionDate(getMappedVal(r, columnMapping, 'billDate'), 0).toISOString(),
          customerName: getMappedVal(r, columnMapping, 'partyName') || 'Walk-in Patient (MedVision)',
          customerPhone: getMappedVal(r, columnMapping, 'phone') || null,
          doctorName: getMappedVal(r, columnMapping, 'doctorName') || null,
          subTotal: taxableAmount,
          taxableAmount,
          cgst: Number((taxAmount / 2).toFixed(2)),
          sgst: Number((taxAmount / 2).toFixed(2)),
          grandTotal,
          paymentMethod: getMappedVal(r, columnMapping, 'paymentMethod') || 'Cash'
        });
      } else {
        const invoiceNumber = getMappedVal(r, columnMapping, 'invoiceNumber') || `MV-PUR-${String(i + 1).padStart(5, '0')}`;
        const totalAmount = Math.max(0, parseNum(getMappedVal(r, columnMapping, 'grandTotal'), 0));
        if (totalAmount <= 0 && !getMappedVal(r, columnMapping, 'invoiceNumber')) {
          skippedDetails.push({ rowNumber: i + 2, reason: 'Missing Purchase Invoice Number and Total Amount', rawPreview: JSON.stringify(r).slice(0, 120) });
          continue;
        }
        const gstAmount = Math.max(0, parseNum(getMappedVal(r, columnMapping, 'taxAmount'), Number(((totalAmount * 12) / 112).toFixed(2))));
        normalized.push({
          invoiceNumber,
          grnNumber: `GRN-${invoiceNumber}`.slice(0, 50),
          invoiceDate: parseMedvisionDate(getMappedVal(r, columnMapping, 'billDate'), 0).toISOString(),
          supplierName: getMappedVal(r, columnMapping, 'partyName') || 'MedVision Supplier',
          taxableAmount: Number(Math.max(0, totalAmount - gstAmount).toFixed(2)),
          gstAmount,
          totalAmount
        });
      }
    }

    return { columnMapping, normalized, skippedCount: skippedDetails.length, skippedDetails: skippedDetails.slice(0, 100) };
  }

  async previewMedvisionUpload(tenantCodeOrId: string, upload: MedvisionUploadPayload) {
    const batchRes = await this.previewMedvisionBatch(tenantCodeOrId, {
      files: [upload],
      dataType: upload.dataType,
      branchId: upload.branchId,
      mergeStrategy: upload.mergeStrategy,
      columnMappingsByFile: upload.columnMapping ? { [upload.fileName]: upload.columnMapping } : undefined,
      dataTypesByFile: upload.dataType ? { [upload.fileName]: upload.dataType } : undefined
    });
    const first = batchRes.datasets[0];
    return {
      success: true,
      ...first,
      datasets: batchRes.datasets
    };
  }

  async previewMedvisionBatch(tenantCodeOrId: string, batch: MedvisionBatchUploadPayload) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new BadRequestException('INVALID_TENANT: Authenticated store tenant not found.');

    const files = Array.isArray(batch?.files) ? batch.files : [];
    if (files.length === 0) throw new BadRequestException('UPLOAD_EMPTY: Please upload at least one MedVision export file.');

    const datasets: any[] = [];
    for (const file of files) {
      const extractedList = this.extractDatasetsFromUpload(file);
      for (const ds of extractedList) {
        if (ds.rows.length === 0) continue;
        const headers = Object.keys(ds.rows[0] || {});
        const reqType = batch.dataTypesByFile?.[ds.sourceFileName] || batch.dataTypesByFile?.[file.fileName] || file.dataType || batch.dataType;
        const detectedType = this.detectDatasetType(ds.sourceFileName, headers, reqType, ds.typeHint);
        const mappingOverride = batch.columnMappingsByFile?.[ds.sourceFileName] || batch.columnMappingsByFile?.[file.fileName] || file.columnMapping;
        const { columnMapping, normalized, skippedCount, skippedDetails } = this.normalizeDatasetRows(ds.rows, detectedType, headers, mappingOverride);

        datasets.push({
          fileName: ds.sourceFileName,
          originalFileName: file.fileName,
          detectedSource: 'MedVision / Pharmacy ERP Export',
          format: ds.format,
          detectedType,
          headers,
          columnMapping,
          totalRows: ds.rows.length,
          validRows: normalized.length,
          skippedCount,
          skippedDetails,
          warnings: [
            ...ds.warnings,
            ...skippedDetails.slice(0, 5).map((s) => `Row ${s.rowNumber}: ${s.reason}`)
          ],
          sampleRows: normalized.slice(0, 8)
        });
      }
    }

    if (datasets.length === 0) {
      throw new BadRequestException('NO_RECORDS_FOUND: Uploaded file(s) parsed cleanly, but zero data rows were found.');
    }

    return {
      success: true,
      datasets,
      totalFiles: datasets.length,
      totalValidRows: datasets.reduce((s, d) => s + d.validRows, 0),
      totalSkippedRows: datasets.reduce((s, d) => s + d.skippedCount, 0)
    };
  }

  async commitMedvisionUpload(tenantCodeOrId: string, upload: MedvisionUploadPayload, actorEmail?: string) {
    const batchRes = await this.commitMedvisionBatch(
      tenantCodeOrId,
      {
        files: [upload],
        dataType: upload.dataType,
        branchId: upload.branchId,
        mergeStrategy: upload.mergeStrategy,
        columnMappingsByFile: upload.columnMapping ? { [upload.fileName]: upload.columnMapping } : undefined,
        dataTypesByFile: upload.dataType ? { [upload.fileName]: upload.dataType } : undefined
      },
      actorEmail
    );
    return {
      success: true,
      fileName: upload.fileName,
      detectedType: batchRes.detectedTypes[0] || 'INVENTORY',
      refBatchNo: batchRes.refBatchNo,
      stats: batchRes.stats,
      datasetSummaries: batchRes.datasetSummaries
    };
  }

  async commitMedvisionBatch(tenantCodeOrId: string, batch: MedvisionBatchUploadPayload, actorEmail?: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new BadRequestException('INVALID_TENANT: Authenticated store tenant not found.');

    const files = Array.isArray(batch?.files) ? batch.files : [];
    if (files.length === 0) throw new BadRequestException('UPLOAD_EMPTY: No MedVision files provided.');

    const strategy: MigrationMergeStrategy = batch.mergeStrategy || 'SET';
    const targetBranch =
      (batch.branchId ? tenant.branches.find((b) => b.id === batch.branchId || b.branchCode === batch.branchId) : null) ||
      tenant.branches[0] ||
      null;

    const preparedDatasets: { fileName: string; detectedType: ConcreteMigrationType; normalized: any[]; skippedDetails: any[] }[] = [];
    for (const file of files) {
      const extractedList = this.extractDatasetsFromUpload(file);
      for (const ds of extractedList) {
        if (ds.rows.length === 0) continue;
        const headers = Object.keys(ds.rows[0] || {});
        const reqType = batch.dataTypesByFile?.[ds.sourceFileName] || batch.dataTypesByFile?.[file.fileName] || file.dataType || batch.dataType;
        const detectedType = this.detectDatasetType(ds.sourceFileName, headers, reqType, ds.typeHint);
        const mappingOverride = batch.columnMappingsByFile?.[ds.sourceFileName] || batch.columnMappingsByFile?.[file.fileName] || file.columnMapping;
        const { normalized, skippedDetails } = this.normalizeDatasetRows(ds.rows, detectedType, headers, mappingOverride);
        if (normalized.length > 0) {
          preparedDatasets.push({ fileName: ds.sourceFileName, detectedType, normalized, skippedDetails });
        }
      }
    }

    if (preparedDatasets.length === 0) {
      throw new BadRequestException('NO_VALID_RECORDS: Could not map valid records from any uploaded MedVision file.');
    }

    const refBatchNo = `MV-MIG-${Date.now().toString().slice(-8)}`;
    const stats = {
      medicinesCreated: 0,
      medicinesUpdated: 0,
      batchesCreated: 0,
      batchesUpdated: 0,
      customersCreated: 0,
      customersUpdated: 0,
      suppliersCreated: 0,
      suppliersUpdated: 0,
      invoicesCreated: 0,
      purchasesCreated: 0,
      skippedCount: preparedDatasets.reduce((s, d) => s + d.skippedDetails.length, 0)
    };

    const datasetSummaries: any[] = [];

    await this.prisma.$transaction(async (tx) => {
      const pastMfg = new Date(Date.now() - 90 * 86400000);

      for (const ds of preparedDatasets) {
        if (ds.detectedType === 'INVENTORY') {
          for (const item of ds.normalized) {
            let med = await tx.medicine.findFirst({
              where: {
                tenantId: tenant.id,
                OR: [
                  { name: { equals: item.name, mode: 'insensitive' } },
                  ...(item.barcode ? [{ barcode: item.barcode }] : [])
                ]
              }
            });
            if (!med) {
              med = await tx.medicine.create({
                data: {
                  tenantId: tenant.id,
                  name: item.name.slice(0, 200),
                  genericName: item.genericName.slice(0, 200),
                  manufacturer: item.manufacturer.slice(0, 150),
                  composition: item.genericName.slice(0, 255),
                  category: item.category.slice(0, 100),
                  hsnCode: item.hsnCode.slice(0, 20),
                  gstRate: item.gstRate,
                  mrp: item.mrp,
                  purchasePrice: item.purchasePrice,
                  sellingPrice: item.sellingPrice,
                  barcode: item.barcode ? item.barcode.slice(0, 100) : null,
                  rackNumber: item.rackNumber ? item.rackNumber.slice(0, 50) : null,
                  prescriptionCategory: item.prescriptionCategory
                }
              });
              stats.medicinesCreated++;
            } else if (strategy !== 'SKIP') {
              med = await tx.medicine.update({
                where: { id: med.id },
                data: {
                  mrp: item.mrp,
                  purchasePrice: item.purchasePrice,
                  sellingPrice: item.sellingPrice,
                  gstRate: item.gstRate,
                  hsnCode: item.hsnCode.slice(0, 20)
                }
              });
              stats.medicinesUpdated++;
            }

            const existingBatch = await tx.batch.findFirst({
              where: { tenantId: tenant.id, medicineId: med.id, batchNumber: item.batchNumber.slice(0, 100) }
            });
            const expDate = new Date(item.expiryDate);
            const isExp = expDate.getTime() < Date.now();
            let finalQty = item.quantity;

            if (!existingBatch) {
              await tx.batch.create({
                data: {
                  tenantId: tenant.id,
                  medicineId: med.id,
                  branchId: targetBranch?.id || null,
                  batchNumber: item.batchNumber.slice(0, 100),
                  mfgDate: pastMfg,
                  expiryDate: expDate,
                  quantity: item.quantity,
                  purchasePrice: item.purchasePrice,
                  mrp: item.mrp,
                  status: isExp ? 'Expired' : 'Safe'
                }
              });
              stats.batchesCreated++;
            } else if (strategy === 'SKIP') {
              stats.skippedCount++;
              continue;
            } else {
              finalQty = strategy === 'ADD' ? existingBatch.quantity + item.quantity : item.quantity;
              await tx.batch.update({
                where: { id: existingBatch.id },
                data: {
                  quantity: finalQty,
                  expiryDate: expDate,
                  purchasePrice: item.purchasePrice,
                  mrp: item.mrp,
                  status: isExp ? 'Expired' : existingBatch.isQuarantined ? 'Quarantined' : 'Safe'
                }
              });
              stats.batchesUpdated++;
            }

            await tx.stockLedger.create({
              data: {
                tenantId: tenant.id,
                medicineId: med.id,
                movementType: 'MIGRATION_INWARD',
                medicineName: med.name,
                batchNumber: item.batchNumber.slice(0, 100),
                quantity: item.quantity,
                balanceAfter: finalQty,
                referenceType: 'MEDVISION_MIGRATION',
                referenceNumber: refBatchNo,
                performedBy: actorEmail || tenant.primaryEmail,
                notes: `Migrated (${strategy}) from MedVision file '${ds.fileName}'`
              }
            });
          }
        } else if (ds.detectedType === 'CUSTOMERS') {
          for (const c of ds.normalized) {
            const existing = await tx.customer.findFirst({
              where: {
                tenantId: tenant.id,
                OR: [{ phone: c.phone }, { name: { equals: c.name, mode: 'insensitive' } }]
              }
            });
            if (!existing) {
              await tx.customer.create({
                data: {
                  tenantId: tenant.id,
                  name: c.name.slice(0, 150),
                  phone: c.phone.slice(0, 20),
                  address: c.address,
                  gstin: c.gstin,
                  creditLimit: c.creditLimit,
                  outstandingBalance: c.outstandingBalance,
                  notes: `Migrated from MedVision file '${ds.fileName}'`
                }
              });
              stats.customersCreated++;
            } else if (strategy === 'SKIP') {
              stats.skippedCount++;
            } else {
              const nextBal = strategy === 'ADD' ? Number(existing.outstandingBalance) + c.outstandingBalance : c.outstandingBalance;
              await tx.customer.update({
                where: { id: existing.id },
                data: {
                  outstandingBalance: nextBal,
                  creditLimit: c.creditLimit,
                  ...(c.address ? { address: c.address } : {}),
                  ...(c.gstin ? { gstin: c.gstin } : {})
                }
              });
              stats.customersUpdated++;
            }
          }
        } else if (ds.detectedType === 'SUPPLIERS') {
          for (const s of ds.normalized) {
            const existing = await tx.supplier.findFirst({
              where: { tenantId: tenant.id, name: { equals: s.name, mode: 'insensitive' } }
            });
            if (!existing) {
              await tx.supplier.create({
                data: {
                  tenantId: tenant.id,
                  name: s.name.slice(0, 150),
                  phone: s.phone.slice(0, 20),
                  gstin: s.gstin,
                  drugLicenceNo: s.drugLicenceNo,
                  outstandingPayables: s.outstandingPayables
                }
              });
              stats.suppliersCreated++;
            } else if (strategy === 'SKIP') {
              stats.skippedCount++;
            } else {
              const nextPay = strategy === 'ADD' ? Number(existing.outstandingPayables) + s.outstandingPayables : s.outstandingPayables;
              await tx.supplier.update({
                where: { id: existing.id },
                data: {
                  outstandingPayables: nextPay,
                  ...(s.gstin ? { gstin: s.gstin } : {}),
                  ...(s.drugLicenceNo ? { drugLicenceNo: s.drugLicenceNo } : {})
                }
              });
              stats.suppliersUpdated++;
            }
          }
        } else if (ds.detectedType === 'SALES') {
          for (const inv of ds.normalized) {
            const existingInv = await tx.invoice.findFirst({
              where: { tenantId: tenant.id, invoiceNumber: inv.invoiceNumber.slice(0, 50) }
            });
            if (existingInv) {
              stats.skippedCount++;
              continue;
            }
            await tx.invoice.create({
              data: {
                tenantId: tenant.id,
                branchId: targetBranch?.id || null,
                invoiceNumber: inv.invoiceNumber.slice(0, 50),
                date: new Date(inv.date),
                customerName: inv.customerName.slice(0, 150),
                customerPhone: inv.customerPhone ? inv.customerPhone.slice(0, 20) : null,
                doctorName: inv.doctorName ? inv.doctorName.slice(0, 150) : null,
                subTotal: inv.subTotal,
                taxableAmount: inv.taxableAmount,
                cgst: inv.cgst,
                sgst: inv.sgst,
                grandTotal: inv.grandTotal,
                paymentMethod: inv.paymentMethod.slice(0, 40),
                paymentStatus: inv.paymentMethod === 'Credit' ? 'Credit' : 'Paid',
                cashierName: 'MedVision Archive Import',
                itemsJson: []
              }
            });
            stats.invoicesCreated++;
          }
        } else {
          for (const pur of ds.normalized) {
            const existingPur = await tx.purchase.findFirst({
              where: { tenantId: tenant.id, invoiceNumber: pur.invoiceNumber.slice(0, 50) }
            });
            if (existingPur) {
              stats.skippedCount++;
              continue;
            }
            let supplier = await tx.supplier.findFirst({
              where: { tenantId: tenant.id, name: { equals: pur.supplierName, mode: 'insensitive' } }
            });
            if (!supplier) {
              supplier = await tx.supplier.create({
                data: { tenantId: tenant.id, name: pur.supplierName.slice(0, 150), phone: '0000000000' }
              });
              stats.suppliersCreated++;
            }
            await tx.purchase.create({
              data: {
                tenantId: tenant.id,
                supplierId: supplier.id,
                grnNumber: pur.grnNumber,
                invoiceNumber: pur.invoiceNumber.slice(0, 50),
                invoiceDate: new Date(pur.invoiceDate),
                taxableAmount: pur.taxableAmount,
                gstAmount: pur.gstAmount,
                totalAmount: pur.totalAmount,
                paymentStatus: 'Paid',
                receivedBy: `MedVision Import (${ds.fileName})`,
                itemsJson: []
              }
            });
            stats.purchasesCreated++;
          }
        }

        datasetSummaries.push({
          fileName: ds.fileName,
          detectedType: ds.detectedType,
          importedCount: ds.normalized.length
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorEmail: actorEmail || tenant.primaryEmail,
          actorType: 'OWNER',
          action: 'MEDVISION_DATA_MIGRATED',
          module: 'MIGRATION',
          details: {
            refBatchNo,
            mergeStrategy: strategy,
            datasetSummaries,
            stats
          }
        }
      });
    }, { timeout: 90000 });

    return {
      success: true,
      refBatchNo,
      mergeStrategy: strategy,
      detectedTypes: Array.from(new Set(preparedDatasets.map((d) => d.detectedType))),
      datasetSummaries,
      stats
    };
  }

  async getMigrationHistory(tenantCodeOrId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new BadRequestException('INVALID_TENANT: Authenticated store tenant not found.');

    const logs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, action: 'MEDVISION_DATA_MIGRATED' },
      orderBy: { createdAt: 'desc' },
      take: 15
    });

    return logs.map((l) => ({
      id: l.id,
      createdAt: l.createdAt.toISOString(),
      actorEmail: l.actorEmail,
      details: l.details
    }));
  }

  private async resolveTenant(tenantCodeOrId: string) {
    if (!tenantCodeOrId) return null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    return isUuid
      ? this.prisma.tenant.findFirst({
          where: { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] },
          include: { branches: true }
        })
      : this.prisma.tenant.findUnique({
          where: { tenantCode: tenantCodeOrId },
          include: { branches: true }
        });
  }
}
