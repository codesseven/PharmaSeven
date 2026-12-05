import { Controller, Get, Post, Body, Req, UseGuards, Inject } from '@nestjs/common';
import { SyncService } from './sync.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('api')
@UseGuards(TenantGuard)
export class SyncController {
  constructor(@Inject(SyncService) private readonly syncService: SyncService) {}

  @Public()
  @Get('sync/status')
  async getStatus() {
    return this.syncService.getSyncStatus();
  }

  @Public()
  @Get('sync/releases/latest')
  async getLatestRelease() {
    return this.syncService.getLatestDesktopRelease();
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

  @Public()
  @Get('database/status')
  async getDbStatus() {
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
}
