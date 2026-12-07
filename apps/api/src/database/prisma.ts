import { PrismaClient } from '@prisma/client';
import type { DependencyCheckState } from '@caseno/shared';
import { getServerEnv } from '../config/index.js';
import { logger } from '../utils/logger.js';

declare global {
  var __casenoPrisma: PrismaClient | undefined;
}

export function getPrismaClient(): PrismaClient | null {
  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!globalThis.__casenoPrisma) {
    globalThis.__casenoPrisma = new PrismaClient({
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  return globalThis.__casenoPrisma;
}

export async function checkDatabaseReadiness(): Promise<{
  status: DependencyCheckState;
  latencyMs?: number;
}> {
  const prisma = getPrismaClient();
  if (!prisma) {
    return { status: 'unconfigured' };
  }

  const start = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Math.round(performance.now() - start);
    return { status: 'healthy', latencyMs };
  } catch (error) {
    logger.error({ err: error }, 'Database readiness check failed');
    return { status: 'unhealthy' };
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (globalThis.__casenoPrisma) {
    await globalThis.__casenoPrisma.$disconnect();
    globalThis.__casenoPrisma = undefined;
  }
}
