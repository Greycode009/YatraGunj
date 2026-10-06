/**
 * Background jobs for the location module, run by BullMQ.
 * Jobs are stored in Redis, so with 3 API servers each job still runs ONCE per tick.
 *
 *   flush-location-samples  every 15s   Redis sample queue -> Postgres
 *   cleanup-stale-drivers   every 30s   set offline drivers with no GPS for 90s
 */
import { Worker } from 'bullmq';
import { logger } from '../../infrastructure/logger';
import { bullConnection, createQueue, QueueName } from '../../infrastructure/queue';
import type { LocationService } from './location.service';

export async function startLocationJobs(location: LocationService): Promise<() => Promise<void>> {
  const queue = createQueue(QueueName.LOCATION);
  await queue.upsertJobScheduler('flush-location-samples', { every: 15_000 }, { name: 'flush-samples' });
  await queue.upsertJobScheduler('cleanup-stale-drivers', { every: 30_000 }, { name: 'cleanup-stale' });

  const worker = new Worker(
    QueueName.LOCATION,
    async (job) => {
      if (job.name === 'flush-samples') return { saved: await location.flushSamples() };
      if (job.name === 'cleanup-stale') return { offline: (await location.cleanupStale()).length };
      return null;
    },
    { connection: bullConnection(), prefix: 'bull', concurrency: 1 },
  );
  worker.on('failed', (job, err) => logger.error({ err, job: job?.name }, 'location job failed'));

  return async () => {
    await worker.close();
    await queue.close();
  };
}
