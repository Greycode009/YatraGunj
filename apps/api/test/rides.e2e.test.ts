/**
 * The whole ride flow against real Postgres + Redis, including Socket.IO:
 * estimate -> request -> drivers get it -> offer + counter-offer -> rider accepts
 * -> live GPS to rider -> arrived -> start with code -> complete -> earnings.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as connect, type Socket } from 'socket.io-client';
import {
  type DriverLocationUpdate,
  ErrorCode,
  type FareEstimate,
  type RideBidView,
  type RideRequestForDriver,
  type RideView,
  SocketEvents,
} from '@autoride/types';
import { createSocketServer, type SocketServerHandle } from '../src/infrastructure/socket';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

// Pickup near Dhamboji Chowk, drop near BP Chowk (~700 m)
const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk, near the bank' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };

/** Resolve on the next `event` from `socket` (or fail after 5 s). */
function nextEvent<T>(socket: Socket, event: string, match: (payload: T) => boolean = () => true): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), 5000);
    const handler = (payload: T) => {
      if (!match(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

describe('Ride flow (e2e)', () => {
  let t: TestApp;
  let server: Server;
  let sockets: SocketServerHandle;
  let baseUrl: string;
  const clients: Socket[] = [];

  let riderToken: string;
  let driverA: { id: string; token: string };
  let driverB: { id: string; token: string };

  async function openSocket(token: string): Promise<Socket> {
    const socket = connect(baseUrl, { auth: { token }, transports: ['websocket'] });
    clients.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return socket;
  }

  async function onlineDriver(phone: string, at: { lat: number; lng: number }) {
    const res = await login(t.app, phone, 'DRIVER');
    await request(t.app).post('/api/v1/drivers/me/online').set(...bearer(res.tokens.accessToken)).send(at).expect(200);
    return { id: res.user.id, token: res.tokens.accessToken };
  }

  async function requestRide(token: string, offeredFare: number, key = randomPhone()) {
    return request(t.app)
      .post('/api/v1/rides')
      .set(...bearer(token))
      .set('Idempotency-Key', key)
      .send({ pickup: PICKUP, drop: DROP, offeredFare });
  }

  beforeAll(async () => {
    t = await createTestApp();
    server = createServer(t.app);
    sockets = await createSocketServer(server, t.container.services.tokenService.verifyAccessToken, t.container.infra.realtime);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    // Take every other auto offline so only our two test drivers are near the pickup.
    const others = await t.container.infra.redis.zrange('location:online-drivers', 0, -1);
    for (const id of others) await t.container.services.locationService.goOffline(id);

    driverA = await onlineDriver('9800000116', { lat: 28.0521, lng: 81.6201 }); // ~90 m away
    driverB = await onlineDriver('9800000117', { lat: 28.0535, lng: 81.6185 }); // ~250 m away
    await freeDrivers(t, [driverA.id, driverB.id]);
    riderToken = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
  });

  afterAll(async () => {
    for (const c of clients) c.disconnect();
    for (const d of [driverA, driverB]) {
      await request(t.app).post('/api/v1/drivers/me/offline').set(...bearer(d.token));
    }
    await sockets.close();
    await t.close();
  });

  it('estimates a fare with an allowed offer range', async () => {
    const res = await request(t.app).post('/api/v1/rides/estimate').set(...bearer(riderToken)).send({ pickup: PICKUP, drop: DROP }).expect(200);
    const est = res.body as FareEstimate;
    expect(est.suggestedFare).toBeGreaterThanOrEqual(5000); // at least the Rs 50 minimum
    expect(est.minFare).toBeLessThanOrEqual(est.suggestedFare);
    expect(est.maxFare).toBeGreaterThan(est.suggestedFare);
  });

  it('rejects offers outside the range and requests without an Idempotency-Key', async () => {
    const low = await requestRide(riderToken, 100);
    expect(low.status).toBe(400);
    expect(low.body.error.code).toBe(ErrorCode.FARE_OUT_OF_RANGE);

    await request(t.app).post('/api/v1/rides').set(...bearer(riderToken)).send({ pickup: PICKUP, drop: DROP, offeredFare: 6000 }).expect(400);
  });

  it('full ride: request -> offers -> accept -> live GPS -> arrive -> start -> complete', async () => {
    const riderSocket = await openSocket(riderToken);
    const socketA = await openSocket(driverA.token);
    const socketB = await openSocket(driverB.token);

    const est = (await request(t.app).post('/api/v1/rides/estimate').set(...bearer(riderToken)).send({ pickup: PICKUP, drop: DROP })).body as FareEstimate;

    // --- request (drivers get it over the socket)
    const gotRequestA = nextEvent<RideRequestForDriver>(socketA, SocketEvents.RIDE_REQUEST);
    const gotRequestB = nextEvent<RideRequestForDriver>(socketB, SocketEvents.RIDE_REQUEST);
    const key = `test-${Date.now()}`;
    const created = await requestRide(riderToken, est.suggestedFare, key);
    expect(created.status).toBe(201);
    const ride = created.body as RideView;
    expect(ride.status).toBe('BIDDING');
    expect(ride.tripOtp).toBeNull(); // no code until a driver is assigned

    const reqA = await gotRequestA;
    await gotRequestB;
    expect(reqA).toMatchObject({ rideId: ride.id, offeredFare: est.suggestedFare });
    expect(reqA.pickup.landmark).toBe(PICKUP.landmark);
    expect(reqA.pickupDistanceMeters).toBeLessThan(200);

    // Same Idempotency-Key = same ride, no duplicate. A new key = "already have a ride".
    const replay = await requestRide(riderToken, est.suggestedFare, key);
    expect(replay.body.id).toBe(ride.id);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    const second = await requestRide(riderToken, est.suggestedFare);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe(ErrorCode.RIDE_ALREADY_ACTIVE);

    // Drivers can also fetch their open requests (app reopened)
    const open = await request(t.app).get('/api/v1/drivers/me/ride-requests').set(...bearer(driverA.token)).expect(200);
    expect(open.body.map((r: RideRequestForDriver) => r.rideId)).toContain(ride.id);

    // --- offers: A accepts the rider's price, B counter-offers (rider sees both live)
    const bidEvents: RideBidView[] = [];
    riderSocket.on(SocketEvents.RIDE_BID, (b: RideBidView) => bidEvents.push(b));

    await request(t.app).post(`/api/v1/rides/${ride.id}/offers`).set(...bearer(driverA.token)).send({ amount: est.suggestedFare }).expect(201);
    const counter = est.suggestedFare + 1000;
    const tooHigh = await request(t.app).post(`/api/v1/rides/${ride.id}/offers`).set(...bearer(driverB.token)).send({ amount: est.maxFare + 500 });
    expect(tooHigh.body.error.code).toBe(ErrorCode.FARE_OUT_OF_RANGE);
    const bidB = (await request(t.app).post(`/api/v1/rides/${ride.id}/offers`).set(...bearer(driverB.token)).send({ amount: counter }).expect(201)).body as RideBidView;
    expect(bidB.isCounterOffer).toBe(true);
    expect(bidB.driver.plateNumber).toMatch(/^LU-05-001-PA-/);

    const offers = (await request(t.app).get(`/api/v1/rides/${ride.id}/offers`).set(...bearer(riderToken)).expect(200)).body as RideBidView[];
    expect(offers.map((o) => o.amount)).toEqual([est.suggestedFare, counter]); // cheapest first
    await new Promise((r) => setTimeout(r, 200));
    expect(bidEvents.length).toBe(2);

    // --- rider accepts B's counter-offer
    const closedForA = nextEvent<{ rideId: string }>(socketA, SocketEvents.RIDE_REQUEST_CLOSED);
    const driverBUpdate = nextEvent<RideView>(socketB, SocketEvents.RIDE_UPDATED);
    const accepted = (await request(t.app).post(`/api/v1/rides/${ride.id}/offers/accept`).set(...bearer(riderToken)).send({ bidId: bidB.id }).expect(200)).body as RideView;
    expect(accepted.status).toBe('DRIVER_ARRIVING');
    expect(accepted.agreedFare).toBe(counter);
    expect(accepted.driver?.userId).toBe(driverB.id);
    expect(accepted.tripOtp).toMatch(/^\d{4}$/);

    expect((await closedForA).rideId).toBe(ride.id); // A's request disappears
    const bView = await driverBUpdate;
    expect(bView.tripOtp).toBeNull(); // the driver never sees the code
    expect(bView.rider?.phone).toMatch(/^\+977/); // ...but can now call the rider

    // Too late for anyone else
    const late = await request(t.app).post(`/api/v1/rides/${ride.id}/offers`).set(...bearer(driverA.token)).send({ amount: est.suggestedFare });
    expect(late.body.error.code).toBe(ErrorCode.RIDE_NOT_AVAILABLE);
    await request(t.app).post(`/api/v1/rides/${ride.id}/arrived`).set(...bearer(driverA.token)).expect(403);

    // --- driver B's GPS reaches the rider live
    await new Promise((r) => setTimeout(r, 300)); // let room joins settle
    const gotLocation = nextEvent<DriverLocationUpdate>(riderSocket, SocketEvents.DRIVER_LOCATION, (u) => u.lat === 28.0528);
    await request(t.app)
      .post('/api/v1/drivers/me/location')
      .set(...bearer(driverB.token))
      .send({ points: [{ lat: 28.0528, lng: 81.619, accuracy: 5, recordedAt: new Date().toISOString() }] })
      .expect(200);
    expect((await gotLocation).rideId).toBe(ride.id);

    // --- trip
    const early = await request(t.app).post(`/api/v1/rides/${ride.id}/start`).set(...bearer(driverB.token)).send({ otp: accepted.tripOtp });
    expect(early.body.error.code).toBe(ErrorCode.INVALID_STATUS_TRANSITION); // must arrive first

    await request(t.app).post(`/api/v1/rides/${ride.id}/arrived`).set(...bearer(driverB.token)).expect(200);
    const wrongOtp = accepted.tripOtp === '0000' ? '1111' : '0000';
    const bad = await request(t.app).post(`/api/v1/rides/${ride.id}/start`).set(...bearer(driverB.token)).send({ otp: wrongOtp });
    expect(bad.body.error.code).toBe(ErrorCode.TRIP_OTP_INVALID);

    const riderSeesStart = nextEvent<RideView>(riderSocket, SocketEvents.RIDE_UPDATED, (r) => r.status === 'IN_PROGRESS');
    await request(t.app).post(`/api/v1/rides/${ride.id}/start`).set(...bearer(driverB.token)).send({ otp: accepted.tripOtp }).expect(200);
    await riderSeesStart;

    // Rider can't cancel once the trip started
    await request(t.app).post(`/api/v1/rides/${ride.id}/cancel`).set(...bearer(riderToken)).send({ reason: 'changed_plans' }).expect(409);

    const done = (await request(t.app).post(`/api/v1/rides/${ride.id}/complete`).set(...bearer(driverB.token)).expect(200)).body as RideView;
    expect(done.status).toBe('COMPLETED');

    const stats = await request(t.app).get('/api/v1/drivers/me/stats/today').set(...bearer(driverB.token)).expect(200);
    expect(stats.body.rides).toBeGreaterThanOrEqual(1);
    expect(stats.body.earnings).toBeGreaterThanOrEqual(counter);

    // Both are free again
    expect((await request(t.app).get('/api/v1/rides/active').set(...bearer(riderToken))).body.ride).toBeNull();
    expect((await request(t.app).get('/api/v1/rides/active?as=driver').set(...bearer(driverB.token))).body.ride).toBeNull();
  });

  it('a driver can only be assigned once, even with two riders accepting at the same time', async () => {
    const rider2 = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const rider3 = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const r2 = (await requestRide(rider2, 6000)).body as RideView;
    const r3 = (await requestRide(rider3, 6000)).body as RideView;

    // Driver A offers on both rides
    const b2 = (await request(t.app).post(`/api/v1/rides/${r2.id}/offers`).set(...bearer(driverA.token)).send({ amount: 6000 }).expect(201)).body as RideBidView;
    const b3 = (await request(t.app).post(`/api/v1/rides/${r3.id}/offers`).set(...bearer(driverA.token)).send({ amount: 6000 }).expect(201)).body as RideBidView;

    // Both riders accept "at once": exactly one wins
    const results = await Promise.all([
      request(t.app).post(`/api/v1/rides/${r2.id}/offers/accept`).set(...bearer(rider2)).send({ bidId: b2.id }),
      request(t.app).post(`/api/v1/rides/${r3.id}/offers/accept`).set(...bearer(rider3)).send({ bidId: b3.id }),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409)?.body.error.code).toBe(ErrorCode.DRIVER_BUSY);

    // Clean up: driver cancels the won ride, the other rider cancels theirs
    const won = results.find((r) => r.status === 200)!.body as RideView;
    await request(t.app).post(`/api/v1/rides/${won.id}/cancel`).set(...bearer(driverA.token)).send({ reason: 'vehicle_problem' }).expect(200);
    const lostRide = won.id === r2.id ? r3 : r2;
    const lostRider = won.id === r2.id ? rider3 : rider2;
    const cancelled = await request(t.app).post(`/api/v1/rides/${lostRide.id}/cancel`).set(...bearer(lostRider)).send({ reason: 'changed_plans' }).expect(200);
    expect(cancelled.body.status).toBe('CANCELLED_BY_RIDER');
  });

  it('tells the rider quickly when no auto is around', async () => {
    const rider = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    // Somewhere with no online autos (Kohalpur, ~15 km away)
    const far = { lat: 28.2, lng: 81.69 };
    const est = (await request(t.app).post('/api/v1/rides/estimate').set(...bearer(rider)).send({ pickup: far, drop: { lat: 28.21, lng: 81.7 } })).body as FareEstimate;
    const ride = (await request(t.app)
      .post('/api/v1/rides')
      .set(...bearer(rider))
      .set('Idempotency-Key', `far-${Date.now()}`)
      .send({ pickup: far, drop: { lat: 28.21, lng: 81.7 }, offeredFare: est.suggestedFare })
      .expect(201)).body as RideView;

    // A "next wave" job was scheduled; run the remaining waves + final check directly.
    expect(t.scheduler.jobs.some((j) => j.name === 'dispatch-wave' && (j.data as { rideId: string }).rideId === ride.id)).toBe(true);
    for (const wave of [1, 2]) await t.container.services.matchingService.dispatchWave(ride.id, wave);
    await t.container.services.matchingService.finalCheck(ride.id);

    const after = await request(t.app).get(`/api/v1/rides/${ride.id}`).set(...bearer(rider)).expect(200);
    expect(after.body.status).toBe('NO_DRIVER_FOUND');
    expect((await request(t.app).get('/api/v1/rides/active').set(...bearer(rider))).body.ride).toBeNull();
  });
});
