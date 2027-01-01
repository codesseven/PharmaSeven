import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import {
  resolveDesktopDataRoot,
  resolveSqliteDbPath,
  ensureSqliteDatabaseReady,
  seedInitialDesktopIfEmpty
} from './sqlite-bootstrap';
import { ensureDefaultCatalogForActiveTenants } from '../data/catalogSeeder';

function stripInsensitiveMode(node: any): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) stripInsensitiveMode(item);
    return;
  }
  if ('mode' in node && node.mode === 'insensitive') {
    delete node.mode;
  }
  for (const key of Object.keys(node)) {
    stripInsensitiveMode(node[key]);
  }
}

function loadSqlitePrismaClientCtor(): any {
  const candidates = [
    '@prisma/sqlite-client',
    path.resolve(process.cwd(), 'node_modules', '@prisma', 'sqlite-client'),
    path.resolve(process.cwd(), 'backend', 'node_modules', '@prisma', 'sqlite-client'),
    path.resolve(__dirname, '..', '..', '..', 'node_modules', '@prisma', 'sqlite-client')
  ];
  for (const cand of candidates) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const mod = require(cand);
      if (mod && mod.PrismaClient) return mod.PrismaClient;
    } catch {
      // try next path
    }
  }
  throw new Error(`Unable to resolve generated @prisma/sqlite-client from: ${candidates.join(', ')}`);
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  static activeInstance: PrismaService | null = null;
  private _engineMode: 'postgres' | 'sqlite' = 'postgres';
  private _dataRoot: string = resolveDesktopDataRoot();
  private _sqliteDbPath: string = resolveSqliteDbPath(this._dataRoot);
  private _startupDiagnostics: any = null;

  constructor() {
    const forceSqlite =
      process.env.DB_TYPE === 'sqlite' ||
      process.env.PHARMA_DESKTOP_MODE === '1' ||
      !process.env.DATABASE_URL;

    if (!forceSqlite) {
      super();
      this._engineMode = 'postgres';
      PrismaService.activeInstance = this;
      return;
    }

    super({
      datasources: {
        db: { url: process.env.DATABASE_URL || 'postgresql://localhost:5432/pharmaseven_unused' }
      }
    });

    const dataRoot = resolveDesktopDataRoot();
    const dbFilePath = resolveSqliteDbPath(dataRoot);
    const sqliteUrl = `file:${dbFilePath}`;
    const prismaSqliteUrl = `${sqliteUrl}?connection_limit=1&socket_timeout=30`;
    process.env.SQLITE_DATABASE_URL = sqliteUrl;

    const bootDiag = ensureSqliteDatabaseReady(dbFilePath, dataRoot);
    const SqliteClient = loadSqlitePrismaClientCtor();
    const rawSqliteClient = new SqliteClient({
      datasources: { db: { url: prismaSqliteUrl } }
    });

    const extendedClient = rawSqliteClient.$extends({
      query: {
        $allModels: {
          async $allOperations({ args, query }: any) {
            if (args && args.where) stripInsensitiveMode(args.where);
            return query(args);
          }
        }
      }
    });

    // Attach NestJS lifecycle hooks & desktop metadata helpers on returned Prisma proxy
    Object.assign(extendedClient, {
      _engineMode: 'sqlite',
      _dataRoot: dataRoot,
      _sqliteDbPath: dbFilePath,
      _startupDiagnostics: bootDiag,
      getEngineMode: () => 'sqlite' as const,
      getDataRoot: () => dataRoot,
      getSqlitePath: () => dbFilePath,
      getStartupDiagnostics: () => bootDiag,
      onModuleInit: async () => {
        await rawSqliteClient.$connect();
        const seedRes = await seedInitialDesktopIfEmpty(extendedClient);
        bootDiag.initialSeedApplied = seedRes.seeded;
        try {
          await ensureDefaultCatalogForActiveTenants(extendedClient);
        } catch (catErr: any) {
          console.warn('[PRISMA-SQLITE] Non-fatal default catalog top-up warning:', catErr?.message || catErr);
        }
        console.log(`[PRISMA-SQLITE] Connected to local desktop SQLite database: ${dbFilePath}`);
      },
      onModuleDestroy: async () => {
        await rawSqliteClient.$disconnect();
      }
    });

    PrismaService.activeInstance = extendedClient as any;
    return extendedClient as any;
  }

  getEngineMode(): 'postgres' | 'sqlite' {
    return this._engineMode;
  }

  getDataRoot(): string {
    return this._dataRoot;
  }

  getSqlitePath(): string {
    return this._sqliteDbPath;
  }

  getStartupDiagnostics(): any {
    return this._startupDiagnostics || {
      dbFilePath: this._sqliteDbPath,
      integrityStatus: 'OK',
      recoveredFromBackup: false,
      recoveredInterruptions: 0,
      appliedMigrations: 0
    };
  }

  async onModuleInit() {
    await this.$connect();
    console.log('[PRISMA] Connected to PostgreSQL enterprise database.');
    // Defer catalog top-up so Render/Docker port bind & initial health checks settle cleanly with zero contention
    const seedTimer = setTimeout(() => {
      ensureDefaultCatalogForActiveTenants(this).catch((err: any) => {
        console.warn('[PRISMA] Non-fatal default catalog top-up warning:', err?.message || err);
      });
    }, 12000);
    seedTimer.unref();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
