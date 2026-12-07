import { z } from 'zod';
import { APP_CONFIG } from './app.js';

const clientEnvSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api'),
  VITE_APP_NAME: z.string().min(1).default(APP_CONFIG.platformName),
  VITE_APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

/**
 * Validates public client-side Vite environment variables.
 * Never place secrets or server credentials in VITE_* variables.
 */
export function parseClientEnv(rawEnv: Record<string, unknown>): ClientEnv {
  const parsed = clientEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid client environment configuration: ${formatted}`);
  }

  return parsed.data;
}
