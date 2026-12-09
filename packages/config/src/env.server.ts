import { z } from 'zod';
import { SECURITY_POLICY } from './security.js';

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
    APP_URL: z.string().url().default('http://localhost:5173'),
    ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
    DATABASE_URL: optionalNonEmptyString,
    DIRECT_DATABASE_URL: optionalNonEmptyString,
    AUTH_SECRET: optionalNonEmptyString,
    MFA_ENCRYPTION_KEY: optionalNonEmptyString,
    BODY_LIMIT_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(10 * 1024 * 1024)
      .default(SECURITY_POLICY.requestLimits.maxJsonBodyBytes),
    STORAGE_PROVIDER: z
      .enum(['none', 'neon', 'supabase', 'vercel_blob', 'r2', 'cloudinary'])
      .default('none'),
    STORAGE_BUCKET: optionalNonEmptyString,
    AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    AWS_ENDPOINT_URL_S3: optionalUrl,
    AWS_REGION: optionalNonEmptyString,
    SUPABASE_URL: optionalUrl,
    SUPABASE_SERVICE_ROLE_KEY: optionalNonEmptyString,
    BLOB_READ_WRITE_TOKEN: optionalNonEmptyString,
    UPSTASH_REDIS_REST_URL: optionalUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalNonEmptyString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AUTH_SECRET'],
          message: 'AUTH_SECRET must be set and at least 32 characters in production.',
        });
      }
      if (!env.DATABASE_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: 'DATABASE_URL is required in production.',
        });
      }
    }

    if (env.MFA_ENCRYPTION_KEY && env.MFA_ENCRYPTION_KEY.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MFA_ENCRYPTION_KEY'],
        message: 'MFA_ENCRYPTION_KEY must be at least 32 characters when provided.',
      });
    }

    if (env.UPSTASH_REDIS_REST_URL && !env.UPSTASH_REDIS_REST_TOKEN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['UPSTASH_REDIS_REST_TOKEN'],
        message: 'UPSTASH_REDIS_REST_TOKEN is required when UPSTASH_REDIS_REST_URL is set.',
      });
    }
  });

export type ServerEnv = Omit<z.infer<typeof serverEnvSchema>, 'ALLOWED_ORIGINS'> & {
  ALLOWED_ORIGINS: string[];
};

export function parseServerEnv(rawEnv: Record<string, string | undefined>): ServerEnv {
  const parsed = serverEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment configuration: ${formatted}`);
  }

  const allowedOrigins = parsed.data.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    ...parsed.data,
    ALLOWED_ORIGINS: allowedOrigins,
  };
}
