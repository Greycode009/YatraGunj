import type { DriverDocument, DriverProfile, Vehicle } from '@prisma/client';
import { ErrorCode } from '@autoride/types';
import { EventBus } from '../../../infrastructure/event-bus';
import type { StorageProvider } from '../../../infrastructure/storage/storage';
import type { UsersService } from '../../users/users.service';
import type { VehiclesService } from '../../vehicles/vehicles.service';
import type { DriversRepository } from '../drivers.repository';
import { DriversService } from '../drivers.service';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';

function profile(overrides: Partial<DriverProfile> = {}): DriverProfile {
  return {
    id: PROFILE_ID,
    userId: USER_ID,
    verificationStatus: 'PENDING_DOCUMENTS',
    licenseNumber: null,
    citizenshipNumber: null,
    rejectionReason: null,
    submittedAt: null,
    approvedAt: null,
    approvedById: null,
    suspendedReason: null,
    isOnline: false,
    lastLocationAt: null,
    currentRideId: null,
    sharedSeatsInUse: 0,
    ratingAvg: 5,
    ratingCount: 0,
    totalRides: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function doc(type: DriverDocument['type'], status: DriverDocument['status'] = 'PENDING'): DriverDocument {
  return {
    id: `doc-${type}`,
    driverId: PROFILE_ID,
    type,
    storageKey: `drivers/${PROFILE_ID}/${type.toLowerCase()}/old.jpg`,
    mimeType: 'image/jpeg',
    sizeBytes: 1000,
    status,
    reviewNote: null,
    reviewedAt: null,
    reviewedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const ALL_DOCS = (['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'VEHICLE_PHOTO', 'CITIZENSHIP'] as const).map((t) => doc(t));

function setup(current: DriverProfile = profile()) {
  const repo = {
    findByUserId: jest.fn().mockResolvedValue(current),
    findDocuments: jest.fn().mockResolvedValue([]),
    findDocument: jest.fn().mockResolvedValue(null),
    upsertDocument: jest.fn().mockResolvedValue(undefined),
    transitionStatus: jest.fn().mockResolvedValue(true),
    updateProfile: jest.fn(),
  };
  const users = {
    getById: jest.fn().mockResolvedValue({ id: USER_ID, name: 'Ram', phone: '+9779800000001' }),
    updateProfile: jest.fn(),
  };
  const vehicles = {
    findByDriverProfileId: jest.fn().mockResolvedValue(null as Vehicle | null),
    upsertForDriver: jest.fn(),
  };
  const storage = {
    createUploadUrl: jest.fn(async (key: string) => ({ key, url: `http://s3/${key}`, headers: {}, expiresInSeconds: 600 })),
    head: jest.fn().mockResolvedValue({ sizeBytes: 2000, contentType: 'image/jpeg' }),
    delete: jest.fn().mockResolvedValue(undefined),
    createDownloadUrl: jest.fn(),
  };
  const events = new EventBus();
  const publish = jest.spyOn(events, 'publish');
  const service = new DriversService(
    repo as unknown as DriversRepository,
    users as unknown as UsersService,
    vehicles as unknown as VehiclesService,
    storage as unknown as StorageProvider,
    events,
  );
  return { service, repo, users, vehicles, storage, publish };
}

describe('DriversService', () => {
  describe('createDocumentUploadUrl', () => {
    it("puts the file in the driver's own folder with a random name", async () => {
      const { service } = setup();
      const res = await service.createDocumentUploadUrl(USER_ID, {
        type: 'DRIVING_LICENSE',
        contentType: 'image/jpeg',
        sizeBytes: 1234,
      });
      expect(res.key).toMatch(new RegExp(`^drivers/${PROFILE_ID}/driving_license/[0-9a-f-]{36}\\.jpg$`));
      expect(res.method).toBe('PUT');
    });

    it('refuses while the profile is under review', async () => {
      const { service } = setup(profile({ verificationStatus: 'PENDING_REVIEW' }));
      await expect(
        service.createDocumentUploadUrl(USER_ID, { type: 'CITIZENSHIP', contentType: 'image/png', sizeBytes: 10 }),
      ).rejects.toMatchObject({ code: ErrorCode.DRIVER_PROFILE_LOCKED });
    });
  });

  describe('confirmDocument', () => {
    const goodKey = `drivers/${PROFILE_ID}/citizenship/abc-123.jpg`;

    it('rejects a key from another driver or another document type', async () => {
      const { service, repo } = setup();
      for (const key of [
        `drivers/99999999-9999-4999-8999-999999999999/citizenship/x.jpg`,
        `drivers/${PROFILE_ID}/driving_license/x.jpg`,
        `drivers/${PROFILE_ID}/citizenship/../../other/x.jpg`,
      ]) {
        await expect(service.confirmDocument(USER_ID, { type: 'CITIZENSHIP', key })).rejects.toMatchObject({
          code: ErrorCode.DOCUMENT_UPLOAD_INVALID,
        });
      }
      expect(repo.upsertDocument).not.toHaveBeenCalled();
    });

    it('rejects when the file was never uploaded', async () => {
      const { service, storage } = setup();
      storage.head.mockResolvedValueOnce(null);
      await expect(service.confirmDocument(USER_ID, { type: 'CITIZENSHIP', key: goodKey })).rejects.toMatchObject({
        code: ErrorCode.DOCUMENT_UPLOAD_INVALID,
      });
    });

    it('rejects a disallowed file type found in storage', async () => {
      const { service, storage } = setup();
      storage.head.mockResolvedValueOnce({ sizeBytes: 100, contentType: 'text/html' });
      await expect(service.confirmDocument(USER_ID, { type: 'CITIZENSHIP', key: goodKey })).rejects.toMatchObject({
        code: ErrorCode.DOCUMENT_UPLOAD_INVALID,
      });
    });

    it('saves the document using the real size/type from storage and deletes the old file', async () => {
      const { service, repo, storage } = setup();
      repo.findDocument.mockResolvedValueOnce(doc('CITIZENSHIP', 'REJECTED'));

      await service.confirmDocument(USER_ID, { type: 'CITIZENSHIP', key: goodKey });

      expect(repo.upsertDocument).toHaveBeenCalledWith(PROFILE_ID, 'CITIZENSHIP', {
        storageKey: goodKey,
        mimeType: 'image/jpeg',
        sizeBytes: 2000,
      });
      expect(storage.delete).toHaveBeenCalledWith(`drivers/${PROFILE_ID}/citizenship/old.jpg`);
    });
  });

  describe('submitForReview', () => {
    it('returns the checklist when registration is incomplete', async () => {
      const { service, repo } = setup();
      await expect(service.submitForReview(USER_ID)).rejects.toMatchObject({
        code: ErrorCode.DRIVER_REGISTRATION_INCOMPLETE,
        details: expect.objectContaining({ hasVehicle: false, canSubmit: false }),
      });
      expect(repo.transitionStatus).not.toHaveBeenCalled();
    });

    it('moves a complete registration to PENDING_REVIEW and emits an event', async () => {
      const { service, repo, vehicles, publish } = setup(profile({ licenseNumber: 'L-1' }));
      repo.findDocuments.mockResolvedValue(ALL_DOCS);
      vehicles.findByDriverProfileId.mockResolvedValue({ id: 'v1', plateNumber: 'LU-1' } as Vehicle);

      await service.submitForReview(USER_ID);

      expect(repo.transitionStatus).toHaveBeenCalledWith(
        PROFILE_ID,
        ['PENDING_DOCUMENTS', 'REJECTED'],
        'PENDING_REVIEW',
        expect.objectContaining({ submittedAt: expect.any(Date), rejectionReason: null }),
      );
      expect(publish).toHaveBeenCalledWith('drivers.submitted', { userId: USER_ID, driverProfileId: PROFILE_ID });
    });

    it('refuses to resubmit an approved driver', async () => {
      const { service } = setup(profile({ verificationStatus: 'APPROVED' }));
      await expect(service.submitForReview(USER_ID)).rejects.toMatchObject({ code: ErrorCode.INVALID_STATUS_TRANSITION });
    });
  });
});
