import type { CanonicalDifficulty } from '@caseno/shared/gaming/types';

export interface GameEngineProps {
  seed: string;
  difficulty: CanonicalDifficulty;
  configSnapshot: Record<string, unknown>;
  paused: boolean;
  muted: boolean;
  fullscreen?: boolean;
  reducedMotion?: boolean;
  onScoreChange: (score: number) => void;
  onComplete: (payload: Record<string, unknown>) => void;
}
