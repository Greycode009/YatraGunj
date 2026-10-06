/** Shared helpers for e2e tests: a real app (real DB/Redis/S3) without opening a port. */
import type { Express } from 'express';
import request from 'supertest';
import { ACTIVE_RIDE_STATUSES, type LoginRole, type VerifyOtpResponse } from '@autoride/types';
import { createApp } from '../src/app';
import { createContainer, createInfrastructure, type Container, type Infrastructure } from '../src/container';
import type { PushMessage, PushProvider } from '../src/infrastructure/push/push';
import { RecordingJobScheduler } from '../src/infrastructure/queue';

export interface TestApp {
  app: Express;
  container: Container;
  /** Background jobs that would have run (tests trigger the logic directly). */
  scheduler: RecordingJobScheduler;
  close(): Promise<void>;
}

export async function createTestApp(overrides: Partial<Infrastructure> = {}): Promise<TestApp> {
  const scheduler = new RecordingJobScheduler();
  const container = createContainer(createInfrastructure({ scheduler, ...overrides }));
  // Reset rate-limit + OTP counters so repeated test runs don't hit 429.
  const keys = [...(await container.infra.redis.keys('rl:*')), ...(await container.infra.redis.keys('otp:*'))];
  if (keys.length > 0) await container.infra.redis.del(...keys);

  return {
    app: createApp(container),
    container,
    scheduler,
    async close() {
      await container.infra.db.$disconnect();
      await container.infra.redis.quit();
    },
  };
}

/** Random 98XXXXXXXX so runs never collide with seed data or earlier runs. */
export function randomPhone(): string {
  return `98${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
}

/** Full OTP login (dev code is always 123456 in tests). */
export async function login(app: Express, phone: string, role: LoginRole): Promise<VerifyOtpResponse> {
  await request(app).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
  const res = await request(app).post('/api/v1/auth/otp/verify').send({ phone, code: '123456', role }).expect(200);
  return res.body as VerifyOtpResponse;
}

export const bearer = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

/**
 * Make sure seeded drivers are free (a previous failed run may have left them
 * on a ride) — cancels their leftover active rides and clears busy flags.
 */
export async function freeDrivers(t: TestApp, userIds: string[]): Promise<void> {
  const db = t.container.infra.db;
  await db.ride.updateMany({
    where: { driverId: { in: userIds }, status: { in: [...ACTIVE_RIDE_STATUSES] } },
    data: { status: 'CANCELLED_BY_DRIVER', cancelledAt: new Date() },
  });
  await db.driverProfile.updateMany({ where: { userId: { in: userIds } }, data: { currentRideId: null, sharedSeatsInUse: 0 } });
  // Earlier test runs' cancels must not put test accounts on a cancel break.
  await db.ride.updateMany({ where: { driverId: { in: userIds }, cancelPenaltyFor: { not: null } }, data: { cancelPenaltyFor: null } });
}

/** Push provider that remembers what would have been sent (for assertions). */
export class RecordingPushProvider implements PushProvider {
  readonly sent: PushMessage[] = [];
  async send(messages: PushMessage[]): Promise<{ invalidTokens: string[] }> {
    this.sent.push(...messages);
    return { invalidTokens: messages.filter((m) => m.to.includes('DEAD')).map((m) => m.to) };
  }
}
