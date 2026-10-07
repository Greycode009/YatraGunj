/**
 * Support tickets ("Report a problem").
 *
 * A passenger or rider can report a ride they were on, once it has ended.
 * One open ticket per ride per person. An admin replies (or dismisses); the
 * reply is pushed to the reporter's phone in their language.
 */
import type { Complaint } from '@prisma/client';
import {
  type AdminComplaint,
  type AdminPerson,
  type AdminReplyRequest,
  type ComplaintCategory,
  type ComplaintStatus,
  type ComplaintView,
  type CreateComplaintRequest,
  ErrorCode,
  PASSENGER_COMPLAINT_CATEGORIES,
  TERMINAL_RIDE_STATUSES,
} from '@autoride/types';
import { AppError, ConflictError, NotFoundError } from '../../common/errors';
import { logger } from '../../infrastructure/logger';
import type { NotificationsService } from '../notifications/notifications.service';
import type { RidesService, Viewer } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';
import type { SupportRepository } from './support.repository';

/** How many of my own tickets the app shows. */
const MY_TICKETS_LIMIT = 50;
const PASSENGER_CATEGORIES: readonly string[] = PASSENGER_COMPLAINT_CATEGORIES;

export class SupportService {
  constructor(
    private readonly repo: SupportRepository,
    private readonly rides: RidesService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------- apps

  async create(viewer: Viewer, input: CreateComplaintRequest): Promise<ComplaintView> {
    const ride = await this.rides.getById(input.rideId);
    const mine = viewer.role === 'RIDER' ? ride.riderId === viewer.userId : ride.driverId === viewer.userId;
    const ended = (TERMINAL_RIDE_STATUSES as readonly string[]).includes(ride.status);
    if (!mine || !ended) throw new AppError(ErrorCode.COMPLAINT_NOT_ALLOWED, 'You can only report a finished ride you were on', 400);
    // Passenger categories for passengers, rider categories for riders.
    const categoryFits = PASSENGER_CATEGORIES.includes(input.category) === (viewer.role === 'RIDER') || input.category === 'other';
    if (!categoryFits) throw new AppError(ErrorCode.VALIDATION_FAILED, `"${input.category}" is not a valid category here`);
    if (await this.repo.findOpenForRide(viewer.userId, ride.id)) {
      throw new ConflictError('You already reported this ride', ErrorCode.COMPLAINT_ALREADY_OPEN);
    }

    const ticket = await this.repo.create({
      reporterId: viewer.userId,
      reporterRole: viewer.role,
      againstUserId: viewer.role === 'RIDER' ? ride.driverId : ride.riderId,
      rideId: ride.id,
      category: input.category,
      description: input.description,
    });
    logger.info({ complaintId: ticket.id, rideId: ride.id, category: input.category }, 'support ticket opened');
    return toView(ticket);
  }

  async listMine(userId: string): Promise<ComplaintView[]> {
    return (await this.repo.listByReporter(userId, MY_TICKETS_LIMIT)).map(toView);
  }

  // ---------------------------------------------------------------- admin

  async adminList(status: ComplaintStatus | undefined, limit: number): Promise<AdminComplaint[]> {
    const tickets = await this.repo.adminList(status, limit);
    return this.toAdminViews(tickets);
  }

  countOpen(): Promise<number> {
    return this.repo.countByStatus('OPEN');
  }

  /** Answer the person. RESOLVED closes the ticket; IN_REVIEW = "we're looking into it". */
  async reply(adminId: string, id: string, input: AdminReplyRequest): Promise<AdminComplaint> {
    const ticket = await this.getById(id);
    if (ticket.status === 'DISMISSED' || ticket.status === 'RESOLVED') {
      throw new ConflictError('This ticket is already closed');
    }
    const updated = await this.repo.reply(id, { status: input.status ?? 'RESOLVED', resolutionNote: input.message, handledById: adminId, repliedAt: new Date() });
    await this.notifications.notify([ticket.reporterId], ticket.reporterRole === 'DRIVER' ? 'DRIVER' : 'RIDER', 'supportReply', () => ({ message: input.message }), {
      type: 'support',
      complaintId: id,
    });
    return (await this.toAdminViews([updated]))[0]!;
  }

  /** Close without answering (spam, duplicate). The person is not notified. */
  async dismiss(adminId: string, id: string): Promise<AdminComplaint> {
    const ticket = await this.getById(id);
    if (ticket.status === 'DISMISSED' || ticket.status === 'RESOLVED') {
      throw new ConflictError('This ticket is already closed');
    }
    return (await this.toAdminViews([await this.repo.dismiss(id, adminId)]))[0]!;
  }

  private async getById(id: string): Promise<Complaint> {
    const ticket = await this.repo.findById(id);
    if (!ticket) throw new NotFoundError('Support ticket');
    return ticket;
  }

  /** Add names, phones and the ride summary for the admin page. */
  private async toAdminViews(tickets: Complaint[]): Promise<AdminComplaint[]> {
    const userIds = tickets.flatMap((c) => [c.reporterId, c.againstUserId, c.handledById].filter((x): x is string => x !== null));
    const rideIds = [...new Set(tickets.flatMap((c) => (c.rideId ? [c.rideId] : [])))];
    const [users, rideList] = await Promise.all([this.users.getManyByIds(userIds), this.rides.getManyByIds(rideIds)]);
    const rides = new Map(rideList.map((r) => [r.id, r]));
    const person = (userId: string): AdminPerson => ({ userId, name: users.get(userId)?.name ?? null, phone: users.get(userId)?.phone ?? '' });

    return tickets.map((c) => {
      const ride = c.rideId ? rides.get(c.rideId) : undefined;
      return {
        ...toView(c),
        reporterRole: c.reporterRole === 'DRIVER' ? 'DRIVER' : 'RIDER',
        reporter: person(c.reporterId),
        against: c.againstUserId ? person(c.againstUserId) : null,
        ride: ride
          ? {
              id: ride.id,
              status: ride.status,
              pickupLandmark: ride.pickupLandmark,
              dropLandmark: ride.dropLandmark,
              fare: ride.finalFare ?? ride.agreedFare,
              completedAt: ride.completedAt?.toISOString() ?? null,
            }
          : null,
        handledBy: c.handledById ? person(c.handledById) : null,
      };
    });
  }
}

function toView(c: Complaint): ComplaintView {
  return {
    id: c.id,
    rideId: c.rideId,
    category: c.category as ComplaintCategory,
    description: c.description,
    status: c.status,
    reply: c.resolutionNote,
    repliedAt: c.repliedAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
  };
}
