FROM node:20-alpine AS base

RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY turbo.json ./
COPY apps ./apps
COPY engines ./engines
COPY packages ./packages
COPY services ./services
COPY agents ./agents

FROM base AS build

RUN pnpm install --frozen-lockfile

ARG APP_NAME
WORKDIR /app
RUN pnpm turbo run build --filter=${APP_NAME}...

FROM base AS runtime

ARG APP_NAME
WORKDIR /app/${APP_NAME}

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/${APP_NAME}/dist ./dist

EXPOSE 3000

CMD ["node", "dist/index.js"]
