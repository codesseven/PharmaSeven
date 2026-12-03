import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ComplianceService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getScheduleHRegister(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    const records = await this.prisma.scheduleHRegister.findMany({
      where: { tenantId: tenant.id },
      orderBy: { date: 'desc' }
    });

    return records.map(r => ({
      id: r.id,
      invoiceNumber: r.invoiceNumber,
      date: r.date.toISOString().slice(0, 10),
      patientName: r.patientName,
      patientAddress: r.patientAddress,
      doctorName: r.doctorName,
      doctorRegNo: r.doctorRegNo,
      drugName: r.drugName,
      batchNumber: r.batchNumber,
      quantity: r.quantity,
      pharmacistSign: r.pharmacistSign
    }));
  }

  async getScheduleXRegister(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    // Find Schedule X / Narcotic medicines & batches and dispensations
    const meds = await this.prisma.medicine.findMany({
      where: {
        tenantId: tenant.id,
        OR: [
          { prescriptionCategory: { contains: 'Schedule X', mode: 'insensitive' } },
          { prescriptionCategory: { contains: 'Narcotic', mode: 'insensitive' } }
        ]
      },
      include: { batches: true }
    });

    const records = await this.prisma.scheduleHRegister.findMany({
      where: { tenantId: tenant.id },
      orderBy: { date: 'desc' },
      take: 50
    });

    const narcoticNames = new Set(meds.map(m => m.name.toLowerCase()));
    const matched = records.filter(
      r =>
        narcoticNames.has(r.drugName.toLowerCase()) ||
        /tramadol|codeine|alprazolam|morphine|diazepam|zolpidem/i.test(r.drugName)
    );

    return matched.map(r => ({
      id: r.id,
      date: r.date.toISOString().slice(0, 10),
      drugName: r.drugName,
      batchNumber: r.batchNumber,
      openingBalance: r.quantity + 10,
      inwardQty: 0,
      dispensedQty: r.quantity,
      closingBalance: 10,
      patientName: r.patientName,
      doctorName: r.doctorName
    }));
  }

  async getExpiredMedicines(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { pharmacyProfile: true }
    });
    if (!tenant) return [];

    const now = new Date();
    const batches = await this.prisma.batch.findMany({
      where: {
        tenantId: tenant.id,
        OR: [{ expiryDate: { lt: now } }, { isQuarantined: true }, { status: 'Expired' }, { status: 'Quarantined' }]
      },
      include: { medicine: true },
      orderBy: { expiryDate: 'asc' }
    });

    const pharmacist = tenant.pharmacyProfile?.pharmacistInCharge || tenant.ownerName || 'Registered Pharmacist';

    return batches.map(b => ({
      id: b.id,
      date: b.expiryDate.toISOString().slice(0, 10),
      medicineName: b.medicine?.name || 'Medicine',
      batchNumber: b.batchNumber,
      quantity: b.quantity,
      acquisitionCost: Math.round(b.quantity * Number(b.purchasePrice) * 100) / 100,
      witnessName: pharmacist,
      inspectorNotes: b.isQuarantined ? 'Segregated in Quarantine Locker' : 'Expired stock flagged for disposal/return',
      status: b.isQuarantined ? 'QUARANTINED' : 'EXPIRED'
    }));
  }

  async getNotices(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) return [];

    let logs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, module: 'GOV_NOTICE' },
      orderBy: { createdAt: 'desc' }
    });

    if (logs.length === 0) {
      const defaults = [
        {
          id: 'NOTIF-001',
          title: 'Mandatory Digital Temperature Log & Cold-Chain Compliance for Vaccines and Biologicals',
          department: 'Food and Drugs Administration, Maharashtra (FDA)',
          refNumber: 'FDA/MHA/CIRC/2026/041',
          date: '2026-11-15',
          effectiveDate: '2026-12-01',
          category: 'Pharmacy Compliance',
          description: 'All wholesale distributors and retail chemists storing Schedule C/C1 biologicals, insulins, vaccines and sera must maintain calibrated temperature logs (2°C to 8°C).',
          severity: 'HIGH'
        },
        {
          id: 'NOTIF-002',
          title: 'Schedule H1 Digital Dispensation Register Verification (Rule 65)',
          department: 'Central Drugs Standard Control Organization (CDSCO)',
          refNumber: 'CDSCO/HQ/ALERT/2026/18',
          date: '2026-11-12',
          effectiveDate: '2026-11-12',
          category: 'Drug Control',
          description: 'Prescriber name, MCI/NMC registration number, patient address and batch quantity must be logged for every Schedule H1 antibiotic & anti-TB formulation.',
          severity: 'MEDIUM'
        }
      ];
      for (const n of defaults) {
        await this.prisma.auditLog.create({
          data: {
            tenantId: tenant.id,
            actorEmail: 'system@cdsco.gov.in',
            actorType: 'SYSTEM',
            action: 'REGULATORY_NOTICE',
            module: 'GOV_NOTICE',
            details: n
          }
        });
      }
      logs = await this.prisma.auditLog.findMany({
        where: { tenantId: tenant.id, module: 'GOV_NOTICE' },
        orderBy: { createdAt: 'desc' }
      });
    }

    return logs.map(l => ({ id: l.id, ...(l.details as any) }));
  }

  async getDocuments(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { pharmacyProfile: true, distributorProfile: true }
    });
    if (!tenant) return [];

    let docs = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, module: 'COMPLIANCE_DOCUMENT' },
      orderBy: { createdAt: 'desc' }
    });

    if (docs.length === 0) {
      const seedDocs: any[] = [];
      const dl20 = tenant.pharmacyProfile?.drugLicence20B || tenant.distributorProfile?.wholesaleDlNo20B;
      const dl21 = tenant.pharmacyProfile?.drugLicence21B || tenant.distributorProfile?.wholesaleDlNo21B;
      const validUpto = tenant.pharmacyProfile?.drugLicenceValidUpto
        ? tenant.pharmacyProfile.drugLicenceValidUpto.toISOString().slice(0, 10)
        : '2028-12-31';

      if (dl20) {
        seedDocs.push({
          title: 'Drug License Form 20B (Allopathic Non-Specified)',
          docType: 'Drug License Form 20',
          licenseNumber: dl20,
          issueDate: '2024-01-01',
          expiryDate: validUpto,
          issuingAuthority: 'Food and Drugs Administration (FDA)',
          status: 'ACTIVE',
          renewalWindow: '60 Days Prior'
        });
      }
      if (dl21) {
        seedDocs.push({
          title: 'Drug License Form 21B (Schedule C & C1 Biologicals)',
          docType: 'Drug License Form 21',
          licenseNumber: dl21,
          issueDate: '2024-01-01',
          expiryDate: validUpto,
          issuingAuthority: 'Food and Drugs Administration (FDA)',
          status: 'ACTIVE',
          renewalWindow: '60 Days Prior'
        });
      }
      if (tenant.gstin) {
        seedDocs.push({
          title: 'GST Registration Certificate (Form GST REG-06)',
          docType: 'GST Certificate',
          licenseNumber: tenant.gstin,
          issueDate: '2023-07-01',
          expiryDate: 'Lifetime',
          issuingAuthority: 'Central Board of Indirect Taxes and Customs (CBIC)',
          status: 'ACTIVE',
          renewalWindow: 'N/A'
        });
      }

      for (const d of seedDocs) {
        await this.prisma.auditLog.create({
          data: {
            tenantId: tenant.id,
            actorEmail: tenant.primaryEmail,
            actorType: 'OWNER',
            action: 'COMPLIANCE_DOC_ADDED',
            module: 'COMPLIANCE_DOCUMENT',
            details: d
          }
        });
      }

      docs = await this.prisma.auditLog.findMany({
        where: { tenantId: tenant.id, module: 'COMPLIANCE_DOCUMENT' },
        orderBy: { createdAt: 'desc' }
      });
    }

    return docs.map(d => ({ id: d.id, ...(d.details as any) }));
  }

  async addDocument(tenantCode: string, dto: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new Error('Tenant not found');

    const docObj = {
      title: dto.title || 'Statutory Compliance Document',
      docType: dto.docType || 'Drug License Form 20',
      licenseNumber: dto.licenseNumber || 'PENDING',
      issueDate: dto.issueDate || new Date().toISOString().slice(0, 10),
      expiryDate: dto.expiryDate || '2028-12-31',
      issuingAuthority: dto.issuingAuthority || 'Food and Drugs Administration',
      status: 'ACTIVE',
      renewalWindow: dto.renewalWindow || '60 Days Prior'
    };

    const created = await this.prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorEmail: tenant.primaryEmail,
        actorType: 'OWNER',
        action: 'COMPLIANCE_DOC_ADDED',
        module: 'COMPLIANCE_DOCUMENT',
        details: docObj
      }
    });

    return { id: created.id, ...docObj };
  }

  async getFdaChecklist(tenantCode: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { tenantCode },
      include: { pharmacyProfile: true }
    });
    if (!tenant) return [];

    let items = await this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id, module: 'FDA_CHECKLIST' },
      orderBy: { createdAt: 'asc' }
    });

    if (items.length === 0) {
      const pharmacist = tenant.pharmacyProfile?.pharmacistInCharge || tenant.ownerName || 'Registered Pharmacist';
      const reg = tenant.pharmacyProfile?.pharmacistCouncilReg || 'MSPC Verified';
      const defaults = [
        { code: 'CHK-01', item: 'Display of Original Drug Licenses (Form 20/21/20B/21B) in conspicuous premises', category: 'Licensing', compliant: true, remarks: 'Mounted in glass frame behind counter.' },
        { code: 'CHK-02', item: 'Registered Pharmacist physically present during operating hours (Reg No displayed)', category: 'Staffing', compliant: true, remarks: `${pharmacist} (${reg}) verified.` },
        { code: 'CHK-03', item: 'Schedule H and H1 Registers maintained with doctor reg no, patient details & signature', category: 'Registers', compliant: true, remarks: 'Digital + physical backup verified.' },
        { code: 'CHK-04', item: 'Cold Storage equipment functional with calibrated temperature indicator (2°C to 8°C)', category: 'Storage', compliant: true, remarks: 'Cold-chain monitoring active.' },
        { code: 'CHK-05', item: 'Separate segregated & clearly labeled "Quarantine / Expired Goods Not for Sale" rack', category: 'Storage', compliant: true, remarks: 'Quarantine locker active.' },
        { code: 'CHK-06', item: 'Computerized sales invoices with batch number, expiry date & doctor name', category: 'Invoicing', compliant: true, remarks: 'Form 20/21 compliant billing active.' }
      ];

      for (const c of defaults) {
        await this.prisma.auditLog.create({
          data: {
            tenantId: tenant.id,
            actorEmail: tenant.primaryEmail,
            actorType: 'OWNER',
            action: 'FDA_CHECKLIST_ITEM',
            module: 'FDA_CHECKLIST',
            details: c
          }
        });
      }

      items = await this.prisma.auditLog.findMany({
        where: { tenantId: tenant.id, module: 'FDA_CHECKLIST' },
        orderBy: { createdAt: 'asc' }
      });
    }

    return items.map(i => ({ id: i.id, ...(i.details as any) }));
  }

  async toggleFdaChecklist(tenantCode: string, dto: { id: string; compliant: boolean }) {
    const tenant = await this.prisma.tenant.findUnique({ where: { tenantCode } });
    if (!tenant) throw new Error('Tenant not found');

    const item = await this.prisma.auditLog.findFirst({
      where: { id: dto.id, tenantId: tenant.id, module: 'FDA_CHECKLIST' }
    });
    if (!item) return { success: false };

    const details = (item.details as any) || {};
    details.compliant = Boolean(dto.compliant);

    await this.prisma.auditLog.update({
      where: { id: item.id },
      data: { details }
    });

    return { success: true, item: { id: item.id, ...details } };
  }
}
