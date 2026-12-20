import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TROP_W = 960;
export const TROP_H = 560;

export class TropicalFruitClustersSim extends TickSimBase {
  private readonly rng: () => number;
  clusters: Array<{ id: number; x: number; y: number; smoothie: boolean; taken: boolean }> = [];
  blades: Array<{ id: number; x: number; y: number; vx: number; vy: number; shatterMs: number; alive: boolean }> = [];
  nextId = 1;

  px = TROP_W / 2;
  py = TROP_H / 2;
  dirX = 0;
  dirY = 0;
  pulseCdMs = 0;
  pulseFxMs = 0;
  magnetMs = 0;
  invulnMs = 0;
  shields = 3;

  collected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 580;
  bladeCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:tropical-fruit:blender`);
    for (let i = 0; i < 5; i++) this.spawnCluster();
    this.spawnBlade();
  }

  private spawnCluster(): void {
    this.clusters.push({
      id: this.nextId++,
      x: 75 + this.rng() * (TROP_W - 150),
      y: 75 + this.rng() * (TROP_H - 150),
      smoothie: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnBlade(): void {
    const left = this.rng() < 0.5;
    this.blades.push({
      id: this.nextId++,
      x: left ? -24 : TROP_W + 24,
      y: 80 + this.rng() * (TROP_H - 160),
      vx: (left ? 1 : -1) * (102 + this.rng() * 62),
      vy: (this.rng() - 0.5) * 52,
      shatterMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=citrusPulse, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.pulseCdMs <= 0) {
      this.pulseCdMs = 3600; this.pulseFxMs = 360;
      let hit = 0;
      for (const b of this.blades) {
        if (Math.hypot(b.x - this.px, b.y - this.py) < 190) { b.shatterMs = 600; b.vx = -b.vx * 1.4; b.vy = -b.vy * 1.4; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 45, 'CITRUS PULSE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.pulseCdMs > 0) this.pulseCdMs = Math.max(0, this.pulseCdMs - ms);
    if (this.pulseFxMs > 0) this.pulseFxMs = Math.max(0, this.pulseFxMs - ms);
    if (this.magnetMs > 0) this.magnetMs = Math.max(0, this.magnetMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(TROP_W - 32, this.px + (this.dirX * 265 + 28) * dt));
    this.py = Math.max(32, Math.min(TROP_H - 32, this.py + (this.dirY * 265 + Math.sin(this.elapsedMs * 0.002) * 18) * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.clusters.length < 7) { this.spawnCdMs = 580; this.spawnCluster(); }
    this.bladeCdMs -= ms;
    if (this.bladeCdMs <= 0 && this.blades.length < 6) { this.bladeCdMs = Math.max(950, 2000 - diff * 950); this.spawnBlade(); }

    for (const c of this.clusters) {
      if (this.magnetMs > 0) {
        const dx = this.px - c.x, dy = this.py - c.y, d = Math.max(1, Math.hypot(dx, dy));
        if (d < 245) { c.x += (dx / d) * 305 * dt; c.y += (dy / d) * 305 * dt; }
      }
      if (Math.hypot(c.x - this.px, c.y - this.py) < 34) {
        c.taken = true; this.collected += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (c.smoothie ? 200 : 110) * this.streak; this.score += pts;
        if (c.smoothie) { this.magnetMs = 4200; this.emit('clear', Math.round(c.x), Math.round(c.y), pts, `SMOOTHIE MAGNET +${pts}`); }
        else this.emit('score', Math.round(c.x), Math.round(c.y), pts, `+${pts}`);
      }
    }
    this.clusters = this.clusters.filter((c) => !c.taken);

    for (const b of this.blades) {
      if (b.shatterMs > 0) b.shatterMs = Math.max(0, b.shatterMs - ms);
      b.x += b.vx * (1 + diff * 0.4) * dt; b.y += b.vy * (1 + diff * 0.4) * dt;
      if (b.x < -55 || b.x > TROP_W + 55 || b.y < -55 || b.y > TROP_H + 55) { b.alive = false; continue; }
      if (b.shatterMs <= 0 && this.invulnMs <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < 32) {
        this.shields -= 1; this.invulnMs = 1500; this.streak = 1; b.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'TIKI BLADE!');
        if (this.shields <= 0) { this.end(); return; }
      }
    }
    this.blades = this.blades.filter((b) => b.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threat = this.blades.find((b) => Math.hypot(b.x - this.px, b.y - this.py) < 95);
    if (threat && this.pulseCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.clusters.find((c) => c.smoothie) ?? this.clusters[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { collected: this.collected, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const TROPICAL_FRUIT_CLUSTERS = defineTickGame<TickConfigBase, TropicalFruitClustersSim>({
  meta: {
    id: 'tropical-fruit-clusters',
    name: 'Tropical Fruit Clusters',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 Lagoon Fruit Vortex: dash 360° scooping Mango Clusters, activate Smoothie Magnets & blast Tiki Spinners!',
    instructions: 'Hover across the island lagoon with WASD/drag! Grab Gold Smoothies for Magnet Vortex & Space fires Citrus Pulse.',
    controls: 'WASD/Arrows or drag to move; Space/Shift for Citrus Pulse.',
    displayOrder: 188,
    width: TROP_W,
    height: TROP_H,
    inputBounds: { aMax: 2, xMax: TROP_W, yMax: TROP_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 42,
    targetScoreByFee: [92513, 95399, 96296, 97944],
    params: {},
  },
  create: (seed, cfg) => new TropicalFruitClustersSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
