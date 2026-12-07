import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface VoucherLineInput {
  accountCode?: string;
  accountId?: string;
  debit: number;
  credit: number;
  partyName?: string;
  narration?: string;
}

export interface CreateVoucherInput {
  voucherType:
    | 'SALES'
    | 'B2B_SALES'
    | 'PURCHASE'
    | 'JOURNAL'
    | 'PAYMENT'
    | 'RECEIPT'
    | 'CONTRA'
    | 'DEBIT_NOTE'
    | 'CREDIT_NOTE'
    | 'EXPENSE'
    | 'REVERSAL';
  voucherDate?: Date | string;
  financialYear?: string;
  branchId?: string | null;
  costCentre?: string | null;
  narration: string;
  referenceType?: string;
  referenceId?: string;
  sourceKey?: string;
  tdsAmount?: number;
  tdsSection?: string;
  createdBy?: string;
  lines: VoucherLineInput[];
}

const DEFAULT_GROUPS = [
  { code: 'GRP-CA', name: 'Current Assets', nature: 'ASSET', parentGroup: 'Assets' },
  { code: 'GRP-CL', name: 'Current Liabilities', nature: 'LIABILITY', parentGroup: 'Liabilities' },
  { code: 'GRP-TAX', name: 'Duties & Taxes', nature: 'LIABILITY', parentGroup: 'Liabilities' },
  { code: 'GRP-EQ', name: 'Capital & Reserves', nature: 'EQUITY', parentGroup: 'Equity' },
  { code: 'GRP-INC', name: 'Direct Income', nature: 'INCOME', parentGroup: 'Income' },
  { code: 'GRP-OINC', name: 'Indirect Income', nature: 'INCOME', parentGroup: 'Income' },
  { code: 'GRP-DEXP', name: 'Direct Expenses & COGS', nature: 'EXPENSE', parentGroup: 'Expenses' },
  { code: 'GRP-IEXP', name: 'Indirect Operating Expenses', nature: 'EXPENSE', parentGroup: 'Expenses' }
];

const DEFAULT_ACCOUNTS = [
  { code: '1001', name: 'Cash-in-Hand (Store Till)', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'CASH' },
  { code: '1002', name: 'Primary Bank Account (Current A/c)', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'BANK' },
  { code: '1003', name: 'UPI & Card Merchant Clearing', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'BANK' },
  { code: '1101', name: 'Accounts Receivable (Sundry Debtors)', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'RECEIVABLE' },
  { code: '1201', name: 'Inventory / Stock-in-Trade', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'STOCK' },
  { code: '1301', name: 'Input CGST Receivable (ITC)', groupCode: 'GRP-TAX', nature: 'ASSET', subCategory: 'GST_INPUT' },
  { code: '1302', name: 'Input SGST Receivable (ITC)', groupCode: 'GRP-TAX', nature: 'ASSET', subCategory: 'GST_INPUT' },
  { code: '1303', name: 'Input IGST Receivable (ITC)', groupCode: 'GRP-TAX', nature: 'ASSET', subCategory: 'GST_INPUT' },
  { code: '1304', name: 'TDS / TCS Receivable', groupCode: 'GRP-CA', nature: 'ASSET', subCategory: 'TDS' },
  { code: '2001', name: 'Accounts Payable (Sundry Creditors)', groupCode: 'GRP-CL', nature: 'LIABILITY', subCategory: 'PAYABLE' },
  { code: '2101', name: 'Output CGST Payable', groupCode: 'GRP-TAX', nature: 'LIABILITY', subCategory: 'GST_OUTPUT' },
  { code: '2102', name: 'Output SGST Payable', groupCode: 'GRP-TAX', nature: 'LIABILITY', subCategory: 'GST_OUTPUT' },
  { code: '2103', name: 'Output IGST Payable', groupCode: 'GRP-TAX', nature: 'LIABILITY', subCategory: 'GST_OUTPUT' },
  { code: '2104', name: 'Output GST Cess Payable', groupCode: 'GRP-TAX', nature: 'LIABILITY', subCategory: 'GST_OUTPUT' },
  { code: '2105', name: 'TDS / TCS Payable', groupCode: 'GRP-TAX', nature: 'LIABILITY', subCategory: 'TDS' },
  { code: '3001', name: 'Owner Capital Account', groupCode: 'GRP-EQ', nature: 'EQUITY', subCategory: 'CAPITAL' },
  { code: '3002', name: 'Retained Earnings & Reserves', groupCode: 'GRP-EQ', nature: 'EQUITY', subCategory: 'CAPITAL' },
  { code: '4001', name: 'Sales Revenue (Retail & Counter)', groupCode: 'GRP-INC', nature: 'INCOME', subCategory: 'SALES' },
  { code: '4002', name: 'Wholesale & B2B Sales Revenue', groupCode: 'GRP-INC', nature: 'INCOME', subCategory: 'SALES' },
  { code: '4003', name: 'Other Operating Income', groupCode: 'GRP-OINC', nature: 'INCOME', subCategory: 'INCOME' },
  { code: '5001', name: 'Purchases (Medicines & Consumables)', groupCode: 'GRP-DEXP', nature: 'EXPENSE', subCategory: 'PURCHASE' },
  { code: '5101', name: 'Store Rent & Lease', groupCode: 'GRP-IEXP', nature: 'EXPENSE', subCategory: 'EXPENSE' },
  { code: '5102', name: 'Electricity & Cold-Chain Utilities', groupCode: 'GRP-IEXP', nature: 'EXPENSE', subCategory: 'EXPENSE' },
  { code: '5103', name: 'Staff Salaries & Pharmacist Fees', groupCode: 'GRP-IEXP', nature: 'EXPENSE', subCategory: 'EXPENSE' },
  { code: '5104', name: 'General Store Operating Expenses', groupCode: 'GRP-IEXP', nature: 'EXPENSE', subCategory: 'EXPENSE' },
  { code: '5105', name: 'Bank & EDC Merchant Charges', groupCode: 'GRP-IEXP', nature: 'EXPENSE', subCategory: 'EXPENSE' },
  { code: '5201', name: 'Sales Returns & Credit Notes', groupCode: 'GRP-INC', nature: 'EXPENSE', subCategory: 'SALES_RETURN' }
];

@Injectable()
export class AccountingPostingService {
  private initializedTenants = new Set<string>();
  private initPromises = new Map<string, Promise<void>>();
  private backfilledTenants = new Set<string>();
  private backfillPromises = new Map<string, Promise<number>>();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  getFinancialYearCode(dateInput: Date | string = new Date()): string {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    const valid = isNaN(d.getTime()) ? new Date() : d;
    const year = valid.getFullYear();
    const month = valid.getMonth(); // 0-indexed (3 = April)
    const startYear = month >= 3 ? year : year - 1;
    return `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
  }

  async resolveTenant(tenantCodeOrId: string) {
    if (!tenantCodeOrId) return null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    return isUuid
      ? this.prisma.tenant.findFirst({ where: { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] }, include: { branches: true } })
      : this.prisma.tenant.findUnique({ where: { tenantCode: tenantCodeOrId }, include: { branches: true } });
  }

  async ensureInitialized(tenantId: string): Promise<void> {
    if (this.initializedTenants.has(tenantId)) return;
    const inFlight = this.initPromises.get(tenantId);
    if (inFlight) return inFlight;

    const initPromise = this._runEnsureInitialized(tenantId).finally(() => {
      this.initPromises.delete(tenantId);
    });
    this.initPromises.set(tenantId, initPromise);
    return initPromise;
  }

  private async _runEnsureInitialized(tenantId: string): Promise<void> {
    if (this.initializedTenants.has(tenantId)) return;

    const existingGroupsCount = await this.prisma.accountGroup.count({ where: { tenantId } });
    if (existingGroupsCount === 0) {
      for (const grp of DEFAULT_GROUPS) {
        await this.prisma.accountGroup.upsert({
          where: { tenantId_code: { tenantId, code: grp.code } },
          update: {},
          create: { tenantId, ...grp, isSystem: true }
        });
      }
    }

    const groups = await this.prisma.accountGroup.findMany({ where: { tenantId } });
    const groupByCode = new Map(groups.map((g) => [g.code, g.id]));

    for (const acc of DEFAULT_ACCOUNTS) {
      const groupId = groupByCode.get(acc.groupCode) || groups[0]?.id;
      if (!groupId) continue;
      await this.prisma.ledgerAccount.upsert({
        where: { tenantId_code: { tenantId, code: acc.code } },
        update: {},
        create: {
          tenantId,
          groupId,
          code: acc.code,
          name: acc.name,
          nature: acc.nature,
          subCategory: acc.subCategory,
          openingBalance: 0,
          openingType: acc.nature === 'ASSET' || acc.nature === 'EXPENSE' ? 'DR' : 'CR',
          isSystem: true,
          isActive: true
        }
      });
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { pharmacyProfile: true, distributorProfile: true, branches: true }
    });

    // Seed primary Bank Account if none
    const bankCount = await this.prisma.bankAccount.count({ where: { tenantId } });
    if (bankCount === 0 && tenant) {
      const bankLedger = await this.prisma.ledgerAccount.findFirst({ where: { tenantId, code: '1002' } });
      await this.prisma.bankAccount.create({
        data: {
          tenantId,
          bankName: tenant.distributorProfile?.bankName || 'HDFC Bank Ltd',
          accountName: tenant.businessName,
          accountNumber: tenant.distributorProfile?.bankAccountNumber || '50200048192011',
          ifscCode: tenant.distributorProfile?.bankIfsc || 'HDFC0000412',
          branchName: tenant.distributorProfile?.bankBranch || tenant.branches[0]?.city || 'Main Branch',
          accountType: 'CURRENT',
          openingBalance: 0,
          upiId: tenant.pharmacyProfile?.upiId || null,
          ledgerAccountId: bankLedger?.id || null,
          isPrimary: true,
          isActive: true
        }
      });
    }

    // Seed Financial Years
    const currentFy = this.getFinancialYearCode(new Date());
    const startYear = Number(currentFy.slice(3, 7)) || new Date().getFullYear();
    const fyConfigs = [
      {
        fyCode: `FY ${startYear - 1}-${String(startYear).slice(-2)}`,
        startDate: new Date(`${startYear - 1}-04-01`),
        endDate: new Date(`${startYear}-03-31`),
        status: 'OPEN',
        isCurrent: false
      },
      {
        fyCode: currentFy,
        startDate: new Date(`${startYear}-04-01`),
        endDate: new Date(`${startYear + 1}-03-31`),
        status: 'OPEN',
        isCurrent: true
      }
    ];
    for (const fy of fyConfigs) {
      await this.prisma.financialYearConfig.upsert({
        where: { tenantId_fyCode: { tenantId, fyCode: fy.fyCode } },
        update: {},
        create: { tenantId, ...fy }
      });
    }

    // Seed Primary GSTIN Profile
    const gstCount = await this.prisma.gstProfileConfig.count({ where: { tenantId } });
    if (gstCount === 0 && tenant) {
      const gstin = (tenant.gstin || '27AABCA1234D1Z5').toUpperCase();
      await this.prisma.gstProfileConfig.upsert({
        where: { tenantId_gstin: { tenantId, gstin } },
        update: {},
        create: {
          tenantId,
          gstin,
          legalName: tenant.businessName,
          tradeName: tenant.tradeName || tenant.businessName,
          stateCode: gstin.slice(0, 2) || '27',
          stateName: tenant.branches[0]?.state || 'Maharashtra',
          registrationType: 'REGULAR',
          filingFrequency: 'MONTHLY',
          eInvoiceEnabled: tenant.businessType === 'WHOLESALE_DISTRIBUTOR' || tenant.businessType === 'SUPER_STOCKIST',
          eWayThreshold: 50000,
          isPrimary: true,
          isActive: true
        }
      });
    }

    // Seed default Cost Centres
    const ccCount = await this.prisma.costCentreBudget.count({ where: { tenantId } });
    if (ccCount === 0) {
      const defaults = [
        { code: 'CC-POS', name: 'Counter POS & Dispensary', recordType: 'COST_CENTRE', allocatedAmt: 0 },
        { code: 'CC-B2B', name: 'Wholesale & Distribution Route', recordType: 'COST_CENTRE', allocatedAmt: 0 },
        { code: 'CC-OPS', name: 'Store Utilities & Compliance', recordType: 'BUDGET', allocatedAmt: 50000 }
      ];
      for (const cc of defaults) {
        await this.prisma.costCentreBudget.upsert({
          where: { tenantId_code_financialYear: { tenantId, code: cc.code, financialYear: currentFy } },
          update: {},
          create: { tenantId, financialYear: currentFy, ...cc }
        });
      }
    }

    this.initializedTenants.add(tenantId);
  }

  async postVoucher(tenantId: string, input: CreateVoucherInput) {
    await this.ensureInitialized(tenantId);

    const vDate = input.voucherDate ? new Date(input.voucherDate) : new Date();
    const validDate = isNaN(vDate.getTime()) ? new Date() : vDate;
    const fy = input.financialYear || this.getFinancialYearCode(validDate);

    // Prevent duplicate auto-posting using unique sourceKey
    if (input.sourceKey) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: input.sourceKey }
      });
      if (existing) return existing;
    }

    // Check if Financial Year is CLOSED
    const fyRecord = await this.prisma.financialYearConfig.findFirst({
      where: { tenantId, fyCode: fy }
    });
    if (fyRecord && fyRecord.status === 'CLOSED') {
      throw new BadRequestException(`Financial Year ${fy} is CLOSED. Reopen or post to current financial year.`);
    }

    const cleanLines = input.lines
      .map((l) => ({
        ...l,
        debit: Math.max(0, Math.round((Number(l.debit) || 0) * 100) / 100),
        credit: Math.max(0, Math.round((Number(l.credit) || 0) * 100) / 100)
      }))
      .filter((l) => l.debit > 0 || l.credit > 0);

    if (cleanLines.length < 2) {
      return null;
    }

    let totalDebit = Math.round(cleanLines.reduce((s, l) => s + l.debit, 0) * 100) / 100;
    let totalCredit = Math.round(cleanLines.reduce((s, l) => s + l.credit, 0) * 100) / 100;
    const diff = Math.round((totalDebit - totalCredit) * 100) / 100;

    // Auto-absorb trivial <= 0.10 rounding delta on tax/invoice calculations; reject real imbalance
    if (Math.abs(diff) > 0.1) {
      throw new BadRequestException(
        `Double-entry imbalance: Debit (₹${totalDebit.toFixed(2)}) must equal Credit (₹${totalCredit.toFixed(2)}).`
      );
    } else if (diff !== 0) {
      const last = cleanLines[cleanLines.length - 1];
      if (diff > 0 && last.credit > 0) {
        last.credit = Math.round((last.credit + diff) * 100) / 100;
      } else if (diff < 0 && last.debit > 0) {
        last.debit = Math.round((last.debit + Math.abs(diff)) * 100) / 100;
      }
      totalDebit = Math.round(cleanLines.reduce((s, l) => s + l.debit, 0) * 100) / 100;
      totalCredit = Math.round(cleanLines.reduce((s, l) => s + l.credit, 0) * 100) / 100;
    }

    const accounts = await this.prisma.ledgerAccount.findMany({ where: { tenantId } });
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const byCode = new Map(accounts.map((a) => [a.code, a]));

    const resolvedLines = cleanLines.map((l) => {
      const acc = (l.accountId && byId.get(l.accountId)) || (l.accountCode && byCode.get(l.accountCode));
      if (!acc) {
        throw new NotFoundException(`Ledger account not found (${l.accountCode || l.accountId})`);
      }
      return { ...l, resolvedAccountId: acc.id };
    });

    const prefixMap: Record<string, string> = {
      SALES: 'SV',
      B2B_SALES: 'B2B',
      PURCHASE: 'PV',
      JOURNAL: 'JV',
      PAYMENT: 'PAY',
      RECEIPT: 'REC',
      CONTRA: 'CNT',
      DEBIT_NOTE: 'DN',
      CREDIT_NOTE: 'CN',
      EXPENSE: 'EXP',
      REVERSAL: 'REV'
    };
    const prefix = prefixMap[input.voucherType] || 'VCH';
    const voucherNumber = `${prefix}/${fy.slice(3, 8)}/${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const voucher = await tx.accountingVoucher.create({
          data: {
            tenantId,
            voucherNumber,
            voucherType: input.voucherType,
            voucherDate: validDate,
            financialYear: fy,
            branchId: input.branchId || null,
            costCentre: input.costCentre || null,
            narration: input.narration,
            referenceType: input.referenceType || 'MANUAL',
            referenceId: input.referenceId || null,
            sourceKey: input.sourceKey || null,
            totalDebit,
            totalCredit,
            status: 'POSTED',
            tdsAmount: Number(input.tdsAmount) || 0,
            tdsSection: input.tdsSection || null,
            createdBy: input.createdBy || 'System Auto-Post',
            approvedBy: input.createdBy || 'System Auto-Post',
            entries: {
              create: resolvedLines.map((l) => ({
                tenantId,
                accountId: l.resolvedAccountId,
                entryDate: validDate,
                financialYear: fy,
                branchId: input.branchId || null,
                debitAmount: l.debit,
                creditAmount: l.credit,
                partyName: l.partyName || null,
                narration: l.narration || input.narration
              }))
            }
          },
          include: { entries: true }
        });

        return voucher;
      });
    } catch (err: any) {
      if (err?.code === 'P2002' && input.sourceKey) {
        return this.prisma.accountingVoucher.findFirst({
          where: { tenantId, sourceKey: input.sourceKey },
          include: { entries: true }
        });
      }
      throw err;
    }
  }

  private resolveSettlementCode(paymentMethod?: string): string {
    const mode = (paymentMethod || 'Cash').toLowerCase();
    if (mode.includes('credit') || mode.includes('pending') || mode.includes('due')) return '1101';
    if (mode.includes('upi') || mode.includes('card')) return '1003';
    if (mode.includes('bank') || mode.includes('neft') || mode.includes('rtgs') || mode.includes('cheque')) return '1002';
    return '1001';
  }

  private resolveExpenseAccountCode(category?: string): string {
    const cat = (category || '').toLowerCase();
    if (cat.includes('rent') || cat.includes('lease')) return '5101';
    if (cat.includes('electric') || cat.includes('power') || cat.includes('cold') || cat.includes('fuel')) return '5102';
    if (cat.includes('salary') || cat.includes('wage') || cat.includes('staff') || cat.includes('pharmacist')) return '5103';
    if (cat.includes('bank')) return '5105';
    return '5104';
  }

  async postSalesInvoice(tenantId: string, invoice: any, partyName?: string, isB2B = false) {
    const grandTotal = Number(invoice.grandTotal) || 0;
    if (grandTotal <= 0) return null;

    const cgst = Number(invoice.cgst) || 0;
    const sgst = Number(invoice.sgst) || 0;
    const igst = Number(invoice.igst) || 0;
    const salesCredit = Math.max(0, Math.round((grandTotal - cgst - sgst - igst) * 100) / 100);
    const debitAccount = invoice.paymentStatus === 'Credit' || invoice.paymentMethod === 'Credit'
      ? '1101'
      : this.resolveSettlementCode(invoice.paymentMethod);

    const lines: VoucherLineInput[] = [
      {
        accountCode: debitAccount,
        debit: grandTotal,
        credit: 0,
        partyName: partyName || 'Walk-in Customer',
        narration: `Bill #${invoice.invoiceNumber} (${invoice.paymentMethod || 'Cash'})`
      },
      {
        accountCode: isB2B ? '4002' : '4001',
        debit: 0,
        credit: salesCredit,
        partyName: partyName || 'Walk-in Customer'
      }
    ];
    if (cgst > 0) lines.push({ accountCode: '2101', debit: 0, credit: cgst, partyName });
    if (sgst > 0) lines.push({ accountCode: '2102', debit: 0, credit: sgst, partyName });
    if (igst > 0) lines.push({ accountCode: '2103', debit: 0, credit: igst, partyName });

    return this.postVoucher(tenantId, {
      voucherType: isB2B ? 'B2B_SALES' : 'SALES',
      voucherDate: invoice.date || invoice.orderDate || new Date(),
      branchId: invoice.branchId || null,
      costCentre: isB2B ? 'CC-B2B' : 'CC-POS',
      narration: `${isB2B ? 'B2B Wholesale' : 'Retail'} Sales Invoice #${invoice.invoiceNumber}`,
      referenceType: isB2B ? 'B2B_ORDER' : 'INVOICE',
      referenceId: invoice.id,
      sourceKey: `${isB2B ? 'B2B_ORDER' : 'INVOICE'}:${invoice.id}`,
      createdBy: invoice.cashierName || 'POS Billing',
      lines
    });
  }

  async postSalesReturn(tenantId: string, salesReturn: any, originalInvoice?: any) {
    const refund = Number(salesReturn.refundAmount) || 0;
    if (refund <= 0) return null;

    // Proportionally reverse GST if original invoice exists
    const origGrand = Number(originalInvoice?.grandTotal) || refund;
    const ratio = origGrand > 0 ? Math.min(1, refund / origGrand) : 1;
    const revCgst = Math.round(((Number(originalInvoice?.cgst) || 0) * ratio) * 100) / 100;
    const revSgst = Math.round(((Number(originalInvoice?.sgst) || 0) * ratio) * 100) / 100;
    const revIgst = Math.round(((Number(originalInvoice?.igst) || 0) * ratio) * 100) / 100;
    const taxableRev = Math.max(0, Math.round((refund - revCgst - revSgst - revIgst) * 100) / 100);
    const creditAccount = salesReturn.refundMode === 'Account Adjustment' || salesReturn.refundMode === 'Credit Note'
      ? '1101'
      : this.resolveSettlementCode(salesReturn.refundMode);

    const lines: VoucherLineInput[] = [
      { accountCode: '5201', debit: taxableRev, credit: 0, partyName: salesReturn.customerName }
    ];
    if (revCgst > 0) lines.push({ accountCode: '2101', debit: revCgst, credit: 0, partyName: salesReturn.customerName });
    if (revSgst > 0) lines.push({ accountCode: '2102', debit: revSgst, credit: 0, partyName: salesReturn.customerName });
    if (revIgst > 0) lines.push({ accountCode: '2103', debit: revIgst, credit: 0, partyName: salesReturn.customerName });
    lines.push({ accountCode: creditAccount, debit: 0, credit: refund, partyName: salesReturn.customerName });

    return this.postVoucher(tenantId, {
      voucherType: 'CREDIT_NOTE',
      voucherDate: salesReturn.returnDate || new Date(),
      branchId: salesReturn.branchId || null,
      costCentre: 'CC-POS',
      narration: `Sales Return / Credit Note #${salesReturn.returnNumber} (Ref: ${salesReturn.invoiceNumber})`,
      referenceType: 'SALES_RETURN',
      referenceId: salesReturn.id,
      sourceKey: `SALES_RETURN:${salesReturn.id}`,
      createdBy: salesReturn.processedBy || 'Pharmacist',
      lines
    });
  }

  async postPurchase(tenantId: string, purchase: any, supplierName?: string) {
    const total = Number(purchase.totalAmount) || 0;
    if (total <= 0) return null;

    const gstAmt = Number(purchase.gstAmount) || 0;
    const taxable = Number(purchase.taxableAmount) > 0
      ? Math.round(Number(purchase.taxableAmount) * 100) / 100
      : Math.max(0, Math.round((total - gstAmt) * 100) / 100);
    const isInterState = Boolean(purchase.isInterState || Number(purchase.igstAmount || purchase.igst) > 0);
    const igstIn = isInterState ? Math.round((Number(purchase.igstAmount || purchase.igst) || gstAmt) * 100) / 100 : 0;
    const cgstIn = isInterState ? 0 : Math.round((gstAmt / 2) * 100) / 100;
    const sgstIn = isInterState ? 0 : Math.round((gstAmt - cgstIn) * 100) / 100;
    const creditAccount = purchase.paymentStatus === 'Paid' ? '1002' : '2001';

    const lines: VoucherLineInput[] = [
      { accountCode: '5001', debit: taxable, credit: 0, partyName: supplierName || 'Supplier' }
    ];
    if (cgstIn > 0) lines.push({ accountCode: '1301', debit: cgstIn, credit: 0, partyName: supplierName });
    if (sgstIn > 0) lines.push({ accountCode: '1302', debit: sgstIn, credit: 0, partyName: supplierName });
    if (igstIn > 0) lines.push({ accountCode: '1303', debit: igstIn, credit: 0, partyName: supplierName });
    lines.push({ accountCode: creditAccount, debit: 0, credit: total, partyName: supplierName || 'Supplier' });

    return this.postVoucher(tenantId, {
      voucherType: 'PURCHASE',
      voucherDate: purchase.invoiceDate || purchase.createdAt || new Date(),
      branchId: purchase.branchId || null,
      narration: `Purchase GRN #${purchase.grnNumber} / Inv #${purchase.invoiceNumber} (${supplierName || 'Supplier'})`,
      referenceType: 'PURCHASE',
      referenceId: purchase.id,
      sourceKey: `PURCHASE:${purchase.id}`,
      createdBy: purchase.receivedBy || 'Inventory Staff',
      lines
    });
  }

  async postCustomerReceipt(tenantId: string, payment: any, customerName?: string) {
    const amt = Number(payment.amount) || 0;
    if (amt <= 0) return null;

    const debitAcc = this.resolveSettlementCode(payment.paymentMethod);
    return this.postVoucher(tenantId, {
      voucherType: 'RECEIPT',
      voucherDate: payment.paymentDate || new Date(),
      narration: `Customer Payment Receipt #${payment.paymentNumber} from ${customerName || 'Customer'}`,
      referenceType: 'CUSTOMER_PAYMENT',
      referenceId: payment.id,
      sourceKey: `CUSTOMER_PAYMENT:${payment.id}`,
      createdBy: payment.receivedBy || 'Store Cashier',
      lines: [
        { accountCode: debitAcc, debit: amt, credit: 0, partyName: customerName },
        { accountCode: '1101', debit: 0, credit: amt, partyName: customerName }
      ]
    });
  }

  async postSupplierPayment(tenantId: string, paymentObj: {
    id: string;
    supplierName: string;
    amount: number;
    paymentMode?: string;
    date?: string | Date;
    tdsAmount?: number;
    tdsSection?: string;
  }) {
    const grossAmt = Number(paymentObj.amount) || 0;
    if (grossAmt <= 0) return null;

    const tds = Math.max(0, Number(paymentObj.tdsAmount) || 0);
    const netPaid = Math.max(0, Math.round((grossAmt - tds) * 100) / 100);
    const creditAcc = this.resolveSettlementCode(paymentObj.paymentMode || 'Bank');

    const lines: VoucherLineInput[] = [
      { accountCode: '2001', debit: grossAmt, credit: 0, partyName: paymentObj.supplierName },
      { accountCode: creditAcc, debit: 0, credit: netPaid, partyName: paymentObj.supplierName }
    ];
    if (tds > 0) {
      lines.push({ accountCode: '2105', debit: 0, credit: tds, partyName: paymentObj.supplierName });
    }

    return this.postVoucher(tenantId, {
      voucherType: 'PAYMENT',
      voucherDate: paymentObj.date || new Date(),
      narration: `Supplier Settlement #${paymentObj.id} to ${paymentObj.supplierName}`,
      referenceType: 'SUPPLIER_PAYMENT',
      referenceId: paymentObj.id,
      sourceKey: `SUPPLIER_PAYMENT:${paymentObj.id}`,
      tdsAmount: tds,
      tdsSection: paymentObj.tdsSection,
      createdBy: 'Accounts Desk',
      lines
    });
  }

  async postExpense(tenantId: string, expense: any) {
    const amt = Number(expense.amount) || 0;
    if (amt <= 0) return null;

    const debitAcc = this.resolveExpenseAccountCode(expense.category);
    const creditAcc = this.resolveSettlementCode(expense.paymentMode || 'Cash');

    return this.postVoucher(tenantId, {
      voucherType: 'EXPENSE',
      voucherDate: expense.date || new Date(),
      branchId: expense.branchId || null,
      costCentre: 'CC-OPS',
      narration: `Expense #${expense.expenseCode}: ${expense.category}${expense.remarks ? ` - ${expense.remarks}` : ''}`,
      referenceType: 'EXPENSE',
      referenceId: expense.id,
      sourceKey: `EXPENSE:${expense.id}`,
      createdBy: 'Store Admin',
      lines: [
        { accountCode: debitAcc, debit: amt, credit: 0, partyName: expense.category },
        { accountCode: creditAcc, debit: 0, credit: amt, partyName: expense.paymentMode || 'Cash' }
      ]
    });
  }

  async syncHistoricalTransactions(tenantId: string, force = false): Promise<number> {
    if (!force && this.backfilledTenants.has(tenantId)) return 0;
    const inFlight = this.backfillPromises.get(tenantId);
    if (inFlight) return inFlight;

    const runPromise = this._runSyncHistoricalTransactions(tenantId).finally(() => {
      this.backfillPromises.delete(tenantId);
    });
    this.backfillPromises.set(tenantId, runPromise);
    return runPromise;
  }

  private async _runSyncHistoricalTransactions(tenantId: string): Promise<number> {
    await this.ensureInitialized(tenantId);

    let postedCount = 0;
    const [invoices, returns, purchases, custPayments, expenses, b2bOrders, supLogs] = await Promise.all([
      this.prisma.invoice.findMany({ where: { tenantId }, include: { customer: true } }),
      this.prisma.salesReturn.findMany({ where: { tenantId } }),
      this.prisma.purchase.findMany({ where: { tenantId }, include: { supplier: true } }),
      this.prisma.customerPayment.findMany({ where: { tenantId }, include: { customer: true } }),
      this.prisma.expense.findMany({ where: { tenantId } }),
      this.prisma.b2BOrder.findMany({ where: { distributorTenantId: tenantId }, include: { retailer: true } }),
      this.prisma.auditLog.findMany({ where: { tenantId, action: 'SUPPLIER_PAYMENT_RECORDED' }, take: 100 })
    ]);

    const invMap = new Map(invoices.map((i) => [i.id, i]));

    for (const inv of invoices) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: { in: [`INVOICE:${inv.id}`, `B2B_ORDER:${inv.id}`] } }
      });
      if (!existing) {
        await this.postSalesInvoice(tenantId, inv, inv.customer?.name || 'Walk-in Customer', false);
        postedCount++;
      }
    }

    for (const ret of returns) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `SALES_RETURN:${ret.id}` }
      });
      if (!existing) {
        await this.postSalesReturn(tenantId, ret, ret.invoiceId ? invMap.get(ret.invoiceId) : undefined);
        postedCount++;
      }
    }

    for (const pur of purchases) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `PURCHASE:${pur.id}` }
      });
      if (!existing) {
        await this.postPurchase(tenantId, pur, pur.supplier?.name || 'Supplier');
        postedCount++;
      }
    }

    for (const cp of custPayments) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `CUSTOMER_PAYMENT:${cp.id}` }
      });
      if (!existing) {
        await this.postCustomerReceipt(tenantId, cp, cp.customer?.name || 'Customer');
        postedCount++;
      }
    }

    for (const exp of expenses) {
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `EXPENSE:${exp.id}` }
      });
      if (!existing) {
        await this.postExpense(tenantId, exp);
        postedCount++;
      }
    }

    for (const ord of b2bOrders) {
      if (ord.status === 'CANCELLED') continue;
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `B2B_ORDER:${ord.id}` }
      });
      if (!existing) {
        await this.postSalesInvoice(
          tenantId,
          {
            id: ord.id,
            invoiceNumber: ord.invoiceNumber || ord.orderNumber,
            date: ord.orderDate,
            grandTotal: ord.totalAmount,
            cgst: Number(ord.taxAmount) / 2,
            sgst: Number(ord.taxAmount) / 2,
            igst: 0,
            paymentMethod: (ord as any).paymentStatus === 'Paid' ? 'Bank' : 'Credit',
            paymentStatus: (ord as any).paymentStatus === 'Paid' ? 'Paid' : 'Credit',
            cashierName: 'Wholesale Billing'
          },
          ord.retailer?.businessName || 'Retail Chemist',
          true
        );
        postedCount++;
      }
    }

    for (const log of supLogs) {
      const details = (log.details as any) || {};
      const key = details.voucherNumber || details.id || log.id;
      const existing = await this.prisma.accountingVoucher.findFirst({
        where: { tenantId, sourceKey: `SUPPLIER_PAYMENT:${key}` }
      });
      if (!existing && Number(details.amount) > 0) {
        await this.postSupplierPayment(tenantId, {
          id: key,
          supplierName: details.supplierName || 'Supplier',
          amount: Number(details.amount),
          paymentMode: details.paymentMode || 'Bank',
          date: details.date || log.createdAt
        });
        postedCount++;
      }
    }

    this.backfilledTenants.add(tenantId);
    return postedCount;
  }
}
