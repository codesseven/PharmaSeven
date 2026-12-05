import { Injectable, NotFoundException, Inject, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingPostingService } from '../accounts/accounting-posting.service';

@Injectable()
export class PartnersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AccountingPostingService) private readonly accountingPosting?: AccountingPostingService
  ) {}

  private async resolveTenant(tenantCodeOrId: string) {
    if (!tenantCodeOrId) return null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantCodeOrId);
    return isUuid
      ? await this.prisma.tenant.findFirst({ where: { OR: [{ id: tenantCodeOrId }, { tenantCode: tenantCodeOrId }] } })
      : await this.prisma.tenant.findUnique({ where: { tenantCode: tenantCodeOrId } });
  }

  async searchCustomers(tenantCodeOrId: string, rawQuery: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    const q = (rawQuery || '').trim();

    // Check if query is an invoice number search
    let customerIdsFromInvoice: string[] = [];
    if (q.length >= 3) {
      const matchingInvoices = await this.prisma.invoice.findMany({
        where: {
          tenantId: tenant.id,
          invoiceNumber: { contains: q, mode: 'insensitive' }
        },
        select: { customerId: true, customerPhone: true },
        take: 5
      });
      customerIdsFromInvoice = matchingInvoices
        .map(i => i.customerId)
        .filter((id): id is string => Boolean(id));
    }

    const whereClause: any = {
      tenantId: tenant.id
    };

    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        { alternatePhone: { contains: q } },
        { email: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        ...(customerIdsFromInvoice.length > 0 ? [{ id: { in: customerIdsFromInvoice } }] : [])
      ];
    }

    const customers = await this.prisma.customer.findMany({
      where: whereClause,
      include: {
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            grandTotal: true,
            date: true,
            itemsJson: true,
            doctorName: true,
            doctorRegNo: true
          },
          orderBy: { date: 'desc' },
          take: 3
        }
      },
      orderBy: { name: 'asc' },
      take: 20
    });

    return customers.map(c => {
      const allInvoices = c.invoices;
      const lifetimeSpend = allInvoices.reduce((acc, inv) => acc + (Number(inv.grandTotal) || 0), 0);
      const lastVisit = allInvoices.length > 0 ? allInvoices[0].date.toISOString() : null;

      // Extract frequent medicines
      const medCountMap = new Map<string, { name: string; count: number; batchNumber?: string }>();
      for (const inv of allInvoices) {
        let items: any[] = [];
        if (Array.isArray(inv.itemsJson)) items = inv.itemsJson;
        else if (typeof inv.itemsJson === 'string') {
          try { items = JSON.parse(inv.itemsJson); } catch {}
        }
        for (const it of items) {
          const medName = it.name || it.medicineName || 'Medicine';
          const key = medName.toLowerCase().trim();
          if (!medCountMap.has(key)) {
            medCountMap.set(key, { name: medName, count: 1, batchNumber: it.batchNumber });
          } else {
            medCountMap.get(key)!.count += 1;
          }
        }
      }

      const frequentMedicines = Array.from(medCountMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        alternatePhone: c.alternatePhone,
        email: c.email,
        address: c.address,
        dob: c.dob ? c.dob.toISOString().slice(0, 10) : null,
        gender: c.gender,
        customerType: c.customerType || 'Regular',
        creditLimit: Number(c.creditLimit) || 5000,
        outstandingBalance: Number(c.outstandingBalance) || 0,
        allergies: c.allergies,
        gstin: c.gstin,
        notes: c.notes,
        doctorName: c.doctorName || (allInvoices[0]?.doctorName || null),
        doctorRegNo: c.doctorRegNo || (allInvoices[0]?.doctorRegNo || null),
        discountPercent: Number(c.discountPercent) || 0,
        isWalkinConverted: c.isWalkinConverted,
        totalInvoices: allInvoices.length,
        lifetimeSpend: Math.round(lifetimeSpend * 100) / 100,
        lastVisit,
        recentInvoices: allInvoices.map(inv => ({
          invoiceNumber: inv.invoiceNumber,
          date: inv.date.toISOString(),
          grandTotal: Number(inv.grandTotal),
          items: Array.isArray(inv.itemsJson) ? inv.itemsJson : []
        })),
        frequentMedicines
      };
    });
  }

  async getCustomers(tenantCodeOrId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    const customers = await this.prisma.customer.findMany({
      where: { tenantId: tenant.id },
      include: {
        invoices: {
          select: {
            id: true,
            grandTotal: true,
            date: true
          },
          orderBy: { date: 'desc' }
        }
      },
      orderBy: { name: 'asc' }
    });

    return customers.map(c => {
      const invCount = c.invoices.length;
      const spend = c.invoices.reduce((acc, inv) => acc + (Number(inv.grandTotal) || 0), 0);
      const lastVisit = c.invoices.length > 0 ? c.invoices[0].date.toISOString() : null;

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        alternatePhone: c.alternatePhone,
        email: c.email,
        address: c.address,
        dob: c.dob ? c.dob.toISOString().slice(0, 10) : null,
        gender: c.gender,
        customerType: c.customerType || 'Regular',
        creditLimit: Number(c.creditLimit) || 5000,
        outstandingBalance: Number(c.outstandingBalance) || 0,
        allergies: c.allergies,
        gstin: c.gstin,
        notes: c.notes,
        doctorName: c.doctorName,
        doctorRegNo: c.doctorRegNo,
        discountPercent: Number(c.discountPercent) || 0,
        isWalkinConverted: c.isWalkinConverted,
        totalInvoices: invCount,
        lifetimeSpend: Math.round(spend * 100) / 100,
        lastVisit
      };
    });
  }

  async getCustomerHistory(tenantCodeOrId: string, customerId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const customer = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        tenantId: tenant.id
      }
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId: tenant.id,
        OR: [
          { customerId: customer.id },
          ...(customer.phone ? [{ customerPhone: customer.phone }] : []),
          ...(customer.name ? [{ customerName: customer.name }] : [])
        ]
      },
      include: {
        branch: { select: { id: true, name: true, branchCode: true } }
      },
      orderBy: { date: 'desc' }
    });

    // Also fetch returns
    const salesReturns = await this.prisma.salesReturn.findMany({
      where: {
        tenantId: tenant.id,
        OR: [
          { customerId: customer.id },
          ...(customer.name ? [{ customerName: customer.name }] : [])
        ]
      },
      orderBy: { returnDate: 'desc' }
    });

    // Also fetch payment transactions
    const payments = await this.prisma.customerPayment.findMany({
      where: {
        tenantId: tenant.id,
        customerId: customer.id
      },
      orderBy: { date: 'desc' }
    });

    let totalSpend = 0;
    const medicineMap = new Map<string, {
      name: string;
      totalQuantity: number;
      totalSpent: number;
      lastPurchasedDate: string;
      lastBatchNumber: string;
      lastRate: number;
      expiryDate?: string;
      prescriptionCategory?: string;
    }>();

    const formattedInvoices = invoices.map(inv => {
      const grandTotal = Number(inv.grandTotal) || 0;
      totalSpend += grandTotal;

      let items: any[] = [];
      if (Array.isArray(inv.itemsJson)) {
        items = inv.itemsJson;
      } else if (typeof inv.itemsJson === 'string') {
        try {
          items = JSON.parse(inv.itemsJson);
        } catch {
          items = [];
        }
      }

      for (const item of items) {
        const medKey = (item.name || item.medicineName || 'Unknown Medicine').trim().toLowerCase();
        const medName = item.name || item.medicineName || 'Unknown Medicine';
        const qty = Number(item.quantity) || 1;
        const itemAmount = Number(item.amount) || (qty * (Number(item.rate) || Number(item.mrp) || 0));

        if (!medicineMap.has(medKey)) {
          medicineMap.set(medKey, {
            name: medName,
            totalQuantity: qty,
            totalSpent: Math.round(itemAmount * 100) / 100,
            lastPurchasedDate: inv.date.toISOString(),
            lastBatchNumber: item.batchNumber || 'N/A',
            lastRate: Number(item.rate) || Number(item.mrp) || 0,
            expiryDate: item.expiryDate,
            prescriptionCategory: item.prescriptionCategory
          });
        } else {
          const existing = medicineMap.get(medKey)!;
          existing.totalQuantity += qty;
          existing.totalSpent = Math.round((existing.totalSpent + itemAmount) * 100) / 100;
        }
      }

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        date: inv.date.toISOString(),
        grandTotal,
        subTotal: Number(inv.subTotal) || 0,
        discountTotal: Number(inv.discountTotal) || 0,
        taxableAmount: Number(inv.taxableAmount) || 0,
        cgst: Number(inv.cgst) || 0,
        sgst: Number(inv.sgst) || 0,
        igst: Number(inv.igst) || 0,
        roundOff: Number(inv.roundOff) || 0,
        paymentMethod: inv.paymentMethod || 'Cash',
        paymentStatus: inv.paymentStatus || 'Paid',
        doctorName: inv.doctorName || null,
        doctorRegNo: inv.doctorRegNo || null,
        cashierName: inv.cashierName || null,
        branchName: inv.branch?.name || 'Downtown Flagship Branch',
        itemCount: items.length,
        items
      };
    });

    return {
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        alternatePhone: customer.alternatePhone,
        email: customer.email,
        address: customer.address,
        dob: customer.dob ? customer.dob.toISOString().slice(0, 10) : null,
        gender: customer.gender,
        customerType: customer.customerType || 'Regular',
        creditLimit: Number(customer.creditLimit) || 5000,
        outstandingBalance: Number(customer.outstandingBalance) || 0,
        allergies: customer.allergies,
        gstin: customer.gstin,
        notes: customer.notes,
        doctorName: customer.doctorName,
        doctorRegNo: customer.doctorRegNo,
        discountPercent: Number(customer.discountPercent) || 0,
        isWalkinConverted: customer.isWalkinConverted,
        createdAt: customer.createdAt.toISOString()
      },
      stats: {
        totalInvoices: invoices.length,
        totalSpend: Math.round(totalSpend * 100) / 100,
        outstandingBalance: Number(customer.outstandingBalance) || 0,
        creditLimit: Number(customer.creditLimit) || 5000,
        lastPurchaseDate: invoices[0]?.date ? invoices[0].date.toISOString() : null,
        firstPurchaseDate: invoices[invoices.length - 1]?.date ? invoices[invoices.length - 1].date.toISOString() : null,
      },
      invoices: formattedInvoices,
      purchasedMedicines: Array.from(medicineMap.values()).sort((a, b) => b.totalQuantity - a.totalQuantity),
      returns: salesReturns.map(r => ({
        id: r.id,
        returnNumber: r.returnNumber,
        invoiceNumber: r.invoiceNumber,
        date: r.returnDate.toISOString(),
        reason: r.reason,
        condition: r.condition,
        refundMode: r.refundMode,
        refundAmount: Number(r.refundAmount),
        items: r.itemsJson
      })),
      payments: payments.map(p => ({
        id: p.id,
        paymentNumber: p.paymentNumber,
        amount: Number(p.amount),
        paymentMethod: p.paymentMethod,
        referenceNo: p.referenceNo,
        date: p.date.toISOString(),
        previousBalance: Number(p.previousBalance),
        newBalance: Number(p.newBalance),
        notes: p.notes
      }))
    };
  }

  async createCustomer(tenantCodeOrId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const customer = await this.prisma.customer.create({
      data: {
        tenantId: tenant.id,
        name: dto.name,
        phone: dto.phone || `+91 ${Math.floor(6000000000 + Math.random() * 3999999999)}`,
        alternatePhone: dto.alternatePhone,
        email: dto.email,
        address: dto.address,
        dob: dto.dob ? new Date(dto.dob) : null,
        gender: dto.gender,
        customerType: dto.customerType || 'Regular',
        creditLimit: Number(dto.creditLimit) || 5000,
        outstandingBalance: Number(dto.outstandingBalance) || 0,
        allergies: dto.allergies,
        gstin: dto.gstin,
        notes: dto.notes,
        doctorName: dto.doctorName,
        doctorRegNo: dto.doctorRegNo,
        discountPercent: Number(dto.discountPercent) || 0
      }
    });

    return {
      ...customer,
      outstandingBalance: Number(customer.outstandingBalance) || 0,
      creditLimit: Number(customer.creditLimit) || 5000
    };
  }

  async updateCustomer(tenantCodeOrId: string, customerId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const existing = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId: tenant.id }
    });
    if (!existing) throw new NotFoundException('Customer not found for this business tenant');

    const updated = await this.prisma.customer.update({
      where: { id: existing.id },
      data: {
        name: dto.name,
        phone: dto.phone,
        alternatePhone: dto.alternatePhone,
        email: dto.email,
        address: dto.address,
        dob: dto.dob ? new Date(dto.dob) : undefined,
        gender: dto.gender,
        customerType: dto.customerType,
        creditLimit: dto.creditLimit !== undefined ? Number(dto.creditLimit) : undefined,
        outstandingBalance: dto.outstandingBalance !== undefined ? Number(dto.outstandingBalance) : undefined,
        allergies: dto.allergies,
        gstin: dto.gstin,
        notes: dto.notes,
        doctorName: dto.doctorName,
        doctorRegNo: dto.doctorRegNo,
        discountPercent: dto.discountPercent !== undefined ? Number(dto.discountPercent) : undefined
      }
    });

    return {
      ...updated,
      outstandingBalance: Number(updated.outstandingBalance) || 0,
      creditLimit: Number(updated.creditLimit) || 5000
    };
  }

  async convertWalkinCustomer(tenantCodeOrId: string, customerId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const existing = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId: tenant.id }
    });
    if (!existing) throw new NotFoundException('Walk-in customer not found for this business tenant');

    // Update customer and mark as converted
    const updated = await this.prisma.customer.update({
      where: { id: existing.id },
      data: {
        name: dto.name,
        phone: dto.phone,
        alternatePhone: dto.alternatePhone,
        email: dto.email,
        address: dto.address,
        gender: dto.gender,
        customerType: 'Registered',
        isWalkinConverted: true,
        notes: dto.notes ? `${dto.notes} [Converted from Walk-in]` : 'Converted from Walk-in Customer Profile'
      }
    });

    // Also update any prior invoices matching this customer's previous phone or name
    if (dto.phone) {
      await this.prisma.invoice.updateMany({
        where: {
          tenantId: tenant.id,
          customerId: null,
          customerPhone: dto.phone
        },
        data: {
          customerId: updated.id,
          customerName: updated.name
        }
      });
    }

    return {
      success: true,
      message: `Walk-in customer converted to registered profile: ${updated.name}`,
      customer: updated
    };
  }

  // Doctor Management
  async getDoctors(tenantCodeOrId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    return this.prisma.doctor.findMany({
      where: { tenantId: tenant.id },
      orderBy: { name: 'asc' }
    });
  }

  async searchDoctors(tenantCodeOrId: string, query: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    const q = (query || '').trim();
    if (!q) return this.prisma.doctor.findMany({ where: { tenantId: tenant.id }, take: 10 });

    return this.prisma.doctor.findMany({
      where: {
        tenantId: tenant.id,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { regNo: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { specialization: { contains: q, mode: 'insensitive' } }
        ]
      },
      take: 15
    });
  }

  async createDoctor(tenantCodeOrId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    return this.prisma.doctor.create({
      data: {
        tenantId: tenant.id,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        regNo: dto.regNo,
        specialization: dto.specialization || 'General Practitioner',
        clinicAddress: dto.clinicAddress,
        commissionPercent: Number(dto.commissionPercent) || 0
      }
    });
  }

  // Suppliers
  async getSuppliers(tenantCodeOrId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    const suppliers = await this.prisma.supplier.findMany({
      where: { tenantId: tenant.id },
      orderBy: { name: 'asc' }
    });

    return suppliers.map(s => ({
      id: s.id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      gstin: s.gstin,
      drugLicenceNo: s.drugLicenceNo,
      outstandingPayables: Number(s.outstandingPayables) || 0
    }));
  }

  async createSupplier(tenantCodeOrId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const supplier = await this.prisma.supplier.create({
      data: {
        tenantId: tenant.id,
        name: dto.name,
        contactPerson: dto.contactPerson,
        phone: dto.phone || `+91 ${Math.floor(6000000000 + Math.random() * 3999999999)}`,
        email: dto.email,
        gstin: dto.gstin,
        drugLicenceNo: dto.drugLicenceNo,
        outstandingPayables: Number(dto.outstandingPayables) || 0
      }
    });

    return {
      ...supplier,
      outstandingPayables: Number(supplier.outstandingPayables) || 0
    };
  }

  async recordCustomerPayment(tenantCodeOrId: string, customerId: string, dto: any = {}) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const paymentNumber = `CPAY-${Date.now().toString().slice(-6)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
        where: { id: customerId, tenantId: tenant.id }
      });
      if (!customer) throw new NotFoundException('Customer not found');

      const prevBal = Number(customer.outstandingBalance) || 0;
      const payAmount = dto.amount !== undefined && Number(dto.amount) > 0 ? Number(dto.amount) : prevBal;
      const newBal = Math.max(0, Math.round((prevBal - payAmount) * 100) / 100);

      const payment = await tx.customerPayment.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          paymentNumber,
          amount: payAmount,
          paymentMethod: dto.paymentMethod || dto.paymentMode || 'Cash',
          referenceNo: dto.referenceNo || dto.referenceNumber || null,
          previousBalance: prevBal,
          newBalance: newBal,
          notes: dto.notes || 'Customer credit balance settlement',
          receivedBy: dto.receivedBy || 'Store Cashier'
        }
      });

      const updatedCustomer = await tx.customer.update({
        where: { id: customer.id },
        data: { outstandingBalance: newBal }
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorEmail: 'store@pharmaseven.com',
          actorType: 'STAFF',
          action: 'CUSTOMER_BALANCE_SETTLED',
          module: 'PARTNERS',
          details: { customerId: customer.id, customerName: customer.name, payAmount, prevBal, newBal, paymentNumber }
        }
      });

      return { payment, updatedCustomer, prevBal, payAmount, newBal, customerName: customer.name };
    });

    try {
      await this.accountingPosting?.postCustomerReceipt(tenant.id, result.payment, result.customerName);
    } catch {}

    return {
      success: true,
      paymentNumber,
      amountPaid: result.payAmount,
      previousBalance: result.prevBal,
      newBalance: result.newBal,
      payment: result.payment,
      customer: {
        ...result.updatedCustomer,
        outstandingBalance: Number(result.updatedCustomer.outstandingBalance)
      }
    };
  }

  async getSupplierPayments(tenantCodeOrId: string) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) return [];

    const logs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, action: 'SUPPLIER_PAYMENT_RECORDED' },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return logs.map(l => ({
      id: l.id,
      date: l.createdAt.toISOString(),
      ...(typeof l.details === 'object' && l.details ? (l.details as any) : {})
    }));
  }

  async recordSupplierPayment(tenantCodeOrId: string, supplierId: string, dto: any) {
    const tenant = await this.resolveTenant(tenantCodeOrId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const amount = Math.max(0, Number(dto.amount) || 0);
    const voucherNo = `SPAY-${Date.now().toString().slice(-6)}`;

    const paymentObj = await this.prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findFirst({
        where: { id: supplierId, tenantId: tenant.id }
      });
      if (!supplier) throw new NotFoundException('Supplier not found');

      const prevBal = Number(supplier.outstandingPayables) || 0;
      const newOutstanding = Math.max(0, Math.round((prevBal - amount) * 100) / 100);
      const pObj = {
        id: voucherNo,
        voucherNumber: voucherNo,
        supplierId: supplier.id,
        supplierName: supplier.name,
        amount,
        paymentMode: dto.paymentMode || 'NEFT / RTGS',
        referenceNumber: dto.referenceNumber || '',
        notes: dto.notes || `Supplier payment to ${supplier.name}`,
        previousOutstanding: prevBal,
        newOutstanding,
        date: new Date().toISOString()
      };

      await tx.supplier.update({
        where: { id: supplier.id },
        data: { outstandingPayables: newOutstanding }
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorEmail: 'accounts@pharmaseven.com',
          actorType: 'OWNER',
          action: 'SUPPLIER_PAYMENT_RECORDED',
          module: 'SUPPLIERS',
          details: pObj
        }
      });
      return pObj;
    });

    try {
      await this.accountingPosting?.postSupplierPayment(tenant.id, paymentObj);
    } catch {}

    return {
      success: true,
      newOutstanding: paymentObj.newOutstanding,
      payment: paymentObj
    };
  }
}
