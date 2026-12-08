import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export type BrickLayoutStyle = 'classic' | 'fortress' | 'pyramid' | 'tunnel';

export interface BrickBreakerConfig {
  ballSpeed: number; // px/sec (logical 480x360 world)
  paddleWidth: number;
  lives: number;
  brickLayout: BrickLayoutStyle;
  levelCount: number;
}

export interface BrickTemplate {
  row: number;
  col: number;
  hp: number;
}

export interface BrickBreakerSubmissionPayload {
  bricksBroken: number;
  levelsCleared: number;
  livesRemaining: number;
  reportedScore: number;
  elapsedSeconds: number;
  endReason: 'VICTORY' | 'OUT_OF_LIVES' | 'USER_ENDED';
}

export const BRICK_BREAKER_ENGINE_VERSION = '1.0.0';

export const BRICK_BREAKER_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'brick-breaker',
  slug: 'brick-breaker',
  name: 'Brick Breaker Arcade',
  categorySlug: 'arcade',
  description:
    'Multi-level HTML5 Canvas Brick Breaker game with configurable paddle size, ball speed, brick layouts, and responsive keyboard/touch controls.',
  instructions:
    'Move the paddle using Left/Right Arrow keys, A/D keys, mouse pointer, or touch drag to bounce the ball and clear every brick in each level before losing all lives.',
  accessibilityInfo:
    'Keyboard arrow/A-D paddle control, touch/mouse drag, pause/resume toggle, mute toggle, and high-contrast brick states.',
  displayOrder: 6,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: BRICK_BREAKER_ENGINE_VERSION,
  validationMode: 'BOUNDED_ARCADE',
};

export const BRICK_BREAKER_DIFFICULTY_PRESETS: Record<
  CanonicalDifficulty,
  BrickBreakerConfig
> = {
  easy: { ballSpeed: 260, paddleWidth: 112, lives: 5, brickLayout: 'classic', levelCount: 2 },
  medium: { ballSpeed: 330, paddleWidth: 92, lives: 3, brickLayout: 'pyramid', levelCount: 3 },
  hard: { ballSpeed: 400, paddleWidth: 78, lives: 3, brickLayout: 'fortress', levelCount: 3 },
  expert: { ballSpeed: 470, paddleWidth: 66, lives: 2, brickLayout: 'tunnel', levelCount: 4 },
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isInteger(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeBrickBreakerConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): BrickBreakerConfig {
  const preset = BRICK_BREAKER_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const brickLayout =
    raw.brickLayout === 'classic' ||
    raw.brickLayout === 'fortress' ||
    raw.brickLayout === 'pyramid' ||
    raw.brickLayout === 'tunnel'
      ? raw.brickLayout
      : preset.brickLayout;
  return {
    ballSpeed: clampInt(raw.ballSpeed, 200, 620, preset.ballSpeed),
    paddleWidth: clampInt(raw.paddleWidth, 56, 160, preset.paddleWidth),
    lives: clampInt(raw.lives, 1, 5, preset.lives),
    brickLayout,
    levelCount: clampInt(raw.levelCount, 1, 5, preset.levelCount),
  };
}

export function generateBrickLevelBricks(
  layout: BrickLayoutStyle,
  levelIndex: number,
): BrickTemplate[] {
  const rows = Math.min(6, 4 + Math.floor(levelIndex / 2));
  const cols = 8;
  const bricks: BrickTemplate[] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (layout === 'pyramid' && (c < r || c >= cols - r)) continue;
      if (layout === 'tunnel' && r >= 1 && r <= rows - 2 && c >= 3 && c <= 4) continue;
      const isArmored =
        (layout === 'fortress' && r === rows - 1) || (levelIndex >= 2 && r === 0);
      bricks.push({ row: r, col: c, hp: isArmored ? 2 : 1 });
    }
  }
  return bricks;
}

export function validateAndScoreBrickBreaker(
  config: BrickBreakerConfig,
  submission: BrickBreakerSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  let maxBricks = 0;
  let maxBrickPoints = 0;
  for (let lvl = 0; lvl < config.levelCount; lvl += 1) {
    const levelBricks = generateBrickLevelBricks(config.brickLayout, lvl);
    maxBricks += levelBricks.length;
    for (const b of levelBricks) {
      maxBrickPoints += b.hp * 25;
    }
  }

  const bricksBroken = Math.max(0, Math.trunc(submission.bricksBroken));
  const levelsCleared = Math.max(0, Math.trunc(submission.levelsCleared));
  const livesRemaining = Math.max(0, Math.trunc(submission.livesRemaining));
  const reportedScore = Math.max(0, Math.trunc(submission.reportedScore));

  if (
    bricksBroken > maxBricks ||
    levelsCleared > config.levelCount ||
    livesRemaining > config.lives
  ) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: bricksBroken,
      notes: 'Brick Breaker counts exceed configured levels, bricks, or life limits.',
      payloadSummary: { bricksBroken, maxBricks, levelsCleared, livesRemaining },
    };
  }

  const maxAllowedScore = maxBrickPoints + levelsCleared * 250 + livesRemaining * 100;
  if (reportedScore > maxAllowedScore) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: bricksBroken,
      notes: 'Reported Brick Breaker score exceeds theoretical maximum for configured levels.',
      payloadSummary: { reportedScore, maxAllowedScore },
    };
  }

  if (levelsCleared > 0 && authoritativeElapsedSeconds + 5 < levelsCleared * 4) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: bricksBroken,
      notes: 'Level completion time is implausible relative to server elapsed timestamps.',
      payloadSummary: { levelsCleared, authoritativeElapsedSeconds },
    };
  }

  const canonicalScore = Math.min(
    reportedScore,
    bricksBroken * 50 + levelsCleared * 250 + livesRemaining * 100,
  );

  return {
    valid: true,
    validationStatus: 'CLIENT_REPORTED',
    outcome: submission.endReason === 'VICTORY' ? 'WIN' : 'COMPLETED',
    validatedScore: canonicalScore,
    reportedScore,
    movesCount: bricksBroken,
    notes: 'Real-time Canvas Brick Breaker run passed bounded brick, life, duration, and ceiling checks (CLIENT_REPORTED).',
    payloadSummary: {
      bricksBroken,
      levelsCleared,
      livesRemaining,
      endReason: submission.endReason,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
