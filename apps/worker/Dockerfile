# Bulut çalıştırma worker'ı — Playwright resmi imajı (Chromium + bağımlılıklar hazır)
FROM mcr.microsoft.com/playwright:v1.48.2-noble AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /repo

# Bağımlılık katmanı (cache dostu)
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/locator-engine/package.json packages/locator-engine/
COPY packages/runner/package.json packages/runner/
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile --filter @testflow/worker...

# Kaynak + derleme
COPY packages ./packages
COPY apps/worker ./apps/worker
RUN pnpm --filter @testflow/shared-types build \
 && pnpm --filter @testflow/locator-engine build \
 && pnpm --filter @testflow/runner build \
 && pnpm --filter @testflow/worker build

ENV NODE_ENV=production
# Playwright imajında tarayıcılar /ms-playwright altında hazır — indirme yok
WORKDIR /repo/apps/worker
CMD ["node", "dist/main.js"]
