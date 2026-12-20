import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WING_W = 960;
export const WING_H = 560;
const X_BOUND = 9.0;
const Y_MIN = 1.6;
const Y_MAX = 12.2;

export type WingEntityKind = 'ring' | 'turret' | 'mist' | 'spire' | 'frost';

export interface WingEntity {
  id: number;
  kind: WingEntityKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  hit: boolean;
}

export interface WingMissile {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export class EmberwingFlightSim extends TickSimBase {
  private readonly rng: () => number;
  entities: WingEntity[] = [];
  missiles: WingMissile[] = [];
  nextId = 1;

  birdX = 0;
  birdY = 6.5;
  targetX = 0;
  targetY = 6.5;
  birdVx = 0;
  birdVy = 0;

  airspeed = 26;
  armor = 3;
  maxArmor = 3;
  wingHeat = 0; // 0..100
  barrelRollMs = 0;
  rollCooldownMs = 0;
  fireCooldownMs = 0;
  frostMs = 0;
  invulnMs = 0;

  ringsCleared = 0;
  turretsDestroyed = 0;
  streak = 1;
  bestStreak = 1;
  distance = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:emberwing-flight:3d`);
    for (let z = -28; z >= -100; z -= 18) {
      this.spawnSlice(z);
    }
  }

  private randRange(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private spawnSlice(z: number): void {
    const id = this.nextId;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const rx = this.randRange(-6.2, 6.2);
    const ry = this.randRange(3.2, 10.4);
    this.entities.push({ id: this.nextId++, kind: 'ring', x: rx, y: ry, z, radius: 2.35, hp: 1, hit: false });

    // Basalt spire off the ring line
    const sx = rx > 0 ? this.randRange(-8.0, -1.8) : this.randRange(1.8, 8.0);
    this.entities.push({ id: this.nextId++, kind: 'spire', x: sx, y: 5.5, z: z - 5, radius: 1.55, hp: 3, hit: false });

    // Destructible Obsidian Turret after wave 2
    if (diff > 0.12 && id % 2 === 0) {
      const tx = this.randRange(-6.5, 6.5);
      const ty = this.randRange(2.4, 9.2);
      this.entities.push({ id: this.nextId++, kind: 'turret', x: tx, y: ty, z: z - 9, radius: 1.75, hp: 1, hit: false });
    }

    if (id % 5 === 0) {
      this.entities.push({
        id: this.nextId++,
        kind: id % 10 === 0 ? 'frost' : 'mist',
        x: this.randRange(-5.5, 5.5),
        y: this.randRange(3.0, 9.0),
        z: z - 4,
        radius: 1.9,
        hp: 1,
        hit: false,
      });
    }
  }

  /**
   * a: 0=aim(x:0..200, y:0..200), 1=fireMissile, 2=barrelRoll
   */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const cx = Math.max(0, Math.min(200, x));
      const cy = Math.max(0, Math.min(200, y));
      this.targetX = ((cx / 200) * 2 - 1) * (X_BOUND - 0.8);
      this.targetY = Y_MAX - (cy / 200) * (Y_MAX - Y_MIN);
    } else if (a === 1) {
      if (this.fireCooldownMs <= 0) {
        this.fireCooldownMs = 240;
        this.missiles.push({
          id: this.nextId++,
          x: this.birdX,
          y: this.birdY,
          z: -1.5,
          vx: this.birdVx * 0.25,
          vy: this.birdVy * 0.25,
          vz: -88,
        });
        this.emit('hit', Math.round(this.birdX * 30), Math.round(this.birdY * 30), 0, 'FIRE');
      }
    } else if (a === 2) {
      if (this.rollCooldownMs <= 0) {
        this.barrelRollMs = 520;
        this.rollCooldownMs = 1350;
        this.invulnMs = Math.max(this.invulnMs, 550);
        this.emit('good', Math.round(this.birdX * 30), Math.round(this.birdY * 30), 25, 'BARREL ROLL!');
        this.score += 25;
      }
    }
  }

  private damageWing(label: string): void {
    if (this.invulnMs > 0 || this.barrelRollMs > 0 || this.frostMs > 0) return;
    this.armor -= 1;
    this.invulnMs = 1400;
    this.streak = 1;
    this.airspeed = Math.max(20, this.airspeed - 5);
    this.emit('bad', Math.round(this.birdX * 30), Math.round(this.birdY * 30), 0, label);
    if (this.armor <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.barrelRollMs > 0) this.barrelRollMs = Math.max(0, this.barrelRollMs - ms);
    if (this.rollCooldownMs > 0) this.rollCooldownMs = Math.max(0, this.rollCooldownMs - ms);
    if (this.fireCooldownMs > 0) this.fireCooldownMs = Math.max(0, this.fireCooldownMs - ms);
    if (this.frostMs > 0) {
      this.frostMs = Math.max(0, this.frostMs - ms);
      this.wingHeat = 0;
    }
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    // Diving near magma increases heat & boosts airspeed
    const lowAlt = this.birdY < 3.6;
    if (lowAlt && this.frostMs <= 0) {
      this.wingHeat = Math.min(100, this.wingHeat + dt * 22);
      this.airspeed = Math.min(44, this.airspeed + dt * 10);
    } else {
      this.wingHeat = Math.max(0, this.wingHeat - dt * 10);
      const base = 26 + diff * 12;
      this.airspeed += (base - this.airspeed) * dt * 1.5;
    }

    const dx = this.targetX - this.birdX;
    const dy = this.targetY - this.birdY;
    this.birdVx += (dx * 16 - this.birdVx * 8) * dt;
    this.birdVy += (dy * 16 - this.birdVy * 8) * dt;
    this.birdX = Math.max(-(X_BOUND - 0.5), Math.min(X_BOUND - 0.5, this.birdX + this.birdVx * dt));
    this.birdY = Math.max(Y_MIN, Math.min(Y_MAX, this.birdY + this.birdVy * dt));

    const dz = this.airspeed * dt;
    this.distance += dz;
    this.score += Math.round(dz * (lowAlt ? 1.5 : 1.0));

    // Advance missiles
    for (const m of this.missiles) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
    }

    for (const ent of this.entities) {
      ent.z += dz;
      if (ent.hit) continue;

      // Missile hits against turrets
      if (ent.kind === 'turret') {
        for (const m of this.missiles) {
          if (Math.abs(m.z - ent.z) < 3.2 && Math.hypot(m.x - ent.x, m.y - ent.y) < ent.radius + 1.4) {
            ent.hit = true;
            m.z = -999;
            this.turretsDestroyed += 1;
            this.streak = Math.min(6, this.streak + 1);
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const pts = 95 * this.streak;
            this.score += pts;
            this.emit('clear', Math.round(ent.x * 30), Math.round(ent.y * 30), pts, `TURRET +${pts}`);
            break;
          }
        }
        if (ent.hit) continue;
      }

      // Frost magnet pull on rings
      if (this.frostMs > 0 && ent.kind === 'ring' && ent.z > -14) {
        ent.x += (this.birdX - ent.x) * Math.min(1, dt * 6);
        ent.y += (this.birdY - ent.y) * Math.min(1, dt * 6);
      }

      if (ent.z >= -1.2 && ent.z <= 1.4) {
        const dxy = Math.hypot(ent.x - this.birdX, ent.y - this.birdY);
        if (ent.kind === 'ring' && dxy < ent.radius + 0.85) {
          ent.hit = true;
          this.ringsCleared += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 70 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(ent.x * 30), Math.round(ent.y * 30), pts, `RING +${pts}`);
        } else if (ent.kind === 'mist' && dxy < ent.radius + 0.9) {
          ent.hit = true;
          this.wingHeat = 0;
          this.airspeed = Math.min(44, this.airspeed + 6);
          this.score += 75;
          this.emit('good', Math.round(ent.x * 30), Math.round(ent.y * 30), 75, 'COOL MIST!');
        } else if (ent.kind === 'frost' && dxy < ent.radius + 0.9) {
          ent.hit = true;
          this.frostMs = 4500;
          this.score += 120;
          this.emit('power', Math.round(ent.x * 30), Math.round(ent.y * 30), 120, 'FROST FEATHER!');
        } else if (ent.kind === 'turret' && dxy < ent.radius + 0.65) {
          ent.hit = true;
          if (this.barrelRollMs > 0) {
            this.turretsDestroyed += 1;
            this.score += 90 * this.streak;
            this.emit('clear', Math.round(ent.x * 30), Math.round(ent.y * 30), 90, 'ROLL SMASH!');
          } else {
            this.damageWing('TURRET HIT!');
          }
        } else if (ent.kind === 'spire' && Math.abs(ent.x - this.birdX) < ent.radius + 0.6 && this.birdY < 9.6) {
          ent.hit = true;
          this.damageWing('SPIRE CLIP!');
        }
      }
    }

    const backZ = this.entities.reduce((m, e) => Math.min(m, e.z), 0);
    if (backZ > -95) this.spawnSlice(backZ - 18);
    this.entities = this.entities.filter((e) => e.z < 10);
    this.missiles = this.missiles.filter((m) => m.z > -120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const turret = this.entities.find((e) => !e.hit && e.kind === 'turret' && e.z < -4 && e.z > -60 && Math.hypot(e.x - this.birdX, e.y - this.birdY) < 2.2);
    if (turret && this.fireCooldownMs <= 0) return [1];

    const targetEnt = this.entities
      .filter((e) => !e.hit && (e.kind === 'ring' || e.kind === 'frost' || e.kind === 'mist') && e.z < 0 && e.z > -24)
      .sort((a, b) => b.z - a.z)[0];

    let gx = turret ? turret.x : targetEnt ? targetEnt.x : 0;
    let gy = turret ? turret.y : targetEnt ? targetEnt.y : 6.5;

    const spire = this.entities.find((e) => !e.hit && e.kind === 'spire' && e.z < 0 && e.z > -12 && Math.abs(e.x - gx) < 2.2 && gy < 9.5);
    if (spire) gx = spire.x > 0 ? spire.x - 3.6 : spire.x + 3.6;

    if (rng() < 0.06) gx += (rng() - 0.5) * 3.5;

    const qx = Math.max(0, Math.min(200, Math.round(((gx / (X_BOUND - 0.8)) + 1) * 100)));
    const qy = Math.max(0, Math.min(200, Math.round(((Y_MAX - gy) / (Y_MAX - Y_MIN)) * 200)));
    if (Math.hypot(gx - this.targetX, gy - this.targetY) > 0.7) {
      return [0, qx, qy];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.round(this.distance),
      ringsCleared: this.ringsCleared,
      turretsDestroyed: this.turretsDestroyed,
      armorLeft: this.armor,
      bestStreak: this.bestStreak,
    };
  }
}

export const EMBERWING_FLIGHT = defineTickGame<TickConfigBase, EmberwingFlightSim>({
  meta: {
    id: 'emberwing-flight',
    name: 'Emberwing Flight',
    category: 'racing',
    engineVersion: '1.0.0',
    description: '3D volcanic canyon dogfight & ring flight: dive for turbo speed, barrel-roll past spires, blast obsidian turrets with solar missiles, and fly through Sky Rings.',
    instructions: 'Steer freely in 3D space! Fly low near lava for turbo speed, fire Solar Missiles at Obsidian Turrets, Barrel Roll to smash or deflect, and thread Sky Rings.',
    controls: 'Move mouse/drag or WASD to bank & pitch; Click/F to fire Missiles; Space/Shift to Barrel Roll.',
    displayOrder: 132,
    width: WING_W,
    height: WING_H,
    inputBounds: { aMax: 2, xMax: 200, yMax: 200 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 85,
    targetScoreByFee: [92356, 95578, 96488, 98098],
    params: {},
  },
  create: (seed, cfg) => new EmberwingFlightSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
