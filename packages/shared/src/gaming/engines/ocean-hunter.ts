import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';
import {
  OCEAN_HUNTER_STEP_MS,
  OceanHunterSim,
  type OceanHunterShotInput,
} from './ocean-hunter-sim.js';

export const OCEAN_HUNTER_ENGINE_VERSION = '1.1.0';

export type OceanHunterFishTier = 'small' | 'medium' | 'large' | 'rare';
export type OceanHunterGraphicsQuality = 'low' | 'medium' | 'high';
export type GameModeType = 'FREE_PRACTICE' | 'COMPETITIVE';

export interface OceanHunterFishSpeciesConfig {
  id: string;
  name: string;
  tier: OceanHunterFishTier;
  speed: number;
  durabilityHp: number;
  scoreValue: number;
  spawnWeight: number;
  radius: number;
}

export interface OceanHunterConfig {
  // Competitive & Practice settings (Section 4A)
  gameMode: GameModeType;
  entryFeeOptions: [number, number, number, number];
  defaultEntryFee: number;
  /** UNCALIBRATED placeholder targets, one per entryFeeOptions slot, pending 20-30 player playtest. */
  targetScoreByFee: [number, number, number, number];
  winMultiplier: 2;
  maxPayoutPerSession: number;
  dailyNetWinCap: number;
  dailyEntryLimit: number;
  sessionCooldown: number;
  freePracticeAllowance: number;
  practiceCreditsPerSession: number;
  walletSettlementEnabled: boolean;

  // Session duration & rate limits
  sessionDurationSeconds: number;
  maxShotsPerMinute: number;
  cooldownSeconds: number;

  // Cannon & projectile mechanics
  cannonPower: number;
  projectileSpeed: number;
  fireRateMs: number;
  projectileCost: number;
  multiShotEnabled: boolean;
  autoAimAssistEnabled: boolean;

  // Boss battles
  bossEnabled: boolean;
  bossSpawnIntervalSeconds: number;
  bossName: string;
  bossHp: number;
  bossSpeed: number;
  bossScoreValue: number;

  // Level progression & scoring
  levelDurationSeconds: number;
  maxLevels: number;
  difficultySpeedMultiplier: number;
  maxProgressionSteps: number;
  progressionSpeedStep: number;
  comboMultiplierCap: number;
  /** Max gap (ms) between captures that keeps the combo multiplier alive. */
  comboWindowMs: number;
  /** Extra collision radius (px) added to every creature's hitbox. */
  hitRadiusBonus: number;
  /** Fractional fish speed increase applied per wave. */
  levelSpeedStep: number;
  /** Final N seconds of a round where fish speed up and spawn faster (0 disables). */
  frenzyFinalSeconds: number;
  /** Extra reload time per cannon power level above 1x (0.4 = 2x reloads 40% slower). */
  powerCooldownStep: number;

  // Ink Octopus, Shock Jellyfish & ink clouds
  octopusEnabled: boolean;
  octopusSpawnIntervalSeconds: number;
  octopusHp: number;
  octopusScoreValue: number;
  jellyfishEnabled: boolean;
  jellyfishSpawnIntervalSeconds: number;
  /** Points lost when a jellyfish is zapped (never below 0). */
  jellyfishPenalty: number;
  /** Cannon jam duration (ms) after zapping a jellyfish. */
  jellyfishJamMs: number;
  inkEnabled: boolean;
  inkDurationMs: number;
  inkRadius: number;

  // Graphics, animations & sound
  graphicsQuality: OceanHunterGraphicsQuality;
  particlesEnabled: boolean;
  screenShakeEnabled: boolean;
  soundEffectsEnabled: boolean;
  backgroundMusicEnabled: boolean;
  masterVolume: number;

  // Fish species
  fishSpecies: OceanHunterFishSpeciesConfig[];
}

export const DEFAULT_OCEAN_HUNTER_FISH_SPECIES: readonly OceanHunterFishSpeciesConfig[] = [
  {
    id: 'clownfish',
    name: 'Coral Clownfish',
    tier: 'small',
    speed: 135,
    durabilityHp: 1,
    scoreValue: 25,
    spawnWeight: 34,
    radius: 18,
  },
  {
    id: 'neon-tetra',
    name: 'Abyssal Neon',
    tier: 'small',
    speed: 165,
    durabilityHp: 1,
    scoreValue: 35,
    spawnWeight: 26,
    radius: 16,
  },
  {
    id: 'lionfish',
    name: 'Royal Lionfish',
    tier: 'medium',
    speed: 115,
    durabilityHp: 3,
    scoreValue: 90,
    spawnWeight: 18,
    radius: 26,
  },
  {
    id: 'puffer',
    name: 'Spiny Puffer',
    tier: 'medium',
    speed: 95,
    durabilityHp: 4,
    scoreValue: 130,
    spawnWeight: 12,
    radius: 28,
  },
  {
    id: 'manta-ray',
    name: 'Emerald Manta',
    tier: 'large',
    speed: 85,
    durabilityHp: 8,
    scoreValue: 260,
    spawnWeight: 7,
    radius: 38,
  },
  {
    id: 'golden-koi',
    name: 'Golden Reef Dragon',
    tier: 'rare',
    speed: 145,
    durabilityHp: 12,
    scoreValue: 500,
    spawnWeight: 3,
    radius: 34,
  },
];

const BASE_CONFIG: OceanHunterConfig = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  targetScoreByFee: [2500, 5000, 7500, 12000],
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  freePracticeAllowance: 5000,
  practiceCreditsPerSession: 1000,
  walletSettlementEnabled: false,
  sessionDurationSeconds: 180,
  maxShotsPerMinute: 240,
  cooldownSeconds: 5,
  cannonPower: 1,
  projectileSpeed: 680,
  fireRateMs: 220,
  projectileCost: 5,
  multiShotEnabled: true,
  autoAimAssistEnabled: true,
  bossEnabled: true,
  bossSpawnIntervalSeconds: 55,
  bossName: 'Leviathan Kraken',
  bossHp: 45,
  bossSpeed: 65,
  bossScoreValue: 2000,
  levelDurationSeconds: 45,
  maxLevels: 5,
  difficultySpeedMultiplier: 1.0,
  maxProgressionSteps: 5,
  progressionSpeedStep: 0.12,
  comboMultiplierCap: 3,
  comboWindowMs: 1800,
  hitRadiusBonus: 6,
  levelSpeedStep: 0.16,
  frenzyFinalSeconds: 20,
  powerCooldownStep: 0.4,
  octopusEnabled: true,
  octopusSpawnIntervalSeconds: 16,
  octopusHp: 6,
  octopusScoreValue: 350,
  jellyfishEnabled: true,
  jellyfishSpawnIntervalSeconds: 8,
  jellyfishPenalty: 150,
  jellyfishJamMs: 1000,
  inkEnabled: true,
  inkDurationMs: 2600,
  inkRadius: 80,
  graphicsQuality: 'high',
  particlesEnabled: true,
  screenShakeEnabled: true,
  soundEffectsEnabled: true,
  backgroundMusicEnabled: true,
  masterVolume: 0.7,
  fishSpecies: DEFAULT_OCEAN_HUNTER_FISH_SPECIES.map((s) => ({ ...s })),
};

export const OCEAN_HUNTER_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, OceanHunterConfig> = {
  easy: {
    ...BASE_CONFIG,
    freePracticeAllowance: 8000,
    practiceCreditsPerSession: 1500,
    cannonPower: 2,
    difficultySpeedMultiplier: 0.85,
    bossHp: 30,
    bossScoreValue: 1500,
    comboMultiplierCap: 2,
  },
  medium: {
    ...BASE_CONFIG,
  },
  hard: {
    ...BASE_CONFIG,
    practiceCreditsPerSession: 800,
    cannonPower: 1,
    difficultySpeedMultiplier: 1.25,
    bossHp: 65,
    bossScoreValue: 3000,
    comboMultiplierCap: 4,
  },
  expert: {
    ...BASE_CONFIG,
    practiceCreditsPerSession: 600,
    cannonPower: 1,
    fireRateMs: 240,
    difficultySpeedMultiplier: 1.5,
    bossHp: 90,
    bossSpeed: 82,
    bossScoreValue: 4500,
    comboMultiplierCap: 5,
  },
};

export const OCEAN_HUNTER_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'ocean-hunter',
  slug: 'ocean-hunter',
  name: 'Ocean Hunter',
  categorySlug: 'arcade',
  description:
    'Dive into a vibrant underwater reef, aim your turbo-coral cannon, capture animated marine species, and defeat the Leviathan Kraken in free-play arcade waves.',
  instructions:
    'Tap or click to fire. Higher cannon power hits harder but reloads slower. Chain captures for combos, avoid Shock Jellyfish (they cost points and jam your cannon), and shoot around octopus ink. Beat the goal score before time runs out.',
  accessibilityInfo:
    'Supports mouse, touch, keyboard aim/fire (A/D or Arrow keys + Space), power keys (1/2/3), pause/resume (P), and low-graphics mode for older devices.',
  displayOrder: 1,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: OCEAN_HUNTER_ENGINE_VERSION,
  validationMode: 'BOUNDED_ARCADE',
};

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNumber(val, min, max, fallback));
}

export function sanitizeOceanHunterConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty | string = 'medium',
): OceanHunterConfig {
  const preset = OCEAN_HUNTER_DIFFICULTY_PRESETS[normalizeDifficultyLabel(difficulty)];
  const src = raw && typeof raw === 'object' ? raw : {};

  const quality: OceanHunterGraphicsQuality =
    src.graphicsQuality === 'low' || src.graphicsQuality === 'medium' || src.graphicsQuality === 'high'
      ? src.graphicsQuality
      : preset.graphicsQuality;

  let fishSpecies: OceanHunterFishSpeciesConfig[] = preset.fishSpecies.map((s) => ({ ...s }));
  if (Array.isArray(src.fishSpecies) && src.fishSpecies.length > 0) {
    const sanitized = src.fishSpecies
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 12)
      .map((item, idx) => {
        const fallback =
          preset.fishSpecies[idx % preset.fishSpecies.length] ??
          DEFAULT_OCEAN_HUNTER_FISH_SPECIES[0]!;
        const tier: OceanHunterFishTier =
          item.tier === 'small' || item.tier === 'medium' || item.tier === 'large' || item.tier === 'rare'
            ? item.tier
            : fallback.tier;
        return {
          id:
            typeof item.id === 'string' && /^[a-z0-9-]+$/.test(item.id.trim())
              ? item.id.trim().slice(0, 40)
              : fallback.id,
          name:
            typeof item.name === 'string' && item.name.trim().length >= 2
              ? item.name.trim().slice(0, 60)
              : fallback.name,
          tier,
          speed: clampInt(item.speed, 30, 400, fallback.speed),
          durabilityHp: clampInt(item.durabilityHp, 1, 100, fallback.durabilityHp),
          scoreValue: clampInt(item.scoreValue, 5, 5000, fallback.scoreValue),
          spawnWeight: clampInt(item.spawnWeight, 1, 100, fallback.spawnWeight),
          radius: clampInt(item.radius, 10, 80, fallback.radius),
        };
      });
    if (sanitized.length > 0) {
      fishSpecies = sanitized;
    }
  }

  let entryFeeOptions: [number, number, number, number] = [...preset.entryFeeOptions];
  if (Array.isArray(src.entryFeeOptions) && src.entryFeeOptions.length === 4) {
    const parsedOpts = src.entryFeeOptions.map((v) => clampInt(v, 1, 10000, 0));
    const isAscendingUnique =
      parsedOpts[0]! > 0 &&
      parsedOpts[0]! < parsedOpts[1]! &&
      parsedOpts[1]! < parsedOpts[2]! &&
      parsedOpts[2]! < parsedOpts[3]!;
    if (isAscendingUnique) {
      entryFeeOptions = [parsedOpts[0]!, parsedOpts[1]!, parsedOpts[2]!, parsedOpts[3]!];
    }
  }

  // Legacy v1 compatibility: map legacy entryFee only when reading v1 snapshots
  const candidateDefaultFee =
    typeof src.defaultEntryFee === 'number'
      ? Math.round(src.defaultEntryFee)
      : typeof src.entryFee === 'number'
        ? Math.round(src.entryFee)
        : preset.defaultEntryFee;
  const defaultEntryFee = entryFeeOptions.includes(candidateDefaultFee)
    ? candidateDefaultFee
    : entryFeeOptions[2];

  const winMultiplier = 2 as const;
  const minRequiredPayout = entryFeeOptions[3] * winMultiplier;
  const maxPayoutPerSession = Math.max(
    minRequiredPayout,
    clampInt(src.maxPayoutPerSession, minRequiredPayout, 100000, preset.maxPayoutPerSession),
  );

  // Legacy v1/v2 compatibility: map single targetScore only when reading older snapshots
  let targetScoreByFee: [number, number, number, number] = [...preset.targetScoreByFee];
  if (Array.isArray(src.targetScoreByFee) && src.targetScoreByFee.length === 4) {
    const parsedTargets = src.targetScoreByFee.map((v, i) =>
      clampInt(v, 100, 100000, preset.targetScoreByFee[i]!),
    );
    targetScoreByFee = [
      parsedTargets[0]!,
      parsedTargets[1]!,
      parsedTargets[2]!,
      parsedTargets[3]!,
    ];
  } else if (typeof src.targetScore === 'number' && Number.isFinite(src.targetScore)) {
    const legacyTarget = clampInt(src.targetScore, 100, 100000, 1000);
    targetScoreByFee = [legacyTarget, legacyTarget, legacyTarget, legacyTarget];
  }

  return {
    gameMode:
      src.gameMode === 'FREE_PRACTICE' || src.gameMode === 'COMPETITIVE'
        ? src.gameMode
        : preset.gameMode,
    entryFeeOptions,
    defaultEntryFee,
    targetScoreByFee,
    winMultiplier,
    maxPayoutPerSession,
    dailyNetWinCap: clampInt(src.dailyNetWinCap, 100, 500000, preset.dailyNetWinCap),
    dailyEntryLimit: clampInt(src.dailyEntryLimit, 1, 200, preset.dailyEntryLimit),
    sessionCooldown: clampInt(src.sessionCooldown, 0, 300, preset.sessionCooldown),
    freePracticeAllowance: clampInt(src.freePracticeAllowance, 0, 100000, preset.freePracticeAllowance),
    practiceCreditsPerSession: clampInt(src.practiceCreditsPerSession, 100, 50000, preset.practiceCreditsPerSession),
    walletSettlementEnabled:
      typeof src.walletSettlementEnabled === 'boolean'
        ? src.walletSettlementEnabled
        : preset.walletSettlementEnabled,
    sessionDurationSeconds: clampInt(src.sessionDurationSeconds, 30, 900, preset.sessionDurationSeconds),
    maxShotsPerMinute: clampInt(src.maxShotsPerMinute, 30, 600, preset.maxShotsPerMinute),
    cooldownSeconds: clampInt(src.cooldownSeconds, 0, 120, preset.cooldownSeconds),
    cannonPower: clampInt(src.cannonPower, 1, 5, preset.cannonPower),
    projectileSpeed: clampInt(src.projectileSpeed, 250, 1400, preset.projectileSpeed),
    fireRateMs: clampInt(src.fireRateMs, 100, 1000, preset.fireRateMs),
    projectileCost: clampInt(src.projectileCost, 1, 100, preset.projectileCost),
    multiShotEnabled: typeof src.multiShotEnabled === 'boolean' ? src.multiShotEnabled : preset.multiShotEnabled,
    autoAimAssistEnabled:
      typeof src.autoAimAssistEnabled === 'boolean' ? src.autoAimAssistEnabled : preset.autoAimAssistEnabled,
    bossEnabled: typeof src.bossEnabled === 'boolean' ? src.bossEnabled : preset.bossEnabled,
    bossSpawnIntervalSeconds: clampInt(
      src.bossSpawnIntervalSeconds,
      20,
      300,
      preset.bossSpawnIntervalSeconds,
    ),
    bossName:
      typeof src.bossName === 'string' && src.bossName.trim().length >= 2
        ? src.bossName.trim().slice(0, 60)
        : preset.bossName,
    bossHp: clampInt(src.bossHp, 10, 500, preset.bossHp),
    bossSpeed: clampInt(src.bossSpeed, 20, 220, preset.bossSpeed),
    bossScoreValue: clampInt(src.bossScoreValue, 200, 25000, preset.bossScoreValue),
    levelDurationSeconds: clampInt(src.levelDurationSeconds, 15, 300, preset.levelDurationSeconds),
    maxLevels: clampInt(src.maxLevels, 1, 20, preset.maxLevels),
    difficultySpeedMultiplier: Number(
      clampNumber(src.difficultySpeedMultiplier, 0.5, 2.5, preset.difficultySpeedMultiplier).toFixed(2),
    ),
    maxProgressionSteps: clampInt(src.maxProgressionSteps, 0, 20, preset.maxProgressionSteps),
    progressionSpeedStep: Number(
      clampNumber(src.progressionSpeedStep, 0, 0.5, preset.progressionSpeedStep).toFixed(2),
    ),
    comboMultiplierCap: clampInt(src.comboMultiplierCap, 1, 10, preset.comboMultiplierCap),
    comboWindowMs: clampInt(src.comboWindowMs, 800, 5000, preset.comboWindowMs),
    hitRadiusBonus: clampInt(src.hitRadiusBonus, 0, 20, preset.hitRadiusBonus),
    levelSpeedStep: Number(clampNumber(src.levelSpeedStep, 0, 0.5, preset.levelSpeedStep).toFixed(2)),
    frenzyFinalSeconds: clampInt(src.frenzyFinalSeconds, 0, 60, preset.frenzyFinalSeconds),
    powerCooldownStep: Number(
      clampNumber(src.powerCooldownStep, 0, 1, preset.powerCooldownStep).toFixed(2),
    ),
    octopusEnabled: typeof src.octopusEnabled === 'boolean' ? src.octopusEnabled : preset.octopusEnabled,
    octopusSpawnIntervalSeconds: clampInt(
      src.octopusSpawnIntervalSeconds,
      6,
      120,
      preset.octopusSpawnIntervalSeconds,
    ),
    octopusHp: clampInt(src.octopusHp, 2, 40, preset.octopusHp),
    octopusScoreValue: clampInt(src.octopusScoreValue, 50, 5000, preset.octopusScoreValue),
    jellyfishEnabled:
      typeof src.jellyfishEnabled === 'boolean' ? src.jellyfishEnabled : preset.jellyfishEnabled,
    jellyfishSpawnIntervalSeconds: clampInt(
      src.jellyfishSpawnIntervalSeconds,
      3,
      120,
      preset.jellyfishSpawnIntervalSeconds,
    ),
    jellyfishPenalty: clampInt(src.jellyfishPenalty, 0, 2000, preset.jellyfishPenalty),
    jellyfishJamMs: clampInt(src.jellyfishJamMs, 0, 5000, preset.jellyfishJamMs),
    inkEnabled: typeof src.inkEnabled === 'boolean' ? src.inkEnabled : preset.inkEnabled,
    inkDurationMs: clampInt(src.inkDurationMs, 500, 8000, preset.inkDurationMs),
    inkRadius: clampInt(src.inkRadius, 30, 200, preset.inkRadius),
    graphicsQuality: quality,
    particlesEnabled: typeof src.particlesEnabled === 'boolean' ? src.particlesEnabled : preset.particlesEnabled,
    screenShakeEnabled:
      typeof src.screenShakeEnabled === 'boolean' ? src.screenShakeEnabled : preset.screenShakeEnabled,
    soundEffectsEnabled:
      typeof src.soundEffectsEnabled === 'boolean' ? src.soundEffectsEnabled : preset.soundEffectsEnabled,
    backgroundMusicEnabled:
      typeof src.backgroundMusicEnabled === 'boolean'
        ? src.backgroundMusicEnabled
        : preset.backgroundMusicEnabled,
    masterVolume: Number(clampNumber(src.masterVolume, 0, 1, preset.masterVolume).toFixed(2)),
    fishSpecies,
  };
}

export interface OceanHunterSubmissionPayload {
  reportedScore: number;
  durationSeconds: number;
  shots: OceanHunterShotInput[];
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

function rejectOceanHunter(
  reportedScore: number,
  shotsFired: number,
  notes: string,
  extraSummary: Record<string, unknown> = {},
): GameValidationOutcome {
  return {
    valid: false,
    validationStatus: 'REJECTED',
    outcome: 'LOSS',
    validatedScore: 0,
    reportedScore,
    movesCount: shotsFired,
    notes,
    payloadSummary: extraSummary,
  };
}

export function validateAndScoreOceanHunter(
  seed: string,
  config: OceanHunterConfig,
  payload: OceanHunterSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const reportedScore = Number.isFinite(payload.reportedScore)
    ? Math.max(0, Math.round(payload.reportedScore))
    : -1;
  const durationSeconds = Number.isFinite(payload.durationSeconds)
    ? Math.round(payload.durationSeconds)
    : -1;

  if (reportedScore < 0 || durationSeconds < 0) {
    return rejectOceanHunter(0, 0, 'REJECTED: invalid negative score or duration.');
  }

  // Timing anomaly check against authoritative server wall-clock elapsed time
  if (
    durationSeconds > authoritativeElapsedSeconds + 15 ||
    durationSeconds > config.sessionDurationSeconds + 15
  ) {
    return rejectOceanHunter(
      reportedScore,
      0,
      `REJECTED: timing anomaly (claimed ${durationSeconds}s vs authoritative ${authoritativeElapsedSeconds}s).`,
    );
  }

  const shots = Array.isArray(payload.shots) ? payload.shots : [];
  const effectiveDurationSec = Math.max(1, Math.min(durationSeconds, config.sessionDurationSeconds));
  const maxAllowedShots = Math.ceil((config.maxShotsPerMinute / 60) * effectiveDurationSec) + 10;
  if (shots.length > maxAllowedShots) {
    return rejectOceanHunter(
      reportedScore,
      shots.length,
      `REJECTED: shot count (${shots.length}) exceeds max allowed (${maxAllowedShots}).`,
    );
  }

  // Validate shot log monotonicity, fire rate, angle, and power bounds
  let prevTMs = -10_000;
  const maxDurationMs = effectiveDurationSec * 1000 + 250;
  for (let i = 0; i < shots.length; i += 1) {
    const s = shots[i]!;
    if (
      !Number.isFinite(s.tMs) ||
      s.tMs < 0 ||
      s.tMs > maxDurationMs ||
      s.tMs < prevTMs ||
      s.tMs - prevTMs < config.fireRateMs - 10 ||
      !Number.isFinite(s.angle) ||
      s.angle < -Math.PI ||
      s.angle > 0
    ) {
      return rejectOceanHunter(
        reportedScore,
        shots.length,
        `REJECTED: impossible fire rate or timing/angle anomaly at shot index ${i}.`,
        { failedShotIndex: i, tMs: s.tMs, prevTMs },
      );
    }
    if (s.power !== undefined && (!Number.isFinite(s.power) || s.power < 1 || s.power > 5)) {
      return rejectOceanHunter(reportedScore, shots.length, 'REJECTED: invalid cannon power in shot log.');
    }
    prevTMs = s.tMs;
  }

  // Deterministic server-side replay from seed + immutable config + shot log
  const sim = new OceanHunterSim(seed, config);
  const totalSteps = Math.max(
    1,
    Math.min(
      Math.ceil((config.sessionDurationSeconds * 1000) / OCEAN_HUNTER_STEP_MS),
      Math.ceil((effectiveDurationSec * 1000) / OCEAN_HUNTER_STEP_MS),
    ),
  );

  let shotIdx = 0;
  for (let stepIdx = 0; stepIdx < totalSteps; stepIdx += 1) {
    while (shotIdx < shots.length && shots[shotIdx]!.tMs <= sim.elapsedMs) {
      const shot = shots[shotIdx]!;
      sim.fire(shot.angle, shot.power ?? 1, Boolean(shot.multiShot));
      shotIdx += 1;
    }
    sim.step(OCEAN_HUNTER_STEP_MS);
  }
  while (shotIdx < shots.length) {
    const shot = shots[shotIdx]!;
    sim.fire(shot.angle, shot.power ?? 1, Boolean(shot.multiShot));
    shotIdx += 1;
  }

  const accuracyPct =
    sim.shotsFired > 0
      ? Number(((sim.shotsHit / sim.shotsFired) * 100).toFixed(2))
      : 0;
  const shotsPerMinute =
    effectiveDurationSec > 0
      ? Number(((sim.shotsFired / effectiveDurationSec) * 60).toFixed(2))
      : 0;

  // Compute inter-shot interval std-dev (ms) and angle std-dev (rad)
  let intervalStdDevMs = 0;
  let angleStdDev = 0;
  if (shots.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < shots.length; i += 1) {
      intervals.push(shots[i]!.tMs - shots[i - 1]!.tMs);
    }
    const meanInt = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const varInt =
      intervals.reduce((a, b) => a + (b - meanInt) * (b - meanInt), 0) / intervals.length;
    intervalStdDevMs = Number(Math.sqrt(varInt).toFixed(2));

    const angles = shots.map((s) => s.angle);
    const meanAng = angles.reduce((a, b) => a + b, 0) / angles.length;
    const varAng =
      angles.reduce((a, b) => a + (b - meanAng) * (b - meanAng), 0) / angles.length;
    angleStdDev = Number(Math.sqrt(varAng).toFixed(4));
  }

  const angleUniformityDetected = shots.length >= 15 && angleStdDev <= 0.03;
  // Hold-to-fire in the client naturally produces constant fireRateMs intervals (intervalStdDevMs ≈ 0);
  // only flag robotic cadence when paired with high accuracy (>= 80%) or locked aim (angle uniformity).
  const roboticCadenceDetected =
    shots.length >= 15 &&
    intervalStdDevMs <= 8 &&
    (accuracyPct >= 80 || angleUniformityDetected);

  if (sim.score !== reportedScore) {
    return rejectOceanHunter(
      reportedScore,
      sim.shotsFired,
      `REJECTED: server replay score (${sim.score}) does not match client reportedScore (${reportedScore}).`,
      {
        replayedScore: sim.score,
        reportedScore,
        shotsFired: sim.shotsFired,
        shotsHit: sim.shotsHit,
        bossesDefeated: sim.bossesDefeated,
        accuracyPct,
        shotsPerMinute,
        intervalStdDevMs,
        angleStdDev,
        roboticCadenceDetected,
        angleUniformityDetected,
      },
    );
  }

  const defaultIdx = Math.max(0, config.entryFeeOptions.indexOf(config.defaultEntryFee));
  const resolvedTargetScore = config.targetScoreByFee[defaultIdx] ?? config.targetScoreByFee[2];
  const outcome: 'WIN' | 'LOSS' = sim.score >= resolvedTargetScore ? 'WIN' : 'LOSS';
  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome,
    validatedScore: sim.score,
    reportedScore,
    movesCount: sim.shotsFired,
    notes: 'SERVER_VERIFIED: deterministic replay matched client input log.',
    payloadSummary: {
      shotsFired: sim.shotsFired,
      shotsHit: sim.shotsHit,
      fishCapturedBySpecies: sim.fishCapturedBySpecies,
      bossesDefeated: sim.bossesDefeated,
      maxCombo: sim.maxCombo,
      jellyZaps: sim.jellyZaps,
      inkAbsorbed: sim.inkAbsorbed,
      levelReached: sim.getCurrentLevel(),
      accuracyPct,
      shotsPerMinute,
      intervalStdDevMs,
      angleStdDev,
      roboticCadenceDetected,
      angleUniformityDetected,
    },
  };
}
