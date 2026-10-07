/**
 * The "wiring" file: creates every repository, service and controller ONCE and
 * passes each one what it needs (its dependencies) through the constructor.
 *
 * Why not just import singletons everywhere? Because passing dependencies in
 * makes every service easy to unit-test with fakes, and this one file shows
 * the whole app's structure at a glance.
 *
 * Adding a feature: create its repository -> service -> controller here, then
 * mount its router in app.ts.
 */
import { createHmac } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { DRIVER_STALE_AFTER_SECONDS } from '@autoride/types';
import type Redis from 'ioredis';
import { config } from './config/env';
import { EventBus } from './infrastructure/event-bus';
import { createMapsProvider, type MapsProvider } from './infrastructure/maps/maps';
import { prisma } from './infrastructure/prisma';
import { createPushProvider, type PushProvider } from './infrastructure/push/push';
import { createPaymentGateways } from './infrastructure/payments/gateways';
import { BullJobScheduler, type JobScheduler } from './infrastructure/queue';
import { redis } from './infrastructure/redis';
import { AttemptLimiter } from './infrastructure/attempt-limiter';
import { RedisLock } from './infrastructure/redis-lock';
import { createSmsProvider, type SmsProvider } from './infrastructure/sms/sms';
import { Realtime } from './infrastructure/socket';
import { createStorageProvider, type StorageProvider } from './infrastructure/storage/storage';
import { TransactionRunner } from './infrastructure/transaction';
import { AdminDriversController } from './modules/admin/admin-drivers.controller';
import { AdminOpsController } from './modules/admin/admin-ops.controller';
import { AdminOverviewController } from './modules/admin/admin-overview.controller';
import { AdminUsersService } from './modules/admin/admin-users.service';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { OtpService } from './modules/auth/otp.service';
import { SessionsRepository } from './modules/auth/sessions.repository';
import { TokenService } from './modules/auth/token.service';
import { registerBiddingListeners } from './modules/bidding/bidding.listeners';
import { BiddingRepository } from './modules/bidding/bidding.repository';
import { BiddingService } from './modules/bidding/bidding.service';
import { DriverVerificationService } from './modules/drivers/driver-verification.service';
import { DriversController } from './modules/drivers/drivers.controller';
import { registerDriverListeners } from './modules/drivers/drivers.listeners';
import { DriversRepository } from './modules/drivers/drivers.repository';
import { DriversService } from './modules/drivers/drivers.service';
import { LocationController } from './modules/location/location.controller';
import { registerLocationListeners } from './modules/location/location.listeners';
import { LocationRepository } from './modules/location/location.repository';
import { LocationService } from './modules/location/location.service';
import { LocationStore } from './modules/location/location.store';
import { registerMatchingListeners } from './modules/matching/matching.listeners';
import { MatchingService } from './modules/matching/matching.service';
import { MatchingStore } from './modules/matching/matching.store';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { registerNotificationListeners } from './modules/notifications/notifications.listeners';
import { NotificationsRepository } from './modules/notifications/notifications.repository';
import { NotificationsService } from './modules/notifications/notifications.service';
import { PaymentsController } from './modules/payments/payments.controller';
import { PaymentsRepository } from './modules/payments/payments.repository';
import { PaymentsService } from './modules/payments/payments.service';
import { WalletRepository } from './modules/payments/wallet.repository';
import { WalletService } from './modules/payments/wallet.service';
import { PricingRepository } from './modules/pricing/pricing.repository';
import { PricingService } from './modules/pricing/pricing.service';
import { RatingsController } from './modules/ratings/ratings.controller';
import { RatingsRepository } from './modules/ratings/ratings.repository';
import { RatingsService } from './modules/ratings/ratings.service';
import { RidersController } from './modules/riders/riders.controller';
import { registerRiderListeners } from './modules/riders/riders.listeners';
import { RidersRepository } from './modules/riders/riders.repository';
import { RidersService } from './modules/riders/riders.service';
import { SupportController } from './modules/support/support.controller';
import { SupportRepository } from './modules/support/support.repository';
import { SupportService } from './modules/support/support.service';
import { RidesController } from './modules/rides/rides.controller';
import { registerRideNotifier } from './modules/rides/rides.notifier';
import { RidesRepository } from './modules/rides/rides.repository';
import { RidesService } from './modules/rides/rides.service';
import { SafetyController } from './modules/safety/safety.controller';
import { SafetyRepository } from './modules/safety/safety.repository';
import { SafetyService } from './modules/safety/safety.service';
import { UsersController } from './modules/users/users.controller';
import { UsersRepository } from './modules/users/users.repository';
import { UsersService } from './modules/users/users.service';
import { VehiclesRepository } from './modules/vehicles/vehicles.repository';
import { VehiclesService } from './modules/vehicles/vehicles.service';

export interface Infrastructure {
  db: PrismaClient;
  redis: Redis;
  events: EventBus;
  lock: RedisLock;
  transactions: TransactionRunner;
  scheduler: JobScheduler;
  maps: MapsProvider;
  sms: SmsProvider;
  push: PushProvider;
  storage: StorageProvider;
  realtime: Realtime;
}

export function createInfrastructure(overrides: Partial<Infrastructure> = {}): Infrastructure {
  return {
    db: prisma,
    redis,
    events: new EventBus(),
    lock: new RedisLock(redis),
    transactions: new TransactionRunner(prisma),
    scheduler: new BullJobScheduler(),
    maps: createMapsProvider(),
    sms: createSmsProvider(),
    push: createPushProvider(),
    storage: createStorageProvider(),
    realtime: new Realtime(),
    ...overrides,
  };
}

export function createContainer(infra: Infrastructure = createInfrastructure()) {
  const { db, events, realtime, transactions } = infra;

  // ---- users / riders / auth ----
  const usersService = new UsersService(new UsersRepository(db), events);
  const ridersService = new RidersService(new RidersRepository(db));
  registerRiderListeners(events, ridersService);

  const tokenService = new TokenService(infra.redis, config.auth);
  // Separate key for OTP hashes (derived), so the JWT key isn't reused for something else.
  const otpHashKey = createHmac('sha256', config.auth.accessSecret).update('autoride:otp-hash').digest('hex');
  const otpService = new OtpService(infra.redis, infra.sms, config.otp, otpHashKey);
  const limiter = new AttemptLimiter(infra.redis);
  events.subscribe('users.blocked', ({ userId }) => realtime.disconnectUser(userId));
  const authService = new AuthService(otpService, tokenService, new SessionsRepository(db), usersService);

  // ---- vehicles / drivers ----
  const vehiclesService = new VehiclesService(new VehiclesRepository(db));
  const driversRepository = new DriversRepository(db);
  const driversService = new DriversService(driversRepository, usersService, vehiclesService, infra.storage, events);
  const driverVerificationService = new DriverVerificationService(
    driversRepository,
    driversService,
    usersService,
    vehiclesService,
    events,
  );
  registerDriverListeners(events, driversService);

  // ---- rider wallet (commission + dues): other modules check / post money through it ----
  const walletService = new WalletService(new WalletRepository(db));

  // ---- location (live GPS in Redis) ----
  const locationService = new LocationService(
    new LocationStore(infra.redis, DRIVER_STALE_AFTER_SECONDS, 30),
    new LocationRepository(db),
    driversService,
    events,
    realtime,
    walletService,
  );
  registerLocationListeners(events, locationService);

  // ---- pricing / rides / matching / bidding ----
  const pricingService = new PricingService(new PricingRepository(db), infra.maps);
  const ridesService = new RidesService(
    new RidesRepository(db),
    pricingService,
    ridersService,
    driversService,
    usersService,
    transactions,
    events,
    walletService,
    limiter,
  );
  registerRideNotifier(events, ridesService, realtime);

  const matchingService = new MatchingService(
    new MatchingStore(infra.redis),
    ridesService,
    locationService,
    driversService,
    realtime,
    infra.scheduler,
    events,
  );
  registerMatchingListeners(events, matchingService);

  const biddingService = new BiddingService(
    new BiddingRepository(db),
    ridesService,
    matchingService,
    driversService,
    realtime,
    transactions,
    infra.lock,
    events,
    walletService,
  );
  registerBiddingListeners(events, biddingService);

  // ---- ratings ----
  const ratingsService = new RatingsService(new RatingsRepository(db), ridesService, usersService, events);

  // ---- safety (SOS + trip sharing) and push notifications ----
  const safetyService = new SafetyService(
    new SafetyRepository(db),
    ridesService,
    ridersService,
    usersService,
    driversService,
    locationService,
    infra.sms,
    events,
    limiter,
  );
  const notificationsService = new NotificationsService(new NotificationsRepository(db), infra.push, usersService);
  registerNotificationListeners(events, notificationsService, usersService, driversService);

  // ---- support tickets ("Report a problem") ----
  const supportService = new SupportService(new SupportRepository(db), ridesService, usersService, notificationsService);

  // ---- admin (no tables of its own: uses the other modules' services) ----
  const adminUsersService = new AdminUsersService(
    usersService,
    ridersService,
    driversService,
    ridesService,
    ratingsService,
    tokenService,
    events,
    walletService,
  );

  // ---- online payments (eSewa / Khalti) ----
  const paymentsService = new PaymentsService(
    new PaymentsRepository(db),
    walletService,
    ridesService,
    usersService,
    createPaymentGateways(),
    transactions,
    events,
  );

  return {
    infra,
    services: {
      usersService,
      ridersService,
      tokenService,
      authService,
      vehiclesService,
      driversService,
      driverVerificationService,
      locationService,
      pricingService,
      ridesService,
      matchingService,
      biddingService,
      ratingsService,
      safetyService,
      notificationsService,
      walletService,
      paymentsService,
      supportService,
    },
    controllers: {
      auth: new AuthController(authService),
      users: new UsersController(usersService),
      drivers: new DriversController(driversService),
      location: new LocationController(locationService),
      rides: new RidesController(ridesService, biddingService, ratingsService),
      ratings: new RatingsController(ratingsService),
      adminDrivers: new AdminDriversController(driverVerificationService),
      adminOverview: new AdminOverviewController(driverVerificationService, locationService, usersService, ridesService, safetyService),
      riders: new RidersController(ridersService),
      safety: new SafetyController(safetyService),
      notifications: new NotificationsController(notificationsService),
      support: new SupportController(supportService),
      payments: new PaymentsController(paymentsService, walletService, usersService),
      adminOps: new AdminOpsController(
        ridesService,
        biddingService,
        ratingsService,
        pricingService,
        adminUsersService,
        usersService,
        ridersService,
        driversService,
      ),
    },
  };
}

export type Container = ReturnType<typeof createContainer>;
