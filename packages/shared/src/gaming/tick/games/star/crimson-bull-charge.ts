import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BULL_W = 960;
export const BULL_H = 560;
const TRACK_HALF = 7.5; // Continuous 3D world x in [-7.5, +7.5]

export type BullObjKind = 'timber' | 'granite' | 'ramp' | 'salt' | 'ring';

export interface BullWorldObj {
  id: number;
  kind: BullObjKind;
  x: number;
  z: number; // spawns around -95, moves toward +4 (player at z = 0)
  width: number;
  hit: boolean;
}

export class CrimsonBullChargeSim extends TickSimBase {
  private readonly rng: () => number;
  objects: BullWorldObj[] = [];
  nextObjId = 1;

  /** Continuous player X in [-7.5, +7.5] */
  bullX = 0;
  targetX = 0;
  bullVx = 0;
  bullY = 0; // jump height 0..4
  bullVy = 0;
  grounded = true;

  charging = false;
  chargeEnergy = 1000;
  saltLickMs = 0;
  invulnMs = 0;
  hearts = 3;
  maxHearts = 3;

  speed = 23; // units/s along Z
  spawnDist = 0;
  streak = 1;
  bestStreak = 1;
  smashed = 0;
  rings = 0;
  distance = 0;
  wave = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:crimson-bull-charge:3d`);
    for (let z = -34; z >= -94; z -= 15) {
      this.spawnFormation(z);
    }
  }

  private randRange(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private spawnFormation(z: number): void {
    const idBase = this.nextObjId;
    const pattern = Math.floor(this.rng() * 5);
    const diff = Math.min(1, this.elapsedMs / this.limitMs);

    if (pattern === 0) {
      // Timber barricade wall with a jump ramp beside it
      const tx = this.randRange(-4.5, 4.5);
      this.objects.push({ id: this.nextObjId++, kind: 'timber', x: tx, z, width: 2.8, hit: false });
      const rx = tx > 0 ? tx - 4.2 : tx + 4.2;
      this.objects.push({ id: this.nextObjId++, kind: 'ramp', x: rx, z, width: 2.4, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'ring', x: rx, z: z - 5, width: 2.2, hit: false });
    } else if (pattern === 1) {
      // Double granite boulders + timber center Smash challenge
      this.objects.push({ id: this.nextObjId++, kind: 'granite', x: -4.8, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'timber', x: 0, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'granite', x: 4.8, z, width: 2.2, hit: false });
    } else if (pattern === 2) {
      // Zig-zag granite gauntlet with a golden ring reward
      const g1 = this.randRange(-5.2, 0.5);
      const g2 = g1 + 4.6;
      this.objects.push({ id: this.nextObjId++, kind: 'granite', x: g1, z, width: 2.2, hit: false });
      if (diff > 0.25) {
        this.objects.push({ id: this.nextObjId++, kind: 'granite', x: Math.min(5.8, g2), z: z - 4, width: 2.2, hit: false });
      }
      this.objects.push({ id: this.nextObjId++, kind: 'ring', x: g1 < -1 ? 3.5 : -3.8, z: z - 2, width: 2.0, hit: false });
    } else if (pattern === 3) {
      // Triple smash line + Salt Lick powerup opportunity
      const center = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextObjId++, kind: 'timber', x: center, z, width: 2.6, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'timber', x: center, z: z - 6, width: 2.6, hit: false });
      if (idBase % 7 === 0) {
        this.objects.push({ id: this.nextObjId++, kind: 'salt', x: -center * 0.7, z: z - 3, width: 1.8, hit: false });
      }
    } else {
      // Canyon ramp sprint
      const rx = this.randRange(-4, 4);
      this.objects.push({ id: this.nextObjId++, kind: 'ramp', x: rx, z, width: 2.6, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'granite', x: rx, z: z - 6.5, width: 2.8, hit: false });
      this.objects.push({ id: this.nextObjId++, kind: 'ring', x: rx, z: z - 6.5, width: 2.3, hit: false });
    }
  }

  /**
   * a: 0=steer X (0..200 -> -7.5..+7.5), 1=jump, 2=chargeStart, 3=chargeStop
   */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      const clamped = Math.max(0, Math.min(200, x));
      this.targetX = ((clamped / 200) * 2 - 1) * (TRACK_HALF - 0.8);
    } else if (a === 1) {
      if (this.grounded) {
        this.grounded = false;
        this.bullVy = 12.2;
        this.emit('good', Math.round(this.bullX * 30), 200, 10, 'LEAP!');
      }
    } else if (a === 2) {
      if (this.chargeEnergy > 90) {
        this.charging = true;
      }
    } else if (a === 3) {
      this.charging = false;
    }
  }

  private damageBull(label: string): void {
    if (this.invulnMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1500;
    this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.bullX * 30), 300, 0, label);
    if (this.hearts <= 0) {
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    this.wave = 1 + Math.floor(this.elapsedMs / 15000);

    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.saltLickMs > 0) {
      this.saltLickMs = Math.max(0, this.saltLickMs - ms);
      this.chargeEnergy = 1000;
    } else if (this.charging) {
      this.chargeEnergy = Math.max(0, this.chargeEnergy - ms * 0.42);
      if (this.chargeEnergy <= 0) this.charging = false;
    } else {
      this.chargeEnergy = Math.min(1000, this.chargeEnergy + ms * 0.30);
    }

    const baseSpeed = 23 + diff * 15;
    const targetSpeed = baseSpeed + (this.charging || this.saltLickMs > 0 ? 7.5 : 0);
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 4);

    // Responsive smooth lateral physics (heavier turn radius while charging)
    const steerGain = this.charging ? 11 : 17;
    const diffX = this.targetX - this.bullX;
    this.bullVx += (diffX * steerGain - this.bullVx * 8.5) * dt;
    this.bullX = Math.max(-(TRACK_HALF - 0.7), Math.min(TRACK_HALF - 0.7, this.bullX + this.bullVx * dt));

    // Vertical leap physics
    if (!this.grounded) {
      this.bullY += this.bullVy * dt;
      this.bullVy -= 32 * dt;
      if (this.bullY <= 0) {
        this.bullY = 0;
        this.bullVy = 0;
        this.grounded = true;
      }
    }

    const dz = this.speed * dt;
    this.distance += dz;
    this.spawnDist += dz;
    this.score += Math.round(dz * (this.charging ? 1.4 : 1));

    while (this.spawnDist >= 14.5 - diff * 3) {
      this.spawnDist -= 14.5 - diff * 3;
      this.spawnFormation(-94);
    }

    for (const obj of this.objects) {
      obj.z += dz;
      if (obj.hit) continue;
      if (obj.z >= -1.15 && obj.z <= 1.25) {
        const hitW = obj.width * 0.5 + 0.72;
        if (Math.abs(obj.x - this.bullX) <= hitW) {
          if (obj.kind === 'ramp') {
            obj.hit = true;
            this.grounded = false;
            this.bullVy = 15.4;
            this.score += 35 * this.streak;
            this.emit('good', Math.round(obj.x * 30), 220, 35 * this.streak, 'AIR RAMP!');
          } else if (obj.kind === 'ring') {
            obj.hit = true;
            this.rings += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 70 * this.streak;
            this.score += pts;
            this.emit('score', Math.round(obj.x * 30), 200, pts, `RING +${pts}`);
          } else if (obj.kind === 'salt') {
            obj.hit = true;
            this.saltLickMs = 4500;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            this.score += 110;
            this.emit('power', Math.round(obj.x * 30), 220, 110, 'HORN FURY!');
          } else if (obj.kind === 'timber') {
            if (this.bullY > 2.2) continue; // jumped clean over!
            obj.hit = true;
            if (this.charging || this.saltLickMs > 0) {
              this.smashed += 1;
              this.streak = Math.min(6, this.streak + 1);
              this.bestStreak = Math.max(this.bestStreak, this.streak);
              const pts = 65 * this.streak;
              this.score += pts;
              this.emit('clear', Math.round(obj.x * 30), 240, pts, `SMASH +${pts}`);
            } else {
              this.damageBull('TIMBER HIT!');
            }
          } else if (obj.kind === 'granite') {
            if (this.bullY > 2.3) continue; // ramp leap clears granite!
            obj.hit = true;
            if (this.saltLickMs > 0) {
              this.smashed += 1;
              const pts = 110 * this.streak;
              this.score += pts;
              this.emit('clear', Math.round(obj.x * 30), 240, pts, `CRUSH +${pts}`);
            } else {
              this.damageBull('GRANITE CRASH!');
            }
          }
        }
      }
    }

    this.objects = this.objects.filter((o) => o.z < 10);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects
      .filter((o) => !o.hit && o.z > -18 && o.z < 0)
      .sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.charging ? [3] : null;
    const near = ahead[0]!;
    let desiredX = this.bullX;
    let wantCharge = false;
    let wantJump = false;

    if (near.kind === 'salt' || near.kind === 'ring' || near.kind === 'ramp') {
      desiredX = near.x;
    } else if (near.kind === 'timber' && this.chargeEnergy > 180) {
      desiredX = near.x;
      wantCharge = Math.abs(near.x - this.bullX) < 1.5;
    } else if (near.kind === 'granite') {
      desiredX = near.x > 0 ? Math.max(-5.5, near.x - 4.0) : Math.min(5.5, near.x + 4.0);
      if (Math.abs(near.x - this.bullX) < 1.4 && near.z > -4.5 && this.grounded) {
        wantJump = true;
      }
    }

    if (rng() < 0.06) desiredX += (rng() - 0.5) * 4;
    if (wantJump) return [1];
    if (wantCharge && !this.charging) return [2];
    if (!wantCharge && this.charging) return [3];

    const quantized = Math.max(0, Math.min(200, Math.round(((desiredX / (TRACK_HALF - 0.8)) + 1) * 100)));
    if (Math.abs(desiredX - this.targetX) > 0.6) {
      return [0, quantized, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.round(this.distance),
      smashed: this.smashed,
      rings: this.rings,
      heartsLeft: this.hearts,
      bestStreak: this.bestStreak,
    };
  }
}

export const CRIMSON_BULL_CHARGE = defineTickGame<TickConfigBase, CrimsonBullChargeSim>({
  meta: {
    id: 'crimson-bull-charge',
    name: 'Crimson Bull Charge',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D sandstone canyon chase: steer continuously, launch off ramps, smash barricades with Horn Charge, and survive boulder hazards.',
    instructions: 'Steer continuously across the canyon floor. Hit wooden ramps, hold Charge to smash timber barricades, and dodge granite boulders—don’t lose all 3 hearts!',
    controls: 'Move mouse/drag or A/D (Left/Right) to steer; W/Up to Jump; Space/Shift to Horn Charge.',
    displayOrder: 107,
    width: BULL_W,
    height: BULL_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [59039, 64743, 71365, 79650],
    params: {},
  },
  create: (seed, cfg) => new CrimsonBullChargeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
