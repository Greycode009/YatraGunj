# Deploying AutoRide

One small server runs **Caddy** (HTTPS + admin panel) → **API** → **Redis** in Docker.
**Supabase** holds the database and uploaded files. Phones get the apps as APKs built by **EAS**.

```
phones ──HTTPS/WebSocket──► Caddy ──► API ──► Redis (on the server)
admin browser ──HTTPS─────► Caddy          └─► Supabase Postgres + Storage (Mumbai)
eSewa / Khalti ──return──►  Caddy ──► API
```

> **Put the server in the same region as Supabase (Mumbai, ap-south-1).** The load test showed a
> database round trip of ~285 ms from Nepal vs ~1–3 ms inside the same region — the difference
> between a 5-second and a 0.1-second booking.

---

## 0. What you need

| Thing | Where | Notes |
|---|---|---|
| A server | DigitalOcean / AWS Lightsail / Hetzner… in **Mumbai** | 2 vCPU, 2–4 GB RAM, Ubuntu 24.04 |
| A domain | any registrar (e.g. `.com.np` via Mercantile) | two names: `api.` and `admin.` |
| Supabase project | already set up | Mumbai region |
| Sparrow SMS | sparrowsms.com | token + approved sender id (login codes) |
| eSewa merchant | eSewa merchant onboarding | merchant code + secret key |
| Khalti merchant (optional) | admin.khalti.com | live secret key |
| Expo account | expo.dev | for EAS builds and push notifications |

## 1. Server

```bash
ssh root@YOUR-SERVER-IP
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh                 # Docker + Compose plugin
adduser autoride && usermod -aG docker autoride       # don't run things as root
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

DNS (at your domain registrar): two **A records** pointing to the server IP:
`api.your-domain` and `admin.your-domain`. Wait until `ping api.your-domain` shows the server IP.

## 2. Code + settings

```bash
su - autoride
git clone <your repo url> autoride && cd autoride
cp deploy/production.env.example .env.production
nano .env.production        # fill in EVERY <...>
```

The API **refuses to start** if a setting is unsafe for production (mock SMS/payments/push,
eSewa test mode, CORS `*`, …) and tells you which one.

## 3. Database (first time)

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production build
# create/upgrade tables
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm api pnpm exec prisma migrate deploy
# fare rules + your admin account (no test accounts in production)
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm -e ADMIN_PHONE=98XXXXXXXX api pnpm exec prisma db seed
```

Supabase Storage: make sure the bucket from `S3_BUCKET` exists and is **private**.

## 4. Start

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
docker compose -f docker-compose.prod.yml --env-file .env.production ps     # all "Up", api "healthy"
curl https://api.your-domain/health/ready                                    # {"status":"ok",...}
```

Open `https://admin.your-domain` and log in with `ADMIN_PHONE` (the code comes by SMS).
Caddy gets HTTPS certificates automatically on the first request.

## 5. Phone apps (APK)

```bash
npm i -g eas-cli && eas login
cd apps/rider && eas init        # once: links the app to your Expo project (needed for push)
cd ../driver  && eas init
```

Edit `apps/rider/eas.json` and `apps/driver/eas.json`: set `EXPO_PUBLIC_API_URL` to
`https://api.your-domain` in `preview` and `production`. Then:

```bash
cd apps/rider  && eas build -p android --profile preview      # APK to share for testing
cd apps/driver && eas build -p android --profile preview
```

EAS prints a download link — open it on the phone and install. For the Play Store use
`--profile production` (an `.aab`) and `eas submit -p android`.

Push notifications work in these builds (not in Expo Go). Upload your FCM key once:
`eas credentials` → Android → Push Notifications.

## 6. Updating

```bash
cd ~/autoride && git pull
docker compose -f docker-compose.prod.yml --env-file .env.production build
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm api pnpm exec prisma migrate deploy
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

The API shuts down gracefully (finishes requests, closes sockets) — phones reconnect by themselves.

## 7. Day-to-day

| Task | Command |
|---|---|
| Logs | `docker compose -f docker-compose.prod.yml logs -f api` |
| Restart | `docker compose -f docker-compose.prod.yml restart api` |
| Status | `docker compose -f docker-compose.prod.yml ps` |
| Health | `https://api.your-domain/health/ready` (point an uptime monitor at it, e.g. UptimeRobot) |

**Backups:** Supabase backs up the database daily (Pro plan: point-in-time recovery). Redis only
holds live/temporary data (GPS, matching, rate limits) — nothing to back up.

**Money checks:** payments that arrived twice for one ride are marked `needsRefund` — check the
Supabase table `payments` (`metadata->>'needsRefund' = 'true'`) weekly and refund them in the
eSewa/Khalti merchant panel.

## 8. Growing later

- **More traffic:** the API is stateless (sessions in Redis, Socket.IO uses the Redis adapter), so
  you can run several API containers — add them to `reverse_proxy` in `deploy/Caddyfile`.
- **Routing:** self-host OSRM with the Nepal map extract instead of the public demo server.
- **Monitoring:** ship the JSON logs to a log service (Better Stack, Grafana Cloud) and alert on
  `"🚨"` (SOS raised, SMS budget reached) and on 5xx responses.

## Checklist before real users

- [ ] Server in Mumbai, HTTPS working on both domains
- [ ] `.env.production` filled in; API starts without config errors
- [ ] Migrations applied, seed run with your `ADMIN_PHONE`
- [ ] SMS login works with a real phone
- [ ] eSewa live payment of Rs 10 works end to end (and Khalti if enabled)
- [ ] APKs built with the production API URL; push notifications arrive
- [ ] Fare rules and commission % checked in admin → Fares
- [ ] Uptime monitor on `/health/ready`
