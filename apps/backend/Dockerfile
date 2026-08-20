FROM node:22-slim AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/backend/package.json apps/backend/
RUN pnpm install --frozen-lockfile --filter @testflow/backend...
COPY packages/shared-types ./packages/shared-types
COPY apps/backend ./apps/backend
RUN pnpm --filter @testflow/shared-types build && pnpm --filter @testflow/backend build
ENV NODE_ENV=production
WORKDIR /repo/apps/backend
CMD ["node", "dist/main.js"]
