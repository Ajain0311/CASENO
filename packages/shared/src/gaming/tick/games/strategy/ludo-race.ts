import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface LudoRaceConfig extends TickConfigBase {
  /** Tokens per player (fewer = shorter games). */
  tokensPerPlayer: number;
  /** A roll of 1 may also bring a token out of base (6 always can). */
  enterOnOne: boolean;
  /** Pause per house action (ms). */
  aiStepMs: number;
}

/** Main-track squares (15x15 cross board), as [col, row], clockwise from player 0's start. */
export const LUDO_TRACK: [number, number][] = (() => {
  const t: [number, number][] = [];
  for (let c = 1; c <= 5; c += 1) t.push([c, 6]);
  for (let r = 5; r >= 0; r -= 1) t.push([6, r]);
  t.push([7, 0], [8, 0]);
  for (let r = 1; r <= 5; r += 1) t.push([8, r]);
  for (let c = 9; c <= 14; c += 1) t.push([c, 6]);
  t.push([14, 7], [14, 8]);
  for (let c = 13; c >= 9; c -= 1) t.push([c, 8]);
  for (let r = 9; r <= 14; r += 1) t.push([8, r]);
  t.push([7, 14], [6, 14]);
  for (let r = 13; r >= 9; r -= 1) t.push([6, r]);
  for (let c = 5; c >= 0; c -= 1) t.push([c, 8]);
  t.push([0, 7], [0, 6]);
  return t;
})();
export const LUDO_PLAYERS = 4;
/** Player 0 is you; 1..3 are house players (clockwise). */
export const LUDO_START = [0, 13, 26, 39];
export const LUDO_SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
/** Progress values: -1 base, 0..50 main track, 51..55 home column, 56 home. */
export const LUDO_HOME = 56;
const LAST_TRACK = 50;

/** Home-column cells [col,row] per player for progress 51..55. */
export const LUDO_HOME_COLUMN: [number, number][][] = [
  [1, 2, 3, 4, 5].map((c) => [c, 7] as [number, number]),
  [1, 2, 3, 4, 5].map((r) => [7, r] as [number, number]),
  [13, 12, 11, 10, 9].map((c) => [c, 7] as [number, number]),
  [13, 12, 11, 10, 9].map((r) => [7, r] as [number, number]),
];

export const LUDO_POINTS = {
  perSquare: 2,
  capture: 60,
  tokenHome: 100,
  win: 400,
} as const;

export type LudoPhase = 'roll' | 'move' | 'house' | 'result';

const RESULT_PAUSE_MS = 2800;
const SHOW_MS = 650;

/** Absolute track index of a token of `player` at main-track progress `p` (0..50). */
export const ludoAbsolute = (player: number, p: number): number => (LUDO_START[player]! + p) % 52;

/**
 * Ludo Race: you against three house players on a cross-shaped board. Dice come from the seeded
 * game rng (identical sequence for the same seed and actions). A 6 (or optionally a 1) brings a
 * token out; a 6 also grants another roll (not after three sixes). Landing on an opponent outside
 * the safe squares sends it home. Inputs: a = 0 roll; a = 1 move token x (0..3).
 */
export class LudoRaceSim extends TickSimBase {
  /** tokens[player][k] = progress. */
  tokens: number[][] = [];
  turn = 0;
  phase: LudoPhase = 'roll';
  die = 0;
  rollSeq = 0;
  sixes = 0;
  turnMs = 0;
  gameIndex = 0;
  wins = 0;
  places: number[] = [];
  captures = 0;
  timesCaptured = 0;
  tokensHome = 0;
  lastMover = -1;
  lastToken = -1;
  lastResultWin = false;
  lastGain = 0;
  winner = -1;
  private banked = 0;
  private pendingPass = false;
  private resultMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: LudoRaceConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ludo-race`);
    this.newGame();
  }

  private newGame(): void {
    this.tokens = Array.from({ length: LUDO_PLAYERS }, () => new Array(this.cfg.tokensPerPlayer).fill(-1));
    this.turn = this.gameIndex % LUDO_PLAYERS === 0 ? 0 : Math.floor(this.rng() * LUDO_PLAYERS);
    this.die = 0;
    this.sixes = 0;
    this.winner = -1;
    this.lastMover = -1;
    this.lastToken = -1;
    this.beginTurn();
    this.emit('newgame', this.gameIndex);
  }

  private beginTurn(): void {
    this.turnMs = 0;
    this.pendingPass = false;
    this.phase = this.turn === 0 ? 'roll' : 'house';
  }

  /** Can token k of `player` move by `d`? */
  canMove(player: number, k: number, d: number): boolean {
    const p = this.tokens[player]![k]!;
    if (p === LUDO_HOME) return false;
    if (p < 0) return d === 6 || (d === 1 && this.cfg.enterOnOne);
    return p + d <= LUDO_HOME;
  }

  movable(player: number, d: number): number[] {
    const out: number[] = [];
    for (let k = 0; k < this.cfg.tokensPerPlayer; k += 1) if (this.canMove(player, k, d)) out.push(k);
    return out;
  }

  /** Where token k of `player` would land (progress) with roll `d`. */
  target(player: number, k: number, d: number): number {
    const p = this.tokens[player]![k]!;
    return p < 0 ? 0 : p + d;
  }

  /** Opponent tokens at absolute square `abs` (main track only). */
  occupants(abs: number, except: number): [number, number][] {
    const out: [number, number][] = [];
    for (let pl = 0; pl < LUDO_PLAYERS; pl += 1) {
      if (pl === except) continue;
      this.tokens[pl]!.forEach((p, k) => {
        if (p >= 0 && p <= LAST_TRACK && ludoAbsolute(pl, p) === abs) out.push([pl, k]);
      });
    }
    return out;
  }

  private progressSum(): number {
    let s = 0;
    for (const p of this.tokens[0]!) if (p >= 0) s += p + 1;
    return s;
  }

  private refreshScore(): void {
    this.score = this.banked + LUDO_POINTS.perSquare * this.progressSum();
  }

  private roll(): void {
    this.die = 1 + Math.floor(this.rng() * 6);
    this.rollSeq += 1;
    this.sixes = this.die === 6 ? this.sixes + 1 : 0;
    this.emit('roll', this.turn, 0, this.die);
  }

  private move(player: number, k: number): void {
    const d = this.die;
    const to = this.target(player, k, d);
    this.tokens[player]![k] = to;
    this.lastMover = player;
    this.lastToken = k;
    this.emit('move', player, k, to);
    if (to <= LAST_TRACK) {
      const abs = ludoAbsolute(player, to);
      if (!LUDO_SAFE.includes(abs)) {
        for (const [pl, kk] of this.occupants(abs, player)) {
          this.tokens[pl]![kk] = -1;
          if (player === 0) {
            this.banked += LUDO_POINTS.capture;
            this.captures += 1;
          }
          if (pl === 0) this.timesCaptured += 1;
          this.emit('capture', player, pl, abs);
        }
      }
    }
    if (to === LUDO_HOME) {
      if (player === 0) {
        this.banked += LUDO_POINTS.tokenHome;
        this.tokensHome += 1;
      }
      this.emit('home', player, k);
      if (this.tokens[player]!.every((p) => p === LUDO_HOME)) {
        this.refreshScore();
        this.finishGame(player);
        return;
      }
    }
    this.refreshScore();
    this.afterMove();
  }

  /** Another roll after a six (max three in a row), otherwise the next player. */
  private afterMove(): void {
    if (this.die === 6 && this.sixes < 3) {
      this.turnMs = 0;
      this.phase = this.turn === 0 ? 'roll' : 'house';
      return;
    }
    this.nextPlayer();
  }

  private nextPlayer(): void {
    this.sixes = 0;
    this.turn = (this.turn + 1) % LUDO_PLAYERS;
    this.beginTurn();
  }

  private finishGame(winner: number): void {
    this.winner = winner;
    const youWin = winner === 0;
    const gain = youWin ? LUDO_POINTS.win : 0;
    if (youWin) this.wins += 1;
    this.banked += gain + LUDO_POINTS.perSquare * this.progressSum();
    this.score = this.banked;
    this.lastGain = gain;
    this.lastResultWin = youWin;
    this.phase = 'result';
    this.resultMs = RESULT_PAUSE_MS;
    this.emit(youWin ? 'win' : 'loss', winner, 0, gain);
  }

  input(a: number, x: number): void {
    if (this.over || this.turn !== 0) return;
    if (a === 0 && this.phase === 'roll') {
      this.roll();
      const opts = this.movable(0, this.die);
      if (this.sixes >= 3 || opts.length === 0) {
        this.phase = 'move';
        this.pendingPass = true;
        this.turnMs = 0;
        this.emit('nomove', 0, 0, this.die);
      } else {
        this.phase = 'move';
        this.turnMs = 0;
      }
    } else if (a === 1 && this.phase === 'move' && !this.pendingPass) {
      if (x < 0 || x >= this.cfg.tokensPerPlayer || !this.canMove(0, x, this.die)) return;
      this.move(0, x);
    }
  }

  /** House choice: capture > finish > leave base > reach safety > escape danger > furthest ahead. */
  private houseChoice(player: number, opts: number[]): number {
    let best = opts[0]!;
    let bestV = -Infinity;
    for (const k of opts) {
      const from = this.tokens[player]![k]!;
      const to = this.target(player, k, this.die);
      let v = this.rng() * 0.5;
      if (to <= LAST_TRACK) {
        const abs = ludoAbsolute(player, to);
        if (!LUDO_SAFE.includes(abs) && this.occupants(abs, player).length > 0) v += 50;
        if (LUDO_SAFE.includes(abs)) v += 6;
        if (this.threatened(player, to)) v -= 12;
      }
      if (to === LUDO_HOME) v += 30;
      if (from < 0) v += 20;
      if (from >= 0 && from <= LAST_TRACK && this.threatened(player, from)) v += 10;
      if (to > LAST_TRACK) v += 8;
      v += to * 0.1;
      if (v > bestV) {
        bestV = v;
        best = k;
      }
    }
    return best;
  }

  /** Is a token of `player` at progress p within 1..6 squares ahead of an opponent token? */
  threatened(player: number, p: number): boolean {
    if (p < 0 || p > LAST_TRACK) return false;
    const abs = ludoAbsolute(player, p);
    if (LUDO_SAFE.includes(abs)) return false;
    for (let pl = 0; pl < LUDO_PLAYERS; pl += 1) {
      if (pl === player) continue;
      for (const q of this.tokens[pl]!) {
        if (q < 0 || q > LAST_TRACK) continue;
        const dist = (abs - ludoAbsolute(pl, q) + 52) % 52;
        if (dist >= 1 && dist <= 6) return true;
      }
    }
    return false;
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
    this.turnMs += ms;
    if (this.turn === 0) {
      if (this.phase !== 'move' || this.turnMs < SHOW_MS) return;
      if (this.pendingPass) {
        this.nextPlayer();
        return;
      }
      // A single legal move is played automatically.
      const opts = this.movable(0, this.die);
      const distinct = new Set(opts.map((k) => this.tokens[0]![k]));
      if (opts.length > 0 && distinct.size === 1) this.move(0, opts[0]!);
      return;
    }
    if (this.turnMs < this.cfg.aiStepMs) return;
    this.turnMs = 0;
    if (this.die === 0 || this.phase === 'house') {
      this.roll();
      this.phase = 'move';
      return;
    }
    const opts = this.movable(this.turn, this.die);
    if (this.sixes >= 3 || opts.length === 0) {
      this.nextPlayer();
      return;
    }
    this.move(this.turn, this.houseChoice(this.turn, opts));
  }

  summary(): Record<string, unknown> {
    return { games: this.gameIndex + (this.phase === 'result' ? 1 : 0), wins: this.wins, captures: this.captures, home: this.tokensHome, captured: this.timesCaptured };
  }
}

export const LUDO_RACE = defineTickGame<LudoRaceConfig, LudoRaceSim>({
  meta: {
    id: 'ludo-race',
    name: 'Ludo Race',
    category: 'strategy',
    description:
      'Race your tokens around the cross-shaped board against three house players. Pick the right token each roll: capture rivals, hide on star squares and slip into your home lane.',
    instructions:
      'Tap Roll, then tap the token to move (a single option moves by itself). A 6 (or a 1) brings a token out and a 6 rolls again. Landing on a rival outside the star/start squares sends it back to base. Every square your tokens have advanced = 2 points (lost if captured), capture = 60, token home = 100, finishing first = 400. Games repeat until the timer ends.',
    controls: 'Tap Roll and tokens. Keyboard: Space/Enter rolls, 1-4 picks a token.',
    displayOrder: 57,
    engineVersion: '1.0.0',
    width: 480,
    height: 660,
    inputBounds: { aMax: 1, xMax: 3, yMax: 0 },
    session: { def: 300, min: 120, max: 900 },
    targetScoreByFee: [350, 550, 720, 1100],
    params: {
      tokensPerPlayer: { kind: 'int', min: 2, max: 4, def: 2, label: 'Tokens per player' },
      enterOnOne: { kind: 'bool', def: true, label: 'A roll of 1 also brings a token out' },
      aiStepMs: { kind: 'int', min: 200, max: 1200, def: 350, label: 'House pause per action (ms)' },
    },
  },
  create: (seed, cfg) => new LudoRaceSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.turn !== 0) return null;
    if (sim.phase === 'roll') return sim.turnMs >= 700 ? [0] : null;
    if (sim.phase !== 'move' || sim.turnMs < 500) return null;
    const opts = sim.movable(0, sim.die);
    if (opts.length === 0) return null;
    let best = opts[0]!;
    let bestV = -Infinity;
    for (const k of opts) {
      const from = sim.tokens[0]![k]!;
      const to = sim.target(0, k, sim.die);
      let v = rng() * 4;
      if (to <= 50 && !LUDO_SAFE.includes(ludoAbsolute(0, to)) && sim.occupants(ludoAbsolute(0, to), 0).length > 0) v += 30;
      if (to === LUDO_HOME) v += 15;
      if (from < 0) v += 10;
      if (to <= 50 && sim.threatened(0, to)) v -= 4;
      if (v > bestV) {
        bestV = v;
        best = k;
      }
    }
    return [1, best];
  },
});
