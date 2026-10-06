/** BullMQ worker that runs the matching timers (next wave, final check, expiry). */
import { Worker } from 'bullmq';
import { logger } from '../../infrastructure/logger';
import { bullConnection, QueueName } from '../../infrastructure/queue';
import { MatchingJobs, type MatchingService } from './matching.service';

export function startMatchingWorker(matching: MatchingService): () => Promise<void> {
  const worker = new Worker<{ rideId: string; wave?: number }>(
    QueueName.MATCHING,
    async (job) => {
      const { rideId, wave } = job.data;
      if (job.name === MatchingJobs.DISPATCH_WAVE) await matching.dispatchWave(rideId, wave ?? 0);
      else if (job.name === MatchingJobs.FINAL_CHECK) await matching.finalCheck(rideId);
      else if (job.name === MatchingJobs.EXPIRE_RIDE) await matching.expireRide(rideId);
    },
    { connection: bullConnection(), prefix: 'bull', concurrency: 10 },
  );
  worker.on('failed', (job, err) => logger.error({ err, job: job?.name, data: job?.data }, 'matching job failed'));
  return () => worker.close();
}
