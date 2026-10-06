/**
 * Dashboard numbers and the live map. Combines data from several modules
 * through their services (never their tables).
 */
import type { Request, Response } from 'express';
import { type AdminOnlineDriver, type AdminOverview, NEPALGUNJ_CENTER } from '@autoride/types';
import { z } from 'zod';
import type { DriverVerificationService } from '../drivers/driver-verification.service';
import type { LocationService } from '../location/location.service';
import type { RidesService } from '../rides/rides.service';
import type { SafetyService } from '../safety/safety.service';
import type { UsersService } from '../users/users.service';

export const liveDriversQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).default(NEPALGUNJ_CENTER.lat),
  lng: z.coerce.number().min(-180).max(180).default(NEPALGUNJ_CENTER.lng),
  radiusMeters: z.coerce.number().int().min(100).max(20_000).default(15_000),
});

export class AdminOverviewController {
  constructor(
    private readonly verification: DriverVerificationService,
    private readonly location: LocationService,
    private readonly users: UsersService,
    private readonly rides: RidesService,
    private readonly safety: SafetyService,
  ) {}

  overview = async (_req: Request, res: Response): Promise<void> => {
    const [drivers, onlineNow, ridersTotal, activeRides, last7Days, openSos] = await Promise.all([
      this.verification.countByStatus(),
      this.location.countOnline(),
      this.users.countWithRole('RIDER'),
      this.rides.countActive(),
      this.rides.dayStats(7),
      this.safety.countUnresolved(),
    ]);
    const body: AdminOverview = {
      drivers,
      driversTotal: Object.values(drivers).reduce((sum, n) => sum + n, 0),
      ridersTotal,
      onlineNow,
      openSos,
      activeRides,
      today: last7Days[last7Days.length - 1]!,
      last7Days,
    };
    res.json(body);
  };

  liveDrivers = async (req: Request, res: Response): Promise<void> => {
    const q = liveDriversQuerySchema.parse(req.query);
    const nearby = await this.location.findNearby(q.lat, q.lng, q.radiusMeters, 500);
    const summaries = await this.verification.summaries(nearby.map((d) => d.userId));
    const body: AdminOnlineDriver[] = nearby.map((d) => {
      const s = summaries.get(d.userId);
      return {
        ...d,
        name: s?.name ?? null,
        phone: s?.phone ?? '',
        plateNumber: s?.plateNumber ?? null,
      };
    });
    res.json(body);
  };
}
