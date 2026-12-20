import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SUN_W = 960;
export const SUN_H = 560;
const CAUSEWAY_HALF = 7.4;

export interface SunstoneObj {
  id: number;
  kind: 'seal' | 'magma' | 'blade' | 'disc' | 'eclipse';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class SunstoneVaultSim extends TickSimBase {
  private readonly rng: () => number;
  objects: SunstoneObj[] = [];
  nextId = 1;

  runnerX = 0;
  targetX = 0;
  runnerVx = 0;
  runnerY = 0;
  runnerVy = 0;
  grounded = true;

  dashing = false;
  dashEnergy = 1000;
  flareMs = 0;
  invulnMs = 0;
  seals = 3;

  speed = 22;
  spawnDist = 0;
  sealsSmashed = 0;
  discs = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sunstone-vault:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number { return a + this.rng() * (b - a); }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const gx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'seal', x: gx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'disc', x: gx > 0 ? gx - 4.4 : gx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const lx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'blade', x: lx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'eclipse', x: -lx * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const ax = this.randRange(-3.6, 3.6);
      this.objects.push({ id: this.nextId++, kind: 'magma', x: ax, z, width: 3.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'disc', x: ax, z, width: 2.1, hit: false });
    } else {
      const j = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'disc', x: j, z, width: 2.2, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'seal', x: j > 0 ? -3.4 : 3.4, z: z - 2, width: 3.0, hit: false });
    }
  }

  /** a: 0=steer(x:0..200), 1=leap, 2=startDash, 3=stopDash */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((x - 100) / 100) * (CAUSEWAY_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.runnerVy = 13.5; this.grounded = false;
      this.emit('hit', Math.round(this.runnerX * 30), 280, 0, 'SOLAR LEAP!');
    } else if (a === 2 && this.dashEnergy > 110) {
      this.dashing = true;
    } else if (a === 3) {
      this.dashing = false;
    }
  }

  private damageRunner(label: string): void {
    if (this.invulnMs > 0 || this.flareMs > 0) return;
    this.seals -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.runnerX * 30), 260, 0, label);
    if (this.seals <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.flareMs > 0) {
      this.flareMs = Math.max(0, this.flareMs - ms);
      this.dashEnergy = 1000;
    } else if (this.dashing) {
      this.dashEnergy = Math.max(0, this.dashEnergy - ms * 0.42);
      if (this.dashEnergy <= 0) this.dashing = false;
    } else {
      this.dashEnergy = Math.min(1000, this.dashEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 16 + (this.dashing || this.flareMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.runnerVx += ((this.targetX - this.runnerX) * 21 - this.runnerVx * 9.0) * dt;
    this.runnerX = Math.max(-(CAUSEWAY_HALF - 0.7), Math.min(CAUSEWAY_HALF - 0.7, this.runnerX + this.runnerVx * dt));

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
        if (o.kind === 'disc') {
          o.hit = true; this.discs += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak; this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `SUNSTONE +${pts}`);
        } else if (o.kind === 'eclipse') {
          o.hit = true; this.flareMs = 4500; this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'SOLAR FLARE!');
        } else if (o.kind === 'seal') {
          if (this.runnerY > 2.3) continue;
          o.hit = true;
          if (this.dashing || this.flareMs > 0) {
            this.sealsSmashed += 1;
            this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak; this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `JAGUAR SMASH +${pts}`);
          } else this.damageRunner('BASALT SEAL!');
        } else {
          if (this.runnerY > 1.05) continue;
          o.hit = true;
          this.damageRunner(o.kind === 'blade' ? 'SAW BLADE!' : 'MAGMA TRENCH!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.dashing ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'magma' || o.kind === 'blade') && o.z > -7.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'seal' && o.z > -8.5 && Math.abs(o.x - this.runnerX) < o.width * 0.5 + 0.65 && !this.dashing && this.dashEnergy > 140) return [2];
    }
    let bestX = this.runnerX, bestScore = -1e9, wantDash = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let s = 0;
      for (const o of ahead) {
        if (Math.abs(o.x - cx) < o.width * 0.5 + 1.05) {
          if (o.kind === 'disc' || o.kind === 'eclipse') s += o.z > -12 ? 95 : 55;
          else if (o.kind === 'seal') { if (this.dashEnergy > 220) { s += 70; if (o.z > -10) wantDash = true; } else s -= 260; }
          else s -= 290;
        }
      }
      if (s > bestScore) { bestScore = s; bestX = cx; }
    }
    if (this.dashing && !wantDash) return [3];
    if (Math.abs(bestX - this.runnerX) > 0.25 || rng() < 0.15) return [0, Math.round((bestX / (CAUSEWAY_HALF - 0.8)) * 100 + 100)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { sealsSmashed: this.sealsSmashed, discs: this.discs, sealsLeft: this.seals, bestStreak: this.bestStreak };
  }
}

export const SUNSTONE_VAULT = defineTickGame<TickConfigBase, SunstoneVaultSim>({
  meta: {
    id: 'sunstone-vault',
    name: 'Sunstone Vault',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Aztec Solar Causeway: smash Basalt Seals with Jaguar Dash, leap Saw Blades & harvest Golden Sunstones.',
    instructions: 'Steer down the sunlit causeway! Hold Space/touch for Jaguar Dash; W/Up leaps Saw Blades & Magma Trenches.',
    controls: 'Pointer or A/D to steer; W/Up to Leap; Space/Hold for Jaguar Dash.',
    displayOrder: 120,
    width: SUN_W,
    height: SUN_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [75148, 79244, 81792, 85924],
    params: {},
  },
  create: (seed, cfg) => new SunstoneVaultSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
