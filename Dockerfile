FROM node:20-alpine AS base

# Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages/*/package.json ./packages/
COPY apps/*/package.json ./apps/
COPY engines/*/package.json ./engines/
COPY services/*/package.json ./services/
COPY agents/*/package.json ./agents/
RUN corepack enable && pnpm install --frozen-lockfile

# Build
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# Production
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 enaltrading

COPY --from=builder --chown=enaltrading:nodejs /app/dist ./dist
COPY --from=builder --chown=enaltrading:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=enaltrading:nodejs /app/package.json ./package.json

USER enaltrading

EXPOSE 3000 3001 3002

CMD ["node", "dist/apps/api/src/index.js"]
