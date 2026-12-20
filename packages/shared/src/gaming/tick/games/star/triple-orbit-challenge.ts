import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const ASTRO_W = 960;
export const ASTRO_H = 560;
const RAIL_HALF = 7.2;

export interface AstroObj {
  id: number;
  kind: 'seal' | 'pendulum' | 'laser' | 'jewel' | 'aegis';
  x: number;
  z: number;
  width: number;
  hit: boolean;
}

export class TripleOrbitChallengeSim extends TickSimBase {
  private readonly rng: () => number;
  objects: AstroObj[] = [];
  nextId = 1;

  craftX = 0;
  targetX = 0;
  craftVx = 0;
  craftY = 0;
  craftVy = 0;
  grounded = true;

  phasing = false;
  phaseEnergy = 1000;
  timelockMs = 0;
  invulnMs = 0;
  seals = 3;

  speed = 22;
  spawnDist = 0;
  sealsSmashed = 0;
  jewels = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:triple-orbit:3d`);
    for (let z = -34; z >= -96; z -= 16) this.spawnRow(z);
  }

  private randRange(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  private spawnRow(z: number): void {
    const pat = Math.floor(this.rng() * 4);
    if (pat === 0) {
      const sx = this.randRange(-4.0, 4.0);
      this.objects.push({ id: this.nextId++, kind: 'seal', x: sx, z, width: 3.3, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'jewel', x: sx > 0 ? sx - 4.4 : sx + 4.4, z: z - 2, width: 2.0, hit: false });
    } else if (pat === 1) {
      const px = this.randRange(-4.2, 4.2);
      this.objects.push({ id: this.nextId++, kind: 'pendulum', x: px, z, width: 2.7, hit: false });
      if (this.nextId % 4 === 0) this.objects.push({ id: this.nextId++, kind: 'aegis', x: -px * 0.7, z: z - 3, width: 2.0, hit: false });
    } else if (pat === 2) {
      const lx = this.randRange(-3.5, 3.5);
      this.objects.push({ id: this.nextId++, kind: 'laser', x: lx, z, width: 4.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'jewel', x: lx, z: z - 1, width: 2.2, hit: false });
    } else {
      this.objects.push({ id: this.nextId++, kind: 'seal', x: -3.4, z, width: 3.0, hit: false });
      this.objects.push({ id: this.nextId++, kind: 'seal', x: 3.4, z, width: 3.0, hit: false });
    }
  }

  /** a: 0=steerX(0..200), 1=skyVault, 2=phaseArmorOn, 3=phaseArmorOff */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.targetX = ((Math.max(0, Math.min(200, x)) / 200) * 2 - 1) * (RAIL_HALF - 0.8);
    else if (a === 1 && this.grounded) {
      this.grounded = false;
      this.craftVy = 13.6;
      this.emit('good', Math.round(this.craftX * 30), 220, 12, 'SKY VAULT!');
    } else if (a === 2 && this.phaseEnergy > 90) this.phasing = true;
    else if (a === 3) this.phasing = false;
  }

  private damageCraft(label: string): void {
    if (this.invulnMs > 0 || this.timelockMs > 0) return;
    this.seals -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.speed = Math.max(18, this.speed - 5);
    this.emit('bad', Math.round(this.craftX * 30), 260, 0, label);
    if (this.seals <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.timelockMs > 0) {
      this.timelockMs = Math.max(0, this.timelockMs - ms);
      this.phaseEnergy = 1000;
    } else if (this.phasing) {
      this.phaseEnergy = Math.max(0, this.phaseEnergy - ms * 0.42);
      if (this.phaseEnergy <= 0) this.phasing = false;
    } else {
      this.phaseEnergy = Math.min(1000, this.phaseEnergy + ms * 0.30);
    }

    const wantSpd = 22 + diff * 15 + (this.phasing || this.timelockMs > 0 ? 7 : 0);
    this.speed += (wantSpd - this.speed) * Math.min(1, dt * 4.5);
    this.craftVx += ((this.targetX - this.craftX) * 21 - this.craftVx * 9.0) * dt;
    this.craftX = Math.max(-(RAIL_HALF - 0.7), Math.min(RAIL_HALF - 0.7, this.craftX + this.craftVx * dt));

    if (!this.grounded) {
      this.craftY += this.craftVy * dt;
      this.craftVy -= 32 * dt;
      if (this.craftY <= 0) { this.craftY = 0; this.craftVy = 0; this.grounded = true; }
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
      if (o.z >= -1.2 && o.z <= 1.2 && Math.abs(o.x - this.craftX) <= o.width * 0.5 + 0.7) {
        if (o.kind === 'jewel') {
          o.hit = true;
          this.jewels += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 75 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(o.x * 30), 220, pts, `CHRONO +${pts}`);
        } else if (o.kind === 'aegis') {
          o.hit = true;
          this.timelockMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(o.x * 30), 220, 120, 'TIME-LOCK AEGIS!');
        } else if (o.kind === 'seal') {
          if (this.craftY > 2.3) continue;
          o.hit = true;
          if (this.phasing || this.timelockMs > 0) {
            this.sealsSmashed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(o.x * 30), 240, pts, `SHATTER +${pts}`);
          } else {
            this.damageCraft('AMBER SEAL HIT!');
          }
        } else {
          if (this.craftY > 1.05) continue;
          o.hit = true;
          this.damageCraft(o.kind === 'pendulum' ? 'PENDULUM BLADE!' : 'LASER BEAM!');
        }
      }
    }
    this.objects = this.objects.filter((o) => o.z < 12);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const ahead = this.objects.filter((o) => !o.hit && o.z < -0.2 && o.z > -24).sort((a, b) => b.z - a.z);
    if (ahead.length === 0) return this.phasing ? [3] : null;

    for (const o of ahead) {
      if ((o.kind === 'laser' || o.kind === 'pendulum') && o.z > -7.5 && Math.abs(o.x - this.craftX) < o.width * 0.5 + 0.65 && this.grounded) {
        return [1];
      }
      if (o.kind === 'seal' && o.z > -8.5 && Math.abs(o.x - this.craftX) < o.width * 0.5 + 0.65 && !this.phasing && this.phaseEnergy > 140) {
        return [2];
      }
    }

    let bestX = this.craftX, bestScore = -1e9, wantPhase = false;
    for (let cx = -5.6; cx <= 5.6; cx += 0.7) {
      let sc = -Math.abs(cx - this.craftX) * 1.6;
      let lanePhase = false;
      for (const o of ahead) {
        if (Math.abs(cx - o.x) <= o.width * 0.5 + 0.9) {
          const w = o.z > -10 ? 2.6 : 1.0;
          if (o.kind === 'jewel' || o.kind === 'aegis') sc += 65 * w;
          else if (o.kind === 'seal' && this.phaseEnergy > 280) { sc += 65 * w; if (o.z > -12) lanePhase = true; }
          else sc -= 250 * w;
        }
      }
      if (sc > bestScore) { bestScore = sc; bestX = cx; wantPhase = lanePhase; }
    }

    if (rng() < 0.04) bestX = Math.max(-5.8, Math.min(5.8, bestX + (rng() - 0.5) * 2.5));
    const qx = Math.max(0, Math.min(200, Math.round(((bestX / (RAIL_HALF - 0.8)) + 1) * 100)));
    if (wantPhase && !this.phasing && this.phaseEnergy > 180) return [2];
    if (!wantPhase && this.phasing) return [3];
    if (Math.abs(bestX - this.targetX) > 0.4) return [0, qx, 0];
    return null;
  }

  summary(): Record<string, unknown> {
    return { sealsSmashed: this.sealsSmashed, jewels: this.jewels, sealsLeft: this.seals, bestStreak: this.bestStreak };
  }
}

export const TRIPLE_ORBIT_CHALLENGE = defineTickGame<TickConfigBase, TripleOrbitChallengeSim>({
  meta: {
    id: 'triple-orbit-challenge',
    name: 'Triple Orbit Challenge',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D Astrolabe Clockwork Corridor: shatter Amber Seals with Phase Armor, leap Pendulum Blades, and ride Time-Lock Aegis.',
    instructions: 'Steer continuously down the 3D Astrolabe bridge! Hold Space/touch for Phase Armor smashing Seals; W/Up leaps Laser & Pendulums.',
    controls: 'Pointer or A/D to steer; W/Up to Sky Vault; Space/Hold for Phase Armor.',
    displayOrder: 115,
    width: ASTRO_W,
    height: ASTRO_H,
    inputBounds: { aMax: 3, xMax: 200, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [79923, 87328, 91953, 93421],
    params: {},
  },
  create: (seed, cfg) => new TripleOrbitChallengeSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
