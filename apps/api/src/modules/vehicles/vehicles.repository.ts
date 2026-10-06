/** All database access for the `vehicles` table. */
import type { PrismaClient, Vehicle, VehicleType } from '@prisma/client';

export class VehiclesRepository {
  constructor(private readonly db: PrismaClient) {}

  findByDriverProfileId(driverProfileId: string): Promise<Vehicle | null> {
    return this.db.vehicle.findUnique({ where: { driverId: driverProfileId } });
  }

  findByDriverProfileIds(driverProfileIds: string[]): Promise<Vehicle[]> {
    return this.db.vehicle.findMany({ where: { driverId: { in: driverProfileIds } } });
  }

  /** One vehicle per driver: create it, or replace the details. */
  upsertForDriver(
    driverProfileId: string,
    data: {
      type: VehicleType;
      plateNumber: string;
      make: string | null;
      model: string | null;
      color: string | null;
      seats: number;
    },
  ): Promise<Vehicle> {
    return this.db.vehicle.upsert({
      where: { driverId: driverProfileId },
      create: { driverId: driverProfileId, ...data },
      update: data,
    });
  }
}
