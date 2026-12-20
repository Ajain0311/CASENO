import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const MARBLE_W = 960;
export const MARBLE_H = 560;
const ROAD_HALF = 7.2;

export interface LegionObj {
  id: number;
  kind: 'barricade' | 'trench' | 'pot' | 'eagle' | 'aegis';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class MarbleLegionRouteSim extends TickSimBase {
  private readonly rng: () => number;
  objects: LegionObj[] = [];
  nextId = 1;

  chariotX = 0;
  targetX = 0;
  chariotVx = 0;
  chariotY = 0;
  chariotVy = 0;
  grounded = true;

  ramming = false;
  ramEnergy = 1000;
  aegisMs = 0;
  invulnMs = 0;
  shields = 3;

  speed = 22;
  spawnDist = 0;
  smashed = 0;
  eagles = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:marble-legion:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const bx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'barricade', x: bx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'eagle', x: bx > 0 ? bx - 4.4 : bx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const px = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'pot', x: px, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'aegis', x: -px * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const tx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'trench', x: tx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'eagle', x: tx, z: z - 1, width: 2.2, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'barricade', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'barricade', x: 3.4, z, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=vaultJump, 2=testudoOn, 3=testudoOff */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (ROAD_HALF - 0.8);
    else if (a === 1 && this.grounded) {
      this.grounded = false; this.chariotVy = 13.6;
      this.emit('good', Math.round(this.chariotX * 30), 220, 12, 'LEAP!');
    } else if (a === 2 && this.ramEnergy > 90) this.ramming = true;
    else if (a === 3) this.ramming = false;
  }

  private damageChariot(label: string): void {
    if (this.invulnMs > 0 || this.aegisMs > 0) return;
    this.shields -= 1; this.invulnMs = 1400; this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.chariotX * 30), 260, 0, label);
    if (this.shields <= 0) this.end();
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
    this.chariotVx += ((this.targetX - this.chariotX) * 21 - this.chariotVx * 9.0) * dt;
    this.chariotX = Math.max(-(ROAD_HALF - 0.7), Math.min(ROAD_HALF - 0.7, this.chariotX + this.chariotVx * dt));

    if (!this.grounded) {
      this.chariotY += this.chariotVy * dt;
      this.chariotVy -= 32 * dt;
      if (this.chariotY <= 0) { this.chariotY = 0; this.chariotVy = 0; this.grounded = true; }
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
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.chariotX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'eagle') {
          o.hit = true;
          this.eagles += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `EAGLE +${pts}`);
        } else if (o.kind === 'aegis') {
          o.hit = true;
          this.aegisMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'TRIUMPH AEGIS!');
        } else if (o.kind === 'barricade') {
          if (this.chariotY > 2.3) continue;
          o.hit = true;
          if (this.ramming || this.aegisMs > 0) {
            this.smashed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `CRUSH +${pts}`);
          } else {
            this.damageChariot('BARRICADE!');
          }
        } else {
          if (this.chariotY > 1.05) continue;
          o.hit = true;
          this.damageChariot(o.kind === 'pot' ? 'FIRE POT!' : 'SPIKE TRENCH!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.ramming ? [3] : null;
    for (const o of ahead) {
      if ((o.kind === 'trench' || o.kind === 'pot') && o.z > -7.5 && Math.abs(o.x - this.chariotX) < o.width * 0.5 + 0.65 && this.grounded) return [1];
      if (o.kind === 'barricade' && o.z > -8.5 && Math.abs(o.x - this.chariotX) < o.width * 0.5 + 0.65 && !this.ramming && this.ramEnergy > 140) return [2];
    }
    let bestX = this.chariotX, bestScore = -1e9, wantRam = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.chariotX) * 1.6, laneRam = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'eagle' || o.kind === 'aegis') sc += 65 * w;
          else if (o.kind === 'barricade' && this.ramEnergy > 280) { sc += 65 * w; if (o.z > -12) laneRam = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantRam = laneRam; }
    }
    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (ROAD_HALF - 0.8)) + 1) * 100)));
    if (wantRam && !this.ramming && this.ramEnergy > 180) return [2];
    if (!wantRam && this.ramming) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { smashed: this.smashed, eagles: this.eagles, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const MARBLE_LEGION_ROUTE = defineTickGame<TickConfigBase, MarbleLegionRouteSim>({
  meta: {
    id: 'marble-legion-route',
    name: 'Marble Legion Route',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Roman Aqueduct Chariot: lower Testudo Iron Ram (Space) to shatter Barricades and vault Ballista Trenches.',
    instructions: 'Steer chariot down the aqueduct! Hold Space/touch for Testudo Ram smashing Barricades; W/Up leaps Fire Pots & Trenches.',
    controls: 'Pointer or A/D to steer; W/Up to Vault; Space/Hold for Testudo Ram.',
    displayOrder: 142,
    width: MARBLE_W,
    height: MARBLE_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [80769, 89167, 93797, 96363],
    params: {},
  },
  create: (seed, cfg) => new MarbleLegionRouteSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
