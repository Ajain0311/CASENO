import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { auth, configDB } from './auth.mjs';
import { studio } from './studio.mjs';

export function appFor({ db, key, ...options }) {
  const id = auth(db, key);
  const history = () => db.prepare('SELECT at,action FROM events ORDER BY rowid DESC LIMIT 12').all();
  return studio({ ...options, transact: (fn) => fn(id, history) });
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
