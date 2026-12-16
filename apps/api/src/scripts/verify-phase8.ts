import 'dotenv/config';
import assert from 'node:assert/strict';
import { getSettingDefinition } from '@caseno/config';
import {
  ALLOWED_GAME_SESSION_TRANSITIONS,
  BrickBlitzSim,
  DiscDuelGame,
  FruitCatchSim,
  sanitizeBrickBlitzConfig,
  sanitizeFruitCatchConfig,
  validateAndScoreBrickBlitz,
  validateAndScoreFruitCatch,
  GAME_ENGINE_REGISTRY,
  TICK_ENGINES,
  legalMoves,
  NOVA_STEP_MS,
  NovaRaidSim,
  sanitizeDiscDuelConfig,
  sanitizeNovaRaidConfig,
  validateAndScoreDiscDuel,
  validateAndScoreNovaRaid,
  isRegisteredGameEngine,
  isTerminalGameSessionStatus,
  OCEAN_HUNTER_HEIGHT,
  OCEAN_HUNTER_STEP_MS,
  OCEAN_HUNTER_WIDTH,
  OceanHunterSim,
  RETIRED_GAME_ENGINE_SLUGS,
  sanitizeOceanHunterConfig,
  validateAndScoreOceanHunter,
  type OceanHunterShotInput,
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

  // 5 legacy engines plus every tick-framework game (verified separately by verify:games).
  assert.equal(Object.keys(GAME_ENGINE_REGISTRY).length, 5 + Object.keys(TICK_ENGINES).length);
  assert.equal(isRegisteredGameEngine('not-a-game'), false);
  assert.equal(isRegisteredGameEngine('toString'), false);
  assert.equal(isRegisteredGameEngine('fruit-catch'), true);
  assert.equal(isRegisteredGameEngine('brick-blitz'), true);
  assert.equal(isRegisteredGameEngine('ocean-hunter'), true);
  assert.equal(isRegisteredGameEngine('nova-raid'), true);
  assert.equal(isRegisteredGameEngine('disc-duel'), true);

  // Nova Raid + Disc Duel: honest replay verifies, tampering is rejected, configs are strict.
  const nc = sanitizeNovaRaidConfig({}, 'medium');
  const nsim = new NovaRaidSim('verify-nova', nc);
  const nmoves: Array<{ tMs: number; y: number }> = [];
  for (let i = 0; i < 1500 && !nsim.over; i += 1) {
    if (i % 10 === 0) {
      const y = 80 + ((i * 37) % 400);
      nsim.setTargetY(y);
      nmoves.push({ tMs: nsim.elapsedMs, y });
    }
    nsim.step(NOVA_STEP_MS);
  }
  const npayload = {
    reportedScore: nsim.score,
    durationSeconds: Math.round(nsim.elapsedMs / 1000),
    elapsedMs: nsim.elapsedMs,
    moves: nmoves,
    bombs: [] as number[],
  };
  assert.equal(validateAndScoreNovaRaid('verify-nova', nc, npayload, 999).validationStatus, 'VERIFIED');
  assert.equal(
    validateAndScoreNovaRaid('verify-nova', nc, { ...npayload, reportedScore: npayload.reportedScore + 1 }, 999)
      .validationStatus,
    'REJECTED',
  );
  const dcfg = sanitizeDiscDuelConfig({}, 'medium');
  const dgame = new DiscDuelGame('verify-disc', dcfg.aiDepth);
  const dmoves: Array<{ tMs: number; cell: number }> = [];
  let dt = 500;
  while (!dgame.over) {
    const cell = legalMoves(dgame.board, 1)[0]!;
    dt += 800;
    dmoves.push({ tMs: dt, cell });
    dgame.playerMove(cell);
  }
  const dpayload = { reportedScore: dgame.finalScore(), durationSeconds: Math.ceil(dt / 1000), moves: dmoves };
  assert.equal(validateAndScoreDiscDuel('verify-disc', dcfg, dpayload, 9999).validationStatus, 'VERIFIED');
  assert.equal(
    validateAndScoreDiscDuel('verify-disc', dcfg, { ...dpayload, reportedScore: dpayload.reportedScore + 100 }, 9999)
      .validationStatus,
    'REJECTED',
  );
  assert.equal(
    validateAndScoreDiscDuel('verify-disc', dcfg, { reportedScore: 4000, durationSeconds: 5, moves: dmoves.slice(0, 3) }, 9999)
      .validationStatus,
    'REJECTED',
    'unfinished disc game cannot claim a score',
  );
  for (const [key, mk, validate, sanitize] of [
    ['fruit-catch', (s: string, c: unknown) => new FruitCatchSim(s, c as never), validateAndScoreFruitCatch, sanitizeFruitCatchConfig],
    ['brick-blitz', (s: string, c: unknown) => new BrickBlitzSim(s, c as never), validateAndScoreBrickBlitz, sanitizeBrickBlitzConfig],
  ] as const) {
    const pc = sanitize({}, 'medium') as never as { sessionDurationSeconds: number };
    const psim = mk('verify-' + key, pc);
    const pmoves: Array<{ tMs: number; x: number }> = [];
    for (let i = 0; i < 1500 && !psim.over; i += 1) {
      if (i % 12 === 0) {
        psim.setTargetX(40 + ((i * 53) % 400));
        pmoves.push({ tMs: psim.elapsedMs, x: psim.targetX });
      }
      psim.step(20);
    }
    const pp = {
      reportedScore: psim.score,
      durationSeconds: Math.round(psim.elapsedMs / 1000),
      elapsedMs: psim.elapsedMs,
      moves: pmoves,
    };
    assert.equal((validate as never as Function)('verify-' + key, pc, pp, 999).validationStatus, 'VERIFIED', key);
    assert.equal(
      (validate as never as Function)('verify-' + key, pc, { ...pp, reportedScore: pp.reportedScore + 1 }, 999).validationStatus,
      'REJECTED',
      key,
    );
    assert.equal(perGameConfigSchemas[key]!.safeParse({ bogusKey: 1 }).success, false, key);
  }
  assert.equal(perGameConfigSchemas['nova-raid']!.safeParse({ bogusKey: 1 }).success, false);
  assert.equal(perGameConfigSchemas['disc-duel']!.safeParse({ aiDepth: 3 }).success, true);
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
    perGameConfigSchemas['ocean-hunter']!.safeParse({ entryFee: 50, winPayoutMultiplier: 2 }).success,
    false,
    'Legacy v1 entryFee/winPayoutMultiplier keys must be rejected by v2 strict schema',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({ entryFeeOptions: [10, 10, 50, 100] }).success,
    false,
    'Duplicate entryFeeOptions must be rejected',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({
      entryFeeOptions: [10, 20, 50, 100],
      defaultEntryFee: 25,
    }).success,
    false,
    'defaultEntryFee outside entryFeeOptions must be rejected',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({ winMultiplier: 3 }).success,
    false,
    'winMultiplier must be fixed 2',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({
      entryFeeOptions: [10, 20, 50, 100],
      winMultiplier: 2,
      maxPayoutPerSession: 150,
    }).success,
    false,
    'maxPayoutPerSession < max(entryFeeOptions)*2 must be rejected',
  );
  assert.equal(
    typeof sanitizeOceanHunterConfig({}, 'medium').walletSettlementEnabled,
    'boolean',
    'walletSettlementEnabled must be boolean',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({ walletSettlementEnabled: true }).success,
    true,
    'walletSettlementEnabled boolean override should be accepted by schema',
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({
      entryFeeOptions: [10, 20, 50, 100],
      defaultEntryFee: 50,
      targetScoreByFee: [2500, 5000, 7500, 12000],
      winMultiplier: 2,
      maxPayoutPerSession: 200,
      walletSettlementEnabled: false,
      cannonPower: 2,
      bossEnabled: true,
      graphicsQuality: 'high',
    }).success,
    true,
  );
  assert.equal(
    perGameConfigSchemas['ocean-hunter']!.safeParse({
      targetScoreByFee: [5000, 2500, 7500, 12000],
    }).success,
    false,
    'Decreasing targetScoreByFee must be rejected',
  );

  // Legacy v1 snapshot mapping inside sanitizeOceanHunterConfig
  const mappedLegacy = sanitizeOceanHunterConfig({ entryFee: 20, winPayoutMultiplier: 3 }, 'medium');
  assert.equal(mappedLegacy.defaultEntryFee, 20);
  assert.equal(mappedLegacy.winMultiplier, 2);
  assert.deepEqual(mappedLegacy.entryFeeOptions, [10, 20, 50, 100]);

  assert.equal(
    startGameSessionSchema.safeParse({
      difficulty: 'medium',
      entryFeeOptionIndex: 2,
      idempotencyKey: 'session-verify-1234',
    }).success,
    true,
  );
  assert.equal(
    startGameSessionSchema.safeParse({
      difficulty: 'medium',
      entryFeeOptionIndex: 4,
      idempotencyKey: 'session-verify-1234',
    }).success,
    false,
    'Out-of-range entryFeeOptionIndex must be rejected',
  );
  assert.equal(
    startGameSessionSchema.safeParse({
      difficulty: 'medium',
      entryFee: 50,
      idempotencyKey: 'session-verify-1234',
    }).success,
    false,
    'Client-supplied entryFee amount must be rejected',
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

  console.log('3. Verifying Ocean Hunter deterministic server-side replay & cheat rejection...');
  const ohCfg = sanitizeOceanHunterConfig({}, 'medium');
  assert.equal(ohCfg.walletSettlementEnabled, false);

  // 3a. Simulate a real 25-second session aiming at actual spawned fish
  const seedA = 'verify-ocean-seed-01';
  const sim = new OceanHunterSim(seedA, ohCfg);
  const shots: OceanHunterShotInput[] = [];
  const totalSteps = Math.floor((25 * 1000) / OCEAN_HUNTER_STEP_MS);
  for (let i = 0; i < totalSteps; i += 1) {
    if (i % 15 === 0 && sim.fishes.length > 0) {
      const target = sim.fishes[0]!;
      const dx = target.x - OCEAN_HUNTER_WIDTH / 2;
      const dy = target.y - (OCEAN_HUNTER_HEIGHT - 30);
      const angle = Number(Math.min(-0.2, Math.max(-Math.PI + 0.2, Math.atan2(dy, dx))).toFixed(4));
      const spawned = sim.fire(angle, 2, false);
      if (spawned.length > 0) {
        shots.push({ tMs: sim.elapsedMs, angle, power: 2, multiShot: false });
      }
    }
    sim.step(OCEAN_HUNTER_STEP_MS);
  }

  const validRes = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    {
      reportedScore: sim.score,
      durationSeconds: 25,
      shots,
      clientOutcome: sim.score >= ohCfg.targetScoreByFee[2] ? 'WIN' : 'LOSS',
    },
    25,
  );
  assert.equal(validRes.valid, true);
  assert.equal(validRes.validationStatus, 'VERIFIED');
  assert.equal(validRes.validatedScore, sim.score);
  assert.ok(validRes.notes.includes('SERVER_VERIFIED'));
  assert.equal(typeof validRes.payloadSummary.accuracyPct, 'number');
  assert.equal(typeof validRes.payloadSummary.shotsPerMinute, 'number');

  // 3a-ii. Cross-run determinism check in Node (two independent OceanHunterSim runs with same seed+shots)
  const simB = new OceanHunterSim(seedA, ohCfg);
  let sIdx = 0;
  for (let i = 0; i < totalSteps; i += 1) {
    while (sIdx < shots.length && shots[sIdx]!.tMs <= simB.elapsedMs) {
      const sh = shots[sIdx]!;
      simB.fire(sh.angle, sh.power ?? 1, Boolean(sh.multiShot));
      sIdx += 1;
    }
    simB.step(OCEAN_HUNTER_STEP_MS);
  }
  assert.equal(simB.score, sim.score, 'Repeated Node replay must produce identical score');
  assert.equal(simB.shotsFired, sim.shotsFired);
  assert.equal(simB.shotsHit, sim.shotsHit);
  assert.deepEqual(simB.fishCapturedBySpecies, sim.fishCapturedBySpecies);

  // 3b. Tampered score test
  const tamperedRes = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    {
      reportedScore: sim.score + 500,
      durationSeconds: 25,
      shots,
      clientOutcome: 'WIN',
    },
    25,
  );
  assert.equal(tamperedRes.valid, false);
  assert.equal(tamperedRes.validationStatus, 'REJECTED');
  assert.equal(tamperedRes.validatedScore, 0);

  // 3c. Replayed log / wrong seed test (valid log from seedA submitted against seedB)
  if (sim.score > 0) {
    const wrongSeedRes = validateAndScoreOceanHunter(
      'wrong-seed-999',
      ohCfg,
      {
        reportedScore: sim.score,
        durationSeconds: 25,
        shots,
      },
      25,
    );
    assert.equal(wrongSeedRes.valid, false);
    assert.equal(wrongSeedRes.validationStatus, 'REJECTED');
    assert.equal(wrongSeedRes.validatedScore, 0);
  }

  // 3d. Impossible shot rate test (shots 40ms apart < fireRateMs)
  const impossibleRateRes = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    {
      reportedScore: 100,
      durationSeconds: 10,
      shots: [
        { tMs: 100, angle: -1.5, power: 1, multiShot: false },
        { tMs: 140, angle: -1.5, power: 1, multiShot: false },
      ],
    },
    10,
  );
  assert.equal(impossibleRateRes.valid, false);
  assert.equal(impossibleRateRes.validationStatus, 'REJECTED');
  assert.equal(impossibleRateRes.validatedScore, 0);

  // 3e. Timing anomaly test (claimed 120s when server authoritative elapsed is 10s)
  const timingAnomalyRes = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    {
      reportedScore: 0,
      durationSeconds: 120,
      shots: [],
    },
    10,
  );
  assert.equal(timingAnomalyRes.valid, false);
  assert.equal(timingAnomalyRes.validationStatus, 'REJECTED');
  assert.equal(timingAnomalyRes.validatedScore, 0);

  // 3f. Duplicate submit guard check (COMPLETED / INVALIDATED are terminal states)
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.COMPLETED.length, 0);
  assert.equal(ALLOWED_GAME_SESSION_TRANSITIONS.INVALIDATED.length, 0);

  // 3g. Synthetic anomaly signal tests (robotic cadence + angle uniformity)
  const roboticShots: OceanHunterShotInput[] = Array.from({ length: 16 }, (_, idx) => ({
    tMs: 500 + idx * 300,
    angle: -1.5,
    power: 1,
    multiShot: false,
  }));
  const roboticSim = new OceanHunterSim(seedA, ohCfg);
  let rIdx = 0;
  for (let i = 0; i < 300; i += 1) {
    while (rIdx < roboticShots.length && roboticShots[rIdx]!.tMs <= roboticSim.elapsedMs) {
      const sh = roboticShots[rIdx]!;
      roboticSim.fire(sh.angle, 1, false);
      rIdx += 1;
    }
    roboticSim.step(OCEAN_HUNTER_STEP_MS);
  }
  const anomalyRes = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    { reportedScore: roboticSim.score, durationSeconds: 6, shots: roboticShots },
    6,
  );
  assert.equal(anomalyRes.valid, true);
  assert.equal(anomalyRes.payloadSummary.roboticCadenceDetected, true);
  assert.equal(anomalyRes.payloadSummary.angleUniformityDetected, true);

  // Keyboard-generated shot replay parity (A/D / Left/Right at 2.2 rad/s per 20ms step + Space + 1/2 power)
  const kbSim = new OceanHunterSim(seedA, ohCfg);
  let kbAngle = -Math.PI / 2;
  const kbShots: OceanHunterShotInput[] = [];
  for (let i = 0; i < 400; i += 1) {
    const stepDt = OCEAN_HUNTER_STEP_MS / 1000;
    if (i % 60 < 25) {
      kbAngle = Math.max(-Math.PI + 0.2, kbAngle - 2.2 * stepDt);
    } else if (i % 60 < 50) {
      kbAngle = Math.min(-0.2, kbAngle + 2.2 * stepDt);
    }
    const power = i < 200 ? 1 : 2;
    if (i % 13 === 0) {
      const roundedAngle = Number(kbAngle.toFixed(4));
      const fired = kbSim.fire(roundedAngle, power, false);
      if (fired.length > 0) {
        kbShots.push({ tMs: kbSim.elapsedMs, angle: roundedAngle, power, multiShot: false });
      }
    }
    kbSim.step(OCEAN_HUNTER_STEP_MS);
  }
  const kbReplay = validateAndScoreOceanHunter(
    seedA,
    ohCfg,
    { reportedScore: kbSim.score, durationSeconds: 8, shots: kbShots },
    8,
  );
  assert.equal(kbReplay.valid, true, 'Keyboard-generated shots must verify');
  assert.equal(kbReplay.validationStatus, 'VERIFIED');
  assert.equal(kbReplay.validatedScore, kbSim.score, 'Keyboard-generated shots must replay to exact same score');

  console.log('   OK: Ocean Hunter deterministic replay, tamper, wrong-seed, rate, timing, keyboard, & anomaly checks verified.');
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
