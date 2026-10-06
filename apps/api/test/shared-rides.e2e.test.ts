/**
 * Shared rides against the real database + Redis: fixed per-seat price, two
 * passengers pooled into one auto, seats/direction/private-ride rules for who
 * gets offered what, and seats freed as passengers get off.
 */
import request from 'supertest';
import { type FareEstimate, type RideRequestForDriver, type RideView } from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

// The rider waits at A; the pool heads north (≈0.009° lat = 1 km).
const A = { lat: 28.0515, lng: 81.6195 };
const north = (km: number, name: string) => ({ lat: A.lat + km * 0.009, lng: A.lng, landmark: name });
const south = (km: number, name: string) => ({ lat: A.lat - km * 0.009, lng: A.lng, landmark: name });

describe('Shared rides (e2e)', () => {
  let t: TestApp;
  let rider: { id: string; token: string };

  const post = (path: string, body: object, token: string) => request(t.app).post(`/api/v1${path}`).set(...bearer(token)).send(body);
  const get = (path: string, token: string) => request(t.app).get(`/api/v1${path}`).set(...bearer(token));

  async function passenger(): Promise<string> {
    return (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
  }

  async function book(token: string, body: object): Promise<RideView> {
    const res = await post('/rides', body, token).set('Idempotency-Key', randomPhone());
    expect(res.status).toBe(201);
    return res.body as RideView;
  }

  /** Is this ride on our rider's screen? */
  async function offeredToRider(rideId: string): Promise<RideRequestForDriver | undefined> {
    const reqs = (await get('/drivers/me/ride-requests', rider.token).expect(200)).body as RideRequestForDriver[];
    return reqs.find((r) => r.rideId === rideId);
  }

  async function riderAcceptsAndPassengerConfirms(ride: RideView, passengerToken: string): Promise<RideView> {
    await post(`/rides/${ride.id}/offers`, { amount: ride.offeredFare }, rider.token).expect(201);
    const offers = (await get(`/rides/${ride.id}/offers`, passengerToken).expect(200)).body as Array<{ id: string; driver: { userId: string } }>;
    const mine = offers.find((o) => o.driver.userId === rider.id)!;
    return (await post(`/rides/${ride.id}/offers/accept`, { bidId: mine.id }, passengerToken).expect(200)).body as RideView;
  }

  const seatsInUse = async () => (await t.container.infra.db.driverProfile.findUniqueOrThrow({ where: { userId: rider.id } })).sharedSeatsInUse;

  beforeAll(async () => {
    t = await createTestApp();
    // Only our rider is online, so we know exactly who gets each request.
    for (const id of await t.container.infra.redis.zrange('location:online-drivers', 0, -1)) {
      await t.container.services.locationService.goOffline(id);
    }
    const r = await login(t.app, '9800000113', 'DRIVER');
    rider = { id: r.user.id, token: r.tokens.accessToken };
    await freeDrivers(t, [rider.id]);
    await post('/drivers/me/online', A, rider.token).expect(200);
  });

  afterAll(async () => {
    await request(t.app).post('/api/v1/drivers/me/offline').set(...bearer(rider.token));
    await freeDrivers(t, [rider.id]);
    await t.close();
  });

  it('pools two passengers going the same way into one auto, and keeps others out', async () => {
    const p1 = await passenger();
    const est = (await post('/rides/estimate', { pickup: north(0.1, 'P1'), drop: north(2, 'D1') }, p1).expect(200)).body as FareEstimate;
    expect(est.shared?.perSeatFare).toBeGreaterThan(0);
    expect(est.shared?.perSeatFare).toBeLessThan(est.suggestedFare); // cheaper than a private ride

    // ---- passenger 1: shared, 1 seat, fixed price
    const r1 = await book(p1, { pickup: north(0.1, 'P1'), drop: north(2, 'D1'), rideType: 'SHARED', seats: 1 });
    expect(r1).toMatchObject({ rideType: 'SHARED', seats: 1, minFare: r1.offeredFare, maxFare: r1.offeredFare });
    expect((await offeredToRider(r1.id))?.rideType).toBe('SHARED');
    // no bargaining on shared rides
    await post(`/rides/${r1.id}/offers`, { amount: (r1.offeredFare ?? 0) + 1000 }, rider.token).expect(400);
    await riderAcceptsAndPassengerConfirms(r1, p1);
    expect(await seatsInUse()).toBe(1);

    // ---- passenger 2: same direction, 2 seats -> offered to the same auto
    const p2 = await passenger();
    const est2 = (await post('/rides/estimate', { pickup: north(0.3, 'P2'), drop: north(2.5, 'D2') }, p2).expect(200)).body as FareEstimate;
    const r2 = await book(p2, { pickup: north(0.3, 'P2'), drop: north(2.5, 'D2'), rideType: 'SHARED', seats: 2 });
    expect(r2.offeredFare).toBe(2 * (est2.shared?.perSeatFare ?? 0)); // price per seat × seats
    expect(await offeredToRider(r2.id)).toBeDefined();
    const accepted = await riderAcceptsAndPassengerConfirms(r2, p2);
    expect(accepted.pool).toEqual({ passengers: 2, seatsTaken: 3, seatsTotal: 4 });
    expect(await seatsInUse()).toBe(3);

    // ---- who is NOT offered to this auto now
    const p3 = await passenger();
    const privateRide = await book(p3, { pickup: north(0.1, 'P3'), drop: north(1, 'D3'), offeredFare: est.suggestedFare });
    expect(await offeredToRider(privateRide.id)).toBeUndefined(); // carrying shared passengers -> no private rides
    const p4 = await passenger();
    const tooBig = await book(p4, { pickup: north(0.2, 'P4'), drop: north(2, 'D4'), rideType: 'SHARED', seats: 2 });
    expect(await offeredToRider(tooBig.id)).toBeUndefined(); // 3 + 2 > 4 seats
    const p5 = await passenger();
    const otherWay = await book(p5, { pickup: north(0.2, 'P5'), drop: south(2, 'D5'), rideType: 'SHARED', seats: 1 });
    expect(await offeredToRider(otherWay.id)).toBeUndefined(); // going the other way
    for (const [tok, r] of [[p3, privateRide], [p4, tooBig], [p5, otherWay]] as const) {
      await post(`/rides/${r.id}/cancel`, { reason: 'changed_plans' }, tok).expect(200);
    }

    // ---- the rider sees both passengers
    const live = (await get('/rides/active/all?as=driver', rider.token).expect(200)).body.rides as RideView[];
    expect(live.map((r) => r.id).sort()).toEqual([r1.id, r2.id].sort());

    // ---- passenger 1 rides and gets off -> their seat is free again
    const p1View = (await get(`/rides/${r1.id}`, p1).expect(200)).body as RideView;
    await post(`/rides/${r1.id}/arrived`, {}, rider.token).expect(200);
    await post(`/rides/${r1.id}/start`, { otp: p1View.tripOtp }, rider.token).expect(200);
    await post(`/rides/${r1.id}/complete`, {}, rider.token).expect(200);
    expect(await seatsInUse()).toBe(2);

    // ---- passenger 2 cancels -> the auto is empty and free for anything
    await post(`/rides/${r2.id}/cancel`, { reason: 'changed_plans' }, p2).expect(200);
    expect(await seatsInUse()).toBe(0);
    expect((await get('/rides/active/all?as=driver', rider.token).expect(200)).body.rides).toEqual([]);
  }, 120_000); // ~40 requests to the cloud database

  it('validates shared bookings', async () => {
    const p = await passenger();
    await post('/rides', { pickup: north(0.1, 'X'), drop: north(1, 'Y'), rideType: 'SHARED', seats: 4 }, p).set('Idempotency-Key', randomPhone()).expect(400);
    await post('/rides', { pickup: north(0.1, 'X'), drop: north(1, 'Y'), rideType: 'PRIVATE', seats: 2, offeredFare: 9000 }, p).set('Idempotency-Key', randomPhone()).expect(400);
    await post('/rides', { pickup: north(0.1, 'X'), drop: north(1, 'Y') }, p).set('Idempotency-Key', randomPhone()).expect(400); // private needs a price
  });
});
