-- PHARMA SEVEN - Additive Backward-Compatible Migration for Enterprise AI Assistant
-- Preserves all existing tables and legacy store_* data 100%.

-- CreateTable
CREATE TABLE IF NOT EXISTS "AIAgentConfiguration" (
    "id" UUID NOT NULL,
    "scopeKey" VARCHAR(80) NOT NULL DEFAULT 'GLOBAL',
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "activeProvider" VARCHAR(30) NOT NULL DEFAULT 'openai',
    "activeModel" VARCHAR(80) NOT NULL DEFAULT 'gpt-4o-mini',
    "fallbackProvidersJson" JSONB NOT NULL DEFAULT '["claude","gemini","gateway"]',
    "systemPrompt" TEXT,
    "defaultLanguage" VARCHAR(10) NOT NULL DEFAULT 'en',
    "voiceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "streamingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "attachmentsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 20,
    "dailyTokenCapPerTenant" INTEGER NOT NULL DEFAULT 250000,
    "rolePermissionsJson" JSONB NOT NULL DEFAULT '{}',
    "updatedBy" VARCHAR(150),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIAgentConfiguration_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIConversation" (
    "id" UUID NOT NULL,
    "tenantId" UUID,
    "userId" UUID,
    "ownerEmail" VARCHAR(255),
    "title" VARCHAR(200) NOT NULL DEFAULT 'New AI Support Chat',
    "businessType" VARCHAR(60),
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "lastMessageAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIMessage" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "userId" UUID,
    "role" VARCHAR(20) NOT NULL,
    "content" TEXT NOT NULL,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "provider" VARCHAR(40),
    "model" VARCHAR(80),
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DECIMAL(12,6) NOT NULL DEFAULT 0.000000,
    "attachmentsJson" JSONB NOT NULL DEFAULT '[]',
    "toolCallsJson" JSONB NOT NULL DEFAULT '[]',
    "ragCitationsJson" JSONB NOT NULL DEFAULT '[]',
    "isPartial" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIKnowledgeDocument" (
    "id" UUID NOT NULL,
    "tenantId" UUID,
    "title" VARCHAR(200) NOT NULL,
    "moduleTag" VARCHAR(80) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
    "sourceType" VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    "visibility" VARCHAR(30) NOT NULL DEFAULT 'TENANT_SAFE',
    "content" TEXT NOT NULL,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" VARCHAR(150),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIKnowledgeDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIKnowledgeChunk" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "keywords" TEXT NOT NULL DEFAULT '',
    "embeddingJson" JSONB,
    "tokenEstimate" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIKnowledgeChunk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AISupportTicket" (
    "id" UUID NOT NULL,
    "ticketNumber" VARCHAR(32) NOT NULL,
    "tenantId" UUID,
    "userId" UUID,
    "conversationId" UUID,
    "businessType" VARCHAR(60),
    "contactName" VARCHAR(150),
    "contactPhone" VARCHAR(30),
    "contactEmail" VARCHAR(255),
    "subject" VARCHAR(255) NOT NULL,
    "issueDescription" TEXT NOT NULL,
    "conversationSummary" TEXT,
    "errorDetails" TEXT,
    "attachmentsJson" JSONB NOT NULL DEFAULT '[]',
    "diagnosticsJson" JSONB NOT NULL DEFAULT '{}',
    "priority" VARCHAR(20) NOT NULL DEFAULT 'HIGH',
    "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    "assignedAdminEmail" VARCHAR(255),
    "resolutionHistory" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ,
    CONSTRAINT "AISupportTicket_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIToolExecution" (
    "id" UUID NOT NULL,
    "conversationId" UUID,
    "tenantId" UUID,
    "userId" UUID,
    "userRole" VARCHAR(50),
    "toolName" VARCHAR(100) NOT NULL,
    "inputJson" JSONB NOT NULL DEFAULT '{}',
    "outputSummary" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIToolExecution_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIUsageLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID,
    "userId" UUID,
    "conversationId" UUID,
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DECIMAL(12,6) NOT NULL DEFAULT 0.000000,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIUsageLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AIFeedback" (
    "id" UUID NOT NULL,
    "tenantId" UUID,
    "userId" UUID,
    "conversationId" UUID,
    "messageId" UUID NOT NULL,
    "rating" VARCHAR(20) NOT NULL,
    "comment" TEXT,
    "topic" VARCHAR(80),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIFeedback_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "AIAgentConfiguration_scopeKey_key" ON "AIAgentConfiguration"("scopeKey");
CREATE INDEX IF NOT EXISTS "AIConversation_tenantId_userId_isArchived_lastMessageAt_idx" ON "AIConversation"("tenantId", "userId", "isArchived", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "AIConversation_ownerEmail_idx" ON "AIConversation"("ownerEmail");
CREATE INDEX IF NOT EXISTS "AIMessage_conversationId_createdAt_idx" ON "AIMessage"("conversationId", "createdAt");
CREATE INDEX IF NOT EXISTS "AIKnowledgeDocument_tenantId_moduleTag_isApproved_isActive_idx" ON "AIKnowledgeDocument"("tenantId", "moduleTag", "isApproved", "isActive");
CREATE INDEX IF NOT EXISTS "AIKnowledgeChunk_documentId_idx" ON "AIKnowledgeChunk"("documentId");
CREATE UNIQUE INDEX IF NOT EXISTS "AIKnowledgeChunk_documentId_chunkIndex_key" ON "AIKnowledgeChunk"("documentId", "chunkIndex");
CREATE UNIQUE INDEX IF NOT EXISTS "AISupportTicket_ticketNumber_key" ON "AISupportTicket"("ticketNumber");
CREATE INDEX IF NOT EXISTS "AISupportTicket_tenantId_status_createdAt_idx" ON "AISupportTicket"("tenantId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "AISupportTicket_status_priority_idx" ON "AISupportTicket"("status", "priority");
CREATE INDEX IF NOT EXISTS "AIToolExecution_tenantId_toolName_createdAt_idx" ON "AIToolExecution"("tenantId", "toolName", "createdAt");
CREATE INDEX IF NOT EXISTS "AIToolExecution_status_idx" ON "AIToolExecution"("status");
CREATE INDEX IF NOT EXISTS "AIUsageLog_tenantId_createdAt_idx" ON "AIUsageLog"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "AIUsageLog_status_createdAt_idx" ON "AIUsageLog"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "AIFeedback_tenantId_rating_createdAt_idx" ON "AIFeedback"("tenantId", "rating", "createdAt");
CREATE INDEX IF NOT EXISTS "AIFeedback_messageId_idx" ON "AIFeedback"("messageId");

-- Safe idempotent Foreign Keys
DO $$ BEGIN
  ALTER TABLE "AIConversation" ADD CONSTRAINT "AIConversation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIConversation" ADD CONSTRAINT "AIConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIMessage" ADD CONSTRAINT "AIMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIMessage" ADD CONSTRAINT "AIMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIKnowledgeDocument" ADD CONSTRAINT "AIKnowledgeDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIKnowledgeChunk" ADD CONSTRAINT "AIKnowledgeChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "AIKnowledgeDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AISupportTicket" ADD CONSTRAINT "AISupportTicket_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AISupportTicket" ADD CONSTRAINT "AISupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AISupportTicket" ADD CONSTRAINT "AISupportTicket_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIToolExecution" ADD CONSTRAINT "AIToolExecution_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIToolExecution" ADD CONSTRAINT "AIToolExecution_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIFeedback" ADD CONSTRAINT "AIFeedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIFeedback" ADD CONSTRAINT "AIFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIFeedback" ADD CONSTRAINT "AIFeedback_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AIFeedback" ADD CONSTRAINT "AIFeedback_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AIMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
