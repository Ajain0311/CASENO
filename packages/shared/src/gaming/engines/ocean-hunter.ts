import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';

export const OCEAN_HUNTER_ENGINE_VERSION = '1.0.0';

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
  entryFee: number;
  targetScore: number;
  winPayoutMultiplier: number;
  maxPayoutPerSession: number;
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
  comboMultiplierCap: number;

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
  entryFee: 50,
  targetScore: 1000,
  winPayoutMultiplier: 2,
  maxPayoutPerSession: 500,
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
  comboMultiplierCap: 3,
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
    'Aim with your mouse or touch anywhere on the reef to fire. Switch cannon power (1x–3x) for tougher species, build capture combos, and defeat the Boss before time runs out. Strictly free-play practice mode.',
  accessibilityInfo:
    'Supports mouse, touch, keyboard aim/fire (Arrow keys + Space), pause/resume (P), fullscreen toggle (F), and low-graphics mode for older devices.',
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

  return {
    gameMode:
      src.gameMode === 'FREE_PRACTICE' || src.gameMode === 'COMPETITIVE'
        ? src.gameMode
        : preset.gameMode,
    entryFee: clampInt(src.entryFee, 0, 10000, preset.entryFee),
    targetScore: clampInt(src.targetScore, 100, 100000, preset.targetScore),
    winPayoutMultiplier: Number(
      clampNumber(src.winPayoutMultiplier, 1, 10, preset.winPayoutMultiplier).toFixed(2),
    ),
    maxPayoutPerSession: clampInt(src.maxPayoutPerSession, 0, 100000, preset.maxPayoutPerSession),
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
    comboMultiplierCap: clampInt(src.comboMultiplierCap, 1, 10, preset.comboMultiplierCap),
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
  shotsFired: number;
  shotsHit: number;
  fishCapturedBySpecies: Record<string, number>;
  bossesDefeated: number;
  maxCombo: number;
  levelReached: number;
  durationSeconds: number;
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

export function validateAndScoreOceanHunter(
  _seed: string,
  config: OceanHunterConfig,
  payload: OceanHunterSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const reportedScore = Number.isFinite(payload.reportedScore) ? Math.max(0, Math.round(payload.reportedScore)) : 0;
  const shotsFired = Number.isFinite(payload.shotsFired) ? Math.max(0, Math.round(payload.shotsFired)) : 0;
  const shotsHit = Number.isFinite(payload.shotsHit) ? Math.max(0, Math.round(payload.shotsHit)) : 0;
  const bossesDefeated = Number.isFinite(payload.bossesDefeated)
    ? Math.max(0, Math.round(payload.bossesDefeated))
    : 0;
  const levelReached = Number.isFinite(payload.levelReached)
    ? Math.max(1, Math.min(config.maxLevels, Math.round(payload.levelReached)))
    : 1;
  const maxCombo = Number.isFinite(payload.maxCombo) ? Math.max(1, Math.round(payload.maxCombo)) : 1;

  const speciesMap = new Map(config.fishSpecies.map((s) => [s.id, s]));
  const rawCaptures =
    payload.fishCapturedBySpecies && typeof payload.fishCapturedBySpecies === 'object'
      ? payload.fishCapturedBySpecies
      : {};

  let totalFishCaptured = 0;
  let baseSpeciesScore = 0;
  let unknownSpeciesDetected = false;

  for (const [speciesId, countRaw] of Object.entries(rawCaptures)) {
    const count = typeof countRaw === 'number' && Number.isFinite(countRaw) ? Math.max(0, Math.round(countRaw)) : 0;
    const species = speciesMap.get(speciesId);
    if (!species) {
      if (count > 0) unknownSpeciesDetected = true;
      continue;
    }
    totalFishCaptured += count;
    baseSpeciesScore += count * species.scoreValue;
  }

  const effectiveElapsed = Math.max(1, Math.min(authoritativeElapsedSeconds, config.sessionDurationSeconds + 15));
  const maxAllowedShots = Math.ceil((config.maxShotsPerMinute / 60) * effectiveElapsed) + 15;
  const maxAllowedBosses = config.bossEnabled
    ? Math.ceil(effectiveElapsed / Math.max(15, config.bossSpawnIntervalSeconds)) + 1
    : 0;

  if (unknownSpeciesDetected || shotsHit > shotsFired || shotsFired > maxAllowedShots || bossesDefeated > maxAllowedBosses) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'COMPLETED',
      validatedScore: 0,
      reportedScore,
      movesCount: shotsFired,
      notes: 'Ocean Hunter submission failed authoritative rate, species, or boss bounds verification.',
      payloadSummary: {
        shotsFired,
        shotsHit,
        totalFishCaptured,
        bossesDefeated,
        levelReached,
      },
    };
  }

  const bossScore = bossesDefeated * config.bossScoreValue;
  const maxPossibleComboScore = Math.round(
    (baseSpeciesScore + bossScore) * Math.min(config.comboMultiplierCap, Math.max(1, maxCombo)),
  );
  const clampedValidatedScore = Math.min(reportedScore, maxPossibleComboScore);

  const isSuspiciousScore = reportedScore > maxPossibleComboScore * 1.1;
  const outcome: 'WIN' | 'LOSS' =
    !isSuspiciousScore && clampedValidatedScore >= config.targetScore ? 'WIN' : 'LOSS';

  return {
    valid: !isSuspiciousScore,
    validationStatus: isSuspiciousScore ? 'FLAGGED' : 'VERIFIED',
    outcome,
    validatedScore: isSuspiciousScore ? maxPossibleComboScore : clampedValidatedScore,
    reportedScore,
    movesCount: shotsFired,
    notes: isSuspiciousScore
      ? 'Ocean Hunter score clamped to authoritative combo and capture ceiling.'
      : 'Ocean Hunter session verified within authoritative bounds.',
    payloadSummary: {
      shotsFired,
      shotsHit,
      totalFishCaptured,
      bossesDefeated,
      maxCombo,
      levelReached,
      baseSpeciesScore,
      bossScore,
    },
  };
}
