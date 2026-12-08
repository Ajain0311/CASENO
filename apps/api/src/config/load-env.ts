import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Works identically from apps/api/src/config and compiled apps/api/dist/config
const repoRootDir = path.resolve(__dirname, '../../../..');

const explicitEnvFile = process.env.CASENO_ENV_FILE?.trim();
const candidates = explicitEnvFile
  ? [path.resolve(repoRootDir, explicitEnvFile)]
  : [path.resolve(repoRootDir, '.env'), path.resolve(process.cwd(), '.env')];

for (const candidate of candidates) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
    break;
  }
}
