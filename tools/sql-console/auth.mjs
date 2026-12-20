import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { identity, derive } from './identity.mjs';
export { digest } from './identity.mjs';
export function configDB(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, 'console.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY CHECK(id=1),salt BLOB NOT NULL,hash BLOB NOT NULL,secret BLOB,counter INTEGER DEFAULT -1);
 CREATE TABLE IF NOT EXISTS events(at INTEGER, action TEXT, detail TEXT);`);
  return db;
}
export async function setup(db, password) {
  if (password.length < 16 || password.length > 256)
    throw Error('Choose a new password of 16–256 characters.');
  const salt = randomBytes(24);
  db.prepare('INSERT INTO owner(id,salt,hash) VALUES(1,?,?)').run(salt, await derive(password, salt));
}
export function auth(db, key) {
  return identity(
    {
      owner: () => db.prepare('SELECT * FROM owner WHERE id=1').get(),
      audit: (action, detail = '') =>
        db.prepare('INSERT INTO events VALUES(?,?,?)').run(Date.now(), action, detail),
      limited: () =>
        db.prepare("SELECT count(*) n FROM events WHERE action='denied' AND at>?").get(Date.now() - 300000)
          .n >= 8,
      advance: (counter, secret) =>
        !!(
          secret
            ? db
                .prepare('UPDATE owner SET secret=?,counter=? WHERE id=1 AND secret IS NULL')
                .run(secret, counter)
            : db.prepare('UPDATE owner SET counter=? WHERE id=1 AND counter<?').run(counter, counter)
        ).changes,
    },
    key,
  );
}
