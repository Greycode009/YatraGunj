/** Quick look at what's in the database:  pnpm --filter @autoride/api check:db */
import { PrismaClient } from '@prisma/client';
import { config } from '../src/config/env';

const prisma = new PrismaClient({ datasources: { db: { url: config.databaseUrl } } });

async function main(): Promise<void> {
  const [fareRules, admins, passengers, riders, rides] = await Promise.all([
    prisma.fareRule.count(),
    prisma.user.count({ where: { roles: { has: 'ADMIN' } } }),
    prisma.riderProfile.count(),
    prisma.driverProfile.count(),
    prisma.ride.count(),
  ]);
  console.log({ fareRules, admins, passengers, riders, rides });
}

main()
  .catch((err: unknown) => {
    console.error('✘ database check failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
