import request from 'supertest';
import { ErrorCode } from '@autoride/types';
import { bearer, createTestApp, login, randomPhone, type TestApp } from './helpers';

describe('Auth (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  it('GET /health/ready reports database and redis up', async () => {
    const res = await request(t.app).get('/health/ready').expect(200);
    expect(res.body).toEqual({ status: 'ok', checks: { database: 'up', redis: 'up' } });
  });

  it('serves Swagger docs', async () => {
    await request(t.app).get('/docs/').expect(200);
  });

  it('returns stable error codes with a request id', async () => {
    const res = await request(t.app).post('/api/v1/auth/otp/request').send({ phone: '12345' }).expect(400);
    expect(res.body.error.code).toBe(ErrorCode.INVALID_PHONE);
    expect(res.body.error.requestId).toMatch(/[0-9a-f-]{36}/);

    const badJson = await request(t.app)
      .post('/api/v1/auth/otp/request')
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(badJson.body.error.code).toBe(ErrorCode.VALIDATION_FAILED);

    await request(t.app).get('/api/v1/users/me').expect(401);
    await request(t.app).get('/api/v1/does-not-exist').expect(404);
  });

  it('rider login -> profile -> refresh rotation -> reuse detection', async () => {
    const phone = randomPhone();
    await request(t.app).post('/api/v1/auth/otp/request').send({ phone }).expect(200);

    const wrong = await request(t.app).post('/api/v1/auth/otp/verify').send({ phone, code: '000000', role: 'RIDER' }).expect(400);
    expect(wrong.body.error.code).toBe(ErrorCode.OTP_INVALID);

    const ok = await request(t.app).post('/api/v1/auth/otp/verify').send({ phone, code: '123456', role: 'RIDER' }).expect(200);
    expect(ok.body.isNewUser).toBe(true);
    const { user, tokens } = ok.body;

    // single use
    const again = await request(t.app).post('/api/v1/auth/otp/verify').send({ phone, code: '123456', role: 'RIDER' }).expect(400);
    expect(again.body.error.code).toBe(ErrorCode.OTP_EXPIRED);

    // the 'users.registered' event created the rider profile
    expect(await t.container.infra.db.riderProfile.findUnique({ where: { userId: user.id } })).not.toBeNull();

    const updated = await request(t.app)
      .patch('/api/v1/users/me')
      .set(...bearer(tokens.accessToken))
      .send({ name: 'E2E Rider', language: 'en' })
      .expect(200);
    expect(updated.body).toMatchObject({ name: 'E2E Rider', language: 'en' });

    const refreshed = await request(t.app).post('/api/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(200);
    const replay = await request(t.app).post('/api/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(401);
    expect(replay.body.error.code).toBe(ErrorCode.REFRESH_TOKEN_REUSED);

    // reuse killed the whole session, including the newest tokens
    await request(t.app).post('/api/v1/auth/refresh').send({ refreshToken: refreshed.body.refreshToken }).expect(401);
    await request(t.app).get('/api/v1/users/me').set(...bearer(refreshed.body.accessToken)).expect(401);
  });

  it('adds the DRIVER role when a rider opens the driver app', async () => {
    const phone = randomPhone();
    await login(t.app, phone, 'RIDER');
    const asDriver = await login(t.app, phone, 'DRIVER');
    expect(asDriver.isNewUser).toBe(false);
    expect(asDriver.user.roles).toEqual(['RIDER', 'DRIVER']);
  });

  it('admin login only for real admins; logout ends the session', async () => {
    const phone = randomPhone();
    await request(t.app).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    const denied = await request(t.app).post('/api/v1/auth/otp/verify').send({ phone, code: '123456', role: 'ADMIN' }).expect(403);
    expect(denied.body.error.code).toBe(ErrorCode.ROLE_NOT_ALLOWED);

    const admin = await login(t.app, '9800000000', 'ADMIN');
    await request(t.app).post('/api/v1/auth/logout').set(...bearer(admin.tokens.accessToken)).expect(204);
    await request(t.app).get('/api/v1/users/me').set(...bearer(admin.tokens.accessToken)).expect(401);
  });
});
