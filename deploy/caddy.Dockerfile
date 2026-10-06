# Caddy = HTTPS (automatic Let's Encrypt certificates) + reverse proxy for the API
# + the admin panel's static files. Build from the REPO ROOT:
#   docker build -f deploy/caddy.Dockerfile --build-arg VITE_API_URL=https://api.example.com .

FROM node:22-slim AS admin
RUN corepack enable
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/types/package.json packages/types/
COPY packages/i18n/package.json packages/i18n/
COPY packages/api-client/package.json packages/api-client/
COPY apps/admin/package.json apps/admin/
RUN pnpm install --frozen-lockfile --filter "@autoride/admin..."
COPY packages/types packages/types
COPY packages/i18n packages/i18n
COPY packages/api-client packages/api-client
COPY apps/admin apps/admin
# The admin panel talks to this API address (baked into the static files).
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
RUN test -n "$VITE_API_URL" || (echo "Pass --build-arg VITE_API_URL=https://api.your-domain" && exit 1)
RUN pnpm --filter @autoride/types build \
 && pnpm --filter @autoride/i18n build \
 && pnpm --filter @autoride/api-client build \
 && pnpm --filter @autoride/admin build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=admin /repo/apps/admin/dist /srv/admin
