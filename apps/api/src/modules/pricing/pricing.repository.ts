/** All database access for the `fare_rules` table. */
import type { FareRule, PrismaClient, RideType, VehicleType } from '@prisma/client';

export class PricingRepository {
  constructor(private readonly db: PrismaClient) {}

  /** The newest active rule for this vehicle + ride type. */
  findActiveRule(vehicleType: VehicleType, rideType: RideType): Promise<FareRule | null> {
    return this.db.fareRule.findFirst({
      where: { vehicleType, rideType, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  listAll(): Promise<FareRule[]> {
    return this.db.fareRule.findMany({ orderBy: [{ isActive: 'desc' }, { vehicleType: 'asc' }, { rideType: 'asc' }] });
  }

  findById(id: string): Promise<FareRule | null> {
    return this.db.fareRule.findUnique({ where: { id } });
  }

  update(id: string, data: Partial<Pick<FareRule, 'name' | 'baseFare' | 'minimumFare' | 'perKmRate' | 'perMinuteRate' | 'bidMinPercent' | 'bidMaxPercent' | 'commissionPercent' | 'isActive'>>): Promise<FareRule> {
    return this.db.fareRule.update({ where: { id }, data });
  }
}
