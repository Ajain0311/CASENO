import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface TicTacToePlusConfig extends TickConfigBase {
  /** Maximum iterative-deepening depth of the house opponent (plies). */
  aiDepth: number;
  /** Hard cap on searched positions per house move (keeps replay cheap). */
  aiNodeCap: number;
  /** House "thinking" pause before it moves (ms). */
  aiThinkMs: number;
}

export const TTT_PLUS_YOU = 1;
export const TTT_PLUS_HOUSE = 2;
/** Small-board status value for a full board with no winner. */
export const TTT_PLUS_TIED = 3;
const YOU = TTT_PLUS_YOU;
const HOUSE = TTT_PLUS_HOUSE;
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
/** Lines through each of the 9 positions. */
const LINES_AT: number[][] = Array.from({ length: 9 }, (_, p) => LINES.filter((l) => l.includes(p)).map((l) => LINES.indexOf(l)));
const POS_WEIGHT = [3, 2, 3, 2, 4, 2, 3, 2, 3];
const WIN_SCORE = 1_000_000;
const RESULT_PAUSE_MS = 2400;

export type TttPlusPhase = 'you' | 'house' | 'result';
export type TttPlusResult = 'win' | 'draw' | 'loss';

export const TTT_PLUS_POINTS = {
  win: 1000,
  perBoardWon: 100,
  speedMax: 200,
  speedPerSecond: 2,
  draw: 350,
  lossPerBoard: 60,
} as const;

interface Undo {
  cell: number;
  small: number;
  forced: number;
}

/**
 * Tic-Tac-Toe Plus ("ultimate" noughts and crosses): nine small boards inside a big one. The cell
 * you play inside a small board sends your opponent to the matching small board. Win three small
 * boards in a row to win the game. Input: a = 0, x = board * 9 + cell (0..80).
 */
export class TicTacToePlusSim extends TickSimBase {
  cells = new Int8Array(81);
  /** Per small board: 0 open, 1 you, 2 house, 3 tied. */
  small = new Int8Array(9);
  filled = new Int8Array(9);
  /** Small board the side to move must play in, or -1 for free choice. */
  forced = -1;
  phase: TttPlusPhase = 'you';
  turnMs = 0;
  gameMs = 0;
  gameIndex = 0;
  youStarted = true;
  lastCell = -1;
  winLine: number[] = [];
  lastResult: TttPlusResult | null = null;
  lastGain = 0;
  wins = 0;
  draws = 0;
  losses = 0;
  private resultMs = 0;
  private nodes = 0;
  private aborted = false;
  private readonly stack: Undo[] = [];
  /** Cached heuristic value of each open small board from YOU's view. */
  private readonly local = new Int32Array(9);
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: TicTacToePlusConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:tic-tac-toe-plus`);
    this.youStarted = this.rng() < 0.5;
    this.startGame();
  }

  private startGame(): void {
    this.cells.fill(0);
    this.small.fill(0);
    this.filled.fill(0);
    this.local.fill(0);
    this.stack.length = 0;
    this.forced = -1;
    this.lastCell = -1;
    this.winLine = [];
    this.gameMs = 0;
    this.turnMs = 0;
    if (this.gameIndex > 0) this.youStarted = !this.youStarted;
    this.phase = this.youStarted ? 'you' : 'house';
    this.emit('newgame', this.gameIndex);
  }

  /** Is `cell` (0..80) a legal move for the side to move? */
  isLegal(cell: number): boolean {
    if (cell < 0 || cell > 80 || this.cells[cell] !== 0) return false;
    const b = Math.floor(cell / 9);
    if (this.small[b] !== 0) return false;
    return this.forced < 0 || this.forced === b;
  }

  /** Small boards the side to move may play in. */
  activeBoards(): number[] {
    if (this.forced >= 0 && this.small[this.forced] === 0) return [this.forced];
    const out: number[] = [];
    for (let b = 0; b < 9; b += 1) if (this.small[b] === 0) out.push(b);
    return out;
  }

  legalMoves(): number[] {
    const out: number[] = [];
    for (const b of this.activeBoards()) {
      for (let c = 0; c < 9; c += 1) if (this.cells[b * 9 + c] === 0) out.push(b * 9 + c);
    }
    return out;
  }

  private smallStatus(b: number): number {
    const base = b * 9;
    for (const l of LINES) {
      const v = this.cells[base + l[0]!]!;
      if (v !== 0 && v === this.cells[base + l[1]!] && v === this.cells[base + l[2]!]) return v;
    }
    return this.filled[b]! >= 9 ? TTT_PLUS_TIED : 0;
  }

  private localValue(b: number): number {
    const base = b * 9;
    let s = 0;
    for (const l of LINES) {
      let y = 0;
      let h = 0;
      for (const p of l) {
        const v = this.cells[base + p]!;
        if (v === YOU) y += 1;
        else if (v === HOUSE) h += 1;
      }
      if (h === 0 && y > 0) s += y === 2 ? 6 : 1;
      else if (y === 0 && h > 0) s -= h === 2 ? 6 : 1;
    }
    return s;
  }

  private place(cell: number, side: number): void {
    const b = Math.floor(cell / 9);
    this.stack.push({ cell, small: this.small[b]!, forced: this.forced });
    this.cells[cell] = side;
    this.filled[b] = this.filled[b]! + 1;
    this.small[b] = this.smallStatus(b);
    this.local[b] = this.small[b] === 0 ? this.localValue(b) : 0;
    const next = cell % 9;
    this.forced = this.small[next] === 0 ? next : -1;
  }

  private unplace(): void {
    const u = this.stack.pop()!;
    const b = Math.floor(u.cell / 9);
    this.cells[u.cell] = 0;
    this.filled[b] = this.filled[b]! - 1;
    this.small[b] = u.small;
    this.local[b] = u.small === 0 ? this.localValue(b) : 0;
    this.forced = u.forced;
  }

  /** Macro line won by `side` through small board `b`, or null. */
  private macroLine(b: number, side: number): number[] | null {
    for (const li of LINES_AT[b]!) {
      const l = LINES[li]!;
      if (this.small[l[0]!] === side && this.small[l[1]!] === side && this.small[l[2]!] === side) return l;
    }
    return null;
  }

  private evaluate(side: number): number {
    let s = 0;
    for (let b = 0; b < 9; b += 1) {
      const st = this.small[b]!;
      if (st === YOU) s += 40 * POS_WEIGHT[b]!;
      else if (st === HOUSE) s -= 40 * POS_WEIGHT[b]!;
      else if (st === 0) s += this.local[b]! * POS_WEIGHT[b]!;
    }
    for (const l of LINES) {
      let y = 0;
      let h = 0;
      let dead = false;
      for (const p of l) {
        const v = this.small[p]!;
        if (v === YOU) y += 1;
        else if (v === HOUSE) h += 1;
        else if (v === TTT_PLUS_TIED) dead = true;
      }
      if (dead) continue;
      if (h === 0 && y > 0) s += y === 2 ? 220 : 30;
      else if (y === 0 && h > 0) s -= h === 2 ? 220 : 30;
    }
    // Sending the opponent to a free choice is a concession.
    if (this.forced < 0) s += side === YOU ? 25 : -25;
    return side === YOU ? s : -s;
  }

  private negamax(depth: number, alpha: number, beta: number, side: number): number {
    this.nodes += 1;
    if (this.nodes >= this.cfg.aiNodeCap) {
      this.aborted = true;
      return 0;
    }
    if (depth <= 0) return this.evaluate(side);
    const moves = this.legalMoves();
    if (moves.length === 0) return 0;
    let best = -Infinity;
    for (const m of moves) {
      this.place(m, side);
      const b = Math.floor(m / 9);
      const v = this.small[b] === side && this.macroLine(b, side) ? WIN_SCORE + depth : -this.negamax(depth - 1, -beta, -alpha, 3 - side);
      this.unplace();
      if (this.aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  private houseMove(): number {
    const moves = this.legalMoves();
    if (moves.length === 0) return -1;
    if (this.stack.length <= 1) return moves[Math.floor(this.rng() * moves.length)]!;
    this.nodes = 0;
    this.aborted = false;
    let chosen: number[] = [moves[0]!];
    for (let depth = 1; depth <= this.cfg.aiDepth; depth += 1) {
      let best = -Infinity;
      let picks: number[] = [];
      for (const m of moves) {
        this.place(m, HOUSE);
        const b = Math.floor(m / 9);
        const v =
          this.small[b] === HOUSE && this.macroLine(b, HOUSE)
            ? WIN_SCORE + 100
            : -this.negamax(depth - 1, -Infinity, -(best - 1), YOU);
        this.unplace();
        if (this.aborted) break;
        if (v > best) {
          best = v;
          picks = [m];
        } else if (v === best) picks.push(m);
      }
      if (this.aborted) break;
      chosen = picks;
      if (best >= WIN_SCORE) break;
    }
    this.aborted = false;
    return chosen[Math.floor(this.rng() * chosen.length)]!;
  }

  input(a: number, x: number): void {
    if (this.over || a !== 0 || this.phase !== 'you' || !this.isLegal(x)) return;
    this.apply(x, YOU);
  }

  private apply(cell: number, side: number): void {
    const b = Math.floor(cell / 9);
    const before = this.small[b];
    this.place(cell, side);
    this.lastCell = cell;
    this.emit('place', cell, 0, side);
    if (before === 0 && this.small[b] !== 0) this.emit('board', b, 0, this.small[b]);
    const line = this.small[b] === side ? this.macroLine(b, side) : null;
    if (line) {
      this.winLine = line;
      this.finishGame(side === YOU ? 'win' : 'loss');
      return;
    }
    if (this.legalMoves().length === 0) {
      this.finishGame('draw');
      return;
    }
    this.phase = side === YOU ? 'house' : 'you';
    this.turnMs = 0;
  }

  boardsWon(side: number): number {
    let n = 0;
    for (let b = 0; b < 9; b += 1) if (this.small[b] === side) n += 1;
    return n;
  }

  private finishGame(result: TttPlusResult): void {
    const P = TTT_PLUS_POINTS;
    const mine = this.boardsWon(YOU);
    let gain = 0;
    if (result === 'win') {
      this.wins += 1;
      gain = P.win + P.perBoardWon * mine + Math.max(0, P.speedMax - Math.floor(this.gameMs / 1000) * P.speedPerSecond);
    } else if (result === 'draw') {
      this.draws += 1;
      gain = P.draw + P.perBoardWon * mine;
    } else {
      this.losses += 1;
      gain = P.lossPerBoard * mine;
    }
    this.score += gain;
    this.lastGain = gain;
    this.lastResult = result;
    this.phase = 'result';
    this.resultMs = RESULT_PAUSE_MS;
    this.emit(result, this.lastCell, 0, gain);
  }

  protected override update(ms: number): void {
    if (this.phase === 'result') {
      this.resultMs -= ms;
      if (this.resultMs <= 0) {
        this.gameIndex += 1;
        this.startGame();
      }
      return;
    }
    this.gameMs += ms;
    this.turnMs += ms;
    if (this.phase === 'house' && this.turnMs >= this.cfg.aiThinkMs) {
      const m = this.houseMove();
      if (m < 0) this.finishGame('draw');
      else this.apply(m, HOUSE);
    }
  }

  /** Bot helper: does playing `cell` win its small board for `side`? */
  winsSmall(cell: number, side: number): boolean {
    if (this.cells[cell] !== 0) return false;
    const b = Math.floor(cell / 9);
    this.place(cell, side);
    const w = this.small[b] === side;
    this.unplace();
    return w;
  }

  /** Bot helper: after `side` plays `cell`, can the opponent immediately win a small board? */
  givesSmallWin(cell: number, side: number): boolean {
    this.place(cell, side);
    let bad = false;
    for (const m of this.legalMoves()) {
      if (this.winsSmall(m, 3 - side)) {
        bad = true;
        break;
      }
    }
    this.unplace();
    return bad;
  }

  summary(): Record<string, unknown> {
    return { games: this.wins + this.draws + this.losses, wins: this.wins, draws: this.draws, losses: this.losses };
  }
}

export const TIC_TAC_TOE_PLUS = defineTickGame<TicTacToePlusConfig, TicTacToePlusSim>({
  meta: {
    id: 'tic-tac-toe-plus',
    name: 'Tic-Tac-Toe Plus',
    category: 'strategy',
    description:
      'Noughts and crosses with a twist: nine small boards inside one big board. Every move decides where your opponent must play next. Win three small boards in a row to take the game.',
    instructions:
      'Place your cross in any glowing small board. The square you choose sends the house to the matching small board (if that board is finished, it may play anywhere). Three in a row wins a small board; three small boards in a row wins the game. Win = 1000 + 100 per small board + up to 200 speed bonus; draw = 350 + 100 per board; loss = 60 per board you won. Games repeat until the timer ends.',
    controls: 'Tap or click a square. Keyboard: arrows move, Space/Enter places.',
    displayOrder: 52,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 0, xMax: 80, yMax: 0 },
    session: { def: 300, min: 120, max: 600 },
    targetScoreByFee: [700, 1100, 1600, 2300],
    params: {
      aiDepth: { kind: 'int', min: 1, max: 5, def: 3, label: 'House opponent max search depth (plies)' },
      aiNodeCap: { kind: 'int', min: 200, max: 4000, def: 800, label: 'House opponent node budget per move' },
      aiThinkMs: { kind: 'int', min: 200, max: 1500, def: 650, label: 'House thinking pause (ms)' },
    },
  },
  create: (seed, cfg) => new TicTacToePlusSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'you' || sim.turnMs < 1400) return null;
    const moves = sim.legalMoves();
    if (moves.length === 0) return null;
    let best = moves[0]!;
    let bestV = -Infinity;
    for (const m of moves) {
      let v = rng() * 4;
      if (sim.winsSmall(m, YOU)) v += 20;
      if (sim.winsSmall(m, HOUSE)) v += 12;
      if (moves.length <= 9 && sim.givesSmallWin(m, YOU)) v -= 15;
      if (m % 9 === 4) v += 1.5;
      if (v > bestV) {
        bestV = v;
        best = m;
      }
    }
    return [0, best];
  },
});
