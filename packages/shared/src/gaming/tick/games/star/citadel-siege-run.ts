import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CITADEL_W = 960;
export const CITADEL_H = 560;
const BRIDGE_HALF = 7.2;

export type SiegeObjKind = 'gate' | 'crater' | 'trench' | 'crown' | 'aegis';

export interface SiegeObj {
  id: number;
  kind: SiegeObjKind;
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class CitadelSiegeRunSim extends TickSimBase {
  private readonly rng: () => number;
  objects: SiegeObj[] = [];
  nextId = 1;

  ramX = 0;
  targetX = 0;
  ramVx = 0;
  ramY = 0;
  ramVy = 0;
  grounded = true;

  ramming = false;
  ramEnergy = 1000;
  aegisMs = 0;
  invulnMs = 0;
  hearts = 3;
  maxHearts = 3;

  speed = 22;
  spawnDist = 0;
  gatesSmashed = 0;
  crowns = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:citadel-siege-run:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 5);
    if (pat === 0) {
      // Wooden Portcullis Gate + Crown Wing
      const gx = this.randRange(-3.8, 3.8);
      this.objects.push({ id: this.nextId++, kind: 'gate', x: gx, z, width: 3.4, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crown', x: gx > 0 ? gx - 4.2 : gx + 4.2, z: z - 2, width: 1.8, hit: false });
    } else if (pat === 1) {
      // Trebuchet Crater Bombardment Zones!
      const cx1 = this.randRange(-4.5, 0);
      const cx2 = cx1 + 4.8;
      this.objects.push({ id: this.nextId++, kind: 'crater', x: cx1, z, width: 2.6, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crater', x: Math.min(5.2, cx2), z: z - 3, width: 2.6, hit: false });
    } else if (pat === 2) {
      // Bridge Spike Trench across lane (Jump or steer edge!)
      const tx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'trench', x: tx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'crown', x: tx, z: z - 1, width: 2.0, hit: false });
    } else if (pat === 3) {
      // Twin Gates + Royal Aegis
      this.objects.push({ id: this.nextId++, kind: 'gate', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'gate', x: 3.4, z, width: 3.0, hit: false });
      if (this.nextId % 4 === 0) {
        this.objects.push({ id: this.nextId++, kind: 'aegis', x: 0, z: z - 4, width: 2.0, hit: false });
      }
    } else {
      const cx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'crater', x: cx, z, width: 2.9, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'gate', x: cx > 0 ? -3.4 : 3.4, z: z - 3, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=jump, 2=ramStart, 3=ramStop */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      const c = Math.max(0, Math.min(200, x));
      this.targetX = ((c / 200) * 2 - 1) * (BRIDGE_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.grounded = false;
      this.ramVy = 13.8;
      this.emit('good', Math.round(this.ramX * 30), 220, 12, 'VAULT!');
    } else if (a === 2 && this.ramEnergy > 90) {
      this.ramming = true;
    } else if (a === 3) {
      this.ramming = false;
    }
  }

  private damageRam(label: string): void {
    if (this.invulnMs > 0 || this.aegisMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1450;
    this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.ramX * 30), 280, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.aegisMs > 0) {
      this.aegisMs = Math.max(0, this.aegisMs - ms);
      this.ramEnergy = 1000;
    } else if (this.ramming) {
      this.ramEnergy = Math.max(0, this.ramEnergy - ms * 0.42);
      if (this.ramEnergy <= 0) this.ramming = false;
    } else {
      this.ramEnergy = Math.min(1000, this.ramEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 15 + (this.ramming || this.aegisMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);

    const dx = this.targetX - this.ramX;
    this.ramVx += (dx * (this.ramming ? 14 : 21) - this.ramVx * 9.0) * dt;
    this.ramX = Math.max(-(BRIDGE_HALF - 0.7), Math.min(BRIDGE_HALF - 0.7, this.ramX + this.ramVx * dt));

    if (!this.grounded) {
      this.ramY += this.ramVy * dt;
      this.ramVy -= 32 * dt;
      if (this.ramY <= 0) {
        this.ramY = 0;
        this.ramVy = 0;
        this.grounded = true;
      }
    }

    const dz = this.speed * dt;
    this.spawnDist += dz;
    this.score += Math.round(dz * (this.ramming ? 1.4 : 1));
    while (this.spawnDist >= 15 - diff * 3) {
      this.spawnDist -= 15 - diff * 3;
      this.spawnRow(-96);
    }

    for (const o of this.objects) {
      o.z += dz;
      if (o.hit) continue;
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.ramX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'crown') {
          o.hit = true;
          this.crowns += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 70 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `CROWN +${pts}`);
        } else if (o.kind === 'aegis') {
          o.hit = true;
          this.aegisMs = 4500;
          this.score += 110;
          this.emit('power', Math.round(o.x * 30), 220, 110, 'ROYAL AEGIS!');
        } else if (o.kind === 'gate') {
          if (this.ramY > 2.4) continue;
          o.hit = true;
          if (this.ramming || this.aegisMs > 0) {
            this.gatesSmashed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 90 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `BREACH +${pts}`);
          } else {
            this.damageRam('GATE CRASH!');
          }
        } else if (o.kind === 'trench' || o.kind === 'crater') {
          if (this.ramY > 1.05) continue;
          o.hit = true;
          this.damageRam(o.kind === 'crater' ? 'FIREBALL HIT!' : 'PIT TRAP!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.ramming ? [3] : null;

    // Immediate jump check if an un-avoidable trench/crater is right in front of ramX
    for (const o of ahead) {
      if ((o.kind === 'trench' || o.kind === 'crater') && o.z > -7.5 && Math.abs(o.x - this.ramX) < o.width * 0.5 + 0.65 && this.grounded) {
        return [1];
      }
      if (o.kind === 'gate' && o.z > -8.5 && Math.abs(o.x - this.ramX) < o.width * 0.5 + 0.65 && !this.ramming && this.ramEnergy > 140) {
        return [2];
      }
    }

    let bestX = this.ramX;
    let bestScore = -1e9;
    let wantRam = false;

    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.ramX) * 1.6;
      let laneRam = false;
      for (const o of ahead) {
        const half = o.width * 0.5 + 0.9;
        if (Math.abs(cx - o.x) <= half) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'crown' || o.kind === 'aegis') {
            sc += (o.kind === 'aegis' ? 85 : 50) * w;
          } else if (o.kind === 'gate') {
            if (this.ramEnergy > 280) {
              sc += 65 * w;
              if (o.z > -12) laneRam = true;
            } else {
              sc -= 220 * w;
            }
          } else {
            sc -= 260 * w;
          }
        }
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestX = cx;
        wantRam = laneRam;
      }
    }

    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (BRIDGE_HALF - 0.8)) + 1) * 100)));
    if (wantRam && !this.ramming && this.ramEnergy > 180) return [2];
    if (!wantRam && this.ramming) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { gatesSmashed: this.gatesSmashed, crowns: this.crowns, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const CITADEL_SIEGE_RUN = defineTickGame<TickConfigBase, CitadelSiegeRunSim>({
  meta: {
    id: 'citadel-siege-run',
    name: 'Citadel Siege Run',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D fortress drawbridge charge: steer continuously, vault spiked trenches, dodge catapult fireballs, and smash castle gates with Siege Ram.',
    instructions: 'Steer continuously down the 3D stone drawbridge! Hold Siege Charge to smash Castle Gates, vault trenches, and dodge burning catapult targets!',
    controls: 'Move mouse/drag or A/D to steer; W/Up to Jump; Space/Shift to Siege Charge.',
    displayOrder: 138,
    width: CITADEL_W,
    height: CITADEL_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [48427, 52210, 53053, 60153],
    params: {},
  },
  create: (seed, cfg) => new CitadelSiegeRunSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
