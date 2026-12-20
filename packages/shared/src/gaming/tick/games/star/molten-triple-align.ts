import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const MTA_W = 960;
export const MTA_H = 560;

export class MoltenTripleAlignSim extends TickSimBase {
  private readonly rng: () => number;
  ingots: Array<{ id: number; x: number; y: number; crucible: boolean; taken: boolean }> = [];
  blades: Array<{ id: number; x: number; y: number; vx: number; vy: number; shatterMs: number; alive: boolean }> = [];
  nextId = 1;

  px = MTA_W / 2;
  py = MTA_H / 2;
  dirX = 0;
  dirY = 0;
  blastCdMs = 0;
  blastFxMs = 0;
  magnetMs = 0;
  invulnMs = 0;
  gloves = 3;

  collected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 580;
  bladeCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:molten-triple-align:forge`);
    for (let i = 0; i < 5; i++) this.spawnIngot();
    this.spawnBlade();
  }

  private spawnIngot(): void {
    this.ingots.push({
      id: this.nextId++,
      x: 75 + this.rng() * (MTA_W - 150),
      y: 75 + this.rng() * (MTA_H - 150),
      crucible: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnBlade(): void {
    const left = this.rng() < 0.5;
    this.blades.push({
      id: this.nextId++,
      x: left ? -24 : MTA_W + 24,
      y: 80 + this.rng() * (MTA_H - 160),
      vx: (left ? 1 : -1) * (102 + this.rng() * 62),
      vy: (this.rng() - 0.5) * 52,
      shatterMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=quenchBlast, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.blastCdMs <= 0) {
      this.blastCdMs = 3600; this.blastFxMs = 360;
      let hit = 0;
      for (const b of this.blades) {
        if (Math.hypot(b.x - this.px, b.y - this.py) < 190) { b.shatterMs = 600; b.vx = -b.vx * 1.4; b.vy = -b.vy * 1.4; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 45, 'QUENCH BLAST!');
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

    this.px = Math.max(32, Math.min(MTA_W - 32, this.px + (this.dirX * 265 + 28) * dt));
    this.py = Math.max(32, Math.min(MTA_H - 32, this.py + (this.dirY * 265 + Math.sin(this.elapsedMs * 0.002) * 18) * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.ingots.length < 7) { this.spawnCdMs = 580; this.spawnIngot(); }
    this.bladeCdMs -= ms;
    if (this.bladeCdMs <= 0 && this.blades.length < 6) { this.bladeCdMs = Math.max(950, 2000 - diff * 950); this.spawnBlade(); }

    for (const i of this.ingots) {
      if (this.magnetMs > 0) {
        const dx = this.px - i.x, dy = this.py - i.y, d = Math.max(1, Math.hypot(dx, dy));
        if (d < 245) { i.x += (dx / d) * 305 * dt; i.y += (dy / d) * 305 * dt; }
      }
      if (Math.hypot(i.x - this.px, i.y - this.py) < 34) {
        i.taken = true; this.collected += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (i.crucible ? 200 : 110) * this.streak; this.score += pts;
        if (i.crucible) { this.magnetMs = 4200; this.emit('clear', Math.round(i.x), Math.round(i.y), pts, `CRUCIBLE MAGNET +${pts}`); }
        else this.emit('score', Math.round(i.x), Math.round(i.y), pts, `+${pts}`);
      }
    }
    this.ingots = this.ingots.filter((i) => !i.taken);

    for (const b of this.blades) {
      if (b.shatterMs > 0) b.shatterMs = Math.max(0, b.shatterMs - ms);
      b.x += b.vx * (1 + diff * 0.4) * dt; b.y += b.vy * (1 + diff * 0.4) * dt;
      if (b.x < -55 || b.x > MTA_W + 55 || b.y < -55 || b.y > MTA_H + 55) { b.alive = false; continue; }
      if (b.shatterMs <= 0 && this.invulnMs <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < 32) {
        this.gloves -= 1; this.invulnMs = 1500; this.streak = 1; b.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'SLAG BLADE!');
        if (this.gloves <= 0) { this.end(); return; }
      }
    }
    this.blades = this.blades.filter((b) => b.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threat = this.blades.find((b) => Math.hypot(b.x - this.px, b.y - this.py) < 95);
    if (threat && this.blastCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.ingots.find((i) => i.crucible) ?? this.ingots[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { collected: this.collected, glovesLeft: this.gloves, bestStreak: this.bestStreak };
  }
}

export const MOLTEN_TRIPLE_ALIGN = defineTickGame<TickConfigBase, MoltenTripleAlignSim>({
  meta: {
    id: 'molten-triple-align',
    name: 'Molten Triple Align',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 Forge Anvil Arena: scoop White-Hot Ingots, ignite Crucible Magnets & stun Slag Blades with Quench Blast!',
    instructions: 'Surf 360° with WASD/drag dodging Slag Blades! Grab Gold Crucibles for Magnet Vortex & Space fires Quench Blast.',
    controls: 'WASD/Arrows or drag to move; Space/Shift for Quench Blast.',
    displayOrder: 171,
    width: MTA_W,
    height: MTA_H,
    inputBounds: { aMax: 2, xMax: MTA_W, yMax: MTA_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 41,
    targetScoreByFee: [91418, 94198, 95693, 97162],
    params: {},
  },
  create: (seed, cfg) => new MoltenTripleAlignSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
