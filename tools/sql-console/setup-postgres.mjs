import pg from 'pg';
import { provision, studioKey } from './postgres.mjs';
if (process.stdin.isTTY || !process.env.DATABASE_URL)
  throw Error('Provide DATABASE_URL and pipe the owner password from a hidden prompt.');
const key = studioKey(process.env.SQL_STUDIO_KEY);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let password = '';
for await (const part of process.stdin) password += part;
try {
  await provision(pool, key, password.replace(/\r?\n$/, ''));
  console.log('Owner initialized. Enroll your authenticator on first sign-in.');
} catch {
  console.error('Initialization failed. Check database access, existing setup and password length.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
