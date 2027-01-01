import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as express from 'express';
import * as path from 'path';
import * as fs from 'fs';
import * as zlib from 'zlib';
import { startTrustedTimeBackgroundSync, getTrustedTimeStatus } from './common/utils/trusted-time';

// Rate Limiter Storage for Brute-Force Prevention on Sensitive Auth Routes
const rateLimitMap = new Map<string, { count: number; firstAttempt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_AUTH_ATTEMPTS = 15; // 15 attempts per minute per IP

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const serverInstance = app.getHttpAdapter().getInstance();
  serverInstance.use(express.json({ limit: '15mb' }));
  serverInstance.use(express.urlencoded({ limit: '15mb', extended: true }));

  // Non-blocking async Gzip response compression for API JSON payloads (> 2 KB) excluding SSE streams
  serverInstance.use((req: any, res: any, next: any) => {
    const acceptEnc = String(req.headers?.['accept-encoding'] || '');
    const p = String(req.path || '');
    if (!acceptEnc.includes('gzip') || p.includes('/api/sync/events') || p.includes('/stream')) {
      return next();
    }
    const origJson = res.json.bind(res);
    res.json = (body: any) => {
      if (res.statusCode === 204 || res.statusCode === 304 || res.headersSent) {
        return origJson(body);
      }
      let jsonStr = '';
      try {
        jsonStr = JSON.stringify(body);
      } catch {
        return origJson(body);
      }
      if (!jsonStr || jsonStr.length < 2048) {
        return origJson(body);
      }
      zlib.gzip(Buffer.from(jsonStr, 'utf8'), { level: 4 }, (err, gz) => {
        if (res.headersSent || res.writableEnded) return;
        if (err || !gz) {
          origJson(body);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(gz.length));
        res.end(gz);
      });
      return res;
    };
    next();
  });

  // 1. Enterprise OWASP Top 10 Security Headers + Trusted Network Time Response Headers
  startTrustedTimeBackgroundSync();
  serverInstance.use((req: any, res: any, next: any) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=*, microphone=(self)');
    if (String(req.path || '').startsWith('/api')) {
      const tStatus = getTrustedTimeStatus();
      res.setHeader('X-Trusted-Server-Epoch', String(tStatus.serverEpochMs));
      res.setHeader('X-Trusted-Server-Time-Utc', tStatus.serverTimeUtc);
      res.setHeader('X-Trusted-Time-Source', tStatus.source);
    }
    next();
  });

    // 2. Sensitive Authentication Route Rate Limiting (Brute-Force Shield + Bounded Memory Pruning)
    serverInstance.use((req: any, res: any, next: any) => {
      const sensitivePaths = [
        '/api/auth/login',
        '/api/auth/forgot-password',
        '/api/auth/reset-password',
        '/api/super-admin/auth/login',
        '/api/sub-admin/auth/login',
        '/api/tenant/login',
        '/api/tenant/register',
        '/api/tenant/verify-otp',
        '/api/tenant/register/verify-otp'
      ];
      const pathLower = (req.path || '').toLowerCase();
      const isSensitive = sensitivePaths.some(p => pathLower.startsWith(p));

      if (isSensitive && req.method === 'POST') {
        const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket?.remoteAddress || '127.0.0.1';
        const key = `${clientIp}:${pathLower}`;
        const now = Date.now();
        if (rateLimitMap.size > 2000) {
          for (const [k, v] of rateLimitMap.entries()) {
            if (now - v.firstAttempt > RATE_LIMIT_WINDOW_MS) rateLimitMap.delete(k);
          }
        }
        const record = rateLimitMap.get(key);

        if (!record || now - record.firstAttempt > RATE_LIMIT_WINDOW_MS) {
          rateLimitMap.set(key, { count: 1, firstAttempt: now });
        } else {
          record.count++;
          if (record.count > MAX_AUTH_ATTEMPTS) {
            const retryAfterSec = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - record.firstAttempt)) / 1000);
            res.setHeader('Retry-After', retryAfterSec);
            return res.status(429).json({
              statusCode: 429,
              error: 'TOO_MANY_REQUESTS',
              message: `Too many authentication attempts from this IP. Please wait ${retryAfterSec} seconds before retrying.`
            });
          }
        }
      }
      next();
    });

  // 3. CORS Configuration (Strict Whitelist in Production)
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
    : [
        'http://localhost:5173',
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:5000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:3001',
        'http://127.0.0.1:5000'
      ];

  app.enableCors((req: any, callback: (err: Error | null, options?: any) => void) => {
    const origin = String(req?.headers?.origin || '').trim();
    const requestHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim();
    let isSameOrigin = false;
    let isLoopbackDesktopOrigin = false;
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        if (requestHost) {
          isSameOrigin = parsedOrigin.host.toLowerCase() === requestHost.toLowerCase();
        }
        const originHost = parsedOrigin.hostname.toLowerCase();
        isLoopbackDesktopOrigin =
          (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:') &&
          (originHost === '127.0.0.1' || originHost === 'localhost' || originHost === '::1');
      } catch {
        isSameOrigin = false;
        isLoopbackDesktopOrigin = false;
      }
    }

    if (!origin || isSameOrigin || isLoopbackDesktopOrigin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      callback(null, {
        origin: true,
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        exposedHeaders: ['X-Trusted-Server-Epoch', 'X-Trusted-Server-Time-Utc', 'X-Trusted-Time-Source', 'Date'],
        credentials: true
      });
    } else {
      callback(new Error(`Origin '${origin}' rejected by PHARMA SEVEN production CORS policy.`), { origin: false });
    }
  });

  const candidateDists = [
    path.resolve(process.cwd(), 'client', 'dist'),
    path.resolve(process.cwd(), '..', 'client', 'dist'),
    path.resolve(__dirname, '..', '..', '..', 'client', 'dist'),
  ];
  const clientDist = candidateDists.find(p => fs.existsSync(p));
  if (clientDist) {
    const gzipStaticCache = new Map<string, { mime: string; gz: Buffer }>();
    const assetsRoot = path.resolve(clientDist, 'assets');
    const compressibleMimeByExt: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8'
    };

    // Pre-compressed immutable serving for hashed Vite /assets/* (shrinks ~2MB JS/CSS down ~75% & caches forever)
    serverInstance.use('/assets', (req: any, res: any, next: any) => {
      if (req.method !== 'GET') return next();
      const acceptEnc = String(req.headers?.['accept-encoding'] || '');
      const ext = path.extname(req.path || '').toLowerCase();
      const mime = compressibleMimeByExt[ext];
      if (!mime || !acceptEnc.includes('gzip')) {
        return next();
      }
      const rel = String(req.path || '').replace(/^\/+/, '');
      const absPath = path.resolve(assetsRoot, rel);
      if (!absPath.startsWith(assetsRoot + path.sep)) {
        return next();
      }
      const cached = gzipStaticCache.get(absPath);
      if (cached) {
        res.setHeader('Content-Type', cached.mime);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Content-Length', String(cached.gz.length));
        return res.end(cached.gz);
      }
      fs.readFile(absPath, (readErr, rawBuf) => {
        if (readErr || !rawBuf || res.headersSent) return next();
        zlib.gzip(rawBuf, { level: 6 }, (gzErr, gzBuf) => {
          if (res.headersSent) return;
          if (gzErr || !gzBuf) return next();
          if (gzipStaticCache.size < 80) {
            gzipStaticCache.set(absPath, { mime, gz: gzBuf });
          }
          res.setHeader('Content-Type', mime);
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          res.setHeader('Content-Length', String(gzBuf.length));
          res.end(gzBuf);
        });
      });
    });

    serverInstance.use(
      express.static(clientDist, {
        setHeaders: (res: any, filePath: string) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (path.basename(filePath).toLowerCase() === 'index.html') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        }
      })
    );
    serverInstance.use((req: any, res: any, next: any) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 5000;
  const isDesktopMode = process.env.PHARMA_DESKTOP_MODE === '1';
  const bindHost = isDesktopMode ? '127.0.0.1' : '0.0.0.0';

  if (isDesktopMode && process.env.PHARMASEVEN_INTERNAL_TOKEN) {
    serverInstance.use('/api/desktop', (req: any, res: any, next: any) => {
      const token = String(req.headers['x-desktop-token'] || '');
      if (token !== process.env.PHARMASEVEN_INTERNAL_TOKEN) {
        return res.status(403).json({ message: 'Forbidden: Desktop administrative service access requires valid internal desktop token.' });
      }
      next();
    });
  }

  app.enableShutdownHooks();
  const httpServer = await app.listen(PORT, bindHost);
  if (httpServer) {
    httpServer.keepAliveTimeout = 65000;
    httpServer.headersTimeout = 66000;
  }
  console.log(`========================================================================`);
  console.log(`PHARMA SEVEN – NESTJS PRODUCTION BACKEND LIVE ON ${bindHost}:${PORT}`);
  console.log(`Security: OWASP Headers + Brute-Force Rate Limiting${isDesktopMode ? ' + Loopback Isolation' : ''}`);
  console.log(`Database: ${process.env.DB_TYPE === 'sqlite' || isDesktopMode ? 'SQLite Embedded Local Engine (WAL)' : 'PostgreSQL (Prisma ORM) & SQLite Offline Sync'}`);
  console.log(`Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.`);
  console.log(`========================================================================`);
}
bootstrap();
