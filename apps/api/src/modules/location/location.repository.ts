/** Postgres side of the location module: the GPS history table (driver_location_samples). */
import type { PrismaClient } from '@prisma/client';
import type { LocationSample } from './location.store';

export class LocationRepository {
  constructor(private readonly db: PrismaClient) {}

  /** Insert many samples in ONE query (PostGIS point built in SQL). */
  async insertSamples(samples: LocationSample[]): Promise<number> {
    if (samples.length === 0) return 0;
    const rows = samples.map((s) => ({
      driverId: s.userId,
      rideId: s.rideId,
      lat: s.lat,
      lng: s.lng,
      heading: s.heading,
      speed: s.speed,
      accuracy: s.accuracy,
      recordedAt: s.recordedAt,
    }));
    return this.db.$executeRaw`
      INSERT INTO driver_location_samples ("driverId", "rideId", "point", "headingDeg", "speedMps", "accuracyM", "recordedAt")
      SELECT x."driverId", x."rideId",
             ST_SetSRID(ST_MakePoint(x.lng, x.lat), 4326)::geography,
             x.heading, x.speed, x.accuracy, x."recordedAt"
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
        "driverId" uuid, "rideId" uuid, lat float8, lng float8,
        heading float8, speed float8, accuracy float8, "recordedAt" timestamptz
      )`;
  }
}
