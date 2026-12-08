import {
  BRICK_BREAKER_CATALOG_SEED,
  BRICK_BREAKER_DIFFICULTY_PRESETS,
  BRICK_BREAKER_ENGINE_VERSION,
  sanitizeBrickBreakerConfig,
  validateAndScoreBrickBreaker,
  type BrickBreakerSubmissionPayload,
} from './engines/brick-breaker.js';
import {
  MEMORY_MATCH_CATALOG_SEED,
  MEMORY_MATCH_DIFFICULTY_PRESETS,
  MEMORY_MATCH_ENGINE_VERSION,
  sanitizeMemoryMatchConfig,
  validateAndScoreMemoryMatch,
  type MemoryMatchSubmissionPayload,
} from './engines/memory-match.js';
import {
  PUZZLE_2048_CATALOG_SEED,
  PUZZLE_2048_DIFFICULTY_PRESETS,
  PUZZLE_2048_ENGINE_VERSION,
  sanitizePuzzle2048Config,
  validateAndScorePuzzle2048,
  type Puzzle2048SubmissionPayload,
} from './engines/puzzle-2048.js';
import {
  SNAKE_CATALOG_SEED,
  SNAKE_DIFFICULTY_PRESETS,
  SNAKE_ENGINE_VERSION,
  sanitizeSnakeConfig,
  validateAndScoreSnake,
  type SnakeSubmissionPayload,
} from './engines/snake.js';
import {
  SOLITAIRE_CATALOG_SEED,
  SOLITAIRE_DIFFICULTY_PRESETS,
  SOLITAIRE_ENGINE_VERSION,
  sanitizeSolitaireConfig,
  validateAndScoreSolitaire,
  type SolitaireSubmissionPayload,
} from './engines/solitaire.js';
import {
  TIC_TAC_TOE_CATALOG_SEED,
  TIC_TAC_TOE_DIFFICULTY_PRESETS,
  TIC_TAC_TOE_ENGINE_VERSION,
  sanitizeTicTacToeConfig,
  validateAndScoreTicTacToe,
  type TicTacToeSubmissionPayload,
} from './engines/tic-tac-toe.js';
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
  solitaire: {
    seed: SOLITAIRE_CATALOG_SEED,
    engineVersion: SOLITAIRE_ENGINE_VERSION,
    difficultyPresets: SOLITAIRE_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeSolitaireConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'puzzle-2048': {
    seed: PUZZLE_2048_CATALOG_SEED,
    engineVersion: PUZZLE_2048_ENGINE_VERSION,
    difficultyPresets: PUZZLE_2048_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizePuzzle2048Config(raw, diff) as unknown as Record<string, unknown>,
  },
  snake: {
    seed: SNAKE_CATALOG_SEED,
    engineVersion: SNAKE_ENGINE_VERSION,
    difficultyPresets: SNAKE_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeSnakeConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'memory-match': {
    seed: MEMORY_MATCH_CATALOG_SEED,
    engineVersion: MEMORY_MATCH_ENGINE_VERSION,
    difficultyPresets: MEMORY_MATCH_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeMemoryMatchConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'tic-tac-toe': {
    seed: TIC_TAC_TOE_CATALOG_SEED,
    engineVersion: TIC_TAC_TOE_ENGINE_VERSION,
    difficultyPresets: TIC_TAC_TOE_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeTicTacToeConfig(raw, diff) as unknown as Record<string, unknown>,
  },
  'brick-breaker': {
    seed: BRICK_BREAKER_CATALOG_SEED,
    engineVersion: BRICK_BREAKER_ENGINE_VERSION,
    difficultyPresets: BRICK_BREAKER_DIFFICULTY_PRESETS as unknown as Record<
      CanonicalDifficulty,
      Record<string, unknown>
    >,
    sanitizeConfig: (raw, diff) =>
      sanitizeBrickBreakerConfig(raw, diff) as unknown as Record<string, unknown>,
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
    case 'solitaire':
      return validateAndScoreSolitaire(
        params.seed,
        sanitizeSolitaireConfig(params.configSnapshot, diff),
        params.payload as unknown as SolitaireSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'puzzle-2048':
      return validateAndScorePuzzle2048(
        params.seed,
        sanitizePuzzle2048Config(params.configSnapshot, diff),
        params.payload as unknown as Puzzle2048SubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'snake':
      return validateAndScoreSnake(
        sanitizeSnakeConfig(params.configSnapshot, diff),
        params.payload as unknown as SnakeSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'memory-match':
      return validateAndScoreMemoryMatch(
        params.seed,
        sanitizeMemoryMatchConfig(params.configSnapshot, diff),
        params.payload as unknown as MemoryMatchSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'tic-tac-toe':
      return validateAndScoreTicTacToe(
        params.seed,
        sanitizeTicTacToeConfig(params.configSnapshot, diff),
        params.payload as unknown as TicTacToeSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
    case 'brick-breaker':
      return validateAndScoreBrickBreaker(
        sanitizeBrickBreakerConfig(params.configSnapshot, diff),
        params.payload as unknown as BrickBreakerSubmissionPayload,
        params.authoritativeElapsedSeconds,
      );
  }
}
