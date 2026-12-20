import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface HighwayRacerConfig extends TickConfigBase {
  startSpeed: number;
  maxSpeed: number;
  speedRampPerSec: number;
  trafficDensity: number;
  fuelDrainPerSec: number;
  lives: number;
}

/** Logical layout (portrait 400x640). */
export const HIGHWAY_RACER_VIEW = {
  w: 400,
  h: 640,
  roadX: 40,
  roadW: 320,
  lanes: 4,
  laneW: 80,
  playerY: 528,
  carW: 40,
  carH: 70,
} as const;

/** a: 1 = lane left, 2 = lane right, 3 = fire nitro, 4 = go to lane x (0..3). */
export const HIGHWAY_RACER_ACTIONS = { left: 1, right: 2, nitro: 3, lane: 4 } as const;

export type HighwayRacerCarKind = 'sedan' | 'van' | 'truck' | 'sport';
export interface HighwayRacerCar {
  id: number;
  kind: HighwayRacerCarKind;
  lane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Absolute road speed (px/s). */
  spd: number;
  baseSpd: number;
  color: number;
  /** Lane-change plan: target lane, or -1. */
  toLane: number;
  /** Blinker countdown before the lane change starts (ms). */
  signalMs: number;
  switcher: boolean;
  passed: boolean;
}

export type HighwayRacerPickupKind = 'fuel' | 'nitro' | 'star';
export interface HighwayRacerPickup {
  id: number;
  kind: HighwayRacerPickupKind;
  lane: number;
  y: number;
  spd: number;
}

const V = HIGHWAY_RACER_VIEW;
const SPAWN_Y = -90;
export const highwayRacerLaneX = (lane: number): number => V.roadX + V.laneW * lane + V.laneW / 2;
const laneX = highwayRacerLaneX;

/**
 * Top-down four-lane highway racer. Traffic arrives in seeded rows; every car of a row shares the
 * row's speed and a row is never faster than it may be without closing the gap to the row ahead
 * before both have passed the player, so a free lane is always reachable. Same rules for everyone.
 */
export class HighwayRacerSim extends TickSimBase {
  px: number = laneX(1);
  targetLane = 1;
  speed: number;
  dist = 0;
  fuel = 100;
  lives: number;
  nitro = 1;
  nitroMs = 0;
  invulnMs = 0;
  /** 0..1 speed multiplier that recovers after a crash. */
  recover = 1;
  combo = 0;
  comboMs = 0;
  level = 1;
  cars: HighwayRacerCar[] = [];
  pickups: HighwayRacerPickup[] = [];
  bonus = 0;
  nearMisses = 0;
  overtakes = 0;
  crashes = 0;
  stars = 0;
  smashed = 0;
  private lastRowTop = 1e6;
  private lastRowSpd = 180;
  private rows = 0;
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: HighwayRacerConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:highway-racer`);
    this.speed = cfg.startSpeed;
    this.lives = cfg.lives;
  }

  /** Current forward speed including nitro and crash recovery (px/s). */
  get curSpeed(): number {
    return this.speed * this.recover * (this.nitroMs > 0 ? 1.45 : 1);
  }

  input(a: number, x: number): void {
    if (this.over) return;
    const before = this.targetLane;
    if (a === 1) this.targetLane = Math.max(0, this.targetLane - 1);
    else if (a === 2) this.targetLane = Math.min(V.lanes - 1, this.targetLane + 1);
    else if (a === 4) this.targetLane = Math.max(0, Math.min(V.lanes - 1, Math.floor(x)));
    else if (a === 3 && this.nitro > 0 && this.nitroMs <= 0) {
      this.nitro -= 1;
      this.nitroMs = 2600;
      this.emit('nitro', this.px, V.playerY);
    }
    if (this.targetLane !== before) this.emit('steer', this.px, V.playerY, this.targetLane - before);
  }

  private laneBusy(lane: number, yMin: number, yMax: number, except?: HighwayRacerCar): boolean {
    for (const c of this.cars) {
      if (c === except) continue;
      if ((c.lane === lane || c.toLane === lane) && c.y + c.h / 2 > yMin && c.y - c.h / 2 < yMax) return true;
    }
    return false;
  }

  private rowGapPx(): number {
    return Math.max(95, 210 - this.level * 14) / this.cfg.trafficDensity;
  }

  private spawnRow(v: number): void {
    this.rows += 1;
    const lvl = this.level;
    const density = this.cfg.trafficDensity;
    const lanes = [0, 1, 2, 3];
    for (let i = lanes.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      const t = lanes[i]!;
      lanes[i] = lanes[j]!;
      lanes[j] = t;
    }
    const twoChance = Math.min(0.62, (0.1 + 0.08 * lvl) * density);
    const threeChance = lvl >= 4 ? Math.min(0.25, 0.05 * (lvl - 3) * density) : 0;
    const r = this.rng();
    const count = r < threeChance ? 3 : r < threeChance + twoChance ? 2 : 1;

    // Row speed: seeded, but never fast enough to close on the previous row before it is gone.
    let spd = 140 + Math.floor(this.rng() * 100) - Math.min(40, lvl * 5);
    if (this.lastRowTop < V.h) {
      const g = this.lastRowTop - (SPAWN_Y + 60);
      const time = (V.h + 80 - this.lastRowTop) / Math.max(60, v - this.lastRowSpd);
      const allow = this.lastRowSpd + Math.max(0, g - this.rowGapPx() * 0.55) / Math.max(0.2, time);
      spd = Math.min(spd, allow);
    }
    spd = Math.max(90, Math.floor(spd));

    const used: number[] = [];
    let top = SPAWN_Y;
    for (let k = 0; k < lanes.length && used.length < count; k += 1) {
      const lane = lanes[k]!;
      if (this.laneBusy(lane, SPAWN_Y - 140, SPAWN_Y + 140)) continue;
      const kr = this.rng();
      const kind: HighwayRacerCarKind = kr < 0.14 ? 'truck' : kr < 0.32 ? 'van' : kr < 0.45 && lvl >= 2 ? 'sport' : 'sedan';
      const h = kind === 'truck' ? 118 : kind === 'van' ? 82 : 70;
      const w = kind === 'truck' ? 46 : 42;
      const switcher = count < 3 && lvl >= 2 && kind !== 'truck' && this.rng() < Math.min(0.3, 0.06 * lvl);
      const y = SPAWN_Y - (h - 70) / 2;
      top = Math.min(top, y - h / 2);
      this.cars.push({
        id: this.nextId++,
        kind,
        lane,
        x: laneX(lane),
        y,
        w,
        h,
        spd,
        baseSpd: spd,
        color: Math.floor(this.rng() * 6),
        toLane: -1,
        signalMs: 0,
        switcher,
        passed: false,
      });
      used.push(lane);
    }
    this.lastRowTop = used.length > 0 ? top : SPAWN_Y - 35;
    this.lastRowSpd = spd;

    // Pickups ride in a free lane of the same row.
    const free = lanes.filter((l) => !used.includes(l));
    if (free.length > 0) {
      const lane = free[Math.floor(this.rng() * free.length)]!;
      const pr = this.rng();
      if (this.rows % 14 === 0) this.pickups.push({ id: this.nextId++, kind: 'fuel', lane, y: SPAWN_Y, spd });
      else if (pr < 0.06) this.pickups.push({ id: this.nextId++, kind: 'nitro', lane, y: SPAWN_Y, spd });
      else if (pr < 0.46) {
        const n = 1 + Math.floor(this.rng() * 3);
        for (let s = 0; s < n; s += 1) this.pickups.push({ id: this.nextId++, kind: 'star', lane, y: SPAWN_Y - 30 + s * 34, spd });
      }
    }
  }

  private crash(c: HighwayRacerCar): void {
    this.crashes += 1;
    this.lives -= 1;
    this.combo = 0;
    this.comboMs = 0;
    this.recover = 0.5;
    this.invulnMs = 1800;
    this.emit('crash', (this.px + c.x) / 2, (V.playerY + c.y) / 2, this.lives);
    this.cars = this.cars.filter((k) => k !== c);
    if (this.lives <= 0) {
      this.emit('wreck', this.px, V.playerY);
      this.end();
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const sec = this.elapsedMs / 1000;
    const newLevel = 1 + Math.floor(sec / 18);
    if (newLevel !== this.level) {
      this.level = newLevel;
      this.emit('level', V.w / 2, 220, newLevel);
    }
    this.speed = Math.min(this.cfg.maxSpeed, this.cfg.startSpeed + this.cfg.speedRampPerSec * sec);
    if (this.recover < 1) this.recover = Math.min(1, this.recover + dt * 0.4);
    if (this.nitroMs > 0) this.nitroMs = Math.max(0, this.nitroMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.comboMs > 0) {
      this.comboMs -= ms;
      if (this.comboMs <= 0) {
        this.comboMs = 0;
        this.combo = 0;
      }
    }

    // Steering toward the target lane.
    const tx = laneX(this.targetLane);
    const steer = 560 * dt;
    if (Math.abs(tx - this.px) <= steer) this.px = tx;
    else this.px += tx > this.px ? steer : -steer;

    const v = this.curSpeed;
    this.dist += v * dt;
    this.fuel = Math.max(0, this.fuel - this.cfg.fuelDrainPerSec * dt * (this.nitroMs > 0 ? 1.4 : 1));

    this.lastRowTop += (v - this.lastRowSpd) * dt;
    if (this.lastRowTop >= SPAWN_Y + 60 + this.rowGapPx() * (1 + ((this.rows * 7) % 5) * 0.12)) this.spawnRow(v);

    // Traffic: follow the car ahead, maybe change lanes, scroll relative to the player.
    for (const c of this.cars) {
      let lim = c.baseSpd;
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane) continue;
        const gap = c.y - o.y - (c.h + o.h) / 2;
        if (gap > 0 && gap < 60) lim = Math.min(lim, o.spd);
      }
      // Traffic behind the player brakes instead of rear-ending it.
      if (Math.abs(c.x - this.px) < (c.w + V.carW) / 2 && c.y > V.playerY) {
        const gap = c.y - V.playerY - (c.h + V.carH) / 2;
        if (gap < 50) lim = Math.min(lim, v);
      }
      c.spd = lim;
      if (c.switcher && c.toLane < 0 && c.y > 40 && c.y < 220) {
        c.switcher = false;
        const options = [c.lane - 1, c.lane + 1].filter((l) => l >= 0 && l < V.lanes && !this.laneBusy(l, c.y - 150, c.y + 150, c));
        if (options.length > 0) {
          c.toLane = options[Math.floor(this.rng() * options.length)]!;
          c.signalMs = 800;
          this.emit('signal', c.x, c.y, c.id);
        }
      }
      if (c.toLane >= 0) {
        if (c.signalMs > 0) c.signalMs -= ms;
        else {
          const cx = laneX(c.toLane);
          const s = 100 * dt;
          if (Math.abs(cx - c.x) <= s) {
            c.x = cx;
            c.lane = c.toLane;
            c.toLane = -1;
          } else {
            c.x += cx > c.x ? s : -s;
            if (Math.abs(cx - c.x) < V.laneW / 2) c.lane = c.toLane;
          }
        }
      }
      const prevY = c.y;
      c.y += (v - c.spd) * dt;
      // Passing the player: overtake + near-miss bonus.
      const line = V.playerY + V.carH / 2;
      if (!c.passed && prevY - c.h / 2 < line && c.y - c.h / 2 >= line) {
        c.passed = true;
        this.overtakes += 1;
        this.bonus += 5;
        const gap = Math.abs(c.x - this.px) - (c.w + V.carW) / 2;
        if (gap >= 0 && gap < 44) {
          this.nearMisses += 1;
          this.combo = Math.min(8, this.combo + 1);
          this.comboMs = 3500;
          const close = gap < 18;
          const pts = (close ? 40 : 20) * this.combo;
          this.bonus += pts;
          this.emit('near', (c.x + this.px) / 2, V.playerY - 10, pts, close ? 'CLOSE!' : 'NEAR MISS');
        }
      }
    }
    this.cars = this.cars.filter((c) => c.y - c.h / 2 < V.h + 40 && c.y + c.h / 2 > -420);

    // Collisions.
    for (const c of this.cars) {
      if (Math.abs(c.x - this.px) < (c.w + V.carW) / 2 - 6 && Math.abs(c.y - V.playerY) < (c.h + V.carH) / 2 - 8) {
        if (this.nitroMs > 0) {
          this.smashed += 1;
          this.bonus += 60;
          this.emit('smash', c.x, c.y, 60);
          this.cars = this.cars.filter((k) => k !== c);
          break;
        }
        if (this.invulnMs > 0) continue;
        this.crash(c);
        break;
      }
    }

    // Pickups.
    const keep: HighwayRacerPickup[] = [];
    for (const p of this.pickups) {
      p.y += (v - p.spd) * dt;
      const x = laneX(p.lane);
      if (!this.over && Math.abs(x - this.px) < 34 && Math.abs(p.y - V.playerY) < 44) {
        if (p.kind === 'star') {
          this.stars += 1;
          this.bonus += 15;
          this.emit('star', x, p.y, 15);
        } else if (p.kind === 'fuel') {
          this.fuel = Math.min(100, this.fuel + 45);
          this.bonus += 10;
          this.emit('fuel', x, p.y);
        } else {
          this.nitro = Math.min(3, this.nitro + 1);
          this.bonus += 10;
          this.emit('nitroPick', x, p.y);
        }
        continue;
      }
      if (p.y < V.h + 40) keep.push(p);
    }
    this.pickups = keep;

    this.score = Math.floor(this.dist / 40) + this.bonus;
    if (!this.over && this.fuel <= 0) {
      this.emit('empty', this.px, V.playerY);
      this.end();
    }
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.dist / 40),
      nearMisses: this.nearMisses,
      overtakes: this.overtakes,
      crashes: this.crashes,
      stars: this.stars,
      smashed: this.smashed,
      level: this.level,
      fuel: Math.round(this.fuel),
    };
  }
}

export const HIGHWAY_RACER = defineTickGame<HighwayRacerConfig, HighwayRacerSim>({
  meta: {
    id: 'highway-racer',
    name: 'Highway Racer',
    category: 'racing',
    description:
      'Weave through four lanes of rush-hour traffic at ever-rising speed. Skim past cars for near-miss combos, grab stars, refuel and fire nitro to smash through.',
    instructions:
      'Change lanes with swipes, taps on either side, a drag, or the arrow keys. Passing close to a car in the next lane scores near-miss combos; stars, fuel and nitro ride in free lanes. Nitro (button, Space or Up) smashes through traffic for a few seconds. A crash costs a life; the run ends with no lives left, an empty tank or when the timer runs out.',
    controls: 'Swipe / tap left-right / drag, arrow keys or A-D. Nitro: button, Space or Up.',
    displayOrder: 40,
    engineVersion: '1.0.0',
    width: 400,
    height: 640,
    inputBounds: { aMax: 4, xMax: 3, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [34416, 35897, 37146, 40318],
    params: {
      startSpeed: { kind: 'int', min: 240, max: 420, def: 320, label: 'Start speed (px/s)' },
      maxSpeed: { kind: 'int', min: 480, max: 900, def: 700, label: 'Top speed (px/s)' },
      speedRampPerSec: { kind: 'num', min: 1, max: 10, def: 4, label: 'Speed gain per second' },
      trafficDensity: { kind: 'num', min: 0.6, max: 1.6, def: 1, label: 'Traffic density' },
      fuelDrainPerSec: { kind: 'num', min: 1, max: 5, def: 2.4, label: 'Fuel use per second (%)' },
      lives: { kind: 'int', min: 1, max: 5, def: 3, label: 'Lives' },
    },
  },
  create: (seed, cfg) => new HighwayRacerSim(seed, cfg),
  bot: (sim, rng) => {
    // A decent casual driver: re-plans every ~100ms using time-to-collision per lane, sometimes late.
    if (sim.elapsedMs % 100 !== 0) return null;
    if (rng() < 0.1) return null; // slow reaction
    if (sim.nitro > 0 && sim.nitroMs <= 0 && rng() < 0.06) return [3];
    const v = sim.curSpeed;
    const ttc = (lane: number): number => {
      let best = 3;
      for (const c of sim.cars) {
        if (c.lane !== lane && c.toLane !== lane) continue;
        if (c.y - V.playerY > (c.h + V.carH) / 2 - 10) continue; // already behind us
        const d = V.playerY - V.carH / 2 - (c.y + c.h / 2);
        if (d < 8) return 0; // alongside
        const closing = v - c.spd;
        if (closing <= 1) continue;
        best = Math.min(best, d / closing);
      }
      return best;
    };
    const cur = sim.targetLane;
    const t = [0, 1, 2, 3].map(ttc);
    let bestLane = cur;
    let bestVal = -1e9;
    for (let l = 0; l < 4; l += 1) {
      const step = l > cur ? 1 : -1;
      let ok = true;
      for (let k = cur + step; l !== cur && k !== l + step; k += step) if (t[k]! < 0.3 + 0.15 * Math.abs(k - cur)) ok = false;
      if (!ok) continue;
      let val = t[l]! * 100 - Math.abs(l - cur) * 25;
      for (const p of sim.pickups) {
        if (p.lane !== l) continue;
        const pt = (V.playerY - p.y) / Math.max(1, v - p.spd);
        if (pt > 0.15 && pt < t[l]! && pt < 2.2) val += p.kind === 'fuel' ? (sim.fuel < 60 ? 400 : 30) : p.kind === 'nitro' ? 90 : 35;
      }
      if (l === cur) val += 20;
      if (val > bestVal) {
        bestVal = val;
        bestLane = l;
      }
    }
    if (bestLane !== cur) return [4, bestLane];
    return null;
  },
});
