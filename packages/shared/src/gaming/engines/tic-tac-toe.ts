import { createSeededRng } from '../rng.js';
import type {
  CanonicalDifficulty,
  GameEngineCatalogSeed,
  GameValidationOutcome,
} from '../types.js';

export type TicTacToeMark = 'X' | 'O';
export type TicTacToeAiLevel = 'easy' | 'medium' | 'hard';
export type TicTacToeCell = TicTacToeMark | null;

export interface TicTacToeConfig {
  aiLevel: TicTacToeAiLevel;
  playerMark: TicTacToeMark;
  firstTurn: 'player' | 'computer';
  boardSize: 3;
}

export interface TicTacToeSubmissionPayload {
  playerMoves: number[];
  reportedScore: number;
  elapsedSeconds: number;
}

export const TIC_TAC_TOE_ENGINE_VERSION = '1.0.0';

export const TIC_TAC_TOE_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'tic-tac-toe',
  slug: 'tic-tac-toe',
  name: 'Tic-Tac-Toe vs AI',
  categorySlug: 'board',
  description:
    'Turn-based 3x3 strategy game against a transparent Easy, Medium, or Minimax Hard computer opponent with full move verification.',
  instructions:
    'Place three matching marks horizontally, vertically, or diagonally before the computer opponent completes a line. Difficulty strictly adjusts computer strategy without affecting outcomes secretly.',
  accessibilityInfo:
    'Full keyboard tab grid navigation, large high-contrast X/O marks, screen-reader cell coordinates, and reduced-motion friendly feedback.',
  displayOrder: 5,
  supportedDifficulties: ['easy', 'medium', 'hard'],
  engineVersion: TIC_TAC_TOE_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export const TIC_TAC_TOE_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, TicTacToeConfig> = {
  easy: { aiLevel: 'easy', playerMark: 'X', firstTurn: 'player', boardSize: 3 },
  medium: { aiLevel: 'medium', playerMark: 'X', firstTurn: 'player', boardSize: 3 },
  hard: { aiLevel: 'hard', playerMark: 'X', firstTurn: 'player', boardSize: 3 },
  expert: { aiLevel: 'hard', playerMark: 'X', firstTurn: 'computer', boardSize: 3 },
};

export function sanitizeTicTacToeConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty,
): TicTacToeConfig {
  const preset = TIC_TAC_TOE_DIFFICULTY_PRESETS[difficulty];
  if (!raw || typeof raw !== 'object') return { ...preset };
  const aiLevel =
    raw.aiLevel === 'easy' || raw.aiLevel === 'medium' || raw.aiLevel === 'hard'
      ? raw.aiLevel
      : preset.aiLevel;
  const playerMark = raw.playerMark === 'X' || raw.playerMark === 'O' ? raw.playerMark : preset.playerMark;
  const firstTurn =
    raw.firstTurn === 'player' || raw.firstTurn === 'computer'
      ? raw.firstTurn
      : preset.firstTurn;
  return {
    aiLevel,
    playerMark,
    firstTurn,
    boardSize: 3,
  };
}

const WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkTicTacToeWinner(board: readonly TicTacToeCell[]): {
  winner: TicTacToeMark | null;
  line: [number, number, number] | null;
  isDraw: boolean;
} {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { winner: mark, line, isDraw: false };
    }
  }
  const isDraw = board.every((cell) => cell !== null);
  return { winner: null, line: null, isDraw };
}

function findImmediateWinningMove(
  board: readonly TicTacToeCell[],
  mark: TicTacToeMark,
): number | null {
  for (let i = 0; i < 9; i += 1) {
    if (board[i] !== null) continue;
    const copy = [...board];
    copy[i] = mark;
    if (checkTicTacToeWinner(copy).winner === mark) {
      return i;
    }
  }
  return null;
}

function minimaxScore(
  board: TicTacToeCell[],
  depth: number,
  isMaximizing: boolean,
  aiMark: TicTacToeMark,
  playerMark: TicTacToeMark,
): number {
  const { winner, isDraw } = checkTicTacToeWinner(board);
  if (winner === aiMark) return 10 - depth;
  if (winner === playerMark) return depth - 10;
  if (isDraw) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i += 1) {
      if (board[i] !== null) continue;
      board[i] = aiMark;
      best = Math.max(best, minimaxScore(board, depth + 1, false, aiMark, playerMark));
      board[i] = null;
    }
    return best;
  }
  let best = Infinity;
  for (let i = 0; i < 9; i += 1) {
    if (board[i] !== null) continue;
    board[i] = playerMark;
    best = Math.min(best, minimaxScore(board, depth + 1, true, aiMark, playerMark));
    board[i] = null;
  }
  return best;
}

export function chooseTicTacToeAiMove(
  board: readonly TicTacToeCell[],
  aiMark: TicTacToeMark,
  aiLevel: TicTacToeAiLevel,
  rng: () => number,
): number | null {
  const legal: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    if (board[i] === null) legal.push(i);
  }
  if (legal.length === 0) return null;
  const playerMark: TicTacToeMark = aiMark === 'X' ? 'O' : 'X';

  if (aiLevel === 'easy') {
    return legal[Math.floor(rng() * legal.length)]!;
  }

  if (aiLevel === 'medium') {
    const winMove = findImmediateWinningMove(board, aiMark);
    if (winMove !== null) return winMove;
    const blockMove = findImmediateWinningMove(board, playerMark);
    if (blockMove !== null) return blockMove;
    if (board[4] === null) return 4;
    const corners = [0, 2, 6, 8].filter((c) => board[c] === null);
    if (corners.length > 0) return corners[Math.floor(rng() * corners.length)]!;
    return legal[Math.floor(rng() * legal.length)]!;
  }

  // Hard: optimal Minimax strategy
  let bestVal = -Infinity;
  let bestMove = legal[0]!;
  const working = [...board];
  for (const idx of legal) {
    working[idx] = aiMark;
    const val = minimaxScore(working, 0, false, aiMark, playerMark);
    working[idx] = null;
    if (val > bestVal) {
      bestVal = val;
      bestMove = idx;
    }
  }
  return bestMove;
}

export function validateAndScoreTicTacToe(
  seed: string,
  config: TicTacToeConfig,
  submission: TicTacToeSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const rng = createSeededRng(`${seed}:ttt-ai`);
  const board: TicTacToeCell[] = Array.from({ length: 9 }, () => null);
  const aiMark: TicTacToeMark = config.playerMark === 'X' ? 'O' : 'X';

  if (config.firstTurn === 'computer') {
    const firstAiMove = chooseTicTacToeAiMove(board, aiMark, config.aiLevel, rng);
    if (firstAiMove !== null) {
      board[firstAiMove] = aiMark;
    }
  }

  let playerTurns = 0;
  for (let i = 0; i < submission.playerMoves.length; i += 1) {
    const idx = submission.playerMoves[i]!;
    const checkBefore = checkTicTacToeWinner(board);
    if (checkBefore.winner || checkBefore.isDraw) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: playerTurns,
        notes: 'Player submitted extra moves after game had already ended.',
        payloadSummary: { extraMoveIndex: i },
      };
    }

    if (!Number.isInteger(idx) || idx < 0 || idx > 8 || board[idx] !== null) {
      return {
        valid: false,
        validationStatus: 'REJECTED',
        outcome: 'LOSS',
        validatedScore: 0,
        reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
        movesCount: playerTurns,
        notes: `Illegal Tic-Tac-Toe move to cell ${idx} on turn ${i + 1}.`,
        payloadSummary: { cell: idx, turn: i + 1 },
      };
    }

    board[idx] = config.playerMark;
    playerTurns += 1;

    const afterPlayer = checkTicTacToeWinner(board);
    if (!afterPlayer.winner && !afterPlayer.isDraw) {
      const aiMove = chooseTicTacToeAiMove(board, aiMark, config.aiLevel, rng);
      if (aiMove !== null) {
        board[aiMove] = aiMark;
      }
    }
  }

  const finalCheck = checkTicTacToeWinner(board);
  const difficultyMultiplier =
    config.aiLevel === 'hard' ? 3 : config.aiLevel === 'medium' ? 2 : 1;

  let outcome: 'WIN' | 'DRAW' | 'LOSS' | 'COMPLETED' = 'COMPLETED';
  let validatedScore = 25;
  if (finalCheck.winner === config.playerMark) {
    outcome = 'WIN';
    validatedScore = (300 + (5 - Math.min(5, playerTurns)) * 40) * difficultyMultiplier;
  } else if (finalCheck.isDraw) {
    outcome = 'DRAW';
    validatedScore = 100 * difficultyMultiplier;
  } else if (finalCheck.winner === aiMark) {
    outcome = 'LOSS';
    validatedScore = 20;
  }

  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome,
    validatedScore,
    reportedScore: Math.max(0, Math.trunc(submission.reportedScore)),
    movesCount: playerTurns,
    notes: `Tic-Tac-Toe match (${config.aiLevel} AI) replayed identically on server (${outcome}).`,
    payloadSummary: {
      aiLevel: config.aiLevel,
      playerMark: config.playerMark,
      outcome,
      playerTurns,
      elapsedSeconds: authoritativeElapsedSeconds,
    },
  };
}
