import { createSeededRng } from '../rng.js';
import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export interface GridPoint {
  x: number;
  y: number;
}

export interface SnakeConfig {
  gridWidth: number;
  gridHeight: number;
  initialSpeedMs: number;
  minSpeedMs: number;
  progressiveSpeed: boolean;
  obstaclesEnabled: boolean;
  obstacleCount: number;
}

export interface SnakeSubmissionPayload {
  foodsEaten: number;
  maxLength: number;
  ticksSurvived: number;
  reportedScore: number;
  elapsedSeconds: number;
  endReason: 'WALL' | 'SELF' | 'OBSTACLE' | 'VICTORY' | 'USER_ENDED';
}

export const SNAKE_ENGINE_VERSION = '1.0.0';

export const SNAKE_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'snake',
  slug: 'snake',
  name: 'Neon Snake Arcade',
  categorySlug: 'arcade',
  description:
    'Responsive HTML5 Canvas Snake arcade game with progressive speed scaling, seeded obstacles, and keyboard/mobile D-pad controls.',
  instructions:
    'Steer the snake with Arrow Keys, WASD, touch swipes, or on-screen directional controls to collect energy pods. Avoid walls, obstacles, and colliding with your own body.',
  accessibilityInfo:
    'Supports Arrow/WASD keyboard input, Pause/Resume toggle, mobile D-pad buttons, and reduced-motion friendly step visuals.',
  displayOrder: 3,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: SNAKE_ENGINE_VERSION,
  validationMode: 'BOUNDED_ARCADE',
};

export const SNAKE_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, SnakeConfig> = {
  easy: {
    gridWidth: 16,
    gridHeight: 16,
    initialSpeedMs: 170,
    minSpeedMs: 105,
    progressiveSpeed: true,
    obstaclesEnabled: false,
    obstacleCount: 0,
  },
  medium: {
    gridWidth: 18,
    gridHeight: 18,
    initialSpeedMs: 135,
    minSpeedMs: 80,
    progressiveSpeed: true,
    obstaclesEnabled: false,
    obstacleCount: 0,
  },
  hard: {
    gridWidth: 20,
    gridHeight: 20,
    initialSpeedMs: 110,
    minSpeedMs: 65,
    progressiveSpeed: true,
    obstaclesEnabled: true,
    obstacleCount: 6,
  },
  expert: {
    gridWidth: 22,
    gridHeight: 22,
    initialSpeedMs: 90,
    minSpeedMs: 55,
    progressiveSpeed: true,
    obstaclesEnabled: true,
    obstacleCount: 12,
  },
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isInteger(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeSnakeConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): SnakeConfig {
  const preset = SNAKE_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const initialSpeedMs = clampInt(raw.initialSpeedMs, 70, 260, preset.initialSpeedMs);
  const minSpeedMs = Math.min(
    initialSpeedMs,
    clampInt(raw.minSpeedMs, 45, 180, preset.minSpeedMs),
  );
  const obstaclesEnabled =
    typeof raw.obstaclesEnabled === 'boolean'
      ? raw.obstaclesEnabled
      : preset.obstaclesEnabled;
  return {
    gridWidth: clampInt(raw.gridWidth, 12, 32, preset.gridWidth),
    gridHeight: clampInt(raw.gridHeight, 12, 32, preset.gridHeight),
    initialSpeedMs,
    minSpeedMs,
    progressiveSpeed:
      typeof raw.progressiveSpeed === 'boolean'
        ? raw.progressiveSpeed
        : preset.progressiveSpeed,
    obstaclesEnabled,
    obstacleCount: obstaclesEnabled
      ? clampInt(raw.obstacleCount, 0, 24, preset.obstacleCount)
      : 0,
  };
}

export function generateSnakeObstacles(
  seed: string,
  config: SnakeConfig,
  safeCenter: GridPoint,
): GridPoint[] {
  if (!config.obstaclesEnabled || config.obstacleCount <= 0) return [];
  const rng = createSeededRng(`${seed}:snake-obstacles`);
  const obstacles: GridPoint[] = [];
  const used = new Set<string>();

  // Keep a safe spawn corridor horizontally around starting snake
  for (let dx = -4; dx <= 4; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      used.add(`${safeCenter.x + dx},${safeCenter.y + dy}`);
    }
  }

  let guard = 0;
  while (obstacles.length < config.obstacleCount && guard < 500) {
    guard += 1;
    const x = 1 + Math.floor(rng() * Math.max(1, config.gridWidth - 2));
    const y = 1 + Math.floor(rng() * Math.max(1, config.gridHeight - 2));
    const key = `${x},${y}`;
    if (!used.has(key)) {
      used.add(key);
      obstacles.push({ x, y });
    }
  }
  return obstacles;
}

export function computeSnakeStepIntervalMs(
  foodsEaten: number,
  config: SnakeConfig,
): number {
  if (!config.progressiveSpeed) return config.initialSpeedMs;
  const reduction = foodsEaten * 3;
  return Math.max(config.minSpeedMs, config.initialSpeedMs - reduction);
}

/**
 * Bounded validation for real-time Canvas Snake gameplay.
 * Real-time arcade scores are explicitly marked CLIENT_REPORTED when plausible,
 * or REJECTED if physically/mathematically impossible.
 */
export function validateAndScoreSnake(
  config: SnakeConfig,
  submission: SnakeSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const maxCells = config.gridWidth * config.gridHeight - config.obstacleCount;
  const maxEdibleFood = Math.max(0, maxCells - 3);
  const foods = Math.max(0, Math.trunc(submission.foodsEaten));
  const maxLength = Math.max(3, Math.trunc(submission.maxLength));
  const ticks = Math.max(0, Math.trunc(submission.ticksSurvived));
  const reportedScore = Math.max(0, Math.trunc(submission.reportedScore));

  // Verify length and score ceilings
  const expectedLength = 3 + foods;
  if (foods > maxEdibleFood || maxLength !== expectedLength) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: ticks,
      notes: 'Reported Snake food/length metrics exceed grid capacity or diverge from growth invariant.',
      payloadSummary: { foods, maxLength, expectedLength, maxEdibleFood },
    };
  }

  // Verify score formula: 10 pts per food + survival bonus (up to 1 pt per 5 ticks)
  const pointsPerFood = config.obstaclesEnabled ? 15 : 10;
  const maxAllowedScore = foods * pointsPerFood + Math.floor(ticks / 4) + 50;
  if (reportedScore > maxAllowedScore) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: ticks,
      notes: 'Reported Snake score exceeds calculated theoretical ceiling.',
      payloadSummary: { reportedScore, maxAllowedScore, foods, ticks },
    };
  }

  // Minimum time envelope check against fastest allowed speed
  const minTimePerTickSec = config.minSpeedMs / 1000;
  const impliedMinSeconds = ticks * minTimePerTickSec * 0.75;
  if (
    ticks > 20 &&
    authoritativeElapsedSeconds + 5 < impliedMinSeconds
  ) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: ticks,
      notes: 'Tick count exceeds plausible duration within server timestamps.',
      payloadSummary: { ticks, authoritativeElapsedSeconds, impliedMinSeconds },
    };
  }

  const canonicalScore = Math.min(reportedScore, foods * pointsPerFood + Math.floor(ticks / 5));

  return {
    valid: true,
    validationStatus: 'CLIENT_REPORTED',
    outcome: submission.endReason === 'VICTORY' ? 'WIN' : 'COMPLETED',
    validatedScore: canonicalScore,
    reportedScore,
    movesCount: ticks,
    notes: 'Real-time arcade run passed bounded duration, grid-capacity, and score-ceiling sanity checks (CLIENT_REPORTED).',
    payloadSummary: {
      foods,
      maxLength,
      ticks,
      endReason: submission.endReason,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
