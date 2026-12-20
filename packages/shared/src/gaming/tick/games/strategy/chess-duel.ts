import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface ChessDuelConfig extends TickConfigBase {
  /** Maximum iterative-deepening depth of the house (plies, plus capture search). */
  aiDepth: number;
  /** Hard cap on searched positions per house move (keeps server replay cheap). */
  aiNodeCap: number;
  /** House "thinking" pause before it moves (ms). */
  aiThinkMs: number;
}

/** Piece codes: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; positive = you (white), negative = house. */
export const CHESS_PAWN = 1;
export const CHESS_KING = 6;
/** Square index = row * 8 + col, row 0 = the house's back rank (top), row 7 = yours. */
const WHITE = 1;
const MATE = 100000;
const VALUE = [0, 100, 320, 330, 500, 900, 0];
const RESULT_PAUSE_MS = 3000;
const MAX_PLIES = 240;
/** Promotion piece per input action a = 0..3. */
export const CHESS_PROMO_PIECES = [5, 4, 3, 2];

export const CHESS_POINTS = {
  /** Points per pawn-unit of material won (lost material subtracts). */
  perPawnUnit: 15,
  win: 1000,
  draw: 300,
} as const;

// ---------- precomputed geometry ----------
const KNIGHT: number[][] = [];
const KINGT: number[][] = [];
/** RAYS[d][sq]: squares along direction d (0..3 orthogonal, 4..7 diagonal). */
const RAYS: number[][][] = [];
(() => {
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (let d = 0; d < 8; d += 1) RAYS.push([]);
  for (let sq = 0; sq < 64; sq += 1) {
    const r = sq >> 3;
    const c = sq & 7;
    const kn: number[] = [];
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]) {
      const rr = r + dr!;
      const cc = c + dc!;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) kn.push(rr * 8 + cc);
    }
    KNIGHT.push(kn);
    const kg: number[] = [];
    for (const [dr, dc] of dirs) {
      const rr = r + dr!;
      const cc = c + dc!;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) kg.push(rr * 8 + cc);
    }
    KINGT.push(kg);
    dirs.forEach(([dr, dc], d) => {
      const ray: number[] = [];
      let rr = r + dr!;
      let cc = c + dc!;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        ray.push(rr * 8 + cc);
        rr += dr!;
        cc += dc!;
      }
      RAYS[d]!.push(ray);
    });
  }
})();

/** Small piece-square bonuses (white's view; mirrored for black). */
const CENTRE: number[] = Array.from({ length: 64 }, (_, sq) => {
  const r = sq >> 3;
  const c = sq & 7;
  const dr = Math.abs(3.5 - r);
  const dc = Math.abs(3.5 - c);
  return Math.round(12 - 4 * Math.max(dr, dc));
});

const enc = (from: number, to: number, promo: number, flag: number): number => from | (to << 6) | (promo << 12) | (flag << 15);
export const chessFrom = (m: number): number => m & 63;
export const chessTo = (m: number): number => (m >> 6) & 63;
export const chessPromo = (m: number): number => (m >> 12) & 7;
const flagOf = (m: number): number => m >> 15;
const F_EP = 1;
const F_CASTLE = 2;
const F_DOUBLE = 4;

interface Undo {
  m: number;
  captured: number;
  castle: number;
  ep: number;
  half: number;
}

export type ChessPhase = 'you' | 'house' | 'result';
export type ChessResult = 'win' | 'draw' | 'loss';

export interface ChessLastMove {
  from: number;
  to: number;
  piece: number;
  captured: number;
  /** Rook hop for castling, else -1. */
  rookFrom: number;
  rookTo: number;
}

/**
 * Chess Duel: standard moves against a bounded alpha-beta house with capture search.
 * A third repetition, 50 quiet moves per side or the 120-move match limit ends the game in a draw.
 * You play white. Input: a = promotion choice (0 queen, 1 rook, 2 bishop,
 * 3 knight; ignored for other moves), x = from square, y = to square.
 */
export class ChessDuelSim extends TickSimBase {
  b = new Int8Array(64);
  side = WHITE;
  castle = 15;
  ep = -1;
  half = 0;
  plies = 0;
  phase: ChessPhase = 'you';
  turnMs = 0;
  gameIndex = 0;
  gameMs = 0;
  /** Legal moves for you in the current position (packed ints). */
  yourMoves: number[] = [];
  inCheck = false;
  lastMove: ChessLastMove | null = null;
  moveSeq = 0;
  lastResult: ChessResult | null = null;
  resultReason = '';
  lastGain = 0;
  wins = 0;
  draws = 0;
  losses = 0;
  /** Net material points of the current game (never banked below zero). */
  gamePoints = 0;
  private banked = 0;
  private resultMs = 0;
  private readonly repetitions = new Map<string, number>();
  private readonly undo: Undo[] = [];
  private nodes = 0;
  private nodeCap = 0;
  private aborted = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: ChessDuelConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:chess-duel`);
    this.newGame();
  }

  private newGame(): void {
    const back = [4, 2, 3, 5, 6, 3, 2, 4];
    this.b.fill(0);
    for (let c = 0; c < 8; c += 1) {
      this.b[c] = -back[c]!;
      this.b[8 + c] = -1;
      this.b[48 + c] = 1;
      this.b[56 + c] = back[c]!;
    }
    this.side = WHITE;
    this.kings[0] = 60;
    this.kings[1] = 4;
    this.castle = 15;
    this.ep = -1;
    this.half = 0;
    this.plies = 0;
    this.gameMs = 0;
    this.gamePoints = 0;
    this.lastMove = null;
    this.undo.length = 0;
    this.repetitions.clear();
    this.emit('newgame', this.gameIndex);
    this.beginTurn();
  }

  // ---------- rules ----------

  /** King squares, index 0 = white, 1 = black (kept in sync by make/unmake). */
  private readonly kings = [60, 4];

  private kingSq(side: number): number {
    return this.kings[side === WHITE ? 0 : 1]!;
  }

  /** Is `sq` attacked by `by`? */
  attacked(sq: number, by: number): boolean {
    const b = this.b;
    const r = sq >> 3;
    const c = sq & 7;
    // pawns: a white pawn attacks upward (towards row 0)
    const pr = r + (by === WHITE ? 1 : -1);
    if (pr >= 0 && pr < 8) {
      if (c > 0 && b[pr * 8 + c - 1] === by) return true;
      if (c < 7 && b[pr * 8 + c + 1] === by) return true;
    }
    for (const t of KNIGHT[sq]!) if (b[t] === 2 * by) return true;
    for (const t of KINGT[sq]!) if (b[t] === 6 * by) return true;
    for (let d = 0; d < 8; d += 1) {
      for (const t of RAYS[d]![sq]!) {
        const p = b[t]!;
        if (p === 0) continue;
        if (p * by > 0) {
          const a = p * by;
          if (a === 5 || (d < 4 ? a === 4 : a === 3)) return true;
        }
        break;
      }
    }
    return false;
  }

  /** Pseudo-legal moves for the side to move. */
  private gen(capturesOnly: boolean): number[] {
    const out: number[] = [];
    const b = this.b;
    const s = this.side;
    for (let sq = 0; sq < 64; sq += 1) {
      const p = b[sq]! * s;
      if (p <= 0) continue;
      if (p === 1) {
        const dir = s === WHITE ? -8 : 8;
        const r = sq >> 3;
        const c = sq & 7;
        const lastRow = s === WHITE ? 1 : 6;
        const to = sq + dir;
        if (to >= 0 && to < 64 && b[to] === 0) {
          if (r === lastRow) {
            out.push(enc(sq, to, 5, 0));
            if (!capturesOnly) for (const pp of [4, 3, 2]) out.push(enc(sq, to, pp, 0));
          } else if (!capturesOnly) {
            out.push(enc(sq, to, 0, 0));
            const startRow = s === WHITE ? 6 : 1;
            if (r === startRow && b[to + dir] === 0) out.push(enc(sq, to + dir, 0, F_DOUBLE));
          }
        }
        for (let dc = -1; dc <= 1; dc += 2) {
          const cc = c + dc;
          if (cc < 0 || cc > 7) continue;
          const t = sq + dir + dc;
          if (t < 0 || t >= 64) continue;
          if (b[t]! * s < 0) {
            if (r === lastRow) for (const pp of capturesOnly ? [5] : [5, 4, 3, 2]) out.push(enc(sq, t, pp, 0));
            else out.push(enc(sq, t, 0, 0));
          } else if (t === this.ep) out.push(enc(sq, t, 0, F_EP));
        }
      } else if (p === 2 || p === 6) {
        for (const t of (p === 2 ? KNIGHT : KINGT)[sq]!) {
          const q = b[t]! * s;
          if (q < 0 || (q === 0 && !capturesOnly)) out.push(enc(sq, t, 0, 0));
        }
        if (p === 6 && !capturesOnly) this.genCastles(sq, out);
      } else {
        const d0 = p === 3 ? 4 : 0;
        const d1 = p === 4 ? 4 : 8;
        for (let d = d0; d < d1; d += 1) {
          for (const t of RAYS[d]![sq]!) {
            const q = b[t]! * s;
            if (q > 0) break;
            if (q < 0) {
              out.push(enc(sq, t, 0, 0));
              break;
            }
            if (!capturesOnly) out.push(enc(sq, t, 0, 0));
          }
        }
      }
    }
    return out;
  }

  private genCastles(sq: number, out: number[]): void {
    const s = this.side;
    const home = s === WHITE ? 60 : 4;
    if (sq !== home) return;
    const kBit = s === WHITE ? 1 : 4;
    const qBit = s === WHITE ? 2 : 8;
    const b = this.b;
    if (this.castle & kBit && b[home + 1] === 0 && b[home + 2] === 0 && b[home + 3] === 4 * s) {
      if (!this.attacked(home, -s) && !this.attacked(home + 1, -s) && !this.attacked(home + 2, -s)) out.push(enc(home, home + 2, 0, F_CASTLE));
    }
    if (this.castle & qBit && b[home - 1] === 0 && b[home - 2] === 0 && b[home - 3] === 0 && b[home - 4] === 4 * s) {
      if (!this.attacked(home, -s) && !this.attacked(home - 1, -s) && !this.attacked(home - 2, -s)) out.push(enc(home, home - 2, 0, F_CASTLE));
    }
  }

  private make(m: number): void {
    const b = this.b;
    const from = chessFrom(m);
    const to = chessTo(m);
    const promo = chessPromo(m);
    const flag = flagOf(m);
    const piece = b[from]!;
    const s = this.side;
    let captured = b[to]!;
    this.undo.push({ m, captured, castle: this.castle, ep: this.ep, half: this.half });
    if (flag & F_EP) {
      const cap = to + (s === WHITE ? 8 : -8);
      captured = b[cap]!;
      this.undo[this.undo.length - 1]!.captured = captured;
      b[cap] = 0;
    }
    b[to] = promo ? promo * s : piece;
    b[from] = 0;
    if (flag & F_CASTLE) {
      if (to > from) {
        b[to - 1] = b[to + 1]!;
        b[to + 1] = 0;
      } else {
        b[to + 1] = b[to - 2]!;
        b[to - 2] = 0;
      }
    }
    // castling rights + king tracking
    if (piece === 6) {
      this.castle &= ~3;
      this.kings[0] = to;
    } else if (piece === -6) {
      this.castle &= ~12;
      this.kings[1] = to;
    }
    if (this.castle) {
      if (from === 63 || to === 63) this.castle &= ~1;
      if (from === 56 || to === 56) this.castle &= ~2;
      if (from === 7 || to === 7) this.castle &= ~4;
      if (from === 0 || to === 0) this.castle &= ~8;
    }
    this.ep = flag & F_DOUBLE ? (from + to) >> 1 : -1;
    this.half = Math.abs(piece) === 1 || captured !== 0 ? 0 : this.half + 1;
    this.side = -s;
  }

  private unmake(): void {
    const u = this.undo.pop()!;
    const b = this.b;
    const m = u.m;
    const from = chessFrom(m);
    const to = chessTo(m);
    const flag = flagOf(m);
    this.side = -this.side;
    const s = this.side;
    b[from] = chessPromo(m) ? s : b[to]!;
    if (flag & F_EP) {
      b[to] = 0;
      b[to + (s === WHITE ? 8 : -8)] = u.captured;
    } else b[to] = u.captured;
    if (flag & F_CASTLE) {
      if (to > from) {
        b[to + 1] = b[to - 1]!;
        b[to - 1] = 0;
      } else {
        b[to - 2] = b[to + 1]!;
        b[to + 1] = 0;
      }
    }
    if (b[from] === 6) this.kings[0] = from;
    else if (b[from] === -6) this.kings[1] = from;
    this.castle = u.castle;
    this.ep = u.ep;
    this.half = u.half;
  }

  /** Legal moves for the side to move. */
  legal(): number[] {
    const out: number[] = [];
    const s = this.side;
    for (const m of this.gen(false)) {
      this.make(m);
      if (!this.attacked(this.kingSq(s), -s)) out.push(m);
      this.unmake();
    }
    return out;
  }

  private recordPosition(moves: number[]): number {
    // Repetition identity includes en passant only when it changes the legal move set.
    const ep = this.ep >= 0 && moves.some((move) => flagOf(move) & F_EP) ? this.ep : -1;
    const key = `${this.side}/${this.castle}/${ep}/${this.b.join(',')}`;
    const count = (this.repetitions.get(key) ?? 0) + 1;
    this.repetitions.set(key, count);
    return count;
  }

  private insufficient(): boolean {
    let minors = 0;
    let knights = 0;
    let bishopColour = -1;
    for (let sq = 0; sq < 64; sq += 1) {
      const a = Math.abs(this.b[sq]!);
      if (a === 1 || a === 4 || a === 5) return false;
      if (a === 2) knights += 1;
      if (a === 3) {
        const colour = ((sq >> 3) + (sq & 7)) % 2;
        if (bishopColour >= 0 && colour !== bishopColour) return false;
        bishopColour = colour;
      }
      if (a === 2 || a === 3) minors += 1;
    }
    return minors <= 1 || knights === 0;
  }

  // ---------- search ----------

  private evaluate(): number {
    let s = 0;
    const b = this.b;
    for (let sq = 0; sq < 64; sq += 1) {
      const p = b[sq]!;
      if (p === 0) continue;
      const a = p > 0 ? p : -p;
      const sign = p > 0 ? 1 : -1;
      const r = sq >> 3;
      let v = VALUE[a]!;
      if (a === 1) {
        const adv = p > 0 ? 6 - r : r - 1;
        v += adv * 6 + ((sq & 7) >= 2 && (sq & 7) <= 5 ? 4 : 0);
      } else if (a === 2 || a === 3) v += CENTRE[sq]! * 2;
      else if (a === 5) v += CENTRE[sq]!;
      else if (a === 6) v += (p > 0 ? r === 7 : r === 0) ? 10 : -10;
      s += sign * v;
    }
    return s * this.side;
  }

  /** Captures and promotions first (most valuable victim, least valuable attacker), then quiet moves. */
  private order(moves: number[]): number[] {
    const b = this.b;
    const loud: number[] = [];
    const keys: number[] = [];
    const quiet: number[] = [];
    for (const m of moves) {
      const cap = Math.abs(b[chessTo(m)]!);
      const promo = chessPromo(m);
      if (!cap && !promo && !(flagOf(m) & F_EP)) {
        quiet.push(m);
        continue;
      }
      const k = (cap ? VALUE[cap]! * 10 - VALUE[Math.abs(b[chessFrom(m)]!)]! : 900) + (promo ? VALUE[promo]! * 10 : 0);
      let i = loud.length;
      loud.push(m);
      keys.push(k);
      while (i > 0 && keys[i - 1]! < k) {
        loud[i] = loud[i - 1]!;
        keys[i] = keys[i - 1]!;
        i -= 1;
      }
      loud[i] = m;
      keys[i] = k;
    }
    for (const m of quiet) loud.push(m);
    return loud;
  }

  private quiesce(alpha: number, beta: number, qd: number): number {
    this.nodes += 1;
    if (this.nodes >= this.nodeCap) {
      this.aborted = true;
      return 0;
    }
    const s = this.side;
    const inCheck = this.attacked(this.kingSq(s), -s);
    const stand = this.evaluate();
    if (qd < 0) return stand;
    if (!inCheck) {
      if (stand >= beta || qd === 0) return stand;
      if (stand > alpha) alpha = stand;
    }
    let any = false;
    for (const m of this.order(this.gen(!inCheck))) {
      this.make(m);
      if (this.attacked(this.kingSq(s), -s)) {
        this.unmake();
        continue;
      }
      any = true;
      const v = -this.quiesce(-beta, -alpha, qd - 1);
      this.unmake();
      if (this.aborted) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return inCheck && !any ? -MATE : alpha;
  }

  private negamax(depth: number, alpha: number, beta: number): number {
    if (depth <= 0) return this.quiesce(alpha, beta, 4);
    this.nodes += 1;
    if (this.nodes >= this.nodeCap) {
      this.aborted = true;
      return 0;
    }
    const s = this.side;
    let best = -Infinity;
    let any = false;
    for (const m of this.order(this.gen(false))) {
      this.make(m);
      if (this.attacked(this.kingSq(s), -s)) {
        this.unmake();
        continue;
      }
      any = true;
      const v = -this.negamax(depth - 1, -beta, -alpha);
      this.unmake();
      if (this.aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    if (!any) return this.attacked(this.kingSq(s), -s) ? -MATE - depth : 0;
    return best;
  }

  /**
   * Bounded iterative-deepening search for the side to move. Moves scoring within `tolerance`
   * of the best are equally acceptable; `pick` chooses among them (the seeded game rng for the
   * house). Public so the verification bot can reuse it with its own rng.
   */
  searchMove(maxDepth: number, nodeCap: number, tolerance: number, pick: () => number): number {
    const moves = this.order(this.legal());
    if (moves.length === 0) return -1;
    if (moves.length === 1) return moves[0]!;
    this.nodes = 0;
    this.nodeCap = nodeCap;
    this.aborted = false;
    let chosen = [moves[0]!];
    for (let depth = 1; depth <= maxDepth; depth += 1) {
      const scored: [number, number][] = [];
      let best = -Infinity;
      for (const m of moves) {
        this.make(m);
        const v = -this.negamax(depth - 1, -Infinity, -(best - tolerance - 1));
        this.unmake();
        if (this.aborted) break;
        scored.push([v, m]);
        if (v > best) best = v;
      }
      if (this.aborted) break;
      chosen = scored.filter(([v]) => v >= best - tolerance).map(([, m]) => m);
      if (best >= MATE) break;
    }
    this.aborted = false;
    return chosen[Math.floor(pick() * chosen.length)]!;
  }

  // ---------- turn flow ----------

  private beginTurn(): void {
    this.turnMs = 0;
    const moves = this.legal();
    this.inCheck = this.attacked(this.kingSq(this.side), -this.side);
    if (moves.length === 0) {
      if (this.inCheck) this.finishGame(this.side === WHITE ? 'loss' : 'win', 'checkmate');
      else this.finishGame('draw', 'stalemate');
      return;
    }
    if (this.half >= 100) return this.finishGame('draw', '50-move rule');
    if (this.insufficient()) return this.finishGame('draw', 'insufficient material');
    if (this.recordPosition(moves) >= 3) return this.finishGame('draw', 'threefold repetition');
    if (this.plies >= MAX_PLIES) return this.finishGame('draw', 'move limit');
    if (this.inCheck) this.emit('check', this.kingSq(this.side), 0, this.side);
    if (this.side === WHITE) {
      this.yourMoves = moves;
      this.phase = 'you';
    } else {
      this.yourMoves = [];
      this.phase = 'house';
    }
  }

  private play(m: number): void {
    const from = chessFrom(m);
    const to = chessTo(m);
    const piece = this.b[from]!;
    const flag = flagOf(m);
    const capSq = flag & F_EP ? to + (this.side === WHITE ? 8 : -8) : to;
    const captured = this.b[capSq]!;
    const mover = this.side;
    this.make(m);
    this.undo.length = 0;
    this.plies += 1;
    if (captured) {
      const units = VALUE[Math.abs(captured)]! / 100;
      const pts = Math.round(units * CHESS_POINTS.perPawnUnit) * (mover === WHITE ? 1 : -1);
      if (mover === WHITE) this.banked += Math.round(units * 45);
      this.addGamePoints(pts);
      this.emit(mover === WHITE ? 'capture' : 'lost', capSq, 0, Math.abs(pts));
    }
    const promo = chessPromo(m);
    if (promo) {
      const pts = Math.round(((VALUE[promo]! - 100) / 100) * CHESS_POINTS.perPawnUnit) * (mover === WHITE ? 1 : -1);
      this.addGamePoints(pts);
      this.emit('promote', to, 0, promo * mover);
    }
    const castle = flag & F_CASTLE;
    this.lastMove = {
      from,
      to,
      piece,
      captured,
      rookFrom: castle ? (to > from ? to + 1 : to - 2) : -1,
      rookTo: castle ? (to > from ? to - 1 : to + 1) : -1,
    };
    this.moveSeq += 1;
    this.emit(castle ? 'castle' : captured ? 'take' : 'move', to, 0, mover);
    this.beginTurn();
  }

  private addGamePoints(d: number): void {
    this.gamePoints += d;
    this.score = this.banked + Math.max(0, this.gamePoints);
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.phase !== 'you' || a < 0 || a > 3) return;
    const promo = CHESS_PROMO_PIECES[a]!;
    const m = this.yourMoves.find((mv) => chessFrom(mv) === x && chessTo(mv) === y && (chessPromo(mv) === 0 || chessPromo(mv) === promo));
    if (m === undefined) return;
    this.play(m);
  }

  private finishGame(result: ChessResult, reason: string): void {
    let gain = 0;
    if (result === 'win') {
      this.wins += 1;
      gain = CHESS_POINTS.win;
    } else if (result === 'draw') {
      this.draws += 1;
      gain = CHESS_POINTS.draw;
    } else this.losses += 1;
    this.banked += Math.max(0, this.gamePoints) + gain;
    this.gamePoints = 0;
    this.score = this.banked;
    this.lastGain = gain;
    this.lastResult = result;
    this.resultReason = reason;
    this.phase = 'result';
    this.resultMs = RESULT_PAUSE_MS;
    this.emit(result, -1, 0, gain);
  }

  protected override update(ms: number): void {
    if (this.phase === 'result') {
      this.resultMs -= ms;
      if (this.resultMs <= 0) {
        this.gameIndex += 1;
        this.newGame();
      }
      return;
    }
    this.gameMs += ms;
    this.turnMs += ms;
    if (this.phase === 'house' && this.turnMs >= this.cfg.aiThinkMs) {
      const m = this.searchMove(this.cfg.aiDepth, this.cfg.aiNodeCap, 8, this.rng);
      if (m < 0) return;
      this.play(m);
    }
  }

  /** Material balance in pawn units (positive = you ahead). */
  materialBalance(): number {
    let s = 0;
    for (let sq = 0; sq < 64; sq += 1) {
      const p = this.b[sq]!;
      if (p) s += (p > 0 ? 1 : -1) * VALUE[Math.abs(p)]!;
    }
    return Math.round(s / 100);
  }

  summary(): Record<string, unknown> {
    return { games: this.wins + this.draws + this.losses, wins: this.wins, draws: this.draws, losses: this.losses, plies: this.plies };
  }
}

export const CHESS_DUEL = defineTickGame<ChessDuelConfig, ChessDuelSim>({
  meta: {
    id: 'chess-duel',
    name: 'Chess Duel',
    category: 'strategy',
    description:
      'Play timed chess against a computer opponent. Build a material advantage, deliver checkmate, and play again until the session clock runs out.',
    instructions:
      'You play White. Tap a piece, then a highlighted square. Castling, en passant and promotion are supported. Draws are automatic on stalemate, insufficient material, a third repetition, 50 moves per side without a capture or pawn move, or 120 moves per side. White banks 45 points per pawn of captured material. Material gained and lost counts for about 15 points per pawn of value, floored at zero for each game. Checkmate adds 1,000 points for White and a draw adds 300. The next game starts automatically.',
    controls: 'Tap/click a piece, then a target square. Keyboard: arrows move the cursor, Space/Enter selects, Esc cancels.',
    displayOrder: 58,
    engineVersion: '1.0.0',
    width: 480,
    height: 660,
    inputBounds: { aMax: 3, xMax: 63, yMax: 63 },
    // Bound whole-round search work and replay payload size, even at the fastest legal cadence.
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 2,
    targetScoreByFee: [549, 824, 964, 1157],
    params: {
      aiDepth: { kind: 'int', min: 1, max: 4, def: 2, label: 'House max search depth (plies, plus captures)' },
      aiNodeCap: { kind: 'int', min: 200, max: 500, def: 500, label: 'House node budget per move' },
      aiThinkMs: { kind: 'int', min: 1800, max: 3000, def: 1800, label: 'House thinking pause (ms)' },
    },
  },
  create: (seed, cfg) => new ChessDuelSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'you' || sim.turnMs < 4500) return null;
    const m = sim.searchMove(2, 700, 25, rng);
    if (m < 0) return null;
    const promo = chessPromo(m);
    return [promo ? Math.max(0, CHESS_PROMO_PIECES.indexOf(promo)) : 0, chessFrom(m), chessTo(m)];
  },
});
