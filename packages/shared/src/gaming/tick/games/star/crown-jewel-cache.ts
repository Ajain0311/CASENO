import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CROWN_W = 960;
export const CROWN_H = 560;
const VAULT_HALF = 7.4;

export interface CrownObj {
  id: number;
  kind: 'gate' | 'acid' | 'laser' | 'jewel' | 'ruby';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class CrownJewelCacheSim extends TickSimBase {
  private readonly rng: () => number;
  objects: CrownObj[] = [];
  nextId = 1;

  runnerX = 0;
  targetX = 0;
  runnerVx = 0;
  runnerY = 0;
  runnerVy = 0;
  grounded = true;

  dashing = false;
  dashEnergy = 1000;
  feverMs = 0;
  invulnMs = 0;
  seals = 3;

  speed = 22;
  spawnDist = 0;
  gatesSmashed = 0;
  jewels = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:crown-jewel-cache:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const gx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'gate', x: gx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'jewel', x: gx > 0 ? gx - 4.4 : gx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const lx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'laser', x: lx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'ruby', x: -lx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const ax = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'acid', x: ax, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'jewel', x: ax, z, width: 2.1, hit: false });
    } else {
      const j = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'jewel', x: j, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'gate', x: j > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=leap, 2=startDash, 3=stopDash */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (VAULT_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.runnerVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.runnerX * 30), 280, 0, 'VAULT LEAP!');
    } else if (a === 2 && this.dashEnergy > 110) {
      this.dashing = true;
    } else if (a === 3) {
      this.dashing = false;
    }
  }

  private damageRunner(label: string): void {
    if (this.invulnMs > 0 || this.feverMs > 0) return;
    this.seals -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.runnerX * 30), 260, 0, label);
    if (this.seals <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.feverMs > 0) {
      this.feverMs = Math.max(0, this.feverMs - ms);
      this.dashEnergy = 1000;
    } else if (this.dashing) {
      this.dashEnergy = Math.max(0, this.dashEnergy - ms * 0.42);
      if (this.dashEnergy <= 0) this.dashing = false;
    } else {
      this.dashEnergy = Math.min(1000, this.dashEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.dashing || this.feverMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.runnerVx += ((this.targetX - this.runnerX) * 21 - this.runnerVx * 9.0) * dt;
    this.runnerX = Math.max(-(VAULT_HALF - 0.7), Math.min(VAULT_HALF - 0.7, this.runnerX + this.runnerVx * dt));

    if (!this.grounded) {
      this.runnerY += this.runnerVy * dt; this.runnerVy -= 32 * dt;
      if (this.runnerY <= 0) { this.runnerY = 0; this.runnerVy = 0; this.grounded = true; }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz; this.score += Math.round(dz);
    while (this.spawnDist >= 15 - diff * 3) { this.spawnDist -= 15 - diff * 3; this.spawnRow(-96); }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.runnerX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'jewel') {
          o.hit = true; this.jewels += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `JEWEL +${pts}`);
        } else if (o.kind === 'ruby') {
          o.hit = true; this.feverMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'SOVEREIGN FEVER!');
        } else if (o.kind === 'gate') {
          if (this.runnerY > 2.3) continue;
          o.hit = true;
          if (this.dashing || this.feverMs > 0) {
            this.gatesSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `CROWN SMASH +${pts}`);
          } else this.damageRunner('VAULT GATE!');
        } else {
          if (this.runnerY > 1.05) continue;
          o.hit = true;
          this.damageRunner(o.kind === 'laser' ? 'LASER GRID!' : 'ACID VAT!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.dashing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'acid' || o.kind === 'laser') && o.z > -7.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'gate' && o.z > -8.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && !this.dashing && this.dashEnergy > 140) return [2];
    }
    let bestX = this.runnerX, bestScore = -1e9, wantDash = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.runnerX) * 1.6, laneDash = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'jewel' || o.kind === 'ruby') sc += 65 * w;
          else if (o.kind === 'gate' && this.dashEnergy > 280) { sc += 65 * w; if (o.z > -12) laneDash = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantDash = laneDash; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (VAULT_HALF - 0.8)) + 1) * 100)));
    if (wantDash && !this.dashing && this.dashEnergy > 180) return [2];
    if (!wantDash && this.dashing && ahead.every((o) => o.kind !== 'gate' || Math.abs(bestX - o.x) > o.width * 0.5 + 1.0)) return [3];
    if (Math.abs(bestX - this.runnerX) > 0.3) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { gatesSmashed: this.gatesSmashed, jewels: this.jewels, sealsLeft: this.seals, bestStreak: this.bestStreak };
  }
}

export const CROWN_JEWEL_CACHE = defineTickGame<TickConfigBase, CrownJewelCacheSim>({
  meta: {
    id: 'crown-jewel-cache',
    name: 'Crown Jewel Cache',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Sovereign Vault Runner: shatter Crown Gates with Scepter Dash, vault Laser Grids & harvest Royal Jewels.',
    instructions: 'Steer smoothly down the royal bridge! Hold Space/touch for Scepter Dash; W/Up vaults Lasers & Acid Vats.',
    controls: 'Pointer or A/D to steer; W/Up to Leap; Space/Hold for Scepter Dash.',
    displayOrder: 193,
    width: CROWN_W,
    height: CROWN_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [81047, 87055, 89665, 93922],
    params: {},
  },
  create: (seed, cfg) => new CrownJewelCacheSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
