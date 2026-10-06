/**
 * Phase 6 against real Postgres + Redis: ratings, ride history, rider earnings,
 * and cancellation rules (reasons, no-show wait, late-cancel cooldown).
 * Rides are put into the "rider assigned" state directly in the DB — matching
 * and bidding are covered by rides.e2e.test.ts.
 */
import request from 'supertest';
import { ErrorCode, type EarningsSummary, type FareEstimate, type RideHistoryItem, type RideView } from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

describe('Ratings, history, earnings, cancellation rules (e2e)', () => {
  let t: TestApp;
  let driver: { id: string; token: string };
  let fare: number;

  /** A passenger requests a ride, then our test rider is assigned to it. */
  async function assignedRide(passengerToken: string, assignedAt = new Date()): Promise<string> {
    const res = await request(t.app)
      .post('/api/v1/rides')
      .set(...bearer(passengerToken))
      .set('Idempotency-Key', randomPhone())
      .send({ pickup: PICKUP, drop: DROP, offeredFare: fare })
      .expect(201);
    const id = (res.body as RideView).id;
    const db = t.container.infra.db;
    await db.ride.update({ where: { id }, data: { driverId: driver.id, status: 'DRIVER_ARRIVING', assignedAt, agreedFare: fare } });
    await db.driverProfile.update({ where: { userId: driver.id }, data: { currentRideId: id } });
    return id;
  }

  const post = (path: string, token: string, body: object = {}) =>
    request(t.app).post(`/api/v1${path}`).set(...bearer(token)).send(body);
  const get = (path: string, token: string) => request(t.app).get(`/api/v1${path}`).set(...bearer(token));

  beforeAll(async () => {
    t = await createTestApp();
    const res = await login(t.app, '9800000118', 'DRIVER');
    driver = { id: res.user.id, token: res.tokens.accessToken };
    await freeDrivers(t, [driver.id]);
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const est = await post('/rides/estimate', passenger, { pickup: PICKUP, drop: DROP }).expect(200);
    fare = (est.body as FareEstimate).suggestedFare;
  });

  afterAll(async () => {
    await freeDrivers(t, [driver.id]);
    await t.close();
  });

  it('rates both ways after a finished trip, once each, and shows it in history', async () => {
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const rideId = await assignedRide(passenger);

    // Not finished yet -> can't rate
    const early = await post(`/rides/${rideId}/rating`, passenger, { score: 5 }).expect(400);
    expect(early.body.error.code).toBe(ErrorCode.RATING_NOT_ALLOWED);

    const ride = (await get(`/rides/${rideId}`, passenger).expect(200)).body as RideView;
    await post(`/rides/${rideId}/arrived`, driver.token).expect(200);
    await post(`/rides/${rideId}/start`, driver.token, { otp: ride.tripOtp }).expect(200);
    await post(`/rides/${rideId}/complete`, driver.token).expect(200);

    // Passenger -> rider. Tags must come from the right list.
    await post(`/rides/${rideId}/rating`, passenger, { score: 4, tags: ['clear_pickup'] }).expect(400);
    const rated = await post(`/rides/${rideId}/rating`, passenger, { score: 4, tags: ['polite', 'safe_riding'], comment: 'Good' }).expect(201);
    expect(rated.body).toMatchObject({ rideId, score: 4, tags: ['polite', 'safe_riding'], comment: 'Good' });
    const again = await post(`/rides/${rideId}/rating`, passenger, { score: 1 }).expect(409);
    expect(again.body.error.code).toBe(ErrorCode.ALREADY_RATED);
    expect((await get(`/rides/${rideId}/rating`, passenger).expect(200)).body.rating.score).toBe(4);

    // Rider -> passenger
    await post(`/rides/${rideId}/rating`, driver.token, { score: 3, tags: ['late'] }).expect(201);

    // Averages are recalculated from all ratings
    const db = t.container.infra.db;
    const passengerUser = await db.ride.findUniqueOrThrow({ where: { id: rideId }, select: { riderId: true } });
    const riderProfile = await db.riderProfile.findUniqueOrThrow({ where: { userId: passengerUser.riderId } });
    expect(riderProfile).toMatchObject({ ratingAvg: 3, ratingCount: 1 });
    const driverProfile = await db.driverProfile.findUniqueOrThrow({ where: { userId: driver.id } });
    const agg = await db.rating.aggregate({ where: { rateeId: driver.id, raterRole: 'RIDER' }, _avg: { score: true }, _count: true });
    expect(driverProfile.ratingCount).toBe(agg._count);
    expect(driverProfile.ratingAvg).toBeCloseTo(agg._avg.score ?? 5);

    // History: the passenger sees it with the rider's name and their stars
    const mine = (await get('/rides/history', passenger).expect(200)).body as { items: RideHistoryItem[]; nextCursor: string | null };
    expect(mine.items[0]).toMatchObject({ id: rideId, status: 'COMPLETED', fare, myRating: 4 });
    const asDriver = (await get('/rides/history?as=driver&limit=5', driver.token).expect(200)).body as { items: RideHistoryItem[] };
    expect(asDriver.items.find((r) => r.id === rideId)?.myRating).toBe(3);
  });

  it('pages through history with a cursor', async () => {
    const page1 = (await get('/rides/history?as=driver&limit=1', driver.token).expect(200)).body as { items: RideHistoryItem[]; nextCursor: string };
    expect(page1.items).toHaveLength(1);
    const page2 = (await get(`/rides/history?as=driver&limit=1&cursor=${page1.nextCursor}`, driver.token).expect(200)).body as { items: RideHistoryItem[] };
    expect(page2.items[0]?.id).not.toBe(page1.items[0]?.id);
  });

  it("shows the rider's earnings per Nepal day", async () => {
    const res = (await get('/drivers/me/earnings?days=7', driver.token).expect(200)).body as EarningsSummary;
    expect(res.days).toHaveLength(7);
    const todayNepal = new Date(Date.now() + (5 * 60 + 45) * 60_000).toISOString().slice(0, 10);
    expect(res.days[6]?.date).toBe(todayNepal);
    expect(res.today.rides).toBeGreaterThanOrEqual(1);
    expect(res.today.earnings).toBeGreaterThanOrEqual(fare);
    expect(res.totalEarnings).toBe(res.days.reduce((s, d) => s + d.earnings, 0));
  });

  it('only allows "passenger didn\'t come" after waiting 5 minutes, and blames the passenger', async () => {
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const rideId = await assignedRide(passenger);

    // Reasons are checked per side
    await post(`/rides/${rideId}/cancel`, driver.token, { reason: 'changed_plans' }).expect(400);
    await post(`/rides/${rideId}/cancel`, driver.token, {}).expect(400);

    await post(`/rides/${rideId}/arrived`, driver.token).expect(200);
    const early = await post(`/rides/${rideId}/cancel`, driver.token, { reason: 'passenger_no_show' }).expect(400);
    expect(early.body.error.code).toBe(ErrorCode.NO_SHOW_TOO_EARLY);
    expect(early.body.error.details.waitSeconds).toBeGreaterThan(290);

    await t.container.infra.db.ride.update({ where: { id: rideId }, data: { arrivedAt: minutesAgo(6) } });
    const ok = await post(`/rides/${rideId}/cancel`, driver.token, { reason: 'passenger_no_show' }).expect(200);
    expect(ok.body.status).toBe('CANCELLED_BY_DRIVER');
    const row = await t.container.infra.db.ride.findUniqueOrThrow({ where: { id: rideId } });
    expect(row.cancelPenaltyFor).toBe('RIDER');
  });

  it('a free cancel does not count; 3 late cancels in a day mean a 30-minute break', async () => {
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;

    // Cancel while still waiting for offers: free
    const res = await post('/rides', passenger, { pickup: PICKUP, drop: DROP, offeredFare: fare }).set('Idempotency-Key', randomPhone()).expect(201);
    await post(`/rides/${(res.body as RideView).id}/cancel`, passenger, { reason: 'changed_plans' }).expect(200);
    const free = await t.container.infra.db.ride.findUniqueOrThrow({ where: { id: (res.body as RideView).id } });
    expect(free.cancelPenaltyFor).toBeNull();

    // Three late cancels (rider accepted 3 minutes ago)
    for (let i = 0; i < 3; i++) {
      const rideId = await assignedRide(passenger, minutesAgo(3));
      await post(`/rides/${rideId}/cancel`, passenger, { reason: 'rider_too_far' }).expect(200);
    }
    const blocked = await post('/rides', passenger, { pickup: PICKUP, drop: DROP, offeredFare: fare }).set('Idempotency-Key', randomPhone()).expect(429);
    expect(blocked.body.error.code).toBe(ErrorCode.CANCEL_COOLDOWN);
    expect(blocked.body.error.details.retryAfterSeconds).toBeGreaterThan(1700);
  });
});
