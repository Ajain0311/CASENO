import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const DVC3D_W = 960;
export const DVC3D_H = 560;
const VAULT_HALF = 7.2;

export interface VaultObj {
  id: number;
  kind: 'quartz' | 'laser' | 'acid' | 'diamond' | 'core';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class DiamondVaultClustersSim extends TickSimBase {
  private readonly rng: () => number;
  objects: VaultObj[] = [];
  nextId = 1;

  carX = 0;
  targetX = 0;
  carVx = 0;
  carY = 0;
  carVy = 0;
  grounded = true;

  drilling = false;
  drillEnergy = 1000;
  overdriveMs = 0;
  invulnMs = 0;
  plates = 3;

  speed = 22;
  spawnDist = 0;
  quartzSmashed = 0;
  diamonds = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:diamond-vault:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const qx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'quartz', x: qx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'diamond', x: qx > 0 ? qx - 4.4 : qx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const ax = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'acid', x: ax, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'core', x: -ax * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const lx = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'laser', x: lx, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'diamond', x: lx, z, width: 2.1, hit: false });
    } else {
      const g = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'diamond', x: g, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'quartz', x: g > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=hop, 2=startDrill, 3=stopDrill */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (VAULT_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.carVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.carX * 30), 280, 0, 'RAIL HOP!');
    } else if (a === 2 && this.drillEnergy > 110) {
      this.drilling = true;
    } else if (a === 3) {
      this.drilling = false;
    }
  }

  private damageCar(label: string): void {
    if (this.invulnMs > 0 || this.overdriveMs > 0) return;
    this.plates -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.carX * 30), 260, 0, label);
    if (this.plates <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.overdriveMs > 0) {
      this.overdriveMs = Math.max(0, this.overdriveMs - ms);
      this.drillEnergy = 1000;
    } else if (this.drilling) {
      this.drillEnergy = Math.max(0, this.drillEnergy - ms * 0.42);
      if (this.drillEnergy <= 0) this.drilling = false;
    } else {
      this.drillEnergy = Math.min(1000, this.drillEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.drilling || this.overdriveMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.carVx += ((this.targetX - this.carX) * 21 - this.carVx * 9.0) * dt;
    this.carX = Math.max(-(VAULT_HALF - 0.7), Math.min(VAULT_HALF - 0.7, this.carX + this.carVx * dt));

    if (!this.grounded) {
      this.carY += this.carVy * dt; this.carVy -= 32 * dt;
      if (this.carY <= 0) { this.carY = 0; this.carVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.carX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'diamond') {
          o.hit = true; this.diamonds += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `DIAMOND +${pts}`);
        } else if (o.kind === 'core') {
          o.hit = true; this.overdriveMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'SONIC OVERDRIVE!');
        } else if (o.kind === 'quartz') {
          if (this.carY > 2.3) continue;
          o.hit = true;
          if (this.drilling || this.overdriveMs > 0) {
            this.quartzSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `DRILL SMASH +${pts}`);
          } else this.damageCar('QUARTZ WALL!');
        } else {
          if (this.carY > 1.05) continue;
          o.hit = true;
          this.damageCar(o.kind === 'acid' ? 'ACID POOL!' : 'LASER BEAM!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.drilling ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'laser' || o.kind === 'acid') && o.z > -7.5 && Math.abs(o.x - this.carX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'quartz' && o.z > -8.5 && Math.abs(o.x - this.carX) < o.width * 0.5 + 0.65 && !this.drilling && this.drillEnergy > 140) return [2];
    }
    let bestX = this.carX, bestScore = -1e9, wantDrill = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.carX) * 1.6, laneDrill = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'diamond' || o.kind === 'core') sc += 65 * w;
          else if (o.kind === 'quartz' && this.drillEnergy > 280) { sc += 65 * w; if (o.z > -12) laneDrill = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantDrill = laneDrill; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (VAULT_HALF - 0.8)) + 1) * 100)));
    if (wantDrill && !this.drilling && this.drillEnergy > 180) return [2];
    if (!wantDrill && this.drilling && ahead.every((o) => o.kind !== 'quartz' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.carX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { quartzSmashed: this.quartzSmashed, diamonds: this.diamonds, platesLeft: this.plates, bestStreak: this.bestStreak };
  }
}

export const DIAMOND_VAULT_CLUSTERS = defineTickGame<TickConfigBase, DiamondVaultClustersSim>({
  meta: {
    id: 'diamond-vault-clusters',
    name: 'Diamond Vault Clusters',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Sapphire Vault Railcar: engage Sonic Drill to shatter Quartz Walls, hop Laser Grids & harvest Star Diamonds.',
    instructions: 'Steer the Crystal Railcar down sapphire tracks! Hold Space/touch for Sonic Drill; W/Up leaps Lasers & Acid Pools.',
    controls: 'Pointer or A/D to steer; W/Up to Rail Hop; Space/Hold for Sonic Drill.',
    displayOrder: 181,
    width: DVC3D_W,
    height: DVC3D_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [85870, 87536, 91806, 96038],
    params: {},
  },
  create: (seed, cfg) => new DiamondVaultClustersSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
