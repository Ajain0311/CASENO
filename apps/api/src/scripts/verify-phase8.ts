import 'dotenv/config';
import assert from 'node:assert/strict';
import { getSettingDefinition } from '@caseno/config';
import {
  ALLOWED_GAME_SESSION_TRANSITIONS,
  create2048SessionRunner,
  createMemoryMatchDeck,
  createSolitaireInitialState,
  GAME_ENGINE_REGISTRY,
  isRegisteredGameEngine,
  isTerminalGameSessionStatus,
  sanitizeBrickBreakerConfig,
  sanitizeMemoryMatchConfig,
  sanitizePuzzle2048Config,
  sanitizeSnakeConfig,
  sanitizeSolitaireConfig,
  sanitizeTicTacToeConfig,
  validateAndScoreBrickBreaker,
  validateAndScoreMemoryMatch,
  validateAndScorePuzzle2048,
  validateAndScoreSnake,
  validateAndScoreSolitaire,
  validateAndScoreTicTacToe,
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

  assert.equal(Object.keys(GAME_ENGINE_REGISTRY).length, 6);
  for (const slug of [
    'solitaire',
    'puzzle-2048',
    'snake',
    'memory-match',
    'tic-tac-toe',
    'brick-breaker',
  ]) {
    assert.equal(isRegisteredGameEngine(slug), true);
    assert.equal(
      perGameConfigSchemas[slug]!.safeParse({ maliciousScript: 'eval(1)' }).success,
      false,
      `${slug} schema must reject unknown/unsafe keys`,
    );
  }
  assert.equal(isRegisteredGameEngine('unregistered-title'), false);
  assert.equal(
    startGameSessionSchema.safeParse({
      difficulty: 'hard',
      idempotencyKey: 'session-key-123456',
    }).success,
    true,
  );
  assert.equal(
    completeGameSessionSchema.safeParse({
      configVersion: 1,
      engineVersion: '1.0.0',
      payload: { moves: [] },
    }).success,
    true,
  );
  assert.equal(
    updateGameConfigurationSchema.safeParse({ isPlayable: true, evil: true }).success,
    false,
  );
  console.log('   OK: Phase 8 configuration registry & strict engine schemas passed.');

  console.log('2. Verifying session state machine transitions & terminal invariants...');
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.CREATED.includes('ACTIVE'), true);
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.ACTIVE.includes('PAUSED'), true);
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.PAUSED.includes('ACTIVE'), true);
  assert.equal(isTerminalGameSessionStatus('COMPLETED'), true);
  assert.equal(isTerminalGameSessionStatus('ABANDONED'), true);
  assert.equal(isTerminalGameSessionStatus('EXPIRED'), true);
  assert.equal(isTerminalGameSessionStatus('INVALIDATED'), true);
  console.log('   OK: Session state transitions verified cleanly.');

  console.log('3. Verifying game rules, deterministic replay, & impossible-score rejection...');
  // 3a. Solitaire
  const solSeed = 'verify-solitaire-seed-01';
  const solCfg = sanitizeSolitaireConfig({}, 'easy');
  const solInit = createSolitaireInitialState(solSeed);
  assert.equal(solInit.stock.length, 24);
  assert.equal(solInit.tableau.length, 7);
  const solValidDraw = validateAndScoreSolitaire(
    solSeed,
    solCfg,
    { moves: [{ type: 'DRAW_STOCK' }], reportedScore: 0, elapsedSeconds: 5, finished: false },
    5,
  );
  assert.equal(solValidDraw.valid, true);
  assert.equal(solValidDraw.validationStatus, 'VERIFIED');
  const solBadMove = validateAndScoreSolitaire(
    solSeed,
    solCfg,
    {
      moves: [{ type: 'FOUNDATION_TO_TABLEAU', suit: 'spades', toColumn: 0 }],
      reportedScore: 9999,
      elapsedSeconds: 5,
      finished: true,
    },
    5,
  );
  assert.equal(solBadMove.valid, false);
  assert.equal(solBadMove.validationStatus, 'REJECTED');

  // 3b. 2048
  const pSeed = 'verify-2048-seed-01';
  const pCfg = sanitizePuzzle2048Config({}, 'medium');
  const pRunner = create2048SessionRunner(pSeed, pCfg);
  const candidateDirs: Array<'LEFT' | 'UP' | 'RIGHT' | 'DOWN'> = ['LEFT', 'UP', 'RIGHT', 'DOWN'];
  const validMoves: Array<'LEFT' | 'UP' | 'RIGHT' | 'DOWN'> = [];
  for (const d of candidateDirs) {
    if (pRunner.step(d).changed) {
      validMoves.push(d);
    }
  }
  assert.ok(validMoves.length >= 1);
  const pOutcome = validateAndScorePuzzle2048(
    pSeed,
    pCfg,
    { moves: validMoves, reportedScore: 0, elapsedSeconds: 8 },
    8,
  );
  assert.equal(pOutcome.valid, true);
  assert.equal(pOutcome.validationStatus, 'VERIFIED');

  // 3c. Memory Match
  const mmSeed = 'verify-memory-seed-01';
  const mmCfg = sanitizeMemoryMatchConfig({}, 'easy');
  const deck = createMemoryMatchDeck(mmSeed, mmCfg.pairCount);
  const byKey = new Map<string, number[]>();
  deck.forEach((c) => {
    const arr = byKey.get(c.pairKey) ?? [];
    arr.push(c.index);
    byKey.set(c.pairKey, arr);
  });
  const perfectTurns = [...byKey.values()].map((pair) => [pair[0]!, pair[1]!] as [number, number]);
  const mmWin = validateAndScoreMemoryMatch(
    mmSeed,
    mmCfg,
    { turns: perfectTurns, reportedScore: 400, elapsedSeconds: 15 },
    15,
  );
  assert.equal(mmWin.valid, true);
  assert.equal(mmWin.outcome, 'WIN');
  assert.equal(mmWin.validationStatus, 'VERIFIED');
  assert.ok(mmWin.validatedScore > 400);

  // 3d. Tic-Tac-Toe
  const tttCfg = sanitizeTicTacToeConfig({}, 'hard');
  const tttRes = validateAndScoreTicTacToe(
    'verify-ttt-seed-01',
    tttCfg,
    { playerMoves: [4], reportedScore: 20, elapsedSeconds: 4 },
    4,
  );
  assert.equal(tttRes.valid, true);
  assert.equal(tttRes.validationStatus, 'VERIFIED');
  const tttCheat = validateAndScoreTicTacToe(
    'verify-ttt-seed-01',
    tttCfg,
    { playerMoves: [4, 4], reportedScore: 9000, elapsedSeconds: 4 },
    4,
  );
  assert.equal(tttCheat.valid, false);
  assert.equal(tttCheat.validationStatus, 'REJECTED');

  // 3e. Snake & Brick Breaker bounded sanity vs impossible score rejection
  const snakeCfg = sanitizeSnakeConfig({}, 'medium');
  const snakeOk = validateAndScoreSnake(
    snakeCfg,
    { foodsEaten: 4, maxLength: 7, ticksSurvived: 45, reportedScore: 49, elapsedSeconds: 12, endReason: 'WALL' },
    12,
  );
  assert.equal(snakeOk.valid, true);
  assert.equal(snakeOk.validationStatus, 'CLIENT_REPORTED');
  const snakeImpossible = validateAndScoreSnake(
    snakeCfg,
    { foodsEaten: 2, maxLength: 5, ticksSurvived: 10, reportedScore: 999999, elapsedSeconds: 3, endReason: 'WALL' },
    3,
  );
  assert.equal(snakeImpossible.valid, false);
  assert.equal(snakeImpossible.validationStatus, 'REJECTED');

  const bbCfg = sanitizeBrickBreakerConfig({}, 'medium');
  const bbOk = validateAndScoreBrickBreaker(
    bbCfg,
    { bricksBroken: 10, levelsCleared: 0, livesRemaining: 2, reportedScore: 500, elapsedSeconds: 20, endReason: 'OUT_OF_LIVES' },
    20,
  );
  assert.equal(bbOk.valid, true);
  assert.equal(bbOk.validationStatus, 'CLIENT_REPORTED');
  const bbImpossible = validateAndScoreBrickBreaker(
    bbCfg,
    { bricksBroken: 900, levelsCleared: 9, livesRemaining: 5, reportedScore: 500000, elapsedSeconds: 5, endReason: 'VICTORY' },
    5,
  );
  assert.equal(bbImpossible.valid, false);
  assert.equal(bbImpossible.validationStatus, 'REJECTED');

  console.log('   OK: All 6 game engines verified for rules, replay, & cheat resistance.');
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
      { method: 'POST', path: '/api/player/games/solitaire/sessions' },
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
  console.log('\nPhase 8 local engine rules, replay validation, lifecycle, & fail-closed API checks passed.');
  console.log('Database-dependent & live authenticated browser checks remain pending in docs/PENDING_VERIFICATION.md.');
}

main().catch((err) => {
  console.error('Phase 8 verification failed:', err);
  process.exitCode = 1;
});
