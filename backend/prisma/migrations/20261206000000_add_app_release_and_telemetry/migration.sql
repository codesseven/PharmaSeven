-- Non-destructive enterprise migration: AppRelease & ClientUpdateTelemetry tables
-- Preserves all existing tenant, billing, inventory, and accounting data.

CREATE TABLE IF NOT EXISTS "AppRelease" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appName" VARCHAR(80) NOT NULL DEFAULT 'PHARMA SEVEN',
    "version" VARCHAR(40) NOT NULL,
    "channel" VARCHAR(20) NOT NULL DEFAULT 'STABLE',
    "status" VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    "isActiveProduction" BOOLEAN NOT NULL DEFAULT false,
    "previousSupportedVersion" VARCHAR(40) NOT NULL DEFAULT '1.0.0',
    "minSupportedVersion" VARCHAR(40) NOT NULL DEFAULT '1.0.0',
    "releaseDate" VARCHAR(30) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "releaseNotesJson" JSONB,
    "changelog" JSONB,
    "downloadUrl" TEXT,
    "checksumSha256" VARCHAR(128),
    "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
    "signature" TEXT,
    "signatureAlgorithm" VARCHAR(40) NOT NULL DEFAULT 'Ed25519-SHA256',
    "signerKeyId" VARCHAR(80),
    "authenticodeThumbprint" VARCHAR(128),
    "mandatory" BOOLEAN NOT NULL DEFAULT false,
    "isRollbackTarget" BOOLEAN NOT NULL DEFAULT false,
    "publishedBy" VARCHAR(150) NOT NULL DEFAULT 'admin@codesseven.com',
    "approvedBy" VARCHAR(150),
    "approvedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppRelease_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AppRelease_version_key" ON "AppRelease"("version");
CREATE INDEX IF NOT EXISTS "AppRelease_channel_status_createdAt_idx" ON "AppRelease"("channel", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "AppRelease_isActiveProduction_idx" ON "AppRelease"("isActiveProduction");

CREATE TABLE IF NOT EXISTS "ClientUpdateTelemetry" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenantId" VARCHAR(80),
    "deviceId" VARCHAR(120) NOT NULL,
    "hostname" VARCHAR(120),
    "osVersion" VARCHAR(100),
    "fromVersion" VARCHAR(40) NOT NULL,
    "toVersion" VARCHAR(40) NOT NULL,
    "channel" VARCHAR(20) NOT NULL DEFAULT 'STABLE',
    "status" VARCHAR(40) NOT NULL,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "downloadResumed" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "reportedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientUpdateTelemetry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ClientUpdateTelemetry_toVersion_status_reportedAt_idx" ON "ClientUpdateTelemetry"("toVersion", "status", "reportedAt");
CREATE INDEX IF NOT EXISTS "ClientUpdateTelemetry_deviceId_reportedAt_idx" ON "ClientUpdateTelemetry"("deviceId", "reportedAt");
