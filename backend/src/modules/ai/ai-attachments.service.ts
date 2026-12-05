// PHARMA SEVEN - Authorized Attachment Validation & Multi-Format Content Extraction
// Supports Screenshots/Images, PDF, Excel (.xlsx/.xls), and CSV with strict MIME/size verification.

import { BadRequestException, Injectable } from '@nestjs/common';
import * as zlib from 'zlib';

export interface IncomingAttachmentDto {
  name: string;
  mimeType: string;
  sizeBytes?: number;
  dataBase64: string; // Supports raw base64 or data:<mime>;base64,...
}

export interface ParsedAttachmentResult {
  id: string;
  name: string;
  mimeType: string;
  kind: 'IMAGE' | 'PDF' | 'EXCEL' | 'CSV' | 'TEXT';
  sizeBytes: number;
  extractedText: string;
  imageDataUrl?: string;
  warnings: string[];
}

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB strict cap per file
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain'
]);

function stripBase64Prefix(raw: string): { base64: string; detectedMime?: string } {
  const str = String(raw || '').trim();
  const m = str.match(/^data:([^;]+);base64,([\s\S]+)$/i);
  if (m) {
    return { detectedMime: m[1].toLowerCase(), base64: m[2].replace(/\s+/g, '') };
  }
  return { base64: str.replace(/\s+/g, '') };
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractZipEntriesFromBuffer(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;
  let totalDecompressedBytes = 0;
  const MAX_ENTRY_BYTES = 8 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 24 * 1024 * 1024;
  // Walk PK\x03\x04 local file headers safely with ZIP-bomb bounds checks
  while (offset + 30 < buf.length && entries.size < 150) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const flags = buf.readUInt16LE(offset + 6);
    const compression = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const uncompressedSize = buf.readUInt32LE(offset + 22);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const dataStart = offset + 30 + nameLen + extraLen;
    if (dataStart + compressedSize > buf.length) break;

    const fileName = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    if ((flags & 0x08) === 0 && compressedSize > 0 && uncompressedSize <= MAX_ENTRY_BYTES) {
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      try {
        const content =
          compression === 8
            ? zlib.inflateRawSync(slice, { maxOutputLength: MAX_ENTRY_BYTES })
            : compression === 0
              ? slice
              : null;
        if (content && totalDecompressedBytes + content.length <= MAX_TOTAL_BYTES) {
          totalDecompressedBytes += content.length;
          entries.set(fileName, content);
        }
      } catch {
        // Skip unreadable or oversized compressed zip entry
      }
    }
    offset = dataStart + compressedSize;
  }
  return entries;
}

function extractXlsxPreview(buf: Buffer): string {
  const entries = extractZipEntriesFromBuffer(buf);
  const sharedRaw = entries.get('xl/sharedStrings.xml')?.toString('utf8') || '';
  const sharedStrings: string[] = [];
  if (sharedRaw) {
    const siMatches = sharedRaw.match(/<si[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const texts = Array.from(si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((m) => decodeXmlEntities(m[1]));
      sharedStrings.push(texts.join(''));
    }
  }

  const sheetNames = Array.from(entries.keys())
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort();
  if (sheetNames.length === 0) {
    return 'Excel workbook uploaded, but worksheet XML could not be parsed cleanly (try saving as .xlsx or .csv).';
  }

  const lines: string[] = [];
  for (const sName of sheetNames.slice(0, 2)) {
    const xml = entries.get(sName)?.toString('utf8') || '';
    lines.push(`--- Sheet: ${sName.replace('xl/worksheets/', '')} ---`);
    const rows = xml.match(/<row[\s\S]*?<\/row>/g) || [];
    for (const row of rows.slice(0, 50)) {
      const cells: string[] = [];
      const cellMatches = row.match(/<c\b[\s\S]*?<\/c>/g) || [];
      for (const cell of cellMatches) {
        const typeM = cell.match(/\bt="([^"]+)"/);
        const valM = cell.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        const inlineM = cell.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
        if (inlineM) {
          cells.push(decodeXmlEntities(inlineM[1]));
        } else if (valM) {
          const rawVal = valM[1];
          if (typeM?.[1] === 's') {
            const idx = Number(rawVal);
            cells.push(sharedStrings[idx] ?? rawVal);
          } else {
            cells.push(decodeXmlEntities(rawVal));
          }
        }
      }
      if (cells.length > 0) lines.push(cells.join(' | '));
    }
  }

  return lines.join('\n').slice(0, 6500);
}

function extractPdfPreview(buf: Buffer): { text: string; warning?: string } {
  // Check standard PDF header
  if (!buf.subarray(0, 8).toString('latin1').startsWith('%PDF-')) {
    return { text: '', warning: 'Uploaded file does not have a valid %PDF header.' };
  }

  const raw = buf.toString('latin1');
  const extractedParts: string[] = [];

  // Extract decompressed FlateDecode streams safely where present
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  let streamCount = 0;
  while ((match = streamRe.exec(raw)) !== null && streamCount < 40) {
    streamCount++;
    const streamBytes = Buffer.from(match[1], 'latin1');
    let textChunk = match[1];
    try {
      const inflated = zlib.inflateSync(streamBytes);
      textChunk = inflated.toString('latin1');
    } catch {
      // Not compressed or non-zlib stream; inspect raw printable tokens
    }
    const literals = Array.from(textChunk.matchAll(/\(([^()\\]{2,200})\)\s*T[jJ]/g)).map((m) =>
      m[1].replace(/[^\x20-\x7E\n\r]/g, ' ').trim()
    );
    for (const l of literals) {
      if (l.length >= 2) extractedParts.push(l);
    }
  }

  // Fallback ASCII string scan from document body if TJ operators were compressed differently
  if (extractedParts.length < 5) {
    const asciiMatches = raw.match(/[A-Za-z0-9₹.,:/@()_-]{4,}(?:\s+[A-Za-z0-9₹.,:/@()_-]{2,}){1,12}/g) || [];
    for (const line of asciiMatches.slice(0, 80)) {
      if (!/endobj|xref|trailer|FlateDecode|FontDescriptor|MediaBox/i.test(line)) {
        extractedParts.push(line.trim());
      }
    }
  }

  const combined = Array.from(new Set(extractedParts)).join('\n').slice(0, 6000);
  if (!combined || combined.length < 25) {
    return {
      text: '',
      warning: 'PDF appears to be image/scan-based with limited selectable text. Take a screenshot (PNG/JPG) or describe key lines for deeper inspection.'
    };
  }
  return { text: combined };
}

@Injectable()
export class AiAttachmentsService {
  parseAndValidateAttachments(files: IncomingAttachmentDto[] = []): ParsedAttachmentResult[] {
    if (!Array.isArray(files)) {
      throw new BadRequestException('Attachments payload must be an array.');
    }
    if (files.length > 4) {
      throw new BadRequestException('Maximum 4 attachments allowed per message.');
    }

    return files.map((file, idx) => {
      const cleanName = String(file?.name || `attachment-${idx + 1}`).replace(/[^\w.\-\s()]/g, '_').slice(0, 120);
      const { base64, detectedMime } = stripBase64Prefix(file?.dataBase64 || '');
      const mimeType = (detectedMime || String(file?.mimeType || '')).toLowerCase().trim();

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        throw new BadRequestException(
          `Unsupported file type '${mimeType || cleanName}'. Allowed: PNG, JPG, WEBP screenshots, PDF, Excel (.xlsx/.xls), CSV, TXT.`
        );
      }

      if (!base64) {
        throw new BadRequestException(`Attachment '${cleanName}' has empty file content.`);
      }

      const buf = Buffer.from(base64, 'base64');
      if (buf.length === 0 || buf.length > MAX_FILE_BYTES) {
        throw new BadRequestException(`Attachment '${cleanName}' exceeds the 8 MB security size limit.`);
      }

      const warnings: string[] = [];
      let kind: ParsedAttachmentResult['kind'] = 'TEXT';
      let extractedText = '';
      let imageDataUrl: string | undefined;

      if (mimeType.startsWith('image/')) {
        kind = 'IMAGE';
        imageDataUrl = `data:${mimeType};base64,${buf.toString('base64')}`;
        extractedText = `[Image Screenshot Attached: ${cleanName} (${Math.round(buf.length / 1024)} KB, ${mimeType})]`;
      } else if (mimeType === 'application/pdf') {
        kind = 'PDF';
        const res = extractPdfPreview(buf);
        extractedText = res.text || `[PDF File: ${cleanName} (${Math.round(buf.length / 1024)} KB)]`;
        if (res.warning) warnings.push(res.warning);
      } else if (
        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        mimeType === 'application/vnd.ms-excel'
      ) {
        kind = 'EXCEL';
        if (cleanName.toLowerCase().endsWith('.xlsx')) {
          extractedText = extractXlsxPreview(buf);
        } else {
          const textTry = buf.toString('utf8').replace(/[^\x20-\x7E\r\n\t]/g, ' ').trim();
          extractedText = textTry.slice(0, 5000);
          if (extractedText.length < 20) {
            warnings.push('Legacy binary .xls file detected; save as .xlsx or .csv for full cell extraction.');
          }
        }
      } else if (mimeType.includes('csv')) {
        kind = 'CSV';
        const lines = buf.toString('utf8').split(/\r?\n/).slice(0, 80);
        extractedText = lines.join('\n').slice(0, 6500);
      } else {
        kind = 'TEXT';
        extractedText = buf.toString('utf8').slice(0, 6500);
      }

      return {
        id: `att-${Date.now()}-${idx}`,
        name: cleanName,
        mimeType,
        kind,
        sizeBytes: buf.length,
        extractedText,
        imageDataUrl,
        warnings
      };
    });
  }
}
