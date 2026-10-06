/**
 * Location flow against real Redis + Postgres:
 * go online -> GPS pings -> nearby search -> history flush -> stale cleanup -> offline
 */
import request from 'supertest';
import { ErrorCode } from '@autoride/types';
import { RedisKeys } from '../src/infrastructure/redis-keys';
import { bearer, createTestApp, login, randomPhone, type TestApp } from './helpers';

// Near Dhamboji Chowk
const START = { lat: 28.0515, lng: 81.6195 };
const now = () => new Date().toISOString();

describe('Location (e2e)', () => {
  let t: TestApp;
  let driverId: string;
  let driverToken: string;
  let adminToken: string;

  beforeAll(async () => {
    t = await createTestApp();
    // Seeded, already-approved driver with a vehicle
    const driver = await login(t.app, '9800000119', 'DRIVER');
    driverId = driver.user.id;
    driverToken = driver.tokens.accessToken;
    adminToken = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
  });

  afterAll(async () => {
    await request(t.app).post('/api/v1/drivers/me/offline').set(...bearer(driverToken));
    await t.close();
  });

  it('unapproved drivers cannot go online', async () => {
    const fresh = await login(t.app, randomPhone(), 'DRIVER');
    const res = await request(t.app)
      .post('/api/v1/drivers/me/online')
      .set(...bearer(fresh.tokens.accessToken))
      .send(START)
      .expect(403);
    expect(res.body.error.code).toBe(ErrorCode.DRIVER_NOT_APPROVED);
  });

  it('pings while offline are refused with DRIVER_OFFLINE', async () => {
    await request(t.app).post('/api/v1/drivers/me/offline').set(...bearer(driverToken)).expect(200);
    const res = await request(t.app)
      .post('/api/v1/drivers/me/location')
      .set(...bearer(driverToken))
      .send({ points: [{ ...START, recordedAt: now() }] })
      .expect(409);
    expect(res.body.error.code).toBe(ErrorCode.DRIVER_OFFLINE);
  });

  it('online -> ping -> shows up in nearby search at the new position', async () => {
    const online = await request(t.app).post('/api/v1/drivers/me/online').set(...bearer(driverToken)).send(START).expect(200);
    expect(online.body.online).toBe(true);

    const moved = { lat: 28.053, lng: 81.621 };
    const ping = await request(t.app)
      .post('/api/v1/drivers/me/location')
      .set(...bearer(driverToken))
      .send({ points: [{ ...moved, accuracy: 8, heading: 45, recordedAt: now() }] })
      .expect(200);
    expect(ping.body.accepted).toBe(1);

    const nearby = await request(t.app)
      .get('/api/v1/admin/location/nearby')
      .query({ lat: moved.lat, lng: moved.lng, radiusMeters: 500 })
      .set(...bearer(adminToken))
      .expect(200);
    const me = nearby.body.drivers.find((d: { userId: string }) => d.userId === driverId);
    expect(me).toMatchObject({ heading: 45 });
    expect(me.distanceMeters).toBeLessThan(5);

    const status = await request(t.app).get('/api/v1/drivers/me/online-status').set(...bearer(driverToken)).expect(200);
    expect(status.body.online).toBe(true);
  });

  it('riders cannot use the nearby admin endpoint', async () => {
    const rider = await login(t.app, randomPhone(), 'RIDER');
    await request(t.app)
      .get('/api/v1/admin/location/nearby')
      .query(START)
      .set(...bearer(rider.tokens.accessToken))
      .expect(403);
  });

  it('flushes GPS history to Postgres and updates the last known location', async () => {
    const saved = await t.container.services.locationService.flushSamples();
    expect(saved).toBeGreaterThanOrEqual(1);
    const rows = await t.container.infra.db.$queryRaw<Array<{ lat: number }>>`
      SELECT ST_Y("lastLocation"::geometry) AS lat FROM driver_profiles WHERE "userId" = ${driverId}::uuid`;
    expect(rows[0]?.lat).toBeCloseTo(28.053, 3);
  });

  it('a driver whose phone stops sending GPS is set offline automatically', async () => {
    // Simulate 90s of silence: the live key expires.
    await t.container.infra.redis.del(RedisKeys.driverLive(driverId));
    const stale = await t.container.services.locationService.cleanupStale();
    expect(stale).toContain(driverId);

    const status = await request(t.app).get('/api/v1/drivers/me/online-status').set(...bearer(driverToken)).expect(200);
    expect(status.body.online).toBe(false);
    const profile = await t.container.infra.db.driverProfile.findUnique({ where: { userId: driverId } });
    expect(profile?.isOnline).toBe(false);
  });
});
