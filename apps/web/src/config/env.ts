import { APP_CONFIG } from '@caseno/config';
import { parseClientEnv } from '@caseno/config/client';

export const clientEnv = parseClientEnv(import.meta.env);

export const webConfig = {
  ...APP_CONFIG,
  apiBaseUrl: clientEnv.VITE_API_BASE_URL,
  appName: clientEnv.VITE_APP_NAME,
  environment: clientEnv.VITE_APP_ENV,
} as const;
