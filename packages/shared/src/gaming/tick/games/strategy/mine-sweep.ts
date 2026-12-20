import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface MineSweepConfig extends TickConfigBase {
  /** Mine density multiplier in percent applied to every level's base mine count. */
  mineDensityPct: number;
  /** Highest board level (levels grow from 8x8 up to 11x12). */
  maxLevel: number;
}

export const MINE_SWEEP_MAX_COLS = 11;
export const MINE_SWEEP_MAX_ROWS = 12;
/** Board sizes by level: [cols, rows, base mines]. */
export const MINE_SWEEP_LEVELS: [number, number, number][] = [
  [8, 8, 10],
  [9, 9, 13],
  [10, 10, 17],
  [11, 11, 22],
  [11, 12, 26],
];
export const MINE_SWEEP_POINTS = {
  perSafeCell: 10,
  clearBase: 150,
  clearPerLevel: 75,
  speedMax: 300,
  speedPerSecond: 2,
} as const;

/** Cell states. */
export const MINE_SWEEP_HIDDEN = 0;
export const MINE_SWEEP_OPEN = 1;
export const MINE_SWEEP_FLAG = 2;

export type MineSweepPhase = 'play' | 'boom' | 'cleared';

const PAUSE_MS = 1800;

/**
 * Mine Sweep: successive seeded minefields. Mines are placed only after the first reveal of a
 * board (never on or next to it), so the opening move is always safe. A mine ends that board
 * (not the round): a fresh board of the same level follows. Clearing a board levels up.
 * Inputs: a = 0 reveal, 1 toggle flag, 2 chord (open neighbours of a satisfied number); x = col, y = row.
 */
export class MineSweepSim extends TickSimBase {
  level = 1;
  cols = 8;
  rows = 8;
  mineCount = 10;
  mines = new Uint8Array(MINE_SWEEP_MAX_COLS * MINE_SWEEP_MAX_ROWS);
  adj = new Int8Array(MINE_SWEEP_MAX_COLS * MINE_SWEEP_MAX_ROWS);
  state = new Uint8Array(MINE_SWEEP_MAX_COLS * MINE_SWEEP_MAX_ROWS);
  generated = false;
  phase: MineSweepPhase = 'play';
  boardIndex = 0;
  boardMs = 0;
  /** Ms since the last applied action (bot pacing / client hints). */
  idleMs = 0;
  openedSafe = 0;
  /** Points earned on the current field (forfeited if a mine is hit). */
  boardPoints = 0;
  flags = 0;
  boardsCleared = 0;
  boardsLost = 0;
  totalSafe = 0;
  exploded = -1;
  lastGain = 0;
  private pauseMs = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: MineSweepConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:mine-sweep`);
    this.newBoard();
  }

  private newBoard(): void {
    const spec = MINE_SWEEP_LEVELS[Math.min(this.level, MINE_SWEEP_LEVELS.length) - 1]!;
    this.cols = spec[0];
    this.rows = spec[1];
    const n = this.cols * this.rows;
    this.mineCount = Math.max(3, Math.min(n - 10, Math.round((spec[2] * this.cfg.mineDensityPct) / 100)));
    this.mines.fill(0);
    this.adj.fill(0);
    this.state.fill(0);
    this.generated = false;
    this.phase = 'play';
    this.boardMs = 0;
    this.openedSafe = 0;
    this.boardPoints = 0;
    this.flags = 0;
    this.exploded = -1;
    this.emit('board', this.level, 0, this.boardIndex);
  }

  idx(x: number, y: number): number {
    return y * this.cols + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  /** Neighbour indices of (x, y). */
  neighbours(x: number, y: number): number[] {
    const out: number[] = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if ((dx || dy) && this.inBounds(x + dx, y + dy)) out.push(this.idx(x + dx, y + dy));
      }
    }
    return out;
  }

  /** Lay mines avoiding the first-clicked cell and its neighbours (deterministic from the seed). */
  private generate(sx: number, sy: number): void {
    const n = this.cols * this.rows;
    const banned = new Set([this.idx(sx, sy), ...this.neighbours(sx, sy)]);
    const pool: number[] = [];
    for (let i = 0; i < n; i += 1) if (!banned.has(i)) pool.push(i);
    for (let k = 0; k < this.mineCount && pool.length > 0; k += 1) {
      const j = Math.floor(this.rng() * pool.length);
      this.mines[pool[j]!] = 1;
      pool[j] = pool[pool.length - 1]!;
      pool.pop();
    }
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        let c = 0;
        for (const nb of this.neighbours(x, y)) c += this.mines[nb]!;
        this.adj[this.idx(x, y)] = c;
      }
    }
    this.generated = true;
  }

  private open(x: number, y: number): void {
    const start = this.idx(x, y);
    if (this.state[start] !== MINE_SWEEP_HIDDEN) return;
    if (this.mines[start]) {
      this.boom(start);
      return;
    }
    const stack = [start];
    let opened = 0;
    while (stack.length > 0) {
      const i = stack.pop()!;
      if (this.state[i] !== MINE_SWEEP_HIDDEN || this.mines[i]) continue;
      this.state[i] = MINE_SWEEP_OPEN;
      opened += 1;
      if (this.adj[i] === 0) {
        const ix = i % this.cols;
        const iy = Math.floor(i / this.cols);
        for (const nb of this.neighbours(ix, iy)) if (this.state[nb] === MINE_SWEEP_HIDDEN) stack.push(nb);
      }
    }
    if (opened > 0) {
      const gain = opened * MINE_SWEEP_POINTS.perSafeCell;
      this.openedSafe += opened;
      this.totalSafe += opened;
      this.score += gain;
      this.boardPoints += gain;
      this.emit(opened > 1 ? 'flood' : 'open', start, 0, gain);
    }
    if (this.openedSafe >= this.cols * this.rows - this.mineCount) this.clear();
  }

  private boom(cell: number): void {
    this.exploded = cell;
    this.phase = 'boom';
    this.pauseMs = PAUSE_MS;
    this.boardsLost += 1;
    // The field's tile points are forfeited (never more than were earned on it, so score >= 0).
    const lost = Math.min(this.score, this.boardPoints);
    this.score -= lost;
    this.lastGain = -lost;
    this.boardPoints = 0;
    this.emit('boom', cell, 0, lost);
  }

  private clear(): void {
    const P = MINE_SWEEP_POINTS;
    const speed = Math.max(0, P.speedMax - Math.floor(this.boardMs / 1000) * P.speedPerSecond);
    const gain = P.clearBase + P.clearPerLevel * this.level + speed;
    this.score += gain;
    this.lastGain = gain;
    this.boardsCleared += 1;
    this.phase = 'cleared';
    this.pauseMs = PAUSE_MS;
    // auto-flag the remaining mines for the victory view
    for (let i = 0; i < this.cols * this.rows; i += 1) if (this.mines[i] && this.state[i] !== MINE_SWEEP_FLAG) this.state[i] = MINE_SWEEP_FLAG;
    this.emit('cleared', this.level, 0, gain);
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.phase !== 'play' || !this.inBounds(x, y)) return;
    const i = this.idx(x, y);
    if (a === 0) {
      if (this.state[i] !== MINE_SWEEP_HIDDEN) return;
      if (!this.generated) this.generate(x, y);
      this.idleMs = 0;
      this.open(x, y);
    } else if (a === 1) {
      if (!this.generated || this.state[i] === MINE_SWEEP_OPEN) return;
      this.idleMs = 0;
      if (this.state[i] === MINE_SWEEP_FLAG) {
        this.state[i] = MINE_SWEEP_HIDDEN;
        this.flags -= 1;
        this.emit('unflag', i);
      } else {
        this.state[i] = MINE_SWEEP_FLAG;
        this.flags += 1;
        this.emit('flag', i);
      }
    } else if (a === 2) {
      if (this.state[i] !== MINE_SWEEP_OPEN || this.adj[i]! <= 0) return;
      const nbs = this.neighbours(x, y);
      let flagged = 0;
      for (const nb of nbs) if (this.state[nb] === MINE_SWEEP_FLAG) flagged += 1;
      if (flagged !== this.adj[i]) return;
      this.idleMs = 0;
      for (const nb of nbs) {
        if (this.phase !== 'play') break;
        if (this.state[nb] === MINE_SWEEP_HIDDEN) this.open(nb % this.cols, Math.floor(nb / this.cols));
      }
    }
  }

  protected override update(ms: number): void {
    this.idleMs += ms;
    if (this.phase === 'play') {
      if (this.generated) this.boardMs += ms;
      return;
    }
    this.pauseMs -= ms;
    if (this.pauseMs > 0) return;
    if (this.phase === 'cleared') this.level = Math.min(this.cfg.maxLevel, this.level + 1);
    this.boardIndex += 1;
    this.newBoard();
  }

  summary(): Record<string, unknown> {
    return { level: this.level, boardsCleared: this.boardsCleared, boardsLost: this.boardsLost, safeCells: this.totalSafe };
  }
}

/** Single-point deduction used by the verification bot: returns a safe action or null. */
function mineSweepDeduce(sim: MineSweepSim): [number, number, number] | null {
  for (let y = 0; y < sim.rows; y += 1) {
    for (let x = 0; x < sim.cols; x += 1) {
      const i = sim.idx(x, y);
      if (sim.state[i] !== MINE_SWEEP_OPEN || sim.adj[i]! === 0) continue;
      const nbs = sim.neighbours(x, y);
      let hidden = 0;
      let flagged = 0;
      for (const nb of nbs) {
        if (sim.state[nb] === MINE_SWEEP_HIDDEN) hidden += 1;
        else if (sim.state[nb] === MINE_SWEEP_FLAG) flagged += 1;
      }
      if (hidden === 0) continue;
      const need = sim.adj[i]! - flagged;
      if (need === hidden) {
        const nb = nbs.find((k) => sim.state[k] === MINE_SWEEP_HIDDEN)!;
        return [1, nb % sim.cols, Math.floor(nb / sim.cols)];
      }
      if (need === 0) return [2, x, y];
    }
  }
  return null;
}

export const MINE_SWEEP = defineTickGame<MineSweepConfig, MineSweepSim>({
  meta: {
    id: 'mine-sweep',
    name: 'Mine Sweep',
    category: 'strategy',
    description:
      'Clear hidden minefields using number clues. Your first tap is always safe; every cleared field grows the next one. Logic beats luck.',
    instructions:
      'Tap a tile to reveal it. A number tells how many of its 8 neighbours hide mines; empty areas open automatically. Flag suspected mines (Flag mode or long-press) and tap a satisfied number to open its neighbours. Each safe tile = 10 points; clearing a field = 150 + 75 x level + up to 300 speed bonus. Hitting a mine forfeits the tile points of that field (earlier fields are kept) and a fresh field of the same size follows.',
    controls: 'Tap/click to reveal; toggle Flag mode or long-press to flag; tap a number to open around it. Keyboard: arrows move, Space reveals, F flags.',
    displayOrder: 51,
    engineVersion: '1.0.0',
    width: 480,
    height: 680,
    inputBounds: { aMax: 2, xMax: MINE_SWEEP_MAX_COLS - 1, yMax: MINE_SWEEP_MAX_ROWS - 1 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [3992, 4498, 5220, 5962],
    params: {
      mineDensityPct: { kind: 'int', min: 70, max: 140, def: 100, label: 'Mine density (% of standard)' },
      maxLevel: { kind: 'int', min: 1, max: MINE_SWEEP_LEVELS.length, def: MINE_SWEEP_LEVELS.length, label: 'Largest field level' },
    },
  },
  create: (seed, cfg) => new MineSweepSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.phase !== 'play' || sim.idleMs < 1000) return null;
    if (!sim.generated) return [0, Math.floor(sim.cols / 2), Math.floor(sim.rows / 2)];
    const d = mineSweepDeduce(sim);
    if (d) return d;
    // No sure move: guess a hidden tile, preferring ones not touching any number.
    const free: number[] = [];
    const edge: number[] = [];
    for (let i = 0; i < sim.cols * sim.rows; i += 1) {
      if (sim.state[i] !== MINE_SWEEP_HIDDEN) continue;
      const touching = sim.neighbours(i % sim.cols, Math.floor(i / sim.cols)).some((nb) => sim.state[nb] === MINE_SWEEP_OPEN);
      (touching ? edge : free).push(i);
    }
    const pool = free.length > 0 ? free : edge;
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(rng() * pool.length)]!;
    return [0, pick % sim.cols, Math.floor(pick / sim.cols)];
  },
});
