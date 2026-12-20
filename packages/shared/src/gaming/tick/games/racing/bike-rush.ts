import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface BikeRushConfig extends TickConfigBase {
  startSpeed: number;
  maxSpeed: number;
  speedRampPerSec: number;
  curveStrength: number;
  trafficDensity: number;
  lives: number;
}

/**
 * Pseudo-3D road: z = distance along the road, x = lateral position in road half-widths
 * (|x| <= 1 is tarmac, up to 1.5 is the slow shoulder).
 */
export const BIKE_RUSH_WORLD = { segment: 100, laneXs: [-0.62, 0, 0.62], carHalfW: 0.19, bikeHalfW: 0.08, carLen: 70 } as const;
/** a: 1 = steer toward x/16 - 1.25 (drag), 2 = steer state x = 0 left / 1 none / 2 right (keys, buttons). */
export const BIKE_RUSH_ACTIONS = { target: 1, steer: 2 } as const;
export const BIKE_RUSH_TARGET_STEPS = 40;

export interface BikeRushSection {
  z0: number;
  z1: number;
  /** Curvature -1..1 (positive bends right). */
  curve: number;
}
export interface BikeRushCar {
  id: number;
  z: number;
  x: number;
  spd: number;
  kind: number;
  passed: boolean;
}
export interface BikeRushRamp {
  id: number;
  z: number;
  x: number;
  used: boolean;
}
export interface BikeRushOrb {
  id: number;
  z: number;
  x: number;
}

const W = BIKE_RUSH_WORLD;

export class BikeRushSim extends TickSimBase {
  z = 0;
  x = 0;
  speed: number;
  steer = 0;
  /** Drag target (road units) or null in steer mode. */
  target: number | null = null;
  lives: number;
  invulnMs = 0;
  airMs = 0;
  airTotalMs = 0;
  bonus = 0;
  overtakes = 0;
  nearMisses = 0;
  jumps = 0;
  orbsTaken = 0;
  crashes = 0;
  sections: BikeRushSection[] = [];
  cars: BikeRushCar[] = [];
  ramps: BikeRushRamp[] = [];
  orbs: BikeRushOrb[] = [];
  private genZ = 0;
  private spawnZ = 1400;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: BikeRushConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bike-rush`);
    this.speed = cfg.startSpeed * 0.6;
    this.lives = cfg.lives;
    this.sections.push({ z0: 0, z1: 1500, curve: 0 });
    this.genZ = 1500;
    this.generate();
  }

  get airborne(): boolean {
    return this.airMs > 0;
  }

  curveAt(z: number): number {
    for (const s of this.sections) if (z >= s.z0 && z < s.z1) return s.curve;
    return 0;
  }

  private generate(): void {
    const ahead = this.z + 5200;
    while (this.genZ < ahead) {
      const level = Math.min(1, this.z / 90000);
      const len = 900 + Math.floor(this.rng() * 1600);
      const r = this.rng();
      const mag = 0.35 + this.rng() * (0.4 + level * 0.25);
      const curve = r < 0.3 ? 0 : (r < 0.65 ? -1 : 1) * mag;
      this.sections.push({ z0: this.genZ, z1: this.genZ + len, curve });
      this.genZ += len;
    }
    while (this.spawnZ < ahead) {
      this.spawnRow(this.spawnZ);
      const level = Math.min(1, this.z / 90000);
      this.spawnZ += (520 - level * 160) / this.cfg.trafficDensity + this.rng() * 260;
    }
    const cut = this.z - 600;
    this.sections = this.sections.filter((s) => s.z1 > cut);
    this.cars = this.cars.filter((c) => c.z > cut);
    this.ramps = this.ramps.filter((r) => r.z > cut);
    this.orbs = this.orbs.filter((o) => o.z > cut);
  }

  private spawnRow(z: number): void {
    const lanes = [0, 1, 2];
    for (let i = 2; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      const t = lanes[i]!;
      lanes[i] = lanes[j]!;
      lanes[j] = t;
    }
    const level = Math.min(1, this.z / 60000);
    const count = this.rng() < 0.25 + level * 0.45 ? 2 : 1;
    const spd = Math.floor(380 + this.rng() * 320);
    for (let k = 0; k < count; k += 1) {
      this.cars.push({ id: this.nextId++, z, x: W.laneXs[lanes[k]!]!, spd, kind: Math.floor(this.rng() * 5), passed: false });
    }
    const free = W.laneXs[lanes[2]!]!;
    const pr = this.rng();
    if (pr < 0.14) this.ramps.push({ id: this.nextId++, z: z + 40, x: free, used: false });
    else if (pr < 0.6) {
      const n = 3 + Math.floor(this.rng() * 3);
      // A line of orbs laid on the road in the lane this row left free.
      for (let i = 0; i < n; i += 1) this.orbs.push({ id: this.nextId++, z: z - 60 + i * 60, x: free });
    }
  }

  input(a: number, x: number): void {
    if (this.over) return;
    if (a === 1) {
      const xi = Math.max(0, Math.min(BIKE_RUSH_TARGET_STEPS, Math.floor(x)));
      this.target = (xi * 2.5) / BIKE_RUSH_TARGET_STEPS - 1.25;
      this.steer = 0;
    } else if (a === 2) {
      const s = Math.max(0, Math.min(2, Math.floor(x))) - 1;
      this.steer = s;
      this.target = null;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const sec = this.elapsedMs / 1000;
    const top = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + this.cfg.speedRampPerSec * sec);
    const offroad = Math.abs(this.x) > 1;
    const cap = offroad && !this.airborne ? top * 0.55 : top;
    if (this.speed < cap) this.speed = Math.min(cap, this.speed + 260 * dt);
    else this.speed = Math.max(cap, this.speed - 700 * dt);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    const pz = this.z;
    this.z += this.speed * dt;
    this.generate();

    // Lateral: lean (or chase the drag target) against the curve's outward push.
    const k = this.speed / this.cfg.maxSpeed;
    const latMax = 1.5 + 0.7 * k;
    let lat: number;
    if (this.target !== null) lat = Math.max(-latMax, Math.min(latMax, (this.target - this.x) * 7));
    else lat = this.steer * latMax;
    const push = this.airborne ? 0 : this.curveAt(this.z) * k * k * this.cfg.curveStrength;
    this.x = Math.max(-1.5, Math.min(1.5, this.x + (lat - push) * dt));

    if (this.airMs > 0) {
      this.airMs = Math.max(0, this.airMs - ms);
      if (this.airMs === 0) {
        const pts = 60 + Math.floor(this.airTotalMs / 15);
        this.bonus += pts;
        this.emit('land', 0, 0, pts);
      }
    }

    for (const c of this.cars) {
      const prevRel = c.z - pz;
      c.z += c.spd * dt;
      const rel = c.z - this.z;
      const dx = Math.abs(c.x - this.x);
      if (!this.airborne && this.invulnMs <= 0 && Math.abs(rel) < W.carLen * 0.8 && dx < W.carHalfW + W.bikeHalfW) {
        this.crashes += 1;
        this.lives -= 1;
        this.invulnMs = 1600;
        this.speed *= 0.35;
        c.passed = true;
        c.z = this.z - 400;
        this.emit('crash', c.x, 0, this.lives);
        if (this.lives <= 0) {
          this.emit('wreck');
          this.end();
          return;
        }
        continue;
      }
      if (!c.passed && prevRel >= -W.carLen && rel < -W.carLen) {
        c.passed = true;
        this.overtakes += 1;
        this.bonus += 10;
        if (dx < 0.45 && !this.airborne) {
          this.nearMisses += 1;
          this.bonus += 30;
          this.emit('near', c.x, 0, 30);
        } else this.emit('pass', c.x, 0, 10);
      }
    }
    for (const r of this.ramps) {
      if (r.used || this.airborne) continue;
      if (r.z <= this.z && r.z > pz - 1 && Math.abs(r.x - this.x) < 0.26) {
        r.used = true;
        this.jumps += 1;
        this.airTotalMs = 650 + Math.floor(k * 500);
        this.airMs = this.airTotalMs;
        this.emit('jump', r.x, 0, this.airTotalMs);
      }
    }
    const keep: BikeRushOrb[] = [];
    for (const o of this.orbs) {
      if (Math.abs(o.z - this.z) < 45 && Math.abs(o.x - this.x) < 0.2) {
        this.orbsTaken += 1;
        this.bonus += 15;
        this.emit('orb', o.x, 0, 15);
        continue;
      }
      keep.push(o);
    }
    this.orbs = keep;
    this.score = Math.floor(this.z / 40) + this.bonus;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.z / 40),
      overtakes: this.overtakes,
      nearMisses: this.nearMisses,
      jumps: this.jumps,
      orbs: this.orbsTaken,
      crashes: this.crashes,
    };
  }
}

export const BIKE_RUSH = defineTickGame<BikeRushConfig, BikeRushSim>({
  meta: {
    id: 'bike-rush',
    name: 'Bike Rush',
    category: 'racing',
    description:
      'Lean into sweeping bends on a superbike, slice between traffic, hit ramps for big air and sweep up glowing orbs while the speedo keeps climbing.',
    instructions:
      'Drag left/right (or hold the arrow keys / on-screen arrows) to lean. Bends push you outward — lean against them. Overtake traffic for points (close passes score more), hit ramps for jump bonuses and collect orbs. The shoulder is safe but slow. Crashes cost a life; the run ends with no lives left or when the timer runs out.',
    controls: 'Drag to lean, or hold Left/Right arrows (A/D) or the on-screen arrows.',
    displayOrder: 43,
    engineVersion: '1.0.0',
    width: 640,
    height: 360,
    inputBounds: { aMax: 2, xMax: BIKE_RUSH_TARGET_STEPS, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [10854, 11214, 11382, 11726],
    params: {
      startSpeed: { kind: 'int', min: 700, max: 1400, def: 1000, label: 'Start speed' },
      maxSpeed: { kind: 'int', min: 1400, max: 2600, def: 2000, label: 'Top speed' },
      speedRampPerSec: { kind: 'num', min: 2, max: 25, def: 11, label: 'Speed gain per second' },
      curveStrength: { kind: 'num', min: 0.4, max: 2, def: 1.1, label: 'Bend push' },
      trafficDensity: { kind: 'num', min: 0.6, max: 1.6, def: 1, label: 'Traffic density' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
    },
  },
  create: (seed, cfg) => new BikeRushSim(seed, cfg),
  bot: (sim, rng) => {
    // Drag-style rider: picks the safest lateral line ~0.8s ahead, re-plans every 120ms.
    if (sim.elapsedMs % 120 !== 0 || rng() < 0.1) return null;
    const horizon = sim.speed * 0.9;
    const cands = [-1.15, -0.9, -0.62, -0.31, 0, 0.31, 0.62, 0.9];
    let best = sim.x;
    let bestVal = -1e9;
    for (const cx of cands) {
      let val = -Math.abs(cx - sim.x) * 30 - (Math.abs(cx) > 1 ? 120 : 0);
      for (const c of sim.cars) {
        const rel = c.z - sim.z;
        if (rel < -W.carLen || rel > horizon) continue;
        const closing = sim.speed - c.spd;
        if (closing <= 0 && rel > W.carLen) continue;
        if (Math.abs(c.x - cx) < W.carHalfW + W.bikeHalfW + 0.12) val -= 1000 - rel * 0.3;
        // Path sweep: is a car between us and the candidate line right now?
        const lo = Math.min(cx, sim.x);
        const hi = Math.max(cx, sim.x);
        if (rel < 260 && rel > -W.carLen && c.x + W.carHalfW > lo - 0.1 && c.x - W.carHalfW < hi + 0.1) val -= 600;
      }
      for (const o of sim.orbs) {
        const rel = o.z - sim.z;
        if (rel > 0 && rel < horizon && Math.abs(o.x - cx) < 0.15) val += 25;
      }
      for (const r of sim.ramps) {
        const rel = r.z - sim.z;
        if (!r.used && rel > 0 && rel < horizon && Math.abs(r.x - cx) < 0.15) val += 90;
      }
      if (val > bestVal) {
        bestVal = val;
        best = cx;
      }
    }
    const step = Math.round(((best + 1.25) * BIKE_RUSH_TARGET_STEPS) / 2.5);
    const cur = sim.target === null ? -1 : Math.round(((sim.target + 1.25) * BIKE_RUSH_TARGET_STEPS) / 2.5);
    return step !== cur ? [1, step] : null;
  },
});
