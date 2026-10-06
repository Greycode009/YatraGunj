/**
 * Phase 8 against the real database: emergency contact, SOS (+ SMS + admin desk),
 * live trip-share links (JSON + public page), push device registration and the
 * pushes that ride events trigger.
 */
import request from 'supertest';
import {
  type AdminOverview,
  type AdminSosAlert,
  ErrorCode,
  type FareEstimate,
  type RideView,
  type SharedTripView,
  type SosResult,
  type TripShareLinkView,
} from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, RecordingPushProvider, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };

describe('Safety + push (e2e)', () => {
  const push = new RecordingPushProvider();
  let t: TestApp;
  let admin: string;
  let driver: { id: string; token: string; phone: string };
  let passenger: { id: string; token: string; phone: string };

  const get = (path: string, token?: string) => {
    const r = request(t.app).get(`/api/v1${path}`);
    return token ? r.set(...bearer(token)) : r;
  };
  const post = (path: string, body: object, token: string) => request(t.app).post(`/api/v1${path}`).set(...bearer(token)).send(body);

  /** Passenger requests a ride, our test rider is put on it (status DRIVER_ARRIVING). */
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
    t = await createTestApp({ push });
    admin = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    const d = await login(t.app, '9800000114', 'DRIVER');
    driver = { id: d.user.id, token: d.tokens.accessToken, phone: d.user.phone };
    await freeDrivers(t, [driver.id]);
    const phone = randomPhone();
    const p = await login(t.app, phone, 'RIDER');
    passenger = { id: p.user.id, token: p.tokens.accessToken, phone: p.user.phone };
  });

  afterAll(async () => {
    await freeDrivers(t, [driver.id]);
    await t.close();
  });

  it('saves an emergency contact (Nepali mobile numbers only)', async () => {
    await request(t.app).put('/api/v1/riders/me/emergency-contact').set(...bearer(passenger.token)).send({ name: 'Sita', phone: '12345' }).expect(400);
    const ok = await request(t.app).put('/api/v1/riders/me/emergency-contact').set(...bearer(passenger.token)).send({ name: 'Sita Sharma', phone: '9811122233' }).expect(200);
    expect(ok.body.contact).toEqual({ name: 'Sita Sharma', phone: '+9779811122233' });
    expect((await get('/riders/me/emergency-contact', passenger.token).expect(200)).body.contact.phone).toBe('+9779811122233');
    // riders (drivers) don't have this
    await get('/riders/me/emergency-contact', driver.token).expect(403);
  });

  it('SOS: alerts admins, texts the emergency contact a live link, and does not repeat', async () => {
    const rideId = await assignedRide();
    const sms = jest.spyOn(t.container.infra.sms, 'send');

    const first = (await post('/safety/sos', { rideId, lat: 28.052, lng: 81.62 }, passenger.token).expect(201)).body as SosResult;
    expect(first).toMatchObject({ status: 'OPEN', contactNotified: true, policePhone: '100' });
    expect(sms).toHaveBeenCalledWith('+9779811122233', expect.stringContaining('/t/'));

    // pressing again = same alert, no second SMS
    const again = (await post('/safety/sos', { rideId }, passenger.token).expect(201)).body as SosResult;
    expect(again.id).toBe(first.id);
    expect(sms).toHaveBeenCalledTimes(1);
    sms.mockRestore();

    // the rider can press SOS on the same ride too (no SMS: riders have no contact here)
    const riderSos = (await post('/safety/sos', {}, driver.token).expect(201)).body as SosResult;
    expect(riderSos.contactNotified).toBe(false);

    // admin desk
    const overview = (await get('/admin/overview', admin).expect(200)).body as AdminOverview;
    expect(overview.openSos).toBeGreaterThanOrEqual(2);
    const open = (await get('/admin/sos?status=OPEN', admin).expect(200)).body as AdminSosAlert[];
    const mine = open.find((a) => a.id === first.id);
    expect(mine).toMatchObject({ raisedAs: 'RIDER', lat: 28.052, lng: 81.62, contactNotified: true, person: { userId: passenger.id } });
    expect(mine?.ride?.rider?.userId).toBe(driver.id);
    expect(open.find((a) => a.id === riderSos.id)?.raisedAs).toBe('DRIVER');

    await request(t.app).post(`/api/v1/admin/sos/${first.id}/acknowledge`).set(...bearer(admin)).expect(204);
    await request(t.app).post(`/api/v1/admin/sos/${first.id}/acknowledge`).set(...bearer(admin)).expect(409);
    await post(`/admin/sos/${first.id}/resolve`, { note: 'Called the passenger, all fine' }, admin).expect(204);
    await post(`/admin/sos/${riderSos.id}/resolve`, { note: 'Rider called, false alarm' }, admin).expect(204);
    await post(`/admin/sos/${first.id}/resolve`, { note: 'twice' }, admin).expect(409);
    await get('/admin/sos', passenger.token).expect(403);
  });

  it('trip sharing: passenger gets a link; anyone can watch, without phone numbers', async () => {
    const active = (await get('/rides/active?as=rider', passenger.token).expect(200)).body.ride as RideView;
    await post(`/rides/${active.id}/share`, {}, driver.token).expect(403);
    const link = (await post(`/rides/${active.id}/share`, {}, passenger.token).expect(200)).body as TripShareLinkView;
    expect(link.url).toMatch(/\/t\/[A-Za-z0-9_-]{22}$/);
    // same link when asked again
    expect(((await post(`/rides/${active.id}/share`, {}, passenger.token).expect(200)).body as TripShareLinkView).url).toBe(link.url);

    const token = link.url.split('/t/')[1]!;
    const res = await get(`/share/${token}`).expect(200); // no login
    const trip = res.body as SharedTripView;
    expect(trip).toMatchObject({ status: 'DRIVER_ARRIVING', live: true, pickup: { landmark: 'Dhamboji chowk' } });
    expect(trip.rider?.plateNumber).toMatch(/^LU-05-001-PA-/);
    expect(JSON.stringify(trip)).not.toContain(passenger.phone);
    expect(JSON.stringify(trip)).not.toContain(driver.phone);

    // the public page
    const page = await request(t.app).get(`/t/${token}?lang=en`).expect(200);
    expect(page.headers['content-type']).toMatch(/html/);
    expect(page.headers['content-security-policy']).toMatch(/script-src 'nonce-/);
    expect(page.text).toContain('Live trip');

    const unknown = await get('/share/AAAAAAAAAAAAAAAAAAAAAA').expect(404);
    expect(unknown.body.error.code).toBe(ErrorCode.NOT_FOUND);
  });

  it('push: registers devices and sends the right messages in the right language', async () => {
    const passengerToken = `ExponentPushToken[pass-${Date.now()}]`;
    const riderToken = `ExponentPushToken[rider-${Date.now()}]`;
    await post('/users/me/devices', { token: passengerToken, platform: 'ANDROID', app: 'RIDER' }, passenger.token).expect(204);
    await post('/users/me/devices', { token: riderToken, platform: 'ANDROID', app: 'DRIVER' }, driver.token).expect(204);
    await post('/users/me/devices', { token: `ExponentPushToken[x-${Date.now()}]`, platform: 'ANDROID', app: 'DRIVER' }, passenger.token).expect(403);
    await request(t.app).patch('/api/v1/users/me').set(...bearer(passenger.token)).send({ language: 'en' }).expect(200);

    // rider arrives -> passenger gets "Your auto has arrived" (English)
    const active = (await get('/rides/active?as=driver', driver.token).expect(200)).body.ride as RideView;
    push.sent.length = 0;
    await post(`/rides/${active.id}/arrived`, {}, driver.token).expect(200);
    const arrived = push.sent.find((m) => m.to === passengerToken);
    expect(arrived).toMatchObject({ title: 'Your auto has arrived', data: { type: 'ride', rideId: active.id } });

    // passenger cancels -> rider gets a push (rider's language: Nepali by default)
    push.sent.length = 0;
    await post(`/rides/${active.id}/cancel`, { reason: 'changed_plans' }, passenger.token).expect(200);
    const cancelled = push.sent.find((m) => m.to === riderToken);
    expect(cancelled?.title).toBe('सवारी रद्द भयो');

    // logout -> no more pushes to that phone
    await post('/users/me/devices/unregister', { token: passengerToken }, passenger.token).expect(204);
    const left = await t.container.infra.db.deviceToken.count({ where: { token: passengerToken } });
    expect(left).toBe(0);
    await t.container.infra.db.deviceToken.deleteMany({ where: { token: riderToken } });
  });
});
