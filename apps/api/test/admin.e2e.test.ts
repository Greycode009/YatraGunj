/** Admin dashboard endpoints: overview numbers, phone search, live map data. */
import request from 'supertest';
import type { AdminOnlineDriver, AdminOverview } from '@autoride/types';
import { bearer, createTestApp, login, type TestApp } from './helpers';

describe('Admin dashboard (e2e)', () => {
  let t: TestApp;
  let adminToken: string;
  let driverToken: string;
  let driverId: string;

  beforeAll(async () => {
    t = await createTestApp();
    adminToken = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    const driver = await login(t.app, '9800000118', 'DRIVER'); // seeded, approved
    driverToken = driver.tokens.accessToken;
    driverId = driver.user.id;
  });

  afterAll(async () => {
    await request(t.app).post('/api/v1/drivers/me/offline').set(...bearer(driverToken));
    await t.close();
  });

  it('returns dashboard numbers', async () => {
    const res = await request(t.app).get('/api/v1/admin/overview').set(...bearer(adminToken)).expect(200);
    const body = res.body as AdminOverview;
    expect(body.drivers.APPROVED).toBeGreaterThanOrEqual(20);
    expect(body.driversTotal).toBeGreaterThanOrEqual(body.drivers.APPROVED);
    expect(body.ridersTotal).toBeGreaterThanOrEqual(3);
    expect(typeof body.onlineNow).toBe('number');
  });

  it('finds a driver by phone, in any format', async () => {
    for (const phone of ['9800000118', '+9779800000118']) {
      const res = await request(t.app).get('/api/v1/admin/drivers').query({ phone }).set(...bearer(adminToken)).expect(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].userId).toBe(driverId);
    }
    const none = await request(t.app).get('/api/v1/admin/drivers').query({ phone: '9811999999' }).set(...bearer(adminToken)).expect(200);
    expect(none.body.items).toEqual([]);
  });

  it('shows online autos with name and plate for the live map', async () => {
    await request(t.app).post('/api/v1/drivers/me/online').set(...bearer(driverToken)).send({ lat: 28.06, lng: 81.62 }).expect(200);
    const res = await request(t.app).get('/api/v1/admin/live/drivers').set(...bearer(adminToken)).expect(200);
    const me = (res.body as AdminOnlineDriver[]).find((d) => d.userId === driverId);
    expect(me).toMatchObject({ phone: '+9779800000118', lat: 28.06, lng: 81.62 });
    expect(me?.plateNumber).toMatch(/^LU-05-001-PA-/);
  });

  it('is admin-only', async () => {
    await request(t.app).get('/api/v1/admin/overview').set(...bearer(driverToken)).expect(403);
    await request(t.app).get('/api/v1/admin/live/drivers').expect(401);
  });
});
