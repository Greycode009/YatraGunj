/**
 * Full driver onboarding against real Postgres + Redis + S3 storage:
 * register -> details -> vehicle -> upload 4 documents -> submit ->
 * admin reviews -> reject -> driver fixes -> resubmit -> approve -> suspend -> reinstate
 */
import request from 'supertest';
import { type DocumentType, type DriverMeView, ErrorCode, REQUIRED_DRIVER_DOCUMENTS } from '@autoride/types';
import { bearer, createTestApp, login, randomPhone, type TestApp } from './helpers';

/** A tiny fake "photo" (contents don't matter, size and type do). */
const FAKE_JPEG = Buffer.from('ffd8ffe000104a46494600010101004800480000ffd9', 'hex');

describe('Driver onboarding (e2e)', () => {
  let t: TestApp;
  let driverToken: string;
  let driverId: string;
  let adminToken: string;
  let riderToken: string;

  const asDriver = () => bearer(driverToken);
  const asAdmin = () => bearer(adminToken);

  /** upload-url -> PUT file directly to storage -> confirm */
  async function uploadDocument(type: DocumentType): Promise<DriverMeView> {
    const urlRes = await request(t.app)
      .post('/api/v1/drivers/me/documents/upload-url')
      .set(...asDriver())
      .send({ type, contentType: 'image/jpeg', sizeBytes: FAKE_JPEG.length })
      .expect(200);

    const put = await fetch(urlRes.body.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      body: FAKE_JPEG,
    });
    expect(put.ok).toBe(true);

    const confirm = await request(t.app)
      .post('/api/v1/drivers/me/documents')
      .set(...asDriver())
      .send({ type, key: urlRes.body.key })
      .expect(200);
    return confirm.body as DriverMeView;
  }

  beforeAll(async () => {
    t = await createTestApp();
    const driver = await login(t.app, randomPhone(), 'DRIVER');
    driverToken = driver.tokens.accessToken;
    driverId = driver.user.id;
    adminToken = (await login(t.app, '9800000000', 'ADMIN')).tokens.accessToken;
    riderToken = (await login(t.app, randomPhone(), 'RIDER')).tokens.accessToken;
  });

  afterAll(async () => {
    await t.close();
  });

  it('creates an empty driver profile on first driver-app login', async () => {
    const me = await request(t.app).get('/api/v1/drivers/me').set(...asDriver()).expect(200);
    expect(me.body.verificationStatus).toBe('PENDING_DOCUMENTS');
    expect(me.body.checklist.missingDocuments).toEqual([...REQUIRED_DRIVER_DOCUMENTS]);
    expect(me.body.checklist.canSubmit).toBe(false);
  });

  it('keeps riders out of driver routes and drivers out of admin routes', async () => {
    await request(t.app).get('/api/v1/drivers/me').set(...bearer(riderToken)).expect(403);
    await request(t.app).get('/api/v1/admin/drivers').set(...asDriver()).expect(403);
  });

  it('refuses to submit an incomplete registration and says what is missing', async () => {
    const res = await request(t.app).post('/api/v1/drivers/me/submit').set(...asDriver()).expect(400);
    expect(res.body.error.code).toBe(ErrorCode.DRIVER_REGISTRATION_INCOMPLETE);
    expect(res.body.error.details.hasVehicle).toBe(false);
  });

  it('saves details and the vehicle (plate normalized, duplicates refused)', async () => {
    const licenseNumber = `05-06-${Date.now()}`;
    await request(t.app)
      .patch('/api/v1/drivers/me')
      .set(...asDriver())
      .send({ name: 'E2E Driver', licenseNumber, citizenshipNumber: '52-01-75-99999' })
      .expect(200);

    const plateDigits = String(Date.now()).slice(-6);
    const vehicle = await request(t.app)
      .put('/api/v1/drivers/me/vehicle')
      .set(...asDriver())
      .send({ type: 'E_RICKSHAW', plateNumber: `lu 05 e2e pa ${plateDigits}`, color: 'Green' })
      .expect(200);
    expect(vehicle.body.vehicle.plateNumber).toBe(`LU-05-E2E-PA-${plateDigits}`);

    // LU-05-001-PA-1001 belongs to a seeded driver
    const dup = await request(t.app)
      .put('/api/v1/drivers/me/vehicle')
      .set(...asDriver())
      .send({ plateNumber: 'lu.05.001.pa.1001' })
      .expect(409);
    expect(dup.body.error.code).toBe(ErrorCode.PLATE_ALREADY_REGISTERED);
  });

  it('storage itself rejects a file whose size differs from what was signed', async () => {
    const urlRes = await request(t.app)
      .post('/api/v1/drivers/me/documents/upload-url')
      .set(...asDriver())
      .send({ type: 'DRIVER_PHOTO', contentType: 'image/jpeg', sizeBytes: 5 })
      .expect(200);
    const put = await fetch(urlRes.body.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: FAKE_JPEG });
    expect(put.ok).toBe(false);
  });

  it('rejects confirming a file path that does not belong to the driver', async () => {
    const res = await request(t.app)
      .post('/api/v1/drivers/me/documents')
      .set(...asDriver())
      .send({ type: 'CITIZENSHIP', key: 'drivers/00000000-0000-4000-8000-000000000000/citizenship/x.jpg' })
      .expect(400);
    expect(res.body.error.code).toBe(ErrorCode.DOCUMENT_UPLOAD_INVALID);
  });

  it('uploads all required documents and submits for review', async () => {
    let view: DriverMeView | undefined;
    for (const type of REQUIRED_DRIVER_DOCUMENTS) view = await uploadDocument(type);
    expect(view?.checklist.canSubmit).toBe(true);

    const submitted = await request(t.app).post('/api/v1/drivers/me/submit').set(...asDriver()).expect(200);
    expect(submitted.body.verificationStatus).toBe('PENDING_REVIEW');

    // details are locked while the admin reviews
    const locked = await request(t.app).patch('/api/v1/drivers/me').set(...asDriver()).send({ name: 'Changed' }).expect(409);
    expect(locked.body.error.code).toBe(ErrorCode.DRIVER_PROFILE_LOCKED);
  });

  it('shows up in the admin review queue', async () => {
    let cursor: string | null = null;
    let found = false;
    do {
      const res: request.Response = await request(t.app)
        .get('/api/v1/admin/drivers')
        .query({ status: 'PENDING_REVIEW', limit: 100, ...(cursor ? { cursor } : {}) })
        .set(...asAdmin())
        .expect(200);
      expect(res.body.items.every((d: { verificationStatus: string }) => d.verificationStatus === 'PENDING_REVIEW')).toBe(true);
      found = res.body.items.some((d: { userId: string }) => d.userId === driverId);
      cursor = res.body.nextCursor;
    } while (!found && cursor);
    expect(found).toBe(true);
  });

  it('admin can view the uploaded files', async () => {
    const detail = await request(t.app).get(`/api/v1/admin/drivers/${driverId}`).set(...asAdmin()).expect(200);
    const license = (detail.body as DriverMeView).documents.find((d) => d.type === 'DRIVING_LICENSE');
    expect(license?.viewUrl).toBeDefined();
    const file = await fetch(license!.viewUrl!);
    expect(file.ok).toBe(true);
    expect(Buffer.from(await file.arrayBuffer())).toEqual(FAKE_JPEG);
  });

  it('cannot approve until every document is approved; rejecting a document needs a note', async () => {
    const early = await request(t.app).post(`/api/v1/admin/drivers/${driverId}/approve`).set(...asAdmin()).expect(409);
    expect(early.body.error.code).toBe(ErrorCode.DOCUMENTS_NOT_APPROVED);

    await request(t.app)
      .post(`/api/v1/admin/drivers/${driverId}/documents/VEHICLE_PHOTO/review`)
      .set(...asAdmin())
      .send({ decision: 'REJECTED' })
      .expect(400);
  });

  it('reject -> driver fixes the document -> resubmit -> approve', async () => {
    for (const type of ['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'CITIZENSHIP'] as const) {
      await request(t.app)
        .post(`/api/v1/admin/drivers/${driverId}/documents/${type}/review`)
        .set(...asAdmin())
        .send({ decision: 'APPROVED' })
        .expect(200);
    }
    await request(t.app)
      .post(`/api/v1/admin/drivers/${driverId}/documents/VEHICLE_PHOTO/review`)
      .set(...asAdmin())
      .send({ decision: 'REJECTED', note: 'Photo is blurry, number plate not visible' })
      .expect(200);
    const rejected = await request(t.app)
      .post(`/api/v1/admin/drivers/${driverId}/reject`)
      .set(...asAdmin())
      .send({ reason: 'Please re-upload a clear auto photo' })
      .expect(200);
    expect(rejected.body.verificationStatus).toBe('REJECTED');

    // Driver sees exactly what to fix
    const me = await request(t.app).get('/api/v1/drivers/me').set(...asDriver()).expect(200);
    expect(me.body.rejectionReason).toBe('Please re-upload a clear auto photo');
    expect(me.body.checklist.rejectedDocuments).toEqual(['VEHICLE_PHOTO']);
    expect(me.body.checklist.canSubmit).toBe(false);

    const fixed = await uploadDocument('VEHICLE_PHOTO');
    expect(fixed.checklist.canSubmit).toBe(true);
    await request(t.app).post('/api/v1/drivers/me/submit').set(...asDriver()).expect(200);

    // Previously approved documents stay approved; admin only re-checks the new one
    await request(t.app)
      .post(`/api/v1/admin/drivers/${driverId}/documents/VEHICLE_PHOTO/review`)
      .set(...asAdmin())
      .send({ decision: 'APPROVED' })
      .expect(200);
    const approved = await request(t.app).post(`/api/v1/admin/drivers/${driverId}/approve`).set(...asAdmin()).expect(200);
    expect(approved.body.verificationStatus).toBe('APPROVED');
    expect(approved.body.approvedAt).not.toBeNull();
    expect(await t.container.services.driversService.isApproved(driverId)).toBe(true);
  });

  it('suspend and reinstate; invalid transitions are refused', async () => {
    const suspended = await request(t.app)
      .post(`/api/v1/admin/drivers/${driverId}/suspend`)
      .set(...asAdmin())
      .send({ reason: 'Complaint under investigation' })
      .expect(200);
    expect(suspended.body.verificationStatus).toBe('SUSPENDED');

    const wrong = await request(t.app).post(`/api/v1/admin/drivers/${driverId}/approve`).set(...asAdmin()).expect(409);
    expect(wrong.body.error.code).toBe(ErrorCode.INVALID_STATUS_TRANSITION);

    const back = await request(t.app).post(`/api/v1/admin/drivers/${driverId}/reinstate`).set(...asAdmin()).expect(200);
    expect(back.body.verificationStatus).toBe('APPROVED');
    expect(back.body.suspendedReason).toBeNull();
  });
});
