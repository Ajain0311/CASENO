import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { derive, enc, dec, identity } from './identity.mjs';

export function studioKey(hex) {
  if (!/^[a-f0-9]{64}$/i.test(hex || '')) throw Error('Invalid SQL_STUDIO_KEY');
  return Buffer.from(hex, 'hex');
}

// Only the offline owner setup can create the single encrypted record.
export async function provision(pool, key, password) {
  if (password.length < 16 || password.length > 256)
    throw Error('Choose a new password of 16–256 characters.');
  const salt = randomBytes(24);
  const hash = await derive(password, salt);
  const state = {
    salt: salt.toString('hex'),
    hash: hash.toString('hex'),
    counter: -1,
    sessions: [],
    events: [],
  };
  const c = await pool.connect();
  try {
    await c.query(`BEGIN;
 CREATE SCHEMA caseno_studio;
 REVOKE ALL ON SCHEMA caseno_studio FROM PUBLIC;
 CREATE TABLE caseno_studio.owner(id integer PRIMARY KEY CHECK(id=1), payload bytea NOT NULL);
 REVOKE ALL ON caseno_studio.owner FROM PUBLIC;`);
    await c.query('INSERT INTO caseno_studio.owner VALUES (1,$1)', [enc(JSON.stringify(state), key)]);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

// Serialize the single owner's authentication decisions across serverless instances.
// Release the row lock before running editor SQL on its separate connection.
export function storage(pool, key) {
  return async (fn) => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query("SET LOCAL lock_timeout='3s'");
      const {
        rows: [row],
      } = await c.query('SELECT payload FROM caseno_studio.owner WHERE id=1 FOR UPDATE');
      const state = JSON.parse(dec(row.payload, key));
      const sessions = new Map(state.sessions);
      const events = state.events;
      const id = identity(
        {
          owner: () => ({
            salt: Buffer.from(state.salt, 'hex'),
            hash: Buffer.from(state.hash, 'hex'),
            secret: state.secret && Buffer.from(state.secret, 'hex'),
          }),
          audit: (action, detail = '') => events.unshift({ at: Date.now(), action, detail }),
          limited: () =>
            events.filter((e) => e.action === 'denied' && e.at > Date.now() - 300000).length >= 8,
          advance(counter, secret) {
            if (secret ? !!state.secret : counter <= state.counter) return false;
            if (secret) state.secret = secret.toString('hex');
            state.counter = counter;
            return true;
          },
        },
        key,
        sessions,
      );
      const result = await fn(id, () => events.slice(0, 12).map(({ at, action }) => ({ at, action })));
      state.sessions = [...sessions];
      state.events = events.slice(0, 500);
      await c.query('UPDATE caseno_studio.owner SET payload=$1 WHERE id=1', [
        enc(JSON.stringify(state), key),
      ]);
      await c.query('COMMIT');
      return result;
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  };
}
