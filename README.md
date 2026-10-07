# Yatragunj (code name AutoRide) — auto-rickshaw booking for Nepalgunj

Users see the brand **Yatragunj** (यात्रागञ्ज); package names, folders and the database keep the code name `autoride`.

Monorepo (Turborepo + pnpm):

```
apps/
  api/            Express 5 + TypeScript API (REST /api/v1 + Socket.IO)  — see apps/api/README.md
  rider/          React Native (Expo) rider app                          — see apps/rider/README.md
  driver/         React Native (Expo) driver app                         — see apps/driver/README.md
  admin/          React + Vite + Tailwind admin panel                    — see apps/admin/README.md
packages/
  types/          shared enums, API types, error codes, socket event names
  api-client/     typed API functions, token refresh, realtime (Socket.IO) client
  i18n/           Nepali (default) + English strings
  mobile-ui/      shared React Native UI: buttons, map (OpenStreetMap), login screens
```

**Naming:** users see **Rider** (राइडर) = the auto driver and **Passenger** (यात्रु) = the customer.
In code, database and API the older names stay: `DRIVER` / `apps/driver` = rider,
`RIDER` / `apps/rider` = passenger. All user-facing words live in `packages/i18n`.

**Stack:** Express · TypeScript · PostgreSQL + PostGIS (Prisma) · Redis · BullMQ ·
Socket.IO · zod · JWT + phone OTP · S3-compatible storage · React Native (Expo) ·
React + Vite · MapLibre/OpenStreetMap · Docker Compose.

## Prerequisites

- Node 20+ (22 recommended), pnpm 10 (`npm i -g pnpm@10`)
- Docker Desktop (running)
- A phone with **Expo Go** (Play Store), on the same Wi-Fi as your PC

## First run

The database (Postgres + PostGIS) and file storage live on **Supabase**; only Redis runs in Docker.

```bash
pnpm install
pnpm infra:up                         # Redis
cp apps/api/.env.example apps/api/.env  # then fill in the Supabase URLs + S3 keys
pnpm --filter @autoride/types build && pnpm --filter @autoride/i18n build && pnpm --filter @autoride/api-client build
pnpm --filter @autoride/api prisma:deploy   # apply migrations to Supabase
pnpm --filter @autoride/api prisma:seed     # fare rules + test accounts (once)
pnpm --filter @autoride/api dev       # http://localhost:3000
```

Supabase setup (dashboard): **Storage → New bucket** `autoride-documents` (private), and
**Storage → Settings → S3 Connection → New access key** → put the pair in `S3_ACCESS_KEY` / `S3_SECRET_KEY`.

- Swagger: http://localhost:3000/docs · Health: http://localhost:3000/health/ready
- For phones: put your PC's Wi-Fi IP in `apps/rider/.env` and `apps/driver/.env` (`EXPO_PUBLIC_API_URL`).

## Seed accounts (OTP is always `123456` in dev)

| Who | Phone |
|---|---|
| Admin | 9800000000 |
| Riders | 9811111111, 9811111112, 9811111113 |
| Drivers (20, approved, with autos) | 9800000101 … 9800000120 |

## Testing a full ride with ONE phone

**As a rider** (simulated autos answer you):

```bash
pnpm --filter @autoride/api sim:drivers      # 20 autos wander, make offers, drive to you
pnpm --filter @autoride/rider dev            # scan the QR with Expo Go
```
Book near Dhamboji / BP Chowk → offers appear → Accept → watch the auto come →
it starts the trip itself and completes it.

**As a driver** (a simulated rider books near you):

```bash
pnpm --filter @autoride/driver dev           # log in as a driver, GO ONLINE
pnpm --filter @autoride/api sim:rider --near 98XXXXXXXX --repeat   # your driver phone number
```
A request pops up on your phone → Accept or counter → "I've arrived" → type the
**trip code printed in the terminal** → Start trip → End trip.

## Ratings, history, earnings, cancellations

- After **End trip**, both sides see a star rating card (once per trip; "Skip" is fine).
- Passenger app: clock icon (top right) → **My rides**. Rider app: chart icon → **Earnings**
  (7-day bars + every finished ride).
- Cancelling always asks **why**. Rules (`apps/api/src/modules/rides/cancellation.rules.ts`):
  - passenger: free before a rider accepts and for 2 min after; later = "late"
  - rider: any cancel after accepting counts against the rider, except
    "Passenger didn't come", which unlocks after waiting **5 min** at the pickup
  - 3 counted cancels in 24 h → a 30-minute break from booking / making offers
- Simulators cancel with no penalty, so test accounts never get stuck in a break.

## Deploy, load test, security

- **Deploying:** see [DEPLOY.md](DEPLOY.md) (VPS in Mumbai + Docker + Caddy HTTPS + Supabase + EAS APKs).
- **Load test:** `pnpm --filter @autoride/api load-test --riders 20 --passengers 30 --seconds 60`
  (boots the API in-process, cleans up after itself; results in `apps/api/load-test-report.md`).
- **CI:** `.github/workflows/ci.yml` — typecheck, unit tests, admin build, e2e against throwaway Postgres/Redis/S3.

## Payments and commission

- Passengers pay **Cash**, **eSewa** or **Khalti** (choose during the ride; "Pay" opens a secure page
  in the browser). The API always confirms with eSewa/Khalti's own API before marking anything paid.
- **Commission** (default 10%, per fare rule in admin → Fares) is charged on every completed ride.
- **Rider wallet** (Rider app → wallet icon): cash ride = commission owed (−); online-paid ride = full
  fare credited (+). Owing more than `RIDER_MAX_DUES_RUPEES` (Rs 1,000) blocks taking rides until the
  rider pays dues online, or an admin records cash (admin → People → rider → Wallet).
- `PAYMENTS_MODE=mock` (tests/offline): a built-in fake payment page. `gateway`: real eSewa/Khalti.
  - eSewa test server works out of the box (merchant `EPAYTEST`). Test login: eSewa ID `9711111111`,
    password `Nepal@123`, token `123456` (from eSewa's developer docs).
  - Khalti needs a sandbox key from https://test-admin.khalti.com in `KHALTI_SECRET_KEY` (until then
    Khalti shows the mock page). Test Khalti ID `9800000000`, MPIN `1111`, OTP `987654`.
  - Phones must reach `PUBLIC_BASE_URL` (eSewa/Khalti send the browser back there).

## Shared rides

- Passenger picks **Shared** at the price step: fixed price **per seat** (1–3 seats), no bargaining.
  Prices come from the "E-rickshaw shared" fare rule (admin → Fares; make it inactive to switch shared off).
- A rider can carry several shared passengers up to their auto's seats. A new shared passenger is only
  offered to an auto that has the seats, is ≤ 1.5 km from the pickup and is going the same way (≤ 50°).
  A rider with shared passengers gets no private requests (rules: `apps/api/src/modules/matching/shared.rules.ts`).
- Rider app shows a **Shared trip** screen: every passenger with their own next step (Arrived → code →
  Start → End) and "Collect Rs X from …" when someone gets off.
- Test with one phone: `pnpm --filter @autoride/api sim:rider --near <your rider phone> --shared` —
  two test passengers book shared rides 15 s apart going the same way.

## Safety and notifications

- **SOS** (red button during a ride, both apps): alerts the admin **SOS desk** (red banner on every
  admin page), and for passengers texts their **emergency contact** (Settings) a live tracking link.
  The sheet also has "Call Police (100)". Pressing again within 10 min = same alert.
- **Share trip** (passenger): sends a link like `http://<PUBLIC_BASE_URL>/t/<secret>` — a public live
  map page (first names + plate only, no phone numbers). Set `PUBLIC_BASE_URL` in `apps/api/.env`.
- **Push notifications**: new requests, offers, rider coming/arrived, cancellations, approval — in each
  person's language. Dev prints them in the API console (`PUSH_PROVIDER=mock`). Real pushes need
  `PUSH_PROVIDER=expo`, an EAS project (`npx eas init` in each app) and a development build —
  **Expo Go on Android cannot receive pushes**.

## Saved places, receipts, support

- **Saved places** (passenger): on the booking screen, put the pin on a spot and tap **Save as Home / Work**.
  From then on **Home**, **Work** and the last 5 destinations are one-tap chips in the pickup/drop steps.
  Settings → Saved places shows and removes them. API: `GET/PUT/DELETE /riders/me/places[/:kind]`.
- **Receipt** (passenger): after a completed ride ("View receipt") or by tapping a ride in **My rides**:
  route, distance, time, fare, payment method, rider and plate. **Share receipt** sends it as text.
- **Report a problem** (both apps): on any finished ride in My rides / Earnings → pick a category, describe
  it → a support ticket. Admin → **Support** lists tickets (open ones oldest first); **Reply** sends a push
  notification to the person and shows the answer under Settings → Help & support (`/support`).
  "Send, keep open" = "we're looking into it"; "Close without reply" for spam. One open ticket per ride
  per person (`apps/api/src/modules/support/`).

## Branding

The logo is drawn in code: `scripts/brand/logo.ts` (an e-rickshaw under a location pin, green/yellow).
`pnpm brand` regenerates every icon from it: app icons + Android adaptive/monochrome icons + splash for
both apps (passenger = green, rider = yellow), the login-screen logo, the admin favicon and the share-page
logo. Change colours or shapes there, run `pnpm brand`, rebuild the APKs.

## Admin panel

```bash
pnpm --filter @autoride/admin dev            # http://localhost:5173  (9800000000 / 123456)
```

- **Dashboard**: live rides, autos online, today's numbers, 7-day chart (click anything to drill in)
- **Rides**: filter by Live / Completed / Cancelled / No auto + dates; open a ride for map, timeline,
  offers, ratings — and **End this ride** for stuck rides (status `CANCELLED_BY_ADMIN`, nobody blamed)
- **People**: search by phone/name; a person's stats, late cancels, rides, ratings; **Block / Unblock**
  (blocked accounts are logged out at once)
- **Riders**: document review / approve / suspend (as before)
- **Fares**: edit prices in rupees with a live example; applies to new requests immediately
- **Insights**: cancellation reasons, top cancellers, who's on a break, lowest ratings, recent 1–2★ ratings

## Tests

```bash
pnpm --filter @autoride/api test        # unit tests (no Docker needed)
pnpm --filter @autoride/api test:e2e    # full flows against real DB/Redis/storage + sockets
```

Money is stored as integer **paisa** (Rs 1 = 100). Errors are always
`{ "error": { "code", "message", "details?", "requestId" } }`.
