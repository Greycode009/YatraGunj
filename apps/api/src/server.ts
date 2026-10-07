/**
 * Entry point: `pnpm dev` (watch mode) or `node dist/server.js` (production).
 * Starts HTTP + Socket.IO on the same port and shuts down cleanly on Ctrl+C / SIGTERM.
 */
import { createServer } from 'node:http';
import { createApp } from './app';
import { config } from './config/env';
import { createContainer } from './container';
import { logger } from './infrastructure/logger';
import { createSocketServer } from './infrastructure/socket';
import { startLocationJobs } from './modules/location/location.jobs';
import { startMatchingWorker } from './modules/matching/matching.jobs';

async function main(): Promise<void> {
  const container = createContainer();
  const { infra, services } = container;

  // Dev convenience: create the S3 bucket if it doesn't exist yet.
  if (!config.isProduction) {
    await infra.storage
      .ensureBucket()
      .then((created) => created && logger.info('created storage bucket'))
      .catch((err: unknown) => logger.warn({ err }, 'storage not reachable — document uploads will fail'));
  }

  const httpServer = createServer(createApp(container));
  const sockets = await createSocketServer(httpServer, services.tokenService.verifyAccessToken, infra.realtime);
  const stopLocationJobs = await startLocationJobs(services.locationService);
  const stopMatchingWorker = startMatchingWorker(services.matchingService);

  httpServer.listen(config.port, () => {
    logger.info(`Yatragunj API on http://localhost:${config.port}/api/v1`);
    if (!config.isProduction) logger.info(`Swagger docs on http://localhost:${config.port}/docs`);
  });

  // Graceful shutdown: stop accepting requests, finish in-flight ones, close connections.
  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down`);
    await stopLocationJobs();
    await stopMatchingWorker();
    await infra.scheduler.close();
    await sockets.close(); // also closes the HTTP server
    await Promise.allSettled([infra.db.$disconnect(), infra.redis.quit()]);
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'failed to start');
  process.exit(1);
});
