/** All database access for the `complaints` table (support tickets). */
import type { Complaint, ComplaintStatus, PrismaClient, Role } from '@prisma/client';

export class SupportRepository {
  constructor(private readonly db: PrismaClient) {}

  create(data: { reporterId: string; reporterRole: Role; againstUserId: string | null; rideId: string; category: string; description: string }): Promise<Complaint> {
    return this.db.complaint.create({ data });
  }

  findById(id: string): Promise<Complaint | null> {
    return this.db.complaint.findUnique({ where: { id } });
  }

  /** A ticket about this ride by this person that is still open (OPEN or IN_REVIEW). */
  findOpenForRide(reporterId: string, rideId: string): Promise<Complaint | null> {
    return this.db.complaint.findFirst({ where: { reporterId, rideId, status: { in: ['OPEN', 'IN_REVIEW'] } } });
  }

  /** My tickets, newest first. */
  listByReporter(reporterId: string, limit: number): Promise<Complaint[]> {
    return this.db.complaint.findMany({ where: { reporterId }, orderBy: { createdAt: 'desc' }, take: limit });
  }

  /** Admin list, oldest open first (so nobody waits forever); other statuses newest first. */
  adminList(status: ComplaintStatus | undefined, limit: number): Promise<Complaint[]> {
    const open = status === 'OPEN' || status === 'IN_REVIEW';
    return this.db.complaint.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: open ? 'asc' : 'desc' },
      take: limit,
    });
  }

  countByStatus(status: ComplaintStatus): Promise<number> {
    return this.db.complaint.count({ where: { status } });
  }

  reply(id: string, data: { status: ComplaintStatus; resolutionNote: string; handledById: string; repliedAt: Date }): Promise<Complaint> {
    return this.db.complaint.update({ where: { id }, data });
  }

  dismiss(id: string, handledById: string): Promise<Complaint> {
    return this.db.complaint.update({ where: { id }, data: { status: 'DISMISSED', handledById } });
  }
}
