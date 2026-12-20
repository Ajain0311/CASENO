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

export const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
export const digest = (value) => createHash('sha256').update(value).digest('hex');
const rand = () => randomBytes(32).toString('base64url');
const totp = (secret) =>
  new TOTP({ issuer: 'CASENO Console', label: 'Owner', secret: Secret.fromBase32(secret) });
export const enc = (value, key) => {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, cipher.update(value, 'utf8'), cipher.final(), cipher.getAuthTag()]);
};
export const dec = (value, key) => {
  const cipher = createDecipheriv('aes-256-gcm', key, value.slice(0, 12));
  cipher.setAuthTag(value.slice(-16));
  return Buffer.concat([cipher.update(value.slice(12, -16)), cipher.final()]).toString();
};
export function identity(store, key, sessions = new Map()) {
  if (key.length !== 32) throw Error('Invalid console encryption key');
  const { owner, audit, limited, advance } = store;
  if (!owner()) throw Error('Run offline setup first');
  if (owner().secret) dec(owner().secret, key);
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
  function verify(code, secret, enroll) {
    if (limited()) return false;
    const timestamp = Date.now();
    const delta = totp(secret).validate({ token: code, timestamp, window: 1 });
    if (delta === null) {
      audit('denied');
      return false;
    }
    const counter = Math.floor(timestamp / 30000) + delta;
    const changed = advance(counter, enroll ? enc(secret, key) : null);
    if (!changed) audit('denied');
    return changed;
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
        if (sessions.size >= 32) sessions.delete(sessions.keys().next().value);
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
