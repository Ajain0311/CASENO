import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SAVANNA_W = 960;
export const SAVANNA_H = 560;
const DUNE_HALF = 7.8;

export interface SafariObj {
  id: number;
  kind: 'checkpoint' | 'dune' | 'rock' | 'barrier' | 'nitro';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class SavannaTrailRideSim extends TickSimBase {
  private readonly rng: () => number;
  objects: SafariObj[] = [];
  nextId = 1;

  carX = 0;
  targetX = 0;
  carVx = 0;
  carY = 0;
  carVy = 0;
  grounded = true;

  nitroFuel = 500; // 0..1000
  boosting = false;
  hearts = 3;
  invulnMs = 0;
  speed = 24;
  spawnDist = 0;
  checkpoints = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:savanna-trail-ride:3d`);
    for (let z = -34; z >= -98; z -= 16) this.spawnSlice(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnSlice(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const cx = this.randRange(-4.5, 4.5);
      this.objects.push({ id: this.nextId++, kind: 'checkpoint', x: cx, z, width: 3.4, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'rock', x: cx > 0 ? cx - 4.5 : cx + 4.5, z: z - 2, width: 2.3, hit: false });
    } else if (pat === 1) {
      const rx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'dune', x: rx, z, width: 2.8, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'checkpoint', x: rx, z: z - 6, width: 3.2, hit: false });
    } else if (pat === 2) {
      this.objects.push({ id: this.nextId++, kind: 'rock', x: -4.2, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'barrier', x: 0, z, width: 3.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'rock', x: 4.2, z, width: 2.2, hit: false });
    } else {
      const rx = this.randRange(-4.5, 4.5);
      this.objects.push({ id: this.nextId++, kind: 'rock', x: rx, z, width: 2.4, hit: false });
      if (this.nextId % 5 === 0) {
        this.objects.push({ id: this.nextId++, kind: 'nitro', x: -rx * 0.7, z: z - 3, width: 2.0, hit: false });
      }
    }
  }

  /** a: 0=steerX, 1=jumpHop, 2=nitroOn, 3=nitroOff */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (DUNE_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.grounded = false;
      this.carVy = 11.5;
    } else if (a === 2 && this.nitroFuel > 80) {
      this.boosting = true;
    } else if (a === 3) {
      this.boosting = false;
    }
  }

  private damageCar(label: string): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.speed = Math.max(19, this.speed - 5);
    this.emit('bad', Math.round(this.carX * 30), 260, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.boosting) {
      this.nitroFuel = Math.max(0, this.nitroFuel - ms * 0.45);
      if (this.nitroFuel <= 0) this.boosting = false;
    } else {
      this.nitroFuel = Math.min(1000, this.nitroFuel + ms * 0.14);
    }

    const wantSpd = 24 + diff * 15 + (this.boosting ? 11 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.2);

    this.carVx += ((this.targetX - this.carX) * 16 - this.carVx * 8.5) * dt;
    this.carX = Math.max(-(DUNE_HALF - 0.7), Math.min(DUNE_HALF - 0.7, this.carX + this.carVx * dt));

    if (!this.grounded) {
      this.carY += this.carVy * dt;
      this.carVy -= 30 * dt;
      if (this.carY <= 0) { this.carY = 0; this.carVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz;
    this.score += Math.round(dz * (this.boosting ? 1.5 : 1));
    while (this.spawnDist >= 15.5 - diff * 3) {
      this.spawnDist -= 15.5 - diff * 3;
      this.spawnSlice(-96);
    }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.carX) <= o.width * 0.5 + 0.75) {
        if (o.kind === 'checkpoint') {
          o.hit = true;
          this.checkpoints += 1;
          this.nitroFuel = Math.min(1000, this.nitroFuel + 240);
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `GATE +${pts}`);
        } else if (o.kind === 'dune') {
          o.hit = true;
          this.grounded = false;
          this.carVy = 15.0;
          this.score += 65;
          this.emit('good', Math.round(o.x * 30), 220, 65, 'DUNE AIR!');
        } else if (o.kind === 'nitro') {
          o.hit = true;
          this.nitroFuel = 1000;
          this.boosting = true;
          this.score += 110;
          this.emit('power', Math.round(o.x * 30), 220, 110, 'FULL NITRO!');
        } else if (o.kind === 'barrier') {
          if (this.carY > 2.1) continue;
          o.hit = true;
          if (this.boosting) {
            const pts = 85 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 220, pts, `SMASH +${pts}`);
          } else {
            this.damageCar('BARRIER!');
          }
        } else if (o.kind === 'rock') {
          if (this.carY > 2.2) continue;
          o.hit = true;
          this.damageCar('BOULDER!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < 0 && o.z > -18).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.boosting ? [3] : null;
    const near = ahead[0]!;
    let gx = this.carX;
    let boost = false;
    if (near.kind === 'checkpoint' || near.kind === 'dune' || near.kind === 'nitro') gx = near.x;
    else if (near.kind === 'barrier' && this.nitroFuel > 200) { gx = near.x; boost = Math.abs(near.x - this.carX) < 1.8; }
    else if (near.kind === 'rock') gx = near.x > 0 ? Math.max(-6, near.x - 4.2) : Math.min(6, near.x + 4.2);

    if (rng() < 0.06) gx += (rng() - 0.5) * 4;
    if (boost && !this.boosting) return [2];
    if (!boost && this.boosting) return [3];
    const qx = Math.max(0, Math.min(200, Math.round(((gx / (DUNE_HALF - 0.8)) + 1) * 100)));
    if (Math.abs(gx - this.targetX) > 0.6) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { checkpoints: this.checkpoints, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const SAVANNA_TRAIL_RIDE = defineTickGame<TickConfigBase, SavannaTrailRideSim>({
  meta: {
    id: 'savanna-trail-ride',
    name: 'Savanna Trail Ride',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D desert safari buggy rally: drift through Compass Checkpoints, hit dune launch ramps, smash barriers with Nitro Boost, and protect 3 Chassis Hearts.',
    instructions: 'Steer your 3D desert rally buggy across the canyon! Hit Compass Checkpoints to charge Nitro Boost, leap dunes, and dodge boulders.',
    controls: 'Move mouse/drag or A/D to steer; W/Up to Hop; Space/Shift for Nitro Boost.',
    displayOrder: 170,
    width: SAVANNA_W,
    height: SAVANNA_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [48519, 52245, 53657, 56291],
    params: {},
  },
  create: (seed, cfg) => new SavannaTrailRideSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
