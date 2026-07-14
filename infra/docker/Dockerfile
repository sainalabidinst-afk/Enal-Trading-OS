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

RUN pnpm install --frozen-lockfile

FROM base AS runtime

ARG APP_DIR
ARG ENTRY_POINT
ENV APP_DIR=${APP_DIR}
ENV ENTRY_POINT=${ENTRY_POINT}
WORKDIR /app/${APP_DIR}

COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/${APP_DIR}/src ./src

EXPOSE 3000

CMD /app/${APP_DIR}/node_modules/.bin/tsx ${ENTRY_POINT}
