import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface BlockFitConfig extends TickConfigBase {
  lineBonus: number;
  comboGrace: number;
  boardClearBonus: number;
}

export const BLOCK_FIT_N = 8;

export interface BlockFitShape {
  cells: [number, number][];
  w: number;
  h: number;
  color: number;
  /** Relative draw weight (published with the game; identical for every player). */
  weight: number;
}

function shape(rows: string[], color: number, weight = 2): BlockFitShape {
  const cells: [number, number][] = [];
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x += 1) if (r[x] === '#') cells.push([x, y]);
  });
  return { cells, w: Math.max(...rows.map((r) => r.length)), h: rows.length, color, weight };
}

/** Every piece in the bag (drawn uniformly — same odds for every player). Colours 1..7. */
export const BLOCK_FIT_SHAPES: BlockFitShape[] = [
  shape(['#'], 1, 3),
  shape(['##'], 2, 3),
  shape(['#', '#'], 2, 3),
  shape(['###'], 3, 3),
  shape(['#', '#', '#'], 3, 3),
  shape(['##', '#.'], 4),
  shape(['##', '.#'], 4),
  shape(['#.', '##'], 4),
  shape(['.#', '##'], 4),
  shape(['####'], 5),
  shape(['#', '#', '#', '#'], 5),
  shape(['##', '##'], 6),
  shape(['#.', '#.', '##'], 7),
  shape(['###', '#..'], 7),
  shape(['##', '.#', '.#'], 7),
  shape(['..#', '###'], 7),
  shape(['###', '.#.'], 2),
  shape(['.#.', '###'], 2),
  shape(['#.', '##', '#.'], 2),
  shape(['.#', '##', '.#'], 2),
  shape(['.##', '##.'], 1),
  shape(['##.', '.##'], 1),
  shape(['#.', '##', '.#'], 1),
  shape(['.#', '##', '#.'], 1),
  shape(['#####'], 5, 1),
  shape(['#', '#', '#', '#', '#'], 5, 1),
  shape(['###', '###', '###'], 6, 1),
  shape(['###', '###'], 6, 1),
  shape(['##', '##', '##'], 6, 1),
  shape(['###', '#..', '#..'], 3, 1),
  shape(['###', '..#', '..#'], 3, 1),
  shape(['#..', '#..', '###'], 3, 1),
  shape(['..#', '..#', '###'], 3, 1),
];

const BLOCK_FIT_TOTAL_WEIGHT = BLOCK_FIT_SHAPES.reduce((a, s) => a + s.weight, 0);

/**
 * Drop polyomino pieces from a 3-piece tray onto an 8×8 board. Input: a = tray slot (0..2),
 * x = column and y = row of the piece's top-left corner. Full rows and columns clear and score
 * with a combo multiplier; the round ends when no tray piece fits anywhere.
 */
export class BlockFitSim extends TickSimBase {
  cells: number[] = new Array(BLOCK_FIT_N * BLOCK_FIT_N).fill(0);
  tray: number[] = [-1, -1, -1];
  combo = 0;
  bestCombo = 0;
  sinceClear = 0;
  placed = 0;
  lines = 0;
  /** Cosmetic: cells of the last placement (for the client's pop animation). */
  lastPlaced: number[] = [];
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BlockFitConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:block-fit`);
    this.refill();
  }

  private draw(): number {
    let r = this.rng() * BLOCK_FIT_TOTAL_WEIGHT;
    for (let i = 0; i < BLOCK_FIT_SHAPES.length; i += 1) {
      r -= BLOCK_FIT_SHAPES[i]!.weight;
      if (r < 0) return i;
    }
    return 0;
  }

  /** Deals three weighted pieces; re-deals (bounded) until at least one of them fits the board. */
  private refill(): void {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      for (let s = 0; s < 3; s += 1) this.tray[s] = this.draw();
      if (this.tray.some((t) => this.fitsAnywhere(t))) break;
    }
    this.emit('refill');
  }

  fits(shapeIdx: number, x: number, y: number): boolean {
    const sh = BLOCK_FIT_SHAPES[shapeIdx];
    if (!sh || x < 0 || y < 0 || x + sh.w > BLOCK_FIT_N || y + sh.h > BLOCK_FIT_N) return false;
    for (const [dx, dy] of sh.cells) if (this.cells[(y + dy) * BLOCK_FIT_N + x + dx] !== 0) return false;
    return true;
  }

  fitsAnywhere(shapeIdx: number): boolean {
    for (let y = 0; y < BLOCK_FIT_N; y += 1) for (let x = 0; x < BLOCK_FIT_N; x += 1) if (this.fits(shapeIdx, x, y)) return true;
    return false;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || a < 0 || a > 2) return;
    const s = this.tray[a]!;
    if (s < 0 || !this.fits(s, x, y)) return;
    const sh = BLOCK_FIT_SHAPES[s]!;
    const N = BLOCK_FIT_N;
    this.lastPlaced = [];
    for (const [dx, dy] of sh.cells) {
      const i = (y + dy) * N + x + dx;
      this.cells[i] = sh.color;
      this.lastPlaced.push(i);
    }
    this.tray[a] = -1;
    this.placed += 1;
    let gain = sh.cells.length;
    this.emit('place', x, y, sh.cells.length, String(s));

    const rows: number[] = [];
    const cols: number[] = [];
    for (let k = 0; k < N; k += 1) {
      let fullR = true;
      let fullC = true;
      for (let j = 0; j < N; j += 1) {
        if (this.cells[k * N + j] === 0) fullR = false;
        if (this.cells[j * N + k] === 0) fullC = false;
      }
      if (fullR) rows.push(k);
      if (fullC) cols.push(k);
    }
    const n = rows.length + cols.length;
    if (n > 0) {
      this.combo += 1;
      this.sinceClear = 0;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      for (const r of rows) {
        for (let j = 0; j < N; j += 1) this.cells[r * N + j] = 0;
        this.emit('line', 0, r);
      }
      for (const c of cols) {
        for (let j = 0; j < N; j += 1) this.cells[j * N + c] = 0;
        this.emit('line', 1, c);
      }
      this.lines += n;
      const base = (this.cfg.lineBonus * n * (n + 1)) / 2;
      const mult = Math.min(this.combo, 8);
      const lineGain = Math.floor((base * (1 + mult)) / 2);
      gain += lineGain;
      this.emit('clear', n, mult, lineGain);
      if (this.cells.every((v) => v === 0)) {
        gain += this.cfg.boardClearBonus;
        this.emit('allclear', 0, 0, this.cfg.boardClearBonus);
      }
    } else {
      this.sinceClear += 1;
      if (this.sinceClear >= this.cfg.comboGrace) this.combo = 0;
    }
    this.score += gain;

    if (this.tray.every((t) => t < 0)) this.refill();
    if (!this.tray.some((t) => t >= 0 && this.fitsAnywhere(t))) {
      this.emit('stuck');
      this.end();
    }
  }

  summary(): Record<string, unknown> {
    return { placed: this.placed, lines: this.lines, bestCombo: this.bestCombo };
  }
}

/** Bot heuristic: rewards clears, penalises isolated holes and fragmented rows/columns. */
function blockFitEval(cells: number[]): number {
  const N = BLOCK_FIT_N;
  let pen = 0;
  for (let i = 0; i < N * N; i += 1) {
    if (cells[i] !== 0) continue;
    const x = i % N;
    const y = Math.floor(i / N);
    let open = 0;
    if (x > 0 && cells[i - 1] === 0) open += 1;
    if (x < N - 1 && cells[i + 1] === 0) open += 1;
    if (y > 0 && cells[i - N] === 0) open += 1;
    if (y < N - 1 && cells[i + N] === 0) open += 1;
    if (open === 0) pen += 3;
    else if (open === 1) pen += 1;
  }
  for (let k = 0; k < N; k += 1) {
    for (let j = 1; j < N; j += 1) {
      if ((cells[k * N + j] === 0) !== (cells[k * N + j - 1] === 0)) pen += 0.5;
      if ((cells[j * N + k] === 0) !== (cells[(j - 1) * N + k] === 0)) pen += 0.5;
    }
  }
  return -pen;
}

const blockFitMemo = new WeakMap<BlockFitSim, { nextAt: number }>();

export const BLOCK_FIT = defineTickGame<BlockFitConfig, BlockFitSim>({
  meta: {
    id: 'block-fit',
    name: 'Block Fit',
    category: 'puzzle',
    description: 'Drag chunky blocks onto an 8×8 board. Complete rows and columns to clear them and keep the combo alive — but leave room for the next piece.',
    instructions:
      'Drag one of the three tray pieces onto the board. Each block placed scores a point; every full row or column clears and scores a line bonus that grows with several lines at once and with a combo of consecutive clears. New pieces arrive when the tray is empty. The round ends when no tray piece fits.',
    controls: 'Drag pieces with touch or mouse, or press 1–3 to pick, arrows to move and Enter/Space to place.',
    displayOrder: 23,
    engineVersion: '1.0.0',
    width: 480,
    height: 640,
    inputBounds: { aMax: 2, xMax: BLOCK_FIT_N - 1, yMax: BLOCK_FIT_N - 1 },
    session: { def: 240, min: 60, max: 600 },
    targetScoreByFee: [700, 950, 1200, 1450],
    params: {
      lineBonus: { kind: 'int', min: 1, max: 100, def: 10, label: 'Points per cleared line (scaled by lines at once)' },
      comboGrace: { kind: 'int', min: 1, max: 6, def: 3, label: 'Placements a combo survives without a clear' },
      boardClearBonus: { kind: 'int', min: 0, max: 2000, def: 300, label: 'Bonus for emptying the whole board' },
    },
  },
  create: (seed, cfg) => new BlockFitSim(seed, cfg),
  bot: (sim, rng) => {
    let m = blockFitMemo.get(sim);
    if (!m) {
      m = { nextAt: 1500 };
      blockFitMemo.set(sim, m);
    }
    if (sim.elapsedMs < m.nextAt) return null;
    const N = BLOCK_FIT_N;
    let best: [number, number, number] | null = null;
    let bestV = -Infinity;
    for (let s = 0; s < 3; s += 1) {
      const sh = BLOCK_FIT_SHAPES[sim.tray[s]!];
      if (!sh) continue;
      for (let y = 0; y + sh.h <= N; y += 1) {
        for (let x = 0; x + sh.w <= N; x += 1) {
          if (!sim.fits(sim.tray[s]!, x, y)) continue;
          const c = [...sim.cells];
          for (const [dx, dy] of sh.cells) c[(y + dy) * N + x + dx] = 9;
          let lines = 0;
          const fullR: number[] = [];
          const fullC: number[] = [];
          for (let k = 0; k < N; k += 1) {
            let r = true;
            let cc = true;
            for (let j = 0; j < N; j += 1) {
              if (c[k * N + j] === 0) r = false;
              if (c[j * N + k] === 0) cc = false;
            }
            if (r) fullR.push(k);
            if (cc) fullC.push(k);
          }
          for (const r of fullR) for (let j = 0; j < N; j += 1) c[r * N + j] = 0;
          for (const cc of fullC) for (let j = 0; j < N; j += 1) c[j * N + cc] = 0;
          lines = fullR.length + fullC.length;
          // keep room for the other tray pieces
          let blocked = 0;
          for (let o = 0; o < 3; o += 1) {
            const os = BLOCK_FIT_SHAPES[sim.tray[o]!];
            if (o === s || !os) continue;
            let ok = false;
            for (let yy = 0; yy + os.h <= N && !ok; yy += 1) {
              for (let xx = 0; xx + os.w <= N && !ok; xx += 1) {
                ok = os.cells.every(([dx, dy]) => c[(yy + dy) * N + xx + dx] === 0);
              }
            }
            if (!ok) blocked += 1;
          }
          // casual player: sees clears and gaps, but with some noise in judgement
          const v = lines * 6 + blockFitEval(c) + sh.cells.length * 0.3 - blocked * 40 + rng() * 4;
          if (v > bestV) {
            bestV = v;
            best = [s, x, y];
          }
        }
      }
    }
    m.nextAt = sim.elapsedMs + Math.round(1600 + rng() * 2200);
    return best;
  },
});
