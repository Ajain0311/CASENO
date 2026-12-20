import pg from 'pg';
import { storage, studioKey } from './postgres.mjs';
import { studio } from './studio.mjs';

let app;
export function handle(req, res, next) {
  const origin = 'https://caseno.vercel.app';
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'POST' || req.get('origin') !== origin || req.hostname !== new URL(origin).hostname)
    return res.sendStatus(403);
  const {
    DATABASE_URL: database,
    SQL_STUDIO_EDITOR_URL: editor,
    SQL_STUDIO_KEY: key,
    SQL_STUDIO_ROLLOUT_URL: migrator,
    VERCEL_ENV: stage,
  } = process.env;
  if (!database || !editor || !key || editor === database || editor === migrator || stage !== 'production')
    return res
      .status(503)
      .json({ error: 'SQL Studio requires production owner setup and a restricted editor connection.' });
  if (!app) {
    const bytes = studioKey(key);
    const pool = new pg.Pool({
      connectionString: database,
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
    pool.on('error', () => console.error('SQL Studio state connection interrupted'));
    app = studio({ origin, editor, migrator, integrated: true, transact: storage(pool, bytes) });
  }
  return app(req, res, next);
}
