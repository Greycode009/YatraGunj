/**
 * Idempotent seed: safe to run repeatedly.
 *
 * Production (NODE_ENV=production): ONLY the fare rules + one admin whose phone
 * comes from ADMIN_PHONE. No test accounts. Fare rules are only CREATED when
 * missing — prices an admin changed are never overwritten.
 *
 * Development adds test accounts:
 *
 *   Admin   : +9779800000000
 *   Riders  : +9779811111111 .. +9779811111113
 *   Drivers : +9779800000101 .. +9779800000120 (all APPROVED, with vehicles)
 *
 * With OTP_DEV_FIXED_CODE=123456 every one of them logs in with code 123456.
 * Coordinates are approximate hotspots in Nepalgunj — adjust after a site check.
 */
import { PrismaClient, type VehicleType, type RideType } from '@prisma/client';

const prisma = new PrismaClient();

interface Hotspot {
  name: string;
  lat: number;
  lng: number;
}

const HOTSPOTS: Hotspot[] = [
  { name: 'BP Chowk', lat: 28.057, lng: 81.616 },
  { name: 'Dhamboji Chowk', lat: 28.0515, lng: 81.6195 },
  { name: 'Surkhet Road', lat: 28.068, lng: 81.623 },
  { name: 'Nepalgunj Bus Park', lat: 28.0645, lng: 81.6105 },
];

const DRIVER_NAMES = [
  'Ram Bahadur Tharu', 'Mohammad Salim', 'Shyam Kumar Yadav', 'Hari Prasad Chaudhary', 'Abdul Rahim',
  'Bishnu Bahadur Oli', 'Krishna Gupta', 'Dil Bahadur KC', 'Rajesh Kumar Shah', 'Imran Ansari',
  'Gopal Tharu', 'Suresh Kumar Verma', 'Naresh Bahadur Rawal', 'Mahesh Prasad Kurmi', 'Anil Kumar Jaiswal',
  'Prem Bahadur Bista', 'Santosh Yadav', 'Ramesh Chaudhary', 'Akbar Ali', 'Dinesh Kumar Sonkar',
];

const RIDERS = [
  { phone: '+9779811111111', name: 'Sita Sharma' },
  { phone: '+9779811111112', name: 'Aarav Khatri' },
  { phone: '+9779811111113', name: 'Fatima Begum' },
];

/** All amounts in paisa (Rs 1 = 100). */
const FARE_RULES: Array<{
  name: string;
  vehicleType: VehicleType;
  rideType: RideType;
  baseFare: number;
  minimumFare: number;
  perKmRate: number;
  perMinuteRate: number;
  bidMinPercent: number;
  bidMaxPercent: number;
  perSeatPercent: number;
}> = [
  {
    name: 'E-rickshaw private (default)',
    vehicleType: 'E_RICKSHAW', rideType: 'PRIVATE',
    baseFare: 2000, minimumFare: 5000, perKmRate: 2000, perMinuteRate: 0,
    bidMinPercent: 80, bidMaxPercent: 150, perSeatPercent: 100,
  },
  {
    name: 'Auto-rickshaw private (default)',
    vehicleType: 'AUTO_RICKSHAW', rideType: 'PRIVATE',
    baseFare: 3000, minimumFare: 6000, perKmRate: 2500, perMinuteRate: 0,
    bidMinPercent: 80, bidMaxPercent: 150, perSeatPercent: 100,
  },
  {
    name: 'E-rickshaw shared (default)',
    vehicleType: 'E_RICKSHAW', rideType: 'SHARED',
    baseFare: 1000, minimumFare: 2000, perKmRate: 800, perMinuteRate: 0,
    bidMinPercent: 90, bidMaxPercent: 130, perSeatPercent: 35,
  },
];

/** Deterministic pseudo-random so every seed run places autos identically. */
function jitter(seed: number, maxMeters: number): { dLat: number; dLng: number } {
  const r1 = Math.sin(seed * 12.9898) * 43758.5453;
  const r2 = Math.sin(seed * 78.233) * 12345.6789;
  const f1 = r1 - Math.floor(r1) - 0.5;
  const f2 = r2 - Math.floor(r2) - 0.5;
  const metersPerDegLat = 111_320;
  const metersPerDegLng = 111_320 * Math.cos((28.05 * Math.PI) / 180);
  return { dLat: (f1 * 2 * maxMeters) / metersPerDegLat, dLng: (f2 * 2 * maxMeters) / metersPerDegLng };
}

async function seedAdmin(): Promise<void> {
  await prisma.user.upsert({
    where: { phone: '+9779800000000' },
    create: { phone: '+9779800000000', name: 'Yatragunj Admin', roles: ['ADMIN'], language: 'en' },
    update: { roles: ['ADMIN'] },
  });
}

async function seedRiders(): Promise<void> {
  for (const rider of RIDERS) {
    const user = await prisma.user.upsert({
      where: { phone: rider.phone },
      create: { phone: rider.phone, name: rider.name, roles: ['RIDER'] },
      update: {},
    });
    await prisma.riderProfile.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  }
}

async function seedDrivers(): Promise<void> {
  const admin = await prisma.user.findUniqueOrThrow({ where: { phone: '+9779800000000' } });

  for (let i = 0; i < 20; i++) {
    const n = i + 1;
    const phone = `+97798000001${String(n).padStart(2, '0')}`;
    const hotspot = HOTSPOTS[i % HOTSPOTS.length]!;
    const { dLat, dLng } = jitter(n, 250);
    const lat = hotspot.lat + dLat;
    const lng = hotspot.lng + dLng;
    const vehicleType: VehicleType = n % 5 === 0 ? 'AUTO_RICKSHAW' : 'E_RICKSHAW';

    const user = await prisma.user.upsert({
      where: { phone },
      create: { phone, name: DRIVER_NAMES[i] ?? `Driver ${n}`, roles: ['DRIVER'] },
      update: {},
    });

    const profile = await prisma.driverProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        verificationStatus: 'APPROVED',
        submittedAt: new Date(),
        licenseNumber: `05-06-${String(100000 + n)}`,
        citizenshipNumber: `52-01-75-${String(10000 + n)}`,
        approvedAt: new Date(),
        approvedById: admin.id,
        ratingAvg: 4.5 + (n % 5) / 10,
        ratingCount: 10 + n,
      },
      update: { verificationStatus: 'APPROVED' },
    });

    await prisma.vehicle.upsert({
      where: { driverId: profile.id },
      create: {
        driverId: profile.id,
        type: vehicleType,
        plateNumber: `LU-05-001-PA-${String(1000 + n)}`,
        make: vehicleType === 'E_RICKSHAW' ? 'Saarthi' : 'Bajaj RE',
        model: vehicleType === 'E_RICKSHAW' ? 'E-Rickshaw DLX' : 'RE Compact',
        color: ['Green', 'Blue', 'Yellow', 'White'][i % 4] ?? 'Green',
        seats: 4,
      },
      update: {},
    });

    // PostGIS column: Prisma can't write it, so use raw SQL. ST_MakePoint takes (lng, lat).
    await prisma.$executeRaw`
      UPDATE driver_profiles
      SET "lastLocation" = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          "lastLocationAt" = NOW()
      WHERE id = ${profile.id}::uuid`;

    for (const type of ['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'VEHICLE_PHOTO', 'CITIZENSHIP'] as const) {
      await prisma.driverDocument.upsert({
        where: { driverId_type: { driverId: profile.id, type } },
        create: {
          driverId: profile.id,
          type,
          storageKey: `seed/drivers/${profile.id}/${type.toLowerCase()}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: 0,
          status: 'APPROVED',
          reviewedAt: new Date(),
          reviewedById: admin.id,
        },
        update: {},
      });
    }
  }
}

async function seedFareRules(): Promise<void> {
  for (const rule of FARE_RULES) {
    // Create only: never overwrite prices an admin changed in the admin panel.
    const existing = await prisma.fareRule.findFirst({ where: { name: rule.name } });
    if (!existing) await prisma.fareRule.create({ data: rule });
  }
}

/** Production: the first admin, from ADMIN_PHONE (e.g. 98XXXXXXXX). */
async function seedProductionAdmin(): Promise<void> {
  const raw = (process.env.ADMIN_PHONE ?? '').replace(/\D/g, '').replace(/^977/, '');
  if (!/^9[78]\d{8}$/.test(raw)) throw new Error('Set ADMIN_PHONE to the first admin’s Nepali mobile number (98XXXXXXXX)');
  await prisma.user.upsert({
    where: { phone: `+977${raw}` },
    create: { phone: `+977${raw}`, name: 'Yatragunj Admin', roles: ['ADMIN'], language: 'en' },
    update: {}, // never change an existing account's roles from a seed
  });
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    await seedFareRules();
    await seedProductionAdmin();
  } else {
    await seedAdmin();
    await seedRiders();
    await seedDrivers();
    await seedFareRules();
  }

  const counts = {
    users: await prisma.user.count(),
    riders: await prisma.riderProfile.count(),
    drivers: await prisma.driverProfile.count(),
    vehicles: await prisma.vehicle.count(),
    fareRules: await prisma.fareRule.count(),
  };
  // eslint-disable-next-line no-console
  console.log('Seed complete:', counts);
}

main()
  .catch((err: unknown) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
