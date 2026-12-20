import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface EndlessRoadConfig extends TickConfigBase {
  baseCarSpeed: number;
  carSpeedPerRow: number;
  maxCarSpeed: number;
  stormStartRowsPerSecond: number;
  stormMaxRowsPerSecond: number;
  stormMaxLagRows: number;
  coinChancePct: number;
}

export const ENDLESS_ROAD_COLS = 9;
export const ENDLESS_ROAD_CELL = 40;
export const ENDLESS_ROAD_W = ENDLESS_ROAD_COLS * ENDLESS_ROAD_CELL;
export const ENDLESS_ROAD_H = 600;
/** a: 0 forward, 1 right, 2 back, 3 left. */
export const ENDLESS_ROAD_ACTION = { up: 0, right: 1, down: 2, left: 3 } as const;
export const ENDLESS_ROAD_HOP_MS = 130;
const WRAP = ENDLESS_ROAD_W + 200;
const WRAP_OFF = -100;
const HALF = 13;
const TRAIN_LEN = 360;
const TRAIN_SPEED = 900;
const TRAIN_WARN_MS = 1200;

export type EndlessRoadRowKind = 'grass' | 'road' | 'river' | 'rail';

export interface EndlessRoadItem {
  x: number;
  len: number;
  /** cosmetic variant (vehicle style / log size) */
  look: number;
}

export interface EndlessRoadRow {
  kind: EndlessRoadRowKind;
  dir: number;
  speed: number;
  items: EndlessRoadItem[];
  trees: number[];
  coinCol: number;
  /** rail rows: period and phase of the passing train (ms). */
  period: number;
  phase: number;
}

const mod = (a: number, m: number) => ((a % m) + m) % m;

/** Hop forward across seeded traffic, rivers and rails before the storm behind you catches up. */
export class EndlessRoadSim extends TickSimBase {
  rows: EndlessRoadRow[] = [];
  row = 1;
  px = 4 * ENDLESS_ROAD_CELL + ENDLESS_ROAD_CELL / 2;
  maxRow = 1;
  hopUntil = -1;
  lastDir = 0;
  storm = -4;
  coinsTaken = 0;
  death: '' | 'car' | 'water' | 'train' | 'storm' | 'edge' = '';
  readonly meter = new ArcadeInputMeter();
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: EndlessRoadConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:endless-road`);
    for (let i = 0; i < 4; i += 1) this.rows.push(this.grass(i === 0 ? 0 : 1));
    this.generate();
  }

  col(): number {
    return Math.max(0, Math.min(ENDLESS_ROAD_COLS - 1, Math.floor(this.px / ENDLESS_ROAD_CELL)));
  }

  private grass(treeCount: number): EndlessRoadRow {
    const trees: number[] = [];
    for (let i = 0; i < treeCount; i += 1) {
      const c = Math.floor(this.rng() * ENDLESS_ROAD_COLS);
      if (c !== 4 || this.rows.length > 3) if (!trees.includes(c)) trees.push(c);
    }
    let coinCol = -1;
    if (this.rows.length > 4 && this.rng() * 100 < this.cfg.coinChancePct) {
      const c = Math.floor(this.rng() * ENDLESS_ROAD_COLS);
      if (!trees.includes(c)) coinCol = c;
    }
    return { kind: 'grass', dir: 0, speed: 0, items: [], trees, coinCol, period: 0, phase: 0 };
  }

  private lane(kind: 'road' | 'river', index: number): EndlessRoadRow {
    const dir = this.rng() < 0.5 ? -1 : 1;
    const k = Math.min(1, index / 160);
    const items: EndlessRoadItem[] = [];
    let speed: number;
    if (kind === 'road') {
      speed = Math.min(this.cfg.maxCarSpeed, this.cfg.baseCarSpeed + index * this.cfg.carSpeedPerRow) * (0.8 + this.rng() * 0.4);
      let x = Math.floor(this.rng() * 120);
      while (x < WRAP - 60) {
        const cells = this.rng() < 0.75 ? 1 : 2;
        const len = cells * ENDLESS_ROAD_CELL - 6;
        items.push({ x, len, look: Math.floor(this.rng() * 4) });
        x += len + Math.round((2.2 - 0.9 * k + this.rng() * (2.6 - k)) * ENDLESS_ROAD_CELL);
      }
    } else {
      speed = (40 + 40 * k + this.rng() * 30) * (1 + index * 0.002);
      let x = Math.floor(this.rng() * 60);
      while (x < WRAP - 80) {
        const cells = 2 + Math.floor(this.rng() * (3 - k));
        const len = cells * ENDLESS_ROAD_CELL;
        items.push({ x, len, look: cells });
        x += len + Math.round((1 + this.rng() * (1.2 + k)) * ENDLESS_ROAD_CELL);
      }
    }
    return { kind, dir, speed, items, trees: [], coinCol: -1, period: 0, phase: 0 };
  }

  private generate(): void {
    while (this.rows.length < this.maxRow + 24) {
      const i = this.rows.length;
      const k = Math.min(1, i / 160);
      const roll = this.rng();
      if (roll < 0.3 - 0.08 * k) {
        this.rows.push(this.grass(this.rng() < 0.5 ? 1 : 2));
        continue;
      }
      const kind: EndlessRoadRowKind = roll < 0.66 ? 'road' : roll < 0.9 ? 'river' : 'rail';
      if (kind === 'rail') {
        const period = Math.round(4200 + this.rng() * 3000 - 1200 * k);
        this.rows.push({ kind: 'rail', dir: this.rng() < 0.5 ? -1 : 1, speed: TRAIN_SPEED, items: [], trees: [], coinCol: -1, period, phase: Math.floor(this.rng() * period) });
        this.rows.push(this.grass(this.rng() < 0.5 ? 0 : 1));
        continue;
      }
      const run = 1 + Math.floor(this.rng() * (2 + 2 * k));
      for (let j = 0; j < run; j += 1) this.rows.push(this.lane(kind, i + j));
      this.rows.push(this.grass(this.rng() < 0.5 ? 1 : 2));
    }
  }

  /** Train x (left edge) on a rail row at sim time t, or null when no train is on screen. */
  trainX(r: EndlessRoadRow, tMs: number): number | null {
    const cyc = mod(tMs + r.phase, r.period);
    if (cyc < TRAIN_WARN_MS) return null;
    const travel = ((cyc - TRAIN_WARN_MS) / 1000) * TRAIN_SPEED;
    if (travel > ENDLESS_ROAD_W + TRAIN_LEN + 40) return null;
    return r.dir > 0 ? -TRAIN_LEN - 20 + travel : ENDLESS_ROAD_W + 20 - travel;
  }

  /** True while a rail row's warning lights are on. */
  trainWarning(r: EndlessRoadRow, tMs: number): boolean {
    return mod(tMs + r.phase, r.period) < TRAIN_WARN_MS;
  }

  /** Item left edge at sim time `tMs` (items move and wrap). */
  itemX(r: EndlessRoadRow, it: EndlessRoadItem, tMs: number): number {
    return mod(it.x + (r.dir * r.speed * tMs) / 1000, WRAP) + WRAP_OFF;
  }

  /** Whether standing at (rowIndex, x) is safe at sim time `tMs` (used by the sim, the bot and the client). */
  safeAt(rowIndex: number, x: number, tMs: number, margin = 0): boolean {
    const r = this.rows[rowIndex];
    if (!r) return false;
    if (rowIndex < 0) return false;
    if (r.kind === 'grass') return !r.trees.includes(Math.floor(x / ENDLESS_ROAD_CELL));
    if (r.kind === 'rail') {
      const tx = this.trainX(r, tMs);
      return tx === null || x + HALF + margin < tx || x - HALF - margin > tx + TRAIN_LEN;
    }
    if (r.kind === 'road') {
      for (const it of r.items) {
        const ix = this.itemX(r, it, tMs);
        if (x + HALF + margin > ix && x - HALF - margin < ix + it.len) return false;
      }
      return true;
    }
    for (const it of r.items) {
      const ix = this.itemX(r, it, tMs);
      // forgiving: the hopper's centre may overhang a log end by a few pixels
      if (x + 6 - margin >= ix && x - 6 + margin <= ix + it.len) return true;
    }
    return false;
  }

  hopping(): boolean {
    return this.elapsedMs < this.hopUntil;
  }

  input(a: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over || this.hopping() || a < 0 || a > 3) return;
    let row = this.row;
    let col = this.col();
    if (a === 0) row += 1;
    else if (a === 2) row -= 1;
    else if (a === 1) col += 1;
    else col -= 1;
    if (row < 0 || col < 0 || col >= ENDLESS_ROAD_COLS) return;
    const target = this.rows[row];
    if (!target) return;
    if (target.kind === 'grass' && target.trees.includes(col)) return;
    this.row = row;
    // hopping sideways on a log moves exactly one cell; otherwise snap to the column centre
    const onLog = this.rows[this.row]?.kind === 'river' && (a === 1 || a === 3);
    this.px = onLog ? this.px + (a === 1 ? ENDLESS_ROAD_CELL : -ENDLESS_ROAD_CELL) : col * ENDLESS_ROAD_CELL + ENDLESS_ROAD_CELL / 2;
    this.hopUntil = this.elapsedMs + ENDLESS_ROAD_HOP_MS;
    this.lastDir = a;
    this.emit('hop', Math.round(this.px), this.row, a);
    if (this.row > this.maxRow) {
      this.score += 10 * (this.row - this.maxRow);
      this.maxRow = this.row;
      if (this.maxRow % 25 === 0) this.emit('milestone', 0, this.maxRow, this.maxRow);
      this.generate();
    }
    if (target.kind === 'grass' && target.coinCol === col) {
      target.coinCol = -1;
      this.coinsTaken += 1;
      this.score += 20;
      this.emit('coin', Math.round(this.px), this.row, 20);
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const r = this.rows[this.row]!;
    // ride logs
    if (r.kind === 'river' && !this.hopping()) this.px += r.dir * r.speed * dt;
    if (this.px < 2 || this.px > ENDLESS_ROAD_W - 2) {
      this.die('edge');
      return;
    }
    // the storm creeps forward and never lags too far behind your best row
    const k = Math.min(1, this.elapsedMs / 120_000);
    if (this.elapsedMs > 2500) {
      const v = this.cfg.stormStartRowsPerSecond + (this.cfg.stormMaxRowsPerSecond - this.cfg.stormStartRowsPerSecond) * k;
      this.storm = Math.max(this.storm + v * dt, this.maxRow - this.cfg.stormMaxLagRows);
    }
    if (this.row < this.storm) {
      this.die('storm');
      return;
    }
    if (this.hopping()) return;
    if (!this.safeAt(this.row, this.px, this.elapsedMs)) {
      this.die(r.kind === 'river' ? 'water' : r.kind === 'rail' ? 'train' : 'car');
    }
  }

  private die(how: EndlessRoadSim['death']): void {
    this.death = how;
    this.emit('die', Math.round(this.px), this.row, 0, how);
    this.end();
  }

  summary(): Record<string, unknown> {
    return { rows: this.maxRow, coins: this.coinsTaken, death: this.death || 'none' };
  }
}

// ---------------- reference bot (verification only) ----------------

function endlessRoadBot(sim: EndlessRoadSim, rng: () => number): [number] | null {
  if (sim.over || sim.hopping() || !sim.meter.room(sim.elapsedMs)) return null;
  if (rng() < 0.45) return null; // casual pacing / reaction lag
  const t = sim.elapsedMs;
  const land = t + ENDLESS_ROAD_HOP_MS;
  const careful = 6 + rng() * 10;
  const safeFor = (row: number, x: number) => {
    for (let dt = 0; dt <= 520; dt += 130) if (!sim.safeAt(row, x, land + dt, dt === 0 ? careful : 0)) return false;
    return true;
  };
  const col = sim.col();
  const cx = (c: number) => c * ENDLESS_ROAD_CELL + ENDLESS_ROAD_CELL / 2;
  const onRiver = sim.rows[sim.row]?.kind === 'river';
  const xFor = (row: number, c: number) => (row === sim.row && onRiver ? sim.px + (c - col) * ENDLESS_ROAD_CELL : cx(c));
  const fwd = sim.row + 1;
  if (safeFor(fwd, cx(col)) && !(sim.rows[fwd]?.kind === 'grass' && sim.rows[fwd]!.trees.includes(col))) return [0];
  const here = safeFor(sim.row, sim.px);
  // sidestep toward a column where forward is safe (or away from danger / the river edge)
  const options: number[] = [];
  for (const d of [-1, 1]) {
    const c = col + d;
    if (c < 0 || c >= ENDLESS_ROAD_COLS) continue;
    const row = sim.rows[sim.row]!;
    if (row.kind === 'grass' && row.trees.includes(c)) continue;
    if (!safeFor(sim.row, xFor(sim.row, c))) continue;
    options.push(d);
  }
  const edgeRisk = onRiver && (sim.px < 70 || sim.px > ENDLESS_ROAD_W - 70);
  // a tree straight ahead: walk toward the nearest open column of the next row
  const next = sim.rows[fwd];
  if (here && next?.kind === 'grass' && next.trees.includes(col)) {
    for (let k = 1; k < ENDLESS_ROAD_COLS; k += 1) {
      for (const d of [-k, k]) {
        const c = col + d;
        if (c < 0 || c >= ENDLESS_ROAD_COLS || next.trees.includes(c)) continue;
        const step = d > 0 ? 1 : -1;
        if (options.includes(step)) return [step > 0 ? 1 : 3];
        return null;
      }
    }
  }
  if (options.length && (!here || edgeRisk || rng() < 0.25)) {
    let d = options[Math.floor(rng() * options.length)]!;
    if (edgeRisk) d = sim.px < 70 ? 1 : -1;
    if (options.includes(d)) return [d > 0 ? 1 : 3];
  }
  if (!here && sim.row - 1 > sim.storm + 0.5 && safeFor(sim.row - 1, cx(col))) return [2];
  return null;
}

export const ENDLESS_ROAD = defineTickGame<EndlessRoadConfig, EndlessRoadSim>({
  meta: {
    id: 'endless-road',
    name: 'Endless Road',
    category: 'arcade',
    description:
      'Guide a plucky little hopper across an endless patchwork of busy roads, rushing rivers and rail lines. Time every hop, ride drifting logs, grab coins on the grass strips and stay ahead of the dust storm behind you.',
    instructions:
      'Tap or swipe up (or press Up/W/Space) to hop forward, swipe or tap left/right to sidestep and swipe down to hop back. Each new row is worth 10 points and coins 20. Vehicles and trains are deadly, water must be crossed on logs, and drifting off the edge or letting the dust storm catch you ends the run.',
    controls: 'Tap / swipe, arrow keys or WASD. Space hops forward.',
    displayOrder: 17,
    engineVersion: '1.0.0',
    width: ENDLESS_ROAD_W,
    height: ENDLESS_ROAD_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2590, 2810, 2894, 3010],
    params: {
      baseCarSpeed: { kind: 'int', min: 50, max: 160, def: 80, label: 'Base vehicle speed (px/s)' },
      carSpeedPerRow: { kind: 'num', min: 0, max: 2, def: 0.8, label: 'Vehicle speed gain per row' },
      maxCarSpeed: { kind: 'int', min: 120, max: 320, def: 220, label: 'Top vehicle speed (px/s)' },
      stormStartRowsPerSecond: { kind: 'num', min: 0, max: 1, def: 0.25, label: 'Storm speed at start (rows/s)' },
      stormMaxRowsPerSecond: { kind: 'num', min: 0.2, max: 2, def: 0.8, label: 'Storm speed at the end (rows/s)' },
      stormMaxLagRows: { kind: 'int', min: 4, max: 12, def: 8, label: 'Storm never trails by more than (rows)' },
      coinChancePct: { kind: 'int', min: 0, max: 60, def: 30, label: 'Coin chance per grass strip (%)' },
    },
  },
  create: (seed, cfg) => new EndlessRoadSim(seed, cfg),
  bot: endlessRoadBot,
});
