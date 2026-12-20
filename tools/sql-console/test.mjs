import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import QRCode from 'qrcode';
import { URI } from 'otpauth';
import { configDB, setup, auth } from './auth.mjs';
import { appFor } from './server.mjs';
import { inspect } from './db.mjs';
test('single-statement editor scope', async () => {
  for (const q of [
    'select * from public.coin_wallets',
    'delete from console_data.notes',
    'update public.game_catalog set name=1 where true',
    'select 1;select 2',
    'drop table console_data.notes',
    'select pg_sleep(10)',
    'with a as (delete from console_data.notes) select 1',
    'select * into temp t from console_data.notes',
  ])
    await assert.rejects(inspect(q));
  assert.equal(await inspect('select count(*) from console_data.notes'), 'SELECT');
  assert.equal(await inspect("insert into console_data.notes(title) values('x')"), 'INSERT');
});
test('first sign-in, mandatory MFA, replay, origin, logout, encrypted persistence and throttling', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-'));
  const db = configDB(dir),
    password = randomBytes(30).toString('hex'),
    key = randomBytes(32);
  await setup(db, password);
  const origin = 'https://console.example';
  let generator;
  t.mock.method(QRCode, 'toDataURL', async (uri) => {
    generator = URI.parse(uri);
    return 'test-qr';
  });
  const server = appFor({ origin, db, key }).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  t.after(() => {
    server.close();
    db.close();
    rmSync(dir, { recursive: true });
  });
  let cookie = '';
  const call = async (body, from = origin) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api', {
      method: 'POST',
      headers: { origin: from, 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return response;
  };
  assert.equal((await call({ op: 'login', password }, 'https://other.example')).status, 403);
  assert.equal((await call({ op: 'login', password: 'wrong' })).status, 403);
  assert.equal((await (await call({ op: 'login', password })).json()).qr, 'test-qr');
  assert.equal((await call({ op: 'state' })).status, 401);
  assert.equal(db.prepare('select secret from owner').get().secret, null);
  const code = generator.generate();
  assert.equal((await call({ op: 'confirm', code })).status, 200);
  assert.equal((await call({ op: 'state' })).status, 200);
  assert.throws(() => auth(db, randomBytes(32)));
  assert.equal(
    (await call({ op: 'query', sql: 'delete from console_data.notes where true', code })).status,
    403,
  );
  await call({ op: 'logout' });
  assert.equal((await call({ op: 'state' })).status, 401);
  assert.equal((await (await call({ op: 'login', password })).json()).qr, null);
  assert.equal((await call({ op: 'confirm', code })).status, 403);
  assert.equal(
    (await call({ op: 'confirm', code: generator.generate({ timestamp: Date.now() + 30000 }) })).status,
    200,
  );
  for (let i = 0; i < 8; i++)
    await call({ op: 'query', sql: 'delete from console_data.notes where true', code });
  assert.equal((await call({ op: 'login', password })).status, 429);
});
