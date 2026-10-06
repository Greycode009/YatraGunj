# AutoRide API — production image.
# Build from the REPO ROOT (it needs the shared packages):
#   docker build -f apps/api/Dockerfile -t autoride-api .
#
# The image also contains the Prisma CLI and tsx, so the same image runs
#   migrations:  docker compose run --rm api pnpm exec prisma migrate deploy
#   first seed:  docker compose run --rm -e ADMIN_PHONE=98XXXXXXXX api pnpm exec prisma db seed

FROM node:22-slim AS build
# openssl: Prisma's query engine needs it
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

# 1) Dependencies first (cached until the lockfile changes)
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/types/package.json packages/types/
COPY packages/i18n/package.json packages/i18n/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter "@autoride/api..."

# 2) Source + build: shared packages -> Prisma client -> API
COPY packages/types packages/types
COPY packages/i18n packages/i18n
COPY apps/api apps/api
RUN pnpm --filter @autoride/types build \
 && pnpm --filter @autoride/i18n build \
 && pnpm --filter @autoride/api exec prisma generate \
 && pnpm --filter @autoride/api build

FROM node:22-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates tini && rm -rf /var/lib/apt/lists/*
RUN corepack enable
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build --chown=node:node /repo /repo
WORKDIR /repo/apps/api
# Never run as root inside the container.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# tini: forwards SIGTERM so the API shuts down gracefully (finishes requests, closes sockets)
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/server.js"]
