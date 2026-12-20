import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CCT_W = 960;
export const CCT_H = 560;

export class CoralCircuitTrialsSim extends TickSimBase {
  private readonly rng: () => number;
  pearls: Array<{ id: number; x: number; y: number; conch: boolean; taken: boolean }> = [];
  spines: Array<{ id: number; x: number; y: number; vx: number; vy: number; shatterMs: number; alive: boolean }> = [];
  nextId = 1;

  px = CCT_W / 2;
  py = CCT_H / 2;
  dirX = 0;
  dirY = 0;
  blastCdMs = 0;
  blastFxMs = 0;
  magnetMs = 0;
  invulnMs = 0;
  bubbles = 3;

  collected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 580;
  bladeCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:coral-circuit-trials:reef`);
    for (let i = 0; i < 5; i++) this.spawnPearl();
    this.spawnSpine();
  }

  private spawnPearl(): void {
    this.pearls.push({
      id: this.nextId++,
      x: 75 + this.rng() * (CCT_W - 150),
      y: 75 + this.rng() * (CCT_H - 150),
      conch: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnSpine(): void {
    const left = this.rng() < 0.5;
    this.spines.push({
      id: this.nextId++,
      x: left ? -24 : CCT_W + 24,
      y: 80 + this.rng() * (CCT_H - 160),
      vx: (left ? 1 : -1) * (102 + this.rng() * 62),
      vy: (this.rng() - 0.5) * 52,
      shatterMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=tidalPulse, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.blastCdMs <= 0) {
      this.blastCdMs = 3600; this.blastFxMs = 360;
      let hit = 0;
      for (const s of this.spines) {
        if (Math.hypot(s.x - this.px, s.y - this.py) < 190) { s.shatterMs = 600; s.vx = -s.vx * 1.4; s.vy = -s.vy * 1.4; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 45, 'TIDAL PULSE!');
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

    this.px = Math.max(32, Math.min(CCT_W - 32, this.px + (this.dirX * 265 + 28) * dt));
    this.py = Math.max(32, Math.min(CCT_H - 32, this.py + (this.dirY * 265 + Math.sin(this.elapsedMs * 0.002) * 18) * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.pearls.length < 7) { this.spawnCdMs = 580; this.spawnPearl(); }
    this.bladeCdMs -= ms;
    if (this.bladeCdMs <= 0 && this.spines.length < 6) { this.bladeCdMs = Math.max(950, 2000 - diff * 950); this.spawnSpine(); }

    for (const p of this.pearls) {
      if (this.magnetMs > 0) {
        const dx = this.px - p.x, dy = this.py - p.y, d = Math.max(1, Math.hypot(dx, dy));
        if (d < 245) { p.x += (dx / d) * 305 * dt; p.y += (dy / d) * 305 * dt; }
      }
      if (Math.hypot(p.x - this.px, p.y - this.py) < 34) {
        p.taken = true; this.collected += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (p.conch ? 200 : 110) * this.streak; this.score += pts;
        if (p.conch) { this.magnetMs = 4200; this.emit('clear', Math.round(p.x), Math.round(p.y), pts, `NAUTILUS MAGNET +${pts}`); }
        else this.emit('score', Math.round(p.x), Math.round(p.y), pts, `+${pts}`);
      }
    }
    this.pearls = this.pearls.filter((p) => !p.taken);

    for (const s of this.spines) {
      if (s.shatterMs > 0) s.shatterMs = Math.max(0, s.shatterMs - ms);
      s.x += s.vx * (1 + diff * 0.4) * dt; s.y += s.vy * (1 + diff * 0.4) * dt;
      if (s.x < -55 || s.x > CCT_W + 55 || s.y < -55 || s.y > CCT_H + 55) { s.alive = false; continue; }
      if (s.shatterMs <= 0 && this.invulnMs <= 0 && Math.hypot(s.x - this.px, s.y - this.py) < 32) {
        this.bubbles -= 1; this.invulnMs = 1500; this.streak = 1; s.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'VENOM SPINE!');
        if (this.bubbles <= 0) { this.end(); return; }
      }
    }
    this.spines = this.spines.filter((s) => s.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const threat = this.spines.find((s) => Math.hypot(s.x - this.px, s.y - this.py) < 95);
    if (threat && this.blastCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.pearls.find((p) => p.conch) ?? this.pearls[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { collected: this.collected, bubblesLeft: this.bubbles, bestStreak: this.bestStreak };
  }
}

export const CORAL_CIRCUIT_TRIALS = defineTickGame<TickConfigBase, CoralCircuitTrialsSim>({
  meta: {
    id: 'coral-circuit-trials',
    name: 'Coral Circuit Trials',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 Reef Turbine Arena: scoop Neon Pearls, trigger Nautilus Magnets & repel Venom Spines with Tidal Pulse!',
    instructions: 'Surf 360° with WASD/drag dodging Venom Spines! Grab Abyssal Conches for Magnet Vortex & Space fires Tidal Pulse.',
    controls: 'WASD/Arrows or drag to move; Space/Shift for Tidal Pulse.',
    displayOrder: 157,
    width: CCT_W,
    height: CCT_H,
    inputBounds: { aMax: 2, xMax: CCT_W, yMax: CCT_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 42,
    targetScoreByFee: [92194, 95823, 96655, 98620],
    params: {},
  },
  create: (seed, cfg) => new CoralCircuitTrialsSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
