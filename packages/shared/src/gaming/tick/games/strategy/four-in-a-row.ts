import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface FourInARowConfig extends TickConfigBase {
  /** Search depth (plies) of the house opponent. Identical for every player. */
  aiDepth: number;
  /** Hard cap on searched positions per opponent move (keeps server replay cheap). */
  aiNodeCap: number;
  /** Opponent "thinking" pause in ms before it drops a disc. */
  aiThinkMs: number;
}

export const FOUR_ROW_COLS = 7;
export const FOUR_ROW_ROWS = 6;
const CELLS = FOUR_ROW_COLS * FOUR_ROW_ROWS;
export const FOUR_ROW_YOU = 1;
const YOU = FOUR_ROW_YOU;
export const FOUR_ROW_HOUSE = 2;
const HOUSE = FOUR_ROW_HOUSE;
const WIN_SCORE = 100000;
const RESULT_PAUSE_MS = 2200;
const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];
const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/** Every 4-cell line on the board (69 windows), precomputed once. */
const WINDOWS: number[][] = (() => {
  const out: number[][] = [];
  for (let r = 0; r < FOUR_ROW_ROWS; r += 1) {
    for (let c = 0; c < FOUR_ROW_COLS; c += 1) {
      for (const [dr, dc] of DIRS) {
        const er = r + dr * 3;
        const ec = c + dc * 3;
        if (er < 0 || er >= FOUR_ROW_ROWS || ec < 0 || ec >= FOUR_ROW_COLS) continue;
        out.push([0, 1, 2, 3].map((k) => (r + dr * k) * FOUR_ROW_COLS + (c + dc * k)));
      }
    }
  }
  return out;
})();
const WINDOW_WEIGHT = [0, 1, 6, 40, 0];
/** Windows containing each cell, for O(13) incremental evaluation updates. */
const CELL_WINDOWS: number[][] = (() => {
  const out: number[][] = Array.from({ length: FOUR_ROW_COLS * FOUR_ROW_ROWS }, () => []);
  WINDOWS.forEach((w, wi) => w.forEach((c) => out[c]!.push(wi)));
  return out;
})();
/** Contribution of one window (from YOU's view) given disc counts. */
const windowValue = (you: number, house: number): number =>
  house === 0 ? WINDOW_WEIGHT[you]! : you === 0 ? -WINDOW_WEIGHT[house]! : 0;

export type FourRowPhase = 'you' | 'house' | 'result';
export type FourRowResult = 'win' | 'draw' | 'loss';

/** Points table (shown to the player before play). */
export const FOUR_ROW_POINTS = {
  win: 1000,
  perUnusedDisc: 30,
  speedMax: 240,
  speedPerSecond: 4,
  draw: 400,
  lossPerDisc: 5,
} as const;

/**
 * Four in a Row: a match of consecutive 7x6 drop-disc games against a bounded negamax opponent.
 * Input: a = 0 (drop), x = column 0..6. Starting side alternates each game (first game seeded).
 */
export class FourInARowSim extends TickSimBase {
  board = new Int8Array(CELLS);
  heights = new Int8Array(FOUR_ROW_COLS);
  phase: FourRowPhase = 'you';
  /** Time spent in the current turn (ms); lets the client animate the thinking indicator. */
  turnMs = 0;
  gameIndex = 0;
  gameMs = 0;
  youStarted = true;
  yourDiscs = 0;
  houseDiscs = 0;
  lastCell = -1;
  winLine: number[] = [];
  lastResult: FourRowResult | null = null;
  lastGain = 0;
  wins = 0;
  draws = 0;
  losses = 0;
  nodesLastMove = 0;
  private resultMs = 0;
  private nodes = 0;
  private evalYou = 0;
  private readonly cntYou = new Int8Array(WINDOWS.length);
  private readonly cntHouse = new Int8Array(WINDOWS.length);
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: FourInARowConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:four-in-a-row`);
    this.youStarted = this.rng() < 0.5;
    this.startGame();
  }

  private startGame(): void {
    this.board.fill(0);
    this.heights.fill(0);
    this.cntYou.fill(0);
    this.cntHouse.fill(0);
    this.evalYou = 0;
    this.yourDiscs = 0;
    this.houseDiscs = 0;
    this.lastCell = -1;
    this.winLine = [];
    this.gameMs = 0;
    this.turnMs = 0;
    if (this.gameIndex > 0) this.youStarted = !this.youStarted;
    this.phase = this.youStarted ? 'you' : 'house';
    this.emit('newgame', this.gameIndex, 0, this.youStarted ? 1 : 0);
  }

  canDrop(col: number): boolean {
    return col >= 0 && col < FOUR_ROW_COLS && this.heights[col]! < FOUR_ROW_ROWS;
  }

  /** Row index (0 = top) a disc dropped in `col` would land on, or -1. */
  landingRow(col: number): number {
    return this.canDrop(col) ? FOUR_ROW_ROWS - 1 - this.heights[col]! : -1;
  }

  private place(col: number, side: number): number {
    const row = FOUR_ROW_ROWS - 1 - this.heights[col]!;
    const cell = row * FOUR_ROW_COLS + col;
    this.board[cell] = side;
    this.heights[col] = this.heights[col]! + 1;
    this.adjust(cell, side, 1);
    return cell;
  }

  private unplace(col: number): void {
    const h = this.heights[col]! - 1;
    this.heights[col] = h;
    const cell = (FOUR_ROW_ROWS - 1 - h) * FOUR_ROW_COLS + col;
    const side = this.board[cell]!;
    this.board[cell] = 0;
    this.adjust(cell, side, -1);
  }

  /** Incrementally keeps `evalYou` equal to the static evaluation from YOU's view. */
  private adjust(cell: number, side: number, d: number): void {
    const cy = this.cntYou;
    const ch = this.cntHouse;
    let e = this.evalYou;
    for (const w of CELL_WINDOWS[cell]!) {
      e -= windowValue(cy[w]!, ch[w]!);
      if (side === YOU) cy[w] = cy[w]! + d;
      else ch[w] = ch[w]! + d;
      e += windowValue(cy[w]!, ch[w]!);
    }
    if (cell % FOUR_ROW_COLS === 3) e += (side === YOU ? 3 : -3) * d;
    this.evalYou = e;
  }

  /** Cells of a 4+ line through `cell` for `side`, or empty. */
  private lineThrough(cell: number, side: number): number[] {
    const r0 = Math.floor(cell / FOUR_ROW_COLS);
    const c0 = cell % FOUR_ROW_COLS;
    for (const [dr, dc] of DIRS) {
      const line = [cell];
      for (const s of [1, -1]) {
        let r = r0 + dr * s;
        let c = c0 + dc * s;
        while (r >= 0 && r < FOUR_ROW_ROWS && c >= 0 && c < FOUR_ROW_COLS && this.board[r * FOUR_ROW_COLS + c] === side) {
          line.push(r * FOUR_ROW_COLS + c);
          r += dr * s;
          c += dc * s;
        }
      }
      if (line.length >= 4) return line;
    }
    return [];
  }

  private wins4(cell: number, side: number): boolean {
    const r0 = Math.floor(cell / FOUR_ROW_COLS);
    const c0 = cell % FOUR_ROW_COLS;
    for (const [dr, dc] of DIRS) {
      let n = 1;
      for (const s of [1, -1]) {
        let r = r0 + dr * s;
        let c = c0 + dc * s;
        while (r >= 0 && r < FOUR_ROW_ROWS && c >= 0 && c < FOUR_ROW_COLS && this.board[r * FOUR_ROW_COLS + c] === side) {
          n += 1;
          r += dr * s;
          c += dc * s;
        }
      }
      if (n >= 4) return true;
    }
    return false;
  }

  /** Static evaluation from `side`'s point of view (maintained incrementally). */
  private evaluate(side: number): number {
    return side === YOU ? this.evalYou : -this.evalYou;
  }

  private negamax(depth: number, alpha: number, beta: number, side: number): number {
    this.nodes += 1;
    if (depth <= 0 || this.nodes >= this.cfg.aiNodeCap) return this.evaluate(side);
    let best = -Infinity;
    let any = false;
    for (const col of COL_ORDER) {
      if (this.heights[col]! >= FOUR_ROW_ROWS) continue;
      any = true;
      const cell = this.place(col, side);
      const v = this.wins4(cell, side) ? WIN_SCORE + depth : -this.negamax(depth - 1, -beta, -alpha, 3 - side);
      this.unplace(col);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return any ? best : 0;
  }

  private houseMove(): number {
    this.nodes = 0;
    const legal = COL_ORDER.filter((c) => this.canDrop(c));
    if (legal.length === 0) return -1;
    // Seeded opening: the house's first disc of a game goes into one of the three middle columns.
    if (this.houseDiscs === 0 && this.yourDiscs <= 1) {
      const opts = [2, 3, 4].filter((c) => this.canDrop(c));
      return opts[Math.floor(this.rng() * opts.length)] ?? legal[0]!;
    }
    let best = -Infinity;
    let picks: number[] = [];
    for (const col of legal) {
      const cell = this.place(col, HOUSE);
      const v = this.wins4(cell, HOUSE) ? WIN_SCORE + 100 : -this.negamax(this.cfg.aiDepth - 1, -Infinity, -(best - 1), YOU);
      this.unplace(col);
      if (v > best) {
        best = v;
        picks = [col];
      } else if (v === best) picks.push(col);
    }
    this.nodesLastMove = this.nodes;
    return picks[Math.floor(this.rng() * picks.length)]!;
  }

  input(a: number, x: number): void {
    if (this.over || a !== 0 || this.phase !== 'you' || !this.canDrop(x)) return;
    const cell = this.place(x, YOU);
    this.yourDiscs += 1;
    this.lastCell = cell;
    this.emit('drop', cell, 0, YOU);
    this.afterMove(cell, YOU);
  }

  private afterMove(cell: number, side: number): void {
    const line = this.lineThrough(cell, side);
    if (line.length >= 4) {
      this.winLine = line;
      this.finishGame(side === YOU ? 'win' : 'loss');
      return;
    }
    if (this.yourDiscs + this.houseDiscs >= CELLS) {
      this.finishGame('draw');
      return;
    }
    this.phase = side === YOU ? 'house' : 'you';
    this.turnMs = 0;
  }

  private finishGame(result: FourRowResult): void {
    const P = FOUR_ROW_POINTS;
    let gain = 0;
    if (result === 'win') {
      this.wins += 1;
      const speed = Math.max(0, P.speedMax - Math.floor(this.gameMs / 1000) * P.speedPerSecond);
      gain = P.win + P.perUnusedDisc * Math.max(0, 21 - this.yourDiscs) + speed;
    } else if (result === 'draw') {
      this.draws += 1;
      gain = P.draw;
    } else {
      this.losses += 1;
      gain = P.lossPerDisc * this.yourDiscs;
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
      const col = this.houseMove();
      if (col < 0) {
        this.finishGame('draw');
        return;
      }
      const cell = this.place(col, HOUSE);
      this.houseDiscs += 1;
      this.lastCell = cell;
      this.emit('drop', cell, 0, HOUSE);
      this.afterMove(cell, HOUSE);
    }
  }

  /** Bot helper: would dropping in `col` win for `side` right now? */
  wouldWin(col: number, side: number): boolean {
    if (!this.canDrop(col)) return false;
    const cell = this.place(col, side);
    const w = this.wins4(cell, side);
    this.unplace(col);
    return w;
  }

  /** Bot helper: does dropping in `col` hand the opponent an immediate win on top of it? */
  givesWinAbove(col: number, side: number): boolean {
    if (!this.canDrop(col)) return false;
    this.place(col, side);
    const bad = this.wouldWin(col, 3 - side);
    this.unplace(col);
    return bad;
  }

  cell(i: number): number {
    return this.board[i]!;
  }

  summary(): Record<string, unknown> {
    return { games: this.wins + this.draws + this.losses, wins: this.wins, draws: this.draws, losses: this.losses };
  }
}

export const FOUR_IN_A_ROW = defineTickGame<FourInARowConfig, FourInARowSim>({
  meta: {
    id: 'four-in-a-row',
    name: 'Four in a Row',
    category: 'strategy',
    description:
      'Drop discs into a 7x6 grid and line up four before the house opponent does. Play a whole match against the clock: every win, draw and quick finish adds to your score.',
    instructions:
      'Tap a column to drop your gold disc; it falls to the lowest free slot. Connect four in a row (across, down or diagonally) to win the game. Win = 1000 + 30 per unused disc + up to 240 speed bonus; draw = 400; a loss still scores 5 per disc you placed. Games repeat (starting side alternates) until the timer ends.',
    controls: 'Tap or click a column. Keyboard: Left/Right to aim, Space/Enter/Down to drop, or keys 1-7.',
    displayOrder: 50,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 0, xMax: FOUR_ROW_COLS - 1, yMax: 0 },
    session: { def: 300, min: 120, max: 600 },
    targetScoreByFee: [1000, 1800, 3000, 3900],
    params: {
      aiDepth: { kind: 'int', min: 1, max: 6, def: 4, label: 'House opponent search depth (plies)' },
      aiNodeCap: { kind: 'int', min: 200, max: 6000, def: 2500, label: 'House opponent node budget per move' },
      aiThinkMs: { kind: 'int', min: 200, max: 1500, def: 600, label: 'House thinking pause (ms)' },
    },
  },
  create: (seed, cfg) => new FourInARowSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'you' || sim.turnMs < 1500) return null;
    const legal = COL_ORDER.filter((c) => sim.canDrop(c));
    if (legal.length === 0) return null;
    for (const c of legal) if (sim.wouldWin(c, YOU)) return [0, c];
    for (const c of legal) if (sim.wouldWin(c, HOUSE)) return [0, c];
    const safe = legal.filter((c) => !sim.givesWinAbove(c, YOU));
    const pool = safe.length > 0 ? safe : legal;
    // Centre-weighted with a little noise, like a careful casual player.
    let best = pool[0]!;
    let bestV = -Infinity;
    for (const c of pool) {
      const v = 4 - Math.abs(3 - c) + rng() * 3.2;
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    return [0, best];
  },
});
