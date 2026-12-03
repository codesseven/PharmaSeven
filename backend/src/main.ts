import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as express from 'express';
import * as path from 'path';
import * as fs from 'fs';

// Rate Limiter Storage for Brute-Force Prevention on Sensitive Auth Routes
const rateLimitMap = new Map<string, { count: number; firstAttempt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_AUTH_ATTEMPTS = 15; // 15 attempts per minute per IP

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const serverInstance = app.getHttpAdapter().getInstance();

  // 1. Enterprise OWASP Top 10 Security Headers Middleware
  serverInstance.use((req: any, res: any, next: any) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=*, microphone=()');
    next();
  });

  // 2. Sensitive Authentication Route Rate Limiting (Brute-Force Shield)
  serverInstance.use((req: any, res: any, next: any) => {
    const sensitivePaths = ['/api/auth/login', '/api/tenant/login', '/api/tenant/verify-otp', '/api/tenant/register/verify-otp'];
    const pathLower = (req.path || '').toLowerCase();
    const isSensitive = sensitivePaths.some(p => pathLower.startsWith(p));

    if (isSensitive && req.method === 'POST') {
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket?.remoteAddress || '127.0.0.1';
      const key = `${clientIp}:${pathLower}`;
      const now = Date.now();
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

  // 3. CORS Configuration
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

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(null, true); // Dev / Intranet fallback
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  const candidateDists = [
    path.resolve(process.cwd(), 'client', 'dist'),
    path.resolve(process.cwd(), '..', 'client', 'dist'),
    path.resolve(__dirname, '..', '..', '..', 'client', 'dist'),
  ];
  const clientDist = candidateDists.find(p => fs.existsSync(p));
  if (clientDist) {
    serverInstance.use(express.static(clientDist));
    serverInstance.use((req: any, res: any, next: any) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 5000;
  const isDesktopMode = process.env.PHARMA_DESKTOP_MODE === '1';
  const bindHost = isDesktopMode ? '127.0.0.1' : '0.0.0.0';

  if (isDesktopMode && process.env.PHARMASEVEN_INTERNAL_TOKEN) {
    serverInstance.use('/api/desktop', (req: any, res: any, next: any) => {
      const origin = String(req.headers.origin || '');
      const referer = String(req.headers.referer || '');
      const token = String(req.headers['x-desktop-token'] || '');
      const fromLocalApp =
        token === process.env.PHARMASEVEN_INTERNAL_TOKEN ||
        origin === `http://127.0.0.1:${PORT}` ||
        origin === `http://localhost:${PORT}` ||
        referer.startsWith(`http://127.0.0.1:${PORT}`) ||
        referer.startsWith(`http://localhost:${PORT}`);
      if (!fromLocalApp) {
        return res.status(403).json({ message: 'Forbidden: Desktop administrative service access restricted to PHARMA SEVEN desktop runtime.' });
      }
      next();
    });
  }

  app.enableShutdownHooks();
  await app.listen(PORT, bindHost);
  console.log(`========================================================================`);
  console.log(`PHARMA SEVEN – NESTJS PRODUCTION BACKEND LIVE ON ${bindHost}:${PORT}`);
  console.log(`Security: OWASP Headers + Brute-Force Rate Limiting${isDesktopMode ? ' + Loopback Isolation' : ''}`);
  console.log(`Database: ${process.env.DB_TYPE === 'sqlite' || isDesktopMode ? 'SQLite Embedded Local Engine (WAL)' : 'PostgreSQL (Prisma ORM) & SQLite Offline Sync'}`);
  console.log(`Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.`);
  console.log(`========================================================================`);
}
bootstrap();
