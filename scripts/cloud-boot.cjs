// PHARMA SEVEN - Zero-Shell Cloud Boot Script (Render / Railway / Koyeb / Docker)
// Automatically pushes Prisma schema and seeds initial workspace if database is empty, then boots NestJS + Web UI.

const { execSync, spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');

function runSync(cmd, cwd) {
  console.log(`[CLOUD-BOOT] Running: ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: process.env });
}

async function ensureDatabaseReady() {
  if (!process.env.DATABASE_URL) {
    console.error('[CLOUD-BOOT] FATAL: DATABASE_URL environment variable is not set.');
    process.exit(1);
  }

  if (process.env.USE_PRISMA_DB_PUSH === 'true') {
    runSync('npx prisma db push --skip-generate', backendDir);
  } else {
    try {
      runSync('npx prisma migrate deploy', backendDir);
    } catch {
      console.warn('[CLOUD-BOOT] prisma migrate deploy deferred/unbaselined; synchronizing schema via db push...');
      runSync('npx prisma db push --skip-generate', backendDir);
    }
  }

  const { PrismaClient } = require(path.join(backendDir, 'node_modules', '@prisma/client'));
  const prisma = new PrismaClient();
  try {
    const tenantCount = await prisma.tenant.count();
    const allowSeed = process.env.ENABLE_DEMO_SEED === 'true' || process.env.NODE_ENV !== 'production';
    if (tenantCount === 0 && allowSeed) {
      console.log('[CLOUD-BOOT] Empty database detected with seeding enabled. Seeding initial workspaces...');
      runSync('npx tsx prisma/seed.ts', backendDir);
    } else {
      console.log(`[CLOUD-BOOT] Existing database verified (${tenantCount} tenants). Skipping demo seed.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

(async () => {
  await ensureDatabaseReady();

  console.log('[CLOUD-BOOT] Starting PHARMA SEVEN Cloud Server (API + Web UI)...');
  const child = spawn(process.execPath, [path.join(backendDir, 'dist', 'src', 'main.js')], {
    cwd: backendDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: process.env.NODE_ENV || 'production',
      PORT: process.env.PORT || '5000'
    }
  });

  child.on('exit', (code) => process.exit(code ?? 0));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
  process.on('SIGINT', () => child.kill('SIGINT'));
})().catch((err) => {
  console.error('[CLOUD-BOOT] Startup error:', err);
  process.exit(1);
});
