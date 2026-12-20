import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SHARK_W = 960;
export const SHARK_H = 560;
const TRENCH_HALF = 7.4;

export interface SharkObj {
  id: number;
  kind: 'pod' | 'mine' | 'trench' | 'tuna' | 'orb';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class AncientSharkChaseSim extends TickSimBase {
  private readonly rng: () => number;
  objects: SharkObj[] = [];
  nextId = 1;

  sharkX = 0;
  targetX = 0;
  sharkVx = 0;
  sharkY = 0;
  sharkVy = 0;
  grounded = true;

  crushing = false;
  jawEnergy = 1000;
  frenzyMs = 0;
  invulnMs = 0;
  hearts = 3;

  speed = 24;
  spawnDist = 0;
  podsCrushed = 0;
  tunaEaten = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ancient-shark-chase:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const px = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'pod', x: px, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'tuna', x: px > 0 ? px - 4.4 : px + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const mx = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'mine', x: mx, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) {
        this.objects.push({ id: this.nextId++, kind: 'orb', x: -mx * 0.7, z: z - 3, width: 2.0, hit: false });
      }
    } else if (pat === 2) {
      const tx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'trench', x: tx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'tuna', x: tx, z: z - 1, width: 2.2, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'pod', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'pod', x: 3.4, z, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=breachJump, 2=jawCrushStart, 3=jawCrushStop */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (TRENCH_HALF - 0.8);
    } else if (a === 1 && this.grounded) {
      this.grounded = false;
      this.sharkVy = 13.6;
      this.emit('good', Math.round(this.sharkX * 30), 220, 12, 'BREACH!');
    } else if (a === 2 && this.jawEnergy > 90) {
      this.crushing = true;
    } else if (a === 3) {
      this.crushing = false;
    }
  }

  private damageShark(label: string): void {
    if (this.invulnMs > 0 || this.frenzyMs > 0) return;
    this.hearts -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.speed = Math.max(19, this.speed - 5);
    this.emit('bad', Math.round(this.sharkX * 30), 260, 0, label);
    if (this.hearts <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.frenzyMs > 0) {
      this.frenzyMs = Math.max(0, this.frenzyMs - ms);
      this.jawEnergy = 1000;
    } else if (this.crushing) {
      this.jawEnergy = Math.max(0, this.jawEnergy - ms * 0.42);
      if (this.jawEnergy <= 0) this.crushing = false;
    } else {
      this.jawEnergy = Math.min(1000, this.jawEnergy + ms * 0.30);
    }

    const wantSpd = 24 + diff * 15 + (this.crushing || this.frenzyMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.sharkVx += ((this.targetX - this.sharkX) * (this.crushing ? 14 : 21) - this.sharkVx * 9.0) * dt;
    this.sharkX = Math.max(-(TRENCH_HALF - 0.7), Math.min(TRENCH_HALF - 0.7, this.sharkX + this.sharkVx * dt));

    if (!this.grounded) {
      this.sharkY += this.sharkVy * dt;
      this.sharkVy -= 32 * dt;
      if (this.sharkY <= 0) {
        this.sharkY = 0;
        this.sharkVy = 0;
        this.grounded = true;
      }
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
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.sharkX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'tuna') {
          o.hit = true;
          this.tunaEaten += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 70 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `FRENZY +${pts}`);
        } else if (o.kind === 'orb') {
          o.hit = true;
          this.frenzyMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'APEX BLOOD FRENZY!');
        } else if (o.kind === 'pod') {
          if (this.sharkY > 2.3) continue;
          o.hit = true;
          if (this.crushing || this.frenzyMs > 0) {
            this.podsCrushed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `CRUSH +${pts}`);
          } else {
            this.damageShark('SUB COLLISION!');
          }
        } else {
          if (this.sharkY > 1.05) continue;
          o.hit = true;
          this.damageShark(o.kind === 'mine' ? 'DEPTH MINE!' : 'ABYSS SPIKES!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.crushing ? [3] : null;

    for (const o of ahead) {
      if ((o.kind === 'trench' || o.kind === 'mine') && o.z > -7.5 && Math.abs(o.x - this.sharkX) < o.width * 0.5 + 0.65 && this.grounded) {
        return [1];
      }
      if (o.kind === 'pod' && o.z > -8.5 && Math.abs(o.x - this.sharkX) < o.width * 0.5 + 0.65 && !this.crushing && this.jawEnergy > 140) {
        return [2];
      }
    }

    let bestX = this.sharkX, bestScore = -1e9, wantCrush = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.sharkX) * 1.6;
      let laneCrush = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'tuna' || o.kind === 'orb') sc += 65 * w;
          else if (o.kind === 'pod' && this.jawEnergy > 280) { sc += 65 * w; if (o.z > -12) laneCrush = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantCrush = laneCrush; }
    }

    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (TRENCH_HALF - 0.8)) + 1) * 100)));
    if (wantCrush && !this.crushing && this.jawEnergy > 180) return [2];
    if (!wantCrush && this.crushing) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { podsCrushed: this.podsCrushed, tunaEaten: this.tunaEaten, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const ANCIENT_SHARK_CHASE = defineTickGame<TickConfigBase, AncientSharkChaseSim>({
  meta: {
    id: 'ancient-shark-chase',
    name: 'Ancient Shark Chase',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Abyssal Megalodon Hunt: crush armored Bathyspheres with Jaw-Crush Frenzy and leap Depth Charges across trench chasms.',
    instructions: 'Steer continuously down the 3D Mariana Trench! Hold Space/touch for Jaw-Crush smashing Sub Pods; W/Up leaps Mines.',
    controls: 'Move pointer or A/D to steer; W/Up to Breach Leap; Space/Hold to Jaw-Crush.',
    displayOrder: 136,
    width: SHARK_W,
    height: SHARK_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [82117, 88762, 91272, 96850],
    params: {},
  },
  create: (seed, cfg) => new AncientSharkChaseSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
