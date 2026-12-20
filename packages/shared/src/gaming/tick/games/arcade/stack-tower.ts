import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';
import { ArcadeInputMeter } from './arcade-input-meter.js';

export interface StackTowerConfig extends TickConfigBase {
  startWidth: number;
  startSpeed: number;
  speedPerBlock: number;
  maxSpeed: number;
  perfectTolerance: number;
  growAfterStreak: number;
  growPixels: number;
}

export const STACK_TOWER_W = 360;
export const STACK_TOWER_H = 600;
export const STACK_TOWER_BLOCK_H = 26;
/** Half the distance the sliding block travels either side of the centre line. */
export const STACK_TOWER_RANGE = 150;

export interface StackTowerBlock {
  cx: number;
  w: number;
  perfect: boolean;
}

/** Tap to drop a sliding block onto the tower; the overhang is sliced off, perfect drops grow it back. */
export class StackTowerSim extends TickSimBase {
  blocks: StackTowerBlock[] = [];
  cx = 0;
  w: number;
  dir = 1;
  speed: number;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  missed = false;
  readonly meter = new ArcadeInputMeter();
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: StackTowerConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:stack-tower`);
    this.w = cfg.startWidth;
    this.blocks.push({ cx: STACK_TOWER_W / 2, w: cfg.startWidth, perfect: false });
    this.speed = cfg.startSpeed;
    this.spawn();
  }

  /** Height of the tower in placed blocks (the base does not count). */
  get height(): number {
    return this.blocks.length - 1;
  }

  top(): StackTowerBlock {
    return this.blocks[this.blocks.length - 1]!;
  }

  private spawn(): void {
    const n = this.height;
    const fromLeft = this.rng() < 0.5;
    const base = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + n * this.cfg.speedPerBlock);
    // a seeded ±10% tempo per block keeps the rhythm from being memorisable; same for every player
    this.speed = Math.round(base * (0.9 + this.rng() * 0.2));
    this.cx = STACK_TOWER_W / 2 + (fromLeft ? -STACK_TOWER_RANGE : STACK_TOWER_RANGE);
    this.dir = fromLeft ? 1 : -1;
  }

  input(a: number): void {
    this.meter.note(this.elapsedMs);
    if (this.over || a !== 0) return;
    const prev = this.top();
    const d = this.cx - prev.cx;
    const level = this.height + 1;
    if (Math.abs(d) <= this.cfg.perfectTolerance) {
      this.streak += 1;
      this.perfects += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      let w = this.w;
      if (this.streak >= this.cfg.growAfterStreak) w = Math.min(this.cfg.startWidth, w + this.cfg.growPixels);
      const grew = w > this.w;
      this.w = w;
      this.blocks.push({ cx: prev.cx, w, perfect: true });
      const pts = 10 + 5 * Math.min(6, this.streak);
      this.score += pts;
      this.emit('perfect', Math.round(prev.cx), level, pts, grew ? 'grow' : String(this.streak));
    } else {
      const left = Math.max(this.cx - this.w / 2, prev.cx - prev.w / 2);
      const right = Math.min(this.cx + this.w / 2, prev.cx + prev.w / 2);
      const overlap = right - left;
      this.streak = 0;
      if (overlap <= 0) {
        this.missed = true;
        this.emit('miss', Math.round(this.cx), level, Math.round(this.w));
        this.end();
        return;
      }
      // the sliced piece (for the falling animation): x = its centre, v = its width
      const cut = this.w - overlap;
      const cutCx = d > 0 ? right + cut / 2 : left - cut / 2;
      this.emit('slice', Math.max(0, Math.round(cutCx)), level, Math.round(cut));
      this.w = overlap;
      this.blocks.push({ cx: (left + right) / 2, w: overlap, perfect: false });
      this.score += 10;
      this.emit('place', Math.round((left + right) / 2), level, 10);
    }
    if (this.height % 10 === 0) this.emit('level', 0, level, this.height);
    this.spawn();
  }

  protected override update(ms: number): void {
    this.cx += (this.dir * this.speed * ms) / 1000;
    const lo = STACK_TOWER_W / 2 - STACK_TOWER_RANGE;
    const hi = STACK_TOWER_W / 2 + STACK_TOWER_RANGE;
    if (this.cx > hi) {
      this.cx = hi - (this.cx - hi);
      this.dir = -1;
    } else if (this.cx < lo) {
      this.cx = lo + (lo - this.cx);
      this.dir = 1;
    }
  }

  summary(): Record<string, unknown> {
    return { height: this.height, perfects: this.perfects, bestStreak: this.bestStreak, width: Math.round(this.w) };
  }
}

export const STACK_TOWER = defineTickGame<StackTowerConfig, StackTowerSim>({
  meta: {
    id: 'stack-tower',
    name: 'Stack Tower',
    category: 'arcade',
    description:
      'Build the tallest tower you can. A glowing block slides back and forth — drop it at the right moment; anything hanging over the edge is sliced away, while perfect drops keep the tower wide.',
    instructions:
      'Tap, click or press Space to drop the sliding block. Each block placed scores 10. A perfect drop (lined up within a few pixels) scores a streak bonus of up to +30, and three perfects in a row grow the block back. Missing the tower completely ends the run.',
    controls: 'Tap, click or press Space to drop.',
    displayOrder: 12,
    engineVersion: '1.0.0',
    width: STACK_TOWER_W,
    height: STACK_TOWER_H,
    inputBounds: { aMax: 0, xMax: 0, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2495, 2635, 2686, 2770],
    params: {
      startWidth: { kind: 'int', min: 120, max: 260, def: 200, label: 'Starting block width (px)' },
      startSpeed: { kind: 'int', min: 100, max: 300, def: 160, label: 'Starting slide speed (px/s)' },
      speedPerBlock: { kind: 'num', min: 0, max: 12, def: 4, label: 'Speed gain per block (px/s)' },
      maxSpeed: { kind: 'int', min: 200, max: 600, def: 420, label: 'Top slide speed (px/s)' },
      perfectTolerance: { kind: 'int', min: 2, max: 10, def: 5, label: 'Perfect drop tolerance (px)' },
      growAfterStreak: { kind: 'int', min: 2, max: 8, def: 3, label: 'Perfect streak needed to grow' },
      growPixels: { kind: 'int', min: 0, max: 30, def: 12, label: 'Width regained per perfect (px)' },
    },
  },
  create: (seed, cfg) => new StackTowerSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.over || !sim.meter.room(sim.elapsedMs)) return null;
    // casual timing: inside a ~60 ms band around the alignment point, drop with a per-step chance
    const d = sim.cx - sim.top().cx;
    const approaching = d * sim.dir < 0;
    const band = sim.speed * 0.06;
    if (Math.abs(d) <= band && (approaching || Math.abs(d) < band * 0.5) && rng() < 0.42) return [0];
    return null;
  },
});
