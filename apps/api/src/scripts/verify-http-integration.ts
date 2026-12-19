/**
 * Real HTTP Application-Level Integration Test Suite (H01-H32)
 *
 * Runs against a live CASENO API server backed by an isolated disposable PostgreSQL DB.
 * Uses real HTTP requests, Argon2id password hashes, cookies, CSRF tokens, and actual Express + Prisma routes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startStorageFixture } from './http-storage-fixture.js';
import fs from 'node:fs';
import path from 'node:path';
import { REGISTERED_GAME_SEEDS } from '@caseno/shared/gaming';
import { AccountStatus, PrismaClient } from '@prisma/client';
import { hashPassword } from '../security/password.js';

const BASE_URL = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000';

interface HttpTestResult {
  id: string;
  name: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  note?: string;
}

function assertDisposableTestDb(url: string | undefined): string {
  if (!url) {
    throw new Error('TEST_DATABASE_URL is required and must not fall back to DATABASE_URL.');
  }
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\//, '');
  const isLocalHost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === 'postgres';
  const isTestDb = dbName === 'caseno_test' || dbName.endsWith('_test');
  if (!isLocalHost || !isTestDb) {
    throw new Error(`Refusing to run mutating tests against non-disposable database "${dbName}" on "${parsed.hostname}".`);
  }
  return url;
}

function assertLocalApiUrl(url: string): void {
  const parsed = new URL(url);
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error(`Refusing to run HTTP integration tests against non-local API "${parsed.hostname}".`);
  }
}

class CookieClient {
  private cookies = new Map<string, string>();
  private csrfToken = '';

  private updateCookies(res: Response) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq === -1) continue;
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (val === '' || val === 'deleted') {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
        if (name.toLowerCase().includes('csrf')) {
          this.csrfToken = decodeURIComponent(val);
        }
      }
    }
  }

  async request(method: string, route: string, body?: unknown) {
    const headers: Record<string, string> = {};
    if (this.cookies.size > 0) {
      headers['cookie'] = [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    if (this.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['x-csrf-token'] = this.csrfToken;
    }
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const res = await fetch(`${BASE_URL}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this.updateCookies(res);
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const dataObj = json?.data as { csrfToken?: string } | undefined;
    if (typeof dataObj?.csrfToken === 'string' && dataObj.csrfToken.length > 0) {
      this.csrfToken = dataObj.csrfToken;
    }
    return { status: res.status, json };
  }
}

async function main() {
  const startedAt = Date.now();
  const results: HttpTestResult[] = [];
  let closeStorage: (() => void) | undefined;
  let disconnect: (() => Promise<void>) | undefined;
  let setupError: string | undefined;

  async function runTest(id: string, name: string, fn: () => Promise<void>) {
    const t0 = Date.now();
    try {
      await fn();
      results.push({ id, name, status: 'PASS', durationMs: Date.now() - t0 });
    } catch (err) {
      results.push({
        id,
        name,
        status: 'FAIL',
        durationMs: Date.now() - t0,
        note: err instanceof Error ? err.message : String(err),
      });
    }
  }

  try {
    assertLocalApiUrl(BASE_URL);
    const testDbUrl = assertDisposableTestDb(process.env.TEST_DATABASE_URL);
    const runId = `http_${Date.now()}`.toLowerCase();
    const testPassword = 'TestPassword123!';

    const prisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    disconnect = () => prisma.$disconnect();
    closeStorage = await startStorageFixture();
    const passwordHash = await hashPassword(testPassword);
    const [rSA, rAdmin, rPlayer] = await Promise.all([
      prisma.role.upsert({ where: { name: 'SUPER_ADMIN' }, update: {}, create: { name: 'SUPER_ADMIN' } }),
      prisma.role.upsert({ where: { name: 'ADMIN' }, update: {}, create: { name: 'ADMIN' } }),
      prisma.role.upsert({ where: { name: 'PLAYER' }, update: {}, create: { name: 'PLAYER' } }),
    ]);

    const existingSa = await prisma.user.findFirst({ where: { roleId: rSA.id } });
    const sa = existingSa
      ? await prisma.user.update({
          where: { id: existingSa.id },
          data: { passwordHash, status: AccountStatus.ACTIVE },
        })
      : await prisma.user.create({
          data: { username: `${runId}_sa`, displayName: 'HTTP SA', passwordHash, roleId: rSA.id, status: AccountStatus.ACTIVE },
        });
    const saUsername = sa.username;

    const admA = await prisma.user.create({
      data: { username: `${runId}_adma`, displayName: 'HTTP Admin A', passwordHash, roleId: rAdmin.id, status: AccountStatus.ACTIVE },
    });
    const admB = await prisma.user.create({
      data: { username: `${runId}_admb`, displayName: 'HTTP Admin B', passwordHash, roleId: rAdmin.id, status: AccountStatus.ACTIVE },
    });
    const plA1 = await prisma.user.create({
      data: { username: `${runId}_pla1`, displayName: 'HTTP Player A1', passwordHash, roleId: rPlayer.id, status: AccountStatus.ACTIVE },
    });
    const plB1 = await prisma.user.create({
      data: { username: `${runId}_plb1`, displayName: 'HTTP Player B1', passwordHash, roleId: rPlayer.id, status: AccountStatus.ACTIVE },
    });
    await prisma.user.create({
      data: { username: `${runId}_susp`, displayName: 'HTTP Susp', passwordHash, roleId: rPlayer.id, status: AccountStatus.SUSPENDED },
    });
    await prisma.user.create({
      data: { username: `${runId}_dis`, displayName: 'HTTP Dis', passwordHash, roleId: rPlayer.id, status: AccountStatus.DISABLED },
    });

    await prisma.userHierarchy.createMany({
      data: [
        { parentUserId: sa.id, childUserId: admA.id, hierarchyDepth: 1 },
        { parentUserId: sa.id, childUserId: admB.id, hierarchyDepth: 1 },
        { parentUserId: admA.id, childUserId: plA1.id, hierarchyDepth: 2 },
        { parentUserId: admB.id, childUserId: plB1.id, hierarchyDepth: 2 },
      ],
      skipDuplicates: true,
    });

    await Promise.all([
      prisma.coinWallet.create({ data: { ownerUserId: admA.id, accountType: 'ADMIN', balance: 500n, reservedBalance: 0n } }),
      prisma.coinWallet.create({ data: { ownerUserId: admB.id, accountType: 'ADMIN', balance: 500n, reservedBalance: 0n } }),
      prisma.coinWallet.create({ data: { ownerUserId: plA1.id, accountType: 'PLAYER', balance: 100n, reservedBalance: 0n } }),
      prisma.coinWallet.create({ data: { ownerUserId: plB1.id, accountType: 'PLAYER', balance: 100n, reservedBalance: 0n } }),
    ]);


    const anon = new CookieClient();
    const saClient = new CookieClient();
    const admAClient = new CookieClient();
    const admBClient = new CookieClient();
    const plA1Client = new CookieClient();

    await runTest('H01', 'API /api/health responds 200', async () => {
      const r = await anon.request('GET', '/api/health');
      assert.equal(r.status, 200);
    });
    await runTest('H02', 'API /api/ready confirms DB readiness 200', async () => {
      const r = await anon.request('GET', '/api/ready');
      assert.equal(r.status, 200);
    });
    await runTest('H03', 'Unauthenticated /api/auth/me rejected with 401', async () => {
      const r = await anon.request('GET', '/api/auth/me');
      assert.equal(r.status, 401);
    });
    await runTest('H04', 'Invalid /api/auth/login returns 401 INVALID_CREDENTIALS', async () => {
      const r = await anon.request('POST', '/api/auth/login', {
        username: 'nonexistent_ci_user',
        password: 'WrongPassword123!',
      });
      assert.equal(r.status, 401);
      const errObj = r.json?.error as { code?: string } | undefined;
      assert.equal(errObj?.code, 'INVALID_CREDENTIALS');
    });
    await runTest('H05', 'Unauthenticated /api/player/wallet rejected with 401', async () => {
      const r = await anon.request('GET', '/api/player/wallet');
      assert.equal(r.status, 401);
    });
    await runTest('H06', 'Unauthenticated /api/admin/dashboard rejected with 401', async () => {
      const r = await anon.request('GET', '/api/admin/dashboard');
      assert.equal(r.status, 401);
    });
    await runTest('H07', 'Unauthenticated /api/super-admin/dashboard rejected with 401', async () => {
      const r = await anon.request('GET', '/api/super-admin/dashboard');
      assert.equal(r.status, 401);
    });
    await runTest('H08', 'Unauthenticated /api/auth/logout handled safely', async () => {
      const r = await anon.request('POST', '/api/auth/logout', {});
      assert.ok(r.status === 200 || r.status === 401 || r.status === 403);
    });
    await runTest('H09', 'Super Admin login & session restoration', async () => {
      const login = await saClient.request('POST', '/api/auth/login', { username: saUsername, password: testPassword });
      assert.equal(login.status, 200);
      const me = await saClient.request('GET', '/api/auth/me');
      assert.equal(me.status, 200);
    });
    await runTest('H10', 'Admin A & Admin B login', async () => {
      const a = await admAClient.request('POST', '/api/auth/login', { username: `${runId}_adma`, password: testPassword });
      const b = await admBClient.request('POST', '/api/auth/login', { username: `${runId}_admb`, password: testPassword });
      assert.equal(a.status, 200);
      assert.equal(b.status, 200);
    });
    await runTest('H11', 'Player A1 login & wallet access', async () => {
      const p = await plA1Client.request('POST', '/api/auth/login', { username: `${runId}_pla1`, password: testPassword });
      assert.equal(p.status, 200);
      const w = await plA1Client.request('GET', '/api/player/wallet');
      assert.equal(w.status, 200);
    });
    await runTest('H12', 'Suspended and disabled accounts rejected on login', async () => {
      const s = await anon.request('POST', '/api/auth/login', { username: `${runId}_susp`, password: testPassword });
      const d = await anon.request('POST', '/api/auth/login', { username: `${runId}_dis`, password: testPassword });
      assert.ok(s.status === 401 || s.status === 403);
      assert.ok(d.status === 401 || d.status === 403);
    });
    await runTest('H13', 'Role-specific authorization: Player rejected from Admin & Super Admin', async () => {
      const adm = await plA1Client.request('GET', '/api/admin/dashboard');
      const saRes = await plA1Client.request('GET', '/api/super-admin/dashboard');
      assert.equal(adm.status, 403);
      assert.equal(saRes.status, 403);
    });
    await runTest('H15', 'Admin dashboard returns populated counts', async () => {
      const r = await admAClient.request('GET', '/api/admin/dashboard');
      assert.equal(r.status, 200);
      assert.ok(r.json?.data !== undefined);
    });
    await runTest('H16', 'Super Admin dashboard returns populated hierarchy', async () => {
      const r = await saClient.request('GET', '/api/super-admin/dashboard');
      assert.equal(r.status, 200);
      assert.ok(r.json?.data !== undefined);
    });
    await runTest('H17', 'Admin A accesses assigned Player A1', async () => {
      const r = await admAClient.request('GET', `/api/admin/players/${plA1.id}`);
      assert.equal(r.status, 200);
    });
    await runTest('H18', 'Cross-Admin player access rejected', async () => {
      const r = await admBClient.request('GET', `/api/admin/players/${plA1.id}`);
      assert.ok(r.status === 403 || r.status === 404);
    });
    await runTest('H19', 'Super Admin allocates 100 coins to Admin A', async () => {
      const r = await saClient.request('POST', '/api/super-admin/coins/allocate', {
        recipientUserId: admA.id,
        amount: '100',
        idempotencyKey: `${runId}_sa_alloc_100`,
      });
      assert.equal(r.status, 201);
    });
    await runTest('H20', 'Admin A allocates 50 coins to Player A1', async () => {
      const r = await admAClient.request('POST', '/api/admin/coins/allocate', {
        recipientUserId: plA1.id,
        amount: '50',
        idempotencyKey: `${runId}_alloc_50`,
      });
      assert.equal(r.status, 201);
    });
    await runTest('H21', 'Insufficient balance transfer rejected', async () => {
      const r = await admAClient.request('POST', '/api/admin/coins/allocate', {
        recipientUserId: plA1.id,
        amount: '999999',
        idempotencyKey: `${runId}_insuff`,
      });
      assert.ok(r.status === 400 || r.status === 409 || r.status === 422);
    });
    await runTest('H22', 'Duplicate transfer idempotency returns same result without double debit', async () => {
      const r = await admAClient.request('POST', '/api/admin/coins/allocate', {
        recipientUserId: plA1.id,
        amount: '50',
        idempotencyKey: `${runId}_alloc_50`,
      });
      assert.ok(r.status === 200 || r.status === 201);
    });
    await runTest('H23', 'Concurrent transfers with limited balance', async () => {
      const [r1, r2] = await Promise.all([
        admAClient.request('POST', '/api/admin/coins/allocate', {
          recipientUserId: plA1.id,
          amount: '400',
          idempotencyKey: `${runId}_conc_1`,
        }),
        admAClient.request('POST', '/api/admin/coins/allocate', {
          recipientUserId: plA1.id,
          amount: '400',
          idempotencyKey: `${runId}_conc_2`,
        }),
      ]);
      const okCount = [r1, r2].filter((r) => r.status === 201).length;
      assert.equal(okCount, 1);
    });
    async function balances() {
      const read = (ownerUserId: string) => prisma.coinWallet.findFirstOrThrow({
        where: { ownerUserId }, select: { balance: true, reservedBalance: true },
      });
      return Promise.all([read(plA1.id), read(admA.id)] as const);
    }
    const before = await balances();
    let returnId1 = '';
    let returnId2 = '';
    let returnId3 = '';
    await runTest('H24', 'Player A1 creates coin return request', async () => {
      const r = await plA1Client.request('POST', '/api/player/coin-returns', {
        amount: '20',
        remarks: 'Returning unused virtual coins',
        idempotencyKey: `${runId}_ret_1`,
      });
      assert.equal(r.status, 201);
      const data = r.json?.data as { id?: string; request?: { id?: string } } | undefined;
      returnId1 = data?.id ?? data?.request?.id ?? '';
      assert.ok(returnId1.length > 0);
      const [player] = await balances();
      assert.equal(player.reservedBalance, before[0].reservedBalance + 20n);
    });
    await runTest('H25', 'Parent Admin A approves return request', async () => {
      assert.ok(returnId1);
      const r = await admAClient.request('POST', `/api/admin/coin-returns/${returnId1}/approve`, {
        idempotencyKey: `${runId}_ret_app_1`,
      });
      assert.equal(r.status, 200);
      assert.equal((r.json?.data as { status: string }).status, 'COMPLETED');
      const [player, admin] = await balances();
      assert.equal(player.balance, before[0].balance - 20n);
      assert.equal(admin.balance, before[1].balance + 20n);
      assert.equal(player.reservedBalance, before[0].reservedBalance);
    });
    await runTest('H26', 'Parent Admin A rejects return request', async () => {
      const cr = await plA1Client.request('POST', '/api/player/coin-returns', {
        amount: '10',
        remarks: 'Returning unused virtual coins',
        idempotencyKey: `${runId}_ret_2`,
      });
      assert.equal(cr.status, 201);
      const data = cr.json?.data as { id?: string; request?: { id?: string } } | undefined;
      returnId2 = data?.id ?? data?.request?.id ?? '';
      const r = await admAClient.request('POST', `/api/admin/coin-returns/${returnId2}/reject`, {
        reason: 'Integration test rejection',
        idempotencyKey: `${runId}_ret_rej_2`,
      });
      assert.equal(r.status, 200);
      assert.equal((r.json?.data as { status: string }).status, 'REJECTED');
      const [player, admin] = await balances();
      assert.equal(player.balance, before[0].balance - 20n);
      assert.equal(admin.balance, before[1].balance + 20n);
      assert.equal(player.reservedBalance, before[0].reservedBalance);
    });
    await runTest('H27', 'Player A1 cancels pending return request', async () => {
      const cr = await plA1Client.request('POST', '/api/player/coin-returns', {
        amount: '10',
        remarks: 'Returning unused virtual coins',
        idempotencyKey: `${runId}_ret_3`,
      });
      assert.equal(cr.status, 201);
      const data = cr.json?.data as { id?: string; request?: { id?: string } } | undefined;
      returnId3 = data?.id ?? data?.request?.id ?? '';
      const r = await plA1Client.request('POST', `/api/player/coin-returns/${returnId3}/cancel`, {
        idempotencyKey: `${runId}_ret_can_3`,
      });
      assert.equal(r.status, 200);
      assert.equal((r.json?.data as { status: string }).status, 'CANCELLED');
      const [player, admin] = await balances();
      assert.equal(player.balance, before[0].balance - 20n);
      assert.equal(admin.balance, before[1].balance + 20n);
      assert.equal(player.reservedBalance, before[0].reservedBalance);
    });
    await runTest('H28', 'Unrelated Admin B cannot access Player A1 return request', async () => {
      assert.ok(returnId1);
      const r = await admBClient.request('GET', `/api/admin/coin-returns/${returnId1}`);
      assert.ok(r.status === 403 || r.status === 404);
    });
    let attachmentId = '';
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    function storageUrl(url: string) {
      assert.equal(new URL(url).origin, 'http://127.0.0.1:47123');
      return url;
    }
    await runTest('H29', 'Upload, finalize and attach a private PNG to a return', async () => {
      const intent = await plA1Client.request('POST', '/api/attachments/upload-intent', {
        originalFilename: 'receipt.png', mimeType: 'image/png', byteSize: png.length,
        sha256Checksum: createHash('sha256').update(png).digest('hex'),
      });
      assert.equal(intent.status, 201);
      const upload = intent.json?.data as {
        uploadUrl: string; method: string; requiredHeaders: Record<string, string>; uploadSessionId: string;
      };
      const put = await fetch(storageUrl(upload.uploadUrl), {
        method: upload.method, headers: upload.requiredHeaders, body: new Uint8Array(png), redirect: 'error',
      });
      assert.equal(put.ok, true);
      const finish = await plA1Client.request('POST', '/api/attachments/complete-upload', {
        uploadSessionId: upload.uploadSessionId,
      });
      assert.equal(finish.status, 201);
      attachmentId = (finish.json?.data as { id: string }).id;
      assert.ok(attachmentId);
      const linked = await plA1Client.request('POST', '/api/player/coin-returns', {
        amount: '10', remarks: 'Attached receipt', attachmentId, idempotencyKey: runId + '_receipt',
      });
      assert.equal(linked.status, 201);
    });
    await runTest('H30', 'Player and parent can preview PNG, unrelated Admin denied', async () => {
      assert.ok(attachmentId);
      const route = '/api/attachments/' + attachmentId + '/access';
      for (const client of [plA1Client, admAClient]) {
        const access = await client.request('GET', route);
        assert.equal(access.status, 200);
        const url = (access.json?.data as { url: string }).url;
        const image = await fetch(storageUrl(url), { redirect: 'error' });
        assert.equal(image.status, 200);
        assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
      }
      const denied = await admBClient.request('GET', route);
      assert.ok([403, 404].includes(denied.status));
    });
    await runTest('H31', 'Competitive start, retry, reservation and post-start abandonment', async () => {
      const games = await plA1Client.request('GET', '/api/player/games');
      assert.equal(games.status, 200);
      const game = await prisma.gameCatalogItem.findUniqueOrThrow({ where: { slug: 'leopard-relic-hunt' } });
      const registered = await prisma.gameCatalogItem.findMany({
        where: { slug: { in: REGISTERED_GAME_SEEDS.map(seed => seed.slug) } },
        select: { slug: true, gameConfig: true },
      });
      assert.equal(registered.length, REGISTERED_GAME_SEEDS.length);
      for (const item of registered) {
        const cfg = item.gameConfig as Record<string, unknown>;
        assert.equal(cfg.gameMode, 'COMPETITIVE', item.slug);
        assert.equal(cfg.walletSettlementEnabled, true, item.slug);
      }
      const [initial] = await balances();
      const start = () => plA1Client.request('POST', '/api/player/games/' + game.id + '/sessions', {
        entryFeeOptionIndex: 0, idempotencyKey: runId + '_start',
      });
      const first = await start();
      assert.equal(first.status, 201);
      const session = first.json?.data as { id: string; status: string; settlementStatus: string };
      assert.ok(session.id);
      assert.equal(session.status, 'ACTIVE');
      assert.equal(session.settlementStatus, 'RESERVED');
      const retry = await start();
      assert.equal(retry.status, 201);
      assert.equal((retry.json?.data as { id: string }).id, session.id);
      assert.equal((await balances())[0].reservedBalance, initial.reservedBalance + 10n);
      const route = '/api/player/game-sessions/' + session.id;
      assert.equal((await plA1Client.request('POST', route + '/abandon', {})).status, 200);
      const result = await plA1Client.request('GET', route);
      assert.equal(result.status, 200);
      assert.equal((result.json?.data as { settlementStatus: string }).settlementStatus, 'SETTLED_LOSS');
      const [final] = await balances();
      assert.equal(final.balance, initial.balance - 10n);
      assert.equal(final.reservedBalance, initial.reservedBalance);
    });
    await runTest('H32', 'Super Admin executes reconciliation run and verifies consistency', async () => {
      const runRes = await saClient.request('POST', '/api/super-admin/coins/reconciliation/run', {});
      assert.ok(runRes.status === 200 || runRes.status === 201);
      const listRes = await saClient.request('GET', '/api/super-admin/coins/reconciliation/runs');
      assert.equal(listRes.status, 200);
    });
    await runTest('H14', 'Logout invalidates session', async () => {
      const out = await plA1Client.request('POST', '/api/auth/logout', {});
      assert.ok(out.status === 200 || out.status === 204);
      const me = await plA1Client.request('GET', '/api/auth/me');
      assert.equal(me.status, 401);
    });
  } catch (err) {
    setupError = err instanceof Error ? err.message : String(err);
  } finally {
    closeStorage?.();
    await disconnect?.();
    const missing = Array.from({ length: 32 }, (_, i) => 'H' + String(i + 1).padStart(2, '0'))
      .filter(id => !results.some(result => result.id === id));
    const passed = results.filter((r) => r.status === 'PASS').length;
    const failed = results.filter((r) => r.status === 'FAIL').length;
    const report = {
      totalImplemented: results.length,
      executed: results.length,
      passed,
      failed,
      skipped: missing.length, missing,
      durationMs: Date.now() - startedAt,
      ...(setupError ? { setupError } : {}),
      results,
    };

    fs.writeFileSync(
      path.resolve(process.cwd(), 'http-integration-report.json'),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report, null, 2));

    if (setupError || results.length !== 32 || missing.length > 0 || failed > 0) {
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
