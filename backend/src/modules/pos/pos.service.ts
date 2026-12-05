import { Injectable, BadRequestException, NotFoundException, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingPostingService } from '../accounts/accounting-posting.service';

@Injectable()
export class PosService {
  private heldBills = new Map<string, any[]>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AccountingPostingService) private readonly accountingPosting?: AccountingPostingService
  ) {}

  async searchMedicines(tenantCode: string, query: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    const q = query ? query.trim().toLowerCase() : '';
    const medicines = await this.prisma.medicine.findMany({
      where: {
        tenantId: tenant.id,
        status: 'Active',
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { genericName: { contains: q, mode: 'insensitive' } },
                { barcode: { contains: q, mode: 'insensitive' } },
                { rackNumber: { contains: q, mode: 'insensitive' } }
              ]
            }
          : {})
      },
      include: {
        batches: {
          where: { isQuarantined: false, quantity: { gt: 0 } },
          orderBy: { expiryDate: 'asc' }
        }
      },
      orderBy: { name: 'asc' },
      take: 50
    });

    return medicines.map(m => {
      const mappedBatches = m.batches.map(b => ({
        id: b.id,
        batchNumber: b.batchNumber,
        expiryDate: b.expiryDate.toISOString().slice(0, 10),
        quantity: b.quantity,
        mrp: Number(b.mrp),
        sellingPrice: Number(m.sellingPrice),
        rate: Number(m.sellingPrice),
        status: b.status
      }));
      const currentStock = mappedBatches.reduce((sum, b) => sum + b.quantity, 0);
      return {
        id: m.id,
        name: m.name,
        genericName: m.genericName,
        brand: m.brand,
        category: m.category,
        hsnCode: m.hsnCode,
        gstRate: Number(m.gstRate),
        mrp: Number(m.mrp),
        sellingPrice: Number(m.sellingPrice),
        barcode: m.barcode,
        rackNumber: m.rackNumber,
        prescriptionCategory: m.prescriptionCategory,
        unit: m.unit,
        currentStock,
        batches: mappedBatches,
        availableBatches: mappedBatches
      };
    });
  }

  async checkout(tenantCode: string, billData: any, reqBranchId?: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const {
      customerName,
      customerPhone,
      doctorName,
      doctorRegNo,
      items = [],
      subTotal,
      discountTotal,
      taxableAmount,
      cgst,
      sgst,
      igst = 0,
      roundOff = 0,
      grandTotal,
      paymentMethod = 'UPI',
      cashierName = 'Cashier Desk',
      branchId: inputBranchId
    } = billData;

    if (!items || items.length === 0) {
      throw new BadRequestException('Checkout must contain at least one item');
    }

    const numericAmounts = [subTotal, discountTotal, taxableAmount, cgst, sgst, igst, grandTotal];
    if (numericAmounts.some((v) => v !== undefined && (!Number.isFinite(Number(v)) || Number(v) < 0))) {
      throw new BadRequestException('INVALID_BILL_AMOUNTS: Subtotal, tax, discount, and grand total must be valid non-negative numbers.');
    }

    // Recompute server-side sanity check when item prices are supplied
    const serverSubTotalCheck = items.reduce((s: number, it: any) => {
      const q = Number(it.quantity) || 0;
      const p = Number(it.rate ?? it.sellingPrice ?? it.mrp ?? 0);
      if (q <= 0) throw new BadRequestException('INVALID_ITEM_QTY: Item quantity must be positive.');
      if (p < 0) throw new BadRequestException('INVALID_ITEM_PRICE: Item price cannot be negative.');
      return s + q * p;
    }, 0);
    if (Number(grandTotal) === 0 && serverSubTotalCheck > 0 && Number(discountTotal || 0) < serverSubTotalCheck) {
      throw new BadRequestException('INVALID_GRAND_TOTAL: Invoice grand total cannot be zero for chargeable cart.');
    }

    // Indian Drugs and Cosmetics Act validation: Schedule H / H1 drugs mandate Doctor Name & Reg No
    const hasScheduleDrug = items.some(
      (it: any) =>
        it.prescriptionCategory === 'Schedule H' ||
        it.prescriptionCategory === 'Schedule H1' ||
        it.schedule === 'H' ||
        it.schedule === 'H1' ||
        it.isScheduleH ||
        it.isScheduleH1
    );

    if (hasScheduleDrug) {
      if (!doctorName || !doctorName.trim() || !doctorRegNo || !doctorRegNo.trim()) {
        throw new BadRequestException(
          'SCHEDULE_DRUG_REQUIRES_DOCTOR: Cart contains Schedule H / H1 drugs. Registered Medical Practitioner Name and Registration Number are mandatory under Indian Drugs and Cosmetics Act.'
        );
      }
    }

    const targetBranchId = inputBranchId || reqBranchId;
    const branch =
      (targetBranchId ? tenant.branches.find(b => b.id === targetBranchId || b.branchCode === targetBranchId) : null) ||
      tenant.branches[0];

    const currentYearShort = new Date().getFullYear().toString().slice(-2);
    const invoicePrefix = tenantCode.toUpperCase().includes('RETAIL') ? `PS/DF/${currentYearShort}/` : `PS/${tenantCode.slice(-4)}/${currentYearShort}/`;

    // Concurrency-safe atomic transaction with unique invoiceNumber retry under multi-counter load
    let result: any = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const invoiceCount = await this.prisma.invoice.count({ where: { tenantId: tenant.id } });
      const seqNum = invoiceCount + 1001 + attempt;
      const invoiceNumber =
        attempt === 0 && billData.invoiceNumber
          ? billData.invoiceNumber
          : `${invoicePrefix}${String(seqNum).padStart(4, '0')}`;

      try {
        result = await this.prisma.$transaction(async (tx) => {
          // 1. Process batch deductions
          for (const item of items) {
            if (item.batchNumber) {
              // Find non-quarantined batch in branch first, scoped by medicineId if supplied
              const medFilter = item.medicineId ? { medicineId: item.medicineId } : {};
              let batch = branch
                ? await tx.batch.findFirst({
                    where: {
                      tenantId: tenant.id,
                      branchId: branch.id,
                      batchNumber: item.batchNumber,
                      ...medFilter
                    }
                  })
                : null;

              if (!batch) {
                batch = await tx.batch.findFirst({
                  where: {
                    tenantId: tenant.id,
                    batchNumber: item.batchNumber,
                    ...medFilter
                  }
                });
              }

              if (batch) {
                if (batch.isQuarantined) {
                  throw new BadRequestException(
                    `QUARANTINED_BATCH_PROHIBITED: Batch '${item.batchNumber}' is under Quarantine and cannot be sold.`
                  );
                }
                // Check expired batch lock
                if (batch.expiryDate) {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const exp = new Date(batch.expiryDate);
                  exp.setHours(0, 0, 0, 0);
                  if (exp < today) {
                    throw new BadRequestException(
                      `EXPIRED_BATCH_SALE_PROHIBITED: Cannot dispense expired batch '${item.batchNumber}'. Expiry date: ${exp.toLocaleDateString()}. Move to Quarantine.`
                    );
                  }
                }

                const deductQty = (Number(item.quantity) || 1) + (Number(item.freeQuantity) || 0);
                // Atomic conditional stock decrement eliminates race condition double-sell
                const decRes = await tx.batch.updateMany({
                  where: { id: batch.id, quantity: { gte: deductQty } },
                  data: { quantity: { decrement: deductQty } }
                });
                if (decRes.count === 0) {
                  throw new BadRequestException(
                    `INSUFFICIENT_STOCK: Batch '${item.batchNumber}' has only ${batch.quantity} units in stock. Requested: ${deductQty}.`
                  );
                }

                const newQty = batch.quantity - deductQty;

                // Log in StockLedger
                await tx.stockLedger.create({
                  data: {
                    tenantId: tenant.id,
                    medicineId: batch.medicineId,
                    movementType: 'SALE',
                    medicineName: item.name || 'Medicine',
                    batchNumber: item.batchNumber,
                    quantity: -deductQty,
                    balanceAfter: newQty,
                    referenceType: 'RETAIL_POS',
                    referenceNumber: invoiceNumber,
                    performedBy: cashierName || 'Retail Pharmacist',
                    notes: `Retail Dispense - Invoice #${invoiceNumber}`
                  }
                });
              }
            }
          }

          // 2. Customer lookup or create
          let customerId: string | null = null;
          if (customerPhone) {
            let cust = await tx.customer.findFirst({
              where: { tenantId: tenant.id, phone: customerPhone }
            });
            if (!cust && customerName) {
              cust = await tx.customer.create({
                data: {
                  tenantId: tenant.id,
                  name: customerName,
                  phone: customerPhone
                }
              });
            }
            customerId = cust ? cust.id : null;

            // If credit billing, enforce credit limit & update customer's outstanding balance
            if (paymentMethod === 'Credit' && customerId) {
              const custRecord = await tx.customer.findUnique({ where: { id: customerId } });
              const curBal = Number(custRecord?.outstandingBalance) || 0;
              const limit = Number(custRecord?.creditLimit) || 50000;
              if (custRecord && curBal + (Number(grandTotal) || 0) > limit) {
                throw new BadRequestException(
                  `CUSTOMER_CREDIT_LIMIT_EXCEEDED: Outstanding ₹${curBal.toFixed(2)} + bill ₹${Number(grandTotal).toFixed(2)} exceeds limit ₹${limit.toFixed(2)}.`
                );
              }
              await tx.customer.update({
                where: { id: customerId },
                data: {
                  outstandingBalance: {
                    increment: Number(grandTotal) || 0
                  }
                }
              });
            }
          }

          // 3. Create Invoice
          const invoice = await tx.invoice.create({
            data: {
              tenantId: tenant.id,
              branchId: branch?.id,
              customerId,
              invoiceNumber,
              date: new Date(),
              doctorName,
              doctorRegNo,
              subTotal: Number(subTotal) || 0,
              discountTotal: Number(discountTotal) || 0,
              taxableAmount: Number(taxableAmount) || 0,
              cgst: Number(cgst) || 0,
              sgst: Number(sgst) || 0,
              igst: Number(igst) || 0,
              roundOff: Number(roundOff) || 0,
              grandTotal: Number(grandTotal) || 0,
              paymentMethod,
              paymentStatus: paymentMethod === 'Credit' ? 'Credit' : 'Paid',
              cashierName,
              pharmacistName: 'Registered Pharmacist',
              itemsJson: items
            }
          });

          // 4. Log Schedule H / H1 if present
          for (const item of items) {
            if (item.prescriptionCategory === 'Schedule H' || item.prescriptionCategory === 'Schedule H1') {
              await tx.scheduleHRegister.create({
                data: {
                  tenantId: tenant.id,
                  invoiceNumber: invoice.invoiceNumber,
                  patientName: customerName || 'Walk-in Patient',
                  patientAddress: 'Local Address',
                  doctorName: doctorName || 'Registered Medical Practitioner',
                  doctorRegNo: doctorRegNo || 'REG-PENDING',
                  drugName: item.name,
                  batchNumber: item.batchNumber || 'N/A',
                  quantity: Number(item.quantity) || 1,
                  pharmacistSign: 'Verified'
                }
              });
            }
          }

          return invoice;
        });
        break;
      } catch (err: any) {
        const isUniqueCollision = err?.code === 'P2002' || String(err?.message || '').includes('Unique constraint');
        if (isUniqueCollision && !billData.invoiceNumber && attempt < 9) {
          continue;
        }
        throw err;
      }
    }

    try {
      await this.accountingPosting?.postSalesInvoice(tenant.id, result, customerName, false);
    } catch {}

    return {
      success: true,
      invoice: {
        id: result.id,
        invoiceNumber: result.invoiceNumber,
        date: result.date.toISOString(),
        customerName,
        customerPhone,
        doctorName: result.doctorName,
        doctorRegNo: result.doctorRegNo,
        items,
        subTotal: Number(result.subTotal),
        discountTotal: Number(result.discountTotal),
        taxableAmount: Number(result.taxableAmount),
        cgst: Number(result.cgst),
        sgst: Number(result.sgst),
        grandTotal: Number(result.grandTotal),
        paymentMethod: result.paymentMethod,
        paymentStatus: result.paymentStatus,
        cashierName: result.cashierName
      }
    };
  }

  async getInvoices(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    const invoices = await this.prisma.invoice.findMany({
      where: { tenantId: tenant.id },
      include: { customer: true, branch: true },
      orderBy: { date: 'desc' }
    });

    return invoices.map(inv => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      date: inv.date.toISOString(),
      customerId: inv.customerId,
      customerName: inv.customerName || inv.customer?.name || 'Walk-in Patient',
      customerPhone: inv.customerPhone || inv.customer?.phone || '',
      doctorName: inv.doctorName,
      doctorRegNo: inv.doctorRegNo,
      branchName: inv.branch?.name || 'Main Branch',
      items: inv.itemsJson,
      subTotal: Number(inv.subTotal),
      discountTotal: Number(inv.discountTotal),
      taxableAmount: Number(inv.taxableAmount),
      cgst: Number(inv.cgst),
      sgst: Number(inv.sgst),
      igst: Number(inv.igst),
      roundOff: Number(inv.roundOff),
      grandTotal: Number(inv.grandTotal),
      paymentMethod: inv.paymentMethod,
      paymentStatus: inv.paymentStatus,
      cashierName: inv.cashierName
    }));
  }

  async processReturn(tenantCodeOrId: string, invoiceNumber: string, returnData: any = {}) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    const tenant = isUuid
      ? await this.prisma.tenant.findFirst({ where: { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] } })
      : await this.prisma.tenant.findUnique({ where: { tenantCode: tenantCodeOrId } });

    if (!tenant) throw new NotFoundException('Tenant not found');

    const invoice = await this.prisma.invoice.findFirst({
      where: { tenantId: tenant.id, invoiceNumber },
      include: { customer: true }
    });
    if (!invoice) throw new NotFoundException('Original invoice not found');

    const rawItems = Array.isArray(invoice.itemsJson) ? (invoice.itemsJson as any[]) : [];
    const {
      itemsToReturn: providedItemsToReturn,
      items: providedItemsAlt,
      reason = 'Customer request',
      condition = 'Saleable',
      refundMode = 'Cash',
      refundAmount: providedRefund = 0
    } = returnData || {};
    const providedItems = Array.isArray(providedItemsToReturn) && providedItemsToReturn.length > 0
      ? providedItemsToReturn
      : Array.isArray(providedItemsAlt) && providedItemsAlt.length > 0
        ? providedItemsAlt
        : [];

    const itemsToReturn = providedItems.length > 0 ? providedItems : rawItems.map((it: any) => ({
      name: it.name,
      batchNumber: it.batchNumber,
      quantity: Number(it.quantity) || 1,
      rate: Number(it.rate) || Number(it.mrp) || 0,
      refundAmount: Number(it.amount) || (Number(it.quantity) || 1) * (Number(it.rate) || Number(it.mrp) || 0)
    }));

    // Guard against duplicate/over-returns on the same invoice
    const priorReturns = await this.prisma.salesReturn.findMany({
      where: { tenantId: tenant.id, invoiceId: invoice.id }
    });
    const priorRefundSum = priorReturns.reduce((s, r) => s + (Number(r.refundAmount) || 0), 0);
    const invoiceTotal = Number(invoice.grandTotal) || 0;

    if (priorRefundSum >= invoiceTotal && invoiceTotal > 0) {
      throw new BadRequestException(`RETURN_LIMIT_REACHED: Invoice #${invoice.invoiceNumber} has already been fully returned.`);
    }

    const billedQtyByBatch = new Map<string, number>();
    const billedQtyOnlyBatch = new Map<string, number>();
    for (const orig of rawItems) {
      const k = `${String(orig.name || '').toLowerCase()}::${String(orig.batchNumber || '')}`;
      billedQtyByBatch.set(k, (billedQtyByBatch.get(k) || 0) + (Number(orig.quantity) || 0));
      const bk = String(orig.batchNumber || '');
      billedQtyOnlyBatch.set(bk, (billedQtyOnlyBatch.get(bk) || 0) + (Number(orig.quantity) || 0));
    }
    for (const pr of priorReturns) {
      const pItems = Array.isArray(pr.itemsJson) ? (pr.itemsJson as any[]) : [];
      for (const pi of pItems) {
        const k = `${String(pi.name || '').toLowerCase()}::${String(pi.batchNumber || '')}`;
        billedQtyByBatch.set(k, (billedQtyByBatch.get(k) || 0) - (Number(pi.quantity) || 0));
        const bk = String(pi.batchNumber || '');
        billedQtyOnlyBatch.set(bk, (billedQtyOnlyBatch.get(bk) || 0) - (Number(pi.quantity) || 0));
      }
    }
    for (const ret of itemsToReturn) {
      const k = `${String(ret.name || '').toLowerCase()}::${String(ret.batchNumber || '')}`;
      const bk = String(ret.batchNumber || '');
      const remainingQty = billedQtyByBatch.has(k) ? billedQtyByBatch.get(k) : billedQtyOnlyBatch.get(bk);
      const reqRetQty = Number(ret.quantity) || 1;
      if (remainingQty === undefined && rawItems.length > 0) {
        throw new BadRequestException(`RETURN_ITEM_MISMATCH: Item '${ret.name || ret.batchNumber}' was not part of invoice #${invoice.invoiceNumber}.`);
      }
      if (remainingQty !== undefined && reqRetQty > remainingQty) {
        throw new BadRequestException(
          `OVER_RETURN_REJECTED: Cannot return ${reqRetQty} units of '${ret.name || ret.batchNumber}' — only ${Math.max(0, remainingQty)} unit(s) remain returnable on invoice #${invoice.invoiceNumber}.`
        );
      }
    }

    const rawRefundReq = Number(providedRefund) > 0
      ? Number(providedRefund)
      : Math.max(0, invoiceTotal - priorRefundSum) || itemsToReturn.reduce((s: number, it: any) => s + (Number(it.refundAmount) || 0), 0);
    const refundAmount = Number(Math.min(rawRefundReq, Math.max(0.01, invoiceTotal - priorRefundSum || rawRefundReq)).toFixed(2));

    const returnNumber = `RET-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const createdRet = await this.prisma.$transaction(async (tx) => {
      // Restock only if condition is 'Saleable'
      if (condition === 'Saleable') {
        for (const ret of itemsToReturn) {
          if (ret.batchNumber) {
            const batch = await tx.batch.findFirst({
              where: { tenantId: tenant.id, batchNumber: ret.batchNumber }
            });
            if (batch) {
              const retQty = Number(ret.quantity) || 1;
              const newQty = batch.quantity + retQty;
              await tx.batch.update({
                where: { id: batch.id },
                data: { quantity: newQty }
              });
              await tx.stockLedger.create({
                data: {
                  tenantId: tenant.id,
                  movementType: 'RETURN',
                  medicineName: ret.name || 'Medicine',
                  batchNumber: ret.batchNumber,
                  quantity: retQty,
                  balanceAfter: newQty,
                  referenceType: 'SALES_RETURN',
                  referenceNumber: returnNumber,
                  performedBy: 'Chief Pharmacist',
                  notes: `Sales Return against Invoice #${invoice.invoiceNumber}`
                }
              });
            }
          }
        }
      }

      // Save SalesReturn record in DB
      const sr = await tx.salesReturn.create({
        data: {
          tenantId: tenant.id,
          branchId: invoice.branchId,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          returnNumber,
          customerId: invoice.customerId,
          customerName: invoice.customerName || invoice.customer?.name || 'Customer',
          reason,
          condition,
          refundMode,
          refundAmount,
          restocked: condition === 'Saleable',
          itemsJson: itemsToReturn,
          processedBy: 'Chief Pharmacist'
        }
      });

      // If customer has outstanding balance and refund is Credit Note / Account Adjustment, adjust balance
      if (invoice.customerId && (refundMode === 'Account Adjustment' || refundMode === 'Credit Note')) {
        const cust = await tx.customer.findUnique({ where: { id: invoice.customerId } });
        if (cust) {
          const currentBal = Number(cust.outstandingBalance);
          const adj = Math.min(currentBal, refundAmount);
          await tx.customer.update({
            where: { id: invoice.customerId },
            data: { outstandingBalance: Math.max(0, currentBal - adj) }
          });
        }
      }
      return sr;
    });

    try {
      await this.accountingPosting?.postSalesReturn(tenant.id, createdRet, invoice);
    } catch {}

    return {
      success: true,
      returnNumber,
      refundAmount,
      condition,
      restocked: condition === 'Saleable',
      message: `Return #${returnNumber} processed (${condition}). Refund of ₹${refundAmount.toFixed(2)} issued via ${refundMode}.`
    };
  }

  async getReturns(tenantCodeOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    const tenant = isUuid
      ? await this.prisma.tenant.findFirst({ where: { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] } })
      : await this.prisma.tenant.findUnique({ where: { tenantCode: tenantCodeOrId } });

    if (!tenant) return [];

    return this.prisma.salesReturn.findMany({
      where: { tenantId: tenant.id },
      orderBy: { returnDate: 'desc' }
    });
  }

  holdBill(tenantCode: string, bill: any) {
    const current = this.heldBills.get(tenantCode) || [];
    const held = {
      id: `HOLD-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...bill
    };
    current.unshift(held);
    this.heldBills.set(tenantCode, current);
    return { success: true, heldBill: held };
  }

  getHeldBills(tenantCode: string) {
    return this.heldBills.get(tenantCode) || [];
  }

  deleteHeldBill(tenantCode: string, id: string) {
    const current = this.heldBills.get(tenantCode) || [];
    this.heldBills.set(tenantCode, current.filter(b => b.id !== id));
    return { success: true };
  }
}
