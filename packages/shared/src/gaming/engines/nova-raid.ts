import {
  clampInt,
  clampNumber,
  pickBool,
  resolveDefaultTargetScore,
  sanitizeCompetitiveFields,
  type CompetitiveConfigFields,
} from '../competitive.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';
import {
  NOVA_HEIGHT,
  NOVA_STEP_MS,
  NovaRaidSim,
  type NovaMoveInput,
} from './nova-raid-sim.js';

export const NOVA_RAID_ENGINE_VERSION = '1.0.0';

export interface NovaRaidConfig extends CompetitiveConfigFields {
  sessionDurationSeconds: number;
  fireRateMs: number;
  bulletSpeed: number;
  shipSpeed: number;
  startLives: number;
  startBombs: number;
  maxBombs: number;
  waveSeconds: number;
  maxWaves: number;
  waveSpeedStep: number;
  spawnBaseMs: number;
  spawnMinMs: number;
  enemyBulletSpeed: number;
  asteroidsEnabled: boolean;
  powerUpsEnabled: boolean;
  powerUpDropPct: number;
  shieldSeconds: number;
  invulnMs: number;
  bossEnabled: boolean;
  bossIntervalSeconds: number;
  bossHp: number;
  bossScoreValue: number;
  comboWindowMs: number;
  comboCap: number;
  lifeBonusScore: number;
  /** Kept for server-side compatibility with the shared progression hook; Nova Raid ignores per-player scaling. */
  difficultySpeedMultiplier: number;
  soundEffectsEnabled: boolean;
  particlesEnabled: boolean;
  screenShakeEnabled: boolean;
  masterVolume: number;
}

const BASE_CONFIG: NovaRaidConfig = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  targetScoreByFee: [8000, 10500, 13000, 17000],
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  walletSettlementEnabled: false,
  sessionDurationSeconds: 150,
  fireRateMs: 210,
  bulletSpeed: 720,
  shipSpeed: 430,
  startLives: 3,
  startBombs: 2,
  maxBombs: 3,
  waveSeconds: 20,
  maxWaves: 8,
  waveSpeedStep: 0.2,
  spawnBaseMs: 950,
  spawnMinMs: 300,
  enemyBulletSpeed: 290,
  asteroidsEnabled: true,
  powerUpsEnabled: true,
  powerUpDropPct: 10,
  shieldSeconds: 8,
  invulnMs: 1400,
  bossEnabled: true,
  bossIntervalSeconds: 45,
  bossHp: 70,
  bossScoreValue: 2000,
  comboWindowMs: 1600,
  comboCap: 3,
  lifeBonusScore: 400,
  difficultySpeedMultiplier: 1,
  soundEffectsEnabled: true,
  particlesEnabled: true,
  screenShakeEnabled: true,
  masterVolume: 0.7,
};

export const NOVA_RAID_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, NovaRaidConfig> = {
  easy: { ...BASE_CONFIG },
  medium: { ...BASE_CONFIG },
  hard: { ...BASE_CONFIG },
  expert: { ...BASE_CONFIG },
};

export const NOVA_RAID_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'nova-raid',
  slug: 'nova-raid',
  name: 'Nova Raid',
  categorySlug: 'arcade',
  description:
    'Pilot a lone starfighter through scrolling space waves. Dodge fire, collect power-ups, trigger nova bombs and take down the mothership.',
  instructions:
    'Move your pointer or finger up and down to steer; your ship fires automatically. Grab power-ups, use the Bomb button to clear the screen, and reach the goal score before time or lives run out.',
  accessibilityInfo:
    'Supports mouse, touch, and keyboard (Arrow Up/Down or W/S to steer, Space or B for a bomb, P to pause).',
  displayOrder: 2,
  supportedDifficulties: ['medium'],
  engineVersion: NOVA_RAID_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export function sanitizeNovaRaidConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty | string = 'medium',
): NovaRaidConfig {
  const preset = NOVA_RAID_DIFFICULTY_PRESETS[normalizeDifficultyLabel(difficulty)];
  const src = raw && typeof raw === 'object' ? raw : {};
  const comp = sanitizeCompetitiveFields(src, preset);
  const spawnBaseMs = clampInt(src.spawnBaseMs, 400, 3000, preset.spawnBaseMs);
  return {
    ...comp,
    sessionDurationSeconds: clampInt(src.sessionDurationSeconds, 30, 600, preset.sessionDurationSeconds),
    fireRateMs: clampInt(src.fireRateMs, 100, 600, preset.fireRateMs),
    bulletSpeed: clampInt(src.bulletSpeed, 300, 1400, preset.bulletSpeed),
    shipSpeed: clampInt(src.shipSpeed, 150, 900, preset.shipSpeed),
    startLives: clampInt(src.startLives, 1, 6, preset.startLives),
    startBombs: clampInt(src.startBombs, 0, 5, preset.startBombs),
    maxBombs: clampInt(src.maxBombs, 0, 6, preset.maxBombs),
    waveSeconds: clampInt(src.waveSeconds, 10, 120, preset.waveSeconds),
    maxWaves: clampInt(src.maxWaves, 1, 12, preset.maxWaves),
    waveSpeedStep: Number(clampNumber(src.waveSpeedStep, 0, 0.4, preset.waveSpeedStep).toFixed(2)),
    spawnBaseMs,
    spawnMinMs: Math.min(spawnBaseMs, clampInt(src.spawnMinMs, 200, 2000, preset.spawnMinMs)),
    enemyBulletSpeed: clampInt(src.enemyBulletSpeed, 100, 600, preset.enemyBulletSpeed),
    asteroidsEnabled: pickBool(src.asteroidsEnabled, preset.asteroidsEnabled),
    powerUpsEnabled: pickBool(src.powerUpsEnabled, preset.powerUpsEnabled),
    powerUpDropPct: clampInt(src.powerUpDropPct, 0, 60, preset.powerUpDropPct),
    shieldSeconds: clampInt(src.shieldSeconds, 1, 30, preset.shieldSeconds),
    invulnMs: clampInt(src.invulnMs, 300, 5000, preset.invulnMs),
    bossEnabled: pickBool(src.bossEnabled, preset.bossEnabled),
    bossIntervalSeconds: clampInt(src.bossIntervalSeconds, 20, 300, preset.bossIntervalSeconds),
    bossHp: clampInt(src.bossHp, 20, 400, preset.bossHp),
    bossScoreValue: clampInt(src.bossScoreValue, 200, 20000, preset.bossScoreValue),
    comboWindowMs: clampInt(src.comboWindowMs, 600, 5000, preset.comboWindowMs),
    comboCap: clampInt(src.comboCap, 1, 8, preset.comboCap),
    lifeBonusScore: clampInt(src.lifeBonusScore, 0, 5000, preset.lifeBonusScore),
    // Never scaled per player: difficulty is identical for everyone (AGENTS.md Section 1).
    difficultySpeedMultiplier: 1,
    soundEffectsEnabled: pickBool(src.soundEffectsEnabled, preset.soundEffectsEnabled),
    particlesEnabled: pickBool(src.particlesEnabled, preset.particlesEnabled),
    screenShakeEnabled: pickBool(src.screenShakeEnabled, preset.screenShakeEnabled),
    masterVolume: Number(clampNumber(src.masterVolume, 0, 1, preset.masterVolume).toFixed(2)),
  };
}

export interface NovaRaidSubmissionPayload {
  reportedScore: number;
  durationSeconds: number;
  elapsedMs: number;
  moves: NovaMoveInput[];
  bombs: number[];
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

function reject(
  reportedScore: number,
  moves: number,
  notes: string,
  extra: Record<string, unknown> = {},
): GameValidationOutcome {
  return {
    valid: false,
    validationStatus: 'REJECTED',
    outcome: 'LOSS',
    validatedScore: 0,
    reportedScore,
    movesCount: moves,
    notes,
    payloadSummary: extra,
  };
}

export function validateAndScoreNovaRaid(
  seed: string,
  config: NovaRaidConfig,
  payload: NovaRaidSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const reportedScore = Number.isFinite(payload.reportedScore)
    ? Math.max(0, Math.round(payload.reportedScore))
    : -1;
  const durationSeconds = Number.isFinite(payload.durationSeconds)
    ? Math.round(payload.durationSeconds)
    : -1;
  const elapsedMs = Number.isFinite(payload.elapsedMs) ? Math.round(payload.elapsedMs) : -1;
  if (reportedScore < 0 || durationSeconds < 0 || elapsedMs < 0) {
    return reject(0, 0, 'REJECTED: invalid negative score or duration.');
  }
  const maxMs = config.sessionDurationSeconds * 1000;
  if (
    elapsedMs % NOVA_STEP_MS !== 0 ||
    elapsedMs > maxMs ||
    Math.abs(Math.round(elapsedMs / 1000) - durationSeconds) > 1
  ) {
    return reject(reportedScore, 0, 'REJECTED: inconsistent round duration.');
  }
  if (durationSeconds > authoritativeElapsedSeconds + 15) {
    return reject(
      reportedScore,
      0,
      `REJECTED: timing anomaly (claimed ${durationSeconds}s vs authoritative ${authoritativeElapsedSeconds}s).`,
    );
  }

  const moves = Array.isArray(payload.moves) ? payload.moves : [];
  const bombs = Array.isArray(payload.bombs) ? payload.bombs : [];
  const maxMoves = Math.ceil(elapsedMs / 20) + 5;
  if (moves.length > maxMoves || bombs.length > 40) {
    return reject(reportedScore, moves.length, 'REJECTED: too many input events.');
  }
  let prevT = -1;
  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i]!;
    if (
      !Number.isFinite(m.tMs) ||
      !Number.isFinite(m.y) ||
      m.tMs < prevT ||
      m.tMs > elapsedMs ||
      m.y < 0 ||
      m.y > NOVA_HEIGHT
    ) {
      return reject(reportedScore, moves.length, `REJECTED: invalid move input at index ${i}.`);
    }
    prevT = m.tMs;
  }
  let prevB = -1;
  for (let i = 0; i < bombs.length; i += 1) {
    const t = bombs[i]!;
    if (!Number.isFinite(t) || t < prevB || t > elapsedMs) {
      return reject(reportedScore, moves.length, `REJECTED: invalid bomb input at index ${i}.`);
    }
    if (i > 0 && t - bombs[i - 1]! < 250) {
      return reject(reportedScore, moves.length, 'REJECTED: impossible bomb cadence.');
    }
    prevB = t;
  }

  const sim = new NovaRaidSim(seed, config);
  let mi = 0;
  let bi = 0;
  const totalSteps = elapsedMs / NOVA_STEP_MS;
  for (let s = 0; s < totalSteps; s += 1) {
    while (mi < moves.length && moves[mi]!.tMs <= sim.elapsedMs) {
      sim.setTargetY(moves[mi]!.y);
      mi += 1;
    }
    while (bi < bombs.length && bombs[bi]! <= sim.elapsedMs) {
      sim.useBomb();
      bi += 1;
    }
    sim.step(NOVA_STEP_MS);
    if (sim.over && s < totalSteps - 1) break;
  }

  const summary = {
    kills: sim.kills,
    bossesDefeated: sim.bossesDefeated,
    maxCombo: sim.maxCombo,
    livesLeft: sim.lives,
    damageTaken: sim.damageTaken,
    bombsUsed: sim.bombsUsed,
    pickups: sim.pickups,
    waveReached: sim.getWave(),
    shotsFired: sim.shotsFired,
    shotsHit: sim.shotsHit,
  };

  if (sim.elapsedMs !== elapsedMs || sim.score !== reportedScore) {
    return reject(
      reportedScore,
      moves.length,
      `REJECTED: server replay (score ${sim.score} @ ${sim.elapsedMs}ms) does not match client (score ${reportedScore} @ ${elapsedMs}ms).`,
      { replayedScore: sim.score, reportedScore, ...summary },
    );
  }

  const target = resolveDefaultTargetScore(config);
  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: sim.score >= target ? 'WIN' : 'LOSS',
    validatedScore: sim.score,
    reportedScore,
    movesCount: moves.length,
    notes: 'SERVER_VERIFIED: deterministic replay matched client input log.',
    payloadSummary: summary,
  };
}
