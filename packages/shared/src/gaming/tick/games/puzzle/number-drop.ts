import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface NumberDropConfig extends TickConfigBase {
  mergePoints: number;
}

export interface NumberDropTile {
  readonly id: number;
  readonly value: number;
}

export const NUMBER_DROP_COLS = 6;
export const NUMBER_DROP_ROWS = 8;
export const NUMBER_DROP_INPUT_CAP = 8;

// Columns store tiles from the floor upwards, so the next drop always lands at column.length.
export class NumberDropSim extends TickSimBase {
  readonly columns: NumberDropTile[][] = Array.from({ length: NUMBER_DROP_COLS }, () => []);
  next: number;
  following: number;
  drops = 0;
  best = 0;
  longestChain = 0;
  toppedOut = false;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: NumberDropConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:number-drop`);
    this.next = this.drawTile();
    this.following = this.drawTile();
  }

  private drawTile(): number {
    const roll = this.rng();
    if (roll < 0.42) return 2;
    if (roll < 0.76) return 4;
    if (roll < 0.94) return 8;
    return 16;
  }

  canDrop(col: number): boolean {
    const column = this.columns[col];
    return !this.over && column !== undefined && column.length < NUMBER_DROP_ROWS;
  }

  private matchingRegion(col: number, row: number, value: number): Set<number> {
    const width = NUMBER_DROP_COLS;
    const root = row * width + col;
    const seen = new Set([root]);
    const open = [root];
    for (let i = 0; i < open.length; i += 1) {
      const cell = open[i]!;
      const x = cell % width;
      const y = Math.floor(cell / width);
      const nearby = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ] as const;
      for (const [nx, ny] of nearby) {
        const neighbor = ny * width + nx;
        if (this.columns[nx]?.[ny]?.value !== value || seen.has(neighbor)) continue;
        seen.add(neighbor);
        open.push(neighbor);
      }
    }
    return seen;
  }

  matchingDropSize(col: number): number {
    const column = this.columns[col];
    if (!column || column.length >= NUMBER_DROP_ROWS) return 0;
    return this.matchingRegion(col, column.length, this.next).size;
  }

  input(a: number, x: number): void {
    if (a !== 0 || !this.canDrop(x)) return;
    const column = this.columns[x]!;
    const id = ++this.drops;
    let value = this.next;
    let row = column.length;
    let chain = 0;
    column.push({ id, value });
    this.emit('drop', x, row);
    while (value < 4096) {
      const matching = this.matchingRegion(x, row, value);
      if (matching.size === 1) break;

      // The new tile keeps the same column and falls past tiles removed beneath it.
      const lowerTiles = column.slice(0, row).filter((_, y) => !matching.has(y * NUMBER_DROP_COLS + x));
      row = lowerTiles.length;
      for (let col = 0; col < NUMBER_DROP_COLS; col += 1) {
        const stack = this.columns[col]!;
        const remaining = stack.filter((_, y) => !matching.has(y * NUMBER_DROP_COLS + col));
        stack.splice(0, stack.length, ...remaining);
      }
      chain += 1;
      value *= 2;
      column.splice(row, 0, { id, value });
      const gained = value * (matching.size - 1) * chain * this.cfg.mergePoints;
      this.score += gained;
      this.emit('merge', x, row, gained);
    }
    this.best = Math.max(this.best, value);
    this.longestChain = Math.max(this.longestChain, chain);
    this.next = this.following;
    this.following = this.drawTile();
    if (this.columns.every((stack) => stack.length === NUMBER_DROP_ROWS)) {
      this.toppedOut = true;
      this.emit('full');
      this.end();
    }
  }

  summary(): Record<string, unknown> {
    return { drops: this.drops, highestTile: this.best, longestChain: this.longestChain };
  }
}

const botTimes = new WeakMap<NumberDropSim, number>();

export const NUMBER_DROP = defineTickGame<NumberDropConfig, NumberDropSim>({
  meta: {
    id: 'number-drop',
    name: 'Number Drop',
    category: 'puzzle',
    description: 'Drop numbered capsules into six shafts. Matching neighbors fuse and gravity can trigger extra merges.',
    instructions: 'Drop a capsule into any column with room. Connected equal values that touch along an edge fuse into one capsule of double value, up to 4096. Points equal the new value × number of extra capsules fused × chain step × the merge-points setting. The round ends when every column fills or time runs out.',
    controls: 'Tap a column, press 1–6, or select with the arrow keys and press Enter or Space.',
    displayOrder: 29,
    engineVersion: '1.0.0',
    width: 420,
    height: 576,
    inputBounds: { aMax: 0, xMax: NUMBER_DROP_COLS - 1, yMax: 0 },
    maxInputsPerSecond: NUMBER_DROP_INPUT_CAP,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [7716, 8972, 9790, 11184],
    params: {
      mergePoints: { kind: 'int', min: 1, max: 2, def: 1, label: 'Merge-points multiplier' },
    },
  },
  create: (seed, cfg) => new NumberDropSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs < (botTimes.get(sim) ?? 500)) return null;
    let bestCol = -1;
    let bestRating = -Infinity;
    for (let col = 0; col < NUMBER_DROP_COLS; col += 1) {
      if (!sim.canDrop(col)) continue;
      const stack = sim.columns[col]!;
      const top = stack[stack.length - 1]?.value ?? 0;
      const count = sim.matchingDropSize(col);
      const rating = (count - 1) * 6 + (top === sim.following ? 1.4 : 0) - stack.length * 1.2 + rng() * 5;
      if (rating > bestRating) {
        bestRating = rating;
        bestCol = col;
      }
    }
    botTimes.set(sim, sim.elapsedMs + 500 + rng() * 600);
    return bestCol < 0 ? null : [0, bestCol];
  },
});
