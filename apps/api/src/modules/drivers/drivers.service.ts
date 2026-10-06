/**
 * Driver registration (driver app side):
 *   1. fill details        PATCH /drivers/me             (name, license no., citizenship no.)
 *   2. add the auto        PUT   /drivers/me/vehicle
 *   3. upload documents    POST  /drivers/me/documents/upload-url  -> PUT file to storage
 *                          POST  /drivers/me/documents             (confirm)
 *   4. submit for review   POST  /drivers/me/submit
 * Admin review lives in driver-verification.service.ts.
 */
import { randomUUID } from 'node:crypto';
import { Prisma, type DriverDocument, type DriverProfile } from '@prisma/client';
import {
  DOCUMENT_MAX_BYTES,
  type DocumentUploadUrlResponse,
  type DriverDocumentView,
  type DriverMeView,
  ErrorCode,
  type RideDriverInfo,
} from '@autoride/types';
import type { Tx } from '../../infrastructure/transaction';
import { AppError, ConflictError, NotFoundError } from '../../common/errors';
import type { EventBus } from '../../infrastructure/event-bus';
import type { StorageProvider } from '../../infrastructure/storage/storage';
import type { UsersService } from '../users/users.service';
import type { UpsertVehicleInput } from '../vehicles/vehicles.schemas';
import { toVehicleView, type VehiclesService } from '../vehicles/vehicles.service';
import type { DriversRepository } from './drivers.repository';
import { buildChecklist, DRIVER_TRANSITIONS, EDITABLE_STATUSES } from './drivers.rules';
import type { ConfirmDocumentInput, DocumentUploadUrlInput, UpdateDriverMeInput } from './drivers.schemas';

const FILE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/** Every document of a driver lives under this folder in storage. */
function documentFolder(driverProfileId: string): string {
  return `drivers/${driverProfileId}/`;
}

export class DriversService {
  constructor(
    private readonly drivers: DriversRepository,
    private readonly users: UsersService,
    private readonly vehicles: VehiclesService,
    private readonly storage: StorageProvider,
    private readonly events: EventBus,
  ) {}

  // ----- admin

  async getProfiles(userIds: string[]): Promise<Map<string, DriverProfile>> {
    const profiles = userIds.length > 0 ? await this.drivers.findByUserIds(userIds) : [];
    return new Map(profiles.map((p) => [p.userId, p]));
  }

  lowestRated(minCount: number, limit: number): Promise<DriverProfile[]> {
    return this.drivers.lowestRated(minCount, limit);
  }

  recomputeRating(userId: string): Promise<void> {
    return this.drivers.recomputeRating(userId);
  }

  ensureProfile(userId: string): Promise<DriverProfile> {
    return this.drivers.ensureProfile(userId);
  }

  async getProfileByUserId(userId: string): Promise<DriverProfile> {
    const profile = await this.drivers.findByUserId(userId);
    if (!profile) throw new NotFoundError('Driver profile');
    return profile;
  }

  /** Used later by location/matching: only approved drivers may go online. */
  async isApproved(userId: string): Promise<boolean> {
    const profile = await this.drivers.findByUserId(userId);
    return profile?.verificationStatus === 'APPROVED';
  }

  /** Can this driver go online? Approved AND has an auto registered. */
  async canGoOnline(userId: string): Promise<boolean> {
    const profile = await this.drivers.findByUserId(userId);
    if (profile?.verificationStatus !== 'APPROVED') return false;
    return (await this.vehicles.findByDriverProfileId(profile.id)) !== null;
  }

  // ----- used by the rides module -----

  claimCurrentRide(userId: string, rideId: string, tx: Tx): Promise<boolean> {
    return this.drivers.claimCurrentRide(userId, rideId, tx);
  }

  releaseCurrentRide(userId: string, rideId: string, tx?: Tx): Promise<void> {
    return this.drivers.releaseCurrentRide(userId, rideId, tx);
  }

  claimSharedSeats(userId: string, seats: number, capacity: number, tx: Tx): Promise<boolean> {
    return this.drivers.claimSharedSeats(userId, seats, capacity, tx);
  }

  releaseSharedSeats(userId: string, seats: number, tx?: Tx): Promise<void> {
    return this.drivers.releaseSharedSeats(userId, seats, tx);
  }

  /** For shared matching: seats in the auto, seats taken, and whether they're on a private ride. */
  async getSeatState(userIds: string[]): Promise<Map<string, { seatsTotal: number; seatsInUse: number; onPrivateRide: boolean }>> {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return new Map();
    const profiles = await this.drivers.findByUserIds(ids);
    const vehicles = await this.vehicles.getManyByDriverProfileIds(profiles.map((p) => p.id));
    return new Map(
      profiles.map((p) => [
        p.userId,
        { seatsTotal: vehicles.get(p.id)?.seats ?? 4, seatsInUse: p.sharedSeatsInUse, onPrivateRide: p.currentRideId !== null },
      ]),
    );
  }

  findBusyUserIds(userIds: string[]): Promise<Set<string>> {
    return this.drivers.findBusyUserIds(userIds);
  }

  incrementTotalRides(userId: string, tx?: Tx): Promise<void> {
    return this.drivers.incrementTotalRides(userId, tx);
  }

  /** What riders see about a driver: name, phone, rating, plate, verified badge. */
  async getPublicInfo(userIds: string[]): Promise<Map<string, RideDriverInfo>> {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return new Map();
    const profiles = await this.drivers.findByUserIds(ids);
    const [users, vehicles] = await Promise.all([
      this.users.getManyByIds(ids),
      this.vehicles.getManyByDriverProfileIds(profiles.map((p) => p.id)),
    ]);
    return new Map(
      profiles.map((p) => {
        const vehicle = vehicles.get(p.id);
        const info: RideDriverInfo = {
          userId: p.userId,
          name: users.get(p.userId)?.name ?? null,
          phone: users.get(p.userId)?.phone ?? '',
          rating: Math.round(p.ratingAvg * 10) / 10,
          plateNumber: vehicle?.plateNumber ?? null,
          vehicleType: vehicle?.type ?? null,
          vehicleColor: vehicle?.color ?? null,
          verified: p.verificationStatus === 'APPROVED',
        };
        return [p.userId, info];
      }),
    );
  }

  /** Mirror of the Redis online state in Postgres (for admin lists/reports). */
  setOnlineFlag(userIds: string[], isOnline: boolean): Promise<void> {
    return this.drivers.setOnlineFlag(userIds, isOnline);
  }

  updateLastLocations(rows: Array<{ userId: string; lat: number; lng: number; at: string }>): Promise<void> {
    return this.drivers.updateLastLocations(rows);
  }

  async getMe(userId: string): Promise<DriverMeView> {
    return this.buildView(await this.getProfileByUserId(userId), { withViewUrls: false });
  }

  async updateMe(userId: string, input: UpdateDriverMeInput): Promise<DriverMeView> {
    const profile = await this.getEditableProfile(userId);

    if (input.name) {
      await this.users.updateProfile(userId, { name: input.name });
    }
    if (input.licenseNumber || input.citizenshipNumber) {
      try {
        await this.drivers.updateProfile(profile.id, {
          ...(input.licenseNumber ? { licenseNumber: input.licenseNumber.toUpperCase() } : {}),
          ...(input.citizenshipNumber ? { citizenshipNumber: input.citizenshipNumber } : {}),
        });
      } catch (err: unknown) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new ConflictError('This license number is already registered', ErrorCode.LICENSE_ALREADY_REGISTERED);
        }
        throw err;
      }
    }
    return this.getMe(userId);
  }

  async upsertVehicle(userId: string, input: UpsertVehicleInput): Promise<DriverMeView> {
    const profile = await this.getEditableProfile(userId);
    await this.vehicles.upsertForDriver(profile.id, input);
    return this.getMe(userId);
  }

  /** Step 1 of an upload: give the app a short-lived URL to PUT the file to. */
  async createDocumentUploadUrl(userId: string, input: DocumentUploadUrlInput): Promise<DocumentUploadUrlResponse> {
    const profile = await this.getEditableProfile(userId);
    const extension = FILE_EXTENSIONS[input.contentType] ?? 'bin';
    // Random file name, so a re-upload never overwrites the file an admin is looking at.
    const key = `${documentFolder(profile.id)}${input.type.toLowerCase()}/${randomUUID()}.${extension}`;

    const upload = await this.storage.createUploadUrl(key, {
      contentType: input.contentType,
      contentLength: input.sizeBytes,
      expiresInSeconds: 600,
    });
    return { key, uploadUrl: upload.url, method: 'PUT', headers: upload.headers, expiresInSeconds: upload.expiresInSeconds };
  }

  /** Step 2 of an upload: the app says "done" — we check the file really is in storage. */
  async confirmDocument(userId: string, input: ConfirmDocumentInput): Promise<DriverMeView> {
    const profile = await this.getEditableProfile(userId);

    // The key must be one WE issued for THIS driver and THIS document type.
    const expectedPrefix = `${documentFolder(profile.id)}${input.type.toLowerCase()}/`;
    if (!input.key.startsWith(expectedPrefix) || input.key.includes('..')) {
      throw new AppError(ErrorCode.DOCUMENT_UPLOAD_INVALID, 'This upload does not belong to you');
    }

    const file = await this.storage.head(input.key);
    if (!file) {
      throw new AppError(ErrorCode.DOCUMENT_UPLOAD_INVALID, 'File not found in storage — upload it first');
    }
    if (file.sizeBytes <= 0 || file.sizeBytes > DOCUMENT_MAX_BYTES) {
      throw new AppError(ErrorCode.DOCUMENT_UPLOAD_INVALID, 'File size is not allowed');
    }
    const mimeType = file.contentType ?? 'application/octet-stream';
    if (!Object.keys(FILE_EXTENSIONS).includes(mimeType)) {
      throw new AppError(ErrorCode.DOCUMENT_UPLOAD_INVALID, 'File type is not allowed');
    }

    const previous = await this.drivers.findDocument(profile.id, input.type);
    await this.drivers.upsertDocument(profile.id, input.type, {
      storageKey: input.key,
      mimeType,
      sizeBytes: file.sizeBytes,
    });

    // Clean up the old file (best effort — a leftover file is harmless).
    if (previous && previous.storageKey !== input.key) {
      await this.storage.delete(previous.storageKey).catch(() => undefined);
    }
    return this.getMe(userId);
  }

  async submitForReview(userId: string): Promise<DriverMeView> {
    const profile = await this.getProfileByUserId(userId);
    const view = await this.buildView(profile, { withViewUrls: false });

    const rule = DRIVER_TRANSITIONS.submit;
    if (!rule.from.includes(profile.verificationStatus)) {
      throw new ConflictError(
        `Cannot submit while status is ${profile.verificationStatus}`,
        ErrorCode.INVALID_STATUS_TRANSITION,
      );
    }
    if (!view.checklist.canSubmit) {
      throw new AppError(
        ErrorCode.DRIVER_REGISTRATION_INCOMPLETE,
        'Registration is incomplete',
        400,
        view.checklist,
      );
    }

    const moved = await this.drivers.transitionStatus(profile.id, rule.from, rule.to, {
      submittedAt: new Date(),
      rejectionReason: null,
    });
    if (!moved) {
      throw new ConflictError('Status changed, please refresh', ErrorCode.INVALID_STATUS_TRANSITION);
    }

    await this.events.publish('drivers.submitted', { userId, driverProfileId: profile.id });
    return this.getMe(userId);
  }

  /**
   * Builds the full driver view (profile + user + vehicle + documents + checklist).
   * `withViewUrls` adds short-lived links to the document files — admins only.
   */
  async buildView(profile: DriverProfile, options: { withViewUrls: boolean }): Promise<DriverMeView> {
    const [user, vehicle, documents] = await Promise.all([
      this.users.getById(profile.userId),
      this.vehicles.findByDriverProfileId(profile.id),
      this.drivers.findDocuments(profile.id),
    ]);

    const documentViews = await Promise.all(
      documents.map((doc) => this.toDocumentView(doc, options.withViewUrls)),
    );

    return {
      userId: profile.userId,
      name: user.name,
      phone: user.phone,
      verificationStatus: profile.verificationStatus,
      rating: Math.round(profile.ratingAvg * 10) / 10,
      licenseNumber: profile.licenseNumber,
      citizenshipNumber: profile.citizenshipNumber,
      rejectionReason: profile.rejectionReason,
      suspendedReason: profile.suspendedReason,
      submittedAt: profile.submittedAt?.toISOString() ?? null,
      approvedAt: profile.approvedAt?.toISOString() ?? null,
      vehicle: vehicle ? toVehicleView(vehicle) : null,
      documents: documentViews,
      checklist: buildChecklist({
        name: user.name,
        licenseNumber: profile.licenseNumber,
        hasVehicle: vehicle !== null,
        documents,
      }),
    };
  }

  private async toDocumentView(doc: DriverDocument, withViewUrl: boolean): Promise<DriverDocumentView> {
    return {
      type: doc.type,
      status: doc.status,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      reviewNote: doc.reviewNote,
      uploadedAt: doc.updatedAt.toISOString(),
      ...(withViewUrl ? { viewUrl: await this.storage.createDownloadUrl(doc.storageKey, 300) } : {}),
    };
  }

  /** Details can't change while an admin is reviewing them or after approval. */
  private async getEditableProfile(userId: string): Promise<DriverProfile> {
    const profile = await this.getProfileByUserId(userId);
    if (!EDITABLE_STATUSES.includes(profile.verificationStatus)) {
      throw new ConflictError(
        `Details are locked while status is ${profile.verificationStatus}`,
        ErrorCode.DRIVER_PROFILE_LOCKED,
      );
    }
    return profile;
  }
}
