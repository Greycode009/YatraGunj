/**
 * Phase 13 features against the real database:
 *   - saved places: Home / Work shortcuts + recent destinations from completed rides
 *   - support tickets: report a finished ride, admin replies (push), dismiss, limits
 */
import request from 'supertest';
import { type AdminComplaint, type ComplaintView, ErrorCode, type FareEstimate, type RideView, type SavedPlacesView } from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, RecordingPushProvider, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };
const HOSPITAL = { lat: 28.0602, lng: 81.6168, landmark: 'Bheri hospital gate' };

describe('Saved places + support tickets (e2e)', () => {
  const push = new RecordingPushProvider();
  let t: TestApp;
  let admin: string;
  let driver: { id: string; token: string };
  let passenger: { id: string; token: string };
  let fare: number;

  const get = (path: string, token: string) => request(t.app).get(`/api/v1${path}`).set(...bearer(token));
  const post = (path: string, token: string, body: object = {}) => request(t.app).post(`/api/v1${path}`).set(...bearer(token)).send(body);
  const put = (path: string, token: string, body: object) => request(t.app).put(`/api/v1${path}`).set(...bearer(token)).send(body);
  const del = (path: string, token: string) => request(t.app).delete(`/api/v1${path}`).set(...bearer(token));

  /** A finished ride (passenger -> our test rider) with the given destination. */
  async function completedRide(drop = DROP): Promise<string> {
    const res = await post('/rides', passenger.token, { pickup: PICKUP, drop, offeredFare: fare }).set('Idempotency-Key', randomPhone()).expect(201);
    const id = (res.body as RideView).id;
    await t.container.infra.db.ride.update({
      where: { id },
      data: { driverId: driver.id, status: 'COMPLETED', agreedFare: fare, finalFare: fare, assignedAt: new Date(), completedAt: new Date() },
    });
    await t.container.infra.db.riderProfile.update({ where: { userId: passenger.id }, data: { activeRideId: null } });
    return id;
  }

  beforeAll(async () => {
    t = await createTestApp({ push });
    admin = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    const d = await login(t.app, '9800000116', 'DRIVER');
    driver = { id: d.user.id, token: d.tokens.accessToken };
    await freeDrivers(t, [driver.id]);
    const p = await login(t.app, randomPhone(), 'RIDER');
    passenger = { id: p.user.id, token: p.tokens.accessToken };
    const est = await post('/rides/estimate', passenger.token, { pickup: PICKUP, drop: DROP }).expect(200);
    fare = (est.body as FareEstimate).suggestedFare;
  });

  afterAll(async () => {
    await freeDrivers(t, [driver.id]);
    await t.close();
  });

  // ---------------------------------------------------------------- saved places

  it('saves Home and Work, lists recent destinations without duplicates, and forgets a place', async () => {
    const empty = (await get('/riders/me/places', passenger.token).expect(200)).body as SavedPlacesView;
    expect(empty).toEqual({ saved: [], recent: [] });

    await put('/riders/me/places/HOME', passenger.token, { lat: 28.0498, lng: 81.6143, landmark: 'Tribhuvan chowk, blue gate' }).expect(200);
    await put('/riders/me/places/WORK', passenger.token, { lat: 28.0555, lng: 81.6265 }).expect(200);
    await put('/riders/me/places/SCHOOL', passenger.token, { lat: 1, lng: 1 }).expect(400);

    // Two rides to the same spot + one elsewhere -> 2 recent places, newest first
    await completedRide(DROP);
    await completedRide({ ...DROP, lat: DROP.lat + 0.0002 }); // 20 m away = same spot
    await completedRide(HOSPITAL);

    const view = (await get('/riders/me/places', passenger.token).expect(200)).body as SavedPlacesView;
    expect(view.saved.map((p) => p.kind)).toEqual(['HOME', 'WORK']);
    expect(view.saved[0]).toMatchObject({ landmark: 'Tribhuvan chowk, blue gate' });
    expect(view.saved[1]).toMatchObject({ landmark: null });
    expect(view.recent.map((p) => p.landmark)).toEqual(['Bheri hospital gate', 'BP Chowk']);

    await del('/riders/me/places/WORK', passenger.token).expect(204);
    const after = (await get('/riders/me/places', passenger.token).expect(200)).body as SavedPlacesView;
    expect(after.saved.map((p) => p.kind)).toEqual(['HOME']);

    // riders (drivers) have no saved places
    await get('/riders/me/places', driver.token).expect(403);
  });

  // ---------------------------------------------------------------- support

  it('passenger reports a finished ride; admin replies -> push; second report is blocked', async () => {
    const rideId = await completedRide();
    push.sent.length = 0;

    // bad input / wrong category for a passenger
    await post('/support/complaints', passenger.token, { rideId, category: 'overcharged', description: 'hi' }).expect(400);
    const wrongSide = await post('/support/complaints', passenger.token, { rideId, category: 'not_paid', description: 'He did not pay me' }).expect(400);
    expect(wrongSide.body.error.code).toBe(ErrorCode.VALIDATION_FAILED);

    const created = (
      await post('/support/complaints', passenger.token, { rideId, category: 'overcharged', description: 'The rider asked for Rs 20 more than agreed.' }).expect(201)
    ).body as ComplaintView;
    expect(created).toMatchObject({ rideId, category: 'overcharged', status: 'OPEN', reply: null });

    const again = await post('/support/complaints', passenger.token, { rideId, category: 'rude', description: 'Also rude to me' }).expect(409);
    expect(again.body.error.code).toBe(ErrorCode.COMPLAINT_ALREADY_OPEN);

    // someone else can't report a ride they weren't on
    const stranger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const notMine = await post('/support/complaints', stranger, { rideId, category: 'rude', description: 'not my ride' }).expect(400);
    expect(notMine.body.error.code).toBe(ErrorCode.COMPLAINT_NOT_ALLOWED);

    // admin sees it with names and the ride; non-admin can't
    await get('/admin/complaints', passenger.token).expect(403);
    const open = (await get('/admin/complaints?status=OPEN', admin).expect(200)).body as AdminComplaint[];
    const ticket = open.find((c) => c.id === created.id);
    expect(ticket).toBeDefined();
    expect(ticket).toMatchObject({
      reporterRole: 'RIDER',
      reporter: { userId: passenger.id },
      against: { userId: driver.id },
      ride: { id: rideId, status: 'COMPLETED', fare },
    });

    // "looking into it" keeps it open and notifies; the final reply resolves it
    const inReview = (await post(`/admin/complaints/${created.id}/reply`, admin, { message: 'We are checking with the rider.', status: 'IN_REVIEW' }).expect(200)).body as AdminComplaint;
    expect(inReview.status).toBe('IN_REVIEW');
    const resolved = (await post(`/admin/complaints/${created.id}/reply`, admin, { message: 'Sorry about that. Rs 20 has been credited for your next ride.' }).expect(200)).body as AdminComplaint;
    expect(resolved).toMatchObject({ status: 'RESOLVED', reply: 'Sorry about that. Rs 20 has been credited for your next ride.' });
    expect(resolved.repliedAt).not.toBeNull();
    await post(`/admin/complaints/${created.id}/reply`, admin, { message: 'again' }).expect(409);

    // the passenger sees the reply in "my reports"; no push without a registered phone
    const mine = (await get('/support/complaints', passenger.token).expect(200)).body as { items: ComplaintView[] };
    expect(mine.items[0]).toMatchObject({ id: created.id, status: 'RESOLVED', reply: resolved.reply });

    // once the ticket is closed, a new report about the same ride is allowed
    await post('/support/complaints', passenger.token, { rideId, category: 'lost_item', description: 'I left my umbrella in the auto.' }).expect(201);
  });

  it('pushes the reply to a registered phone, and rider reports can be dismissed', async () => {
    await post('/users/me/devices', passenger.token, { token: 'ExponentPushToken[support-test]', platform: 'ANDROID', app: 'RIDER' }).expect(204);
    const rideId = await completedRide();
    push.sent.length = 0;

    const mine = (await post('/support/complaints', passenger.token, { rideId, category: 'other', description: 'Wrong fare shown in the app.' }).expect(201)).body as ComplaintView;
    await post(`/admin/complaints/${mine.id}/reply`, admin, { message: 'Fixed, thank you!' }).expect(200);
    const sent = push.sent.find((m) => m.to === 'ExponentPushToken[support-test]');
    expect(sent).toBeDefined();
    expect(sent?.body).toBe('Fixed, thank you!');
    expect(sent?.data).toEqual({ type: 'support', complaintId: mine.id });

    // the rider reports the same ride from their side -> dismissed without a reply
    const byRider = (await post('/support/complaints?as=driver', driver.token, { rideId, category: 'not_paid', description: 'Passenger paid Rs 20 less.' }).expect(201)).body as ComplaintView;
    const dismissed = (await post(`/admin/complaints/${byRider.id}/dismiss`, admin).expect(200)).body as AdminComplaint;
    expect(dismissed).toMatchObject({ status: 'DISMISSED', reporterRole: 'DRIVER', reporter: { userId: driver.id }, against: { userId: passenger.id } });
    await post(`/admin/complaints/${byRider.id}/dismiss`, admin).expect(409);

    const all = (await get('/admin/complaints', admin).expect(200)).body as AdminComplaint[];
    expect(all.some((c) => c.id === byRider.id)).toBe(true);
  });
});
