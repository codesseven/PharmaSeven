FROM node:24-slim

WORKDIR /app

# OpenSSL required for Prisma PostgreSQL engine
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Install & build React Web Frontend (install via package.json so Linux native esbuild/rollup binaries resolve cleanly)
COPY client/package.json ./client/
RUN npm --prefix client install --include=dev --no-audit --no-fund
COPY scripts/write-client-build-meta.mjs ./scripts/write-client-build-meta.mjs
COPY client ./client
RUN npm --prefix client run build

# Install & build NestJS Backend + Prisma Client
COPY backend/package.json ./backend/
RUN npm --prefix backend install --include=dev --no-audit --no-fund
COPY backend ./backend
RUN npm --prefix backend run prisma:generate && npm --prefix backend run build

# Copy Cloud Boot Script & root package.json
COPY package.json ./
COPY scripts/cloud-boot.cjs ./scripts/cloud-boot.cjs

ENV NODE_ENV=production
ENV PORT=5000
ENV PHARMA_DATA_DIR=/var/lib/pharmaseven

RUN mkdir -p /var/lib/pharmaseven && chown -R node:node /app /var/lib/pharmaseven
USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=8s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/sync/database/status').then(r => r.json()).then(d => process.exit(d && d.databaseConnected ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "scripts/cloud-boot.cjs"]
