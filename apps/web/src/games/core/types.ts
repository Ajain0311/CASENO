import type { CanonicalDifficulty } from '@caseno/shared/gaming/types';

export interface GameEngineProps {
  seed: string;
  difficulty: CanonicalDifficulty;
  configSnapshot: Record<string, unknown>;
  paused: boolean;
  muted: boolean;
  fullscreen?: boolean;
  reducedMotion?: boolean;
  /** Server-authorized target score for the active session (overrides default-fee target). */
  targetScore?: number;
  /** Server-authorized entry fee for the active session. */
  entryFee?: number;
  /** Increment to ask the game to end the round now and submit its result. */
  finishSignal?: number;
  onScoreChange?: (score: number) => void;
  onComplete: (payload: Record<string, unknown>) => void;
}
