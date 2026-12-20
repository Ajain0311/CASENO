import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface MergeTilesConfig extends TickConfigBase {
  boardSize: number;
  fourChancePct: number;
}

export const MERGE_DIRS = { up: 0, right: 1, down: 2, left: 3 } as const;

/** Slide-and-merge number tiles on a square board. One input per swipe (a = direction). */
export class MergeTilesSim extends TickSimBase {
  readonly n: number;
  cells: number[];
  moves = 0;
  best = 0;
  /** Per-cell id so the client can animate spawns/merges; deterministic. */
  ids: number[];
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: MergeTilesConfig) {
    super(cfg.sessionDurationSeconds);
    this.n = cfg.boardSize;
    this.cells = new Array(this.n * this.n).fill(0);
    this.ids = new Array(this.n * this.n).fill(0);
    this.rng = createSeededRng(`${seed}:merge-tiles`);
    this.spawn();
    this.spawn();
  }

  private spawn(): void {
    const empty: number[] = [];
    for (let i = 0; i < this.cells.length; i += 1) if (this.cells[i] === 0) empty.push(i);
    if (empty.length === 0) return;
    const idx = empty[Math.floor(this.rng() * empty.length)]!;
    const v = this.rng() * 100 < this.cfg.fourChancePct ? 4 : 2;
    this.cells[idx] = v;
    this.ids[idx] = this.nextId++;
    this.emit('spawn', idx, 0, v);
  }

  /** Index list of one line, ordered from the edge tiles slide toward. */
  private line(dir: number, k: number): number[] {
    const n = this.n;
    const out: number[] = [];
    for (let j = 0; j < n; j += 1) {
      if (dir === 0) out.push(j * n + k);
      else if (dir === 2) out.push((n - 1 - j) * n + k);
      else if (dir === 3) out.push(k * n + j);
      else out.push(k * n + (n - 1 - j));
    }
    return out;
  }

  canMove(dir: number): boolean {
    for (let k = 0; k < this.n; k += 1) {
      const idx = this.line(dir, k);
      for (let j = 1; j < idx.length; j += 1) {
        const v = this.cells[idx[j]!]!;
        if (v === 0) continue;
        const prev = this.cells[idx[j - 1]!]!;
        if (prev === 0 || prev === v) return true;
      }
    }
    return false;
  }

  input(a: number): void {
    if (this.over || a < 0 || a > 3 || !this.canMove(a)) return;
    let gained = 0;
    for (let k = 0; k < this.n; k += 1) {
      const idx = this.line(a, k);
      const vals = idx.map((i) => this.cells[i]!).filter((v) => v > 0);
      const ids = idx.map((i) => this.ids[i]!).filter((v) => v > 0);
      const outV: number[] = [];
      const outId: number[] = [];
      for (let j = 0; j < vals.length; j += 1) {
        if (j + 1 < vals.length && vals[j] === vals[j + 1]) {
          const v = vals[j]! * 2;
          outV.push(v);
          outId.push(this.nextId++);
          gained += v;
          this.emit('merge', idx[outV.length - 1], 0, v);
          j += 1;
        } else {
          outV.push(vals[j]!);
          outId.push(ids[j]!);
        }
      }
      for (let j = 0; j < idx.length; j += 1) {
        this.cells[idx[j]!] = outV[j] ?? 0;
        this.ids[idx[j]!] = outId[j] ?? 0;
      }
    }
    this.moves += 1;
    this.score += gained;
    for (const v of this.cells) if (v > this.best) this.best = v;
    this.emit('move', a);
    this.spawn();
    if (![0, 1, 2, 3].some((d) => this.canMove(d))) {
      this.emit('stuck');
      this.end();
    }
  }

  summary(): Record<string, unknown> {
    return { moves: this.moves, bestTile: this.best };
  }
}

export const MERGE_TILES = defineTickGame<MergeTilesConfig, MergeTilesSim>({
  meta: {
    id: 'merge-tiles',
    name: 'Merge Tiles',
    category: 'puzzle',
    description: 'Swipe the whole board to slide number tiles together. Matching tiles fuse and double — plan ahead before the grid fills up.',
    instructions:
      'Swipe or use the arrow keys to slide every tile. Two equal tiles that meet merge into one and add their value to your score. A new tile appears after every move; the round ends when no move is left or the timer runs out.',
    controls: 'Swipe, arrow keys or WASD.',
    displayOrder: 20,
    engineVersion: '1.0.0',
    width: 480,
    height: 560,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [6220, 6536, 6661, 7312],
    params: {
      boardSize: { kind: 'int', min: 4, max: 5, def: 4, label: 'Board size' },
      fourChancePct: { kind: 'int', min: 0, max: 40, def: 10, label: 'Chance a new tile is 4 (%)' },
    },
  },
  create: (seed, cfg) => new MergeTilesSim(seed, cfg),
  bot: (sim) => {
    if (sim.elapsedMs % 300 !== 0) return null;
    for (const d of [2, 3, 1, 0]) if (sim.canMove(d)) return [d];
    return null;
  },
});
