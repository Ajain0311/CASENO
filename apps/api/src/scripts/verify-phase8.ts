import 'dotenv/config';
import assert from 'node:assert/strict';
import { getSettingDefinition } from '@caseno/config';
import {
  ALLOWED_GAME_SESSION_TRANSITIONS,
  GAME_ENGINE_REGISTRY,
  isRegisteredGameEngine,
  isTerminalGameSessionStatus,
  RETIRED_GAME_ENGINE_SLUGS,
  sanitizeOceanHunterConfig,
  validateAndScoreOceanHunter,
} from '@caseno/shared/gaming';
import {
  completeGameSessionSchema,
  perGameConfigSchemas,
  startGameSessionSchema,
  updateGameConfigurationSchema,
} from '@caseno/validation';

async function verifyPhase8EnginesAndValidation(): Promise<void> {
  console.log('1. Verifying Phase 8 config registry & per-game strict Zod schemas...');
  for (const key of [
    'game.engine_enabled',
    'game.max_active_sessions_per_player',
    'game.history_enabled',
    'game.achievements_enabled',
    'game.require_verified_scores_for_achievements',
    'game.default_sound_enabled',
    'game.default_animations_enabled',
  ]) {
    assert.ok(getSettingDefinition(key), `Missing registered setting key ${key}`);
  }
  const verifySetting = getSettingDefinition('game.require_verified_scores_for_achievements');
  assert.equal(verifySetting?.editable, false, 'Security invariant must not be editable');

  assert.equal(Object.keys(GAME_ENGINE_REGISTRY).length, 1);
  assert.equal(isRegisteredGameEngine('ocean-hunter'), true);
  assert.equal(RETIRED_GAME_ENGINE_SLUGS.length, 6);
  for (const retiredSlug of RETIRED_GAME_ENGINE_SLUGS) {
    assert.equal(isRegisteredGameEngine(retiredSlug), false, `${retiredSlug} must be retired`);
  }

  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({ maliciousScript: 'eval(1)' }).success,
    false,
    'Unknown keys must be rejected by strict schema',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({
      cannonPower: 2,
      bossEnabled: true,
      graphicsQuality: 'high',
    }).success,
    true,
  );

  assert.equal(
    startGameSessionSchema.safeParse({
      difficulty: 'medium',
      idempotencyKey: 'session-verify-1234',
    }).success,
    true,
  );
  assert.equal(
    completeGameSessionSchema.safeParse({
      configVersion: 1,
      engineVersion: '1.0.0',
      payload: { reportedScore: 100 },
    }).success,
    true,
  );
  assert.equal(
    updateGameConfigurationSchema.safeParse({
      isPlayable: true,
      supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
      maxSessionDurationMinutes: 30,
      gameConfig: { cannonPower: 2, bossHp: 50 },
      changeReason: 'Adjusting Ocean Hunter difficulty parameters',
    }).success,
    true,
  );

  console.log('2. Verifying session lifecycle transition matrix...');
  assert.equal(isTerminalGameSessionStatus('COMPLETED'), true);
  assert.equal(isTerminalGameSessionStatus('ABANDONED'), true);
  assert.equal(isTerminalGameSessionStatus('ACTIVE'), false);
  assert.ok(ALLOWED_GAME_SESSION_TRANSITIONS.ACTIVE.includes('COMPLETED'));
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.COMPLETED.length, 0);

  console.log('3. Verifying Ocean Hunter server-side scoring & cheat rejection...');
  const ohCfg = sanitizeOceanHunterConfig({}, 'medium');
  assert.equal(ohCfg.walletSettlementEnabled, false);

  const validRes = validateAndScoreOceanHunter(
    'verify-ocean-seed-01',
    ohCfg,
    {
      reportedScore: 315,
      shotsFired: 18,
      shotsHit: 10,
      fishCapturedBySpecies: {
        clownfish: 5,
        lionfish: 2,
      },
      bossesDefeated: 0,
      maxCombo: 2,
      levelReached: 2,
      durationSeconds: 35,
      clientOutcome: 'COMPLETED',
    },
    35,
  );
  assert.equal(validRes.valid, true);
  assert.equal(validRes.validationStatus, 'VERIFIED');
  assert.equal(validRes.validatedScore, 315);

  const impossibleShots = validateAndScoreOceanHunter(
    'verify-ocean-seed-01',
    ohCfg,
    {
      reportedScore: 50000,
      shotsFired: 9999,
      shotsHit: 500,
      fishCapturedBySpecies: { clownfish: 50 },
      bossesDefeated: 0,
      maxCombo: 2,
      levelReached: 1,
      durationSeconds: 10,
      clientOutcome: 'WIN',
    },
    10,
  );
  assert.equal(impossibleShots.valid, false);
  assert.equal(impossibleShots.validationStatus, 'REJECTED');

  const inflatedScore = validateAndScoreOceanHunter(
    'verify-ocean-seed-01',
    ohCfg,
    {
      reportedScore: 999999,
      shotsFired: 15,
      shotsHit: 10,
      fishCapturedBySpecies: { clownfish: 2 },
      bossesDefeated: 0,
      maxCombo: 2,
      levelReached: 1,
      durationSeconds: 20,
      clientOutcome: 'WIN',
    },
    20,
  );
  assert.equal(inflatedScore.valid, false);
  assert.equal(inflatedScore.validationStatus, 'FLAGGED');
  assert.ok(inflatedScore.validatedScore <= 100);

  console.log('   OK: Ocean Hunter rules, bounds, & cheat resistance verified.');
}

async function verifyFailClosedGamingEndpoints(): Promise<void> {
  console.log('4. Verifying fail-closed Phase 8 gaming API routes without DB...');
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    process.env.AUTH_SECRET = 'phase8-local-verification-secret-at-least-32-chars';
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

    const checks: Array<{ method: 'GET' | 'POST' | 'PATCH'; path: string }> = [
      { method: 'POST', path: '/api/player/games/ocean-hunter/sessions' },
      { method: 'GET', path: '/api/player/game-sessions/00000000-0000-4000-8000-000000000001' },
      { method: 'POST', path: '/api/player/game-sessions/00000000-0000-4000-8000-000000000001/complete' },
      { method: 'POST', path: '/api/player/game-sessions/00000000-0000-4000-8000-000000000001/abandon' },
      { method: 'GET', path: '/api/player/game-history' },
      { method: 'GET', path: '/api/player/game-stats' },
      { method: 'GET', path: '/api/player/achievements' },
      { method: 'GET', path: '/api/admin/game-activity' },
      { method: 'GET', path: '/api/admin/players/00000000-0000-4000-8000-000000000001/game-history' },
      { method: 'GET', path: '/api/super-admin/games/00000000-0000-4000-8000-000000000001/statistics' },
      { method: 'GET', path: '/api/super-admin/games/00000000-0000-4000-8000-000000000001/configuration' },
      { method: 'PATCH', path: '/api/super-admin/games/00000000-0000-4000-8000-000000000001/configuration' },
    ];

    for (const c of checks) {
      const res = await fetch(`${baseUrl}${c.path}`, {
        method: c.method,
        headers: { 'Content-Type': 'application/json' },
        ...(c.method !== 'GET' ? { body: '{}' } : {}),
      });
      assert.equal(res.status, 503, `${c.method} ${c.path} must fail closed with 503 without DB`);
      const json = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(json.success, false);
      assert.equal(json.error.code, 'DATABASE_UNCONFIGURED');
    }

    console.log('   OK: All Phase 8 protected routes fail closed when DB is unconfigured.');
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
  await verifyPhase8EnginesAndValidation();
  await verifyFailClosedGamingEndpoints();
  console.log('\nOcean Hunter engine rules, replay validation, lifecycle, & fail-closed API checks passed.');
}

main().catch((err) => {
  console.error('Phase 8 verification failed:', err);
  process.exitCode = 1;
});
