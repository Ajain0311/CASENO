import 'dotenv/config';
import assert from 'node:assert/strict';
import { getSettingDefinition } from '@caseno/config';
import {
  createAnnouncementSchema,
  createGameCategorySchema,
  listPlayerGamesQuerySchema,
  updateOwnPlayerProfileSchema,
} from '@caseno/validation';

async function verifyPhase7ConfigAndSchemas(): Promise<void> {
  console.log('1. Verifying Phase 7 configuration registry & XSS/injection bounds...');
  const logoDef = getSettingDefinition('general.platform_logo_ref');
  const playerThemeDef = getSettingDefinition('general.player_default_theme');
  const homeSectionsDef = getSettingDefinition('game.home_sections');
  const walletPrefsDef = getSettingDefinition('game.wallet_display_prefs');

  assert.ok(logoDef);
  assert.ok(playerThemeDef);
  assert.ok(homeSectionsDef);
  assert.ok(walletPrefsDef);

  assert.equal(logoDef.schema.safeParse('/assets/logo.svg').success, true);
  assert.equal(logoDef.schema.safeParse('https://cdn.example.com/logo.png').success, true);
  assert.equal(logoDef.schema.safeParse('javascript:alert(1)').success, false);
  assert.equal(logoDef.schema.safeParse('<script>alert(1)</script>').success, false);
  console.log('   OK: Configuration registry enforces safe branding bounds.');

  console.log('2. Verifying strict Player profile, lobby, category, & announcement schemas...');
  assert.equal(
    updateOwnPlayerProfileSchema.safeParse({
      displayName: 'Player One',
      themePreference: 'dark',
      reducedMotion: true,
    }).success,
    true,
  );

  for (const injected of [
    { username: 'hijacked' },
    { role: 'ADMIN' },
    { status: 'ACTIVE' },
    { balance: '999999' },
    { parentUserId: '00000000-0000-4000-8000-000000000001' },
  ]) {
    assert.equal(
      updateOwnPlayerProfileSchema.safeParse(injected).success,
      false,
      `Must reject unauthorized field ${Object.keys(injected)[0]}`,
    );
  }

  assert.equal(
    listPlayerGamesQuerySchema.safeParse({
      category: 'arcade',
      difficulty: 'standard',
      availability: 'coming_soon',
      sortBy: 'newest',
    }).success,
    true,
  );

  assert.equal(
    createGameCategorySchema.safeParse({
      slug: 'invalid slug!',
      name: 'Bad',
    }).success,
    false,
  );

  assert.equal(
    createAnnouncementSchema.safeParse({
      title: 'Scheduled Maintenance',
      body: 'Maintenance notice text.',
      severity: 'MAINTENANCE',
    }).success,
    true,
  );
  console.log('   OK: Phase 7 strict validation schemas passed.');
}

async function verifyPhase7PublicAndFailClosedRoutes(): Promise<void> {
  console.log('3. Verifying GET /api/public-config & fail-closed Phase 7 endpoints without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase7-local-verification-secret-at-least-32-chars';
  }
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';
  process.env.LOG_LEVEL = 'silent';

  const { createApp } = await import('../app.js');
  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Public safe branding/category config succeeds without leaking protected user/wallet data
    const pubRes = await fetch(`${baseUrl}/api/public-config`);
    assert.equal(pubRes.status, 200);
    const pubJson = (await pubRes.json()) as {
      success: boolean;
      data: { platformName: string; categories: unknown[] };
    };
    assert.equal(pubJson.success, true);
    assert.ok(pubJson.data.platformName.length > 0);
    assert.ok(Array.isArray(pubJson.data.categories) && pubJson.data.categories.length > 0);

    for (const [method, path] of [
      ['GET', '/api/player/home'],
      ['GET', '/api/player/games'],
      ['GET', '/api/player/games/demo-slot'],
      ['GET', '/api/player/game-categories'],
      ['GET', '/api/player/favorites'],
      ['POST', '/api/player/favorites/00000000-0000-4000-8000-000000000001'],
      ['DELETE', '/api/player/favorites/00000000-0000-4000-8000-000000000001'],
      ['GET', '/api/player/profile'],
      ['PATCH', '/api/player/profile'],
      ['GET', '/api/player/activity'],
      ['GET', '/api/player/announcements'],
      ['GET', '/api/player/support'],
      ['GET', '/api/super-admin/game-categories'],
      ['GET', '/api/super-admin/announcements'],
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 503, `${method} ${path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }
    console.log('   OK: /api/public-config and fail-closed Phase 7 routes verified.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDbUrl;
    }
  }
}

async function main(): Promise<void> {
  await verifyPhase7ConfigAndSchemas();
  await verifyPhase7PublicAndFailClosedRoutes();
  console.log('\nPhase 7 local config, schema, public overview, and fail-closed route checks passed.');
  console.log('Database-dependent & authenticated browser checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 7 verification failed:', err);
  process.exit(1);
});
