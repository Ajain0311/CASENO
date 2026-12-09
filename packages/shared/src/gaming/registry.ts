import {
  OCEAN_HUNTER_CATALOG_SEED,
  OCEAN_HUNTER_DIFFICULTY_PRESETS,
  OCEAN_HUNTER_ENGINE_VERSION,
  sanitizeOceanHunterConfig,
  validateAndScoreOceanHunter,
  type OceanHunterSubmissionPayload,
} from './engines/ocean-hunter.js';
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
  }
}
