/**
 * Vehicles (the auto itself). Owned per driver profile.
 * Has no routes of its own: drivers edit their auto via /drivers/me/vehicle,
 * which calls this service. Riders will see the plate number via the rides module.
 */
import { Prisma, type Vehicle } from '@prisma/client';
import { ErrorCode, type VehicleView } from '@autoride/types';
import { AppError, ConflictError } from '../../common/errors';
import { normalizePlate } from './plate';
import type { UpsertVehicleInput } from './vehicles.schemas';
import type { VehiclesRepository } from './vehicles.repository';

export function toVehicleView(vehicle: Vehicle): VehicleView {
  return {
    id: vehicle.id,
    type: vehicle.type,
    plateNumber: vehicle.plateNumber,
    make: vehicle.make,
    model: vehicle.model,
    color: vehicle.color,
    seats: vehicle.seats,
  };
}

export class VehiclesService {
  constructor(private readonly vehicles: VehiclesRepository) {}

  findByDriverProfileId(driverProfileId: string): Promise<Vehicle | null> {
    return this.vehicles.findByDriverProfileId(driverProfileId);
  }

  /** Map driverProfileId -> vehicle, for lists. */
  async getManyByDriverProfileIds(ids: string[]): Promise<Map<string, Vehicle>> {
    const rows = ids.length > 0 ? await this.vehicles.findByDriverProfileIds(ids) : [];
    return new Map(rows.map((v) => [v.driverId, v]));
  }

  async upsertForDriver(driverProfileId: string, input: UpsertVehicleInput): Promise<Vehicle> {
    const plateNumber = normalizePlate(input.plateNumber);
    if (!plateNumber) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, 'Number plate is not valid', 400, { field: 'plateNumber' });
    }
    try {
      return await this.vehicles.upsertForDriver(driverProfileId, {
        type: input.type,
        plateNumber,
        make: input.make ?? null,
        model: input.model ?? null,
        color: input.color ?? null,
        seats: input.seats,
      });
    } catch (err: unknown) {
      // Unique index on plateNumber: another driver already registered this auto.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('This number plate is already registered', ErrorCode.PLATE_ALREADY_REGISTERED);
      }
      throw err;
    }
  }
}
