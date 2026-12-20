import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SNOWFALL_W = 960;
export const SNOWFALL_H = 560;

export class SnowfallParcelHuntSim extends TickSimBase {
  private readonly rng: () => number;
  chimneys: Array<{ id: number; x: number; width: number; express: boolean; delivered: boolean }> = [];
  parcels: Array<{ id: number; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  fireworks: Array<{ id: number; x: number; y: number; vy: number; alive: boolean }> = [];
  nextId = 1;

  sleighX = 220;
  sleighY = 125;
  sleighVx = 0;
  sleighVy = 0;
  dirX = 0;
  dirY = 0;

  hearts = 3;
  invulnMs = 0;
  dropCdMs = 0;
  spawnCdMs = 800;
  rocketCdMs = 2000;

  delivered = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:snowfall-parcel-hunt:sleigh`);
    this.spawnChimney(SNOWFALL_W * 0.65);
  }

  private spawnChimney(x = SNOWFALL_W + 70): void {
    this.chimneys.push({
      id: this.nextId++,
      x,
      width: 68,
      express: this.rng() < 0.3,
      delivered: false,
    });
  }

  /** a: 0=steerTarget(x,y), 1=dropParcel, 2=moveVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.sleighX, dy = y - this.sleighY, d = Math.hypot(dx, dy);
      this.dirX = d > 12 ? dx / d : 0;
      this.dirY = d > 12 ? dy / d : 0;
    } else if (a === 1) {
      if (this.dropCdMs <= 0 && this.parcels.length < 4) {
        this.dropCdMs = 360;
        this.parcels.push({
          id: this.nextId++,
          x: this.sleighX,
          y: this.sleighY + 18,
          vx: this.sleighVx * 0.45 + 65,
          vy: 140,
          alive: true,
        });
        this.emit('hit', Math.round(this.sleighX), Math.round(this.sleighY), 0, 'DROP!');
      }
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.dropCdMs > 0) this.dropCdMs = Math.max(0, this.dropCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.sleighVx += (this.dirX * 290 - this.sleighVx) * Math.min(1, dt * 8);
    this.sleighVy += (this.dirY * 220 - this.sleighVy) * Math.min(1, dt * 8);
    this.sleighX = Math.max(70, Math.min(SNOWFALL_W - 140, this.sleighX + this.sleighVx * dt));
    this.sleighY = Math.max(60, Math.min(290, this.sleighY + this.sleighVy * dt));

    const villageSpd = 165 + diff * 105;
    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0) {
      this.spawnCdMs = Math.max(750, 1450 - diff * 550);
      this.spawnChimney();
    }

    this.rocketCdMs -= ms;
    if (this.rocketCdMs <= 0) {
      this.rocketCdMs = Math.max(1150, 2300 - diff * 950);
      this.fireworks.push({
        id: this.nextId++,
        x: 160 + this.rng() * (SNOWFALL_W - 240),
        y: SNOWFALL_H - 40,
        vy: -(215 + diff * 115),
        alive: true,
      });
    }

    for (const c of this.chimneys) c.x -= villageSpd * dt;

    for (const p of this.parcels) {
      if (!p.alive) continue;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y >= SNOWFALL_H - 92) {
        p.alive = false;
        let hit = false;
        for (const c of this.chimneys) {
          if (!c.delivered && Math.abs(p.x - c.x) <= c.width * 0.6) {
            c.delivered = true;
            hit = true;
            this.delivered += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = (c.express ? 180 : 100) * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(c.x), SNOWFALL_H - 95, pts, c.express ? `EXPRESS +${pts}` : `+${pts}`);
            break;
          }
        }
        if (!hit) {
          this.streak = 1;
          this.emit('bad', Math.round(p.x), SNOWFALL_H - 95, 0, 'MISS!');
        }
      }
    }

    for (const f of this.fireworks) {
      f.y += f.vy * dt;
      f.x -= villageSpd * 0.35 * dt;
      if (Math.hypot(f.x - this.sleighX, f.y - this.sleighY) < 34 && this.invulnMs <= 0) {
        f.alive = false;
        this.hearts -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        this.emit('bad', Math.round(this.sleighX), Math.round(this.sleighY), 0, 'FIREWORK HIT!');
        if (this.hearts <= 0) this.end();
      }
    }

    this.chimneys = this.chimneys.filter((c) => c.x > -90);
    this.parcels = this.parcels.filter((p) => p.alive);
    this.fireworks = this.fireworks.filter((f) => f.alive && f.y > -40);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.fireworks.find((f) => Math.hypot(f.x - this.sleighX, f.y - this.sleighY) < 120);
    if (danger) {
      const ex = danger.x > this.sleighX ? Math.max(90, this.sleighX - 160) : Math.min(SNOWFALL_W - 180, this.sleighX + 160);
      return [0, Math.round(ex), 110];
    }
    const target = this.chimneys.find((c) => !c.delivered && c.x > this.sleighX - 20);
    if (target && Math.abs(target.x - (this.sleighX + 85)) < 48 && this.dropCdMs <= 0 && rng() > 0.1) {
      return [1, 0, 0];
    }
    if (target) {
      return [0, Math.round(Math.max(80, target.x - 140)), 120];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { delivered: this.delivered, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const SNOWFALL_PARCEL_HUNT = defineTickGame<TickConfigBase, SnowfallParcelHuntSim>({
  meta: {
    id: 'snowfall-parcel-hunt',
    name: 'Snowfall Parcel Hunt',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Sleigh parcel bomber over a winter village: lead gravity-pulled gift drops onto moving chimneys while dodging soaring fireworks.',
    instructions: 'Steer Santa’s alpine sleigh and press Space / Click to drop ballistic Gift Parcels into glowing rooftop chimneys! Dodge ascending fireworks to protect your 3 Hearts.',
    controls: 'WASD / Arrows or drag to steer sleigh; Click / Space to drop Gift Parcel.',
    displayOrder: 123,
    width: SNOWFALL_W,
    height: SNOWFALL_H,
    inputBounds: { aMax: 2, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 16,
    targetScoreByFee: [15860, 16800, 17860, 20140],
    params: {},
  },
  create: (seed, cfg) => new SnowfallParcelHuntSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 200 === 0 ? sim.botNextAction(rng) : null),
});
