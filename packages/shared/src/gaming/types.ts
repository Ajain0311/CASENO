export type CanonicalDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

/**
 * Supports both Phase 3–7 legacy labels ('casual' | 'standard' | 'challenge')
 * and Phase 8 transparent difficulty labels ('easy' | 'medium' | 'hard' | 'expert').
 */
export type AnyDifficultyLabel =
  | 'casual'
  | 'standard'
  | 'challenge'
  | CanonicalDifficulty;

export const CANONICAL_DIFFICULTIES: readonly CanonicalDifficulty[] = [
  'easy',
  'medium',
  'hard',
  'expert',
] as const;

export function normalizeDifficultyLabel(
  difficulty: string | undefined | null,
): CanonicalDifficulty {
  switch (difficulty) {
    case 'casual':
    case 'easy':
      return 'easy';
    case 'standard':
    case 'medium':
      return 'medium';
    case 'challenge':
    case 'hard':
      return 'hard';
    case 'expert':
      return 'expert';
    default:
      return 'medium';
  }
}

import type { TickGameId } from './tick/ids.js';

export type LegacyGameEngineId = 'ocean-hunter' | 'nova-raid' | 'disc-duel' | 'fruit-catch' | 'brick-blitz';
export type GameEngineId = LegacyGameEngineId | TickGameId;

export const RETIRED_GAME_ENGINE_SLUGS = [
  'solitaire',
  'puzzle-2048',
  'snake',
  'memory-match',
  'tic-tac-toe',
  'brick-breaker',
] as const;

export type GameValidationMode = 'DETERMINISTIC_REPLAY' | 'BOUNDED_ARCADE';

export type GameSessionStatus =
  | 'CREATED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'ABANDONED'
  | 'EXPIRED'
  | 'INVALIDATED';

export type GameScoreValidationStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'CLIENT_REPORTED'
  | 'FLAGGED'
  | 'REJECTED';

export type GameOutcome = 'WIN' | 'LOSS' | 'DRAW' | 'COMPLETED';

export const ALLOWED_GAME_SESSION_TRANSITIONS: Record<
  GameSessionStatus,
  readonly GameSessionStatus[]
> = {
  CREATED: ['ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED', 'EXPIRED', 'INVALIDATED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'ABANDONED', 'EXPIRED', 'INVALIDATED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'ABANDONED', 'EXPIRED', 'INVALIDATED'],
  COMPLETED: [],
  ABANDONED: [],
  EXPIRED: [],
  INVALIDATED: [],
};

export function isTerminalGameSessionStatus(status: GameSessionStatus): boolean {
  return ALLOWED_GAME_SESSION_TRANSITIONS[status].length === 0;
}

export interface GameValidationOutcome {
  valid: boolean;
  validationStatus: GameScoreValidationStatus;
  outcome: GameOutcome;
  validatedScore: number;
  reportedScore: number;
  movesCount: number | null;
  notes: string;
  payloadSummary: Record<string, unknown>;
}

export interface GameEngineCatalogSeed {
  engineKey: GameEngineId;
  slug: GameEngineId;
  name: string;
  categorySlug: string;
  description: string;
  instructions: string;
  accessibilityInfo: string;
  displayOrder: number;
  supportedDifficulties: readonly CanonicalDifficulty[];
  engineVersion: string;
  validationMode: GameValidationMode;
}
