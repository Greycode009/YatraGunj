/**
 * Dev tool: 20 simulated autos for testing the RIDER app with one phone.
 *
 *   pnpm --filter @autoride/api sim:drivers        (API must be running; Ctrl+C to stop)
 *
 * Each seeded auto: wanders around Nepalgunj -> receives your ride request ->
 * sends an offer (your price or a counter-offer) -> if you accept, drives to your
 * pickup, "arrives", starts the trip with your 4-digit code, drives to the drop
 * and completes the ride. Drivers already online from a real phone are skipped.
 */
import type { RideRequestForDriver } from '@autoride/types';
import { logger } from '../src/infrastructure/logger';
import { createSimContext, rs, sleep, stepToward } from './sim-shared';

const TICK_MS = 4000;
const WANDER_STEP_M = 25;
const DRIVE_STEP_M = 60; // a bit faster than reality so demos don't take forever

type Mode = 'wander' | 'to-pickup' | 'at-pickup' | 'to-drop';

interface SimDriver {
  userId: string;
  name: string;
  lat: number;
  lng: number;
  heading: number;
  mode: Mode;
  rideId: string | null;
  seenRequests: Set<string>;
}

async function main(): Promise<void> {
  const sim = await createSimContext();
  const { infra, services } = sim.container;
  const { locationService: location, biddingService: bidding, ridesService: rides } = services;

  const rows = await infra.db.$queryRaw<Array<{ userId: string; name: string | null; lat: number; lng: number }>>`
    SELECT d."userId", u.name, ST_Y(d."lastLocation"::geometry) AS lat, ST_X(d."lastLocation"::geometry) AS lng
    FROM driver_profiles d JOIN users u ON u.id = d."userId"
    JOIN vehicles v ON v."driverId" = d.id
    WHERE d."verificationStatus" = 'APPROVED' AND d."lastLocation" IS NOT NULL AND u.phone LIKE '+97798000001%'
    ORDER BY u.phone`;

  const drivers: SimDriver[] = [];
  for (const r of rows) {
    if ((await location.getStatus(r.userId)).online) {
      logger.info(`skipping ${r.name ?? r.userId} — already online (real phone?)`);
      continue;
    }
    // Leftovers from an earlier run: free the driver.
    const active = await rides.getActive({ userId: r.userId, role: 'DRIVER' });
    if (active) await sim.cancelTestRide({ userId: r.userId, role: 'DRIVER' }, active.id);
    await location.goOnline(r.userId, { lat: r.lat, lng: r.lng, accuracy: 10 });
    drivers.push({ ...r, name: r.name ?? 'Driver', heading: Math.random() * 360, mode: 'wander', rideId: null, seenRequests: new Set() });
  }
  logger.info(`🛺 ${drivers.length} simulated autos online. Book a ride from the rider app! (Ctrl+C to stop)`);

  const ping = (d: SimDriver) =>
    location.ingest(d.userId, [
      { lat: d.lat, lng: d.lng, heading: d.heading, speed: 6, accuracy: 8, recordedAt: new Date().toISOString() },
    ]);

  // ---- movement + trip progress (every 4 s)
  const moveTimer = setInterval(() => {
    void Promise.all(
      drivers.map(async (d) => {
        if (d.mode === 'wander') {
          if (Math.random() < 0.15) d.heading = (d.heading + (Math.random() < 0.5 ? 90 : -90) + 360) % 360;
          const rad = (d.heading * Math.PI) / 180;
          d.lat += (WANDER_STEP_M * Math.cos(rad)) / 111_320;
          d.lng += (WANDER_STEP_M * Math.sin(rad)) / (111_320 * Math.cos((d.lat * Math.PI) / 180));
          await ping(d);
          return;
        }
        if (!d.rideId || d.mode === 'at-pickup') {
          await ping(d);
          return;
        }
        const ride = await rides.getById(d.rideId);
        const target = d.mode === 'to-pickup' ? { lat: ride.pickupLat, lng: ride.pickupLng } : { lat: ride.dropLat, lng: ride.dropLng };
        const step = stepToward(d, target, DRIVE_STEP_M);
        Object.assign(d, { lat: step.lat, lng: step.lng, heading: step.heading });
        await ping(d);
        if (!step.arrived) return;

        if (d.mode === 'to-pickup') {
          await rides.markArrived(d.userId, ride.id);
          d.mode = 'at-pickup';
          logger.info(`📍 ${d.name} arrived at pickup. Starting the trip in 8 s with the rider's code…`);
          setTimeout(() => void startTrip(d), 8000);
        } else {
          await rides.completeTrip(d.userId, ride.id);
          logger.info(`✅ ${d.name} completed the ride (${rs(ride.agreedFare ?? 0)} cash)`);
          d.mode = 'wander';
          d.rideId = null;
        }
      }),
    ).catch((err: unknown) => logger.error({ err }, 'sim tick failed'));
  }, TICK_MS);

  async function startTrip(d: SimDriver): Promise<void> {
    if (!d.rideId) return;
    const ride = await rides.getById(d.rideId);
    if (ride.status !== 'ARRIVED' || !ride.tripOtp) return;
    // A real driver asks the rider for the code; the simulator reads it.
    await rides.startTrip(d.userId, ride.id, ride.tripOtp);
    d.mode = 'to-drop';
    logger.info(`🚀 ${d.name} started the trip (code ${ride.tripOtp}) — heading to the drop`);
  }

  // ---- new requests -> offers, and "was I chosen?" (every 2 s)
  const offerTimer = setInterval(() => {
    void Promise.all(
      drivers.map(async (d) => {
        // Was this driver's offer accepted? (or was the ride cancelled?)
        const active = await rides.getActive({ userId: d.userId, role: 'DRIVER' });
        if (active && d.mode === 'wander') {
          d.rideId = active.id;
          d.mode = active.status === 'ARRIVED' ? 'at-pickup' : active.status === 'IN_PROGRESS' ? 'to-drop' : 'to-pickup';
          logger.info(`🎉 ${d.name} was chosen (${rs(active.agreedFare ?? 0)}) — driving to the pickup`);
        } else if (!active && d.mode !== 'wander') {
          logger.info(`↩️  ${d.name}'s ride ended/cancelled — back to wandering`);
          d.mode = 'wander';
          d.rideId = null;
        }
        if (d.mode !== 'wander') return;

        const requests = await bidding.openRequestsForDriver(d.userId);
        for (const req of requests) {
          if (d.seenRequests.has(req.rideId)) continue;
          d.seenRequests.add(req.rideId);
          void respond(d, req);
        }
      }),
    ).catch((err: unknown) => logger.error({ err }, 'sim offer loop failed'));
  }, 2000);

  /** Think 2-6 s like a person, then accept the price (60%), counter (30%) or ignore (10%). */
  async function respond(d: SimDriver, req: RideRequestForDriver): Promise<void> {
    await sleep(2000 + Math.random() * 4000);
    const roll = Math.random();
    if (roll < 0.1) return;
    const counterBy = [1000, 2000, 3000][Math.floor(Math.random() * 3)] ?? 1000;
    const amount = roll < 0.7 ? req.offeredFare : Math.min(req.maxFare, req.offeredFare + counterBy);
    try {
      await bidding.placeBid(d.userId, req.rideId, amount);
      logger.info(`💬 ${d.name} offered ${rs(amount)}${amount !== req.offeredFare ? ' (counter-offer)' : ''}`);
    } catch {
      // too late / ride already taken — that's normal
    }
  }

  const flushTimer = setInterval(() => void location.flushSamples().catch(() => undefined), 15_000);

  const stop = async (): Promise<void> => {
    clearInterval(moveTimer);
    clearInterval(offerTimer);
    clearInterval(flushTimer);
    for (const d of drivers) {
      if (d.rideId) await sim.cancelTestRide({ userId: d.userId, role: 'DRIVER' }, d.rideId);
      await location.goOffline(d.userId).catch(() => undefined);
    }
    logger.info('all simulated autos offline');
    await sim.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'simulator failed');
  process.exit(1);
});
