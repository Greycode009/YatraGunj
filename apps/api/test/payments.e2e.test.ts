/**
 * Payments + commission + rider wallet against the real database, with the
 * mock gateway (PAYMENTS_MODE=mock in tests). The browser steps are done the
 * way a phone's browser would: GET /pay/<id> -> mock page -> POST result.
 */
import request from 'supertest';
import {
  type AdminUserDetail,
  ErrorCode,
  type FareEstimate,
  type RiderWalletView,
  type RideView,
  type StartPaymentResponse,
} from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };

describe('Payments, commission and wallet (e2e)', () => {
  let t: TestApp;
  let admin: string;
  let rider: { id: string; token: string };

  const api = (method: 'get' | 'post' | 'put', path: string, token: string, body?: object) => {
    const r = request(t.app)[method](`/api/v1${path}`).set(...bearer(token));
    return body ? r.send(body) : r;
  };
  const wallet = async () => (await api('get', '/drivers/me/wallet', rider.token).expect(200)).body as RiderWalletView;

  /** A passenger books, our rider is put on the ride (matching is tested elsewhere). */
  async function assignedRide(): Promise<{ passenger: string; ride: RideView; fare: number }> {
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const est = (await api('post', '/rides/estimate', passenger, { pickup: PICKUP, drop: DROP }).expect(200)).body as FareEstimate;
    const res = await api('post', '/rides', passenger, { pickup: PICKUP, drop: DROP, offeredFare: est.suggestedFare }).set('Idempotency-Key', randomPhone()).expect(201);
    const id = (res.body as RideView).id;
    const db = t.container.infra.db;
    await db.ride.update({ where: { id }, data: { driverId: rider.id, status: 'DRIVER_ARRIVING', assignedAt: new Date(), agreedFare: est.suggestedFare } });
    await db.driverProfile.update({ where: { userId: rider.id }, data: { currentRideId: id } });
    return { passenger, ride: (await api('get', `/rides/${id}`, passenger).expect(200)).body as RideView, fare: est.suggestedFare };
  }

  async function finishRide(ride: RideView, passenger: string): Promise<RideView> {
    const code = ((await api('get', `/rides/${ride.id}`, passenger).expect(200)).body as RideView).tripOtp;
    await api('post', `/rides/${ride.id}/arrived`, rider.token).expect(200);
    await api('post', `/rides/${ride.id}/start`, rider.token, { otp: code }).expect(200);
    return (await api('post', `/rides/${ride.id}/complete`, rider.token).expect(200)).body as RideView;
  }

  /** What the phone's browser does with a checkoutUrl on the mock gateway. */
  async function payInBrowser(checkoutUrl: string, result: 'success' | 'cancel'): Promise<string> {
    const path = new URL(checkoutUrl).pathname;
    const checkout = await request(t.app).get(path).expect(303);
    expect(checkout.headers.location).toMatch(/\/pay\/[0-9a-f-]+\/mock$/);
    const mockPath = new URL(checkout.headers.location!).pathname;
    const page = await request(t.app).get(`${mockPath}?lang=en`).expect(200);
    expect(page.headers['content-security-policy']).toMatch(/form-action 'self'/);
    const done = await request(t.app).post(`${mockPath}?lang=en`).type('form').send({ result }).expect(200);
    return done.text;
  }

  beforeAll(async () => {
    t = await createTestApp();
    admin = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    const r = await login(t.app, '9800000112', 'DRIVER');
    rider = { id: r.user.id, token: r.tokens.accessToken };
    await freeDrivers(t, [rider.id]);
    // fresh wallet for this test rider
    await t.container.infra.db.walletEntry.deleteMany({ where: { userId: rider.id } });
    await t.container.infra.db.riderWallet.deleteMany({ where: { userId: rider.id } });
  });

  afterAll(async () => {
    await freeDrivers(t, [rider.id]);
    await t.close();
  });

  it('cash ride: AutoRide takes its commission from the rider’s balance', async () => {
    const { passenger, ride, fare } = await assignedRide();
    expect(ride.payment).toEqual({ method: 'CASH', paid: false, paidAt: null });
    const done = await finishRide(ride, passenger);
    const commission = Math.round(fare * 0.1);
    expect(done.commission).toBe(commission); // the rider sees it
    expect(((await api('get', `/rides/${ride.id}`, passenger).expect(200)).body as RideView).commission).toBeNull(); // the passenger doesn't

    const w = await wallet();
    expect(w.balance).toBe(-commission);
    expect(w.entries[0]).toMatchObject({ type: 'COMMISSION', amount: -commission, rideId: ride.id });
    expect(w.canTakeRides).toBe(true);
  });

  it('online ride: passenger pays with eSewa, the rider is credited the fare, never twice', async () => {
    const before = (await wallet()).balance;
    const { passenger, ride, fare } = await assignedRide();

    // choose eSewa during the ride -> the rider sees it
    await api('put', `/rides/${ride.id}/payment-method`, passenger, { method: 'ESEWA' }).expect(204);
    expect(((await api('get', `/rides/${ride.id}`, rider.token).expect(200)).body as RideView).payment.method).toBe('ESEWA');

    const start = (await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'ESEWA' }).expect(201)).body as StartPaymentResponse;
    expect(start.amount).toBe(fare);
    // asking again gives the same open payment (no duplicates)
    expect(((await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'ESEWA' }).expect(201)).body as StartPaymentResponse).paymentId).toBe(start.paymentId);

    const page = await payInBrowser(start.checkoutUrl, 'success');
    expect(page).toContain('Payment successful');
    expect(page).toContain(`autoride://ride/${ride.id}`);

    const paid = (await api('get', `/rides/${ride.id}`, passenger).expect(200)).body as RideView;
    expect(paid.payment).toMatchObject({ method: 'ESEWA', paid: true });
    expect((await api('get', `/payments/${start.paymentId}`, passenger).expect(200)).body.status).toBe('COMPLETED');

    // the success page loaded twice must not pay twice
    await request(t.app).post(`/pay/${start.paymentId}/mock`).type('form').send({ result: 'success' }).expect(200);
    const again = await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'KHALTI' }).expect(409);
    expect(again.body.error.code).toBe(ErrorCode.ALREADY_PAID);

    await finishRide(ride, passenger);
    const commission = Math.round(fare * 0.1);
    const w = await wallet();
    expect(w.balance).toBe(before + fare - commission); // got the fare via AutoRide, minus commission
    expect(w.entries.filter((e) => e.rideId === ride.id).map((e) => e.type).sort()).toEqual(['COMMISSION', 'ONLINE_FARE']);
  });

  it('a cancelled payment changes nothing; the rider can switch to cash', async () => {
    const { passenger, ride } = await assignedRide();
    const start = (await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'KHALTI' }).expect(201)).body as StartPaymentResponse;
    const page = await payInBrowser(start.checkoutUrl, 'cancel');
    expect(page).toContain('Payment not completed');
    expect(((await api('get', `/rides/${ride.id}`, passenger).expect(200)).body as RideView).payment.paid).toBe(false);

    await api('post', `/rides/${ride.id}/cash-received`, rider.token).expect(204);
    await finishRide(ride, passenger);
    // after the ride, a cash ride can't be paid online any more (the rider already has the cash)
    const late = await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'ESEWA' }).expect(400);
    expect(late.body.error.code).toBe(ErrorCode.PAYMENT_NOT_ALLOWED);
  });

  it('owing too much blocks going online until the rider pays dues', async () => {
    // admin records a big correction against the rider
    await api('post', `/admin/users/${rider.id}/wallet`, admin, { type: 'ADJUSTMENT', amount: 200_000, negative: true, note: 'test dues' }).expect(200);
    const blocked = await api('post', '/drivers/me/online', rider.token, { lat: PICKUP.lat, lng: PICKUP.lng }).expect(403);
    expect(blocked.body.error.code).toBe(ErrorCode.DUES_LIMIT_REACHED);
    expect((await wallet()).canTakeRides).toBe(false);

    const owed = -(await wallet()).balance;
    const start = (await api('post', '/drivers/me/wallet/pay-dues', rider.token, { method: 'ESEWA' }).expect(201)).body as StartPaymentResponse;
    expect(start.amount).toBe(owed);
    const page = await payInBrowser(start.checkoutUrl, 'success');
    expect(page).toContain('autoride-driver://home');

    const w = await wallet();
    expect(w).toMatchObject({ balance: 0, canTakeRides: true });
    expect(w.entries[0]).toMatchObject({ type: 'DUES_PAYMENT', amount: owed });
    await api('post', '/drivers/me/online', rider.token, { lat: PICKUP.lat, lng: PICKUP.lng }).expect(200);
    await api('post', '/drivers/me/offline', rider.token).expect(200);
    // nothing left to pay
    await api('post', '/drivers/me/wallet/pay-dues', rider.token, { method: 'ESEWA' }).expect(400);
  });

  it('admin sees the wallet and records cash and payouts', async () => {
    await api('post', `/admin/users/${rider.id}/wallet`, admin, { type: 'PAYOUT', amount: 5000, note: 'Paid Rs 50 cash' }).expect(200);
    await api('post', `/admin/users/${rider.id}/wallet`, admin, { type: 'SETTLEMENT', amount: 5000, note: 'Got Rs 50 back' }).expect(200);
    const detail = (await api('get', `/admin/users/${rider.id}`, admin).expect(200)).body as AdminUserDetail;
    expect(detail.wallet?.balance).toBe(0);
    expect(detail.wallet?.entries.slice(0, 2).map((e) => e.type)).toEqual(['SETTLEMENT', 'PAYOUT']);
    await api('post', `/admin/users/${rider.id}/wallet`, rider.token, { type: 'PAYOUT', amount: 5000, note: 'nope' }).expect(403);
  });

  it('payment pages never show raw errors', async () => {
    const unknown = await request(t.app).get('/pay/00000000-0000-4000-8000-000000000000?lang=en').expect(200);
    expect(unknown.text).toContain('expired');
    const forged = await request(t.app).get(`/payments/esewa/return?data=${Buffer.from('{"transaction_uuid":"x"}').toString('base64')}`).expect(200);
    expect(forged.headers['content-type']).toMatch(/html/);
  });
});
