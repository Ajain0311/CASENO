import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const FOX_W = 960;
export const FOX_H = 560;
const RIDGE_HALF = 7.4;

export interface FoxObj {
  id: number;
  kind: 'briar' | 'log' | 'thorn' | 'crystal' | 'orb';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class FoxCrystalTrailSim extends TickSimBase {
  private readonly rng: () => number;
  objects: FoxObj[] = [];
  nextId = 1;

  foxX = 0;
  targetX = 0;
  foxVx = 0;
  foxY = 0;
  foxVy = 0;
  grounded = true;

  dashing = false;
  dashEnergy = 1000;
  foxfireMs = 0;
  invulnMs = 0;
  hearts = 3;

  speed = 22;
  spawnDist = 0;
  briarsSmashed = 0;
  crystals = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:fox-crystal-trail:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const bx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'briar', x: bx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crystal', x: bx > 0 ? bx - 4.4 : bx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const tx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'thorn', x: tx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'orb', x: -tx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const lx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'log', x: lx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crystal', x: lx, z: z - 1, width: 2.2, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'briar', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'briar', x: 3.4, z, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=leap, 2=dashOn, 3=dashOff */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (RIDGE_HALF - 0.8);
    else if (a === 1 && this.grounded) {
      this.grounded = false; this.foxVy = 13.6;
      this.emit('good', Math.round(this.foxX * 30), 220, 12, 'FOX LEAP!');
    } else if (a === 2 && this.dashEnergy > 90) this.dashing = true;
    else if (a === 3) this.dashing = false;
  }

  private damageFox(label: string): void {
    if (this.invulnMs > 0 || this.foxfireMs > 0) return;
    this.hearts -= 1; this.invulnMs = 1400; this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.foxX * 30), 260, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.foxfireMs > 0) {
      this.foxfireMs = Math.max(0, this.foxfireMs - ms);
      this.dashEnergy = 1000;
    } else if (this.dashing) {
      this.dashEnergy = Math.max(0, this.dashEnergy - ms * 0.42);
      if (this.dashEnergy <= 0) this.dashing = false;
    } else {
      this.dashEnergy = Math.min(1000, this.dashEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 15 + (this.dashing || this.foxfireMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.foxVx += ((this.targetX - this.foxX) * 21 - this.foxVx * 9.0) * dt;
    this.foxX = Math.max(-(RIDGE_HALF - 0.7), Math.min(RIDGE_HALF - 0.7, this.foxX + this.foxVx * dt));

    if (!this.grounded) {
      this.foxY += this.foxVy * dt;
      this.foxVy -= 32 * dt;
      if (this.foxY <= 0) { this.foxY = 0; this.foxVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz;
    this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) {
      this.spawnDist -= 15 - diff * 3;
      this.spawnRow(-96);
    }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.foxX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'crystal') {
          o.hit = true;
          this.crystals += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `CRYSTAL +${pts}`);
        } else if (o.kind === 'orb') {
          o.hit = true;
          this.foxfireMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'FOXFIRE SURGE!');
        } else if (o.kind === 'briar') {
          if (this.foxY > 2.3) continue;
          o.hit = true;
          if (this.dashing || this.foxfireMs > 0) {
            this.briarsSmashed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SMASH +${pts}`);
          } else {
            this.damageFox('BRIAR WALL!');
          }
        } else {
          if (this.foxY > 1.05) continue;
          o.hit = true;
          this.damageFox(o.kind === 'thorn' ? 'THORN PIT!' : 'FALLEN LOG!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.dashing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'log' || o.kind === 'thorn') && o.z > -7.5 && Math.abs(o.x - this.foxX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'briar' && o.z > -8.5 && Math.abs(o.x - this.foxX) < o.width * 0.5 + 0.65 && !this.dashing && this.dashEnergy > 140) return [2];
    }
    let bestX = this.foxX, bestScore = -1e9, wantDash = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.foxX) * 1.6, laneDash = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'crystal' || o.kind === 'orb') sc += 65 * w;
          else if (o.kind === 'briar' && this.dashEnergy > 280) { sc += 65 * w; if (o.z > -12) laneDash = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantDash = laneDash; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (RIDGE_HALF - 0.8)) + 1) * 100)));
    if (wantDash && !this.dashing && this.dashEnergy > 180) return [2];
    if (!wantDash && this.dashing) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { briarsSmashed: this.briarsSmashed, crystals: this.crystals, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const FOX_CRYSTAL_TRAIL = defineTickGame<TickConfigBase, FoxCrystalTrailSim>({
  meta: {
    id: 'fox-crystal-trail',
    name: 'Fox Crystal Trail',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Autumn Forest Ridge Runner: smash Briar Thickers with Foxfire Dash, vault mossy Logs, and harvest Emerald Crystals.',
    instructions: 'Steer smoothly down the forest ridge! Hold Space/touch for Foxfire Dash smashing Briars; W/Up leaps Logs & Thorns.',
    controls: 'Pointer or A/D to steer; W/Up to Leap; Space/Hold for Foxfire Dash.',
    displayOrder: 114,
    width: FOX_W,
    height: FOX_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [81611, 85008, 90003, 94037],
    params: {},
  },
  create: (seed, cfg) => new FoxCrystalTrailSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
