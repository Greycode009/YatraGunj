/**
 * BullMQ = background jobs stored in Redis (e.g. "in 15 s, offer this ride to
 * more drivers"). Because jobs live in Redis, any server can run them and they
 * survive restarts.
 *
 * Modules don't create queues themselves; they get a `JobScheduler`:
 *   await scheduler.schedule('matching', 'dispatch-wave', { rideId, wave: 1 }, 15_000)
 * and register a worker in their *.jobs.ts file.
 */
import { Queue, type ConnectionOptions } from 'bullmq';
import { config } from '../config/env';

export const QueueName = {
  MATCHING: 'matching',
  NOTIFICATIONS: 'notifications',
  LOCATION: 'location',
} as const;
export type QueueName = (typeof QueueName)[keyof typeof QueueName];

/** BullMQ needs its own connection settings (it opens blocking connections). */
export function bullConnection(): ConnectionOptions {
  const url = new URL(config.redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

export function createQueue(name: QueueName): Queue {
  return new Queue(name, {
    connection: bullConnection(),
    prefix: 'bull',
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 24 * 3600 },
    },
  });
}

export interface JobScheduler {
  /** Run job `name` on `queue` after `delayMs`. Same `jobId` twice = scheduled once. */
  schedule(queue: QueueName, name: string, data: object, delayMs: number, jobId?: string): Promise<void>;
  close(): Promise<void>;
}

export class BullJobScheduler implements JobScheduler {
  private readonly queues = new Map<QueueName, Queue>();

  async schedule(queue: QueueName, name: string, data: object, delayMs: number, jobId?: string): Promise<void> {
    let q = this.queues.get(queue);
    if (!q) {
      q = createQueue(queue);
      this.queues.set(queue, q);
    }
    // BullMQ job ids may not contain ":".
    await q.add(name, data, { delay: Math.max(0, delayMs), ...(jobId ? { jobId: jobId.replace(/:/g, '-') } : {}) });
  }

  async close(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}

/** For tests: remembers what would have been scheduled, runs nothing. */
export class RecordingJobScheduler implements JobScheduler {
  readonly jobs: Array<{ queue: QueueName; name: string; data: object; delayMs: number }> = [];

  async schedule(queue: QueueName, name: string, data: object, delayMs: number): Promise<void> {
    this.jobs.push({ queue, name, data, delayMs });
  }

  async close(): Promise<void> {}
}
