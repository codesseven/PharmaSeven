// PHARMA SEVEN - RBAC-Enforced, Read-Only & Safe-Escalation AI Agent Tool Registry
// Strictly prevents raw SQL, shell access, filesystem access, and unauthorized financial/stock mutation.

import { Inject, Injectable, Optional } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from '../sync/sync.service';
import { OFFICIAL_SUPPORT_CHANNELS } from '../support/support-knowledge';

export interface AiToolActorContext {
  tenantDbId?: string | null;
  tenantCode?: string | null;
  userId?: string | null;
  userRole: string;
  userName?: string | null;
  userEmail?: string | null;
  businessType?: string | null;
  conversationId?: string | null;
}

export interface AiToolDefinition {
  name: string;
  description: string;
  allowedRoles: string[]; // Empty array = all authenticated roles
  requiresTenant: boolean;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface AiToolCallRecord {
  toolName: string;
  status: 'SUCCESS' | 'DENIED' | 'ERROR';
  summary: string;
  data?: any;
  durationMs: number;
}

const ROLE_ALL_TENANT_STAFF = [
  'Super Admin',
  'SUPER_ADMIN',
  'Owner',
  'Branch Manager',
  'Pharmacist',
  'Billing Staff',
  'Accountant',
  'Inventory Manager'
];

const ROLE_MANAGERS_ONLY = ['Super Admin', 'SUPER_ADMIN', 'Owner', 'Branch Manager'];
const ROLE_BILLING_LEADERSHIP = ['Super Admin', 'SUPER_ADMIN', 'Owner', 'Branch Manager', 'Accountant'];
const ROLE_INVENTORY_STAFF = ['Super Admin', 'SUPER_ADMIN', 'Owner', 'Branch Manager', 'Pharmacist', 'Inventory Manager'];

export const AI_TOOL_DEFINITIONS: AiToolDefinition[] = [
  {
    name: 'check_application_version',
    description: 'Check the installed PHARMA SEVEN application version and latest published cloud release notes.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_application_health',
    description: 'Check live backend database connectivity, DB engine mode, and service uptime health.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_license_status',
    description: 'Check the current store license status, expiry date, grace period days, and allowed devices.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: true,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_subscription_status',
    description: 'Check active subscription plan name, billing cycle, renewal status, and invoices count for the store.',
    allowedRoles: ROLE_BILLING_LEADERSHIP,
    requiresTenant: true,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_sync_status',
    description: 'Check cloud sync engine connectivity and desktop backup history state.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_pending_sync_records',
    description: 'Check count and status of pending or conflicted offline records waiting to sync.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_printer_and_scanner_status',
    description: 'Check barcode scanner USB/Bluetooth/Serial hardware detection and store printer receipt setup.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_tenant_configuration',
    description: 'Check authorized store profile setup (GSTIN, 20B/21B Drug License expiry, UPI ID, branch count) safely without secrets.',
    allowedRoles: ROLE_MANAGERS_ONLY,
    requiresTenant: true,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'check_inventory_alerts_summary',
    description: 'Check read-only summary counts of expired batches, near-expiry batches, and low stock items for this tenant.',
    allowedRoles: ROLE_INVENTORY_STAFF,
    requiresTenant: true,
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'guide_user_to_settings',
    description: 'Return exact navigation route/tab and step-by-step path to a PHARMA SEVEN module or settings section.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: {
      type: 'object',
      properties: {
        targetModule: {
          type: 'string',
          enum: [
            'pos',
            'sales',
            'purchase',
            'inventory',
            'medicines',
            'batches',
            'customers',
            'suppliers',
            'accounts',
            'reports',
            'compliance',
            'sync',
            'settings',
            'subscription',
            'admin'
          ]
        }
      },
      required: ['targetModule']
    }
  },
  {
    name: 'generate_troubleshooting_report',
    description: 'Compile a verified diagnostic troubleshooting snapshot (health, scanner, sync, license summary) for the user.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: {
      type: 'object',
      properties: {
        focusArea: { type: 'string' }
      }
    }
  },
  {
    name: 'create_support_ticket',
    description: 'Create an official escalated AISupportTicket and notify Support Desk when the user explicitly wants human help or an issue cannot be resolved automatically.',
    allowedRoles: ROLE_ALL_TENANT_STAFF,
    requiresTenant: false,
    parameters: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        issueDescription: { type: 'string' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
        errorDetails: { type: 'string' }
      },
      required: ['subject', 'issueDescription']
    }
  }
];

@Injectable()
export class AiToolsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(SyncService) private readonly syncService?: SyncService
  ) {}

  getAuthorizedToolDefinitions(userRole: string, hasTenant: boolean): AiToolDefinition[] {
    return AI_TOOL_DEFINITIONS.filter((t) => {
      if (t.requiresTenant && !hasTenant) return false;
      return t.allowedRoles.length === 0 || t.allowedRoles.includes(userRole);
    });
  }

  private async logExecution(
    actor: AiToolActorContext,
    toolName: string,
    input: any,
    status: 'SUCCESS' | 'DENIED' | 'ERROR',
    outputSummary: string,
    durationMs: number
  ) {
    try {
      await this.prisma.aIToolExecution.create({
        data: {
          conversationId: actor.conversationId || null,
          tenantId: actor.tenantDbId || null,
          userId: actor.userId || null,
          userRole: actor.userRole,
          toolName,
          inputJson: input || {},
          outputSummary: String(outputSummary || '').slice(0, 1800),
          status,
          durationMs
        }
      });
    } catch {
      // Audit write must never break tool output
    }
  }

  async executeTool(
    toolName: string,
    rawArgs: any,
    actor: AiToolActorContext
  ): Promise<AiToolCallRecord> {
    const start = Date.now();
    const def = AI_TOOL_DEFINITIONS.find((t) => t.name === toolName);
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

    if (!def) {
      const rec: AiToolCallRecord = {
        toolName,
        status: 'DENIED',
        summary: `Unknown tool '${toolName}' is not in the authorized PHARMA SEVEN tool registry.`,
        durationMs: Date.now() - start
      };
      await this.logExecution(actor, toolName, args, 'DENIED', rec.summary, rec.durationMs);
      return rec;
    }

    if (def.allowedRoles.length > 0 && !def.allowedRoles.includes(actor.userRole)) {
      const rec: AiToolCallRecord = {
        toolName,
        status: 'DENIED',
        summary: `Access denied: role '${actor.userRole}' does not have RBAC permission for '${toolName}'.`,
        durationMs: Date.now() - start
      };
      await this.logExecution(actor, toolName, args, 'DENIED', rec.summary, rec.durationMs);
      return rec;
    }

    if (def.requiresTenant && !actor.tenantDbId) {
      const rec: AiToolCallRecord = {
        toolName,
        status: 'DENIED',
        summary: `Tenant context required for '${toolName}'. User must be signed into an authorized store.`,
        durationMs: Date.now() - start
      };
      await this.logExecution(actor, toolName, args, 'DENIED', rec.summary, rec.durationMs);
      return rec;
    }

    try {
      let data: any = null;
      let summary = '';

      switch (toolName) {
        case 'check_application_version': {
          let pkgVersion = '1.0.0';
          try {
            const pkgPath = path.resolve(process.cwd(), 'package.json');
            if (fs.existsSync(pkgPath)) {
              const p = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
              if (p?.version) pkgVersion = p.version;
            }
          } catch {
            // Keep default
          }
          const latest = this.syncService ? await this.syncService.getLatestDesktopRelease() : null;
          data = {
            installedVersion: pkgVersion,
            latestVersion: latest?.version || pkgVersion,
            releaseTitle: latest?.title || 'PHARMA SEVEN Enterprise ERP',
            releaseDate: latest?.releaseDate || null
          };
          summary = `Installed v${data.installedVersion} | Latest Cloud Release: v${data.latestVersion} (${data.releaseTitle})`;
          break;
        }

        case 'check_application_health': {
          const dbInfo = this.syncService ? await this.syncService.getDatabaseStatus() : null;
          await this.prisma.tenant.count();
          data = {
            databaseConnected: true,
            engineMode: (this.prisma as any).getEngineMode ? (this.prisma as any).getEngineMode() : 'postgres',
            uptimeSeconds: Math.round(process.uptime()),
            dbInfo
          };
          summary = `Healthy • DB Engine: ${data.engineMode} • Uptime: ${data.uptimeSeconds}s`;
          break;
        }

        case 'check_license_status': {
          const lic = await this.prisma.license.findFirst({
            where: { tenantId: actor.tenantDbId! },
            include: { plan: { select: { planName: true, planCode: true, maxDevices: true, maxBranches: true } } },
            orderBy: { createdAt: 'desc' }
          });
          if (!lic) {
            data = { found: false };
            summary = 'No active license record found for this tenant.';
          } else {
            const daysRemaining = Math.ceil((new Date(lic.expiryDate).getTime() - Date.now()) / 86400000);
            data = {
              licenseKey: lic.licenseKey,
              status: lic.status,
              planName: lic.plan?.planName || lic.plan?.planCode || 'Standard',
              expiryDate: lic.expiryDate,
              daysRemaining,
              gracePeriodDays: lic.gracePeriodDays,
              maxDevices: lic.plan?.maxDevices || lic.maxDevices || 1
            };
            summary = `License ${lic.status} • Plan: ${data.planName} • ${daysRemaining} days left (Expires ${new Date(lic.expiryDate).toLocaleDateString('en-IN')})`;
          }
          break;
        }

        case 'check_subscription_status': {
          const sub = await this.prisma.subscription.findFirst({
            where: { tenantId: actor.tenantDbId! },
            include: { plan: { select: { planName: true, durationDays: true, priceInr: true } } },
            orderBy: { createdAt: 'desc' }
          });
          const payCount = await this.prisma.payment.count({ where: { tenantId: actor.tenantDbId! } });
          data = sub
            ? {
                status: sub.status,
                planName: sub.plan?.planName || sub.planCategory,
                durationDays: sub.plan?.durationDays || 365,
                endDate: sub.endDate,
                activeWorkspace: sub.activeWorkspace,
                recordedPayments: payCount
              }
            : { status: 'NO_SUBSCRIPTION_RECORD', recordedPayments: payCount };
          summary = sub
            ? `Subscription ${sub.status} (${data.planName}) • Ends: ${new Date(sub.endDate).toLocaleDateString('en-IN')}`
            : `No subscription record found (${payCount} recorded payments).`;
          break;
        }

        case 'check_sync_status': {
          const status = this.syncService ? await this.syncService.getSyncStatus() : { status: 'ONLINE' };
          let backups: any[] = [];
          try {
            backups = this.syncService ? this.syncService.listBackups() : [];
          } catch {
            backups = [];
          }
          data = { sync: status, backupCount: Array.isArray(backups) ? backups.length : 0 };
          summary = `Sync Engine Online • Local Verified Backups: ${data.backupCount}`;
          break;
        }

        case 'check_pending_sync_records': {
          const queue = this.syncService ? await this.syncService.listPersistentQueue().catch(() => []) : [];
          const list = Array.isArray(queue) ? queue : [];
          const pending = list.filter((i: any) => i.status === 'PENDING').length;
          const conflicted = list.filter((i: any) => i.status === 'CONFLICT' || i.status === 'FAILED').length;
          data = { totalQueued: list.length, pending, conflicted };
          summary = `Offline Sync Queue: ${pending} pending, ${conflicted} conflicted/failed (${list.length} total entries).`;
          break;
        }

        case 'check_printer_and_scanner_status': {
          const hw = this.syncService
            ? await this.syncService.getScannerHardwareStatus()
            : { supported: false, connected: false, count: 0, devices: [] };
          let storePrintConfig: any = null;
          if (actor.tenantDbId) {
            const pharm = await this.prisma.pharmacy.findUnique({ where: { tenantId: actor.tenantDbId } });
            if (pharm) {
              storePrintConfig = {
                hasThermalHeader: Boolean(pharm.thermalHeader),
                hasThermalFooter: Boolean(pharm.thermalFooter),
                hasUpiId: Boolean(pharm.upiId)
              };
            }
          }
          data = { scanner: hw, printerConfig: storePrintConfig };
          summary = hw.supported
            ? `Scanner Probe: ${hw.connected ? `READY (${hw.count} device(s))` : 'DISCONNECTED (0 external scanners detected)'}`
            : `Scanner probe runs on Windows hosts; browser HID wedge remains available.`;
          break;
        }

        case 'check_tenant_configuration': {
          const tenant = await this.prisma.tenant.findUnique({
            where: { id: actor.tenantDbId! },
            include: { pharmacyProfile: true, _count: { select: { branches: true, users: true } } }
          });
          if (!tenant) {
            summary = 'Store record not found.';
            data = { found: false };
          } else {
            data = {
              tenantCode: tenant.tenantCode,
              businessName: tenant.businessName,
              businessType: tenant.businessType,
              status: tenant.status,
              gstinConfigured: Boolean(tenant.gstin),
              drugLicence20B: tenant.pharmacyProfile?.drugLicence20B || 'Not Set',
              drugLicence21B: tenant.pharmacyProfile?.drugLicence21B || 'Not Set',
              branchesCount: tenant._count.branches,
              staffCount: tenant._count.users
            };
            summary = `${tenant.businessName} (${tenant.tenantCode}) • ${tenant.businessType} • ${tenant._count.branches} branches • GSTIN: ${tenant.gstin ? 'Set' : 'Missing'}`;
          }
          break;
        }

        case 'check_inventory_alerts_summary': {
          const now = new Date();
          const near90 = new Date(Date.now() + 90 * 86400000);
          const [medicinesCount, expiredCount, nearExpiryCount, lowStockBatches] = await Promise.all([
            this.prisma.medicine.count({ where: { tenantId: actor.tenantDbId! } }),
            this.prisma.batch.count({
              where: { tenantId: actor.tenantDbId!, quantity: { gt: 0 }, expiryDate: { lt: now } }
            }),
            this.prisma.batch.count({
              where: { tenantId: actor.tenantDbId!, quantity: { gt: 0 }, expiryDate: { gte: now, lte: near90 } }
            }),
            this.prisma.batch.count({
              where: { tenantId: actor.tenantDbId!, quantity: { gt: 0, lte: 10 } }
            })
          ]);
          data = { medicinesCount, expiredCount, nearExpiryCount, lowStockBatches };
          summary = `Catalog: ${medicinesCount} products • Expired Batches: ${expiredCount} • Near Expiry (<=90d): ${nearExpiryCount} • Low-Qty Batches (<=10): ${lowStockBatches}`;
          break;
        }

        case 'guide_user_to_settings': {
          const mod = String(args.targetModule || 'settings');
          const paths: Record<string, string> = {
            pos: 'Left Sidebar → POS Billing (or press F2 on Desktop .exe)',
            settings: 'Left Sidebar → Settings (configure Store Profile, GSTIN, Thermal 58mm/80mm vs A4 Printer, UPI)',
            sync: 'Left Sidebar → Sync Center (inspect Offline Queue, Sync Now, Manual Backups)',
            medicines: 'Left Sidebar → Medicine Master (Add products, General/Cosmetic Quick Presets, Barcode Stickers)',
            batches: 'Left Sidebar → Batch & Expiry (FEFO expiry tracking & Quarantine)',
            accounts: 'Left Sidebar → Accounts & GST (GSTR-1, GSTR-3B, HSN Summary, Ledgers)',
            subscription: 'Left Sidebar → Subscription & License (Activate License Key or Upgrade Plan)',
            admin: 'Left Sidebar → Admin Control Center (Staff RBAC, Branches, Security)'
          };
          data = { targetModule: mod, navigationPath: paths[mod] || `Left Sidebar → ${mod}` };
          summary = `Navigation Guide: ${data.navigationPath}`;
          break;
        }

        case 'generate_troubleshooting_report': {
          const focusArea = String(args.focusArea || 'General System Diagnostics');
          const [healthRes, syncPendingRes, hwRes] = await Promise.all([
            this.executeTool('check_application_health', {}, { ...actor }),
            this.executeTool('check_pending_sync_records', {}, { ...actor }),
            this.executeTool('check_printer_and_scanner_status', {}, { ...actor })
          ]);
          const licRes = actor.tenantDbId
            ? await this.executeTool('check_license_status', {}, { ...actor })
            : null;
          data = {
            generatedAt: new Date().toISOString(),
            focusArea,
            health: healthRes.data,
            pendingSync: syncPendingRes.data,
            hardware: hwRes.data,
            license: licRes?.data || null
          };
          summary = `Diagnostic Report (${focusArea}): DB=${healthRes.data?.databaseConnected ? 'OK' : 'WARN'} | PendingSync=${syncPendingRes.data?.pending ?? 0} | Scanner=${hwRes.data?.scanner?.connected ? 'READY' : 'OFFLINE'}${licRes ? ` | License=${licRes.data?.status || 'N/A'}` : ''}`;
          break;
        }

        case 'create_support_ticket': {
          const subject = String(args.subject || 'AI Support Escalation').trim().slice(0, 250);
          const issueDescription = String(args.issueDescription || '').trim();
          const priority = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(String(args.priority || '').toUpperCase())
            ? String(args.priority).toUpperCase()
            : 'HIGH';
          if (!issueDescription) {
            throw new Error('issueDescription is required to create a support ticket.');
          }
          const ticketNumber = `AITKT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
          const ticket = await this.prisma.aISupportTicket.create({
            data: {
              ticketNumber,
              tenantId: actor.tenantDbId || null,
              userId: actor.userId || null,
              conversationId: actor.conversationId || null,
              businessType: actor.businessType || null,
              contactName: actor.userName || 'Store User',
              contactEmail: actor.userEmail || null,
              subject,
              issueDescription,
              errorDetails: args.errorDetails ? String(args.errorDetails).slice(0, 2000) : null,
              priority,
              status: 'OPEN',
              resolutionHistory: [
                {
                  actor: 'PHARMA SEVEN AI Agent',
                  action: 'CREATED',
                  note: 'Ticket created via AI Technical Support Agent for human engineer review.',
                  timestamp: new Date().toISOString()
                }
              ]
            }
          });
          if (actor.tenantDbId) {
            await this.prisma.supportTicket
              .create({
                data: {
                  ticketNumber,
                  tenantId: actor.tenantDbId,
                  businessType: (actor.businessType as any) || 'RETAIL_PHARMACY',
                  contactPerson: [actor.userName, actor.userEmail].filter(Boolean).join(' | ').slice(0, 140),
                  subject,
                  priority,
                  status: 'OPEN',
                  messages: [{ sender: 'AI Assistant Escalation', text: issueDescription, timestamp: new Date().toISOString() }]
                }
              })
              .catch(() => {});
          }
          data = {
            ticketId: ticket.id,
            ticketNumber: ticket.ticketNumber,
            priority: ticket.priority,
            status: ticket.status,
            supportChannels: OFFICIAL_SUPPORT_CHANNELS
          };
          summary = `Created AISupportTicket ${ticketNumber} (${priority}, Status: OPEN).`;
          break;
        }
      }

      const rec: AiToolCallRecord = {
        toolName,
        status: 'SUCCESS',
        summary,
        data,
        durationMs: Date.now() - start
      };
      await this.logExecution(actor, toolName, args, 'SUCCESS', summary, rec.durationMs);
      return rec;
    } catch (err: any) {
      const rec: AiToolCallRecord = {
        toolName,
        status: 'ERROR',
        summary: `Tool execution failed: ${err?.message || 'Unexpected error'}`,
        durationMs: Date.now() - start
      };
      await this.logExecution(actor, toolName, args, 'ERROR', rec.summary, rec.durationMs);
      return rec;
    }
  }
}
