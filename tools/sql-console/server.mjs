import express from 'express';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { auth, configDB, digest } from './auth.mjs';
import { migration, Invalid, inspect, catalog, run, rollout } from './db.mjs';

export function appFor({ origin, db, key, editor, migrator }) {
  const app = express();
  const identity = auth(db, key);
  const secure = origin.startsWith('https://');
  if (!secure && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) throw Error('HTTPS origin required');
  const name = secure ? '__Host-console' : 'devconsole';
  const cookie = { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  const otp = z.string().regex(/^\d{6}$/);
  const body = z.discriminatedUnion('op', [
    z.strictObject({ op: z.literal('login'), password: z.string().min(1).max(256) }),
    z.strictObject({ op: z.literal('confirm'), code: otp }),
    z.strictObject({ op: z.enum(['logout', 'state', 'catalog', 'preview']) }),
    z.strictObject({ op: z.literal('apply'), code: otp, confirmation: z.literal('APPLY 155') }),
    z.strictObject({
      op: z.literal('query'),
      sql: z.string().trim().min(1).max(12000),
      code: otp.optional(),
    }),
  ]);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
    });
    if (req.method === 'POST' && (req.get('origin') !== origin || !req.is('application/json')))
      return res.sendStatus(403);
    next();
  });
  app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
  app.post('/api', express.json({ limit: '48kb' }), async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Check the fields and try again.' });
    const p = parsed.data;
    const token = (req.headers.cookie || '')
      .split('; ')
      .find((v) => v.startsWith(name + '='))
      ?.slice(name.length + 1);
    const session = identity.get(token);
    const deny = () =>
      res
        .status(identity.limited() ? 429 : 403)
        .json({
          error: identity.limited()
            ? 'Locked for five minutes.'
            : 'Invalid credentials or reused code. Try a fresh code.',
        });
    if (p.op === 'logout') {
      identity.logout(token);
      return res.clearCookie(name, cookie).json({ ok: true });
    }
    if (p.op === 'login') {
      const login = await identity.login(p.password);
      if (!login) return deny();
      identity.logout(token);
      return res.cookie(name, login.id, { ...cookie, maxAge: 300000 }).json({ qr: login.qr });
    }
    if (p.op === 'confirm') {
      const id = identity.confirm(token, p.code);
      if (!id) return deny();
      return res.cookie(name, id, { ...cookie, maxAge: 3600000 }).json({ ok: true });
    }
    if (!session?.active) return res.status(401).json({ error: 'Sign in again.' });
    session.expires = Date.now() + 900000;
    if (p.op === 'state')
      return res.json({
        migration,
        configured: !!migrator,
        history: db.prepare('SELECT at,action FROM events ORDER BY rowid DESC LIMIT 12').all(),
      });
    if (p.op === 'catalog') return res.json(await catalog(editor));
    if (p.op === 'query') {
      const command = await inspect(p.sql);
      if (command !== 'SELECT' && !p.code) return res.json({ confirm: command });
      if (command !== 'SELECT' && !identity.approve(p.code)) return deny();
      const hash = digest(p.sql);
      identity.audit('requested ' + command, hash);
      const data = await run(editor, p.sql, command);
      identity.audit(command, hash);
      return res.json(data);
    }
    if (!migrator) throw new Invalid('Migration connection disabled.');
    if (p.op === 'apply') {
      if (!(session.previewUntil > Date.now())) throw new Invalid('Run a successful preview first.');
      if (!identity.approve(p.code)) return deny();
    }
    session.previewUntil = 0;
    identity.audit('requested ' + p.op, digest(migration));
    const data = await rollout(migrator, p.op === 'apply');
    if (p.op === 'preview') session.previewUntil = Date.now() + 300000;
    identity.audit(p.op, digest(migration));
    return res.json(data);
  });
  app.use((err, req, res, _next) => {
    const known = err instanceof Invalid;
    const msg = known
      ? err.message
      : {
          42501: 'Permission denied by the database role.',
          23505: 'Duplicate value.',
          23503: 'A linked row prevents this change.',
          42601: 'Invalid SQL syntax.',
          42703: 'Unknown column.',
          '42P01': 'Unknown table.',
          '55P03': 'Database busy. Retry later.',
          57014: 'Statement timed out.',
          P0001: 'Check that all 155 games are seeded and no rounds are open.',
        }[err.code];
    res
      .status(known || msg ? 400 : 500)
      .json({ error: msg || 'Request failed. Check the database connection and statement.' });
  });
  return app;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const env = process.env;
  const key = Buffer.from(readFileSync(env.CONSOLE_KEY_FILE, 'utf8').trim(), 'hex');
  const editor = readFileSync(env.EDITOR_URL_FILE, 'utf8').trim();
  const migrator = env.ROLLOUT_URL_FILE ? readFileSync(env.ROLLOUT_URL_FILE, 'utf8').trim() : null;
  if (!editor || editor === migrator) throw Error('Provide a separate restricted editor connection');
  appFor({ origin: env.CONSOLE_ORIGIN, db: configDB(env.CONSOLE_STATE), key, editor, migrator }).listen(
    Number(env.PORT || 8787),
    env.BIND || '127.0.0.1',
  );
}
