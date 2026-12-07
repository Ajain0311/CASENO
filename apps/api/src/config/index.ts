import 'dotenv/config';
import { parseServerEnv, type ServerEnv } from '@caseno/config/server';

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}
