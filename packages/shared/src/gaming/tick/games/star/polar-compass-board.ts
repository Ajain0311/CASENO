import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const POLAR_W = 960;
export const POLAR_H = 560;

export class PolarCompassBoardSim extends TickSimBase {
  private readonly rng: () => number;
  beacons: Array<{ id: number; x: number; y: number; aurora: boolean; taken: boolean }> = [];
  bergs: Array<{ id: number; x: number; y: number; vx: number; vy: number; shatterMs: number; alive: boolean }> = [];
  nextId = 1;

  px = POLAR_W / 2;
  py = POLAR_H / 2;
  dirX = 0;
  dirY = 0;
  heatCdMs = 0;
  heatFxMs = 0;
  magnetMs = 0;
  invulnMs = 0;
  hulls = 3;

  collected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 580;
  bergCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:polar-compass:icebreaker`);
    for (let i = 0; i < 5; i++) this.spawnBeacon();
    this.spawnBerg();
  }

  private spawnBeacon(): void {
    this.beacons.push({
      id: this.nextId++,
      x: 75 + this.rng() * (POLAR_W - 150),
      y: 75 + this.rng() * (POLAR_H - 150),
      aurora: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnBerg(): void {
    const left = this.rng() < 0.5;
    this.bergs.push({
      id: this.nextId++,
      x: left ? -24 : POLAR_W + 24,
      y: 80 + this.rng() * (POLAR_H - 160),
      vx: (left ? 1 : -1) * (100 + this.rng() * 60),
      vy: (this.rng() - 0.5) * 50,
      shatterMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=thermalPulse, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.heatCdMs <= 0) {
      this.heatCdMs = 1350; this.heatFxMs = 340;
      let melted = 0;
      for (const b of this.bergs) {
        if (b.alive && Math.hypot(b.x - this.px, b.y - this.py) < 200) {
          b.alive = false; melted += 1; this.score += 75 * this.streak;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), melted * 40, melted > 0 ? `ICE SHATTER x${melted}!` : 'THERMAL PULSE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.heatCdMs > 0) this.heatCdMs = Math.max(0, this.heatCdMs - ms);
    if (this.heatFxMs > 0) this.heatFxMs = Math.max(0, this.heatFxMs - ms);
    if (this.magnetMs > 0) this.magnetMs = Math.max(0, this.magnetMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    // Arctic gale sideways wind
    const windX = Math.cos(this.elapsedMs * 0.0014) * (35 + diff * 35);
    const spd = this.magnetMs > 0 ? 340 : 265;
    this.px = Math.max(36, Math.min(POLAR_W - 36, this.px + (this.dirX * spd + windX) * dt));
    this.py = Math.max(36, Math.min(POLAR_H - 36, this.py + this.dirY * spd * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.beacons.length < 8) { this.spawnCdMs = 680; this.spawnBeacon(); }
    this.bergCdMs -= ms;
    if (this.bergCdMs <= 0 && this.bergs.length < 7) { this.bergCdMs = Math.max(1100, 2400 - diff * 1000); this.spawnBerg(); }

    for (const b of this.beacons) {
      const d = Math.hypot(b.x - this.px, b.y - this.py);
      if (this.magnetMs > 0 && d < 160 && d > 1) {
        b.x += ((this.px - b.x) / d) * 320 * dt;
        b.y += ((this.py - b.y) / d) * 320 * dt;
      }
      if (d < 36) {
        b.taken = true; this.collected += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        if (b.aurora) this.magnetMs = 3600;
        const pts = (b.aurora ? 165 : 85) * this.streak;
        this.score += pts;
        this.emit(b.aurora ? 'clear' : 'score', Math.round(b.x), Math.round(b.y), pts, b.aurora ? `AURORA RUSH +${pts}` : `+${pts}`);
      }
    }
    this.beacons = this.beacons.filter((b) => !b.taken);

    for (const g of this.bergs) {
      if (!g.alive) continue;
      g.x += g.vx * (1 + diff * 0.45) * dt;
      g.y += g.vy * dt;
      if (g.x < 40 || g.x > POLAR_W - 40) g.vx *= -1;
      if (g.y < 50 || g.y > POLAR_H - 50) g.vy *= -1;
      if (this.invulnMs <= 0 && this.magnetMs <= 0 && Math.hypot(g.x - this.px, g.y - this.py) < 34) {
        this.hulls -= 1; this.invulnMs = 1400; this.streak = 1; g.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'ICEBERG IMPACT!');
        if (this.hulls <= 0) { this.end(); return; }
      }
    }
    this.bergs = this.bergs.filter((b) => b.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.bergs.find((b) => Math.hypot(b.x - this.px, b.y - this.py) < 120);
    if (danger && this.heatCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.beacons.find((b) => b.aurora) ?? this.beacons[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { collected: this.collected, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const POLAR_COMPASS_BOARD = defineTickGame<TickConfigBase, PolarCompassBoardSim>({
  meta: {
    id: 'polar-compass-board',
    name: 'Polar Compass Board',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser Icebreaker Hovercraft: surf Arctic Gales scooping Aurora Compass Beacons & shattering drifitng Icebergs with Thermal Pulse.',
    instructions: 'Pilot your Hovercraft against polar wind drift! Collect Gold Aurora Beacons for Magnet Rush & Space fires Thermal Ice Shatter!',
    controls: 'WASD/Arrows or pointer drag to move; Space/Shift for Thermal Pulse.',
    displayOrder: 162,
    width: POLAR_W,
    height: POLAR_H,
    inputBounds: { aMax: 2, xMax: POLAR_W, yMax: POLAR_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 54,
    targetScoreByFee: [94532, 95445, 96602, 97735],
    params: {},
  },
  create: (seed, cfg) => new PolarCompassBoardSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
