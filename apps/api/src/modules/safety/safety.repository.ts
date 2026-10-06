/** All database access for `sos_alerts` and `trip_share_links`. */
import type { PrismaClient, Role, SosAlert, SosStatus, TripShareLink } from '@prisma/client';

export class SafetyRepository {
  constructor(private readonly db: PrismaClient) {}

  // ---------------------------------------------------------------- SOS

  async createSos(data: { userId: string; rideId: string | null; raisedAs: Role | null; lat: number | null; lng: number | null }): Promise<SosAlert> {
    const sos = await this.db.sosAlert.create({ data });
    if (data.lat !== null && data.lng !== null) {
      // PostGIS point too (Prisma can't write geography columns), for future map queries.
      await this.db.$executeRaw`
        UPDATE sos_alerts SET location = ST_SetSRID(ST_MakePoint(${data.lng}, ${data.lat}), 4326)::geography
        WHERE id = ${sos.id}::uuid`;
    }
    return sos;
  }

  /** This person's SOS that is still open (pressed again = same alert, no second SMS). */
  findRecentUnresolved(userId: string, since: Date): Promise<SosAlert | null> {
    return this.db.sosAlert.findFirst({
      where: { userId, status: { in: ['OPEN', 'ACKNOWLEDGED'] }, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markContactNotified(id: string): Promise<void> {
    await this.db.sosAlert.update({ where: { id }, data: { contactNotified: true } });
  }

  findSos(id: string): Promise<SosAlert | null> {
    return this.db.sosAlert.findUnique({ where: { id } });
  }

  listSos(status: SosStatus | undefined, limit: number): Promise<SosAlert[]> {
    return this.db.sosAlert.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  countUnresolved(): Promise<number> {
    return this.db.sosAlert.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } });
  }

  /** OPEN -> ACKNOWLEDGED. False if it wasn't open any more. */
  async acknowledge(id: string, adminId: string): Promise<boolean> {
    const { count } = await this.db.sosAlert.updateMany({
      where: { id, status: 'OPEN' },
      data: { status: 'ACKNOWLEDGED', acknowledgedById: adminId, acknowledgedAt: new Date() },
    });
    return count === 1;
  }

  /** OPEN / ACKNOWLEDGED -> RESOLVED. False if already resolved. */
  async resolve(id: string, adminId: string, note: string): Promise<boolean> {
    const { count } = await this.db.sosAlert.updateMany({
      where: { id, status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      data: { status: 'RESOLVED', resolvedById: adminId, resolvedAt: new Date(), note },
    });
    return count === 1;
  }

  // ---------------------------------------------------------------- share links

  findValidLinkForRide(rideId: string): Promise<TripShareLink | null> {
    return this.db.tripShareLink.findFirst({
      where: { rideId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
  }

  createLink(data: { rideId: string; token: string; createdById: string; expiresAt: Date }): Promise<TripShareLink> {
    return this.db.tripShareLink.create({ data });
  }

  findLinkByToken(token: string): Promise<TripShareLink | null> {
    return this.db.tripShareLink.findUnique({ where: { token } });
  }
}
