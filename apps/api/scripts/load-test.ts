/**
 * Load test: boots the real API in this process (same database, Redis and
 * background workers as `pnpm dev`) and sends realistic traffic for a while:
 *
 *   riders      every 2 s: a GPS batch (like the app in the background)
 *   passengers  estimate -> book -> check ride -> cancel -> repeat
 *   riders      look at their request list now and then
 *   admin       dashboard every 5 s
 *
 * Prints latency per endpoint (p50 / p95 / p99), throughput and errors, then
 * removes everything it created (test passengers + their rides).
 *
 *   pnpm --filter @autoride/api load-test [--riders 20] [--passengers 30] [--seconds 60]
 *
 * Not for production databases. Rate limits are raised and routing uses the
 * offline distance calculator so we don't hammer the public OSRM server.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ---- settings for the API under test (must be set BEFORE the app is imported)
Object.assign(process.env, {
  RATE_LIMIT_MAX: '1000000',
  OTP_MAX_PER_HOUR: '1000000',
  OTP_RESEND_COOLDOWN_SECONDS: '0',
  MAPS_PROVIDER: 'haversine',
  SMS_PROVIDER: 'mock',
  PUSH_PROVIDER: 'mock',
  PAYMENTS_MODE: 'mock',
  LOG_LEVEL: 'warn',
});

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const RIDERS = Math.min(20, arg('riders', 20)); // seeded riders 9800000101..120
const PASSENGERS = arg('passengers', 30);
const SECONDS = arg('seconds', 60);
const CENTER = { lat: 28.0515, lng: 81.6195 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (km: number) => (Math.random() - 0.5) * 2 * km * 0.009;

// ---- measuring
const samples = new Map<string, number[]>();
const errors = new Map<string, number>();
let started = 0;

let BASE = '';
async function call<T>(label: string, method: string, path: string, token: string | null, body?: unknown, headers: Record<string, string> = {}): Promise<T | null> {
  const t0 = performance.now();
  try {
    const res = await fetch(`${BASE}/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (started) samples.set(label, [...(samples.get(label) ?? []), performance.now() - t0]);
    if (!res.ok) {
      const key = `${label} ${res.status}`;
      errors.set(key, (errors.get(key) ?? 0) + 1);
      return null;
    }
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    errors.set(`${label} network`, (errors.get(`${label} network`) ?? 0) + 1);
    return null;
  }
}

/** Set in main(): clears the per-IP OTP limits (30/min — right for real users, too few for 50 test logins). */
let resetOtpLimits: () => Promise<void> = async () => undefined;
let logins = 0;

async function login(phone: string, role: 'RIDER' | 'DRIVER' | 'ADMIN'): Promise<{ token: string; id: string }> {
  if (logins++ % 10 === 0) await resetOtpLimits();
  await call('auth.otp', 'POST', '/auth/otp/request', null, { phone });
  const r = await call<{ tokens: { accessToken: string }; user: { id: string } }>('auth.verify', 'POST', '/auth/otp/verify', null, { phone, code: process.env.OTP_DEV_FIXED_CODE ?? '123456', role });
  if (!r) throw new Error(`login failed for ${phone}`);
  return { token: r.tokens.accessToken, id: r.user.id };
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;

async function main(): Promise<void> {
  // Import the app only now, so the settings above are used.
  const { config } = await import('../src/config/env');
  if (config.isProduction) throw new Error('Refusing to load-test with NODE_ENV=production');
  const { createContainer } = await import('../src/container');
  const { createApp } = await import('../src/app');
  const { createSocketServer } = await import('../src/infrastructure/socket');
  const { startLocationJobs } = await import('../src/modules/location/location.jobs');
  const { startMatchingWorker } = await import('../src/modules/matching/matching.jobs');

  const container = createContainer();
  const { infra, services } = container;
  resetOtpLimits = async () => {
    const keys = await infra.redis.keys('rl:otp-*');
    if (keys.length > 0) await infra.redis.del(...keys);
  };
  const http = createServer(createApp(container));
  const sockets = await createSocketServer(http, services.tokenService.verifyAccessToken, infra.realtime);
  const stopLocation = await startLocationJobs(services.locationService);
  const stopMatching = startMatchingWorker(services.matchingService);
  await new Promise<void>((r) => http.listen(0, r));
  BASE = `http://localhost:${(http.address() as AddressInfo).port}`;
  console.log(`API under test on ${BASE} — ${RIDERS} riders, ${PASSENGERS} passengers, ${SECONDS}s\n`);

  // ---- setup
  const admin = await login('9800000000', 'ADMIN');
  const riders = [];
  for (let i = 0; i < RIDERS; i++) riders.push(await login(`98000001${String(i + 1).padStart(2, '0')}`, 'DRIVER'));
  const passengers: Array<{ token: string; id: string }> = [];
  for (let i = 0; i < PASSENGERS; i++) passengers.push(await login(`98${Math.floor(10_000_000 + Math.random() * 89_999_999)}`, 'RIDER'));
  await services.ridesService.getManyByIds([]); // warm up the DB connection pool
  for (const r of riders) {
    await infra.db.driverProfile.updateMany({ where: { userId: r.id }, data: { currentRideId: null, sharedSeatsInUse: 0 } });
    await call('rider.online', 'POST', '/drivers/me/online', r.token, { lat: CENTER.lat + jitter(2), lng: CENTER.lng + jitter(2) });
  }

  // ---- run
  started = performance.now();
  const until = started + SECONDS * 1000;
  let rides = 0;

  const riderLoop = async (r: { token: string }) => {
    let lat = CENTER.lat + jitter(2);
    let lng = CENTER.lng + jitter(2);
    let tick = 0;
    while (performance.now() < until) {
      lat += jitter(0.05);
      lng += jitter(0.05);
      await call('rider.gps', 'POST', '/drivers/me/location', r.token, { points: [{ lat, lng, accuracy: 8, speed: 5, recordedAt: new Date().toISOString() }] });
      if (++tick % 5 === 0) await call('rider.requests', 'GET', '/drivers/me/ride-requests', r.token);
      await sleep(2000);
    }
  };

  const passengerLoop = async (p: { token: string }) => {
    await sleep(Math.random() * 3000); // don't all start at once
    while (performance.now() < until) {
      const pickup = { lat: CENTER.lat + jitter(2), lng: CENTER.lng + jitter(2) };
      const drop = { lat: CENTER.lat + jitter(3), lng: CENTER.lng + jitter(3) };
      const est = await call<{ suggestedFare: number }>('passenger.estimate', 'POST', '/rides/estimate', p.token, { pickup, drop });
      if (!est) continue;
      const ride = await call<{ id: string }>('passenger.book', 'POST', '/rides', p.token, { pickup, drop, offeredFare: est.suggestedFare }, { 'Idempotency-Key': `load-${Date.now()}-${Math.random()}` });
      if (!ride) {
        await sleep(1000);
        continue;
      }
      rides++;
      await sleep(1500);
      await call('passenger.ride', 'GET', `/rides/${ride.id}`, p.token);
      await call('passenger.offers', 'GET', `/rides/${ride.id}/offers`, p.token);
      await call('passenger.cancel', 'POST', `/rides/${ride.id}/cancel`, p.token, { reason: 'changed_plans' });
      await sleep(1000 + Math.random() * 2000);
    }
  };

  const adminLoop = async () => {
    while (performance.now() < until) {
      await call('admin.overview', 'GET', '/admin/overview', admin.token);
      await sleep(5000);
    }
  };

  const progress = setInterval(() => {
    const done = Math.round((performance.now() - started) / 1000);
    process.stdout.write(`\r  ${done}s / ${SECONDS}s — ${[...samples.values()].reduce((n, s) => n + s.length, 0)} requests, ${rides} rides booked`);
  }, 1000);
  await Promise.all([...riders.map(riderLoop), ...passengers.map(passengerLoop), adminLoop()]);
  clearInterval(progress);
  const elapsed = (performance.now() - started) / 1000;

  // ---- report
  const rows = [...samples.entries()]
    .map(([label, list]) => {
      const sorted = [...list].sort((a, b) => a - b);
      return { label, count: sorted.length, rps: sorted.length / elapsed, p50: pct(sorted, 50), p95: pct(sorted, 95), p99: pct(sorted, 99) };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  const total = rows.reduce((n, r) => n + r.count, 0);
  const errorCount = [...errors.values()].reduce((n, c) => n + c, 0);
  const lines = [
    `| endpoint | requests | req/s | p50 ms | p95 ms | p99 ms |`,
    `|---|---:|---:|---:|---:|---:|`,
    ...rows.map((r) => `| ${r.label} | ${r.count} | ${r.rps.toFixed(1)} | ${r.p50.toFixed(0)} | ${r.p95.toFixed(0)} | ${r.p99.toFixed(0)} |`),
    `| **all** | **${total}** | **${(total / elapsed).toFixed(1)}** | | | |`,
  ];
  console.log('\n\n' + lines.join('\n'));
  console.log(`\nRides booked: ${rides} · errors: ${errorCount}${errorCount ? ` (${[...errors.entries()].map(([k, v]) => `${k}: ${v}`).join(', ')})` : ''}`);

  const report = [
    `# Load test — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    `${RIDERS} riders sending GPS every 2 s, ${PASSENGERS} passengers booking and cancelling rides, admin dashboard every 5 s, for ${SECONDS} s.`,
    `One API process on a developer PC → Supabase (ap-south-1) + local Redis. Routing: offline distance calculator.`,
    '',
    ...lines,
    '',
    `Rides booked: ${rides}. Errors: ${errorCount}${errorCount ? ` — ${[...errors.entries()].map(([k, v]) => `${k}: ${v}`).join(', ')}` : ''}.`,
    '',
  ].join('\n');
  writeFileSync(resolve(__dirname, '../load-test-report.md'), report);
  console.log('Saved apps/api/load-test-report.md');

  // ---- clean up everything this run created
  for (const r of riders) await call('rider.offline', 'POST', '/drivers/me/offline', r.token);
  const ids = passengers.map((p) => p.id);
  await infra.db.ride.deleteMany({ where: { riderId: { in: ids } } });
  await infra.db.payment.deleteMany({ where: { payerId: { in: ids } } });
  await infra.db.user.deleteMany({ where: { id: { in: ids } } });
  console.log(`Cleaned up ${ids.length} test passengers and their rides.`);

  await stopLocation();
  await stopMatching();
  await infra.scheduler.close();
  await sockets.close();
  await Promise.allSettled([infra.db.$disconnect(), infra.redis.quit()]);
  process.exit(0);
}

main().catch((err: unknown) => {
  console.error('load test failed:', err);
  process.exit(1);
});
