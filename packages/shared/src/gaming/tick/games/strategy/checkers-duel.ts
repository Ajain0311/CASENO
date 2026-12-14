import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface CheckersDuelConfig extends TickConfigBase {
  /** Maximum iterative-deepening depth of the house opponent (plies). */
  aiDepth: number;
  /** Hard cap on searched positions per house move (keeps replay cheap). */
  aiNodeCap: number;
  /** House "thinking" pause before it moves (ms). */
  aiThinkMs: number;
}

/** Piece codes: positive = you (bottom, moving up), negative = house. 2 = king. */
export const CHECKERS_YOU = 1;
export const CHECKERS_HOUSE = -1;
const YOU = 1;
const HOUSE = -1;
const WIN_SCORE = 1_000_000;
const RESULT_PAUSE_MS = 2600;
/** Plies without a capture or a man move before the game is declared drawn. */
const QUIET_PLY_LIMIT = 50;
const DIAG: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export interface CheckersMove {
  from: number;
  /** Landing squares in order (one for a simple move, one per jump). */
  path: number[];
  /** Captured squares in order. */
  caps: number[];
}

export interface CheckersLastMove {
  side: number;
  piece: number;
  from: number;
  path: number[];
  caps: number[];
  capVals: number[];
  crowned: boolean;
}

export type CheckersPhase = 'you' | 'house' | 'result';
export type CheckersResult = 'win' | 'draw' | 'loss';

export const CHECKERS_POINTS = {
  captureMan: 40,
  captureKing: 80,
  crown: 60,
  win: 1000,
  perPieceLeft: 30,
  draw: 300,
} as const;

const sideOf = (p: number): number => (p > 0 ? YOU : p < 0 ? HOUSE : 0);
const isDark = (sq: number): boolean => ((sq >> 3) + (sq & 7)) % 2 === 1;

/**
 * Checkers Duel: 8x8 draughts against a bounded alpha-beta opponent. Captures are mandatory,
 * multi-jumps continue with the same piece, men crown on the far row (which ends the move) and
 * kings move both ways. Input: one hop at a time, a = 0, x = from square, y = to square (0..63).
 */
export class CheckersDuelSim extends TickSimBase {
  board = new Int8Array(64);
  phase: CheckersPhase = 'you';
  turnMs = 0;
  gameMs = 0;
  gameIndex = 0;
  youStarted = true;
  /** Square of your piece in the middle of a multi-jump, or -1. */
  chain = -1;
  /** Hops already played this turn. */
  stepPath: number[] = [];
  stepFrom = -1;
  yourMoves: CheckersMove[] = [];
  lastMove: CheckersLastMove | null = null;
  moveSeq = 0;
  lastResult: CheckersResult | null = null;
  lastGain = 0;
  wins = 0;
  draws = 0;
  losses = 0;
  captures = 0;
  quietPlies = 0;
  private resultMs = 0;
  private nodes = 0;
  private nodeCap = 0;
  /** Net material points of the current game (captures minus losses, plus crowns). */
  gamePoints = 0;
  private banked = 0;
  private aborted = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: CheckersDuelConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:checkers-duel`);
    this.youStarted = this.rng() < 0.5;
    this.startGame();
  }

  private startGame(): void {
    this.board.fill(0);
    for (let sq = 0; sq < 64; sq += 1) {
      if (!isDark(sq)) continue;
      const r = sq >> 3;
      if (r <= 2) this.board[sq] = HOUSE;
      else if (r >= 5) this.board[sq] = YOU;
    }
    this.lastMove = null;
    this.gameMs = 0;
    this.quietPlies = 0;
    if (this.gameIndex > 0) this.youStarted = !this.youStarted;
    this.emit('newgame', this.gameIndex);
    this.beginTurn(this.youStarted ? YOU : HOUSE);
  }

  private beginTurn(side: number): void {
    this.turnMs = 0;
    this.chain = -1;
    this.stepPath = [];
    this.stepFrom = -1;
    const moves = this.genMoves(side);
    if (moves.length === 0) {
      this.finishGame(side === YOU ? 'loss' : 'win');
      return;
    }
    if (this.quietPlies >= QUIET_PLY_LIMIT) {
      this.finishGame('draw');
      return;
    }
    if (side === YOU) {
      this.yourMoves = moves;
      this.phase = 'you';
    } else {
      this.yourMoves = [];
      this.phase = 'house';
    }
  }

  // ---------- move generation ----------

  private jumps(sq: number, piece: number, path: number[], caps: number[], from: number, out: CheckersMove[]): void {
    const side = sideOf(piece);
    const king = Math.abs(piece) === 2;
    const r = sq >> 3;
    const c = sq & 7;
    let extended = false;
    for (const [dr, dc] of DIAG) {
      if (!king && dr !== -side) continue;
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + 2 * dr;
      const lc = c + 2 * dc;
      if (lr < 0 || lr > 7 || lc < 0 || lc > 7) continue;
      const mid = mr * 8 + mc;
      const land = lr * 8 + lc;
      const mv = this.board[mid]!;
      if (sideOf(mv) !== -side || this.board[land] !== 0) continue;
      extended = true;
      // Temporarily lift the captured piece so it cannot be jumped twice.
      this.board[mid] = 0;
      path.push(land);
      caps.push(mid);
      const crowns = !king && (lr === 0 || lr === 7);
      if (crowns) out.push({ from, path: [...path], caps: [...caps] });
      else this.jumps(land, piece, path, caps, from, out);
      path.pop();
      caps.pop();
      this.board[mid] = mv;
    }
    if (!extended && path.length > 0) out.push({ from, path: [...path], caps: [...caps] });
  }

  /** All legal full moves for `side` (captures are mandatory). */
  genMoves(side: number): CheckersMove[] {
    const caps: CheckersMove[] = [];
    for (let sq = 0; sq < 64; sq += 1) {
      const p = this.board[sq]!;
      if (sideOf(p) !== side) continue;
      this.board[sq] = 0;
      this.jumps(sq, p, [], [], sq, caps);
      this.board[sq] = p;
    }
    if (caps.length > 0) return caps;
    const out: CheckersMove[] = [];
    for (let sq = 0; sq < 64; sq += 1) {
      const p = this.board[sq]!;
      if (sideOf(p) !== side) continue;
      const king = Math.abs(p) === 2;
      const r = sq >> 3;
      const c = sq & 7;
      for (const [dr, dc] of DIAG) {
        if (!king && dr !== -side) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const to = nr * 8 + nc;
        if (this.board[to] === 0) out.push({ from: sq, path: [to], caps: [] });
      }
    }
    return out;
  }

  /** Apply a full move; returns undo info. */
  private make(m: CheckersMove): { piece: number; capVals: number[]; crowned: boolean } {
    const piece = this.board[m.from]!;
    const capVals = m.caps.map((s) => this.board[s]!);
    for (const s of m.caps) this.board[s] = 0;
    this.board[m.from] = 0;
    const to = m.path[m.path.length - 1]!;
    const tr = to >> 3;
    const crowned = Math.abs(piece) === 1 && (tr === 0 || tr === 7);
    this.board[to] = crowned ? piece * 2 : piece;
    return { piece, capVals, crowned };
  }

  private unmake(m: CheckersMove, u: { piece: number; capVals: number[] }): void {
    this.board[m.path[m.path.length - 1]!] = 0;
    this.board[m.from] = u.piece;
    m.caps.forEach((s, i) => {
      this.board[s] = u.capVals[i]!;
    });
  }

  // ---------- house AI ----------

  private evaluate(side: number): number {
    let s = 0;
    let you = 0;
    let house = 0;
    for (let sq = 0; sq < 64; sq += 1) {
      const p = this.board[sq]!;
      if (p === 0) continue;
      const r = sq >> 3;
      const c = sq & 7;
      const centre = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 4 : 0;
      if (p === 1) {
        s += 100 + (7 - r) * 3 + centre + (r === 7 ? 6 : 0);
        you += 1;
      } else if (p === 2) {
        s += 175 + centre;
        you += 1;
      } else if (p === -1) {
        s -= 100 + r * 3 + centre + (r === 0 ? 6 : 0);
        house += 1;
      } else {
        s -= 175 + centre;
        house += 1;
      }
    }
    // When ahead, trading down is good.
    if (you !== house) s += (you > house ? 1 : -1) * Math.floor(600 / (you + house));
    return side === YOU ? s : -s;
  }

  private negamax(depth: number, alpha: number, beta: number, side: number): number {
    this.nodes += 1;
    if (this.nodes >= this.nodeCap) {
      this.aborted = true;
      return 0;
    }
    const moves = this.genMoves(side);
    if (moves.length === 0) return -WIN_SCORE - depth;
    // Keep searching forced captures past the horizon (bounded by the node cap).
    if (depth <= 0 && moves[0]!.caps.length === 0) return this.evaluate(side);
    let best = -Infinity;
    for (const m of moves) {
      const u = this.make(m);
      const v = -this.negamax(depth - 1, -beta, -alpha, -side);
      this.unmake(m, u);
      if (this.aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  /**
   * Bounded iterative-deepening alpha-beta for `side`. Ties are broken with `pick` (the seeded
   * game rng for the house). Public so the verification bot can reuse it with its own rng.
   */
  searchMove(side: number, maxDepth: number, nodeCap: number, pick: () => number): CheckersMove | null {
    const moves = this.genMoves(side);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0]!;
    this.nodes = 0;
    this.nodeCap = nodeCap;
    this.aborted = false;
    let chosen: CheckersMove[] = [...moves];
    for (let depth = 1; depth <= maxDepth; depth += 1) {
      let best = -Infinity;
      let picks: CheckersMove[] = [];
      for (const m of moves) {
        const u = this.make(m);
        const v = -this.negamax(depth - 1, -Infinity, -(best - 1), -side);
        this.unmake(m, u);
        if (this.aborted) break;
        if (v > best) {
          best = v;
          picks = [m];
        } else if (v === best) picks.push(m);
      }
      if (this.aborted) break;
      chosen = picks;
    }
    this.aborted = false;
    return chosen[Math.floor(pick() * chosen.length)]!;
  }

  private houseMove(): CheckersMove | null {
    return this.searchMove(HOUSE, this.cfg.aiDepth, this.cfg.aiNodeCap, this.rng);
  }

  // ---------- player input ----------

  /** Full moves still consistent with the hops already played this turn. */
  candidates(): CheckersMove[] {
    const k = this.stepPath.length;
    if (k === 0) return this.yourMoves;
    return this.yourMoves.filter((m) => m.from === this.stepFrom && m.path.length > k && this.stepPath.every((s, i) => m.path[i] === s));
  }

  /** Squares that may be hopped to next from `from`. */
  targetsFrom(from: number): number[] {
    if (this.phase !== 'you') return [];
    const k = this.stepPath.length;
    if (k > 0 && from !== this.chain) return [];
    const out: number[] = [];
    for (const m of this.candidates()) if ((k > 0 || m.from === from) && !out.includes(m.path[k]!)) out.push(m.path[k]!);
    return out;
  }

  /** Squares holding a piece you may move now. */
  movableSquares(): number[] {
    if (this.phase !== 'you') return [];
    if (this.chain >= 0) return [this.chain];
    const out: number[] = [];
    for (const m of this.yourMoves) if (!out.includes(m.from)) out.push(m.from);
    return out;
  }

  captureForced(): boolean {
    return this.yourMoves.length > 0 && this.yourMoves[0]!.caps.length > 0;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a !== 0 || this.phase !== 'you') return;
    if (x < 0 || x > 63 || y < 0 || y > 63) return;
    const k = this.stepPath.length;
    if (k > 0 && x !== this.chain) return;
    const cands = this.candidates().filter((m) => (k > 0 || m.from === x) && m.path[k] === y);
    if (cands.length === 0) return;
    const piece = this.board[x]!;
    const capSq = cands[0]!.caps.length > 0 ? cands[0]!.caps[k]! : -1;
    const capVal = capSq >= 0 ? this.board[capSq]! : 0;
    if (k === 0) this.stepFrom = x;
    this.board[x] = 0;
    if (capSq >= 0) {
      this.board[capSq] = 0;
      const gain = Math.abs(capVal) === 2 ? CHECKERS_POINTS.captureKing : CHECKERS_POINTS.captureMan;
      this.addGamePoints(gain);
      this.captures += 1;
      this.emit('capture', capSq, 0, gain);
    }
    this.stepPath.push(y);
    const done = cands.some((m) => m.path.length === k + 1);
    const tr = y >> 3;
    const crowned = done && piece === 1 && tr === 0;
    this.board[y] = crowned ? 2 : piece;
    this.lastMove = { side: YOU, piece, from: x, path: [y], caps: capSq >= 0 ? [capSq] : [], capVals: capSq >= 0 ? [capVal] : [], crowned };
    this.moveSeq += 1;
    this.emit(capSq >= 0 ? 'jump' : 'move', y, 0, YOU);
    if (crowned) {
      this.addGamePoints(CHECKERS_POINTS.crown);
      this.emit('crown', y, 0, CHECKERS_POINTS.crown);
    }
    if (!done) {
      this.chain = y;
      return;
    }
    const quiet = this.stepPath.length > 0 && capSq < 0 && Math.abs(piece) === 2;
    this.quietPlies = quiet ? this.quietPlies + 1 : 0;
    this.beginTurn(HOUSE);
  }

  /** Score = banked games + the current game's net material (never below zero). */
  private addGamePoints(d: number): void {
    this.gamePoints += d;
    this.score = this.banked + Math.max(0, this.gamePoints);
  }

  private finishGame(result: CheckersResult): void {
    const P = CHECKERS_POINTS;
    let gain = 0;
    if (result === 'win') {
      this.wins += 1;
      let left = 0;
      for (let sq = 0; sq < 64; sq += 1) if (this.board[sq]! > 0) left += 1;
      gain = P.win + P.perPieceLeft * left;
    } else if (result === 'draw') {
      this.draws += 1;
      gain = P.draw;
    } else this.losses += 1;
    this.banked += Math.max(0, this.gamePoints) + gain;
    this.gamePoints = 0;
    this.score = this.banked;
    this.lastGain = gain;
    this.lastResult = result;
    this.phase = 'result';
    this.chain = -1;
    this.resultMs = RESULT_PAUSE_MS;
    this.emit(result, -1, 0, gain);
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
      if (!m) {
        this.finishGame('win');
        return;
      }
      const u = this.make(m);
      this.lastMove = { side: HOUSE, piece: u.piece, from: m.from, path: m.path, caps: m.caps, capVals: u.capVals, crowned: u.crowned };
      this.moveSeq += 1;
      this.emit(m.caps.length > 0 ? 'jump' : 'move', m.path[m.path.length - 1], 0, HOUSE);
      if (m.caps.length > 0) {
        let lost = 0;
        for (const v of u.capVals) lost += Math.abs(v) === 2 ? CHECKERS_POINTS.captureKing : CHECKERS_POINTS.captureMan;
        this.addGamePoints(-lost);
        this.emit('lost', m.caps[0], 0, lost);
      }
      const quiet = m.caps.length === 0 && Math.abs(u.piece) === 2;
      this.quietPlies = quiet ? this.quietPlies + 1 : 0;
      this.beginTurn(YOU);
    }
  }

  count(side: number): number {
    let n = 0;
    for (let sq = 0; sq < 64; sq += 1) if (sideOf(this.board[sq]!) === side) n += 1;
    return n;
  }

  summary(): Record<string, unknown> {
    return { games: this.wins + this.draws + this.losses, wins: this.wins, draws: this.draws, losses: this.losses, captures: this.captures };
  }
}

export const CHECKERS_DUEL = defineTickGame<CheckersDuelConfig, CheckersDuelSim>({
  meta: {
    id: 'checkers-duel',
    name: 'Checkers Duel',
    category: 'strategy',
    description:
      'Classic 8x8 checkers against the house. Jump to capture, chain multi-jumps and crown your kings. Every capture scores, and winning the game scores big.',
    instructions:
      'Move your ivory pieces diagonally forward onto dark squares. If a capture is available you must take it; keep jumping while you can. Reach the far row to crown a king, which moves both ways. Each game scores its net material: +40 per capture (king 80) and +60 per crown, minus the same for pieces you lose (never below zero); then win = +1000 + 30 per piece left, draw = +300. A new game starts after each result until the timer ends.',
    controls: 'Tap a piece, then tap a highlighted square (repeat for multi-jumps). Keyboard: arrows move, Space/Enter selects.',
    displayOrder: 53,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 0, xMax: 63, yMax: 63 },
    session: { def: 420, min: 180, max: 900 },
    targetScoreByFee: [600, 1100, 1850, 2300],
    params: {
      aiDepth: { kind: 'int', min: 1, max: 6, def: 3, label: 'House opponent max search depth (plies)' },
      aiNodeCap: { kind: 'int', min: 200, max: 4000, def: 600, label: 'House opponent node budget per move' },
      aiThinkMs: { kind: 'int', min: 200, max: 1500, def: 700, label: 'House thinking pause (ms)' },
    },
  },
  create: (seed, cfg) => new CheckersDuelSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'you' || sim.turnMs < (sim.chain >= 0 ? 500 : 1500)) return null;
    const cands = sim.candidates();
    if (cands.length === 0) return null;
    const k = sim.stepPath.length;
    if (k > 0) {
      const m = cands[Math.floor(rng() * cands.length)]!;
      return [0, sim.chain, m.path[k]!];
    }
    // A careful club player: shallow search with its own rng (never the game's).
    const m = sim.searchMove(CHECKERS_YOU, 3, 700, rng);
    return m ? [0, m.from, m.path[0]!] : null;
  },
});
