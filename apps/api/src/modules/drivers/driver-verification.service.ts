/**
 * Admin side of driver onboarding: review queue, per-document review,
 * approve / reject / suspend / reinstate. Every action records which admin did it.
 */
import type {
  AdminDriverListItem,
  DocumentType,
  DriverMeView,
  DriverVerificationStatus,
  Paginated,
} from '@autoride/types';
import { DriverVerificationStatus as Statuses, ErrorCode } from '@autoride/types';
import { AppError, ConflictError, NotFoundError } from '../../common/errors';
import { decodeCursor, toPage } from '../../common/utils/pagination';
import { normalizeNepalPhone } from '../../common/utils/phone';
import type { EventBus } from '../../infrastructure/event-bus';
import type { UsersService } from '../users/users.service';
import type { VehiclesService } from '../vehicles/vehicles.service';
import type { DriversRepository } from './drivers.repository';
import { allRequiredDocumentsApproved, DRIVER_TRANSITIONS, type DriverAction } from './drivers.rules';
import type { DriversService } from './drivers.service';

export interface DriverSummary {
  userId: string;
  name: string | null;
  phone: string;
  plateNumber: string | null;
}

export class DriverVerificationService {
  constructor(
    private readonly drivers: DriversRepository,
    private readonly driversService: DriversService,
    private readonly users: UsersService,
    private readonly vehicles: VehiclesService,
    private readonly events: EventBus,
  ) {}

  async list(query: {
    status?: DriverVerificationStatus | undefined;
    phone?: string | undefined;
    limit: number;
    cursor?: string | undefined;
  }): Promise<Paginated<AdminDriverListItem>> {
    // Search by phone: find that user first (users module), then filter drivers by it.
    let onlyUserId: string | undefined;
    if (query.phone) {
      const phone = normalizeNepalPhone(query.phone);
      const user = phone ? await this.users.findByPhone(phone) : null;
      if (!user) return { items: [], nextCursor: null };
      onlyUserId = user.id;
    }

    const rows = await this.drivers.listByStatus(query.status, query.limit, decodeCursor(query.cursor), onlyUserId);
    const page = toPage(rows, query.limit);

    // Fetch related data for the whole page in 3 queries (not 3 per driver).
    const profileIds = page.items.map((p) => p.id);
    const [users, vehicles, documents] = await Promise.all([
      this.users.getManyByIds(page.items.map((p) => p.userId)),
      this.vehicles.getManyByDriverProfileIds(profileIds),
      this.drivers.findDocumentsForDrivers(profileIds),
    ]);

    const items = page.items.map((profile): AdminDriverListItem => {
      const user = users.get(profile.userId);
      const docs = documents.filter((d) => d.driverId === profile.id);
      return {
        userId: profile.userId,
        name: user?.name ?? null,
        phone: user?.phone ?? '',
        verificationStatus: profile.verificationStatus,
        submittedAt: profile.submittedAt?.toISOString() ?? null,
        createdAt: profile.createdAt.toISOString(),
        plateNumber: vehicles.get(profile.id)?.plateNumber ?? null,
        documents: {
          pending: docs.filter((d) => d.status === 'PENDING').length,
          approved: docs.filter((d) => d.status === 'APPROVED').length,
          rejected: docs.filter((d) => d.status === 'REJECTED').length,
        },
      };
    });
    return { items, nextCursor: page.nextCursor };
  }

  /** How many drivers are in each status (every status present, 0 if none). */
  async countByStatus(): Promise<Record<DriverVerificationStatus, number>> {
    const counts = Object.fromEntries(Object.values(Statuses).map((s) => [s, 0])) as Record<DriverVerificationStatus, number>;
    for (const row of await this.drivers.countByStatus()) counts[row.status] = row.count;
    return counts;
  }

  /** Name, phone and plate for many drivers at once (e.g. markers on the live map). */
  async summaries(userIds: string[]): Promise<Map<string, DriverSummary>> {
    if (userIds.length === 0) return new Map();
    const profiles = await this.drivers.findByUserIds(userIds);
    const [users, vehicles] = await Promise.all([
      this.users.getManyByIds(userIds),
      this.vehicles.getManyByDriverProfileIds(profiles.map((p) => p.id)),
    ]);
    return new Map(
      profiles.map((p) => [
        p.userId,
        {
          userId: p.userId,
          name: users.get(p.userId)?.name ?? null,
          phone: users.get(p.userId)?.phone ?? '',
          plateNumber: vehicles.get(p.id)?.plateNumber ?? null,
        },
      ]),
    );
  }

  /** Full details incl. 5-minute links to view each document. */
  async getDetail(userId: string): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    return this.driversService.buildView(profile, { withViewUrls: true });
  }

  async reviewDocument(
    adminId: string,
    userId: string,
    type: DocumentType,
    review: { decision: 'APPROVED' | 'REJECTED'; note?: string | undefined },
  ): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    if (profile.verificationStatus !== 'PENDING_REVIEW') {
      throw new ConflictError('Documents can only be reviewed while the driver is pending review', ErrorCode.INVALID_STATUS_TRANSITION);
    }
    const document = await this.drivers.findDocument(profile.id, type);
    if (!document) throw new NotFoundError('Document');

    await this.drivers.reviewDocument(document.id, {
      status: review.decision,
      reviewNote: review.note ?? null,
      reviewedById: adminId,
    });
    return this.getDetail(userId);
  }

  async approve(adminId: string, userId: string): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    const documents = await this.drivers.findDocuments(profile.id);
    if (!allRequiredDocumentsApproved(documents)) {
      throw new AppError(ErrorCode.DOCUMENTS_NOT_APPROVED, 'Approve every required document first', 409);
    }
    await this.transition(profile.id, 'approve', { approvedAt: new Date(), approvedById: adminId, rejectionReason: null });
    await this.events.publish('drivers.approved', { userId, driverProfileId: profile.id, adminId });
    return this.getDetail(userId);
  }

  async reject(adminId: string, userId: string, reason: string): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    await this.transition(profile.id, 'reject', { rejectionReason: reason });
    await this.events.publish('drivers.rejected', { userId, driverProfileId: profile.id, adminId, reason });
    return this.getDetail(userId);
  }

  async suspend(adminId: string, userId: string, reason: string): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    await this.transition(profile.id, 'suspend', { suspendedReason: reason });
    // Phase 3: the location module listens to this and forces the driver offline.
    await this.events.publish('drivers.suspended', { userId, driverProfileId: profile.id, adminId, reason });
    return this.getDetail(userId);
  }

  async reinstate(adminId: string, userId: string): Promise<DriverMeView> {
    const profile = await this.driversService.getProfileByUserId(userId);
    await this.transition(profile.id, 'reinstate', { suspendedReason: null });
    await this.events.publish('drivers.reinstated', { userId, driverProfileId: profile.id, adminId });
    return this.getDetail(userId);
  }

  private async transition(
    driverProfileId: string,
    action: DriverAction,
    extra: Parameters<DriversRepository['transitionStatus']>[3],
  ): Promise<void> {
    const rule = DRIVER_TRANSITIONS[action];
    const moved = await this.drivers.transitionStatus(driverProfileId, rule.from, rule.to, extra);
    if (!moved) {
      throw new ConflictError(
        `Cannot ${action}: driver must be ${rule.from.join(' or ')}`,
        ErrorCode.INVALID_STATUS_TRANSITION,
      );
    }
  }
}
