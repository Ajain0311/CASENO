import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import express from 'express';
import pg from 'pg';
import QRCode from 'qrcode';
import { URI } from 'otpauth';
import { storage, provision } from './postgres.mjs';
import { studio } from './studio.mjs';

// Requires a fresh disposable PostgreSQL cluster listening on a private Unix socket.
test(
  'two instances share enrollment, session, replay protection and logout',
  { skip: !process.env.STUDIO_TEST_SOCKET },
  async (t) => {
    const config = {
      host: process.env.STUDIO_TEST_SOCKET,
      port: 56478,
      user: 'postgres',
      database: 'postgres',
    };
    assert.match(config.host, /^\/tmp\//);
    const pool = new pg.Pool(config);
    t.after(() => pool.end());
    await pool.query(
      'CREATE TABLE public.game_catalog(slug text,name text,config_version int,is_enabled bool,is_playable bool)',
    );
    await pool.query(readFileSync(new URL('./provision.sql', import.meta.url), 'utf8'));
    const key = randomBytes(32),
      password = randomBytes(32).toString('hex');
    await provision(pool, key, password);
    await assert.rejects(provision(pool, key, password));
    const origin = 'https://caseno.vercel.app';
    let generator;
    t.mock.method(QRCode, 'toDataURL', async (uri) => {
      generator = URI.parse(uri);
      return 'qr';
    });
    const servers = [0, 1].map(() => {
      const app = express();
      app.use(
        '/api/dispdata',
        studio({
          origin,
          integrated: true,
          editor: { ...config, user: 'caseno_console' },
          transact: storage(pool, key),
        }),
      );
      return app.listen(0, '127.0.0.1');
    });
    t.after(() => servers.forEach((s) => s.close()));
    await Promise.all(servers.map((s) => new Promise((ok) => s.once('listening', ok))));
    let cookie = '',
      n = 0;
    async function post(op, fields = {}) {
      const r = await fetch('http://127.0.0.1:' + servers[n++ % 2].address().port + '/api/dispdata', {
        method: 'POST',
        headers: { origin, cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, ...fields }),
      });
      if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
      return r;
    }
    assert.equal((await post('state')).status, 401);
    assert.equal((await post('login', { password })).status, 200);
    assert.equal((await post('catalog')).status, 401);
    const code = generator.generate();
    assert.equal((await post('confirm', { code })).status, 200);
    assert.equal((await post('state')).status, 200);
    assert.equal((await post('catalog')).status, 200);
    assert.equal((await post('query', { sql: 'select * from caseno_studio.owner' })).status, 400);
    const sql = "insert into console_data.notes(title) values ('demo')";
    assert.equal((await post('query', { sql, code })).status, 403);
    const fresh = generator.generate({ timestamp: Date.now() + 30000 });
    const results = await Promise.all([
      post('query', { sql, code: fresh }),
      post('query', { sql, code: fresh }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
    assert.deepEqual(
      (await (await post('query', { sql: 'select title from console_data.notes' })).json()).rows,
      [['demo']],
    );
    const old = cookie;
    await post('logout');
    cookie = old;
    assert.equal((await post('state')).status, 401);
    assert.equal((await (await post('login', { password })).json()).qr, null);
  },
);
