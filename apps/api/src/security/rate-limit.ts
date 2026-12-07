import { getPrismaClient } from '../database/prisma.js';
import { AppError } from '../utils/errors.js';

interface RateLimitOptions {
  key: string;
  maxAttempts: number;
  windowSeconds: number;
}

/**
 * Serverless-compatible PostgreSQL-backed rate limiter.
 * Uses atomic upsert + window reset in PostgreSQL so counters persist across
 * Vercel cold starts and concurrent serverless instances.
 */
export async function consumeRateLimit(options: RateLimitOptions): Promise<void> {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError(
      503,
      'DATABASE_UNCONFIGURED',
      'Authentication requires a configured PostgreSQL database.',
    );
  }

  const now = new Date();
  const nextExpiry = new Date(now.getTime() + options.windowSeconds * 1000);

  const rows = await prisma.$queryRaw<
    Array<{ count: number; window_expires_at: Date }>
  >`
    INSERT INTO "rate_limit_buckets" ("key", "count", "window_expires_at", "updated_at")
    VALUES (${options.key}, 1, ${nextExpiry}, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "rate_limit_buckets"."window_expires_at" <= ${now} THEN 1
        ELSE "rate_limit_buckets"."count" + 1
      END,
      "window_expires_at" = CASE
        WHEN "rate_limit_buckets"."window_expires_at" <= ${now} THEN ${nextExpiry}
        ELSE "rate_limit_buckets"."window_expires_at"
      END,
      "updated_at" = ${now}
    RETURNING "count", "window_expires_at"
  `;

  const bucket = rows[0];
  if (bucket && bucket.count > options.maxAttempts) {
    throw new AppError(
      429,
      'RATE_LIMIT_EXCEEDED',
      'Too many requests. Please wait before trying again.',
    );
  }
}
