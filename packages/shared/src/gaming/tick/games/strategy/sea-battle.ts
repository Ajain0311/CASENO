import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface SeaBattleConfig extends TickConfigBase {
  /** House hunts on a checkerboard pattern (stronger) when true. */
  aiParity: boolean;
  /** House "aiming" pause before each shot (ms). */
  aiThinkMs: number;
  /** Fleet re-rolls allowed before each battle. */
  fleetRerolls: number;
}

export const SEA_BATTLE_SIZE = 10;
export const SEA_BATTLE_FLEET = [5, 4, 3, 3, 2];
/** Shot-board cell states. */
export const SEA_UNKNOWN = 0;
export const SEA_MISS = 1;
export const SEA_HIT = 2;
export const SEA_SUNK = 3;

export const SEA_BATTLE_POINTS = {
  hit: 15,
  sinkPerCell: 20,
  win: 800,
  /** Win bonus per shot under 100 that you did not need. */
  perSpareShot: 8,
} as const;

export interface SeaShip {
  cells: number[];
  hits: number;
}

export type SeaPhase = 'setup' | 'you' | 'house' | 'result';

const N = SEA_BATTLE_SIZE;
const CELLS = N * N;
const RESULT_PAUSE_MS = 2800;

/** One side's fleet and the opponent's view of it. */
class SeaBoard {
  ships: SeaShip[] = [];
  /** Ship index + 1 per cell, 0 = water. */
  grid = new Int8Array(CELLS);
  /** What the opponent knows about this board. */
  shots = new Int8Array(CELLS);

  place(rng: () => number): void {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      this.ships = [];
      this.grid.fill(0);
      let ok = true;
      for (const len of SEA_BATTLE_FLEET) {
        let placed = false;
        for (let tries = 0; tries < 300 && !placed; tries += 1) {
          const horiz = rng() < 0.5;
          const r = Math.floor(rng() * (horiz ? N : N - len + 1));
          const c = Math.floor(rng() * (horiz ? N - len + 1 : N));
          const cells: number[] = [];
          for (let k = 0; k < len; k += 1) cells.push(horiz ? r * N + c + k : (r + k) * N + c);
          if (cells.every((i) => this.clearAround(i))) {
            this.ships.push({ cells, hits: 0 });
            for (const i of cells) this.grid[i] = this.ships.length;
            placed = true;
          }
        }
        if (!placed) {
          ok = false;
          break;
        }
      }
      if (ok) break;
    }
    this.shots.fill(0);
  }

  /** No ship on `i` or any of its 8 neighbours (ships never touch). */
  private clearAround(i: number): boolean {
    const r = Math.floor(i / N);
    const c = i % N;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < N && cc >= 0 && cc < N && this.grid[rr * N + cc] !== 0) return false;
      }
    }
    return true;
  }

  /** Resolve a shot; returns 'miss' | 'hit' | 'sunk' (sunk ships' surroundings are marked). */
  fire(i: number): 'miss' | 'hit' | 'sunk' {
    const id = this.grid[i]!;
    if (id === 0) {
      this.shots[i] = SEA_MISS;
      return 'miss';
    }
    const ship = this.ships[id - 1]!;
    ship.hits += 1;
    this.shots[i] = SEA_HIT;
    if (ship.hits < ship.cells.length) return 'hit';
    for (const s of ship.cells) {
      this.shots[s] = SEA_SUNK;
      const r = Math.floor(s / N);
      const c = s % N;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N && this.shots[rr * N + cc] === SEA_UNKNOWN) this.shots[rr * N + cc] = SEA_MISS;
        }
      }
    }
    return 'sunk';
  }

  afloat(): number {
    return this.ships.filter((s) => s.hits < s.cells.length).length;
  }
}

/** Hunt/target shot selection over a shot board (used by the house and by the verification bot). */
function seaPickTarget(shots: Int8Array, rng: () => number, parity: boolean): number {
  const open = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N && shots[r * N + c] === SEA_UNKNOWN;
  const hits: number[] = [];
  for (let i = 0; i < CELLS; i += 1) if (shots[i] === SEA_HIT) hits.push(i);
  if (hits.length > 0) {
    const inLine: number[] = [];
    const adj: number[] = [];
    for (const h of hits) {
      const r = Math.floor(h / N);
      const c = h % N;
      for (const [dr, dc] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ] as const) {
        if (!open(r + dr, c + dc)) continue;
        const cell = (r + dr) * N + (c + dc);
        const behind = r - dr >= 0 && r - dr < N && c - dc >= 0 && c - dc < N && shots[(r - dr) * N + (c - dc)] === SEA_HIT;
        (behind ? inLine : adj).push(cell);
      }
    }
    const pool = inLine.length > 0 ? inLine : adj;
    if (pool.length > 0) return pool[Math.floor(rng() * pool.length)]!;
  }
  const hunt: number[] = [];
  const any: number[] = [];
  for (let i = 0; i < CELLS; i += 1) {
    if (shots[i] !== SEA_UNKNOWN) continue;
    any.push(i);
    if (!parity || (Math.floor(i / N) + (i % N)) % 2 === 0) hunt.push(i);
  }
  const pool = hunt.length > 0 ? hunt : any;
  return pool.length > 0 ? pool[Math.floor(rng() * pool.length)]! : -1;
}

/**
 * Sea Battle: place a fleet (seeded auto-placement with re-rolls), then trade shots with the house
 * on 10x10 grids. Ships never touch; sunk ships reveal their surroundings. Battles repeat until the
 * timer ends. Inputs: a = 0 fire at x (0..99); a = 1 re-roll fleet; a = 2 start battle.
 */
export class SeaBattleSim extends TickSimBase {
  /** Your fleet (the house shoots at it). */
  home = new SeaBoard();
  /** House fleet (you shoot at it). */
  enemy = new SeaBoard();
  phase: SeaPhase = 'setup';
  battleIndex = 0;
  turnMs = 0;
  battleMs = 0;
  rerollsLeft = 0;
  shotsFired = 0;
  hitsLanded = 0;
  totalShots = 0;
  totalHits = 0;
  wins = 0;
  losses = 0;
  lastShot = -1;
  lastHouseShot = -1;
  lastResult: 'win' | 'loss' | null = null;
  lastGain = 0;
  private resultMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: SeaBattleConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sea-battle`);
    this.newBattle();
  }

  private newBattle(): void {
    this.enemy.place(this.rng);
    this.home.place(this.rng);
    this.rerollsLeft = this.cfg.fleetRerolls;
    this.phase = 'setup';
    this.turnMs = 0;
    this.battleMs = 0;
    this.shotsFired = 0;
    this.hitsLanded = 0;
    this.lastShot = -1;
    this.lastHouseShot = -1;
    this.emit('setup', this.battleIndex);
  }

  input(a: number, x: number): void {
    if (this.over) return;
    if (this.phase === 'setup') {
      if (a === 1 && this.rerollsLeft > 0) {
        this.rerollsLeft -= 1;
        this.home.place(this.rng);
        this.emit('reroll');
      } else if (a === 2) {
        this.phase = this.battleIndex % 2 === 0 ? 'you' : 'house';
        this.turnMs = 0;
        this.emit('start');
      }
      return;
    }
    if (a !== 0 || this.phase !== 'you' || x < 0 || x >= CELLS || this.enemy.shots[x] !== SEA_UNKNOWN) return;
    const res = this.enemy.fire(x);
    this.shotsFired += 1;
    this.totalShots += 1;
    this.lastShot = x;
    if (res === 'miss') {
      this.emit('miss', x);
    } else {
      this.hitsLanded += 1;
      this.totalHits += 1;
      let gain = SEA_BATTLE_POINTS.hit;
      if (res === 'sunk') {
        const ship = this.enemy.ships[this.enemy.grid[x]! - 1]!;
        gain += SEA_BATTLE_POINTS.sinkPerCell * ship.cells.length;
      }
      this.score += gain;
      this.emit(res, x, 0, gain);
      if (this.enemy.afloat() === 0) {
        this.finish('win');
        return;
      }
    }
    this.phase = 'house';
    this.turnMs = 0;
  }

  private finish(result: 'win' | 'loss'): void {
    let gain = 0;
    if (result === 'win') {
      this.wins += 1;
      gain = SEA_BATTLE_POINTS.win + Math.max(0, 100 - this.shotsFired) * SEA_BATTLE_POINTS.perSpareShot;
    } else this.losses += 1;
    this.score += gain;
    this.lastGain = gain;
    this.lastResult = result;
    this.phase = 'result';
    this.resultMs = RESULT_PAUSE_MS;
    this.emit(result, -1, 0, gain);
  }

  protected override update(ms: number): void {
    if (this.phase === 'result') {
      this.resultMs -= ms;
      if (this.resultMs <= 0) {
        this.battleIndex += 1;
        this.newBattle();
      }
      return;
    }
    this.turnMs += ms;
    if (this.phase === 'setup') return;
    this.battleMs += ms;
    if (this.phase === 'house' && this.turnMs >= this.cfg.aiThinkMs) {
      const t = seaPickTarget(this.home.shots, this.rng, this.cfg.aiParity);
      if (t < 0) {
        this.phase = 'you';
        return;
      }
      const res = this.home.fire(t);
      this.lastHouseShot = t;
      this.emit(res === 'miss' ? 'hmiss' : res === 'hit' ? 'hhit' : 'hsunk', t);
      if (this.home.afloat() === 0) {
        this.finish('loss');
        return;
      }
      this.phase = 'you';
      this.turnMs = 0;
    }
  }

  accuracyPct(): number {
    return this.totalShots > 0 ? Math.round((this.totalHits * 100) / this.totalShots) : 0;
  }

  summary(): Record<string, unknown> {
    return { battles: this.wins + this.losses, wins: this.wins, losses: this.losses, shots: this.totalShots, hits: this.totalHits };
  }
}

export const SEA_BATTLE = defineTickGame<SeaBattleConfig, SeaBattleSim>({
  meta: {
    id: 'sea-battle',
    name: 'Sea Battle',
    category: 'strategy',
    description:
      'Hide your fleet, then hunt the house fleet shot by shot on a 10x10 sea. Read the hits, chase the ship and sink it before your own fleet goes down.',
    instructions:
      'Your fleet (5, 4, 3, 3 and 2 cells; ships never touch) is placed for you; re-roll it if you like, then start. Tap a square of the enemy sea to fire; you and the house take turns. Hit = 15, sinking = 20 per ship cell, winning = 800 + 8 for every shot under 100 you did not need. Battles repeat until the timer ends.',
    controls: 'Tap or click to fire. Keyboard: arrows aim, Space/Enter fires; R re-rolls, S starts.',
    displayOrder: 55,
    engineVersion: '1.0.0',
    width: 480,
    height: 720,
    inputBounds: { aMax: 2, xMax: CELLS - 1, yMax: 0 },
    session: { def: 300, min: 120, max: 900 },
    targetScoreByFee: [1800, 2800, 3300, 4400],
    params: {
      aiParity: { kind: 'bool', def: true, label: 'House hunts on a checkerboard pattern' },
      aiThinkMs: { kind: 'int', min: 200, max: 1500, def: 650, label: 'House aiming pause (ms)' },
      fleetRerolls: { kind: 'int', min: 0, max: 10, def: 5, label: 'Fleet re-rolls per battle' },
    },
  },
  create: (seed, cfg) => new SeaBattleSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase === 'setup') return sim.turnMs >= 1500 ? [2] : null;
    if (sim.phase !== 'you' || sim.turnMs < 1200) return null;
    const t = seaPickTarget(sim.enemy.shots, rng, rng() < 0.5);
    return t >= 0 ? [0, t] : null;
  },
});
