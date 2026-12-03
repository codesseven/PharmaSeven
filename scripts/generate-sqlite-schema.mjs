// Generates SQLite-compatible Prisma schema from PostgreSQL schema.prisma
// Outputs: backend/prisma/schema.sqlite.prisma
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const pgSchemaPath = path.join(root, 'backend', 'prisma', 'schema.prisma');
const sqliteSchemaPath = path.join(root, 'backend', 'prisma', 'schema.sqlite.prisma');

let raw = fs.readFileSync(pgSchemaPath, 'utf8');

// 1. Replace datasource provider and generator output
raw = raw.replace(
  /generator client \{[\s\S]*?\}/,
  `generator client {\n  provider = "prisma-client-js"\n  output   = "../node_modules/@prisma/sqlite-client"\n  binaryTargets = ["native", "windows"]\n}`
);

raw = raw.replace(
  /datasource db \{[\s\S]*?\}/,
  `datasource db {\n  provider = "sqlite"\n  url      = env("SQLITE_DATABASE_URL")\n}`
);

// 2. Extract enum names and their values cleanly
const enumNames = [];
const enumValues = new Set();
raw = raw.replace(/enum\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g, (_, name, body) => {
  enumNames.push(name);
  for (const line of body.split('\n')) {
    const val = line.replace(/\/\/.*$/, '').trim();
    if (val) enumValues.add(val);
  }
  return `// Enum ${name} mapped to String in SQLite`;
});

// 3. Replace Postgres-specific column annotations & Decimal/Enum types
raw = raw
  .replace(/@db\.Uuid/g, '')
  .replace(/@db\.VarChar\([^)]+\)/g, '')
  .replace(/@db\.Text/g, '')
  .replace(/@db\.Date/g, '')
  .replace(/@db\.Timestamptz(\([^)]+\))?/g, '')
  .replace(/@db\.Decimal\([^)]+\)/g, '')
  .replace(/\bDecimal\b/g, 'Float');

for (const enumName of enumNames) {
  const typeRe = new RegExp(`(\\s+)${enumName}(\\??)(\\s+)`, 'g');
  raw = raw.replace(typeRe, `$1String$2$3`);
}

for (const val of enumValues) {
  const defRe = new RegExp(`@default\\(${val}\\)`, 'g');
  raw = raw.replace(defRe, `@default("${val}")`);
}

// 4. Clean trailing spaces from removed @db.* attributes
raw = raw.replace(/[ \t]+\r?\n/g, '\n');

const header = `// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY\n// Generated from backend/prisma/schema.prisma via scripts/generate-sqlite-schema.mjs\n\n`;
fs.writeFileSync(sqliteSchemaPath, header + raw, 'utf8');
console.log('Generated SQLite Prisma schema at:', sqliteSchemaPath);
