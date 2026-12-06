import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  Inject,
  UnauthorizedException
} from '@nestjs/common';
import * as crypto from 'crypto';
import { UpdatesService } from './updates.service';
import { Public } from '../../common/decorators/public.decorator';
import { SuperAdminGuard } from '../../common/guards/superadmin.guard';

@Controller('api/updates')
export class UpdatesController {
  constructor(@Inject(UpdatesService) private readonly updatesService: UpdatesService) {}

  @Public()
  @Get('windows/public-key')
  getPublicKey() {
    return this.updatesService.getPublicKeyInfo();
  }

  @Public()
  @Get('windows/latest')
  async getLatestWindows(
    @Query('currentVersion') currentVersion?: string,
    @Query('channel') channel?: string,
    @Query('arch') arch?: string
  ) {
    return this.updatesService.getLatestWindowsRelease({ currentVersion, channel, arch });
  }

  @Public()
  @Get('windows/download/:version')
  async downloadVersion(@Param('version') version: string, @Req() req: any, @Res() res: any) {
    return this.updatesService.streamInstallerDownload(version, req, res);
  }

  @Public()
  @Get('windows/:version')
  async getVersionDetails(@Param('version') version: string, @Query('currentVersion') currentVersion?: string) {
    return this.updatesService.getReleaseByVersion(version, currentVersion);
  }

  @Public()
  @Post('windows/telemetry')
  async reportTelemetry(@Body() body: any) {
    return this.updatesService.recordTelemetry(body || {});
  }

  @Public()
  @Post('ci/publish')
  async ciPublishRelease(@Req() req: any, @Body() body: any) {
    const expectedSecret = String(process.env.CI_UPDATE_PUBLISH_SECRET || '').trim();
    const provided = String(req.headers['x-ci-publish-secret'] || '').trim();
    if (!expectedSecret || !provided) {
      throw new UnauthorizedException('CI_PUBLISH_UNAUTHORIZED: Missing CI_UPDATE_PUBLISH_SECRET configuration or header.');
    }
    const a = Buffer.from(expectedSecret, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('CI_PUBLISH_FORBIDDEN: Invalid CI publish secret.');
    }
    return this.updatesService.createOrPublishRelease(body || {}, 'github-actions-ci@codesseven.com');
  }

  @UseGuards(SuperAdminGuard)
  @Get('admin/overview')
  async getAdminOverview() {
    return this.updatesService.getAdminOverview();
  }

  @UseGuards(SuperAdminGuard)
  @Get('admin/releases')
  async getAdminReleases() {
    return this.updatesService.getAdminOverview();
  }

  @UseGuards(SuperAdminGuard)
  @Post('admin/releases')
  async createRelease(@Req() req: any, @Body() body: any) {
    return this.updatesService.createOrPublishRelease(body || {}, req.superAdmin?.email || 'admin@codesseven.com');
  }

  @UseGuards(SuperAdminGuard)
  @Patch('admin/releases/:id')
  async updateRelease(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.updatesService.updateRelease(id, body || {}, req.superAdmin?.email || 'admin@codesseven.com');
  }

  @UseGuards(SuperAdminGuard)
  @Post('admin/releases/:id/approve')
  async approveRelease(@Param('id') id: string, @Req() req: any) {
    return this.updatesService.approveRelease(id, req.superAdmin?.email || 'admin@codesseven.com');
  }

  @UseGuards(SuperAdminGuard)
  @Post('admin/releases/:id/rollback')
  async rollbackRelease(@Param('id') id: string, @Req() req: any, @Body() body: any) {
    return this.updatesService.rollbackToRelease(
      id,
      req.superAdmin?.email || 'admin@codesseven.com',
      String(body?.reason || 'Super Admin initiated production rollback')
    );
  }

  @UseGuards(SuperAdminGuard)
  @Delete('admin/releases/:id')
  async deleteRelease(@Param('id') id: string) {
    return this.updatesService.deleteRelease(id);
  }
}
