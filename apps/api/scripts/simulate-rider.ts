/**
 * Dev tool: simulated passengers for testing the RIDER app with one phone.
 *
 *   pnpm --filter @autoride/api sim:rider --near 98XXXXXXXX [--repeat] [--shared]
 *
 * --near    your rider phone number (you must be ONLINE in the rider app)
 * --repeat  book again after each ride ends
 * --shared  two test passengers book SHARED rides near you, going the same
 *           way, 15 s apart — accept both to fill your auto
 *
 * Each passenger books a few hundred metres from your position, waits for your
 * offer, accepts it, and prints the 4-digit trip code for you to type in.
 */
import type { LatLng, RideView } from '@autoride/types';
import { normalizeNepalPhone } from '../src/common/utils/phone';
import { logger } from '../src/infrastructure/logger';
import { createSimContext, rs, sleep } from './sim-shared';

/** Seeded passengers "Aarav Khatri" and "Fatima Begum". */
const PASSENGER_PHONES = ['+9779811111112', '+9779811111113'];
const ACTIVE = ['BIDDING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'ARRIVED', 'IN_PROGRESS'];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

/** A point `meters` away from (lat, lng) towards `angle` (radians, 0 = north). */
function offset(lat: number, lng: number, meters: number, angle = Math.random() * 2 * Math.PI): LatLng {
  return {
    lat: lat + (meters * Math.cos(angle)) / 111_320,
    lng: lng + (meters * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180)),
  };
}

async function main(): Promise<void> {
  const sim = await createSimContext();
  const { usersService: users, ridesService: rides, biddingService: bidding, locationService: location } = sim.container.services;
  const repeat = process.argv.includes('--repeat');
  const shared = process.argv.includes('--shared');

  const nearPhone = normalizeNepalPhone(arg('near') ?? '');
  if (!nearPhone) {
    logger.error('Usage: pnpm --filter @autoride/api sim:rider --near <your rider phone> [--repeat] [--shared]');
    await sim.close();
    process.exit(1);
  }
  const driver = await users.findByPhone(nearPhone);
  const passengers = await Promise.all(PASSENGER_PHONES.map((p) => users.findByPhone(p)));
  if (!driver || passengers.some((p) => !p)) throw new Error(`Unknown rider ${nearPhone} or seeded passengers missing (run db:seed)`);
  const people = passengers.map((p) => ({ userId: p!.id, name: p!.name ?? p!.phone, role: 'RIDER' as const }));

  async function cancelLeftovers(why: string): Promise<void> {
    for (const who of people) {
      const active = await rides.getActive(who);
      if (active && active.status !== 'IN_PROGRESS') {
        logger.debug({ rideId: active.id, why }, 'cancelling test ride');
        await sim.cancelTestRide(who, active.id);
      }
    }
  }

  process.on('SIGINT', () => {
    void cancelLeftovers('simulator stopped').then(async () => {
      await sim.close();
      process.exit(0);
    });
  });

  /** One passenger books, waits for YOUR offer, accepts it and follows the ride. */
  async function oneRide(who: (typeof people)[number], pickup: LatLng & { landmark: string }, drop: LatLng & { landmark: string }, seats: number): Promise<void> {
    const estimate = await rides.estimate(pickup, drop);
    const ride = shared
      ? await rides.requestRide(who.userId, { pickup, drop, rideType: 'SHARED', seats })
      : await rides.requestRide(who.userId, { pickup, drop, rideType: 'PRIVATE', seats: 1, offeredFare: estimate.suggestedFare });
    const what = shared ? `a SHARED ride, ${seats} seat(s), ${rs(ride.offeredFare ?? 0)} fixed` : `a ride offering ${rs(estimate.suggestedFare)}`;
    logger.info(`🙋 ${who.name} booked ${what} (${(ride.distanceMeters / 1000).toFixed(1)} km). Check your phone!`);

    // Wait up to 2 minutes for YOUR offer, then accept it.
    let accepted: RideView | null = null;
    for (let i = 0; i < 60 && !accepted; i++) {
      await sleep(2000);
      if ((await rides.getById(ride.id)).status !== 'BIDDING') break;
      const mine = (await bidding.listOffers(who.userId, ride.id)).find((o) => o.driver.userId === driver!.id);
      if (mine) {
        await sleep(1500);
        accepted = await bidding.acceptOffer(who.userId, ride.id, mine.id);
        logger.info(`🤝 ${who.name} accepted your offer of ${rs(mine.amount)}.`);
        logger.info(`🔑 ${who.name}'s TRIP CODE: ${accepted.tripOtp}   <- type this in the rider app after "Arrived"`);
      }
    }
    if (!accepted) {
      await sim.cancelTestRide(who, ride.id);
      logger.warn(`${who.name}: no offer from you in time.`);
      return;
    }

    let last = '';
    for (;;) {
      await sleep(3000);
      const r = await rides.getById(ride.id);
      if (r.status !== last) logger.info(`ℹ️  ${who.name}: ${(last = r.status)}`);
      if (!ACTIVE.includes(r.status)) return;
    }
  }

  /** Returns false if you were offline. */
  async function bookRound(): Promise<boolean> {
    await cancelLeftovers('new test ride');
    const position = await location.getDriverPosition(driver!.id);
    if (!position) {
      logger.warn('You are OFFLINE — tap "GO ONLINE" in the rider app.');
      return false;
    }

    if (!shared) {
      const pickup = { ...offset(position.lat, position.lng, 300 + Math.random() * 300), landmark: 'Near the pharmacy (test ride)' };
      const drop = { ...offset(pickup.lat, pickup.lng, 1200 + Math.random() * 1500), landmark: 'Bus park gate (test ride)' };
      await oneRide(people[0]!, pickup, drop, 1);
      return true;
    }

    // Shared: both passengers head the same way; the second books 15 s later so you can accept the first one first.
    const heading = Math.random() * 2 * Math.PI;
    const p1 = { ...offset(position.lat, position.lng, 250, heading), landmark: 'Tea shop (shared test)' };
    const p2 = { ...offset(position.lat, position.lng, 500, heading), landmark: 'School gate (shared test)' };
    const d1 = { ...offset(p1.lat, p1.lng, 1500, heading), landmark: 'Hospital (shared test)' };
    const d2 = { ...offset(p2.lat, p2.lng, 1800, heading), landmark: 'Bus park (shared test)' };
    await Promise.all([oneRide(people[0]!, p1, d1, 1), sleep(15_000).then(() => oneRide(people[1]!, p2, d2, 2))]);
    return true;
  }

  do {
    const booked = await bookRound();
    if (!booked || repeat) await sleep(5000);
  } while (repeat);

  await sim.close();
  process.exit(0);
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'passenger simulator failed');
  process.exit(1);
});
