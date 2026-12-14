import {
  OCEAN_HUNTER_CATALOG_SEED,
  OCEAN_HUNTER_DIFFICULTY_PRESETS,
  OCEAN_HUNTER_ENGINE_VERSION,
  sanitizeOceanHunterConfig,
  validateAndScoreOceanHunter,
  type OceanHunterConfig,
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
import { TICK_ENGINES } from './tick/catalog.js';
import type { TickGameMeta, TickSubmissionPayload } from './tick/tick-core.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameEngineId,
  type GameValidationOutcome,
} from './types.js';

export interface EngineValidateParams {
  seed: string;
  /** Already sanitized config snapshot. */
  config: Record<string, unknown>;
  payload: Record<string, unknown>;
  authoritativeElapsedSeconds: number;
}

export interface RegisteredGameEngineSpec {
  seed: GameEngineCatalogSeed;
  engineVersion: string;
  difficultyPresets: Record<CanonicalDifficulty, Record<string, unknown>>;
  sanitizeConfig: (
    raw: Record<string, unknown> | undefined | null,
    difficulty: CanonicalDifficulty,
  ) => Record<string, unknown>;
  validate: (p: EngineValidateParams) => GameValidationOutcome;
  /** Public, non-secret round parameters returned to the client when a session starts. */
  initPayload: (configSnapshot: Record<string, unknown>) => Record<string, unknown>;
  /** Present for games on the shared tick framework (generic payload + config schema). */
  tickMeta?: TickGameMeta;
}

type AnyRecord = Record<string, unknown>;
const presets = (p: unknown) => p as Record<CanonicalDifficulty, AnyRecord>;
const paddleInit = (c: AnyRecord) => ({
  sessionDurationSeconds: c.sessionDurationSeconds,
  startLives: c.startLives,
});

const LEGACY_ENGINES: Record<string, RegisteredGameEngineSpec> = {
  'ocean-hunter': {
    seed: OCEAN_HUNTER_CATALOG_SEED,
    engineVersion: OCEAN_HUNTER_ENGINE_VERSION,
    difficultyPresets: presets(OCEAN_HUNTER_DIFFICULTY_PRESETS),
    sanitizeConfig: (raw, diff) => sanitizeOceanHunterConfig(raw, diff) as unknown as AnyRecord,
    validate: (p) =>
      validateAndScoreOceanHunter(
        p.seed,
        p.config as unknown as OceanHunterConfig,
        p.payload as unknown as OceanHunterSubmissionPayload,
        p.authoritativeElapsedSeconds,
      ),
    initPayload: (c) => {
      const cfg = c as unknown as OceanHunterConfig;
      return {
        practiceCreditsPerSession: cfg.practiceCreditsPerSession,
        sessionDurationSeconds: cfg.sessionDurationSeconds,
        maxLevels: cfg.maxLevels,
        bossEnabled: cfg.bossEnabled,
        speciesCount: Array.isArray(cfg.fishSpecies) ? cfg.fishSpecies.length : 0,
      };
    },
  },
  'nova-raid': {
    seed: NOVA_RAID_CATALOG_SEED,
    engineVersion: NOVA_RAID_ENGINE_VERSION,
    difficultyPresets: presets(NOVA_RAID_DIFFICULTY_PRESETS),
    sanitizeConfig: (raw, diff) => sanitizeNovaRaidConfig(raw, diff) as unknown as AnyRecord,
    validate: (p) =>
      validateAndScoreNovaRaid(
        p.seed,
        p.config as unknown as ReturnType<typeof sanitizeNovaRaidConfig>,
        p.payload as unknown as NovaRaidSubmissionPayload,
        p.authoritativeElapsedSeconds,
      ),
    initPayload: (c) => ({
      sessionDurationSeconds: c.sessionDurationSeconds,
      startLives: c.startLives,
      startBombs: c.startBombs,
    }),
  },
  'disc-duel': {
    seed: DISC_DUEL_CATALOG_SEED,
    engineVersion: DISC_DUEL_ENGINE_VERSION,
    difficultyPresets: presets(DISC_DUEL_DIFFICULTY_PRESETS),
    sanitizeConfig: (raw, diff) => sanitizeDiscDuelConfig(raw, diff) as unknown as AnyRecord,
    validate: (p) =>
      validateAndScoreDiscDuel(
        p.seed,
        p.config as unknown as ReturnType<typeof sanitizeDiscDuelConfig>,
        p.payload as unknown as DiscDuelSubmissionPayload,
        p.authoritativeElapsedSeconds,
      ),
    initPayload: (c) => ({
      sessionDurationSeconds: c.sessionDurationSeconds,
      aiDepth: c.aiDepth,
    }),
  },
  'fruit-catch': {
    seed: FRUIT_CATCH_CATALOG_SEED,
    engineVersion: FRUIT_CATCH_ENGINE_VERSION,
    difficultyPresets: presets(FRUIT_CATCH_DIFFICULTY_PRESETS),
    sanitizeConfig: (raw, diff) => sanitizeFruitCatchConfig(raw, diff) as unknown as AnyRecord,
    validate: (p) =>
      validateAndScoreFruitCatch(
        p.seed,
        p.config as unknown as ReturnType<typeof sanitizeFruitCatchConfig>,
        p.payload as unknown as PaddleSubmissionPayload,
        p.authoritativeElapsedSeconds,
      ),
    initPayload: paddleInit,
  },
  'brick-blitz': {
    seed: BRICK_BLITZ_CATALOG_SEED,
    engineVersion: BRICK_BLITZ_ENGINE_VERSION,
    difficultyPresets: presets(BRICK_BLITZ_DIFFICULTY_PRESETS),
    sanitizeConfig: (raw, diff) => sanitizeBrickBlitzConfig(raw, diff) as unknown as AnyRecord,
    validate: (p) =>
      validateAndScoreBrickBlitz(
        p.seed,
        p.config as unknown as ReturnType<typeof sanitizeBrickBlitzConfig>,
        p.payload as unknown as PaddleSubmissionPayload,
        p.authoritativeElapsedSeconds,
      ),
    initPayload: paddleInit,
  },
};

function tickSpecs(): Record<string, RegisteredGameEngineSpec> {
  const out: Record<string, RegisteredGameEngineSpec> = {};
  for (const [id, eng] of Object.entries(TICK_ENGINES)) {
    if (Object.prototype.hasOwnProperty.call(LEGACY_ENGINES, id)) {
      throw new Error(`Tick game id "${id}" collides with a legacy engine.`);
    }
    out[id] = {
      seed: eng.seed,
      engineVersion: eng.meta.engineVersion,
      difficultyPresets: presets(eng.presets),
      sanitizeConfig: (raw, diff) => eng.sanitize(raw, diff) as unknown as AnyRecord,
      validate: (p) =>
        eng.validate({
          seed: p.seed,
          config: p.config as never,
          payload: p.payload as unknown as TickSubmissionPayload,
          authoritativeElapsedSeconds: p.authoritativeElapsedSeconds,
        }),
      initPayload: (c) => ({ sessionDurationSeconds: c.sessionDurationSeconds }),
      tickMeta: eng.meta,
    };
  }
  return out;
}

/** Every playable engine. Legacy engines first; tick games follow in category order. */
export const GAME_ENGINE_REGISTRY: Readonly<Record<string, RegisteredGameEngineSpec>> = {
  ...LEGACY_ENGINES,
  ...tickSpecs(),
};

export const REGISTERED_GAME_SEEDS: readonly GameEngineCatalogSeed[] = Object.values(
  GAME_ENGINE_REGISTRY,
).map((entry) => entry.seed);

export function isRegisteredGameEngine(
  engineKey: string | null | undefined,
): engineKey is GameEngineId {
  return typeof engineKey === 'string' && Object.prototype.hasOwnProperty.call(GAME_ENGINE_REGISTRY, engineKey);
}

export function getRegisteredGameEngine(
  engineKey: string | null | undefined,
): RegisteredGameEngineSpec | null {
  if (!isRegisteredGameEngine(engineKey)) return null;
  return GAME_ENGINE_REGISTRY[engineKey]!;
}

export function resolveEffectiveEngineConfig(
  engineKey: GameEngineId,
  rawConfig: Record<string, unknown> | undefined | null,
  difficulty: string | undefined | null,
): Record<string, unknown> {
  const canonicalDifficulty = normalizeDifficultyLabel(difficulty);
  return GAME_ENGINE_REGISTRY[engineKey]!.sanitizeConfig(rawConfig, canonicalDifficulty);
}

export function validateAndScoreSession(params: {
  engineKey: GameEngineId;
  seed: string;
  difficulty: string;
  configSnapshot: Record<string, unknown>;
  payload: Record<string, unknown>;
  authoritativeElapsedSeconds: number;
}): GameValidationOutcome {
  const spec = GAME_ENGINE_REGISTRY[params.engineKey]!;
  const diff = normalizeDifficultyLabel(params.difficulty);
  return spec.validate({
    seed: params.seed,
    config: spec.sanitizeConfig(params.configSnapshot, diff),
    payload: params.payload,
    authoritativeElapsedSeconds: params.authoritativeElapsedSeconds,
  });
}

export function buildEngineInitPayload(
  engineKey: GameEngineId,
  configSnapshot: Record<string, unknown>,
): Record<string, unknown> {
  return GAME_ENGINE_REGISTRY[engineKey]!.initPayload(configSnapshot);
}
