// PHARMA SEVEN - Verified RAG Knowledge Base & Semantic Chunk Retrieval Service
// Supports PostgreSQL & SQLite transparently, enforces tenant isolation & SuperAdmin visibility boundaries.

import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface KnowledgeSeedDoc {
  title: string;
  moduleTag: string;
  category: 'MODULE_GUIDE' | 'FAQ' | 'TROUBLESHOOTING' | 'RELEASE_NOTES';
  visibility: 'TENANT_SAFE' | 'SUPER_ADMIN_ONLY';
  content: string;
}

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  title: string;
  moduleTag: string;
  category: string;
  content: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'how', 'do', 'i', 'can', 'my',
  'not', 'why', 'what', 'when', 'where', 'this', 'that', 'it', 'be', 'are', 'was', 'were', 'we', 'you', 'your',
  'from', 'by', 'at', 'as', 'if', 'into', 'about', 'please', 'help', 'issue', 'problem', 'error'
]);

const VERIFIED_PHARMASEVEN_DOCS: KnowledgeSeedDoc[] = [
  {
    title: 'Retail Pharmacy Operations & Fast POS Billing',
    moduleTag: 'POS_BILLING',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `PHARMA SEVEN Retail Pharmacy POS Billing supports ultra-fast counter checkout with automatic FEFO batch selection, Schedule H/H1 warnings, MRP cap checks, Cash/UPI/Card/Credit (Udhaar)/Split payments, Hold Bills, and Sales Return Credit Notes.
In the Windows Desktop (.exe) application, 99% mouse-free billing shortcuts speed up checkout:
- F1: Open Shortcuts Cheat-Sheet & Customize/Reset Keys (Windows .exe only)
- F2: Jump to POS & Focus Barcode Input
- F3: Product Search (Arrow Up/Down + Enter)
- F4: Customer Search | Alt+W: Toggle Walk-In / Registered
- Ctrl+Q or Numpad *: Exact Quantity Multiplier on selected/last cart row
- Ctrl+D: Bill Discount % | Alt+C Cash | Alt+U UPI+QR | Alt+D Card | Alt+K Credit
- F7: Hold Bill | Alt+H: Resume Held Bill | F8: Sales Return | F9: Clear Cart
- Millisecond Checkout: F10 / Ctrl+Enter (Thermal Receipt), F11 (A4 GST Invoice), F12 (0ms Silent Save), Ctrl+Shift+C (1-Key Cash Print), Ctrl+Shift+U (1-Key UPI Print), Ctrl+Shift+P (Reprint Last).`
  },
  {
    title: 'Wholesale B2B, Hospital IPD/OPD & Generic Pharmacy Modules',
    moduleTag: 'MULTI_SECTOR',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `PHARMA SEVEN adapts automatically by store Business Type:
1. Retail Pharmacy: Counter POS, patient CRM, Schedule H/H1 logs, thermal receipts, loyalty & Udhaar ledger.
2. Wholesale Distributor / Super Stockist: Wholesale POS, B2B Retailer KYC Network, PTR/PTS schemes & slabs, multi-warehouse depots, salesman dispatch, B2B e-Invoice/GST, Wholesale Catalog.
3. Hospital Pharmacy: OPD/IPD billing, Ward & Crash Cart Stock, emergency ward requisitions, Formulary Management, Patient Master & NABH audit consumption.
4. Generic Pharmacy: Generic medicine salt mapping, high-margin generic substitution hints, fast counter POS.`
  },
  {
    title: '1D & 2D Barcode Scanner Setup & Troubleshooting (USB, Wireless, Bluetooth, Serial)',
    moduleTag: 'BARCODE_SCANNER',
    category: 'TROUBLESHOOTING',
    visibility: 'TENANT_SAFE',
    content: `PHARMA SEVEN supports 1D (EAN-13, Code128, UPC) and 2D (QR, GS1 Pharma DataMatrix) scanners across Wired USB, 2.4GHz Wireless Dongles, Bluetooth HID, and USB/Bluetooth Virtual Serial COM ports.
The header status badge shows Green ("Laser Gun Active / READY") only when an external hardware scanner is detected by the OS hardware probe, and Red ("Scanner Disconnected") when unplugged or turned off.
Troubleshooting checklist:
1. Re-plug USB cable or 2.4GHz receiver into a direct motherboard USB port; verify Bluetooth scanner shows Paired & Connected in Windows Settings.
2. Scan configuration barcodes from scanner manual: USB HID Keyboard Mode + Suffix Carriage Return (Enter/CR) enabled.
3. Inside POS, press F2 to focus Barcode input; fast bursts are auto-captured even if typed rapidly.
4. For Serial COM scanners in Windows .exe, verify the COM port appears in Device Manager -> Ports and use Auto-Pair Serial Scanner.`
  },
  {
    title: 'Barcode & 2D QR Label / Sticker Print Studio',
    moduleTag: 'BARCODE_PRINTING',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `Open Barcode Label Print Studio via Alt+M inside POS or from Medicine Master / Inventory rows.
Supported formats: Thermal Label Rolls (38x25mm, 50x25mm, 50x30mm, 60x40mm, 2-Up Dual Column) and A4 Sticker Sheets (24, 40, or 65 labels per page).
You can switch between 1D Code128 and 2D QR, toggle Store Name, MRP, Price, Batch, and Expiry, and customize copy counts per item. When printing, set Margins = None and Scale = 100% matching the label roll size.`
  },
  {
    title: 'Thermal Printer (58mm/80mm) & A4 Invoice Printer Troubleshooting',
    moduleTag: 'THERMAL_PRINTER',
    category: 'TROUBLESHOOTING',
    visibility: 'TENANT_SAFE',
    content: `Configure default receipt size (58mm thermal, 80mm thermal, or A4) in Settings -> Invoice & Printer Setup.
Common fixes:
- Blank output: Confirm thermal paper roll is loaded coated-side facing the thermal print head.
- Cut-off text or tiny scale: In Windows print dialog set Paper Size = 80mm/58mm, Margins = None, Scale = 100%, Headers & Footers = OFF.
- Verify default printer is Online and print spooler queue is not paused in Windows Printers & Scanners.`
  },
  {
    title: 'Inventory, Medical + General FMCG Categories, Purchase GRN & Batch Expiry FEFO',
    moduleTag: 'INVENTORY_PURCHASE',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `Medicine Master & Purchase Entry support full Medicines (Schedule H/H1/X, OTC) AND Cosmetics, Sanitary Pads, Balms (Zandu/Moov), Shampoos, Soaps, Cold Drinks, Baby Care, Surgical & General FMCG via 1-Click Quick Presets that auto-populate Category, HSN, GST %, and Unit.
Batches & Expiry enforces FEFO (First Expiry, First Out), flags Near-Expiry (<=90 days) and Expired batches, supports Quarantine segregation, and tracks Purchase GRN inward entries, Supplier ledgers, and Stock Ledger movements.`
  },
  {
    title: 'GST Compliance, GSTR-1, GSTR-3B & Accounts Ledger',
    moduleTag: 'GST_ACCOUNTS',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `Accounts & GST module provides Double-Entry Accounting (Chart of Accounts, Vouchers, Ledgers, Banking, Expenses) plus GST Management, GST Reconciliation, GSTR-1, GSTR-3B, HSN Summary, E-Invoice/E-Way readiness, and Schedule H/H1 regulatory registers under Pharmacy Compliance.
If GST mismatch occurs on an invoice: verify product HSN code and GST slab (0%, 5%, 12%, 18%) in Medicine Master, check Store GSTIN state code (27 = Maharashtra for CGST/SGST vs IGST inter-state), and review Accounts & GST -> GST Reconciliation.`
  },
  {
    title: 'CRM, Customers, Employees, RBAC Permissions & Multi-Branch Management',
    moduleTag: 'CRM_RBAC_BRANCHES',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `Customers module manages Patient profiles, chronic allergy notes, Purchase history, Loyalty points, and Credit (Udhaar) outstanding balances with payment receipts.
Admin Control Center manages Staff accounts, Branches, Business Workspaces, and Role-Based Access Control (RBAC) across Owner, Branch Manager, Pharmacist, Billing Staff, Accountant, and Inventory Manager roles. Permissions strictly isolate sensitive administrative, billing, and purchase capabilities.`
  },
  {
    title: 'Login, Licensing, Subscription Plans, Offline 24h POS & Cloud Sync',
    moduleTag: 'SYNC_LICENSE_AUTH',
    category: 'TROUBLESHOOTING',
    visibility: 'TENANT_SAFE',
    content: `Authentication supports store Email, Mobile, or Username with Forgot Password & OTP onboarding. Store Owner can inspect or activate License Keys and upgrade plans in Subscription & License Center.
Offline & Sync Architecture:
- Windows Desktop (.exe): Runs a strict Cloud-First engine with a 24-Hour Encrypted Emergency Offline POS fallback when internet drops. Queued offline bills appear in Sync Center -> Pending Sync Queue and synchronize upon reconnection.
- Cloud Recovery Lock: If pending offline bills have conflicts or haven't completed verification after reconnect, open Sync Center and run Synchronize & Verify Now.
- Web Browser & Mobile App: Require active Cloud internet connectivity by security policy; offline billing is exclusively on authorized Windows Desktop terminals.`
  },
  {
    title: 'Reports, Analytics & Data Backup Safety',
    moduleTag: 'REPORTS_BACKUP',
    category: 'MODULE_GUIDE',
    visibility: 'TENANT_SAFE',
    content: `Reports & Analytics provides 10+ suites covering Daily Sales, Profit & Margin, GST Tax Summary, Dead/Slow-Moving Stock, Batch Expiry, Supplier Payables, and Staff Performance with export support.
Desktop .exe terminals automatically perform atomic SQLite backups verified by SHA-256 checksums, plus manual on-demand backup & verification in Sync Center / Settings.`
  },
  {
    title: 'Super Admin Portal & Platform Governance Guide',
    moduleTag: 'SUPER_ADMIN',
    category: 'MODULE_GUIDE',
    visibility: 'SUPER_ADMIN_ONLY',
    content: `The Super Admin Portal governs multi-tenant stores across Retail, Wholesale, Hospital, Doctor, and Super Stockist sectors: Tenant provisioning, License issuance/extension, Subscription plan pricing, Device revocation, Offline payment verification, Support Ticket resolution, Master Medicine Catalog propagation, Desktop Software Release publishing, API Integrations, and AI Management (provider keys, token budgets, RAG knowledge approval, and audit logs).`
  }
];

export function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097F\s_-]/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    )
  ).slice(0, 60);
}

export function chunkTextContent(content: string, maxChars = 750, overlap = 120): string[] {
  const clean = String(content || '').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + maxChars);
    if (end < clean.length) {
      const nl = clean.lastIndexOf('\n', end);
      const sp = clean.lastIndexOf(' ', end);
      if (nl > start + maxChars * 0.5) end = nl;
      else if (sp > start + maxChars * 0.5) end = sp;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

@Injectable()
export class AiRagService implements OnModuleInit {
  private seededThisBoot = false;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async onModuleInit() {
    setTimeout(() => {
      this.ensureDefaultKnowledgeSeeded().catch(() => {});
    }, 1500);
  }

  async ensureDefaultKnowledgeSeeded(): Promise<void> {
    if (this.seededThisBoot) return;
    try {
      const count = await this.prisma.aIKnowledgeDocument.count({ where: { sourceType: 'SYSTEM' } });
      if (count > 0) {
        this.seededThisBoot = true;
        return;
      }

      for (const doc of VERIFIED_PHARMASEVEN_DOCS) {
        const created = await this.prisma.aIKnowledgeDocument.create({
          data: {
            title: doc.title,
            moduleTag: doc.moduleTag,
            category: doc.category,
            sourceType: 'SYSTEM',
            visibility: doc.visibility,
            content: doc.content,
            isApproved: true,
            isActive: true,
            createdBy: 'SYSTEM_SEED'
          }
        });
        await this.rebuildChunksForDocument(created.id, doc.title + '\n' + doc.moduleTag + '\n' + doc.content);
      }
      this.seededThisBoot = true;
    } catch {
      // Non-fatal if DB unavailable at startup
    }
  }

  async rebuildChunksForDocument(documentId: string, fullText: string): Promise<number> {
    const pieces = chunkTextContent(fullText);
    await this.prisma.aIKnowledgeChunk.deleteMany({ where: { documentId } });
    for (let i = 0; i < pieces.length; i++) {
      const kw = extractKeywords(pieces[i]);
      await this.prisma.aIKnowledgeChunk.create({
        data: {
          documentId,
          chunkIndex: i,
          content: pieces[i],
          keywords: kw.join(' '),
          embeddingJson: kw,
          tokenEstimate: Math.ceil(pieces[i].length / 4)
        }
      });
    }
    return pieces.length;
  }

  async retrieveRelevantChunks(
    query: string,
    opts: { tenantId?: string | null; isSuperAdmin?: boolean; topK?: number }
  ): Promise<RetrievedChunk[]> {
    await this.ensureDefaultKnowledgeSeeded().catch(() => {});
    const queryTerms = extractKeywords(query);
    const queryLower = String(query || '').toLowerCase();
    const topK = opts.topK || 5;

    try {
      const docs = await this.prisma.aIKnowledgeDocument.findMany({
        where: {
          isApproved: true,
          isActive: true,
          AND: [
            opts.tenantId ? { OR: [{ tenantId: null }, { tenantId: opts.tenantId }] } : { tenantId: null },
            opts.isSuperAdmin ? {} : { visibility: 'TENANT_SAFE' }
          ]
        },
        include: { chunks: true }
      });

      const scored: RetrievedChunk[] = [];
      for (const doc of docs) {
        const titleLower = doc.title.toLowerCase();
        const modLower = doc.moduleTag.toLowerCase();
        for (const ch of doc.chunks) {
          const textLower = ch.content.toLowerCase();
          const kwSet = new Set(String(ch.keywords || '').split(/\s+/).filter(Boolean));
          let score = 0;
          for (const term of queryTerms) {
            if (kwSet.has(term)) score += 3;
            if (textLower.includes(term)) score += 2;
            if (titleLower.includes(term)) score += 4;
            if (modLower.includes(term)) score += 3;
          }
          if (queryLower.length > 4 && textLower.includes(queryLower.slice(0, 24))) {
            score += 5;
          }
          if (score > 0) {
            scored.push({
              chunkId: ch.id,
              documentId: doc.id,
              title: doc.title,
              moduleTag: doc.moduleTag,
              category: doc.category,
              content: ch.content,
              score
            });
          }
        }
      }

      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, topK);
    } catch {
      return [];
    }
  }

  async listDocuments(opts?: { tenantId?: string; moduleTag?: string; includeUnapproved?: boolean }) {
    await this.ensureDefaultKnowledgeSeeded().catch(() => {});
    return this.prisma.aIKnowledgeDocument.findMany({
      where: {
        ...(opts?.tenantId ? { OR: [{ tenantId: null }, { tenantId: opts.tenantId }] } : {}),
        ...(opts?.moduleTag ? { moduleTag: opts.moduleTag } : {}),
        ...(opts?.includeUnapproved ? {} : { isApproved: true })
      },
      include: { _count: { select: { chunks: true } } },
      orderBy: [{ isApproved: 'asc' }, { updatedAt: 'desc' }]
    });
  }

  async createDocument(data: {
    tenantId?: string | null;
    title: string;
    moduleTag: string;
    category?: string;
    sourceType?: string;
    visibility?: string;
    content: string;
    isApproved?: boolean;
    createdBy?: string;
  }) {
    const doc = await this.prisma.aIKnowledgeDocument.create({
      data: {
        tenantId: data.tenantId || null,
        title: data.title.trim().slice(0, 195),
        moduleTag: data.moduleTag.trim().toUpperCase().slice(0, 75),
        category: data.category || 'MANUAL',
        sourceType: data.sourceType || 'MANUAL',
        visibility: data.visibility === 'SUPER_ADMIN_ONLY' ? 'SUPER_ADMIN_ONLY' : 'TENANT_SAFE',
        content: data.content.trim(),
        isApproved: data.isApproved !== false,
        isActive: true,
        createdBy: data.createdBy || 'Admin'
      }
    });
    const chunksCount = await this.rebuildChunksForDocument(doc.id, `${doc.title}\n${doc.moduleTag}\n${doc.content}`);
    return { ...doc, chunksCount };
  }

  async updateDocument(
    id: string,
    patch: Partial<{ title: string; moduleTag: string; category: string; visibility: string; content: string; isApproved: boolean; isActive: boolean }>
  ) {
    const updated = await this.prisma.aIKnowledgeDocument.update({
      where: { id },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim().slice(0, 195) } : {}),
        ...(patch.moduleTag !== undefined ? { moduleTag: patch.moduleTag.trim().toUpperCase().slice(0, 75) } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
        ...(patch.content !== undefined ? { content: patch.content.trim() } : {}),
        ...(patch.isApproved !== undefined ? { isApproved: patch.isApproved } : {}),
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {})
      }
    });
    if (patch.content !== undefined || patch.title !== undefined || patch.moduleTag !== undefined) {
      await this.rebuildChunksForDocument(updated.id, `${updated.title}\n${updated.moduleTag}\n${updated.content}`);
    }
    return updated;
  }

  async deleteDocument(id: string) {
    return this.prisma.aIKnowledgeDocument.delete({ where: { id } });
  }
}
