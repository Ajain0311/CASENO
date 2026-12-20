import { detSin } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const HILL_RIDER_VIEW = { w: 640, h: 400, riderX: 170, wheelClearance: 12, gravity: 390, markerGap: 480 } as const;
export const HILL_RIDER_CONTROLS = { gas: 1, brake: 2, back: 4, forward: 8 } as const;

export interface HillRiderConfig extends TickConfigBase {
  topSpeed: number;
  courseLength: number;
  hillHeight: number;
  suspension: number;
  chances: number;
}

const V = HILL_RIDER_VIEW;

export class HillRiderSim extends TickSimBase {
  distance = 0;
  speed = 0;
  y: number;
  fallSpeed = 0;
  tilt: number;
  drift = 0;
  grounded = true;
  mask = 0;
  airMs = 0;
  markers = 0;
  cleanLandings = 0;
  longestAirMs = 0;
  chances: number;
  recoveryMs = 0;
  completed = false;
  readonly courseLength: number;
  private bonuses = 0;
  private readonly phase: number;
  private readonly offset: number;

  constructor(seed: string, private readonly cfg: HillRiderConfig) {
    super(cfg.sessionDurationSeconds);
    const rng = createSeededRng(`${seed}:hill-rider`);
    this.phase = rng() * 6;
    this.offset = rng() * 6;
    this.courseLength = cfg.courseLength;
    this.chances = cfg.chances;
    this.y = this.groundAt(0) - V.wheelClearance;
    this.tilt = this.slopeAt(0);
  }

  groundAt(distance: number): number {
    const x = distance;
    const ramp = Math.min(1, Math.max(0, x / 190));
    const rolling = detSin(x / 107 + this.phase) * 0.66 + detSin(x / 46 + this.offset) * 0.26;
    return 232 + ramp * this.cfg.hillHeight * rolling;
  }

  slopeAt(distance: number): number {
    return (this.groundAt(distance + 7) - this.groundAt(distance - 7)) / 14;
  }

  input(a: number, x: number): void {
    if (this.over || a !== 1 || x < 0 || x > 15) return;
    this.mask = x;
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    this.recoveryMs = Math.max(0, this.recoveryMs - ms);
    const gas = (this.mask & HILL_RIDER_CONTROLS.gas) !== 0;
    const brake = (this.mask & HILL_RIDER_CONTROLS.brake) !== 0;
    const lean = Number((this.mask & HILL_RIDER_CONTROLS.forward) !== 0) - Number((this.mask & HILL_RIDER_CONTROLS.back) !== 0);
    const slope = this.slopeAt(this.distance);
    const drive = brake ? -260 : gas ? 148 : -37;
    const incline = this.grounded && (gas || this.speed > 0) ? slope * 135 : 0;
    const traction = this.grounded ? 1 : 0.46;
    this.speed = Math.min(this.cfg.topSpeed, Math.max(0, this.speed + (drive * traction + incline - this.speed * 0.22) * dt));
    const next = Math.min(this.courseLength, this.distance + this.speed * dt);
    const floor = this.groundAt(next) - V.wheelClearance;
    if (this.grounded) {
      const tangent = this.y + slope * this.speed * dt;
      if (this.speed > 115 && floor - tangent > V.gravity / 2 * dt * dt + 0.045) {
        this.grounded = false;
        this.airMs = 0;
        this.fallSpeed = slope * this.speed;
        this.drift = 0;
      } else {
        this.y = floor;
        this.tilt = this.slopeAt(next);
      }
    }
    if (!this.grounded) {
      this.airMs += ms;
      if (this.airMs >= 100 && this.airMs - ms < 100) this.emit('launch', V.riderX, this.y);
      this.y += (this.fallSpeed + V.gravity / 2 * dt) * dt;
      this.fallSpeed += V.gravity * dt;
      this.drift += (lean * 2.8 - this.drift * 2.9) * dt;
      this.tilt += this.drift * dt;
      if (this.y >= floor) this.land(next, floor);
    }

    const markers = Math.floor(next / V.markerGap);
    if (markers > this.markers) {
      this.markers = markers;
      this.bonuses += 20;
      this.emit('marker', V.riderX + 18, this.y - 25, 20);
    }
    this.distance = next;
    this.score = Math.floor(this.distance / 18) + this.bonuses;
    if (!this.over && next >= this.courseLength) {
      this.completed = true;
      const finishBonus = 100 + Math.floor(this.remainingMs() / 1000) * 2;
      this.score += finishBonus;
      this.emit('finish', V.riderX, this.y, finishBonus);
      this.end();
    }
  }

  private land(distance: number, floor: number): void {
    const slope = this.slopeAt(distance);
    const mismatch = Math.abs(this.tilt - slope);
    this.longestAirMs = Math.max(this.longestAirMs, this.airMs);
    if (this.airMs >= 160 && this.recoveryMs === 0) {
      if (mismatch > this.cfg.suspension && Math.abs(this.fallSpeed - slope * this.speed) > 38) {
        this.chances -= 1;
        this.recoveryMs = 1100;
        this.speed *= 0.38;
        this.emit('crash', V.riderX, floor, this.chances);
        if (this.chances === 0) this.end();
      } else {
        const clean = mismatch <= 0.2;
        if (clean) this.cleanLandings += 1;
        const points = Math.min(30, Math.floor(this.airMs / 45)) + (clean ? 12 : 0);
        this.bonuses += points;
        this.emit('land', V.riderX, floor, points, clean ? 'CLEAN' : 'AIR');
      }
    }
    this.grounded = true;
    this.y = floor;
    this.tilt = slope;
    this.fallSpeed = 0;
    this.drift = 0;
    this.airMs = 0;
  }

  summary(): Record<string, unknown> {
    return {
      distance: Math.floor(this.distance),
      markers: this.markers,
      cleanLandings: this.cleanLandings,
      longestAirMs: this.longestAirMs,
      completed: this.completed,
      chances: this.chances,
    };
  }
}

export const HILL_RIDER = defineTickGame<HillRiderConfig, HillRiderSim>({
  meta: {
    id: 'hill-rider',
    name: 'Hill Rider',
    category: 'racing',
    description: 'Climb an off-road ridge, launch over crests and match the slope on landing to keep your run alive.',
    instructions:
      'Use throttle and brake to manage speed. In the air, lean back or forward to line up the bike with the ground. Distance earns 1 point per 18 units. Ridge markers earn 20 points. Land a jump of at least 160 ms for 1 point per 45 ms of airtime (up to 30), plus 12 for a clean landing. The finish earns 100 plus 2 per remaining second. A hard landing uses one chance.',
    controls: 'Up/W accelerates, Down/S brakes, Left/A and Right/D lean. Touch controls support multiple fingers.',
    displayOrder: 47,
    engineVersion: '1.0.0',
    width: V.w,
    height: V.h,
    inputBounds: { aMax: 1, xMax: 15, yMax: 0 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [6668, 6743, 6782, 6854],
    params: {
      topSpeed: { kind: 'int', min: 150, max: 300, def: 224, label: 'Top speed' },
      courseLength: { kind: 'int', min: 6500, max: 16000, def: 10100, label: 'Course distance' },
      hillHeight: { kind: 'int', min: 58, max: 105, def: 88, label: 'Ridge height' },
      suspension: { kind: 'num', min: 0.24, max: 0.8, def: 0.48, label: 'Landing tolerance' },
      chances: { kind: 'int', min: 1, max: 5, def: 3, label: 'Landing chances' },
    },
  },
  create: (seed, cfg) => new HillRiderSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 120 !== 0 || rng() < 0.11) return null;
    const desired = sim.slopeAt(sim.distance + sim.speed * 0.25);
    const delta = desired - sim.tilt + (rng() - 0.5) * 0.52;
    let mask: number = HILL_RIDER_CONTROLS.gas;
    if (!sim.grounded && Math.abs(delta) > 0.14) {
      mask |= delta > 0 ? HILL_RIDER_CONTROLS.forward : HILL_RIDER_CONTROLS.back;
    }
    if (sim.grounded && desired > 0.83 && sim.speed > 206 && rng() < 0.7) mask = HILL_RIDER_CONTROLS.brake;
    return mask === sim.mask ? null : [1, mask];
  },
});
