import { Controller, Get, Post, Body, Query, Req, Res, UseGuards, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import { SyncService } from './sync.service';
import { RealtimeSyncService } from './realtime-sync.service';
import {
  MedvisionMigrationService,
  MedvisionUploadPayload,
  MedvisionBatchUploadPayload
} from './medvision-migration.service';
import { getTrustedIsoString, getTrustedTimeStatus, syncTrustedNetworkTime } from '../../common/utils/trusted-time';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('api')
@UseGuards(TenantGuard)
export class SyncController {
  constructor(
    @Inject(SyncService) private readonly syncService: SyncService,
    @Inject(MedvisionMigrationService) private readonly medvisionMigration: MedvisionMigrationService,
    @Inject(RealtimeSyncService) private readonly realtimeSync: RealtimeSyncService
  ) {}

  @Public()
  @Get('time/now')
  async getTrustedNow(@Query('refresh') refresh?: string) {
    if (refresh === '1') {
      await syncTrustedNetworkTime();
    }
    return getTrustedTimeStatus();
  }

  @Public()
  @Get('sync/status')
  async getStatus() {
    const base = await this.syncService.getSyncStatus();
    return {
      ...base,
      activeRealtimeStreams: this.realtimeSync.getActiveSubscriberCount()
    };
  }

  /**
   * Real-time multi-PC Server-Sent Events stream (zero-polling, sub-millisecond fan-out).
   * Authenticated via TenantGuard so each PC only receives events for its authorized tenant.
   */
  @Get('sync/events')
  async streamTenantEvents(@Req() req: any, @Res() res: any, @Query('sinceSeq') sinceSeqRaw?: string) {
    const keys: string[] = [];
    if (req.tenantDbId) keys.push(String(req.tenantDbId));
    if (req.tenantId) keys.push(String(req.tenantId));
    const hdr = req.headers?.['x-tenant-id'];
    if (hdr) keys.push(String(hdr));
    const sinceSeq = sinceSeqRaw !== undefined ? Number(sinceSeqRaw) : undefined;
    this.realtimeSync.subscribe(req, res, keys, sinceSeq);
  }

  /**
   * Instant delta catch-up endpoint for reconnecting PCs/devices.
   */
  @Get('sync/delta')
  async getDeltaSince(@Req() req: any, @Query('sinceSeq') sinceSeqRaw?: string) {
    const keys: string[] = [];
    if (req.tenantDbId) keys.push(String(req.tenantDbId));
    if (req.tenantId) keys.push(String(req.tenantId));
    const hdr = req.headers?.['x-tenant-id'];
    if (hdr) keys.push(String(hdr));
    const sinceSeq = Number(sinceSeqRaw || 0) || 0;
    return this.realtimeSync.getDeltaSince(keys, sinceSeq);
  }

  @Public()
  @Get('sync/releases/latest')
  async getLatestRelease() {
    return this.syncService.getLatestDesktopRelease();
  }

  @Public()
  @Get('sync/desktop-ota/manifest')
  async getDesktopOtaManifest() {
    return this.syncService.getDesktopOtaManifest();
  }

  @Public()
  @Get('sync/desktop-ota/file')
  async getDesktopOtaFile(@Query('path') relPath: string, @Res() res: any) {
    if (!relPath || !relPath.trim()) {
      throw new BadRequestException('path query parameter is required.');
    }
    const cleanPath = this.syncService.resolveDesktopOtaFilePath(relPath);
    if (!fs.existsSync(cleanPath)) {
      throw new NotFoundException('Requested OTA bundle asset not found.');
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(cleanPath);
  }

  @Public()
  @Get('sync/desktop-installer/latest')
  async downloadLatestLocalInstaller(@Res() res: any) {
    const exePath = this.syncService.resolveLocalDesktopInstallerPath();
    if (!exePath || !fs.existsSync(exePath)) {
      throw new NotFoundException('No local .exe setup installer hosted on this node.');
    }
    return res.download(exePath, exePath.split(/[/\\]/).pop());
  }

  @Get('sync/emergency-snapshot')
  async getEmergencySnapshot(@CurrentTenant() tenant: string) {
    return this.syncService.getEmergencySnapshot(tenant);
  }

  @Post('sync/push')
  async pushSync(@Req() req: any, @Body() body: any) {
    const tenantDbId = req.tenantDbId || body.tenantDbId || body.tenantId;
    return this.syncService.processSyncPush(body, tenantDbId);
  }

  @Post('sync/enqueue')
  async enqueueOffline(@Body() body: any) {
    return this.syncService.enqueuePersistentTransaction(
      body.recordType || 'INVOICE',
      body.entityId || '',
      body.payload || body,
      body.idempotencyKey
    );
  }

  @Get('sync/queue')
  async getQueue() {
    return this.syncService.listPersistentQueue();
  }

  @Post('sync/resolve-conflict')
  async resolveConflict(@Body() body: { idempotencyKey: string; resolution: 'KEEP_LOCAL' | 'KEEP_CLOUD' | 'RETRY' }) {
    return this.syncService.resolveConflict(body.idempotencyKey, body.resolution);
  }

  @Post('sync/flush-queue')
  async flushQueue(@Req() req: any, @Body() body?: { forceAcceptStockConflict?: boolean }) {
    const tenantDbId = req.tenantDbId || req.tenantId || req.user?.tenantId;
    return this.syncService.flushLocalQueueToCloud(tenantDbId, Boolean(body?.forceAcceptStockConflict));
  }

  @Post('sync/migrate/medvision/preview')
  async previewMedvision(@CurrentTenant() tenant: string, @Body() body: MedvisionUploadPayload) {
    return this.medvisionMigration.previewMedvisionUpload(tenant, body);
  }

  @Post('sync/migrate/medvision/commit')
  async commitMedvision(@CurrentTenant() tenant: string, @Req() req: any, @Body() body: MedvisionUploadPayload) {
    return this.medvisionMigration.commitMedvisionUpload(tenant, body, req?.user?.email);
  }

  @Post('sync/migrate/medvision/preview-batch')
  async previewMedvisionBatch(@CurrentTenant() tenant: string, @Body() body: MedvisionBatchUploadPayload) {
    return this.medvisionMigration.previewMedvisionBatch(tenant, body);
  }

  @Post('sync/migrate/medvision/commit-batch')
  async commitMedvisionBatch(@CurrentTenant() tenant: string, @Req() req: any, @Body() body: MedvisionBatchUploadPayload) {
    return this.medvisionMigration.commitMedvisionBatch(tenant, body, req?.user?.email);
  }

  @Get('sync/migrate/medvision/history')
  async getMedvisionHistory(@CurrentTenant() tenant: string) {
    return this.medvisionMigration.getMigrationHistory(tenant);
  }

  @Public()
  @Get('livez')
  getLivenessProbe() {
    return {
      ok: true,
      status: 'UP',
      service: 'pharmaseven-erp',
      uptimeSec: Math.round(process.uptime()),
      serverTimeUtc: getTrustedIsoString()
    };
  }

  @Public()
  @Get('database/status')
  async getDbStatus() {
    return this.syncService.getDatabaseStatus();
  }

  @Public()
  @Get('sync/database/status')
  async getSyncDbStatus() {
    return this.syncService.getDatabaseStatus();
  }

  @Public()
  @Get('health')
  async getHealthStatus() {
    return this.syncService.getDatabaseStatus();
  }

  @Public()
  @Get('desktop/health')
  async getDesktopHealth() {
    return this.syncService.getDatabaseStatus();
  }

  @Public()
  @Get('desktop/scanner-status')
  async getDesktopScannerStatus() {
    return this.syncService.getScannerHardwareStatus();
  }

  @Public()
  @Post('desktop/backup')
  async createDesktopBackup(@Body() body: { tag?: string; targetDir?: string }) {
    return this.syncService.createBackup(body?.tag || 'MANUAL', body?.targetDir);
  }

  @Public()
  @Get('desktop/backups')
  async listDesktopBackups() {
    return this.syncService.listBackups();
  }

  @Public()
  @Post('desktop/backup/verify')
  async verifyDesktopBackup(@Body() body: { filePath: string }) {
    return this.syncService.verifyBackup(body?.filePath);
  }

  @Get('desktop/backup/download')
  async downloadDesktopBackup(@Query('fileName') fileName: string, @Res() res: any) {
    if (!fileName || !fileName.trim()) {
      throw new BadRequestException('fileName is required.');
    }
    const cleanPath = this.syncService.resolveDownloadableBackupPath(fileName);
    if (!fs.existsSync(cleanPath)) {
      throw new NotFoundException('Requested backup snapshot file does not exist.');
    }
    return res.download(cleanPath, cleanPath.split(/[/\\]/).pop());
  }
}
