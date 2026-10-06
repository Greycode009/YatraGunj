/**
 * Phase 7 admin features against the real database: ride list/detail and
 * "end a stuck ride", people search + block/unblock, fare editing, insights.
 */
import request from 'supertest';
import {
  type AdminCancellationInsights,
  type AdminFareRule,
  type AdminRatingInsights,
  type AdminRideDetail,
  type AdminRideListItem,
  type AdminUserDetail,
  type AdminUserListItem,
  ErrorCode,
  type FareEstimate,
  type Paginated,
  type RideView,
} from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };

describe('Admin operations (e2e)', () => {
  let t: TestApp;
  let admin: string;
  let driver: { id: string; token: string };
  let passenger: { id: string; token: string; phone: string };

  const get = (path: string, token = admin) => request(t.app).get(`/api/v1${path}`).set(...bearer(token));
  const post = (path: string, body: object = {}, token = admin) => request(t.app).post(`/api/v1${path}`).set(...bearer(token)).send(body);

  /** Passenger requests a ride, then our test rider is put on it (matching is tested elsewhere). */
  async function assignedRide(): Promise<string> {
    const est = (await post('/rides/estimate', { pickup: PICKUP, drop: DROP }, passenger.token).expect(200)).body as FareEstimate;
    const res = await post('/rides', { pickup: PICKUP, drop: DROP, offeredFare: est.suggestedFare }, passenger.token)
      .set('Idempotency-Key', randomPhone())
      .expect(201);
    const id = (res.body as RideView).id;
    const db = t.container.infra.db;
    await db.ride.update({ where: { id }, data: { driverId: driver.id, status: 'DRIVER_ARRIVING', assignedAt: new Date(), agreedFare: est.suggestedFare } });
    await db.driverProfile.update({ where: { userId: driver.id }, data: { currentRideId: id } });
    return id;
  }

  beforeAll(async () => {
    t = await createTestApp();
    admin = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    const d = await login(t.app, '9800000119', 'DRIVER');
    driver = { id: d.user.id, token: d.tokens.accessToken };
    await freeDrivers(t, [driver.id]);
    const phone = randomPhone();
    const p = await login(t.app, phone, 'RIDER');
    passenger = { id: p.user.id, token: p.tokens.accessToken, phone };
  });

  afterAll(async () => {
    await freeDrivers(t, [driver.id]);
    await t.close();
  });

  it('lists a live ride, shows its detail, and ends it without blaming anyone', async () => {
    const rideId = await assignedRide();

    const live = (await get('/admin/rides?group=active&limit=50').expect(200)).body as Paginated<AdminRideListItem>;
    const row = live.items.find((r) => r.id === rideId);
    expect(row).toMatchObject({ status: 'DRIVER_ARRIVING', passenger: { userId: passenger.id }, rider: { userId: driver.id } });

    const detail = (await get(`/admin/rides/${rideId}`).expect(200)).body as AdminRideDetail;
    expect(detail.ride.tripOtp).toMatch(/^\d{4}$/); // admins see the trip code
    expect(detail.timeline[0]).toMatchObject({ from: null, to: 'BIDDING', actorRole: 'RIDER' });

    await post(`/admin/rides/${rideId}/cancel`, { reason: 'x' }).expect(400); // reason too short
    const ended = (await post(`/admin/rides/${rideId}/cancel`, { reason: 'Rider phone died' }).expect(200)).body as AdminRideDetail;
    expect(ended.ride.status).toBe('CANCELLED_BY_ADMIN');
    expect(ended.cancelPenaltyFor).toBeNull();
    expect(ended.timeline.at(-1)).toMatchObject({ to: 'CANCELLED_BY_ADMIN', actorRole: 'ADMIN', reason: 'Rider phone died' });

    // Both people are free again
    const db = t.container.infra.db;
    expect((await db.driverProfile.findUniqueOrThrow({ where: { userId: driver.id } })).currentRideId).toBeNull();
    expect((await db.riderProfile.findUniqueOrThrow({ where: { userId: passenger.id } })).activeRideId).toBeNull();

    await post(`/admin/rides/${rideId}/cancel`, { reason: 'again please' }).expect(409);
    const cancelled = (await get(`/admin/rides?group=cancelled&userId=${passenger.id}`).expect(200)).body as Paginated<AdminRideListItem>;
    expect(cancelled.items.map((r) => r.id)).toContain(rideId);
  });

  it('filters rides by Nepal date', async () => {
    const today = new Date(Date.now() + (5 * 60 + 45) * 60_000).toISOString().slice(0, 10);
    const res = (await get(`/admin/rides?from=${today}&to=${today}&userId=${passenger.id}`).expect(200)).body as Paginated<AdminRideListItem>;
    expect(res.items.length).toBeGreaterThanOrEqual(1);
    const none = (await get(`/admin/rides?from=2020-01-01&to=2020-01-02&userId=${passenger.id}`).expect(200)).body as Paginated<AdminRideListItem>;
    expect(none.items).toEqual([]);
  });

  it('finds people, shows their picture, and blocks / unblocks them', async () => {
    const found = (await get(`/admin/users?q=${passenger.phone.slice(-6)}&role=RIDER`).expect(200)).body as Paginated<AdminUserListItem>;
    expect(found.items.map((u) => u.userId)).toContain(passenger.id);

    const detail = (await get(`/admin/users/${passenger.id}`).expect(200)).body as AdminUserDetail;
    expect(detail.passenger).not.toBeNull();
    expect(detail.recentRides.length).toBeGreaterThanOrEqual(1);
    expect(detail.cancels.asPassenger).toEqual({ last24h: 0, breakUntil: null }); // admin cancels never count

    const blocked = (await post(`/admin/users/${passenger.id}/block`, { reason: 'Fake bookings' }).expect(200)).body as AdminUserDetail;
    expect(blocked).toMatchObject({ status: 'BLOCKED', blockedReason: 'Fake bookings' });
    const denied = await get('/users/me', passenger.token).expect(401); // existing token stops working at once
    expect(denied.body.error.code).toBe(ErrorCode.USER_BLOCKED);

    await post(`/admin/users/${passenger.id}/unblock`).expect(200);
    await get('/users/me', passenger.token).expect(200);

    // Admins can't be blocked from here
    const adminUser = (await get('/users/me').expect(200)).body as { id: string };
    await post(`/admin/users/${adminUser.id}/block`, { reason: 'testing self' }).expect(400);
  });

  it('edits fares and new estimates use them', async () => {
    const rules = (await get('/admin/fare-rules').expect(200)).body as AdminFareRule[];
    const rule = rules.find((r) => r.vehicleType === 'E_RICKSHAW' && r.rideType === 'PRIVATE' && r.isActive);
    expect(rule).toBeDefined();
    const original = { minimumFare: rule!.minimumFare, baseFare: rule!.baseFare };

    try {
      await request(t.app).patch(`/api/v1/admin/fare-rules/${rule!.id}`).set(...bearer(admin)).send({ bidMinPercent: 120 }).expect(400);
      await request(t.app).patch(`/api/v1/admin/fare-rules/${rule!.id}`).set(...bearer(admin)).send({ minimumFare: 100 }).expect(400); // below base fare

      const updated = await request(t.app)
        .patch(`/api/v1/admin/fare-rules/${rule!.id}`)
        .set(...bearer(admin))
        .send({ minimumFare: 99_000 })
        .expect(200);
      expect((updated.body as AdminFareRule).minimumFare).toBe(99_000);
      const est = (await post('/rides/estimate', { pickup: PICKUP, drop: DROP }, passenger.token).expect(200)).body as FareEstimate;
      expect(est.suggestedFare).toBe(99_000);
    } finally {
      await request(t.app).patch(`/api/v1/admin/fare-rules/${rule!.id}`).set(...bearer(admin)).send(original).expect(200);
    }
  });

  it('returns cancellation and rating insights', async () => {
    const c = (await get('/admin/insights/cancellations?days=7').expect(200)).body as AdminCancellationInsights;
    expect(c.days).toBe(7);
    expect(c.totals.byAdmin).toBeGreaterThanOrEqual(1);
    const r = (await get('/admin/insights/ratings').expect(200)).body as AdminRatingInsights;
    expect(Array.isArray(r.lowestRiders)).toBe(true);
    expect(Array.isArray(r.recentLow)).toBe(true);
  });

  it('is admin-only', async () => {
    for (const path of ['/admin/rides', '/admin/users', '/admin/fare-rules', '/admin/insights/ratings']) {
      await get(path, passenger.token).expect(403);
    }
  });
});
