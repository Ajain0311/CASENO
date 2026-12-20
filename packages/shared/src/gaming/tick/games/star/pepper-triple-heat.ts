import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const PEPPER_W = 960;
export const PEPPER_H = 560;

export class PepperTripleHeatSim extends TickSimBase {
  private readonly rng: () => number;
  peppers: Array<{ id: number; x: number; y: number; salsa: boolean; taken: boolean }> = [];
  cleavers: Array<{ id: number; x: number; y: number; vx: number; vy: number; shatterMs: number; alive: boolean }> = [];
  nextId = 1;

  px = PEPPER_W / 2;
  py = PEPPER_H / 2;
  dirX = 0;
  dirY = 0;
  blastCdMs = 0;
  blastFxMs = 0;
  magnetMs = 0;
  invulnMs = 0;
  mitts = 3;

  collected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 580;
  bladeCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:pepper-triple-heat:skillet`);
    for (let i = 0; i < 5; i++) this.spawnPepper();
    this.spawnCleaver();
  }

  private spawnPepper(): void {
    this.peppers.push({
      id: this.nextId++,
      x: 75 + this.rng() * (PEPPER_W - 150),
      y: 75 + this.rng() * (PEPPER_H - 150),
      salsa: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnCleaver(): void {
    const left = this.rng() < 0.5;
    this.cleavers.push({
      id: this.nextId++,
      x: left ? -24 : PEPPER_W + 24,
      y: 80 + this.rng() * (PEPPER_H - 160),
      vx: (left ? 1 : -1) * (102 + this.rng() * 62),
      vy: (this.rng() - 0.5) * 52,
      shatterMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=scovilleBlast, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.blastCdMs <= 0) {
      this.blastCdMs = 3600; this.blastFxMs = 360;
      let hit = 0;
      for (const c of this.cleavers) {
        if (Math.hypot(c.x - this.px, c.y - this.py) < 190) { c.shatterMs = 600; c.vx = -c.vx * 1.4; c.vy = -c.vy * 1.4; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 45, 'TRIPLE SCOVILLE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.blastCdMs > 0) this.blastCdMs = Math.max(0, this.blastCdMs - ms);
    if (this.blastFxMs > 0) this.blastFxMs = Math.max(0, this.blastFxMs - ms);
    if (this.magnetMs > 0) this.magnetMs = Math.max(0, this.magnetMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(PEPPER_W - 32, this.px + (this.dirX * 265 + 28) * dt));
    this.py = Math.max(32, Math.min(PEPPER_H - 32, this.py + (this.dirY * 265 + Math.sin(this.elapsedMs * 0.002) * 18) * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.peppers.length < 7) { this.spawnCdMs = 580; this.spawnPepper(); }
    this.bladeCdMs -= ms;
    if (this.bladeCdMs <= 0 && this.cleavers.length < 6) { this.bladeCdMs = Math.max(950, 2000 - diff * 950); this.spawnCleaver(); }

    for (const p of this.peppers) {
      if (this.magnetMs > 0) {
        const dx = this.px - p.x, dy = this.py - p.y, d = Math.max(1, Math.hypot(dx, dy));
        if (d < 245) { p.x += (dx / d) * 305 * dt; p.y += (dy / d) * 305 * dt; }
      }
      if (Math.hypot(p.x - this.px, p.y - this.py) < 34) {
        p.taken = true; this.collected += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (p.salsa ? 200 : 110) * this.streak; this.score += pts;
        if (p.salsa) { this.magnetMs = 4200; this.emit('clear', Math.round(p.x), Math.round(p.y), pts, `SALSA MAGNET +${pts}`); }
        else this.emit('score', Math.round(p.x), Math.round(p.y), pts, `+${pts}`);
      }
    }
    this.peppers = this.peppers.filter((p) => !p.taken);

    for (const c of this.cleavers) {
      if (c.shatterMs > 0) c.shatterMs = Math.max(0, c.shatterMs - ms);
      c.x += c.vx * (1 + diff * 0.4) * dt; c.y += c.vy * (1 + diff * 0.4) * dt;
      if (c.x < -55 || c.x > PEPPER_W + 55 || c.y < -55 || c.y > PEPPER_H + 55) { c.alive = false; continue; }
      if (c.shatterMs <= 0 && this.invulnMs <= 0 && Math.hypot(c.x - this.px, c.y - this.py) < 32) {
        this.mitts -= 1; this.invulnMs = 1500; this.streak = 1; c.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'MAGMA CLEAVER!');
        if (this.mitts <= 0) { this.end(); return; }
      }
    }
    this.cleavers = this.cleavers.filter((c) => c.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threat = this.cleavers.find((c) => Math.hypot(c.x - this.px, c.y - this.py) < 95);
    if (threat && this.blastCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.peppers.find((p) => p.salsa) ?? this.peppers[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { collected: this.collected, mittsLeft: this.mitts, bestStreak: this.bestStreak };
  }
}

export const PEPPER_TRIPLE_HEAT = defineTickGame<TickConfigBase, PepperTripleHeatSim>({
  meta: {
    id: 'pepper-triple-heat',
    name: 'Pepper Triple Heat',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 Volcanic Kitchen Arena: scoop Searing Chilies, trigger Salsa Magnet & deflect Magma Cleavers with Triple Scoville!',
    instructions: 'Surf 360° with WASD/drag dodging Cleavers! Grab Gold Salsa for Magnet Vortex & Space fires Triple Scoville Blast.',
    controls: 'WASD/Arrows or drag to move; Space/Shift for Scoville Blast.',
    displayOrder: 108,
    width: PEPPER_W,
    height: PEPPER_H,
    inputBounds: { aMax: 2, xMax: PEPPER_W, yMax: PEPPER_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 42,
    targetScoreByFee: [92904, 95214, 96653, 98347],
    params: {},
  },
  create: (seed, cfg) => new PepperTripleHeatSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
