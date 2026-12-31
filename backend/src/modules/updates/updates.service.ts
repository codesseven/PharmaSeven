import { Injectable, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from '../sync/sync.service';
import {
  buildCanonicalManifest,
  getOrInitSigningKeys,
  signCanonicalManifest,
  type CanonicalUpdateManifest
} from './manifest-signer';

export interface StructuredReleaseNotes {
  features: string[];
  fixes: string[];
  performance: string[];
  security: string[];
}

@Injectable()
export class UpdatesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SyncService) private readonly syncService: SyncService
  ) {}

  compareSemver(aStr: string, bStr: string): number {
    const parse = (v: string) =>
      String(v || '0.0.0')
        .replace(/^v/i, '')
        .split('.')
        .map((n) => parseInt(n.replace(/[^\d].*$/, ''), 10) || 0);
    const a = parse(aStr);
    const b = parse(bStr);
    for (let i = 0; i < 3; i++) {
      const av = a[i] || 0;
      const bv = b[i] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  validateSemver(version: string): string {
    const clean = String(version || '').replace(/^v/i, '').trim();
    if (!/^\d+\.\d+\.\d+$/.test(clean)) {
      throw new BadRequestException(`INVALID_SEMVER: Version "${version}" must follow MAJOR.MINOR.PATCH format (e.g. 1.1.0).`);
    }
    return clean;
  }

  private normalizeReleaseNotes(input: any, fallbackChangelog?: any): StructuredReleaseNotes {
    const cleanList = (arr: any) =>
      Array.isArray(arr)
        ? arr.map((s) => String(s || '').trim()).filter(Boolean)
        : typeof arr === 'string'
        ? arr
            .split(/\r?\n/)
            .map((s) => s.replace(/^[-*•]\s*/, '').trim())
            .filter(Boolean)
        : [];

    const features = cleanList(input?.features);
    const fixes = cleanList(input?.fixes);
    const performance = cleanList(input?.performance);
    const security = cleanList(input?.security);

    if (features.length + fixes.length + performance.length + security.length === 0) {
      const fb = cleanList(fallbackChangelog);
      if (fb.length > 0) {
        return { features: fb, fixes: [], performance: [], security: [] };
      }
      return {
        features: ['Cloud & Desktop ERP performance and stability release.'],
        fixes: [],
        performance: [],
        security: ['SHA-256 + Ed25519 signed update manifest verification.']
      };
    }

    return { features, fixes, performance, security };
  }

  private resolveLocalInstallerForVersion(version?: string): string | null {
    const clean = version ? String(version).replace(/^v/i, '').trim() : '';
    if (clean && !/^[a-zA-Z0-9._-]+$/.test(clean)) {
      return null;
    }
    const releaseDirs = [
      path.resolve(process.cwd(), 'release'),
      path.resolve(process.cwd(), '..', 'release'),
      path.resolve(__dirname, '..', '..', '..', '..', 'release')
    ];
    for (const dir of releaseDirs) {
      try {
        if (!fs.existsSync(dir)) continue;
        if (clean) {
          const exact = path.join(dir, `PharmaSeven_Setup_v${clean}.exe`);
          if (fs.existsSync(exact)) return exact;
        }
        const exes = fs
          .readdirSync(dir)
          .filter((f) => /^PharmaSeven_Setup_v.+\.exe$/i.test(f))
          .sort()
          .reverse();
        if (exes.length > 0 && !clean) return path.join(dir, exes[0]);
      } catch {
        // continue
      }
    }
    return null;
  }

  private computeFileSha256(filePath: string): { sha256: string; sizeBytes: number } {
    const buf = fs.readFileSync(filePath);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex').toLowerCase();
    return { sha256, sizeBytes: buf.length };
  }

  private async ensureBaselineReleaseExists() {
    const count = await this.prisma.appRelease.count().catch(() => 0);
    if (count > 0) return;

    const baseVer = '1.0.0';
    const localExe = this.resolveLocalInstallerForVersion(baseVer) || this.resolveLocalInstallerForVersion();
    let checksumSha256 = '';
    let fileSizeBytes = 0;
    let downloadUrl = '';
    if (localExe && fs.existsSync(localExe)) {
      const stats = this.computeFileSha256(localExe);
      checksumSha256 = stats.sha256;
      fileSizeBytes = stats.sizeBytes;
      downloadUrl = `/api/updates/windows/download/${baseVer}`;
    }

    const releaseNotes: StructuredReleaseNotes = {
      features: [
        'Smart POS Billing Terminal with fixed full-screen layout & F1–F12 shortcuts',
        'Sub-second multi-PC real-time synchronization & auto-reconnecting SSE',
        '24-Hour Encrypted Emergency Offline SQLite POS Vault'
      ],
      fixes: ['Hardened offline tax, GSTR compliance, and batch FEFO handling'],
      performance: ['Gzip API compression & client micro-caching (<25ms sync)'],
      security: ['Ed25519 signed update manifests & SHA-256 package integrity']
    };

    const manifest = buildCanonicalManifest({
      version: baseVer,
      channel: 'STABLE',
      previousSupportedVersion: '1.0.0',
      minSupportedVersion: '1.0.0',
      releaseDate: new Date().toISOString().split('T')[0],
      title: 'PHARMA SEVEN v1.0.0 Enterprise Initial Release',
      releaseNotes,
      downloadUrl,
      checksumSha256,
      fileSizeBytes,
      mandatory: false,
      isRollback: false
    });
    const signed = signCanonicalManifest(manifest);

    await this.prisma.appRelease
      .create({
        data: {
          version: baseVer,
          channel: 'STABLE',
          status: 'PUBLISHED',
          isActiveProduction: true,
          previousSupportedVersion: '1.0.0',
          minSupportedVersion: '1.0.0',
          releaseDate: manifest.releaseDate,
          title: manifest.title,
          releaseNotesJson: releaseNotes as any,
          changelog: [...releaseNotes.features, ...releaseNotes.fixes, ...releaseNotes.performance, ...releaseNotes.security] as any,
          downloadUrl,
          checksumSha256,
          fileSizeBytes,
          signature: signed.signature,
          signatureAlgorithm: signed.signatureAlgorithm,
          signerKeyId: signed.signerKeyId,
          mandatory: false,
          isRollbackTarget: false,
          publishedBy: 'system@codesseven.com',
          approvedBy: 'system@codesseven.com',
          approvedAt: new Date()
        }
      })
      .catch(() => null);
  }

  getPublicKeyInfo() {
    const keys = getOrInitSigningKeys();
    return {
      success: true,
      algorithm: 'Ed25519-SHA256',
      signerKeyId: keys.keyId,
      publicKeyPem: keys.publicKeyPem
    };
  }

  private formatSignedReleaseResponse(rec: any, currentVersion = '1.0.0') {
    const cleanVer = String(rec.version || '1.0.0').replace(/^v/i, '').trim();
    const localExe = this.resolveLocalInstallerForVersion(cleanVer);
    let downloadUrl = String(rec.downloadUrl || '').trim();
    let checksumSha256 = String(rec.checksumSha256 || '').toLowerCase().trim();
    let fileSizeBytes = Number(rec.fileSizeBytes || 0);

    if (!downloadUrl && localExe) {
      downloadUrl = `/api/updates/windows/download/${cleanVer}`;
    }
    if (localExe && (!checksumSha256 || !fileSizeBytes)) {
      const info = this.computeFileSha256(localExe);
      checksumSha256 = checksumSha256 || info.sha256;
      fileSizeBytes = fileSizeBytes || info.sizeBytes;
    }

    const releaseNotes = this.normalizeReleaseNotes(rec.releaseNotesJson, rec.changelog);
    const minSupported = String(rec.minSupportedVersion || '1.0.0').replace(/^v/i, '').trim();
    const forceUpgradeRequired = this.compareSemver(currentVersion, minSupported) < 0;
    const isNewer = this.compareSemver(cleanVer, currentVersion) > 0;
    const isRollback = Boolean(rec.isRollbackTarget && rec.isActiveProduction);
    const updateAvailable = isNewer || (isRollback && this.compareSemver(cleanVer, currentVersion) !== 0);
    const mandatory = Boolean(rec.mandatory || forceUpgradeRequired);

    const manifest: CanonicalUpdateManifest = buildCanonicalManifest({
      appName: rec.appName || 'PHARMA SEVEN',
      version: cleanVer,
      channel: rec.channel || 'STABLE',
      previousSupportedVersion: rec.previousSupportedVersion || '1.0.0',
      minSupportedVersion: minSupported,
      releaseDate: rec.releaseDate || new Date().toISOString().split('T')[0],
      title: rec.title || `PHARMA SEVEN v${cleanVer}`,
      releaseNotes,
      downloadUrl,
      checksumSha256,
      fileSizeBytes,
      mandatory,
      isRollback
    });
    const signed = signCanonicalManifest(manifest);
    const ota = this.syncService.getDesktopOtaManifest();

    return {
      success: true,
      appName: manifest.appName,
      version: cleanVer,
      latestVersion: cleanVer,
      currentVersion,
      previousSupportedVersion: manifest.previousSupportedVersion,
      minSupportedVersion: manifest.minSupportedVersion,
      channel: manifest.channel,
      status: rec.status || 'PUBLISHED',
      releaseDate: manifest.releaseDate,
      title: manifest.title,
      releaseNotes,
      features: [
        ...releaseNotes.features,
        ...releaseNotes.fixes,
        ...releaseNotes.performance,
        ...releaseNotes.security
      ],
      downloadUrl,
      checksumSha256,
      packageChecksum: checksumSha256,
      fileSizeBytes,
      mandatory,
      forceUpgradeRequired,
      isRollback,
      updateAvailable,
      signature: signed.signature,
      signatureAlgorithm: signed.signatureAlgorithm,
      signerKeyId: signed.signerKeyId,
      publicKeyPem: signed.publicKeyPem,
      authenticodeThumbprint: rec.authenticodeThumbprint || null,
      manifest: signed.manifest,
      webBundleHash: ota.webBundleHash || '',
      webBundleBuiltAtMs: ota.webBundleBuiltAtMs || 0,
      webBundleFileCount: ota.fileCount || 0,
      webBundleTotalBytes: ota.totalSizeBytes || 0
    };
  }

  async getLatestWindowsRelease(query: { currentVersion?: string; channel?: string; arch?: string } = {}) {
    await this.ensureBaselineReleaseExists();
    const channel = String(query.channel || 'STABLE').toUpperCase() === 'BETA' ? 'BETA' : 'STABLE';
    const currentVersion = String(query.currentVersion || '1.0.0').replace(/^v/i, '').trim() || '1.0.0';

    let active = await this.prisma.appRelease.findFirst({
      where: {
        channel,
        status: 'PUBLISHED',
        isActiveProduction: true
      },
      orderBy: [{ approvedAt: 'desc' }, { createdAt: 'desc' }]
    });

    if (!active) {
      active = await this.prisma.appRelease.findFirst({
        where: { channel, status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' }
      });
    }

    if (!active && channel === 'BETA') {
      active = await this.prisma.appRelease.findFirst({
        where: { channel: 'STABLE', status: 'PUBLISHED' },
        orderBy: [{ isActiveProduction: 'desc' }, { createdAt: 'desc' }]
      });
    }

    // If no newer DB record overrides, check sync service (which includes root package.json / GitHub release)
    const syncLatest = await this.syncService.getLatestDesktopRelease().catch(() => null);
    if (
      active &&
      syncLatest &&
      !active.isRollbackTarget &&
      channel === 'STABLE' &&
      this.compareSemver(String(syncLatest.version || '1.0.0'), active.version) > 0
    ) {
      const ghRec = {
        appName: 'PHARMA SEVEN',
        version: syncLatest.version,
        channel: 'STABLE',
        status: 'PUBLISHED',
        isActiveProduction: true,
        previousSupportedVersion: active.version,
        minSupportedVersion: active.minSupportedVersion || '1.0.0',
        releaseDate: syncLatest.releaseDate,
        title: syncLatest.title,
        releaseNotesJson: { features: syncLatest.features || [], fixes: [], performance: [], security: [] },
        downloadUrl: syncLatest.downloadUrl || '',
        checksumSha256: syncLatest.checksumSha256 || '',
        fileSizeBytes: syncLatest.fileSizeBytes || 0,
        mandatory: Boolean(syncLatest.mandatory),
        isRollbackTarget: false
      };
      return this.formatSignedReleaseResponse(ghRec, currentVersion);
    }

    if (!active) {
      return this.formatSignedReleaseResponse(
        {
          appName: 'PHARMA SEVEN',
          version: syncLatest?.version || '1.0.0',
          channel,
          status: 'PUBLISHED',
          isActiveProduction: true,
          previousSupportedVersion: '1.0.0',
          minSupportedVersion: '1.0.0',
          releaseDate: syncLatest?.releaseDate || new Date().toISOString().split('T')[0],
          title: syncLatest?.title || 'PHARMA SEVEN Enterprise',
          downloadUrl: syncLatest?.downloadUrl || '',
          checksumSha256: syncLatest?.checksumSha256 || '',
          fileSizeBytes: syncLatest?.fileSizeBytes || 0,
          mandatory: Boolean(syncLatest?.mandatory)
        },
        currentVersion
      );
    }

    return this.formatSignedReleaseResponse(active, currentVersion);
  }

  async getReleaseByVersion(versionRaw: string, currentVersion = '1.0.0') {
    await this.ensureBaselineReleaseExists();
    const cleanVer = this.validateSemver(versionRaw);
    const rec = await this.prisma.appRelease.findUnique({ where: { version: cleanVer } });
    if (!rec || rec.status === 'DRAFT' || rec.status === 'ARCHIVED') {
      throw new NotFoundException(`Release v${cleanVer} not found or not published.`);
    }
    return this.formatSignedReleaseResponse(rec, currentVersion);
  }

  async streamInstallerDownload(versionRaw: string, req: any, res: any) {
    await this.ensureBaselineReleaseExists();
    const cleanVer = this.validateSemver(versionRaw);
    const rec = await this.prisma.appRelease.findUnique({ where: { version: cleanVer } });
    if (!rec || rec.status === 'DRAFT' || rec.status === 'ARCHIVED') {
      throw new NotFoundException(`Installer release v${cleanVer} not found.`);
    }

    const localExe = this.resolveLocalInstallerForVersion(cleanVer);
    if (localExe && fs.existsSync(localExe)) {
      const { sha256, sizeBytes } = this.computeFileSha256(localExe);
      if (rec.checksumSha256 && /^[a-f0-9]{64}$/i.test(rec.checksumSha256) && rec.checksumSha256.toLowerCase() !== sha256) {
        throw new BadRequestException('CHECKSUM_VERIFICATION_FAILED: Hosted binary checksum mismatch.');
      }

      const fileName = path.basename(localExe);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Checksum-Sha256', sha256);
      res.setHeader('X-Release-Version', cleanVer);
      res.setHeader('Cache-Control', 'no-store');

      const rangeHeader = String(req.headers?.range || '');
      if (rangeHeader && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
        const start = parseInt(startStr, 10) || 0;
        const end = endStr ? Math.min(sizeBytes - 1, parseInt(endStr, 10)) : sizeBytes - 1;
        if (start >= sizeBytes || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${sizeBytes}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${sizeBytes}`);
        res.setHeader('Content-Length', String(chunkSize));
        return fs.createReadStream(localExe, { start, end }).pipe(res);
      }

      res.setHeader('Content-Length', String(sizeBytes));
      return fs.createReadStream(localExe).pipe(res);
    }

    const extUrl = String(rec.downloadUrl || '').trim();
    if (/^https:\/\//i.test(extUrl)) {
      return res.redirect(302, extUrl);
    }

    throw new NotFoundException(`Windows installer executable for v${cleanVer} is not hosted locally yet.`);
  }

  async recordTelemetry(dto: any) {
    const deviceId = String(dto.deviceId || 'UNKNOWN_DEVICE').slice(0, 120);
    const status = String(dto.status || 'CHECKING').toUpperCase().slice(0, 40);
    const entry = await this.prisma.clientUpdateTelemetry.create({
      data: {
        tenantId: dto.tenantId ? String(dto.tenantId).slice(0, 80) : null,
        deviceId,
        hostname: dto.hostname ? String(dto.hostname).slice(0, 120) : null,
        osVersion: dto.osVersion ? String(dto.osVersion).slice(0, 100) : null,
        fromVersion: String(dto.fromVersion || '1.0.0').replace(/^v/i, '').slice(0, 40),
        toVersion: String(dto.toVersion || '1.0.0').replace(/^v/i, '').slice(0, 40),
        channel: String(dto.channel || 'STABLE').toUpperCase().slice(0, 20),
        status,
        progressPercent: Math.min(100, Math.max(0, Number(dto.progressPercent || 0))),
        downloadResumed: Boolean(dto.downloadResumed),
        errorMessage: dto.errorMessage ? String(dto.errorMessage).slice(0, 1000) : null,
        durationMs: Math.max(0, Number(dto.durationMs || 0))
      }
    });

    if (['FAILED', 'ROLLED_BACK', 'BLOCKED_SIGNATURE', 'BLOCKED_CHECKSUM'].includes(status)) {
      await this.prisma.auditLog
        .create({
          data: {
            actorEmail: 'desktop-agent@pharmaseven.local',
            actorType: 'DESKTOP_UPDATER',
            action: `DESKTOP_UPDATE_${status}`,
            module: 'RELEASES',
            details: {
              deviceId,
              fromVersion: entry.fromVersion,
              toVersion: entry.toVersion,
              errorMessage: entry.errorMessage
            }
          }
        })
        .catch(() => null);
    }

    return { success: true, telemetryId: entry.id };
  }

  async getAdminOverview() {
    await this.ensureBaselineReleaseExists();
    const [releases, telemetryRows, recentAudits] = await Promise.all([
      this.prisma.appRelease.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.clientUpdateTelemetry.findMany({ orderBy: { reportedAt: 'desc' }, take: 100 }),
      this.prisma.auditLog.findMany({
        where: { module: 'RELEASES' },
        orderBy: { createdAt: 'desc' },
        take: 40
      })
    ]);

    const activeProd = releases.find((r) => r.isActiveProduction && r.channel === 'STABLE') || releases[0];
    const latestBeta = releases.find((r) => r.channel === 'BETA' && r.status === 'PUBLISHED') || null;
    const latestPending = releases.find((r) => r.status === 'PENDING_APPROVAL') || null;

    const counts = {
      totalReports: telemetryRows.length,
      installed: telemetryRows.filter((t) => t.status === 'INSTALLED').length,
      failed: telemetryRows.filter((t) => t.status === 'FAILED').length,
      rolledBack: telemetryRows.filter((t) => t.status === 'ROLLED_BACK').length,
      blockedSecurity: telemetryRows.filter((t) => t.status === 'BLOCKED_SIGNATURE' || t.status === 'BLOCKED_CHECKSUM').length,
      resumedDownloads: telemetryRows.filter((t) => t.downloadResumed).length
    };

    return {
      success: true,
      currentProductionVersion: activeProd ? `v${activeProd.version}` : 'v1.0.0',
      latestAvailableVersion: releases[0] ? `v${releases[0].version}` : 'v1.0.0',
      latestBetaVersion: latestBeta ? `v${latestBeta.version}` : null,
      minSupportedVersion: activeProd?.minSupportedVersion || '1.0.0',
      pendingApprovalCount: releases.filter((r) => r.status === 'PENDING_APPROVAL').length,
      latestPendingVersion: latestPending ? `v${latestPending.version}` : null,
      stats: counts,
      releases: releases.map((r) => ({
        ...r,
        versionLabel: `v${r.version}`,
        releaseNotes: this.normalizeReleaseNotes(r.releaseNotesJson, r.changelog),
        fileSizeMB: r.fileSizeBytes ? Number((r.fileSizeBytes / (1024 * 1024)).toFixed(1)) : 0
      })),
      telemetry: telemetryRows,
      auditLogs: recentAudits
    };
  }

  async createOrPublishRelease(dto: any, actorEmail = 'admin@codesseven.com') {
    await this.ensureBaselineReleaseExists();
    const version = this.validateSemver(dto.version);
    const channel = String(dto.channel || 'STABLE').toUpperCase() === 'BETA' ? 'BETA' : 'STABLE';
    const requiresApproval = Boolean(dto.requiresApproval);
    const status = requiresApproval ? 'PENDING_APPROVAL' : 'PUBLISHED';

    const previousProd = await this.prisma.appRelease.findFirst({
      where: { channel, isActiveProduction: true },
      orderBy: { createdAt: 'desc' }
    });

    const releaseNotes = this.normalizeReleaseNotes(dto.releaseNotes, dto.features || dto.changelog);
    const releaseDate = String(dto.releaseDate || new Date().toISOString().split('T')[0]);
    const minSupportedVersion = this.validateSemver(dto.minSupportedVersion || previousProd?.minSupportedVersion || '1.0.0');
    const previousSupportedVersion = String(dto.previousSupportedVersion || previousProd?.version || '1.0.0').replace(/^v/i, '');
    const checksumRaw = String(dto.checksumSha256 || '').trim().toLowerCase();
    if (checksumRaw && !/^[a-f0-9]{64}$/.test(checksumRaw)) {
      throw new BadRequestException('INVALID_CHECKSUM: checksumSha256 must be a valid 64-character SHA-256 hex digest.');
    }

    const downloadUrl = String(dto.downloadUrl || '').trim();
    const fileSizeBytes = Math.max(0, Number(dto.fileSizeBytes || 0));
    const title = String(dto.title || `PHARMA SEVEN v${version} Enterprise Release`).trim();
    const mandatory = Boolean(dto.mandatory);

    const manifest = buildCanonicalManifest({
      version,
      channel,
      previousSupportedVersion,
      minSupportedVersion,
      releaseDate,
      title,
      releaseNotes,
      downloadUrl,
      checksumSha256: checksumRaw,
      fileSizeBytes,
      mandatory,
      isRollback: false
    });
    const signed = signCanonicalManifest(manifest);

    if (!requiresApproval) {
      await this.prisma.appRelease.updateMany({
        where: { channel, isActiveProduction: true },
        data: { isActiveProduction: false }
      });
    }

    const flatChangelog = [
      ...releaseNotes.features,
      ...releaseNotes.fixes,
      ...releaseNotes.performance,
      ...releaseNotes.security
    ];

    const release = await this.prisma.appRelease.upsert({
      where: { version },
      update: {
        channel,
        status,
        isActiveProduction: !requiresApproval,
        previousSupportedVersion,
        minSupportedVersion,
        releaseDate,
        title,
        releaseNotesJson: releaseNotes as any,
        changelog: flatChangelog as any,
        downloadUrl,
        checksumSha256: checksumRaw,
        fileSizeBytes,
        signature: signed.signature,
        signatureAlgorithm: signed.signatureAlgorithm,
        signerKeyId: signed.signerKeyId,
        authenticodeThumbprint: dto.authenticodeThumbprint ? String(dto.authenticodeThumbprint) : null,
        mandatory,
        isRollbackTarget: false,
        publishedBy: actorEmail,
        approvedBy: requiresApproval ? null : actorEmail,
        approvedAt: requiresApproval ? null : new Date()
      },
      create: {
        version,
        channel,
        status,
        isActiveProduction: !requiresApproval,
        previousSupportedVersion,
        minSupportedVersion,
        releaseDate,
        title,
        releaseNotesJson: releaseNotes as any,
        changelog: flatChangelog as any,
        downloadUrl,
        checksumSha256: checksumRaw,
        fileSizeBytes,
        signature: signed.signature,
        signatureAlgorithm: signed.signatureAlgorithm,
        signerKeyId: signed.signerKeyId,
        authenticodeThumbprint: dto.authenticodeThumbprint ? String(dto.authenticodeThumbprint) : null,
        mandatory,
        isRollbackTarget: false,
        publishedBy: actorEmail,
        approvedBy: requiresApproval ? null : actorEmail,
        approvedAt: requiresApproval ? null : new Date()
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorEmail,
        actorType: 'ROOT_SUPER_ADMIN',
        action: requiresApproval ? 'PLATFORM_RELEASE_STAGED' : 'PLATFORM_RELEASE_PUBLISHED',
        module: 'RELEASES',
        details: {
          version,
          channel,
          status,
          mandatory,
          minSupportedVersion,
          checksumSha256: checksumRaw,
          signerKeyId: signed.signerKeyId
        }
      }
    });

    return {
      success: true,
      message: requiresApproval
        ? `Release v${version} (${channel}) staged for Super Admin approval.`
        : `Release v${version} (${channel}) signed & published live!`,
      release,
      signedManifest: signed.manifest,
      signature: signed.signature
    };
  }

  async approveRelease(id: string, actorEmail = 'admin@codesseven.com') {
    const existing = await this.prisma.appRelease.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Release record not found');

    await this.prisma.appRelease.updateMany({
      where: { channel: existing.channel, isActiveProduction: true },
      data: { isActiveProduction: false }
    });

    const releaseNotes = this.normalizeReleaseNotes(existing.releaseNotesJson, existing.changelog);
    const manifest = buildCanonicalManifest({
      version: existing.version,
      channel: existing.channel,
      previousSupportedVersion: existing.previousSupportedVersion,
      minSupportedVersion: existing.minSupportedVersion,
      releaseDate: existing.releaseDate,
      title: existing.title,
      releaseNotes,
      downloadUrl: existing.downloadUrl || '',
      checksumSha256: existing.checksumSha256 || '',
      fileSizeBytes: existing.fileSizeBytes,
      mandatory: existing.mandatory,
      isRollback: false
    });
    const signed = signCanonicalManifest(manifest);

    const updated = await this.prisma.appRelease.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        isActiveProduction: true,
        isRollbackTarget: false,
        signature: signed.signature,
        signerKeyId: signed.signerKeyId,
        approvedBy: actorEmail,
        approvedAt: new Date()
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorEmail,
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'PLATFORM_RELEASE_APPROVED',
        module: 'RELEASES',
        details: { releaseId: id, version: updated.version, channel: updated.channel }
      }
    });

    return { success: true, message: `Release v${updated.version} approved & live on production!`, release: updated };
  }

  async rollbackToRelease(id: string, actorEmail = 'admin@codesseven.com', reason = 'Super Admin rollback') {
    const target = await this.prisma.appRelease.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Target rollback release not found');

    const previousProd = await this.prisma.appRelease.findFirst({
      where: { channel: target.channel, isActiveProduction: true }
    });

    if (previousProd && previousProd.id !== target.id) {
      await this.prisma.appRelease.update({
        where: { id: previousProd.id },
        data: { isActiveProduction: false, status: 'ROLLED_BACK' }
      });
    }

    const releaseNotes = this.normalizeReleaseNotes(target.releaseNotesJson, target.changelog);
    const manifest = buildCanonicalManifest({
      version: target.version,
      channel: target.channel,
      previousSupportedVersion: target.previousSupportedVersion,
      minSupportedVersion: target.minSupportedVersion,
      releaseDate: target.releaseDate,
      title: target.title,
      releaseNotes,
      downloadUrl: target.downloadUrl || '',
      checksumSha256: target.checksumSha256 || '',
      fileSizeBytes: target.fileSizeBytes,
      mandatory: true,
      isRollback: true
    });
    const signed = signCanonicalManifest(manifest);

    const updated = await this.prisma.appRelease.update({
      where: { id: target.id },
      data: {
        status: 'PUBLISHED',
        isActiveProduction: true,
        isRollbackTarget: true,
        signature: signed.signature,
        signerKeyId: signed.signerKeyId,
        approvedBy: actorEmail,
        approvedAt: new Date()
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorEmail,
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'PLATFORM_RELEASE_ROLLBACK',
        module: 'RELEASES',
        details: {
          fromVersion: previousProd?.version || null,
          toVersion: updated.version,
          channel: updated.channel,
          reason
        }
      }
    });

    return {
      success: true,
      message: `Production rolled back safely to stable release v${updated.version}.`,
      release: updated
    };
  }

  async updateRelease(id: string, dto: any, actorEmail = 'admin@codesseven.com') {
    const existing = await this.prisma.appRelease.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Release not found');

    const releaseNotes =
      dto.releaseNotes !== undefined
        ? this.normalizeReleaseNotes(dto.releaseNotes)
        : this.normalizeReleaseNotes(existing.releaseNotesJson, dto.changelog || existing.changelog);

    const minSupported = dto.minSupportedVersion ? this.validateSemver(dto.minSupportedVersion) : existing.minSupportedVersion;
    const mandatory = dto.mandatory !== undefined ? Boolean(dto.mandatory) : existing.mandatory;
    const channel = dto.channel ? (String(dto.channel).toUpperCase() === 'BETA' ? 'BETA' : 'STABLE') : existing.channel;
    const title = dto.title !== undefined ? String(dto.title).trim() : existing.title;
    const downloadUrl = dto.downloadUrl !== undefined ? String(dto.downloadUrl).trim() : existing.downloadUrl || '';
    const checksumSha256 =
      dto.checksumSha256 !== undefined ? String(dto.checksumSha256).toLowerCase().trim() : existing.checksumSha256 || '';

    const manifest = buildCanonicalManifest({
      version: existing.version,
      channel,
      previousSupportedVersion: existing.previousSupportedVersion,
      minSupportedVersion: minSupported,
      releaseDate: existing.releaseDate,
      title,
      releaseNotes,
      downloadUrl,
      checksumSha256,
      fileSizeBytes: existing.fileSizeBytes,
      mandatory,
      isRollback: existing.isRollbackTarget
    });
    const signed = signCanonicalManifest(manifest);

    const updated = await this.prisma.appRelease.update({
      where: { id },
      data: {
        channel,
        minSupportedVersion: minSupported,
        mandatory,
        title,
        downloadUrl,
        checksumSha256,
        releaseNotesJson: releaseNotes as any,
        changelog: [...releaseNotes.features, ...releaseNotes.fixes, ...releaseNotes.performance, ...releaseNotes.security] as any,
        signature: signed.signature,
        signerKeyId: signed.signerKeyId
      }
    });

    await this.prisma.auditLog.create({
      data: {
        actorEmail,
        actorType: 'ROOT_SUPER_ADMIN',
        action: 'PLATFORM_RELEASE_UPDATED',
        module: 'RELEASES',
        details: { releaseId: id, version: updated.version, mandatory, minSupportedVersion: minSupported, channel }
      }
    });

    return { success: true, message: `Release v${updated.version} updated & re-signed.`, release: updated };
  }

  async deleteRelease(id: string) {
    const existing = await this.prisma.appRelease.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Release not found');
    if (existing.isActiveProduction) {
      throw new BadRequestException('CANNOT_DELETE_ACTIVE_RELEASE: Rollback production to another release first.');
    }
    await this.prisma.appRelease.delete({ where: { id } });
    return { success: true, message: `Release v${existing.version} archived & removed.` };
  }
}
