import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TRACKER_W = 960;
export const TRACKER_H = 560;

export interface TrackerEntity {
  id: number;
  kind: 'wildlife' | 'poacher' | 'thermal';
  x: number;
  y: number;
  vx: number;
  vy: number;
  scanMs: number;
  alive: boolean;
}

export class WildlifeTrackerChallengeSim extends TickSimBase {
  private readonly rng: () => number;
  entities: TrackerEntity[] = [];
  nets: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  nextId = 1;

  dx = TRACKER_W / 2;
  dy = TRACKER_H / 2;
  dirX = 0;
  dirY = 0;
  netCdMs = 0;
  shields = 3;
  invulnMs = 0;
  boostMs = 0;
  spawnCdMs = 700;

  photos = 0;
  netted = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:wildlife-tracker:drone`);
    this.spawnEntity('wildlife');
    this.spawnEntity('wildlife');
    this.spawnEntity('thermal');
  }

  private spawnEntity(force?: TrackerEntity['kind']): void {
    const r = this.rng();
    const kind = force ?? (r < 0.48 ? 'wildlife' : r < 0.85 ? 'poacher' : 'thermal');
    const margin = 80;
    this.entities.push({
      id: this.nextId++,
      kind,
      x: margin + this.rng() * (TRACKER_W - margin * 2),
      y: margin + this.rng() * (TRACKER_H - margin * 2),
      vx: kind === 'thermal' ? 0 : (this.rng() - 0.5) * (kind === 'poacher' ? 140 : 95),
      vy: kind === 'thermal' ? 0 : (this.rng() - 0.5) * (kind === 'poacher' ? 140 : 95),
      scanMs: 0,
      alive: true,
    });
  }

  /** a: 0=steerTarget(x,y), 1=fireNet(x,y), 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.dx, dy = y - this.dy, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.netCdMs <= 0) {
      this.netCdMs = 360;
      const dx = x - this.dx, dy = y - this.dy, d = Math.max(1, Math.hypot(dx, dy));
      this.nets.push({ id: this.nextId++, x: this.dx, y: this.dy, vx: (dx / d) * 620, vy: (dy / d) * 620, lifeMs: 850 });
      this.emit('hit', Math.round(this.dx), Math.round(this.dy), 0, 'NET!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) * 0.01));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.netCdMs > 0) this.netCdMs = Math.max(0, this.netCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.boostMs > 0) this.boostMs = Math.max(0, this.boostMs - ms);

    const spd = this.boostMs > 0 ? 370 : 255;
    this.dx = Math.max(44, Math.min(TRACKER_W - 44, this.dx + this.dirX * spd * dt));
    this.dy = Math.max(44, Math.min(TRACKER_H - 44, this.dy + this.dirY * spd * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.entities.length < 10) {
      this.spawnCdMs = Math.max(600, 1200 - diff * 450);
      this.spawnEntity();
    }

    for (const n of this.nets) {
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.lifeMs -= ms;
      for (const e of this.entities) {
        if (e.alive && e.kind === 'poacher' && Math.hypot(e.x - n.x, e.y - n.y) < 34) {
          e.alive = false;
          n.lifeMs = 0;
          this.netted += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 110 * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(e.x), Math.round(e.y), pts, `POACHER NETTED! +${pts}`);
          break;
        }
      }
    }
    this.nets = this.nets.filter((n) => n.lifeMs > 0);

    for (const e of this.entities) {
      if (!e.alive) continue;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < 55 || e.x > TRACKER_W - 55) e.vx *= -1;
      if (e.y < 55 || e.y > TRACKER_H - 55) e.vy *= -1;

      const d = Math.hypot(e.x - this.dx, e.y - this.dy);
      if (e.kind === 'wildlife') {
        if (d <= 95) {
          e.scanMs += ms;
          if (e.scanMs >= 420) {
            e.alive = false;
            this.photos += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 140 * this.streak;
            this.score += pts;
            this.emit('score', Math.round(e.x), Math.round(e.y), pts, `PHOTO SNAP! +${pts}`);
          }
        } else {
          e.scanMs = Math.max(0, e.scanMs - ms * 0.5);
        }
      } else if (e.kind === 'thermal') {
        if (d < 40) {
          e.alive = false;
          this.boostMs = 3200;
          this.score += 60;
          this.emit('power', Math.round(e.x), Math.round(e.y), 60, 'THERMAL SURGE!');
        }
      } else if (e.kind === 'poacher') {
        if (this.invulnMs <= 0 && d < 32) {
          this.shields -= 1;
          this.invulnMs = 1350;
          this.streak = 1;
          e.alive = false;
          this.emit('bad', Math.round(this.dx), Math.round(this.dy), 0, 'DRONE HIT!');
          if (this.shields <= 0) { this.end(); return; }
        }
      }
    }
    this.entities = this.entities.filter((e) => e.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const poacher = this.entities.find((e) => e.kind === 'poacher');
    if (poacher && this.netCdMs <= 0 && Math.hypot(poacher.x - this.dx, poacher.y - this.dy) < 280 && rng() < 0.7) {
      return [1, Math.round(poacher.x), Math.round(poacher.y)];
    }
    const target = this.entities.find((e) => e.kind === 'wildlife') ?? this.entities[0];
    if (target) {
      return [0, Math.round(target.x + (rng() - 0.5) * 20), Math.round(target.y + (rng() - 0.5) * 20)];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { photos: this.photos, netted: this.netted, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const WILDLIFE_TRACKER_CHALLENGE = defineTickGame<TickConfigBase, WildlifeTrackerChallengeSim>({
  meta: {
    id: 'wildlife-tracker-challenge',
    name: 'Wildlife Tracker Challenge',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Conservation Recon Drone: hover camera over rare Wildlife to lock Photo IDs while tranquilizer-netting Poacher Skiffs.',
    instructions: 'Pilot drone near green Wildlife to charge Camera Lock (0.42s) and Click/Space toward red Poacher Drones to net them!',
    controls: 'WASD/Arrows or drag to fly; Click/Space to fire Tranquilizer Net toward cursor.',
    displayOrder: 178,
    width: TRACKER_W,
    height: TRACKER_H,
    inputBounds: { aMax: 2, xMax: TRACKER_W, yMax: TRACKER_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 83,
    targetScoreByFee: [92014, 95110, 96151, 98106],
    params: {},
  },
  create: (seed, cfg) => new WildlifeTrackerChallengeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 180 === 0 ? sim.botNextAction(rng) : null),
});
