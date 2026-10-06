/**
 * Abuse cases found in the Phase 11 security review, against the real database.
 */
import request from 'supertest';
import { ErrorCode, type FareEstimate, type RiderWalletView, type RideView, type StartPaymentResponse } from '@autoride/types';
import { bearer, createTestApp, freeDrivers, login, randomPhone, type TestApp } from './helpers';

const PICKUP = { lat: 28.0515, lng: 81.6195, landmark: 'Dhamboji chowk' };
const DROP = { lat: 28.057, lng: 81.616, landmark: 'BP Chowk' };

describe('Security protections (e2e)', () => {
  let t: TestApp;
  let rider: { id: string; token: string };

  const api = (method: 'get' | 'post' | 'put', path: string, token: string, body?: object) => {
    const r = request(t.app)[method](`/api/v1${path}`).set(...bearer(token));
    return body ? r.send(body) : r;
  };

  async function assignedRide(): Promise<{ passenger: string; ride: RideView }> {
    const passenger = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
    const est = (await api('post', '/rides/estimate', passenger, { pickup: PICKUP, drop: DROP }).expect(200)).body as FareEstimate;
    const res = await api('post', '/rides', passenger, { pickup: PICKUP, drop: DROP, offeredFare: est.suggestedFare }).set('Idempotency-Key', randomPhone()).expect(201);
    const id = (res.body as RideView).id;
    await t.container.infra.db.ride.update({ where: { id }, data: { driverId: rider.id, status: 'DRIVER_ARRIVING', assignedAt: new Date(), agreedFare: est.suggestedFare } });
    await t.container.infra.db.driverProfile.update({ where: { userId: rider.id }, data: { currentRideId: id } });
    return { passenger, ride: (await api('get', `/rides/${id}`, passenger).expect(200)).body as RideView };
  }

  beforeAll(async () => {
    t = await createTestApp();
    const r = await login(t.app, '9800000111', 'DRIVER');
    rider = { id: r.user.id, token: r.tokens.accessToken };
    await freeDrivers(t, [rider.id]);
  });

  afterAll(async () => {
    await freeDrivers(t, [rider.id]);
    await t.close();
  });

  it('a rider cannot guess the trip code: 5 wrong codes lock the ride', async () => {
    const { passenger, ride } = await assignedRide();
    await api('post', `/rides/${ride.id}/arrived`, rider.token).expect(200);
    const wrong = ride.tripOtp === '0000' ? '1111' : '0000';
    for (let i = 0; i < 5; i++) {
      const res = await api('post', `/rides/${ride.id}/start`, rider.token, { otp: wrong }).expect(400);
      expect(res.body.error.code).toBe(ErrorCode.TRIP_OTP_INVALID);
    }
    // locked now — even the right code waits
    const locked = await api('post', `/rides/${ride.id}/start`, rider.token, { otp: ride.tripOtp }).expect(429);
    expect(locked.body.error.code).toBe(ErrorCode.RATE_LIMITED);
    await api('post', `/rides/${ride.id}/cancel`, passenger, { reason: 'changed_plans' }).expect(200);
  });

  it('SOS can’t be used to spam texts by switching between rides', async () => {
    const passenger = await login(t.app, randomPhone(), 'RIDER');
    const token = passenger.tokens.accessToken;
    await request(t.app).put('/api/v1/riders/me/emergency-contact').set(...bearer(token)).send({ name: 'Contact', phone: '9811122299' }).expect(200);
    // two old rides of this passenger
    const est = (await api('post', '/rides/estimate', token, { pickup: PICKUP, drop: DROP }).expect(200)).body as FareEstimate;
    const old: string[] = [];
    for (let i = 0; i < 2; i++) {
      const r = (await api('post', '/rides', token, { pickup: PICKUP, drop: DROP, offeredFare: est.suggestedFare }).set('Idempotency-Key', randomPhone()).expect(201)).body as RideView;
      await api('post', `/rides/${r.id}/cancel`, token, { reason: 'changed_plans' }).expect(200);
      await t.container.infra.db.ride.update({ where: { id: r.id }, data: { cancelledAt: new Date(Date.now() - 2 * 3600_000) } });
      old.push(r.id);
    }
    const sms = jest.spyOn(t.container.infra.sms, 'send');
    const first = await api('post', '/safety/sos', token, { rideId: old[0] }).expect(201);
    const second = await api('post', '/safety/sos', token, { rideId: old[1] }).expect(201);
    expect(second.body.id).toBe(first.body.id); // same alert
    expect(sms).not.toHaveBeenCalled(); // old rides: no texts with tracking links
    sms.mockRestore();
    await t.container.infra.db.sosAlert.updateMany({ where: { id: first.body.id }, data: { status: 'RESOLVED' } });
  });

  it('paying the same ride through two gateways never credits the rider twice', async () => {
    const { passenger, ride } = await assignedRide();
    const esewa = (await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'ESEWA' }).expect(201)).body as StartPaymentResponse;
    const khalti = (await api('post', `/rides/${ride.id}/pay`, passenger, { method: 'KHALTI' }).expect(201)).body as StartPaymentResponse;
    // opening Khalti closed the eSewa attempt
    expect((await api('get', `/payments/${esewa.paymentId}`, passenger).expect(200)).body.status).toBe('FAILED');

    const before = ((await api('get', '/drivers/me/wallet', rider.token).expect(200)).body as RiderWalletView).balance;
    await request(t.app).post(`/pay/${khalti.paymentId}/mock`).type('form').send({ result: 'success' }).expect(200);
    // the passenger ALSO finishes the closed eSewa attempt at the gateway -> recorded, flagged for refund, not credited
    await request(t.app).post(`/pay/${esewa.paymentId}/mock`).type('form').send({ result: 'success' }).expect(200);

    const after = ((await api('get', '/drivers/me/wallet', rider.token).expect(200)).body as RiderWalletView).balance;
    expect(after - before).toBe(ride.agreedFare); // credited exactly once
    const dup = await t.container.infra.db.payment.findUniqueOrThrow({ where: { id: esewa.paymentId } });
    expect(dup.status).toBe('COMPLETED');
    expect(dup.metadata).toMatchObject({ needsRefund: true });
    await api('post', `/rides/${ride.id}/cancel`, rider.token, { reason: 'other' }).expect(200);
  });

  it('the public share/payment URLs are not written to the logs', async () => {
    const { safeUrl } = await import('../src/common/middleware/request-logger');
    expect(safeUrl('/t/SECRETTOKEN123?lang=en')).toBe('/t/***?…');
    expect(safeUrl('/payments/esewa/return?data=abc')).toBe('/payments/esewa/return?…');
    expect(safeUrl('/api/v1/share/SECRET')).toBe('/api/v1/share/***');
  });
});
