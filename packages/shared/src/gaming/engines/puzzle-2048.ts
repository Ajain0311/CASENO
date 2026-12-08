import { createSeededRng } from '../rng.js';
import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export type Direction2048 = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface Puzzle2048Config {
  gridSize: 4 | 5 | 6;
  targetTile: 512 | 1024 | 2048 | 4096;
  initialTileCount: 2 | 3;
  allowContinueAfterTarget: boolean;
}

export interface Puzzle2048State {
  board: number[][];
  score: number;
  maxTile: number;
  moves: number;
  won: boolean;
  gameOver: boolean;
}

export interface Puzzle2048SubmissionPayload {
  moves: Direction2048[];
  reportedScore: number;
  elapsedSeconds: number;
}

export const PUZZLE_2048_ENGINE_VERSION = '1.0.0';

export const PUZZLE_2048_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'puzzle-2048',
  slug: 'puzzle-2048',
  name: '2048 Number Merge',
  categorySlug: 'puzzle',
  description:
    'Deterministic seeded 2048 tile-merging puzzle supporting 4x4, 5x5, and 6x6 grids with full server-side move replay.',
  instructions:
    'Use Arrow Keys, WASD, touch swipes, or on-screen directional buttons to slide all tiles. Matching adjacent tiles merge into their double value. Reach the target tile before the grid runs out of legal merges.',
  accessibilityInfo:
    'Keyboard arrow/WASD navigation, mobile touch swipes, accessible directional controls, and high-contrast numbered tiles.',
  displayOrder: 2,
  supportedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  engineVersion: PUZZLE_2048_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export const PUZZLE_2048_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, Puzzle2048Config> = {
  easy: { gridSize: 5, targetTile: 1024, initialTileCount: 2, allowContinueAfterTarget: true },
  medium: { gridSize: 4, targetTile: 2048, initialTileCount: 2, allowContinueAfterTarget: true },
  hard: { gridSize: 4, targetTile: 4096, initialTileCount: 2, allowContinueAfterTarget: false },
  expert: { gridSize: 4, targetTile: 4096, initialTileCount: 3, allowContinueAfterTarget: false },
};

export function sanitizePuzzle2048Config(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): Puzzle2048Config {
  const preset = PUZZLE_2048_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const gridSize =
    raw.gridSize === 4 || raw.gridSize === 5 || raw.gridSize === 6
      ? raw.gridSize
      : preset.gridSize;
  const targetTile =
    raw.targetTile === 512 ||
    raw.targetTile === 1024 ||
    raw.targetTile === 2048 ||
    raw.targetTile === 4096
      ? raw.targetTile
      : preset.targetTile;
  const initialTileCount =
    raw.initialTileCount === 2 || raw.initialTileCount === 3
      ? raw.initialTileCount
      : preset.initialTileCount;
  return {
    gridSize,
    targetTile,
    initialTileCount,
    allowContinueAfterTarget:
      typeof raw.allowContinueAfterTarget === 'boolean'
        ? raw.allowContinueAfterTarget
        : preset.allowContinueAfterTarget,
  };
}

function emptyBoard(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function cloneBoard(board: number[][]): number[][] {
  return board.map((row) => [...row]);
}

function spawnTile(board: number[][], rng: () => number): boolean {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board.length; c += 1) {
      if (board[r]![c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return false;
  const idx = Math.floor(rng() * empty.length);
  const [row, col] = empty[idx]!;
  board[row]![col] = rng() < 0.9 ? 2 : 4;
  return true;
}

export function has2048MovesRemaining(board: number[][]): boolean {
  const size = board.length;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const val = board[r]![c]!;
      if (val === 0) return true;
      if (r + 1 < size && board[r + 1]![c] === val) return true;
      if (c + 1 < size && board[r]![c + 1] === val) return true;
    }
  }
  return false;
}

function getMaxTile(board: number[][]): number {
  let max = 0;
  for (const row of board) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}

function compressAndMergeLine(line: number[]): {
  line: number[];
  gained: number;
  changed: boolean;
} {
  const compact = line.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i += 1) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const val = compact[i]! * 2;
      merged.push(val);
      gained += val;
      i += 1;
    } else {
      merged.push(compact[i]!);
    }
  }
  while (merged.length < line.length) {
    merged.push(0);
  }
  const changed = merged.some((v, idx) => v !== line[idx]);
  return { line: merged, gained, changed };
}

export function create2048SessionRunner(seed: string, config: Puzzle2048Config) {
  const rng = createSeededRng(seed);
  const board = emptyBoard(config.gridSize);
  for (let i = 0; i < config.initialTileCount; i += 1) {
    spawnTile(board, rng);
  }

  let state: Puzzle2048State = {
    board,
    score: 0,
    maxTile: getMaxTile(board),
    moves: 0,
    won: false,
    gameOver: !has2048MovesRemaining(board),
  };

  function step(direction: Direction2048): {
    changed: boolean;
    state: Puzzle2048State;
  } {
    if (state.gameOver) return { changed: false, state };
    const size = config.gridSize;
    const next = cloneBoard(state.board);
    let anyChanged = false;
    let gained = 0;

    for (let idx = 0; idx < size; idx += 1) {
      const line: number[] = [];
      for (let k = 0; k < size; k += 1) {
        if (direction === 'LEFT') line.push(next[idx]![k]!);
        else if (direction === 'RIGHT') line.push(next[idx]![size - 1 - k]!);
        else if (direction === 'UP') line.push(next[k]![idx]!);
        else line.push(next[size - 1 - k]![idx]!);
      }
      const res = compressAndMergeLine(line);
      if (res.changed) anyChanged = true;
      gained += res.gained;
      for (let k = 0; k < size; k += 1) {
        const val = res.line[k]!;
        if (direction === 'LEFT') next[idx]![k] = val;
        else if (direction === 'RIGHT') next[idx]![size - 1 - k] = val;
        else if (direction === 'UP') next[k]![idx] = val;
        else next[size - 1 - k]![idx] = val;
      }
    }

    if (!anyChanged) {
      return { changed: false, state };
    }

    spawnTile(next, rng);
    const maxTile = getMaxTile(next);
    const won = state.won || maxTile >= config.targetTile;
    const reachedStop = won && !config.allowContinueAfterTarget;
    const gameOver = reachedStop || !has2048MovesRemaining(next);

    state = {
      board: next,
      score: state.score + gained,
      maxTile,
      moves: state.moves + 1,
      won,
      gameOver,
    };

    return { changed: true, state };
  }

  return {
    getState: (): Puzzle2048State => ({
      ...state,
      board: cloneBoard(state.board),
    }),
    step,
  };
}

export function validateAndScorePuzzle2048(
  seed: string,
  config: Puzzle2048Config,
  submission: Puzzle2048SubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const runner = create2048SessionRunner(seed, config);

  for (let i = 0; i < submission.moves.length; i += 1) {
    const dir = submission.moves[i]!;
    const res = runner.step(dir);
    if (!res.changed) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: submission.moves.length,
        notes: `Move ${i + 1} (${dir}) produced no board change during replay.`,
        payloadSummary: { failedMoveIndex: i + 1, direction: dir },
      };
    }
  }

  const finalState = runner.getState();
  const outcome = finalState.won ? 'WIN' : 'COMPLETED';

  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome,
    validatedScore: finalState.score,
    reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
    movesCount: finalState.moves,
    notes: finalState.won
      ? `Target tile ${config.targetTile} achieved and verified via deterministic replay.`
      : `2048 session replayed cleanly (highest tile: ${finalState.maxTile}).`,
    payloadSummary: {
      gridSize: config.gridSize,
      targetTile: config.targetTile,
      maxTile: finalState.maxTile,
      won: finalState.won,
      gameOver: finalState.gameOver,
      moves: finalState.moves,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
