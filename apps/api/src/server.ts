import { createApp } from './app.js';
import { getServerEnv } from './config/index.js';
import { disconnectPrisma } from './database/prisma.js';
import { logger } from './utils/logger.js';

const env = getServerEnv();
const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      environment: env.NODE_ENV,
      databaseConfigured: Boolean(env.DATABASE_URL),
    },
    'CASENO API server listening',
  );
});

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Shutting down CASENO API server...');

  server.close(async (closeError) => {
    if (closeError) {
      logger.error({ err: closeError }, 'Error closing HTTP server');
    }

    try {
      await disconnectPrisma();
      logger.info('Database connections closed cleanly');
      process.exit(closeError ? 1 : 0);
    } catch (dbError) {
      logger.error({ err: dbError }, 'Error disconnecting database client');
      process.exit(1);
    }
  });

  // Force exit safeguard if connections hang beyond 10s
  setTimeout(() => {
    logger.warn('Forced shutdown timeout reached');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
