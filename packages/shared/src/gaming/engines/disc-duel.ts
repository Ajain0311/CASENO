import { createSeededRng } from '../rng.js';
import {
  clampInt,
  clampNumber,
  pickBool,
  resolveDefaultTargetScore,
  sanitizeCompetitiveFields,
  type CompetitiveConfigFields,
} from '../competitive.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';

export const DISC_DUEL_ENGINE_VERSION = '1.0.0';
export const DISC_BOARD_SIZE = 8;
export const DISC_CELLS = 64;
export const PLAYER_DISC = 1;
export const AI_DISC = -1;

export interface DiscDuelConfig extends CompetitiveConfigFields {
  sessionDurationSeconds: number;
  /** Search depth of the built-in opponent (identical for every player). */
  aiDepth: number;
  showLegalMoves: boolean;
  soundEffectsEnabled: boolean;
  masterVolume: number;
}

const BASE_CONFIG: DiscDuelConfig = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  targetScoreByFee: [2000, 2600, 3200, 3800],
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  walletSettlementEnabled: false,
  sessionDurationSeconds: 600,
  aiDepth: 3,
  showLegalMoves: true,
  soundEffectsEnabled: true,
  masterVolume: 0.7,
};

export const DISC_DUEL_DIFFICULTY_PRESETS: Record<CanonicalDifficulty, DiscDuelConfig> = {
  easy: { ...BASE_CONFIG },
  medium: { ...BASE_CONFIG },
  hard: { ...BASE_CONFIG },
  expert: { ...BASE_CONFIG },
};

export const DISC_DUEL_CATALOG_SEED: GameEngineCatalogSeed = {
  engineKey: 'disc-duel',
  slug: 'disc-duel',
  name: 'Disc Duel',
  categorySlug: 'strategy',
  description:
    'A flip-and-capture strategy duel on an 8x8 board. Outflank the house opponent, grab the corners and finish with a bigger lead than the goal.',
  instructions:
    'You play dark discs and move first. Place a disc so it traps opponent discs in a straight line and flips them. Finish the game with enough lead to reach the goal score. Leaving a game unfinished scores zero.',
  accessibilityInfo:
    'Fully playable with mouse, touch or keyboard (Tab to a cell, Enter to place). Legal moves are highlighted.',
  displayOrder: 3,
  supportedDifficulties: ['medium'],
  engineVersion: DISC_DUEL_ENGINE_VERSION,
  validationMode: 'DETERMINISTIC_REPLAY',
};

export function sanitizeDiscDuelConfig(
  raw: Record<string, unknown> | undefined | null,
  difficulty: CanonicalDifficulty | string = 'medium',
): DiscDuelConfig {
  const preset = DISC_DUEL_DIFFICULTY_PRESETS[normalizeDifficultyLabel(difficulty)];
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...sanitizeCompetitiveFields(src, preset),
    sessionDurationSeconds: clampInt(src.sessionDurationSeconds, 60, 1800, preset.sessionDurationSeconds),
    aiDepth: clampInt(src.aiDepth, 1, 5, preset.aiDepth),
    showLegalMoves: pickBool(src.showLegalMoves, preset.showLegalMoves),
    soundEffectsEnabled: pickBool(src.soundEffectsEnabled, preset.soundEffectsEnabled),
    masterVolume: Number(clampNumber(src.masterVolume, 0, 1, preset.masterVolume).toFixed(2)),
  };
}

// ---------------------------------------------------------------- board rules

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

const WEIGHTS: readonly number[] = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, -1, -1, -1, -1, -2, 10,
  5, -2, -1, -1, -1, -1, -2, 5,
  5, -2, -1, -1, -1, -1, -2, 5,
  10, -2, -1, -1, -1, -1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

export type DiscBoard = Int8Array;

export function initialDiscBoard(): DiscBoard {
  const b = new Int8Array(DISC_CELLS);
  b[3 * 8 + 3] = AI_DISC;
  b[3 * 8 + 4] = PLAYER_DISC;
  b[4 * 8 + 3] = PLAYER_DISC;
  b[4 * 8 + 4] = AI_DISC;
  return b;
}

/** Cells that would be flipped if `side` placed a disc at `cell` (empty array when illegal). */
export function flipsFor(board: DiscBoard, side: number, cell: number): number[] {
  if (cell < 0 || cell >= DISC_CELLS || board[cell] !== 0) return [];
  const r0 = Math.floor(cell / 8);
  const c0 = cell % 8;
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === -side) {
      line.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === side) {
      out.push(...line);
    }
  }
  return out;
}

export function legalMoves(board: DiscBoard, side: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < DISC_CELLS; i += 1) {
    if (board[i] === 0 && flipsFor(board, side, i).length > 0) out.push(i);
  }
  return out;
}

function placed(board: DiscBoard, side: number, cell: number): DiscBoard {
  const next = board.slice();
  const flips = flipsFor(board, side, cell);
  next[cell] = side;
  for (const f of flips) next[f] = side;
  return next;
}

export function countDiscs(board: DiscBoard): { player: number; ai: number } {
  let p = 0;
  let a = 0;
  for (let i = 0; i < DISC_CELLS; i += 1) {
    if (board[i] === PLAYER_DISC) p += 1;
    else if (board[i] === AI_DISC) a += 1;
  }
  return { player: p, ai: a };
}

/** Score shown for any board position: 100 per own disc minus 60 per opponent disc. */
export function discScore(player: number, ai: number): number {
  return Math.max(0, 100 * player - 60 * ai);
}

const INF = 1_000_000;

function evaluate(board: DiscBoard, side: number): number {
  let s = 0;
  for (let i = 0; i < DISC_CELLS; i += 1) s += board[i]! * side * WEIGHTS[i]!;
  const mob = legalMoves(board, side).length - legalMoves(board, -side).length;
  return s + mob * 6;
}

function negamax(board: DiscBoard, depth: number, alpha: number, beta: number, side: number): number {
  const moves = legalMoves(board, side);
  if (moves.length === 0) {
    if (legalMoves(board, -side).length === 0) {
      const c = countDiscs(board);
      const diff = (side === PLAYER_DISC ? c.player - c.ai : c.ai - c.player) * 1000;
      return diff;
    }
    return depth <= 0 ? evaluate(board, side) : -negamax(board, depth - 1, -beta, -alpha, -side);
  }
  if (depth <= 0) return evaluate(board, side);
  let best = -INF;
  for (const m of moves) {
    const v = -negamax(placed(board, side, m), depth - 1, -beta, -alpha, -side);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export interface DiscAiMove {
  cell: number;
  flips: number[];
}

export interface DiscMoveResult {
  ok: boolean;
  flips: number[];
  aiMoves: DiscAiMove[];
  passes: Array<'player' | 'ai'>;
  over: boolean;
}

export class DiscDuelGame {
  board: DiscBoard = initialDiscBoard();
  over = false;
  turn: 'player' | 'ai' = 'player';
  moveCount = 0;
  private readonly rng: () => number;

  constructor(
    seed: string,
    private readonly aiDepth: number,
  ) {
    this.rng = createSeededRng(`${seed}:disc-ai`);
  }

  counts(): { player: number; ai: number } {
    return countDiscs(this.board);
  }

  playerLegalMoves(): number[] {
    return this.over ? [] : legalMoves(this.board, PLAYER_DISC);
  }

  /** Score of the finished game (0 when the game is not finished: forfeits never win). */
  finalScore(): number {
    if (!this.over) return 0;
    const c = this.counts();
    return discScore(c.player, c.ai);
  }

  private chooseAiMove(): number {
    const moves = legalMoves(this.board, AI_DISC);
    let bestVal = -INF;
    let best: number[] = [];
    for (const m of moves) {
      const v = -negamax(placed(this.board, AI_DISC, m), this.aiDepth - 1, -INF, INF, PLAYER_DISC);
      if (v > bestVal) {
        bestVal = v;
        best = [m];
      } else if (v === bestVal) {
        best.push(m);
      }
    }
    const pick = Math.floor(this.rng() * best.length);
    return best[pick] ?? moves[0]!;
  }

  playerMove(cell: number): DiscMoveResult {
    const result: DiscMoveResult = { ok: false, flips: [], aiMoves: [], passes: [], over: this.over };
    if (this.over || this.turn !== 'player') return result;
    const flips = flipsFor(this.board, PLAYER_DISC, cell);
    if (flips.length === 0) return result;
    this.board = placed(this.board, PLAYER_DISC, cell);
    this.moveCount += 1;
    this.turn = 'ai';
    result.ok = true;
    result.flips = flips;

    for (;;) {
      if (this.turn === 'player') {
        if (legalMoves(this.board, PLAYER_DISC).length > 0) break;
        if (legalMoves(this.board, AI_DISC).length === 0) {
          this.over = true;
          break;
        }
        result.passes.push('player');
        this.turn = 'ai';
      } else {
        if (legalMoves(this.board, AI_DISC).length > 0) {
          const cellAi = this.chooseAiMove();
          const aiFlips = flipsFor(this.board, AI_DISC, cellAi);
          this.board = placed(this.board, AI_DISC, cellAi);
          result.aiMoves.push({ cell: cellAi, flips: aiFlips });
          this.turn = 'player';
        } else {
          if (legalMoves(this.board, PLAYER_DISC).length === 0) {
            this.over = true;
            break;
          }
          result.passes.push('ai');
          this.turn = 'player';
        }
      }
    }
    result.over = this.over;
    return result;
  }
}

// ---------------------------------------------------------------- validation

export interface DiscDuelMoveInput {
  tMs: number;
  cell: number;
}

export interface DiscDuelSubmissionPayload {
  reportedScore: number;
  durationSeconds: number;
  moves: DiscDuelMoveInput[];
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

function reject(reportedScore: number, moves: number, notes: string): GameValidationOutcome {
  return {
    valid: false,
    validationStatus: 'REJECTED',
    outcome: 'LOSS',
    validatedScore: 0,
    reportedScore,
    movesCount: moves,
    notes,
    payloadSummary: {},
  };
}

export function validateAndScoreDiscDuel(
  seed: string,
  config: DiscDuelConfig,
  payload: DiscDuelSubmissionPayload,
  authoritativeElapsedSeconds: number,
): GameValidationOutcome {
  const reportedScore = Number.isFinite(payload.reportedScore)
    ? Math.max(0, Math.round(payload.reportedScore))
    : -1;
  const durationSeconds = Number.isFinite(payload.durationSeconds)
    ? Math.round(payload.durationSeconds)
    : -1;
  if (reportedScore < 0 || durationSeconds < 0) {
    return reject(0, 0, 'REJECTED: invalid negative score or duration.');
  }
  if (
    durationSeconds > authoritativeElapsedSeconds + 15 ||
    durationSeconds > config.sessionDurationSeconds + 15
  ) {
    return reject(
      reportedScore,
      0,
      `REJECTED: timing anomaly (claimed ${durationSeconds}s vs authoritative ${authoritativeElapsedSeconds}s).`,
    );
  }
  const moves = Array.isArray(payload.moves) ? payload.moves : [];
  if (moves.length > 40) return reject(reportedScore, moves.length, 'REJECTED: too many moves.');

  const maxMs = config.sessionDurationSeconds * 1000 + 250;
  let prev = -1;
  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i]!;
    if (
      !Number.isInteger(m.cell) ||
      !Number.isFinite(m.tMs) ||
      m.tMs < 0 ||
      m.tMs > maxMs ||
      m.tMs < prev ||
      (i > 0 && m.tMs - prev < 100)
    ) {
      return reject(reportedScore, moves.length, `REJECTED: invalid move timing at index ${i}.`);
    }
    prev = m.tMs;
  }

  const game = new DiscDuelGame(seed, config.aiDepth);
  for (let i = 0; i < moves.length; i += 1) {
    const r = game.playerMove(moves[i]!.cell);
    if (!r.ok) {
      return reject(reportedScore, moves.length, `REJECTED: illegal move at index ${i}.`);
    }
  }

  const counts = game.counts();
  const finalScore = game.finalScore();
  // Think-time telemetry (logged for monitoring; never changes the verified score).
  const gaps: number[] = [];
  for (let i = 1; i < moves.length; i += 1) gaps.push(moves[i]!.tMs - moves[i - 1]!.tMs);
  const avgThinkMs = gaps.length > 0 ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 0;
  const roboticCadenceDetected = moves.length >= 15 && avgThinkMs < 450;
  const summary = {
    finished: game.over,
    playerDiscs: counts.player,
    aiDiscs: counts.ai,
    moves: moves.length,
    avgThinkMs,
    roboticCadenceDetected,
  };

  if (finalScore !== reportedScore) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: moves.length,
      notes: `REJECTED: server replay score (${finalScore}) does not match client reportedScore (${reportedScore}).`,
      payloadSummary: summary,
    };
  }

  const target = resolveDefaultTargetScore(config);
  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: game.over && finalScore >= target ? 'WIN' : 'LOSS',
    validatedScore: finalScore,
    reportedScore,
    movesCount: moves.length,
    notes: game.over
      ? 'SERVER_VERIFIED: deterministic replay matched client move log.'
      : 'SERVER_VERIFIED: game left unfinished (forfeit scores zero).',
    payloadSummary: summary,
  };
}
