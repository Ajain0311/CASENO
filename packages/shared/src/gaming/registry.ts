import {
  OCEAN_HUNTER_CATALOG_SEED,
  OCEAN_HUNTER_DIFFICULTY_PRESETS,
  OCEAN_HUNTER_ENGINE_VERSION,
  sanitizeOceanHunterConfig,
  validateAndScoreOceanHunter,
  type OceanHunterSubmissionPayload,
} from './engines/ocean-hunter.js';
import {
  NOVA_RAID_CATALOG_SEED,
  NOVA_RAID_DIFFICULTY_PRESETS,
  NOVA_RAID_ENGINE_VERSION,
  sanitizeNovaRaidConfig,
  validateAndScoreNovaRaid,
  type NovaRaidSubmissionPayload,
} from './engines/nova-raid.js';
import {
  DISC_DUEL_CATALOG_SEED,
  DISC_DUEL_DIFFICULTY_PRESETS,
  DISC_DUEL_ENGINE_VERSION,
  sanitizeDiscDuelConfig,
  validateAndScoreDiscDuel,
  type DiscDuelSubmissionPayload,
} from './engines/disc-duel.js';
import {
  FRUIT_CATCH_CATALOG_SEED,
  FRUIT_CATCH_DIFFICULTY_PRESETS,
  FRUIT_CATCH_ENGINE_VERSION,
  sanitizeFruitCatchConfig,
  validateAndScoreFruitCatch,
} from './engines/fruit-catch.js';
import {
  BRICK_BLITZ_CATALOG_SEED,
  BRICK_BLITZ_DIFFICULTY_PRESETS,
  BRICK_BLITZ_ENGINE_VERSION,
  sanitizeBrickBlitzConfig,
  validateAndScoreBrickBlitz,
} from './engines/brick-blitz.js';
import type { PaddleSubmissionPayload } from './engines/paddle-common.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameEngineId,
  type GameValidationOutcome,
} from './types.js';

export interface RegisteredGameEngineSpec {
  seed: GameEngineCatalogSeed;
  engineVersion: string;
  difficultyPresets: Record<CanonicalDifficulty, Record<string, unknown>>;
  sanitizeConfig: (
    raw: Record<string, unknown> | undefined | null,
    difficulty: CanonicalDifficulty,
  ) => Record<string, unknown>;
}

export const GAME_ENGINE_REGISTRY: Record<GameEngineId, RegisteredGameEngineSpec> = {
  'ocean-hunter': {
    seed: OCEAN_HUNTER_CATALOG_SEED,
    engineVersion: OCEAN_HUNTER_ENGINE_VERSION,
    difficultyPresets: OCEAN_HUNTER_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeOceanHunterConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'nova-raid': {
    seed: NOVA_RAID_CATALOG_SEED,
    engineVersion: NOVA_RAID_ENGINE_VERSION,
    difficultyPresets: NOVA_RAID_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeNovaRaidConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'disc-duel': {
    seed: DISC_DUEL_CATALOG_SEED,
    engineVersion: DISC_DUEL_ENGINE_VERSION,
    difficultyPresets: DISC_DUEL_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeDiscDuelConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'fruit-catch': {
    seed: FRUIT_CATCH_CATALOG_SEED,
    engineVersion: FRUIT_CATCH_ENGINE_VERSION,
    difficultyPresets: FRUIT_CATCH_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeFruitCatchConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'brick-blitz': {
    seed: BRICK_BLITZ_CATALOG_SEED,
    engineVersion: BRICK_BLITZ_ENGINE_VERSION,
    difficultyPresets: BRICK_BLITZ_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeBrickBlitzConfig(raw, diff) as unknown as Record<string, unknown>,
  },
};

export const REGISTERED_GAME_SEEDS: readonly GameEngineCatalogSeed[] = Object.values(
  GAME_ENGINE_REGISTRY,
).map((entry) => entry.seed);

export function isRegisteredGameEngine(
  engineKey: string | null | undefined,
): engineKey is GameEngineId {
  return Boolean(engineKey && engineKey in GAME_ENGINE_REGISTRY);
}

export function getRegisteredGameEngine(
  engineKey: string | null | undefined,
): RegisteredGameEngineSpec | null {
  if (!isRegisteredGameEngine(engineKey)) return null;
  return GAME_ENGINE_REGISTRY[engineKey];
}

export function resolveEffectiveEngineConfig(
  engineKey: GameEngineId,
  rawConfig: Record<string, unknown> | undefined | null,
  difficulty: string | undefined | null,
): Record<string, unknown> {
  const canonicalDifficulty = normalizeDifficultyLabel(difficulty);
  return GAME_ENGINE_REGISTRY[engineKey].sanitizeConfig(rawConfig, canonicalDifficulty);
}

export function validateAndScoreSession(params: {
  engineKey: GameEngineId;
  seed: string;
  difficulty: string;
  configSnapshot: Record<string, unknown>;
  payload: Record<string, unknown>;
  authoritativeElapsedSeconds: number;
}): GameValidationOutcome {
  const diff = normalizeDifficultyLabel(params.difficulty);
  switch (params.engineKey) {
    case 'ocean-hunter':
      return validateAndScoreOceanHunter(
        params.seed,
        sanitizeOceanHunterConfig(params.configSnapshot, diff),
        params.payload as unknown as OceanHunterSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'nova-raid':
      return validateAndScoreNovaRaid(
        params.seed,
        sanitizeNovaRaidConfig(params.configSnapshot, diff),
        params.payload as unknown as NovaRaidSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'disc-duel':
      return validateAndScoreDiscDuel(
        params.seed,
        sanitizeDiscDuelConfig(params.configSnapshot, diff),
        params.payload as unknown as DiscDuelSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'fruit-catch':
      return validateAndScoreFruitCatch(
        params.seed,
        sanitizeFruitCatchConfig(params.configSnapshot, diff),
        params.payload as unknown as PaddleSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'brick-blitz':
      return validateAndScoreBrickBlitz(
        params.seed,
        sanitizeBrickBlitzConfig(params.configSnapshot, diff),
        params.payload as unknown as PaddleSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
  }
}
