import { Injectable, NotFoundException, BadRequestException, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingPostingService } from '../accounts/accounting-posting.service';

@Injectable()
export class PurchasesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AccountingPostingService) private readonly accountingPosting?: AccountingPostingService
  ) {}

  async getPurchases(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    const purchases = await this.prisma.purchase.findMany({
      where: { tenantId: tenant.id },
      include: { supplier: true },
      orderBy: { createdAt: 'desc' }
    });

    return purchases.map(p => ({
      id: p.id,
      grnNumber: p.grnNumber,
      invoiceNumber: p.invoiceNumber,
      invoiceDate: p.invoiceDate.toISOString().slice(0, 10),
      supplierId: p.supplierId,
      supplierName: p.supplier?.name || 'Distributor',
      supplierGstin: p.supplier?.gstin || '',
      taxableAmount: Number(p.taxableAmount),
      gstAmount: Number(p.gstAmount),
      totalAmount: Number(p.totalAmount),
      paymentStatus: p.paymentStatus,
      receivedBy: p.receivedBy,
      items: p.itemsJson
    }));
  }

  async createPurchase(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { branches: true }
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const {
      invoiceNumber,
      invoiceDate,
      supplierId,
      supplierName = 'Distributor',
      supplierGstin,
      totalAmount = 0,
      taxableAmount = 0,
      gstAmount = 0,
      paymentStatus = 'Pending',
      receivedBy = 'Inventory Staff',
      items = []
    } = dto;

    const targetBranchId = dto.branchId;
    const branch =
      (targetBranchId ? tenant.branches.find(b => b.id === targetBranchId || b.branchCode === targetBranchId) : null) ||
      tenant.branches[0];
    const grnNumber = `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      // Preload existing medicine names once (id + name only) to avoid scanning 14,500+ rows inside the item loop
      const existingMedRows = await tx.medicine.findMany({
        where: { tenantId: tenant.id },
        select: { id: true, name: true }
      });
      const medIdByNameLower = new Map<string, string>();
      const medIdSet = new Set<string>();
      for (const m of existingMedRows) {
        medIdSet.add(m.id);
        const key = m.name.trim().toLowerCase();
        if (!medIdByNameLower.has(key)) medIdByNameLower.set(key, m.id);
      }

      // 1. Supplier lookup (validate passed ID belongs to tx.supplier; fallback lookup/create by name)
      let validSupplierId: string | null = null;
      if (supplierId) {
        const existingById = await tx.supplier.findFirst({
          where: { id: supplierId, tenantId: tenant.id }
        });
        if (existingById) validSupplierId = existingById.id;
      }
      if (!validSupplierId && supplierName) {
        const allSupps = await tx.supplier.findMany({ where: { tenantId: tenant.id } });
        let supp = allSupps.find(s => s.name.trim().toLowerCase() === String(supplierName).trim().toLowerCase()) || null;
        if (!supp) {
          supp = await tx.supplier.create({
            data: {
              tenantId: tenant.id,
              name: supplierName,
              phone: '+91 98200 00000',
              gstin: supplierGstin || null
            }
          });
        }
        validSupplierId = supp.id;
      }

      // Update supplier payables if not paid
      if (paymentStatus !== 'Paid' && validSupplierId) {
        await tx.supplier.update({
          where: { id: validSupplierId },
          data: {
            outstandingPayables: { increment: Number(totalAmount) || 0 }
          }
        });
      }

      // 2. Inward batches into inventory
      const batchStamp = Date.now().toString().slice(-5);
      for (let itemIdx = 0; itemIdx < items.length; itemIdx++) {
        const item = items[itemIdx];
        const medName = String(item.name || item.medicineName || 'Medicine').trim();
        const totalInwardQty = (Number(item.quantity ?? item.qty) || 0) + (Number(item.freeQuantity ?? item.freeQty) || 0);
        if (totalInwardQty <= 0) continue;
        const unitCost = Number(item.rate ?? item.purchasePrice ?? item.wholesaleRate ?? 80) || 0;
        const unitMrp = Number(item.mrp) || (unitCost > 0 ? unitCost * 1.25 : 100);

        let medId: string | null = null;
        if (item.medicineId && medIdSet.has(item.medicineId)) {
          medId = item.medicineId;
        }
        if (!medId) {
          const nameKey = medName.toLowerCase();
          const matchedId = medIdByNameLower.get(nameKey);
          if (matchedId) {
            medId = matchedId;
          } else {
            const med = await tx.medicine.create({
              data: {
                tenantId: tenant.id,
                name: medName,
                category: 'General',
                hsnCode: item.hsnCode || '30049099',
                gstRate: Number(item.gstPercent ?? item.gstRate) || 12.0,
                mrp: unitMrp,
                purchasePrice: unitCost,
                sellingPrice: unitMrp
              }
            });
            medId = med.id;
            medIdSet.add(med.id);
            medIdByNameLower.set(nameKey, med.id);
          }
        }

        const batchNum = String(item.batchNumber || item.batchNo || `BAT-${batchStamp}-${String(itemIdx + 1).padStart(2, '0')}`).trim();
        const existingBatch = await tx.batch.findFirst({
          where: {
            tenantId: tenant.id,
            medicineId: medId,
            batchNumber: batchNum
          }
        });

        const parsedExpiry = item.expiryDate ? new Date(item.expiryDate) : new Date('2028-12-31');
        const safeExpiry = Number.isNaN(parsedExpiry.getTime()) ? new Date('2028-12-31') : parsedExpiry;
        const parsedMfg = item.mfgDate ? new Date(item.mfgDate) : new Date();
        const safeMfg = Number.isNaN(parsedMfg.getTime()) ? new Date() : parsedMfg;

        let newQty = totalInwardQty;
        if (existingBatch) {
          newQty = existingBatch.quantity + totalInwardQty;
          await tx.batch.update({
            where: { id: existingBatch.id },
            data: {
              quantity: newQty,
              purchasePrice: unitCost > 0 ? unitCost : existingBatch.purchasePrice,
              mrp: unitMrp > 0 ? unitMrp : existingBatch.mrp
            }
          });
        } else {
          await tx.batch.create({
            data: {
              tenantId: tenant.id,
              medicineId: medId,
              branchId: branch?.id || null,
              batchNumber: batchNum,
              mfgDate: safeMfg,
              expiryDate: safeExpiry,
              quantity: totalInwardQty,
              purchasePrice: unitCost,
              mrp: unitMrp,
              status: 'Safe'
            }
          });
        }

        await tx.stockLedger.create({
          data: {
            tenantId: tenant.id,
            movementType: 'PURCHASE_INWARD',
            medicineId: medId,
            medicineName: medName,
            batchNumber: batchNum,
            quantity: totalInwardQty,
            balanceAfter: newQty,
            referenceType: 'GRN',
            referenceNumber: grnNumber,
            performedBy: receivedBy,
            notes: `GRN #${grnNumber} from ${supplierName}`
          }
        });
      }

      const parsedInvDate = invoiceDate ? new Date(invoiceDate) : new Date();
      const safeInvDate = Number.isNaN(parsedInvDate.getTime()) ? new Date() : parsedInvDate;

      // 3. Create Purchase record
      return tx.purchase.create({
        data: {
          tenantId: tenant.id,
          supplierId: validSupplierId,
          grnNumber,
          invoiceNumber: invoiceNumber || `SUP-INV-${Date.now().toString().slice(-4)}`,
          invoiceDate: safeInvDate,
          taxableAmount: Number(taxableAmount) || 0,
          gstAmount: Number(gstAmount) || 0,
          totalAmount: Number(totalAmount) || 0,
          paymentStatus,
          receivedBy,
          itemsJson: items
        }
      });
    }, { timeout: 30000, maxWait: 10000 });

    try {
      await this.accountingPosting?.postPurchase(tenant.id, result, supplierName);
    } catch {}

    return {
      success: true,
      purchase: result,
      message: 'Purchase recorded and batch stock inwarded into inventory successfully'
    };
  }

  async markPurchasePaid(tenantCode: string, purchaseId: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const purchase = await this.prisma.purchase.findFirst({
      where: { id: purchaseId, tenantId: tenant.id }
    });
    if (!purchase) throw new NotFoundException('Purchase record not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const claim = await tx.purchase.updateMany({
        where: { id: purchase.id, tenantId: tenant.id, paymentStatus: { not: 'Paid' } },
        data: { paymentStatus: dto.paymentStatus || 'Paid' }
      });
      if (claim.count === 0) {
        throw new BadRequestException(`Purchase GRN ${purchase.grnNumber} is already paid.`);
      }

      const p = await tx.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
      if (purchase.supplierId) {
        await tx.supplier.update({
          where: { id: purchase.supplierId },
          data: { outstandingPayables: { decrement: Number(purchase.totalAmount) } }
        });
      }
      return p;
    });

    try {
      await this.accountingPosting?.postSupplierPayment(tenant.id, {
        id: `PUR-PAY-${updated.grnNumber}`,
        supplierName: 'Supplier Settlement',
        amount: Number(updated.totalAmount),
        paymentMode: dto.paymentMode || 'Bank',
        date: new Date()
      });
    } catch {}

    return {
      success: true,
      purchase: updated,
      message: `Payment settled for GRN ${purchase.grnNumber}`
    };
  }

  async getPurchaseOrders(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    // Fetch persistent POs from AuditLog (module PURCHASE_ORDER) + any B2BOrders for this retailer
    const [poLogs, b2bOrders] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { tenantId: tenant.id, module: 'PURCHASE_ORDER' },
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      this.prisma.b2BOrder.findMany({
        where: { retailerTenantId: tenant.id },
        include: { distributor: true },
        orderBy: { orderDate: 'desc' },
        take: 50
      })
    ]);

    const mappedLogs = poLogs
      .map(l => (l.details && typeof l.details === 'object' ? { id: l.id, ...(l.details as any) } : null))
      .filter(Boolean);

    const mappedB2b = b2bOrders.map(o => ({
      id: o.id,
      orderNumber: o.orderNumber,
      supplierId: o.distributorTenantId,
      supplierName: o.distributor?.businessName || 'Distributor',
      supplierGstin: o.distributor?.gstin || '',
      supplierPhone: o.distributor?.primaryPhone || '',
      supplierEmail: o.distributor?.primaryEmail || '',
      orderDate: o.orderDate.toISOString(),
      expectedDeliveryDate: new Date(o.orderDate.getTime() + 2 * 86400000).toISOString().slice(0, 10),
      status: o.status === 'GRN_VERIFIED' ? 'INWARDED_COMPLETED' : o.status === 'PLACED' ? 'SENT_TO_SUPPLIER' : o.status,
      supplierInvoiceNumber: o.invoiceNumber || '',
      eWayBillNumber: o.lrNumber || '',
      transporter: o.transporterName || '',
      taxableAmount: Number(o.subTotal) || 0,
      gstAmount: Number(o.taxAmount) || 0,
      totalAmount: Number(o.totalAmount) || 0,
      items: Array.isArray(o.itemsJson) ? o.itemsJson : []
    }));

    return [...mappedLogs, ...mappedB2b];
  }

  async createPurchaseOrder(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const items = Array.isArray(dto.items) ? dto.items : [];
    const taxableAmount = items.reduce((s: number, it: any) => s + (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0), 0);
    const gstAmount = items.reduce((s: number, it: any) => {
      const base = (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0);
      return s + base * ((Number(it.gstRate) || 12) / 100);
    }, 0);
    const totalAmount = Math.round((taxableAmount + gstAmount) * 100) / 100;

    const poNumber = `PO/${tenantCode.slice(-3)}/${new Date().getFullYear().toString().slice(-2)}/${Math.floor(1000 + Math.random() * 9000)}`;
    const autoConfirm = Boolean(dto.autoConfirm);

    const poObj: any = {
      orderNumber: poNumber,
      supplierId: dto.supplierId,
      supplierName: dto.supplierName || 'Authorized Distributor',
      supplierGstin: dto.supplierGstin || '',
      supplierPhone: dto.supplierPhone || '',
      supplierEmail: dto.supplierEmail || '',
      orderDate: new Date().toISOString(),
      expectedDeliveryDate: dto.expectedDeliveryDate || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
      status: autoConfirm ? 'DISPATCHED' : 'SENT_TO_SUPPLIER',
      supplierInvoiceNumber: autoConfirm ? `INV/DIST/26/${Math.floor(1000 + Math.random() * 9000)}` : '',
      invoiceDate: autoConfirm ? new Date().toISOString().slice(0, 10) : '',
      eWayBillNumber: autoConfirm ? `241098234${Math.floor(100 + Math.random() * 900)}` : '',
      transporter: autoConfirm ? 'Apex Express Logistics' : '',
      paymentTerms: dto.paymentTerms || '30 Days Net',
      taxableAmount: Math.round(taxableAmount * 100) / 100,
      gstAmount: Math.round(gstAmount * 100) / 100,
      totalAmount,
      notes: dto.notes || '',
      items
    };

    const createdLog = await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'PURCHASE_ORDER_CREATED',
        module: 'PURCHASE_ORDER',
        details: poObj
      }
    });

    poObj.id = createdLog.id;

    return {
      success: true,
      order: poObj,
      message: `Purchase Order #${poNumber} recorded`
    };
  }

  async dispatchPurchaseOrder(tenantCode: string, orderId: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const log = await this.prisma.auditLog.findFirst({
      where: { id: orderId, tenantId: tenant.id, module: 'PURCHASE_ORDER' }
    });
    if (!log) throw new NotFoundException('Purchase order not found');

    const details = (log.details as any) || {};
    const updatedOrder = {
      ...details,
      id: log.id,
      status: 'DISPATCHED',
      supplierInvoiceNumber: dto.supplierInvoiceNumber || `INV/SUP/26/${Math.floor(1000 + Math.random() * 9000)}`,
      eWayBillNumber: dto.eWayBillNumber || `241098234${Math.floor(100 + Math.random() * 900)}`,
      transporter: dto.transporter || 'Authorized Pharma Courier',
      invoiceDate: new Date().toISOString().slice(0, 10)
    };

    await this.prisma.auditLog.update({
      where: { id: log.id },
      data: { details: updatedOrder }
    });

    return { success: true, order: updatedOrder };
  }

  async inwardPurchaseOrder(tenantCode: string, orderId: string, dto: any = {}) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const log = await this.prisma.auditLog.findFirst({
      where: { id: orderId, tenantId: tenant.id, module: 'PURCHASE_ORDER' }
    });

    if (log) {
      const po = (log.details as any) || {};
      if (po.status === 'INWARDED_COMPLETED') {
        return { success: true, purchaseOrder: { ...po, id: log.id }, grnNumber: po.grnNumber, message: 'Already inwarded' };
      }

      const batchPrefix = Date.now().toString().slice(-5);
      const normalizedItems = (po.items || []).map((it: any, idx: number) => ({
        ...it,
        medicineName: it.medicineName || it.name || 'Medicine',
        name: it.medicineName || it.name || 'Medicine',
        quantity: Number(it.quantity ?? it.qty) || 0,
        freeQuantity: Number(it.freeQuantity ?? it.freeQty) || 0,
        purchasePrice: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? it.unitPrice) || 0,
        rate: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? it.unitPrice) || 0,
        mrp: Number(it.mrp) || 0,
        gstPercent: Number(it.gstRate ?? it.gstPercent) || 12,
        gstRate: Number(it.gstRate ?? it.gstPercent) || 12,
        batchNumber: it.batchNumber || it.batchNo || `BAT-${batchPrefix}-${String(idx + 1).padStart(2, '0')}`,
        expiryDate: it.expiryDate || '2028-12-31'
      }));

      const purchaseRes = await this.createPurchase(tenantCode, {
        invoiceNumber: po.supplierInvoiceNumber || po.orderNumber,
        invoiceDate: po.invoiceDate || new Date().toISOString().slice(0, 10),
        supplierId: po.supplierId,
        supplierName: po.supplierName || 'Authorized Distributor',
        supplierGstin: po.supplierGstin,
        taxableAmount: po.taxableAmount,
        gstAmount: po.gstAmount,
        totalAmount: po.totalAmount,
        paymentStatus: dto.paymentStatus || 'Pending',
        receivedBy: dto.receivedBy || 'Store Pharmacist',
        items: normalizedItems
      });

      const updatedPo = {
        ...po,
        id: log.id,
        items: normalizedItems,
        status: 'INWARDED_COMPLETED',
        grnNumber: purchaseRes.purchase.grnNumber
      };

      await this.prisma.auditLog.update({
        where: { id: log.id },
        data: { details: updatedPo }
      });

      return {
        success: true,
        purchaseOrder: updatedPo,
        grnNumber: purchaseRes.purchase.grnNumber,
        message: `Goods inwarded into live inventory under GRN #${purchaseRes.purchase.grnNumber}`
      };
    }

    // Also support B2BOrder IDs surfaced by getPurchaseOrders()
    const b2bOrder = await this.prisma.b2BOrder.findFirst({
      where: { id: orderId, retailerTenantId: tenant.id },
      include: { distributor: true }
    });
    if (!b2bOrder) {
      throw new NotFoundException('Purchase order not found');
    }
    if (b2bOrder.status === 'GRN_VERIFIED') {
      return {
        success: true,
        purchaseOrder: {
          id: b2bOrder.id,
          orderNumber: b2bOrder.orderNumber,
          status: 'INWARDED_COMPLETED'
        },
        grnNumber: b2bOrder.invoiceNumber || b2bOrder.orderNumber,
        message: 'Already inwarded'
      };
    }

    const rawItems = Array.isArray(b2bOrder.itemsJson) ? (b2bOrder.itemsJson as any[]) : [];
    const batchPrefix = Date.now().toString().slice(-5);
    const normalizedItems = rawItems.map((it: any, idx: number) => ({
      ...it,
      medicineName: it.medicineName || it.name || 'Medicine',
      name: it.medicineName || it.name || 'Medicine',
      quantity: Number(it.quantity ?? it.qty) || 0,
      freeQuantity: Number(it.freeQuantity ?? it.freeQty) || 0,
      purchasePrice: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? it.unitPrice) || 0,
      rate: Number(it.purchasePrice ?? it.wholesaleRate ?? it.rate ?? it.unitPrice) || 0,
      mrp: Number(it.mrp) || 0,
      gstPercent: Number(it.gstRate ?? it.gstPercent) || 12,
      gstRate: Number(it.gstRate ?? it.gstPercent) || 12,
      batchNumber: it.batchNumber || it.batchNo || `BAT-${batchPrefix}-${String(idx + 1).padStart(2, '0')}`,
      expiryDate: it.expiryDate || '2028-12-31'
    }));

    const purchaseRes = await this.createPurchase(tenantCode, {
      invoiceNumber: b2bOrder.invoiceNumber || b2bOrder.orderNumber,
      invoiceDate: b2bOrder.orderDate.toISOString().slice(0, 10),
      supplierId: undefined,
      supplierName: b2bOrder.distributor?.businessName || 'Distributor',
      supplierGstin: b2bOrder.distributor?.gstin || undefined,
      taxableAmount: Number(b2bOrder.subTotal) || 0,
      gstAmount: Number(b2bOrder.taxAmount) || 0,
      totalAmount: Number(b2bOrder.totalAmount) || 0,
      paymentStatus: dto.paymentStatus || 'Pending',
      receivedBy: dto.receivedBy || 'Store Pharmacist',
      items: normalizedItems
    });

    await this.prisma.b2BOrder.update({
      where: { id: b2bOrder.id },
      data: { status: 'GRN_VERIFIED' }
    });

    return {
      success: true,
      purchaseOrder: {
        id: b2bOrder.id,
        orderNumber: b2bOrder.orderNumber,
        supplierId: b2bOrder.distributorTenantId,
        supplierName: b2bOrder.distributor?.businessName || 'Distributor',
        supplierInvoiceNumber: b2bOrder.invoiceNumber || '',
        status: 'INWARDED_COMPLETED',
        grnNumber: purchaseRes.purchase.grnNumber,
        totalAmount: Number(b2bOrder.totalAmount) || 0,
        items: normalizedItems
      },
      grnNumber: purchaseRes.purchase.grnNumber,
      message: `Goods inwarded into live inventory under GRN #${purchaseRes.purchase.grnNumber}`
    };
  }
}
