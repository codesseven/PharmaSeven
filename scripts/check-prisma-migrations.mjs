// PHARMA SEVEN - CI/CD Non-Destructive Prisma Migration Safety Validator
// Blocks destructive SQL (DROP TABLE, DROP COLUMN, TRUNCATE, bare DELETE) unless explicitly approved.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const migrationsDir = path.join(root, 'backend', 'prisma', 'migrations');
const pgSchemaPath = path.join(root, 'backend', 'prisma', 'schema.prisma');
const sqliteSchemaPath = path.join(root, 'backend', 'prisma', 'schema.sqlite.prisma');

const FORBIDDEN_PATTERNS = [
  { name: 'DROP TABLE', re: /\bDROP\s+TABLE\b/i },
  { name: 'DROP COLUMN', re: /\bDROP\s+COLUMN\b/i },
  { name: 'TRUNCATE TABLE', re: /\bTRUNCATE\s+(TABLE\s+)?["`\w]/i },
  { name: 'UNFILTERED DELETE', re: /\bDELETE\s+FROM\s+["`\w]+(\s*;|\s*$)/im },
];

export function validateMigrations(targetDir = migrationsDir) {
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Migrations directory not found: ${targetDir}`);
  }
  const sqlFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.sql')) sqlFiles.push(full);
    }
  };
  walk(targetDir);

  const violations = [];
  for (const file of sqlFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('-- ALLOW_DESTRUCTIVE_MIGRATION')) continue;
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.re.test(content)) {
        violations.push({ file: path.relative(root, file), rule: rule.name });
      }
    }
  }

  return { checkedFiles: sqlFiles.length, violations };
}

function verifySchemaModelsAligned() {
  const pg = fs.readFileSync(pgSchemaPath, 'utf8');
  const sq = fs.readFileSync(sqliteSchemaPath, 'utf8');
  const extractModels = (src) =>
    Array.from(src.matchAll(/^model\s+([A-Za-z0-9_]+)\s*\{/gm)).map((m) => m[1]);
  const pgModels = extractModels(pg);
  const sqModels = extractModels(sq);
  const missing = pgModels.filter((m) => !sqModels.includes(m));
  if (missing.length > 0) {
    throw new Error(`SQLite schema out of sync with PostgreSQL schema! Missing models: ${missing.join(', ')}`);
  }
  return { pgCount: pgModels.length, sqliteCount: sqModels.length };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isCli) {
  const migResult = validateMigrations();
  if (migResult.violations.length > 0) {
    console.error('[MIGRATION-GUARD] FAILED — Destructive SQL detected:', migResult.violations);
    process.exit(1);
  }
  const syncResult = verifySchemaModelsAligned();
  console.log(`[MIGRATION-GUARD] PASSED — ${migResult.checkedFiles} SQL migration(s) safe, ${syncResult.pgCount} PostgreSQL/${syncResult.sqliteCount} SQLite models aligned.`);

  const backendDir = path.join(root, 'backend');
  const prismaBin = process.platform === 'win32'
    ? path.join(backendDir, 'node_modules', '.bin', 'prisma.cmd')
    : path.join(backendDir, 'node_modules', '.bin', 'prisma');
  const fallbackPgUrl = (process.env.DATABASE_URL || '').trim() || 'postgresql://validator:validator@127.0.0.1:5432/pharmaseven_validate';
  const fallbackSqliteUrl = (process.env.SQLITE_DATABASE_URL || '').trim() || 'file:./prisma/validator.db';
  const validateEnv = {
    ...process.env,
    DATABASE_URL: fallbackPgUrl,
    SQLITE_DATABASE_URL: fallbackSqliteUrl
  };

  const schemas = ['prisma/schema.prisma', 'prisma/schema.sqlite.prisma'];
  for (const schemaRel of schemas) {
    if (!fs.existsSync(path.join(backendDir, schemaRel))) continue;
    execFileSync(prismaBin, ['validate', `--schema=${schemaRel}`], {
      cwd: backendDir,
      env: validateEnv,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    });
  }
}
