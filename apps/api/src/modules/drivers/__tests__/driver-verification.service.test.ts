import type { DriverDocument, DriverProfile } from '@prisma/client';
import { ErrorCode } from '@autoride/types';
import { EventBus } from '../../../infrastructure/event-bus';
import type { UsersService } from '../../users/users.service';
import type { VehiclesService } from '../../vehicles/vehicles.service';
import { DriverVerificationService } from '../driver-verification.service';
import type { DriversRepository } from '../drivers.repository';
import type { DriversService } from '../drivers.service';

const ADMIN_ID = 'admin-1';
const USER_ID = 'user-1';
const PROFILE = { id: 'profile-1', userId: USER_ID, verificationStatus: 'PENDING_REVIEW' } as DriverProfile;
const docs = (status: DriverDocument['status']) =>
  (['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'VEHICLE_PHOTO', 'CITIZENSHIP'] as const).map(
    (type) => ({ id: type, type, status }) as DriverDocument,
  );

function setup(current: DriverProfile = PROFILE) {
  const repo = {
    findDocuments: jest.fn().mockResolvedValue(docs('APPROVED')),
    findDocument: jest.fn().mockResolvedValue({ id: 'doc-1' }),
    reviewDocument: jest.fn(),
    transitionStatus: jest.fn().mockResolvedValue(true),
  };
  const driversService = {
    getProfileByUserId: jest.fn().mockResolvedValue(current),
    buildView: jest.fn().mockResolvedValue({ userId: USER_ID }),
  };
  const events = new EventBus();
  const publish = jest.spyOn(events, 'publish');
  const service = new DriverVerificationService(
    repo as unknown as DriversRepository,
    driversService as unknown as DriversService,
    {} as UsersService,
    {} as VehiclesService,
    events,
  );
  return { service, repo, publish };
}

describe('DriverVerificationService', () => {
  it('approves only when all required documents are approved', async () => {
    const { service, repo } = setup();
    repo.findDocuments.mockResolvedValueOnce(docs('PENDING'));
    await expect(service.approve(ADMIN_ID, USER_ID)).rejects.toMatchObject({ code: ErrorCode.DOCUMENTS_NOT_APPROVED });
    expect(repo.transitionStatus).not.toHaveBeenCalled();
  });

  it('approves, records the admin and emits drivers.approved', async () => {
    const { service, repo, publish } = setup();
    await service.approve(ADMIN_ID, USER_ID);
    expect(repo.transitionStatus).toHaveBeenCalledWith(
      'profile-1',
      ['PENDING_REVIEW'],
      'APPROVED',
      expect.objectContaining({ approvedById: ADMIN_ID, approvedAt: expect.any(Date) }),
    );
    expect(publish).toHaveBeenCalledWith('drivers.approved', { userId: USER_ID, driverProfileId: 'profile-1', adminId: ADMIN_ID });
  });

  it('reports a conflict when the status already changed (e.g. two admins clicked)', async () => {
    const { service, repo, publish } = setup();
    repo.transitionStatus.mockResolvedValueOnce(false);
    await expect(service.reject(ADMIN_ID, USER_ID, 'blurry photos')).rejects.toMatchObject({
      code: ErrorCode.INVALID_STATUS_TRANSITION,
    });
    expect(publish).not.toHaveBeenCalled();
  });

  it('only reviews documents while the driver is pending review', async () => {
    const { service } = setup({ ...PROFILE, verificationStatus: 'PENDING_DOCUMENTS' });
    await expect(
      service.reviewDocument(ADMIN_ID, USER_ID, 'CITIZENSHIP', { decision: 'APPROVED' }),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_STATUS_TRANSITION });
  });

  it('suspends with a reason and emits drivers.suspended', async () => {
    const { service, repo, publish } = setup({ ...PROFILE, verificationStatus: 'APPROVED' });
    await service.suspend(ADMIN_ID, USER_ID, 'rude to riders');
    expect(repo.transitionStatus).toHaveBeenCalledWith('profile-1', ['APPROVED'], 'SUSPENDED', { suspendedReason: 'rude to riders' });
    expect(publish).toHaveBeenCalledWith('drivers.suspended', expect.objectContaining({ reason: 'rude to riders' }));
  });
});
