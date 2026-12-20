import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface MazeEscapeConfig extends TickConfigBase {
  cellMs: number;
  gemPoints: number;
  exitPoints: number;
  speedPoints: number;
}

/** Maze sizes per level as [cols, rows]; the last one repeats. */
export const MAZE_ESCAPE_SIZES: readonly [number, number][] = [
  [7, 9],
  [9, 11],
  [11, 13],
  [13, 15],
  [15, 19],
];
export const MAZE_ESCAPE_BREAK_MS = 1200;
/** Open-side bits per cell, indexed by direction 0 up, 1 right, 2 down, 3 left. */
export const MAZE_ESCAPE_BITS = [1, 2, 4, 8] as const;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const STOP = 4;

/**
 * Seeded perfect mazes (recursive backtracker). The runner glides cell to cell: a = 0..3 turns
 * or starts in that direction (buffered until the next cell), a = 4 stops at the next cell.
 * Corridors and bends are followed automatically; the runner waits at junctions and dead ends.
 * Gems score, reaching the exit scores plus a speed bonus and opens a bigger maze.
 */
export class MazeEscapeSim extends TickSimBase {
  cols = 7;
  rows = 9;
  open: number[] = [];
  gems = new Set<number>();
  level = 0;
  pos = 0;
  /** Direction of travel (-1 = standing). */
  dir = -1;
  want = -1;
  /** Progress (ms) toward the next cell while moving. */
  prog = 0;
  /** Increments whenever the runner comes to a stop (lets clients re-apply held keys). */
  stops = 0;
  exit = 0;
  par = 0;
  gemsTaken = 0;
  breakMs = 0;
  lastLevelGain = 0;
  private levelStart = 0;
  private stopAfter = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: MazeEscapeConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:maze-escape`);
    this.build();
  }

  canGo(cell: number, d: number): boolean {
    return d >= 0 && d < 4 && ((this.open[cell] ?? 0) & MAZE_ESCAPE_BITS[d]!) !== 0;
  }

  step1(cell: number, d: number): number {
    return cell + DY[d]! * this.cols + DX[d]!;
  }

  /** BFS distances from a cell (used for par and by the reference bot). */
  distances(from: number): number[] {
    const dist = new Array<number>(this.cols * this.rows).fill(-1);
    dist[from] = 0;
    const q = [from];
    for (let h = 0; h < q.length; h += 1) {
      const c = q[h]!;
      for (let d = 0; d < 4; d += 1) {
        if (!this.canGo(c, d)) continue;
        const n = this.step1(c, d);
        if (dist[n]! < 0) {
          dist[n] = dist[c]! + 1;
          q.push(n);
        }
      }
    }
    return dist;
  }

  private build(): void {
    const sz = MAZE_ESCAPE_SIZES[Math.min(this.level, MAZE_ESCAPE_SIZES.length - 1)]!;
    this.level += 1;
    this.cols = sz[0];
    this.rows = sz[1];
    const n = this.cols * this.rows;
    this.open = new Array<number>(n).fill(0);
    const seen = new Array<boolean>(n).fill(false);
    const stack = [0];
    seen[0] = true;
    while (stack.length > 0) {
      const c = stack[stack.length - 1]!;
      const x = c % this.cols;
      const y = Math.floor(c / this.cols);
      const opts: number[] = [];
      for (let d = 0; d < 4; d += 1) {
        const nx = x + DX[d]!;
        const ny = y + DY[d]!;
        if (nx >= 0 && ny >= 0 && nx < this.cols && ny < this.rows && !seen[ny * this.cols + nx]) opts.push(d);
      }
      if (opts.length === 0) {
        stack.pop();
        continue;
      }
      const d = opts[Math.floor(this.rng() * opts.length)]!;
      const nb = c + DY[d]! * this.cols + DX[d]!;
      this.open[c] = this.open[c]! | MAZE_ESCAPE_BITS[d]!;
      this.open[nb] = this.open[nb]! | MAZE_ESCAPE_BITS[(d + 2) % 4]!;
      seen[nb] = true;
      stack.push(nb);
    }
    this.pos = 0;
    this.exit = n - 1;
    this.dir = -1;
    this.want = -1;
    this.prog = 0;
    this.stopAfter = false;
    this.gems = new Set();
    const count = 2 + this.level;
    for (let k = 0; k < count * 20 && this.gems.size < count; k += 1) {
      const c = Math.floor(this.rng() * n);
      if (c !== 0 && c !== this.exit) this.gems.add(c);
    }
    this.par = this.distances(0)[this.exit] ?? 0;
    this.levelStart = this.elapsedMs;
    this.emit('maze', this.level);
  }

  input(a: number): void {
    if (this.over || this.breakMs > 0 || a < 0 || a > STOP) return;
    if (a === STOP) {
      this.want = -1;
      if (this.dir >= 0) this.stopAfter = true;
      return;
    }
    this.stopAfter = false;
    if (this.dir < 0) {
      if (this.canGo(this.pos, a)) {
        this.dir = a;
        this.prog = 0;
        this.want = -1;
      }
      return;
    }
    if (a === (this.dir + 2) % 4) {
      // turn around mid-corridor
      this.pos = this.step1(this.pos, this.dir);
      this.dir = a;
      this.prog = Math.max(0, this.cfg.cellMs - this.prog);
      this.want = -1;
      return;
    }
    if (a !== this.dir) this.want = a;
  }

  protected override update(ms: number): void {
    if (this.breakMs > 0) {
      this.breakMs -= ms;
      if (this.breakMs <= 0) {
        this.breakMs = 0;
        this.build();
      }
      return;
    }
    if (this.dir < 0) return;
    this.prog += ms;
    if (this.prog < this.cfg.cellMs) return;
    this.prog = 0;
    this.pos = this.step1(this.pos, this.dir);
    if (this.gems.delete(this.pos)) {
      this.gemsTaken += 1;
      this.score += this.cfg.gemPoints;
      this.emit('gem', this.pos, 0, this.cfg.gemPoints);
    }
    if (this.pos === this.exit) {
      const spare = Math.max(0, this.par * this.cfg.cellMs * 2 + 3000 - (this.elapsedMs - this.levelStart));
      const gain = this.cfg.exitPoints + this.level * 20 + Math.floor(spare / 1000) * this.cfg.speedPoints;
      this.score += gain;
      this.lastLevelGain = gain;
      this.dir = -1;
      this.breakMs = MAZE_ESCAPE_BREAK_MS;
      this.emit('exit', this.level, 0, gain);
      return;
    }
    if (this.stopAfter) {
      this.stopAfter = false;
      this.halt();
      return;
    }
    if (this.want >= 0 && this.canGo(this.pos, this.want)) {
      this.dir = this.want;
      this.want = -1;
      this.emit('turn', this.pos);
      return;
    }
    const back = (this.dir + 2) % 4;
    const exits: number[] = [];
    for (let d = 0; d < 4; d += 1) if (d !== back && this.canGo(this.pos, d)) exits.push(d);
    if (exits.length === 1) this.dir = exits[0]!;
    else this.halt();
  }

  private halt(): void {
    this.dir = -1;
    this.want = -1;
    this.stops += 1;
    this.emit('stop', this.pos);
  }

  summary(): Record<string, unknown> {
    return { level: this.level, gems: this.gemsTaken };
  }
}

const mazeMemo = new WeakMap<MazeEscapeSim, { stops: number; at: number; level: number }>();

export const MAZE_ESCAPE = defineTickGame<MazeEscapeConfig, MazeEscapeSim>({
  meta: {
    id: 'maze-escape',
    name: 'Maze Escape',
    category: 'puzzle',
    description: 'Glide through freshly carved mazes, scoop up gems and find the exit before the clock runs out. Every exit opens a bigger maze.',
    instructions:
      'Swipe, tap a direction or use the arrow keys to run. Your runner follows corridors and bends on its own and waits at every junction for your next choice. Gems add points; reaching the glowing exit scores a bonus that grows the faster you escape, then a larger maze appears.',
    controls: 'Swipe or tap toward a direction, or arrows/WASD (Space to stop).',
    displayOrder: 26,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: STOP, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2938, 3047, 3172, 3436],
    params: {
      cellMs: { kind: 'int', min: 70, max: 250, def: 115, label: 'Time to cross one cell (ms)' },
      gemPoints: { kind: 'int', min: 0, max: 200, def: 25, label: 'Points per gem' },
      exitPoints: { kind: 'int', min: 0, max: 1000, def: 100, label: 'Points for reaching the exit' },
      speedPoints: { kind: 'int', min: 0, max: 50, def: 6, label: 'Speed bonus per second saved' },
    },
  },
  create: (seed, cfg) => new MazeEscapeSim(seed, cfg),
  bot: (sim, rng) => {
    let m = mazeMemo.get(sim);
    if (!m) {
      m = { stops: -1, at: 0, level: 0 };
      mazeMemo.set(sim, m);
    }
    if (sim.breakMs > 0 || sim.dir >= 0) return null;
    const key = sim.stops * 1000 + sim.level;
    if (m.stops !== key) {
      m.stops = key;
      // a moment to read the junction; a fresh maze takes longer to scan
      m.at = sim.elapsedMs + Math.round((m.level !== sim.level ? 1400 : 220) + rng() * 450);
      m.level = sim.level;
    }
    if (sim.elapsedMs < m.at) return null;
    const fromHere = sim.distances(sim.pos);
    const fromExit = sim.distances(sim.exit);
    let target = sim.exit;
    let bestCost = Infinity;
    for (const g of sim.gems) {
      const detour = fromHere[g]! + fromExit[g]! - fromHere[sim.exit]!;
      if (detour <= 10 && fromHere[g]! < bestCost) {
        bestCost = fromHere[g]!;
        target = g;
      }
    }
    // walk back from target to find the first step
    const dist = fromHere;
    let c = target;
    let guard = 0;
    while (dist[c]! > 1 && guard++ < 1000) {
      for (let d = 0; d < 4; d += 1) {
        if (sim.canGo(c, d) && dist[sim.step1(c, d)] === dist[c]! - 1) {
          c = sim.step1(c, d);
          break;
        }
      }
    }
    for (let d = 0; d < 4; d += 1) if (sim.canGo(sim.pos, d) && sim.step1(sim.pos, d) === c) {
      m.at = sim.elapsedMs + 400; // avoid re-sending while starting
      return [d];
    }
    return null;
  },
});
