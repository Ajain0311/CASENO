import { DatabaseSync } from 'node:sqlite';
import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { TOTP, Secret } from 'otpauth';
import QRCode from 'qrcode';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
export const digest = (value) => createHash('sha256').update(value).digest('hex');
const rand = () => randomBytes(32).toString('base64url');
const totp = (secret) =>
  new TOTP({ issuer: 'CASENO Console', label: 'Owner', secret: Secret.fromBase32(secret) });
const enc = (value, key) => {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, cipher.update(value, 'utf8'), cipher.final(), cipher.getAuthTag()]);
};
const dec = (value, key) => {
  const cipher = createDecipheriv('aes-256-gcm', key, value.slice(0, 12));
  cipher.setAuthTag(value.slice(-16));
  return Buffer.concat([cipher.update(value.slice(12, -16)), cipher.final()]).toString();
};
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
  if (key.length !== 32) throw Error('Invalid console encryption key');
  const owner = () => db.prepare('SELECT * FROM owner WHERE id=1').get();
  if (!owner()) throw Error('Run offline setup first');
  if (owner().secret) dec(owner().secret, key);
  const sessions = new Map();
  const audit = (action, detail = '') =>
    db.prepare('INSERT INTO events VALUES(?,?,?)').run(Date.now(), action, detail);
  const get = (token) => {
    const now = Date.now();
    for (const [id, s] of sessions) if (s.expires <= now || s.until <= now) sessions.delete(id);
    return sessions.get(digest(token || ''));
  };
  function issue(active, secret) {
    const id = rand(),
      now = Date.now();
    sessions.set(digest(id), {
      active,
      secret,
      until: now + 3600000,
      expires: now + (active ? 900000 : 300000),
    });
    return id;
  }
  let checking = false;
  function limited() {
    return (
      db.prepare("SELECT count(*) n FROM events WHERE action='denied' AND at>?").get(Date.now() - 300000).n >=
      8
    );
  }
  function verify(code, secret, enroll) {
    if (limited()) return false;
    const timestamp = Date.now();
    const delta = totp(secret).validate({ token: code, timestamp, window: 1 });
    if (delta === null) {
      audit('denied');
      return false;
    }
    const counter = Math.floor(timestamp / 30000) + delta;
    const result = enroll
      ? db
          .prepare('UPDATE owner SET secret=?,counter=? WHERE id=1 AND secret IS NULL')
          .run(enc(secret, key), counter)
      : db.prepare('UPDATE owner SET counter=? WHERE id=1 AND counter<?').run(counter, counter);
    if (!result.changes) audit('denied');
    return !!result.changes;
  }
  return {
    get,
    audit,
    limited,
    async login(password) {
      if (checking || limited()) return null;
      checking = true;
      try {
        const row = owner();
        if (!timingSafeEqual(await derive(password, row.salt), row.hash)) {
          audit('denied');
          return null;
        }
        const secret = row.secret ? null : new Secret({ size: 20 }).base32;
        const qr = secret ? await QRCode.toDataURL(totp(secret).toString(), { width: 240, margin: 2 }) : null;
        return { id: issue(false, secret), qr };
      } finally {
        checking = false;
      }
    },
    confirm(token, code) {
      const s = get(token);
      if (!s || s.active || !verify(code, s.secret ?? dec(owner().secret, key), !!s.secret)) return null;
      if (s.secret) sessions.clear();
      sessions.delete(digest(token));
      audit(s.secret ? 'enrolled' : 'signed-in');
      return issue(true);
    },
    approve(code) {
      return verify(code, dec(owner().secret, key), false);
    },
    logout(token) {
      sessions.delete(digest(token || ''));
    },
  };
}
